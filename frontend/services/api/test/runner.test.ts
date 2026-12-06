import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  drainLanes,
  idlePause,
  LaneFailures,
  laneRetryDelay,
  runPeriodic,
  tickAndDrain,
} from '../src/workers/runner.ts';
import { runnerOwners } from '../src/workers/runner-owners.ts';
import { handOver, startSuccessor } from '../src/workers/execution-process.ts';
import { SiteHealthWorker } from '../src/workers/site-health-worker.ts';
import { AnalyticsWorker } from '../src/workers/analytics-worker.ts';
import { AuditWorker } from '../src/audits/worker.ts';
import { AuditMaintenance } from '../src/audits/maintenance.ts';
import { SiteFixtures } from './site-health-fixtures.ts';
import { siteWorkerSettings } from '../src/site-health/runtime.ts';
import { sql } from 'kysely';
import { createDatabase } from '../src/db/database.ts';
import { testConfig } from './support.ts';
import { executionSettings } from '../src/config/execution.ts';
import { setLogSink } from '../src/logging.ts';

const options = () => ({
  signal: new AbortController().signal,
  deadline: 100,
  now: () => 0,
  firstLane: 0,
});

describe('bounded runner', () => {
  it('settles a Site Health batch with queued heartbeats under the real runner pool bound', async () => {
    const config = testConfig({ RUNNER_DB_POOL_SIZE: '4' });
    const db = createDatabase(config, { execution: true });
    const fixtures = new SiteFixtures(db);
    try {
      const ids = [];
      for (let index = 0; index < config.execution.poolSize; index++) {
        const seed = await fixtures.crawl('running');
        ids.push(await fixtures.task(seed));
      }
      const worker = new SiteHealthWorker(db, {
        settings: { ...siteWorkerSettings({}), concurrency: 4, heartbeat: 0.01 },
        executors: {
          link_metrics: async (trx) => {
            await sql`select pg_sleep(0.2)`.execute(trx);
          },
        },
      });
      const heartbeat = vi.spyOn(worker.queue, 'heartbeat');
      expect(await worker.runOnce(config.execution.poolSize)).toBe(4);
      const rows = await db
        .selectFrom('site_crawl_tasks')
        .select(['id', 'status', 'attempt_count', 'lease_owner'])
        .where('id', 'in', ids)
        .execute();
      expect(rows).toHaveLength(4);
      expect(
        rows.every(
          (row) =>
            row.status === 'succeeded' && row.attempt_count === 1 && row.lease_owner === null,
        ),
      ).toBe(true);
      expect(heartbeat).toHaveBeenCalled();
    } finally {
      await fixtures.cleanup();
      await db.destroy();
    }
  });
  it.each([
    { concurrency: 1, pool: 4, slots: 1 },
    { concurrency: 8, pool: 4, slots: 3 },
    { concurrency: 8, pool: 1, slots: 1 },
  ])(
    'bounds Site Health batches by its policy and the pool less one (worker limit $concurrency, pool $pool)',
    async ({ concurrency, pool, slots }) => {
      const config = testConfig({
        SITE_HEALTH_WORKER_CONCURRENCY: String(concurrency),
        RUNNER_DB_POOL_SIZE: String(pool),
      });
      const db = createDatabase(config, { execution: true });
      const run = vi.spyOn(SiteHealthWorker.prototype, 'drain').mockResolvedValue(0);
      try {
        const owners = await runnerOwners(db, config);
        const peersDue = async () => false;
        await owners.lanes.find((lane) => lane.name === 'site-health')!.run(() => true, peersDue);
        expect(run).toHaveBeenCalledWith(slots, expect.any(Function), peersDue);
      } finally {
        run.mockRestore();
        await db.destroy();
      }
    },
  );
  it('claims audits while the Site Health lane holds the runner, but never overlaps crawlers', async () => {
    const config = testConfig({});
    const db = createDatabase(config, { execution: true });
    const audited = Promise.withResolvers<void>();
    const seen: string[] = [];
    let crawling = 0;
    const crawl = (name: string) => async () => {
      if (seen.includes(name)) return 0;
      crawling++;
      seen.push(crawling > 1 ? `${name} overlapped` : name);
      if (name === 'site-health') await Promise.race([audited.promise, sleep(1000)]);
      crawling--;
      return 1;
    };
    const spies = [
      vi.spyOn(SiteHealthWorker.prototype, 'drain').mockImplementation(crawl('site-health')),
      vi.spyOn(AnalyticsWorker.prototype, 'runOnce').mockImplementation(crawl('analytics')),
      vi.spyOn(AuditMaintenance.prototype, 'recoverLeases').mockResolvedValue(0),
      vi.spyOn(AuditWorker.prototype, 'drain').mockImplementation(async () => {
        if (seen.some((step) => step.startsWith('audits'))) return 0;
        seen.push(crawling ? 'audits while crawling' : 'audits');
        audited.resolve();
        return 1;
      }),
    ];
    try {
      const owners = await runnerOwners(db, config);
      const lanes = owners.lanes.filter((lane) =>
        ['site-health', 'audits', 'analytics-fetch'].includes(lane.name),
      );
      const site = lanes.findIndex((lane) => lane.name === 'site-health');
      expect(await drainLanes(lanes, { ...options(), firstLane: site })).toBe(3);
      expect(seen).toEqual(['site-health', 'audits while crawling', 'analytics']);
    } finally {
      for (const spy of spies) spy.mockRestore();
      await db.destroy();
    }
  });
  it('passes the same live budget to periodic work and stops within a phase', async () => {
    let clock = 0;
    let processed = 0;
    const drain = vi.fn(async () => 0);
    await tickAndDrain(
      {
        periodic: [
          {
            name: 'batch',
            run: async (canAdmit) => {
              while (canAdmit()) {
                processed++;
                clock = 101;
              }
            },
          },
        ],
        lanes: [{ name: 'tasks', run: drain }],
      },
      { ...options(), now: () => clock },
    );
    expect(processed).toBe(1);
    expect(drain).not.toHaveBeenCalled();
  });
  it('keeps an idle drain until deferred work is due within the budget', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-07T00:00:00Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let due: Date | null = new Date(Date.now() + 2000);
    let deferred = 1;
    const pauses: number[] = [];
    const tasks = await drainLanes(
      [
        {
          name: 'site-health',
          run: async () => {
            if (!deferred || pauses.length === 0) return 0;
            deferred = 0;
            due = null;
            return 1;
          },
          nextDue: async () => due,
        },
      ],
      { ...options(), deadline: 10_000, pause: async (ms) => pauses.push(ms) },
    );
    expect(tasks).toBe(1);
    expect(pauses).toEqual([2000]);
  });

  it('leaves work due after the deadline instead of pausing past it', async () => {
    const pause = vi.fn(async () => undefined);
    const tasks = await drainLanes(
      [
        {
          name: 'site-health',
          run: async () => 0,
          nextDue: async () => new Date(Date.now() + 60_000),
        },
      ],
      { ...options(), deadline: 10_000, pause },
    );
    expect(tasks).toBe(0);
    expect(pause).not.toHaveBeenCalled();
  });

  it('pauses only within the remaining budget and backs off on due-but-unclaimed work', () => {
    expect(idlePause(null, 10_000, 5000)).toBeNull();
    expect(idlePause(40, 300, 5000)).toBe(40);
    expect(idlePause(0, 10_000, 5000)).toBe(250);
    expect(idlePause(0, 200, 5000)).toBeNull();
    expect(idlePause(60_000, 300_000, 5000)).toBe(5000);
    expect(idlePause(9000, 8000, 5000)).toBeNull();
  });

  it('reports the earlier of deferred Site Health work and a lease that will expire', async () => {
    const db = createDatabase(testConfig({}), { execution: true });
    const fixtures = new SiteFixtures(db);
    try {
      const seed = await fixtures.crawl('running');
      const worker = new SiteHealthWorker(db, {
        taskScope: { workspaceId: seed.workspaceId, crawlId: seed.crawlId },
      });
      expect(await worker.nextDue()).toBeNull();
      const later = new Date(Date.now() + 30_000);
      const expiry = new Date(Date.now() + 5000);
      const [deferred, running] = [await fixtures.task(seed), await fixtures.task(seed)];
      await db
        .updateTable('site_crawl_tasks')
        .set({ available_at: later })
        .where('id', '=', deferred)
        .execute();
      await db
        .updateTable('site_crawl_tasks')
        .set({ status: 'running', lease_owner: 'dead-worker', lease_expires_at: expiry })
        .where('id', '=', running)
        .execute();
      expect((await worker.nextDue())?.getTime()).toBe(expiry.getTime());
      await db
        .updateTable('site_crawl_tasks')
        .set({ status: 'succeeded', lease_owner: null, lease_expires_at: null })
        .where('id', '=', running)
        .execute();
      expect((await worker.nextDue())?.getTime()).toBe(later.getTime());
    } finally {
      await fixtures.cleanup();
      await db.destroy();
    }
  });

  it('releases a contended Site Health task without failing the lane or charging an attempt', async () => {
    const db = createDatabase(testConfig({ DB_LOCK_TIMEOUT_MS: '200' }), { execution: true });
    const fixtures = new SiteFixtures(db);
    const restore = setLogSink(() => {});
    try {
      const seed = await fixtures.crawl('running');
      const id = await fixtures.task(seed);
      const worker = new SiteHealthWorker(db, {
        taskScope: { workspaceId: seed.workspaceId, crawlId: seed.crawlId },
        executors: { link_metrics: async () => {} },
      });
      let release = () => {};
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      let locked = () => {};
      const holding = new Promise<void>((resolve) => {
        locked = resolve;
      });
      const sibling = db.transaction().execute(async (trx) => {
        await trx
          .selectFrom('site_crawls')
          .select('id')
          .where('id', '=', seed.crawlId)
          .forUpdate()
          .execute();
        locked();
        await released;
      });
      await holding;
      try {
        expect(await worker.runOnce(1)).toBe(1);
      } finally {
        release();
        await sibling;
      }
      expect(
        await db
          .selectFrom('site_crawl_tasks')
          .select(['status', 'attempt_count', 'conflict_count', 'lease_owner', 'error_code'])
          .where('id', '=', id)
          .executeTakeFirstOrThrow(),
      ).toEqual({
        status: 'retry_wait',
        attempt_count: 0,
        conflict_count: 1,
        lease_owner: null,
        error_code: 'db_conflict',
      });
    } finally {
      setLogSink(restore);
      await fixtures.cleanup();
      await db.destroy();
    }
  });

  it('returns a Site Health task stopped with its runner to the queue without charging an attempt', async () => {
    const db = createDatabase(testConfig({}), { execution: true });
    const fixtures = new SiteFixtures(db);
    try {
      const seed = await fixtures.crawl('running');
      const id = await fixtures.task(seed);
      const stop = new AbortController();
      const worker = new SiteHealthWorker(db, {
        taskScope: { workspaceId: seed.workspaceId, crawlId: seed.crawlId },
        signal: stop.signal,
        executors: {
          link_metrics: async () => {
            stop.abort();
          },
        },
      });
      expect(await worker.runOnce(1)).toBe(1);
      expect(
        await db
          .selectFrom('site_crawl_tasks')
          .select(['status', 'attempt_count', 'lease_owner', 'error_code'])
          .where('id', '=', id)
          .executeTakeFirstOrThrow(),
      ).toEqual({
        status: 'retry_wait',
        attempt_count: 0,
        lease_owner: null,
        error_code: 'runner_stopped',
      });
    } finally {
      await fixtures.cleanup();
      await db.destroy();
    }
  });

  it('names the failed lanes so the others can still get a successor', async () => {
    const restore = setLogSink(() => {});
    try {
      const error = await drainLanes(
        [
          {
            name: 'bad',
            run: async () => {
              throw new Error('database unavailable');
            },
          },
          { name: 'good', run: vi.fn().mockResolvedValueOnce(1).mockResolvedValue(0) },
        ],
        options(),
      ).catch((caught: unknown) => caught);
      if (!(error instanceof LaneFailures)) throw new Error('expected lane failures');
      expect([...error.lanes]).toEqual(['bad']);
      expect(error.tasks).toBe(1);
    } finally {
      setLogSink(restore);
    }
  });

  it('starts a successor only for work due within a fresh budget, reporting a refused start', async () => {
    const start = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const live = new AbortController().signal;
    const lanes = [
      { name: 'good', run: async () => 0, nextDue: async () => new Date(Date.now() + 1000) },
    ];
    expect(await startSuccessor({ lanes, budgetMs: 300_000, signal: live, start })).toBe(true);
    expect(await startSuccessor({ lanes, budgetMs: 500, signal: live, start })).toBe(false);
    expect(await startSuccessor({ lanes, budgetMs: 300_000, signal: live, start })).toBe(false);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('hands over at the lead before the deadline, never after the drain ended', async () => {
    const successor = vi.fn(async () => true);
    const live = new AbortController().signal;
    expect(await handOver({ delayMs: 1, signal: live, successor })).toBe(true);
    expect(await handOver({ delayMs: 60_000, signal: AbortSignal.abort(), successor })).toBe(false);
    expect(await handOver({ delayMs: -5, signal: live, successor })).toBe(false);
    expect(successor).toHaveBeenCalledTimes(1);
  });

  it('drains successors into earlier lanes before declaring idle', async () => {
    let earlier = 0,
      later = 1;
    const seen: string[] = [];
    const tasks = await drainLanes(
      [
        {
          name: 'earlier',
          run: async () => {
            seen.push('earlier');
            const count = earlier;
            earlier = 0;
            return count;
          },
        },
        {
          name: 'later',
          run: async () => {
            seen.push('later');
            if (!later) return 0;
            later--;
            earlier++;
            return 1;
          },
        },
      ],
      options(),
    );
    expect(tasks).toBe(2);
    expect(seen).toEqual(['earlier', 'later', 'earlier', 'later', 'earlier', 'later']);
  });

  it("runs one lane's queued work while another lane holds its claim window", async () => {
    const released = Promise.withResolvers<void>();
    const order: string[] = [];
    let queued = 3;
    const tasks = await drainLanes(
      [
        {
          name: 'site-health',
          run: async () => {
            if (order.includes('site claimed')) return 0;
            order.push('site claimed');
            await Promise.race([released.promise, sleep(1000)]);
            order.push('site settled');
            return 1;
          },
        },
        {
          name: 'audits',
          run: async () => {
            if (!queued) {
              released.resolve();
              return 0;
            }
            queued--;
            order.push('audit');
            return 1;
          },
        },
      ],
      { ...options(), deadline: Number.POSITIVE_INFINITY },
    );
    expect(tasks).toBe(4);
    expect(order).toEqual(['site claimed', 'audit', 'audit', 'audit', 'site settled']);
  });

  it('lets grouped lanes take turns while an ungrouped lane runs alongside', async () => {
    const order: string[] = [];
    let crawling = 0;
    let overlapped = false;
    const crawler = (name: string) => {
      let left = 2;
      return {
        name,
        group: 'web-fetch',
        run: async () => {
          if (!left) return 0;
          left--;
          crawling++;
          overlapped ||= crawling > 1;
          order.push(name);
          await sleep(10);
          crawling--;
          return 1;
        },
      };
    };
    let auditsAlongside = false;
    let audited = false;
    await drainLanes(
      [
        crawler('analytics'),
        crawler('site-health'),
        {
          name: 'audits',
          run: async () => {
            if (audited) return 0;
            audited = true;
            auditsAlongside = crawling === 1;
            return 1;
          },
        },
      ],
      { ...options(), deadline: Number.POSITIVE_INFINITY },
    );
    expect(order).toEqual(['analytics', 'site-health', 'analytics', 'site-health']);
    expect(overlapped).toBe(false);
    expect(auditsAlongside).toBe(true);
  });

  it('tells a grouped lane whether a peer of its group has work due, and an ungrouped lane to yield', async () => {
    let peerDue: Date | null = null;
    let probeFails = false;
    const grouped: (boolean | string)[] = [];
    const ungrouped: boolean[] = [];
    await drainLanes(
      [
        {
          name: 'analytics',
          group: 'web-fetch',
          run: async () => 0,
          nextDue: async () => {
            if (probeFails) throw new Error('probe failed');
            return peerDue;
          },
        },
        {
          name: 'site-health',
          group: 'web-fetch',
          run: async (_canAdmit, peersDue) => {
            grouped.push(await peersDue());
            peerDue = new Date(Date.now() - 1000);
            grouped.push(await peersDue());
            peerDue = null;
            probeFails = true;
            grouped.push(await peersDue().catch(() => 'rejected'));
            probeFails = false;
            return 0;
          },
        },
        {
          name: 'audits',
          run: async (_canAdmit, peersDue) => {
            ungrouped.push(await peersDue());
            return 0;
          },
        },
      ],
      options(),
    );
    expect(grouped).toEqual([false, true, 'rejected']);
    expect(ungrouped).toEqual([true]);
  });

  it('polls an idle lane for new work while another lane stays busy', async () => {
    let busy = true;
    let picked = 0;
    let queued = 0;
    await drainLanes(
      [
        {
          name: 'site-health',
          run: async () => {
            if (!busy) return 0;
            setTimeout(() => (queued = 1), 20);
            await sleep(200);
            busy = false;
            return 1;
          },
        },
        {
          name: 'audits',
          run: async () => {
            if (!queued) return 0;
            queued = 0;
            picked = Number(busy);
            return 1;
          },
        },
      ],
      { ...options(), deadline: Number.POSITIVE_INFINITY, idlePollMs: 50 },
    );
    expect(picked).toBe(1);
  });

  it.each(['deadline', 'signal'])(
    'finishes claimed work but admits nothing after %s',
    async (reason) => {
      let clock = 0;
      const stop = new AbortController();
      const second = vi.fn(async () => 1);
      const completed: string[] = [];
      await drainLanes(
        [
          {
            name: 'first',
            run: async () => {
              if (reason === 'signal') stop.abort();
              else clock = 101;
              await Promise.resolve();
              completed.push('settled');
              return 1;
            },
          },
          { name: 'second', run: second },
        ],
        { ...options(), signal: stop.signal, now: () => clock },
      );
      expect(completed).toEqual(['settled']);
      expect(second).not.toHaveBeenCalled();
    },
  );

  it('tries independent owners once after a lane failure and reports failure', async () => {
    const bad = vi.fn(async () => {
      throw new Error('database unavailable');
    });
    const good = vi.fn().mockResolvedValueOnce(1).mockResolvedValue(0);
    const restore = setLogSink(() => {});
    try {
      await expect(
        drainLanes(
          [
            { name: 'bad', run: bad },
            { name: 'good', run: good },
          ],
          options(),
        ),
      ).rejects.toThrow('Runner lanes failed');
      expect(bad).toHaveBeenCalledTimes(1);
      expect(good).toHaveBeenCalledTimes(2);
    } finally {
      setLogSink(restore);
    }
  });

  it('runs a crash suspect lane alone before any other lane starts', async () => {
    const order: string[] = [];
    let suspects = 2;
    let running = 0;
    const lane = (name: string, solo?: true) => ({
      name,
      ...(solo ? { solo } : {}),
      run: async () => {
        running++;
        order.push(running > 1 ? `${name} overlapped` : name);
        await sleep(5);
        running--;
        if (name === 'suspects') return suspects ? (suspects--, 1) : 0;
        return 0;
      },
    });
    const tasks = await drainLanes([lane('audits'), lane('suspects', true), lane('analytics')], {
      ...options(),
      deadline: Number.POSITIVE_INFINITY,
    });
    expect(tasks).toBe(2);
    expect(order).toEqual(['suspects', 'suspects', 'suspects', 'audits', 'analytics']);
  });

  it('idles a lane after a transient database error and retries it after the backoff', async () => {
    let clock = 0;
    const lockTimeout = Object.assign(new Error('canceling statement due to lock timeout'), {
      code: '55P03',
    });
    const calls: string[] = [];
    let left = 1;
    const tasks = await drainLanes(
      [
        {
          name: 'audits',
          run: async () => {
            if (!calls.length) {
              calls.push('failed');
              throw lockTimeout;
            }
            calls.push('retried');
            return left ? (left--, 1) : 0;
          },
        },
      ],
      {
        ...options(),
        deadline: Number.POSITIVE_INFINITY,
        now: () => clock,
        pause: async (ms) => {
          clock += ms;
        },
      },
    );
    expect(tasks).toBe(1);
    expect(calls).toEqual(['failed', 'retried', 'retried']);
    expect(clock).toBe(laneRetryDelay(1));
  });

  it('fails a lane on a non-transient error, or on its third transient error in a row', async () => {
    let clock = 0;
    const restore = setLogSink(() => {});
    const poolTimeout = new Error('timeout exceeded when trying to connect');
    const transient = vi.fn(async () => {
      throw poolTimeout;
    });
    const broken = vi.fn(async () => {
      throw new TypeError('bad state');
    });
    try {
      const error = await drainLanes(
        [
          { name: 'transient', run: transient },
          { name: 'broken', run: broken },
        ],
        {
          ...options(),
          deadline: Number.POSITIVE_INFINITY,
          now: () => clock,
          pause: async (ms) => {
            clock += ms;
          },
        },
      ).catch((caught: unknown) => caught);
      if (!(error instanceof LaneFailures)) throw new Error('expected lane failures');
      expect([...error.lanes].sort()).toEqual(['broken', 'transient']);
      expect(transient).toHaveBeenCalledTimes(3);
      expect(broken).toHaveBeenCalledTimes(1);
    } finally {
      setLogSink(restore);
    }
  });

  it('answers at the tick budget while a slow phase runs on, and skips it until it ends', async () => {
    const slow = Promise.withResolvers<void>();
    const later = vi.fn(async () => undefined);
    const phases = [
      { name: 'slow', run: () => slow.promise },
      { name: 'later', run: later },
    ];
    const tick = () =>
      runPeriodic(phases, {
        signal: new AbortController().signal,
        deadline: performance.now() + 20,
      });
    expect(await tick()).toEqual([]);
    expect(later).not.toHaveBeenCalled();
    expect(await tick()).toEqual([]);
    expect(later).toHaveBeenCalledTimes(1);
    slow.resolve();
    await slow.promise;
    await sleep(0);
    expect(await tick()).toEqual([]);
    expect(later).toHaveBeenCalledTimes(2);
  });

  it('runs periodic work once before draining, and preserves remaining budget', async () => {
    let clock = 0;
    const seen: string[] = [];
    await tickAndDrain(
      {
        periodic: [
          {
            name: 'schedules',
            run: async () => {
              seen.push('scheduled');
              clock = 60;
            },
          },
        ],
        lanes: [
          {
            name: 'tasks',
            run: async () => {
              seen.push('settled');
              clock = 101;
              return 1;
            },
          },
        ],
      },
      { ...options(), now: () => clock },
    );
    expect(seen).toEqual(['scheduled', 'settled']);
  });

  it('still drains and runs other phases after one periodic owner fails', async () => {
    const completed = vi.fn(async () => 0);
    const restore = setLogSink(() => {});
    try {
      await expect(
        tickAndDrain(
          {
            periodic: [
              {
                name: 'failed',
                run: async () => {
                  throw new Error('failed');
                },
              },
              { name: 'other', run: completed },
            ],
            lanes: [{ name: 'drain', run: completed }],
          },
          options(),
        ),
      ).rejects.toThrow('Tick failed');
      expect(completed).toHaveBeenCalledTimes(2);
    } finally {
      setLogSink(restore);
    }
  });
});

it('refuses arbitrary credential destinations, unbounded pools and unprotected Cloud Run API startup', () => {
  expect(() => executionSettings({ CLOUD_RUN_RUNNER_JOB: 'https://example.test/job' })).toThrow();
  expect(() => executionSettings({ RUNNER_DB_POOL_SIZE: '5' })).toThrow();
  expect(() => executionSettings({ RUNNER_BUDGET_SECONDS: '0' })).toThrow();
  expect(() => executionSettings({ K_SERVICE: 'api' })).toThrow();
  expect(() => executionSettings({ CITELADDER_ORIGIN_TOKEN_PREVIOUS: 'a'.repeat(32) })).toThrow();
  const job = 'projects/p/locations/us-central1/jobs/citeladder-runner';
  expect(
    executionSettings({ CLOUD_RUN_RUNNER_JOB: job, CLOUD_RUN_JOB: 'citeladder-runner' }),
  ).toMatchObject({
    runnerJob: job,
    protectOrigin: false,
  });
  expect(() => executionSettings({ CLOUD_RUN_RUNNER_JOB: job })).toThrow();
});
