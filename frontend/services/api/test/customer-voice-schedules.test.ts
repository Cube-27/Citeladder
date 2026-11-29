import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { policy } from '../src/config.ts';
import { createRun } from '../src/customer-voice/runs.ts';
import { readSchedule, setSchedule } from '../src/customer-voice/schedule.ts';
import { CustomerVoiceScheduler } from '../src/workers/customer-voice-scheduler.ts';
import {
  MODEL,
  SOURCES,
  manual,
  runRows,
  tenant as fundedTenant,
} from './customer-voice-fixtures.ts';
import { testDatabase } from './support.ts';
import { VisibilityFixtures } from './visibility-fixtures.ts';

const db = testDatabase();
const fixtures = new VisibilityFixtures(db);
const settings = policy.customer_voice.scheduler;
const tenant = (credits: number) => fundedTenant(fixtures, db, credits);
const START = new Date('2026-11-01T00:00:00Z');
const DUE = new Date('2026-12-01T00:00:00Z');
const later = (at: Date, seconds: number) => new Date(at.getTime() + seconds * 1000);

beforeEach(() => {
  vi.stubEnv('DEFAULT_AGENT_MODEL', MODEL);
  vi.stubEnv('KEENABLE_API_KEY', 'test-only');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await fixtures.cleanup();
});
afterAll(() => db.destroy());

const monthly = (t: { userId: string }) => ({
  depth: 'quick' as const,
  sources: SOURCES,
  months: 3 as const,
  cadence: 'monthly' as const,
  userId: t.userId,
  at: START,
});

const scheduler = (owner: string, at: Date) =>
  new CustomerVoiceScheduler(db, { owner, now: () => at });

describe('customer voice schedules', () => {
  it('creates a monthly schedule whose due run is enqueued once across schedulers', async () => {
    const t = await tenant(1000);
    expect(await setSchedule(db, t, monthly(t))).toMatchObject({
      cadence: 'monthly',
      enabled: true,
      next_run_at: '2026-12-01T00:00:00.000Z',
    });

    const created = await Promise.all([
      scheduler('one', DUE).runOnce(DUE),
      scheduler('two', DUE).runOnce(DUE),
    ]);
    expect(created.toSorted()).toEqual([0, 1]);
    expect(await scheduler('three', DUE).runOnce(DUE)).toBe(0);

    const runs = await runRows(db, t.workspaceId);
    expect(runs.map((run) => [run.trigger, run.scheduled_for, run.months])).toEqual([
      ['scheduled', DUE, 3],
    ]);
    const tasks = await db
      .selectFrom('analytics_tasks')
      .select('task_kind')
      .where('workspace_id', '=', t.workspaceId)
      .execute();
    expect(tasks).toEqual([{ task_kind: policy.customer_voice.task_kind }]);
    expect(await readSchedule(db, t)).toMatchObject({
      next_run_at: '2027-01-01T00:00:00.000Z',
      last_outcome: 'created',
    });
  });

  it('skips a month the credits cannot pay and moves to the next one', async () => {
    const t = await tenant(1);
    await setSchedule(db, t, monthly(t));
    expect(await scheduler('one', DUE).runOnce(DUE)).toBe(0);
    expect(await runRows(db, t.workspaceId)).toEqual([]);
    expect(await readSchedule(db, t)).toMatchObject({
      enabled: true,
      next_run_at: '2027-01-01T00:00:00.000Z',
      last_outcome: 'ai_credits_exhausted',
    });
  });

  it('retries soon when a run is already active', async () => {
    const t = await tenant(1000);
    await setSchedule(db, t, monthly(t));
    await createRun(db, t, manual(t.userId));
    expect(await scheduler('one', DUE).runOnce(DUE)).toBe(0);
    expect(await readSchedule(db, t)).toMatchObject({
      enabled: true,
      next_run_at: later(DUE, settings.active_run_retry_seconds).toISOString(),
      last_outcome: 'customer_voice_run_active',
    });
  });

  it('turns a schedule off after repeated planning failures', async () => {
    const t = await tenant(1000);
    await setSchedule(db, t, monthly(t));
    vi.stubEnv('DEFAULT_AGENT_MODEL', 'unpriced-model');
    let at = DUE;
    for (let attempt = 1; attempt < settings.max_consecutive_failures; attempt++) {
      expect(await scheduler('one', at).runOnce(at)).toBe(0); // NOSONAR
      at = later(at, settings.failure_retry_seconds);
      expect(await readSchedule(db, t)).toMatchObject({
        // NOSONAR
        enabled: true,
        next_run_at: at.toISOString(),
        last_outcome: 'failed',
      });
    }
    expect(await scheduler('one', at).runOnce(at)).toBe(0);
    expect(await readSchedule(db, t)).toMatchObject({
      enabled: false,
      next_run_at: null,
      last_outcome: 'failed',
    });
  });

  it('turns a schedule off on request and drops the last failed start', async () => {
    const t = await tenant(1000);
    await setSchedule(db, t, monthly(t));
    vi.stubEnv('DEFAULT_AGENT_MODEL', 'unpriced-model');
    expect(await scheduler('one', DUE).runOnce(DUE)).toBe(0);
    expect(await readSchedule(db, t)).toMatchObject({ enabled: true, last_outcome: 'failed' });
    expect(await setSchedule(db, t, { ...monthly(t), cadence: null })).toMatchObject({
      enabled: false,
      next_run_at: null,
      last_outcome: null,
    });
    expect(await scheduler('one', DUE).runOnce(DUE)).toBe(0);
  });
});
