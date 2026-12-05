import { sql } from 'kysely';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { policy } from '../src/config.ts';
import { projectPerformanceRange, refreshTrafficSnapshot } from '../src/traffic/snapshot.ts';
import { GscAccum, sourceFields } from '../src/traffic/accumulators.ts';
import { Fixtures, testDatabase } from './support.ts';
import { importSeed, metric, task, tenant, WINDOW, type Tenant } from './traffic-fixtures.ts';

const db = testDatabase(),
  fixtures = new Fixtures(db);
const context = { db, maxAttempts: 3, checkCancelled: async () => {} };
let t: Tenant;
beforeEach(async () => {
  t = await tenant(db, fixtures);
});
afterAll(async () => {
  await fixtures.cleanup();
  await db.destroy();
});

type Labels = Map<string, string>;
const relabel = (labels: Labels, value: unknown): unknown => {
  if (typeof value === 'string') return labels.get(value) ?? value;
  if (Array.isArray(value)) {
    const mapped = value.map((v) => relabel(labels, v));
    return mapped.every((v) => typeof v === 'string' && /^(row|artifact)-/u.test(v))
      ? mapped.sort()
      : mapped;
  }
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, relabel(labels, v)]));
  return value;
};

async function seedFixture() {
  const seed = await importSeed(db, t);
  const ids: string[] = [];
  const add = async (options: Parameters<typeof metric>[2]) => {
    ids.push(await metric(db, seed, options));
  };
  for (const [date, clicks, position] of [
    ['2026-07-01', 4, 3.5],
    ['2026-07-06', 2, 7.25],
    ['2026-07-14', 9, 1.5],
    ['2026-07-27', 0, 12],
    ['2026-07-28', 6, 4.75],
  ] as const)
    await add({ date, metrics: { clicks, impressions: 40 + clicks, position } });
  for (const [date, url, clicks, property] of [
    ['2026-07-02', 'https://example.test/guide', 3, undefined],
    ['2026-07-02', 'https://EXAMPLE.test/guide', 2, undefined],
    ['2026-07-21', 'https://example.test/guide', 5, 'properties/987'],
    ['2026-07-27', 'https://example.test/pricing', 1, undefined],
    ['2026-07-28', '/relative', 7, undefined],
  ] as const)
    await add({
      dataset: 'gsc_page_daily',
      date,
      values: [url, date],
      metrics: { clicks, impressions: 10 * (clicks + 1), position: 2.5 },
      ...(property ? { property } : {}),
    });
  for (const [date, query, clicks] of [
    ['2026-07-03', 'Best Shoes', 2],
    ['2026-07-03', 'best   shoes', 1],
    ['2026-07-26', 'running tips', 4],
  ] as const)
    await add({
      dataset: 'gsc_query_daily',
      date,
      values: [query, date],
      metrics: { clicks, impressions: 20, position: 5.5 },
    });
  await add({ dataset: 'gsc_country_daily', date: '2026-07-05', values: ['usa', '2026-07-05'] });
  await add({ dataset: 'gsc_device_daily', date: '2026-07-05', values: ['MOBILE', '2026-07-05'] });
  await add({
    dataset: 'gsc_device_daily',
    date: '2026-07-05',
    values: ['DESKTOP', '2026-07-05'],
    revision: 1,
  });
  for (const [date, group, sessions] of [
    ['2026-07-04', 'Organic Search', 11],
    ['2026-07-04', 'Direct', 30],
    ['2026-07-25', 'Organic Search', 6],
  ] as const)
    await add({
      dataset: 'ga4_channel_daily',
      date,
      values: [group, date],
      metrics: { sessions, engagedSessions: 2, keyEvents: 1 },
    });
  await add({
    dataset: 'ga4_source_medium_daily',
    date: '2026-07-04',
    values: ['chatgpt.com', 'referral', '2026-07-04'],
    metrics: { sessions: 3, engagedSessions: 1, keyEvents: 0 },
  });
  for (const [date, path, source, medium, host, sessions] of [
    ['2026-07-02', '/guide', 'google', 'organic', 'example.test', 7],
    ['2026-07-02', '/guide', 'chatgpt.com', 'referral', 'example.test', 4],
    ['2026-07-27', '/pricing', 'bing', 'organic', 'example.test', 2],
    ['2026-07-27', '/elsewhere', 'google', 'organic', 'other.test', 9],
  ] as const)
    await add({
      dataset: 'ga4_landing_daily',
      date,
      values: [path, source, medium, host, date],
      metrics: { sessions, engagedSessions: 1, keyEvents: 1 },
    });
  await add({
    dataset: 'bing_page_daily',
    date: '2026-07-20',
    values: ['https://example.test/guide', '2026-07-20'],
    metrics: { clicks: 2, impressions: 30, position: 3 },
  });
  await add({
    dataset: 'bing_query_daily',
    date: '2026-07-20',
    values: ['guide', '2026-07-20'],
    metrics: { clicks: 1, impressions: 15, position: 4 },
  });
  const labels: Labels = new Map(ids.map((id, i) => [id, `row-${String(i).padStart(2, '0')}`]));
  const artifacts = await db
    .selectFrom('integration_import_artifacts as a')
    .innerJoin('integration_sync_runs as r', 'r.id', 'a.sync_run_id')
    .select(['a.id', 'a.dataset', 'r.resync_seq'])
    .where('a.workspace_id', '=', t.workspaceId)
    .execute();
  for (const a of artifacts) labels.set(a.id, `artifact-${a.dataset}-${a.resync_seq}`);
  return labels;
}

async function dump(labels: Labels) {
  const snapshots = await db
    .selectFrom('traffic_snapshots')
    .where('project_id', '=', t.projectId)
    .select([
      'id',
      sql<string>`window_start::text`.as('start'),
      sql<string>`window_end::text`.as('end'),
      'granularity',
      'preset_window_days',
      'metrics',
      'dimension_counts',
      'coverage',
      'source_metric_row_ids',
      'source_artifact_ids',
    ])
    .orderBy(['window_start', 'window_end', 'granularity'])
    .execute();
  const stats = async (snapshotId: string) => ({
    pages: await db
      .selectFrom('traffic_page_stats')
      .select([
        'canonical_url',
        'site_url_id',
        'metrics',
        'source_metric_row_ids',
        'source_artifact_ids',
      ])
      .where('snapshot_id', '=', snapshotId)
      .orderBy('canonical_url')
      .execute(),
    queries: await db
      .selectFrom('traffic_query_stats')
      .select(['normalized_query', 'metrics', 'source_metric_row_ids', 'source_artifact_ids'])
      .where('snapshot_id', '=', snapshotId)
      .orderBy('normalized_query')
      .execute(),
    dimensions: await db
      .selectFrom('performance_dimension_stats')
      .select([
        'dimension',
        'dimension_key',
        'display_value',
        'metrics',
        'source_metric_row_ids',
        'source_artifact_ids',
      ])
      .where('snapshot_id', '=', snapshotId)
      .orderBy(['dimension', 'dimension_key'])
      .execute(),
  });
  const days = async (table: 'search_console_page_daily' | 'organic_landing_daily') =>
    (
      await db
        .selectFrom(table)
        .where('project_id', '=', t.projectId)
        .select([
          sql<string>`reporting_date::text`.as('day'),
          'canonical_url',
          'url_hash',
          'formula_version',
          'source_metric_row_ids',
          sql<unknown>`to_jsonb(${sql.table(table)}) - array['id','workspace_id','project_id','reporting_date','created_at','updated_at','canonical_url','url_hash','formula_version','source_metric_row_ids']`.as(
            'measures',
          ),
        ])
        .orderBy(['reporting_date', 'canonical_url'])
        .execute()
    ).map(({ measures, ...rest }) => ({ ...rest, ...(measures as Record<string, unknown>) }));
  const demand = await db
    .selectFrom('analytics_tasks')
    .select('payload')
    .where('project_id', '=', t.projectId)
    .where('task_kind', '=', 'demand_snapshot_refresh')
    .execute();
  return relabel(labels, {
    snapshots: await Promise.all(
      snapshots.map(async ({ id, coverage, ...row }) => {
        const { analytics_quality: quality, ...rest } = coverage as Record<string, unknown>;
        const days = Object.entries(quality as Record<string, unknown[]>).map(([dataset, rows]) => [
          dataset,
          rows.length,
        ]);
        return {
          ...row,
          coverage: { ...rest, quality_days: Object.fromEntries(days) },
          ...(await stats(id)),
        };
      }),
    ),
    search_days: await days('search_console_page_daily'),
    organic_days: await days('organic_landing_daily'),
    demand: demand.map((row) => {
      const { source_revision: revision, ...payload } = row.payload as Record<string, unknown>;
      return { ...payload, revision_length: String(revision).length };
    }),
  });
}

describe('traffic snapshot projection', () => {
  it('holds at most the provenance limit of row ids however many rows fold into one key', () => {
    const limit = policy.traffic.TRAFFIC_PROVENANCE_ID_LIMIT;
    const accum = new GscAccum();
    const ids = Array.from({ length: 20 * limit }, (_, i) => `row-${String(i).padStart(6, '0')}`);
    for (const id of [...ids].reverse())
      accum.add({
        id,
        source_artifact_id: 'artifact',
        property_ref: 'p',
        provider: 'gsc',
        dataset: 'gsc_query_daily',
        date: WINDOW[1],
        dimension_key: `shoes | ${WINDOW[1]}`,
        resync_seq: 0,
        metrics: { clicks: 1, impressions: 2 },
      });
    expect(accum.rowIds.held).toBeLessThanOrEqual(2 * limit);
    expect(accum.measures()).toMatchObject({ clicks: 20 * limit, impressions: 40 * limit });
    const fields = sourceFields(accum);
    expect(fields.source_metric_row_ids).toEqual(ids.slice(0, limit));
    expect(fields.counts).toEqual({ source_metric_row_count: 20 * limit });
  });

  it('persists the same snapshots, stats, page days and demand handoff for a mixed fixture', async () => {
    const labels = await seedFixture();
    await projectPerformanceRange(
      await task(db, t, 'performance_range_projection', ['2026-07-10', '2026-07-20']),
      context,
    );
    await refreshTrafficSnapshot(await task(db, t, 'traffic_snapshot_refresh'), context);
    const golden = JSON.parse(
      await readFile(new URL('./fixtures/traffic/snapshot-golden.json', import.meta.url), 'utf8'),
    );
    const actual = JSON.parse(JSON.stringify(await dump(labels)));
    if (process.env.WRITE_GOLDEN) {
      const { writeFile } = await import('node:fs/promises');
      await writeFile(process.env.WRITE_GOLDEN, JSON.stringify(actual, null, 2));
    }
    expect(actual).toEqual(golden);
  });
});
