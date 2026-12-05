import { randomUUID } from 'node:crypto';

import { sql } from 'kysely';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { isoDateText } from '../db/timestamps.ts';
import { WorkspaceScope } from '../db/workspace-scope.ts';
import { announceEvidence } from '../opportunities/evidence-announcement.ts';
import { enqueueTask } from '../queue/enqueue.ts';
import { addDays } from '../calendar-days.ts';
import type { QueueTask } from '../queue/task-queue.ts';
import { payloadWindow, requireProject, taskProject, type Executor } from '../queue/executor.ts';
import { TrafficProjectionBuilder, type Projection, type ProjectionWindow } from './projection.ts';
import { PageDays, projectPageDays } from './page-days.ts';
import { DemandRevision, scanWindow } from './scan.ts';
import { textSpan } from '../text-order.ts';
import { groupBy, isNonEmpty, type NonEmpty } from '../lists.ts';
import {
  importedDayCount,
  partitionQuality,
  partitionEpoch,
  searchConsoleAnchor,
  mappedProviders,
  datasetProvider,
} from '../integrations/partitions.ts';
import { subjectXactLock } from '../db/advisory-lock.ts';
import { fitsIndexKey } from '../db/index-key.ts';
import { projectHosts } from '../integrations/host-scope.ts';
import { readReferralClassifications } from '../referrals/persisted.ts';
import {
  generationStart,
  lastSynced as readLastSynced,
  lastSyncedStart,
  type LastSynced,
} from './last-synced.ts';

const p = policy.traffic;
type TargetWindow = {
  start: string;
  end: string;
  grain: string;
  preset: number | null;
  verifies: boolean;
};
async function persist(
  db: Database,
  task: QueueTask,
  target: TargetWindow & { projection: Projection },
  coverage: Record<string, unknown>,
  preserve: boolean,
): Promise<string | null> {
  const { projection } = target;
  const content = {
    metrics: JSON.stringify(projection.metrics),
    dimension_counts: JSON.stringify(projection.dimension_counts),
    coverage: JSON.stringify(coverage),
    preset_window_days: target.preset,
    source_metric_row_ids: JSON.stringify(projection.source_metric_row_ids),
    source_artifact_ids: JSON.stringify(projection.source_artifact_ids),
    formula_version: p.TRAFFIC_FORMULA_VERSION,
    normalization_version: p.TRAFFIC_NORMALIZATION_VERSION,
    created_at: new Date(),
  };
  const row = await db
    .insertInto('traffic_snapshots')
    .values({
      id: randomUUID(),
      workspace_id: task.workspace_id,
      project_id: requireProject(task),
      window_start: target.start,
      window_end: target.end,
      granularity: target.grain,
      ...content,
    })
    .onConflict((conflict) => {
      const key = conflict.columns(['project_id', 'window_start', 'window_end', 'granularity']);
      return preserve
        ? key.doNothing()
        : key.doUpdateSet(content).where('traffic_snapshots.workspace_id', '=', task.workspace_id);
    })
    .returning('id')
    .executeTakeFirst();
  if (!row) return null;
  await replaceStats(db, task, row.id, indexable(projection));
  return row.id;
}

function indexable(projection: Projection): Projection {
  return {
    ...projection,
    pages: projection.pages.filter((row) => fitsIndexKey(row.canonical_url)),
    queries: projection.queries.filter((row) => fitsIndexKey(row.normalized_query)),
    dimensions: projection.dimensions.filter((row) => fitsIndexKey(row.dimension_key)),
  };
}

async function replaceStats(
  db: Database,
  task: QueueTask,
  snapshotId: string,
  projection: Projection,
) {
  const projectId = requireProject(task);
  const base = () => ({
    id: randomUUID(),
    workspace_id: task.workspace_id,
    project_id: projectId,
    snapshot_id: snapshotId,
    created_at: new Date(),
  });
  const data = (
    row:
      | Projection['pages'][number]
      | Projection['queries'][number]
      | Projection['dimensions'][number],
  ) => ({
    metrics: JSON.stringify(row.metrics),
    source_metric_row_ids: JSON.stringify(row.source_metric_row_ids),
    source_artifact_ids: JSON.stringify(row.source_artifact_ids),
  });
  for (const table of [
    'traffic_page_stats',
    'traffic_query_stats',
    'performance_dimension_stats',
  ] as const)
    await db // NOSONAR
      .deleteFrom(table)
      .where('workspace_id', '=', task.workspace_id)
      .where('project_id', '=', projectId)
      .where('snapshot_id', '=', snapshotId)
      .execute();
  const size = p.TRAFFIC_METRIC_ROW_BATCH_SIZE;
  const ids = new Map<string, string>();
  for (let i = 0; i < projection.pages.length; i += size)
    for (const r of await new WorkspaceScope(task.workspace_id) // NOSONAR
      .selectFrom(db, 'site_urls')
      .select(['id', 'url_hash'])
      .where('project_id', '=', projectId)
      .where(
        'url_hash',
        'in',
        projection.pages.slice(i, i + size).map((r) => r.url_hash),
      )
      .execute())
      ids.set(r.url_hash, r.id);
  for (let i = 0; i < projection.pages.length; i += size)
    await db // NOSONAR
      .insertInto('traffic_page_stats')
      .values(
        projection.pages.slice(i, i + size).map((r) => ({
          ...base(),
          ...data(r),
          canonical_url: r.canonical_url,
          site_url_id: ids.get(r.url_hash) ?? null,
        })),
      )
      .execute();
  for (let i = 0; i < projection.queries.length; i += size)
    await db // NOSONAR
      .insertInto('traffic_query_stats')
      .values(
        projection.queries
          .slice(i, i + size)
          .map((r) => ({ ...base(), ...data(r), normalized_query: r.normalized_query })),
      )
      .execute();
  for (let i = 0; i < projection.dimensions.length; i += size)
    await db // NOSONAR
      .insertInto('performance_dimension_stats')
      .values(
        projection.dimensions.slice(i, i + size).map((r) => ({
          ...base(),
          ...data(r),
          dimension: r.dimension,
          dimension_key: r.dimension_key,
          display_value: r.display_value,
        })),
      )
      .execute();
}

type PersistedWindow = { start: string; end: string; granularity: string };

function presetTargets(anchor: string): TargetWindow[] {
  return p.PERFORMANCE_SNAPSHOT_WINDOW_DAYS.flatMap((days) =>
    p.TRAFFIC_SNAPSHOT_GRANULARITIES.map((grain) => ({
      start: addDays(anchor, -(days - 1)),
      end: anchor,
      grain,
      preset: days,
      verifies: false,
    })),
  );
}

function lastSyncedTargets(
  planned: readonly TargetWindow[],
  lastSynced: LastSynced | null,
): TargetWindow[] {
  if (!lastSynced) return [];
  const [start, end] = lastSynced.window;
  return p.TRAFFIC_SNAPSHOT_GRANULARITIES.filter(
    (grain) => !planned.some((t) => t.start === start && t.end === end && t.grain === grain),
  ).map((grain) => ({ start, end, grain, preset: null, verifies: false }));
}

function isGeneration(lastSynced: LastSynced | null, window: PersistedWindow) {
  return lastSynced !== null && window.start === lastSyncedStart(lastSynced.earliest, window.end);
}

function planTargets(input: {
  displayOnly: boolean;
  windowStart: string;
  windowEnd: string;
  anchor: string | null;
  lastSynced: LastSynced | null;
  existing: readonly string[];
  overlapping: readonly PersistedWindow[];
}) {
  const targets: TargetWindow[] = p.TRAFFIC_SNAPSHOT_GRANULARITIES.filter(
    (grain) => !input.existing.includes(grain),
  ).map((grain) => ({
    start: input.windowStart,
    end: input.windowEnd,
    grain,
    preset: null,
    verifies: !input.displayOnly && grain === p.TRAFFIC_DEFAULT_GRANULARITY,
  }));
  if (!input.displayOnly && input.anchor) targets.push(...presetTargets(input.anchor));
  targets.push(...lastSyncedTargets(targets, input.lastSynced));
  const add = (
    start: string,
    end: string,
    grain: string,
    preset: number | null,
    verifies: boolean,
  ) => targets.push({ start, end, grain, preset, verifies });
  const demandEnd = input.anchor ?? input.windowEnd;
  const demandWindow = [
    addDays(demandEnd, -(policy.demand.DEMAND_WINDOW_DAYS - 1)),
    demandEnd,
  ] as const;
  const covered = targets.some(
    (target) =>
      target.start === demandWindow[0] &&
      target.end === demandWindow[1] &&
      target.grain === p.TRAFFIC_DEFAULT_GRANULARITY,
  );
  if (!input.displayOnly && !covered)
    add(...demandWindow, p.TRAFFIC_DEFAULT_GRANULARITY, null, false);
  const planned = new Set(targets.map((t) => `${t.start}|${t.end}|${t.grain}`));
  for (const window of input.overlapping)
    if (
      !isGeneration(input.lastSynced, window) &&
      !planned.has(`${window.start}|${window.end}|${window.granularity}`)
    )
      add(window.start, window.end, window.granularity, null, false);
  return { targets, demandWindow };
}

type Quality = Record<string, Awaited<ReturnType<typeof partitionQuality>>>;

function windowsOf(targets: readonly TargetWindow[]) {
  return [...groupBy(targets, (target) => `${target.start}|${target.end}`).values()].map(
    ([head, ...rest]) => ({
      start: head.start,
      end: head.end,
      targets: [head, ...rest],
      grains: [head.grain, ...rest.map((target) => target.grain)] satisfies NonEmpty<string>,
    }),
  );
}

async function projectWindows(
  db: Database,
  run: Readonly<{
    task: QueueTask;
    partitionScope: { workspaceId: string; projectId: string };
    targets: readonly TargetWindow[];
    datasets: readonly string[];
    allQuality: Quality;
    coverage: Record<string, unknown>;
    demand: { revision: DemandRevision; window: readonly [string, string] } | null;
    base: Omit<ProjectionWindow, 'windowStart' | 'windowEnd' | 'granularities'>;
    checkCancelled: (boundary: string) => Promise<void>;
  }>,
) {
  const verifying: string[] = [];
  for (const window of windowsOf(run.targets)) {
    const quality: Quality = {};
    for (const dataset of run.datasets)
      quality[dataset] = (run.allQuality[dataset] ?? []).filter(
        (q) => q.day >= window.start && q.day <= window.end,
      );
    const builder = new TrafficProjectionBuilder({
      ...run.base,
      windowStart: window.start,
      windowEnd: window.end,
      granularities: window.grains,
    });
    for (const [dataset, days] of Object.entries(quality)) builder.partitionQuality(dataset, days);
    const isDemand = window.start === run.demand?.window[0] && window.end === run.demand.window[1];
    await scanWindow(
      db,
      { ...run.partitionScope, ...window },
      {
        builder,
        demand: isDemand ? run.demand.revision : null,
        checkCancelled: run.checkCancelled,
      },
    ); // NOSONAR
    const evidence = { ...run.coverage, analytics_quality: quality };
    for (const target of window.targets) {
      const projection = builder.build(target.grain);
      const preserve = run.demand === null;
      const snapshotId = await persist(db, run.task, { ...target, projection }, evidence, preserve); // NOSONAR
      if (snapshotId && target.verifies) verifying.push(snapshotId);
    }
  }
  return verifying;
}

function executor(displayOnly: boolean): Executor {
  return async (task, { db, checkCancelled, maxAttempts }) => {
    const projectId = await taskProject(db, task);
    const partitionScope = { workspaceId: task.workspace_id, projectId };
    const epoch = await partitionEpoch(db, partitionScope, p.TRAFFIC_CONSUMED_DATASETS);
    const { windowStart, windowEnd } = payloadWindow(task);
    const scope = new WorkspaceScope(task.workspace_id);
    const origin = await scope
      .selectFrom(db, 'site_health_profiles')
      .select('root_url')
      .where('project_id', '=', projectId)
      .executeTakeFirst();
    const anchor = await searchConsoleAnchor(db, task.workspace_id, projectId);
    const lastSynced = displayOnly ? null : await readLastSynced(db, partitionScope);
    const existing = displayOnly
      ? await scope
          .selectFrom(db, 'traffic_snapshots')
          .select('granularity')
          .where('project_id', '=', projectId)
          .where('window_start', '=', sql<Date>`${windowStart}::date`)
          .where('window_end', '=', sql<Date>`${windowEnd}::date`)
          .execute()
      : [];
    const overlapping = displayOnly
      ? []
      : await scope
          .selectFrom(db, 'traffic_snapshots')
          .select([
            isoDateText(sql.ref('window_start')).as('start'),
            isoDateText(sql.ref('window_end')).as('end'),
            'granularity',
          ])
          .where('project_id', '=', projectId)
          .where('preset_window_days', 'is', null)
          .where('window_start', '<=', sql<Date>`${windowEnd}::date`)
          .where('window_end', '>=', sql<Date>`${windowStart}::date`)
          .execute();
    const allowedHosts = await projectHosts(db, task.workspace_id, projectId);
    const plan = planTargets({
      displayOnly,
      windowStart,
      windowEnd,
      anchor,
      lastSynced,
      existing: existing.map((row) => row.granularity),
      overlapping,
    });
    const { demandWindow } = plan;
    if (!isNonEmpty(plan.targets)) return;
    const referrals = await readReferralClassifications(db, {
      ...partitionScope,
      ...textSpan(plan.targets),
    });
    const targets = plan.targets;
    const demand = new DemandRevision(...demandWindow);
    const extent = await scope
      .selectFrom(db, 'integration_metric_rows')
      .select([isoDateText(sql`min(date)`).as('start'), isoDateText(sql`max(date)`).as('end')])
      .where('project_id', '=', projectId)
      .where('dataset', 'in', p.TRAFFIC_CONSUMED_DATASETS)
      .executeTakeFirstOrThrow();
    const coverage = {
      earliest_date: extent.start,
      latest_date: extent.end,
      covered_days:
        extent.start && extent.end
          ? await importedDayCount(
              db,
              { ...partitionScope, start: extent.start, end: extent.end },
              p.TRAFFIC_CONSUMED_DATASETS,
            )
          : 0,
    };
    await checkCancelled('snapshot write');
    await db.transaction().execute(async (trx) => {
      await subjectXactLock(trx, `traffic_snapshot:${projectId}`);
      if (lastSynced)
        await trx
          .deleteFrom('traffic_snapshots')
          .where('workspace_id', '=', task.workspace_id)
          .where('project_id', '=', projectId)
          .where('preset_window_days', 'is', null)
          .where('window_start', '=', generationStart(lastSynced.earliest))
          .where('window_end', '<', sql<Date>`${lastSynced.window[1]}::date`)
          .execute();
      const allQuality: Quality = {};
      const qualityScope = { workspaceId: task.workspace_id, projectId, ...textSpan(targets) };
      const mapped = await mappedProviders(trx, partitionScope);
      const datasets = p.TRAFFIC_PROJECTED_DATASETS.filter((dataset) =>
        mapped.has(datasetProvider(dataset)),
      );
      for (const dataset of datasets)
        allQuality[dataset] = await partitionQuality(trx, qualityScope, dataset); // NOSONAR
      const verifying = await projectWindows(trx, {
        task,
        partitionScope,
        targets,
        datasets,
        allQuality,
        coverage,
        demand: displayOnly ? null : { revision: demand, window: demandWindow },
        base: { projectOrigin: origin?.root_url, allowedHosts, referrals },
        checkCancelled,
      });
      if (!displayOnly)
        await projectPageDays(
          trx,
          { ...partitionScope, ...textSpan(targets) },
          { days: new PageDays(origin?.root_url, allowedHosts), checkCancelled },
        );
      if ((await partitionEpoch(trx, partitionScope, p.TRAFFIC_CONSUMED_DATASETS)) !== epoch)
        throw new Error('Integration partitions changed during Traffic projection; retry');
      await Promise.all(
        verifying.map((snapshotId) =>
          announceEvidence(
            trx,
            { workspaceId: task.workspace_id, projectId },
            { kind: 'traffic_snapshot', id: snapshotId },
            { refresh: null, revision: task.id, maxAttempts },
          ),
        ),
      );
      if (!displayOnly)
        await enqueueTask(trx, {
          workspaceId: task.workspace_id,
          projectId,
          kind: 'demand_snapshot_refresh',
          payload: {
            window_start: demandWindow[0],
            window_end: demandWindow[1],
            source_revision: demand.revision(),
            manual: false,
          },
          keyParts: [projectId, ...demandWindow, 0, demand.revision()],
          maxAttempts,
        });
    });
  };
}

export const refreshTrafficSnapshot = executor(false);
export const projectPerformanceRange = executor(true);
