import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { IntegrationClient } from '../src/integrations/client.ts';
import { integrationSettings } from '../src/integrations/config.ts';
import { IntegrationWorker } from '../src/workers/integration-worker.ts';
import { seedIntegrationRun } from './integration-fixtures.ts';
import { Fixtures, testDatabase } from './support.ts';

const db = testDatabase();
const fixtures = new Fixtures(db);
const settings = { ...integrationSettings({}), sync_page_size: 2 };
let ownerId: string;

beforeAll(async () => {
  ownerId = await fixtures.user();
});
afterAll(async () => {
  await fixtures.cleanup();
  await db.destroy();
});

function seedRun() {
  return seedIntegrationRun({ db, fixtures, ownerId });
}

function runWorker(
  run: { workspaceId: string; runId: string },
  client: Pick<IntegrationClient, 'page'>,
  workerSettings: typeof settings = settings,
) {
  return new IntegrationWorker(db, client, workerSettings, async () => 'recorded-token', {
    workspaceId: run.workspaceId,
    runId: run.runId,
  });
}

describe('integration worker limits', () => {
  it.each([
    [
      'a lost lock race',
      Object.assign(new Error('canceling statement due to lock timeout'), { code: '55P03' }),
    ],
    ['a database read timeout', new Error('Query read timeout')],
  ])('retries a run after %s instead of failing it', async (_label, failure) => {
    const target = await seedRun();
    const client = { page: vi.fn(async () => Promise.reject(failure)) };
    await runWorker(target, client).runOnce();
    expect(
      await db
        .selectFrom('integration_sync_runs')
        .select(['status', 'completed_at'])
        .where('id', '=', target.runId)
        .executeTakeFirstOrThrow(),
    ).toEqual({ status: 'retry_wait', completed_at: null });
  });

  it('stops each dataset at the row cap and still completes the run', async () => {
    const target = await seedRun();
    const client = {
      page: vi.fn(async () => ({
        payload: {
          rows: [
            { keys: ['2026-07-20', 'https://example.test/a'], clicks: 2 },
            { keys: ['2026-07-20', 'https://example.test/b'], clicks: 1 },
          ],
        },
        rawRowCount: 2,
      })),
    };
    await runWorker(target, client, { ...settings, sync_max_rows_per_dataset: 4 }).runOnce();
    const pages = await db
      .selectFrom('integration_import_artifacts')
      .select(['dataset', (eb) => eb.fn.countAll<number>().as('pages')])
      .where('sync_run_id', '=', target.runId)
      .groupBy('dataset')
      .execute();
    expect(new Set(pages.map((row) => Number(row.pages)))).toEqual(new Set([2]));
    expect(
      await db
        .selectFrom('integration_sync_runs')
        .select('status')
        .where('id', '=', target.runId)
        .executeTakeFirstOrThrow(),
    ).toEqual({ status: 'succeeded' });
  });
});
