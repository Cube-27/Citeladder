import { setTimeout as sleep } from 'node:timers/promises';
import { loadConfig } from '../config.ts';
import { handoverLeadMs, runnerStop } from '../config/execution.ts';
import { createDatabase } from '../db/database.ts';
import { getLogger } from '../logging.ts';
import {
  drainLanes,
  exclusiveDrain,
  LaneFailures,
  nextDueDelay,
  tickAndDrain,
  type RunnerLane,
} from './runner.ts';
import { runnerOwners, type RunnerOwners } from './runner-owners.ts';
import { runnerStarter } from './start-runner.ts';

const logger = () => getLogger('workers.runner');

export async function runExecution(tick: boolean) {
  const config = loadConfig();
  const db = createDatabase(config, { execution: true });
  const leaseDb = createDatabase(config, { execution: true, leases: true });
  const stop = new AbortController();
  const budgetMs = config.execution.budgetSeconds * 1000;
  const lanesStop = AbortSignal.any([
    stop.signal,
    AbortSignal.timeout(budgetMs + runnerStop.laneGraceMs),
  ]);
  const held: { owners: RunnerOwners | null } = { owners: null };
  const forceStop = async (reason: string) => {
    const released = held.owners
      ? await Promise.race([
          held.owners.release().catch(() => 0),
          sleep(runnerStop.releaseCapMs).then(() => 0),
        ])
      : 0;
    logger().warning('runner_forced_stop', { reason, released });
    process.exit(0);
  };
  const hardStop = setTimeout(() => void forceStop('deadline'), budgetMs + runnerStop.hardStopMs);
  hardStop.unref();
  const shutdown = () => {
    stop.abort();
    setTimeout(() => void forceStop('signal'), runnerStop.shutdownGraceMs).unref();
  };
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, shutdown);
  const deadline = performance.now() + budgetMs;
  try {
    const options = { signal: stop.signal, deadline };
    const exclusive = exclusiveDrain(config, options);
    const start = runnerStarter(config, db);
    const drained = new AbortController();
    let handover = Promise.resolve(false);
    const begin = async () => {
      const built = await runnerOwners(db, config, { signal: lanesStop, leaseDb });
      held.owners = built;
      handover = handOver({
        delayMs: deadline - handoverLeadMs - performance.now(),
        signal: AbortSignal.any([stop.signal, drained.signal]),
        successor: (signal) =>
          startSuccessor({ lanes: built.lanes, budgetMs, signal, start: () => start('handover') }),
      });
      return built;
    };
    let tasks = 0;
    let failure: unknown = null;
    try {
      tasks = await (tick
        ? tickAndDrain(await begin(), options, exclusive)
        : exclusive(async (signal) => drainLanes((await begin()).lanes, { ...options, signal })));
    } catch (error) {
      failure = error;
      if (error instanceof LaneFailures) tasks = error.tasks;
    }
    drained.abort();
    const ran = held.owners;
    const failed = failure instanceof LaneFailures ? failure.lanes : new Set<string>();
    const handedOver = await handover;
    const released = ran ? await ran.release() : 0;
    const successor =
      ran !== null &&
      (handedOver ||
        (await startSuccessor({
          lanes: ran.lanes.filter((lane) => !failed.has(lane.name)),
          budgetMs,
          signal: stop.signal,
          start,
        })));
    logger().info('runner_completed', {
      tick,
      tasks,
      drained: ran !== null,
      successor,
      handover: handedOver,
      released,
      failed_lanes: [...failed],
      failed: failure !== null,
      stopped: stop.signal.aborted,
      budget_exhausted: performance.now() >= deadline,
    });
    if (failure !== null) throw failure;
  } finally {
    clearTimeout(hardStop);
    for (const signal of ['SIGTERM', 'SIGINT'] as const) process.removeListener(signal, shutdown);
    await Promise.all([db.destroy(), leaseDb.destroy()]);
  }
}

export async function handOver(options: {
  delayMs: number;
  signal: AbortSignal;
  successor: (signal: AbortSignal) => Promise<boolean>;
}): Promise<boolean> {
  if (options.delayMs <= 0) return false;
  try {
    await sleep(options.delayMs, undefined, { signal: options.signal });
  } catch {
    return false;
  }
  return options.successor(options.signal);
}

export async function startSuccessor(options: {
  lanes: readonly RunnerLane[];
  budgetMs: number;
  signal: AbortSignal;
  start: () => Promise<boolean>;
}): Promise<boolean> {
  if (options.signal.aborted) return false;
  const due = await nextDueDelay(options.lanes);
  if (options.signal.aborted || due === null || due >= options.budgetMs) return false;
  return options.start();
}
