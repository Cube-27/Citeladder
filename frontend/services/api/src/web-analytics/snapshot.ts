import { randomUUID } from 'node:crypto';

import type {
  webAnalyticsReportSchema,
  webAnalyticsRowSchema,
} from '@citeladder/contracts/web-analytics';
import { sql } from 'kysely';
import type { z } from 'zod';

import { addDays } from '../calendar-days.ts';
import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { isRecord } from '../db/json.ts';
import { partitionAnchor, selectedPartition } from '../integrations/partitions.ts';
import { requireProject, taskProject, type Executor } from '../queue/executor.ts';

const config = policy.analytics.web_analytics;
const separator = policy.integrations.dimension_separator;

type Ready = Extract<z.input<typeof webAnalyticsReportSchema>, { kind: 'ready' }>;
type StoredReport = Omit<Ready, 'kind' | 'project_id' | 'range'>;
type Row = z.input<typeof webAnalyticsRowSchema>;
type Scope = Readonly<{ workspaceId: string; projectId: string; start: string; end: string }>;
type MetricRow = Readonly<{ day: string; key: string; dimensions: string; metrics: unknown }>;
type Breakdown = StoredReport['breakdowns']['page'];
type BreakdownKind = keyof typeof config.breakdown_window_datasets;

const NOT_SYNCED = { kind: 'not_synced' } as const;

function metric(metrics: unknown, name: string): number {
  const value = isRecord(metrics) ? metrics[name] : undefined;
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function rate(part: number, whole: number): number | null {
  return whole > 0 ? Math.min(1, part / whole) : null;
}

function days(start: string, end: string): string[] {
  const out: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) out.push(day);
  return out;
}

async function metricRows(db: Database, scope: Scope, dataset: string): Promise<MetricRow[]> {
  return db
    .selectFrom('integration_metric_rows as row')
    .select([
      sql<string>`to_char(row.date, 'YYYY-MM-DD')`.as('day'),
      sql<string>`split_part(row.dimension_key, ${separator}, 1)`.as('key'),
      'row.dimension_key as dimensions',
      'row.metrics',
    ])
    .where('row.workspace_id', '=', scope.workspaceId)
    .where('row.project_id', '=', scope.projectId)
    .where('row.dataset', '=', dataset)
    .where('row.date', '>=', sql<Date>`${scope.start}::date`)
    .where('row.date', '<=', sql<Date>`${scope.end}::date`)
    .where(selectedPartition('row'))
    .execute();
}

type Totals = { visits: number; engaged: number; byDay: Map<string, number> };

function groupByKey(rows: readonly MetricRow[]): Map<string, Totals> {
  const groups = new Map<string, Totals>();
  for (const row of rows) {
    const group = groups.get(row.key) ?? { visits: 0, engaged: 0, byDay: new Map() };
    const visits = metric(row.metrics, 'sessions');
    group.visits += visits;
    group.engaged += metric(row.metrics, 'engagedSessions');
    group.byDay.set(row.day, (group.byDay.get(row.day) ?? 0) + visits);
    groups.set(row.key, group);
  }
  return groups;
}

function ranked(groups: Map<string, Totals>): [string, Totals][] {
  return [...groups].sort(
    ([a, left], [b, right]) => right.visits - left.visits || (a < b ? -1 : 1),
  );
}

function dailyBreakdown(
  rows: readonly MetricRow[],
  measuredDays: ReadonlySet<string>,
  axis: readonly string[],
) {
  const sorted = ranked(groupByKey(rows));
  const breakdown = {
    kind: 'ready' as const,
    rows: sorted.slice(0, config.breakdown_rows).map(([key, group]): Row => ({
      key,
      label: key || '(not set)',
      visitors: null,
      visits: group.visits,
      views: null,
      engagement_rate: rate(group.engaged, group.visits),
    })),
    total_rows: sorted.length,
    capped: false,
  };
  const trend = sorted.slice(0, config.trend_series).map(([key, group]) => ({
    key,
    label: key || '(not set)',
    visits: axis.map((day) => group.byDay.get(day) ?? (measuredDays.has(day) ? 0 : null)),
  }));
  return { breakdown, trend };
}

function merged(rows: readonly MetricRow[], keyOf: (row: MetricRow) => string): MetricRow[] {
  const groups = new Map<string, { row: MetricRow; metrics: Record<string, number> }>();
  for (const row of rows) {
    const group = groups.get(keyOf(row)) ?? { row, metrics: {} };
    if (isRecord(row.metrics))
      for (const name of Object.keys(row.metrics))
        group.metrics[name] = (group.metrics[name] ?? 0) + metric(row.metrics, name);
    groups.set(keyOf(row), group);
  }
  return [...groups.values()].map(({ row, metrics }) => ({ ...row, metrics }));
}

function windowLabel(dimensions: string): string {
  return dimensions
    .split(separator)
    .map((part) => part || '(not set)')
    .join(', ');
}

function windowBreakdown(rows: readonly MetricRow[]) {
  const sorted = merged(rows, (row) => row.dimensions).sort(
    (left, right) =>
      metric(right.metrics, 'sessions') - metric(left.metrics, 'sessions') ||
      (left.dimensions < right.dimensions ? -1 : 1),
  );
  return {
    kind: 'ready' as const,
    rows: sorted.slice(0, config.breakdown_rows).map((row): Row => ({
      key: row.dimensions,
      label: windowLabel(row.dimensions),
      visitors: metric(row.metrics, 'totalUsers'),
      visits: metric(row.metrics, 'sessions'),
      views: metric(row.metrics, 'screenPageViews'),
      engagement_rate: rate(
        metric(row.metrics, 'engagedSessions'),
        metric(row.metrics, 'sessions'),
      ),
    })),
    total_rows: sorted.length,
    capped: false,
  };
}

async function importedWindows(
  db: Database,
  scope: Scope,
  datasets: readonly string[],
): Promise<Set<string>> {
  const found = await db
    .selectFrom('integration_import_artifacts as artifact')
    .innerJoin('integration_sync_runs as run', (join) =>
      join
        .onRef('run.id', '=', 'artifact.sync_run_id')
        .onRef('run.workspace_id', '=', 'artifact.workspace_id'),
    )
    .select('artifact.dataset')
    .distinct()
    .where('run.workspace_id', '=', scope.workspaceId)
    .where('run.project_id', '=', scope.projectId)
    .where('run.status', '=', 'succeeded')
    .where('run.window_end', '=', sql<Date>`${scope.end}::date`)
    .where('artifact.dataset', 'in', datasets)
    .execute();
  return new Set(found.map((row) => row.dataset));
}

async function importState(db: Database, scope: Scope, datasets: readonly string[]) {
  const state = await db
    .selectFrom('integration_metric_rows as row')
    .innerJoin('integration_import_artifacts as artifact', (join) =>
      join
        .onRef('artifact.id', '=', 'row.source_artifact_id')
        .onRef('artifact.workspace_id', '=', 'row.workspace_id'),
    )
    .select([
      sql<boolean>`coalesce(bool_or(artifact.extract_metadata->>'capped' = 'true'), false)`.as(
        'capped',
      ),
      sql<Date | null>`max(artifact.fetched_at)`.as('synced_at'),
    ])
    .where('row.workspace_id', '=', scope.workspaceId)
    .where('row.project_id', '=', scope.projectId)
    .where('row.dataset', 'in', datasets)
    .where('row.date', '>=', sql<Date>`${scope.start}::date`)
    .where('row.date', '<=', sql<Date>`${scope.end}::date`)
    .where(selectedPartition('row'))
    .executeTakeFirstOrThrow();
  return { capped: state.capped, syncedAt: state.synced_at };
}

async function buildWebAnalyticsReport(
  db: Database,
  scope: Scope & { presetDays: number },
): Promise<StoredReport> {
  const windowDataset = (name: string) => `${name}_${scope.presetDays}d`;
  const atEnd = { ...scope, start: scope.end };
  const windowDatasets = Object.values(config.breakdown_window_datasets).map(windowDataset);
  const [siteRows, siteWindow, channels, sources, imported, windows] = await Promise.all([
    metricRows(db, scope, config.site_daily_dataset),
    metricRows(db, atEnd, windowDataset(config.site_window_dataset)),
    metricRows(db, scope, config.channel_dataset),
    metricRows(db, scope, config.source_dataset),
    importedWindows(db, scope, windowDatasets),
    Promise.all(
      windowDatasets.map(
        async (dataset) => [dataset, await metricRows(db, atEnd, dataset)] as const,
      ),
    ),
  ]);
  const windowRows = new Map(windows);
  const site = merged(siteRows, (row) => row.day);
  const state = await importState(db, scope, [
    config.site_daily_dataset,
    config.channel_dataset,
    config.source_dataset,
    ...windowDatasets,
  ]);
  const axis = days(scope.start, scope.end);
  const siteByDay = new Map(site.map((row) => [row.day, row.metrics]));
  const measured = new Set(siteByDay.keys());
  const sum = (name: string) =>
    site.length ? site.reduce((total, row) => total + metric(row.metrics, name), 0) : null;
  const visits = sum('sessions');
  const engaged = sum('engagedSessions');
  const duration = sum('userEngagementDuration');
  const channel = dailyBreakdown(channels, measured, axis);
  const source = dailyBreakdown(sources, measured, axis);
  const breakdown = (kind: BreakdownKind, fallback: Breakdown = NOT_SYNCED): Breakdown => {
    const dataset = windowDataset(config.breakdown_window_datasets[kind]);
    return imported.has(dataset) ? windowBreakdown(windowRows.get(dataset) ?? []) : fallback;
  };
  const [visitorsRow] = merged(siteWindow, () => '');
  return {
    window_start: scope.start,
    window_end: scope.end,
    synced_at: state.syncedAt?.toISOString() ?? null,
    capped: state.capped,
    totals: {
      visitors: visitorsRow ? metric(visitorsRow.metrics, 'totalUsers') : null,
      visits,
      views: sum('screenPageViews'),
      engagement_rate: visits === null || engaged === null ? null : rate(engaged, visits),
      average_session_seconds:
        visits === null || duration === null || visits === 0 ? null : duration / visits,
    },
    trend: axis.map((day) => {
      const metrics = siteByDay.get(day);
      return metrics === undefined
        ? { date: day, visitors: null, visits: null, views: null }
        : {
            date: day,
            visitors: metric(metrics, 'totalUsers'),
            visits: metric(metrics, 'sessions'),
            views: metric(metrics, 'screenPageViews'),
          };
    }),
    channel_trend: channel.trend,
    source_trend: source.trend,
    breakdowns: {
      channel: breakdown('channel', channel.breakdown),
      source: breakdown('source', source.breakdown),
      page: breakdown('page'),
      medium: breakdown('medium'),
      campaign: breakdown('campaign'),
      term: breakdown('term'),
      content: breakdown('content'),
      country: breakdown('country'),
      city: breakdown('city'),
      browser: breakdown('browser'),
      operating_system: breakdown('operating_system'),
      device: breakdown('device'),
    },
  };
}

export const refreshWebAnalyticsSnapshot: Executor = async (task, { db }) => {
  requireProject(task);
  const projectId = await taskProject(db, task);
  const workspaceId = task.workspace_id;
  const anchor = await partitionAnchor(db, workspaceId, projectId, config.site_daily_dataset);
  if (anchor === null) return;
  for (const presetDays of policy.analytics.snapshot_window_days) {
    const start = addDays(anchor, -(presetDays - 1));
    const report = await buildWebAnalyticsReport(db, {
      workspaceId,
      projectId,
      start,
      end: anchor,
      presetDays,
    });
    await db
      .insertInto('web_analytics_snapshots')
      .values({
        id: randomUUID(),
        workspace_id: workspaceId,
        project_id: projectId,
        preset_window_days: presetDays,
        window_start: new Date(`${start}T00:00:00Z`),
        window_end: new Date(`${anchor}T00:00:00Z`),
        report: JSON.stringify(report),
        source_revision: task.id,
        formula_version: config.formula_version,
        created_at: new Date(),
      })
      .onConflict((conflict) =>
        conflict.columns(['workspace_id', 'project_id', 'preset_window_days']).doUpdateSet({
          window_start: (eb) => eb.ref('excluded.window_start'),
          window_end: (eb) => eb.ref('excluded.window_end'),
          report: (eb) => eb.ref('excluded.report'),
          source_revision: (eb) => eb.ref('excluded.source_revision'),
          formula_version: (eb) => eb.ref('excluded.formula_version'),
          created_at: (eb) => eb.ref('excluded.created_at'),
        }),
      )
      .execute();
  }
};
