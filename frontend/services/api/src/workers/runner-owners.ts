import { randomUUID } from 'node:crypto';
import { crawlLogTick } from '../crawl-logs/maintenance.ts';
import { policy, type ServiceConfig } from '../config.ts';
import { resolveSettingSpec } from '../config/settings.ts';
import { loadWorkerSettings } from '../config/analytics.ts';
import { observeDatabaseSize, type Database } from '../db/database.ts';
import { createAgentBindings } from '../agent/bindings.ts';
import { auditRuntime } from '../audits/config.ts';
import { auditProjections } from '../audits/projections.ts';
import { AuditMaintenance } from '../audits/maintenance.ts';
import { recoverBilling } from '../billing/recovery.ts';
import { settleAbandonedCalls } from '../billing/metering.ts';
import { reconcileResearch } from '../search-intelligence/maintenance.ts';
import { settleResearchCharges } from '../search-intelligence/charges.ts';
import { recoverAnalyticsLeases } from '../queue/analytics-recovery.ts';
import {
  recoverDiscoveryLeases,
  recoverIntegrationLeases,
  releaseOwnedLeases,
} from '../queue/recovery.ts';
import {
  ANALYTICS_LANE,
  DISCOVERY_LANE,
  INTEGRATION_LANE,
  SITE_HEALTH_LANE,
  type Suspects,
} from '../queue/task-queue.ts';
import { AnalyticsWorker } from './analytics-worker.ts';
import {
  ANALYTICS_COMPUTE_KINDS,
  ANALYTICS_KIND_NAMES,
  ANALYTICS_WEB_FETCH_KINDS,
} from './analytics-kinds.ts';
import { DiscoveryWorker } from './discovery-worker.ts';
import { IntegrationWorker } from './integration-worker.ts';
import { IntegrationDispatcher } from './integration-dispatcher.ts';
import { AgentWorker } from './agent-worker.ts';
import { AuditWorker } from '../audits/worker.ts';
import { AuditScheduler, schedulerSettings } from './audit-scheduler.ts';
import { CrawlScheduler, crawlSchedulerSettings } from './crawl-scheduler.ts';
import { CustomerVoiceScheduler } from './customer-voice-scheduler.ts';
import { SiteHealthWorker } from './site-health-worker.ts';
import { integrationSettings } from '../integrations/config.ts';
import { siteWorkerSettings } from '../site-health/runtime.ts';
import { cleanupMcpProtocol } from '../mcp/maintenance.ts';
import { pruneSecurityEvents, pruneUsageWindows } from '../abuse/usage.ts';
import { purgeApiIdempotency } from '../public-api/idempotency.ts';
import { purgeExpiredTrialProjects } from '../projects/trial-purge.ts';
import { notifyVerifiedSignups } from '../auth/signup-notifications.ts';
import { maintainLease } from '../queue/heartbeat.ts';
import type { RunnerLane } from './runner.ts';

async function untilAdmissionEnds<T>(
  canAdmit: () => boolean,
  work: (signal: AbortSignal) => Promise<T>,
  pollMs = 1_000,
): Promise<T> {
  const admission = maintainLease(() => Promise.resolve(canAdmit()), pollMs);
  try {
    return await work(admission.signal);
  } finally {
    await admission.stop();
  }
}

export type RunnerOwnerOptions = { signal?: AbortSignal; leaseDb?: Database };

export async function runnerOwners(
  db: Database,
  config: ServiceConfig,
  options: RunnerOwnerOptions = {},
) {
  const { signal, leaseDb } = options;
  const env = config.settings;
  const runtime = auditRuntime(env);
  const slots = Math.max(1, config.execution.poolSize - 1);
  runtime.audits.worker_concurrency = Math.min(
    runtime.audits.worker_concurrency,
    runtime.audits.runner_in_flight,
  );
  const projections = auditProjections(db);
  const analyticsSettings = loadWorkerSettings(env);
  const analyticsOwner = `runner-analytics:${randomUUID()}`;
  const analytics = (kinds: readonly string[], suspects: Suspects) =>
    new AnalyticsWorker(db, analyticsSettings, {
      owner: analyticsOwner,
      kinds,
      suspects,
      signal,
      leaseDb,
    });
  const compute = analytics(ANALYTICS_COMPUTE_KINDS, 'exclude');
  const fetching = analytics(ANALYTICS_WEB_FETCH_KINDS, 'exclude');
  const analyticsSuspects = analytics(ANALYTICS_KIND_NAMES, 'only');
  const discovery = new DiscoveryWorker(db, { env });
  const integration = new IntegrationWorker(db, undefined, integrationSettings(env));
  const agent = new AgentWorker(db, await createAgentBindings(db, env, config));
  const audit = new AuditWorker(
    db,
    runtime,
    String(resolveSettingSpec(policy.settings.encryption_key, env)),
    projections,
    { env },
  );
  const siteOwner = `runner-site:${randomUUID()}`;
  const siteWorker = (suspects: Suspects) =>
    new SiteHealthWorker(db, {
      settings: siteWorkerSettings(env),
      owner: siteOwner,
      signal,
      leaseDb,
      suspects,
    });
  const site = siteWorker('exclude');
  const siteSuspects = siteWorker('only');
  const owner = `runner-discovery:${randomUUID()}`;
  const maintenance = new AuditMaintenance(db, projections.finalize);
  const scheduler = new AuditScheduler(db, runtime, schedulerSettings(env));
  const crawlScheduler = new CrawlScheduler(db, crawlSchedulerSettings(env));
  const voiceScheduler = new CustomerVoiceScheduler(db);
  const dispatcher = new IntegrationDispatcher(db);
  const crawler = 'web-fetch';
  const billing = async (canAdmit: () => boolean) =>
    Object.values(await recoverBilling(db, config, undefined, canAdmit)).reduce(
      (sum, count) => sum + count,
      0,
    ) + (canAdmit() ? await settleAbandonedCalls(db) : 0);
  return {
    lanes: [
      {
        name: 'analytics-suspects',
        solo: true,
        run: () => analyticsSuspects.runOnce(),
        nextDue: () => analyticsSuspects.nextDue(),
      },
      {
        name: 'site-health-suspects',
        solo: true,
        run: (canAdmit) => siteSuspects.runOnce(1, canAdmit),
        nextDue: () => siteSuspects.nextDue(),
      },
      { name: 'analytics', run: () => compute.runOnce(), nextDue: () => compute.nextDue() },
      {
        name: 'analytics-fetch',
        group: crawler,
        run: () => fetching.runOnce(),
        nextDue: () => fetching.nextDue(),
      },
      {
        name: 'discovery',
        group: crawler,
        run: () => discovery.runOnce(owner, undefined, signal),
        nextDue: () => discovery.nextDue(),
      },
      {
        name: 'integrations',
        run: (canAdmit) => untilAdmissionEnds(canAdmit, (signal) => integration.runOnce(signal)),
        nextDue: () => integration.nextDue(),
      },
      { name: 'agent', run: () => agent.runOnce(), nextDue: () => agent.nextDue() },
      {
        name: 'audits',
        run: async (canAdmit) => {
          const reclaimed = await maintenance.recoverLeases(new Date(), canAdmit);
          return reclaimed + (canAdmit() ? await audit.drain(canAdmit) : 0);
        },
        nextDue: () => audit.nextDue(),
      },
      {
        name: 'site-health',
        group: crawler,
        run: (canAdmit, peersDue) =>
          site.drain(Math.min(site.settings.concurrency, slots), canAdmit, peersDue),
        nextDue: () => site.nextDue(),
      },
      { name: 'billing', run: billing },
    ] satisfies RunnerLane[],
    periodic: [
      {
        name: 'lease-recovery',
        run: async (canAdmit) =>
          (await recoverAnalyticsLeases(db, analyticsSettings.leaseReclaimBatchSize)) +
          (await site.recoverLeases()) +
          (await recoverDiscoveryLeases(db)) +
          (await recoverIntegrationLeases(db)) +
          (await maintenance.recoverLeases(new Date(), canAdmit)),
      },
      { name: 'database-size', run: () => observeDatabaseSize(db) },
      {
        name: 'mcp-protocol-cleanup',
        run: (canAdmit) => cleanupMcpProtocol(db, new Date(), canAdmit),
      },
      {
        name: 'api-idempotency-cleanup',
        run: (canAdmit) => purgeApiIdempotency(db, new Date(), canAdmit),
      },
      {
        name: 'usage-window-cleanup',
        run: (canAdmit) =>
          pruneUsageWindows(
            db,
            new Date(),
            Number(resolveSettingSpec(policy.abuse.usage_window_cleanup_batch, config.settings)),
            canAdmit,
          ),
      },
      {
        name: 'security-event-retention',
        run: (canAdmit) =>
          pruneSecurityEvents(
            db,
            new Date(),
            {
              retentionDays: Number(
                resolveSettingSpec(policy.abuse.security_event_retention_days, config.settings),
              ),
              batch: Number(
                resolveSettingSpec(policy.abuse.security_event_prune_batch, config.settings),
              ),
            },
            canAdmit,
          ),
      },
      {
        name: 'trial-data-purge',
        run: (canAdmit) => purgeExpiredTrialProjects(db, new Date(), canAdmit),
      },
      {
        name: 'signup-notices',
        run: (canAdmit) => notifyVerifiedSignups(db, config, new Date(), canAdmit),
      },
      { name: 'audit-maintenance', run: (canAdmit) => maintenance.runOnce(new Date(), canAdmit) },
      {
        name: 'research-recovery',
        run: async (canAdmit) =>
          (await reconcileResearch(db, new Date(), canAdmit)) +
          (await settleResearchCharges(db, new Date(), canAdmit)),
      },
      { name: 'audit-scheduler', run: (canAdmit) => scheduler.runOnce(scheduler.now(), canAdmit) },
      {
        name: 'crawl-scheduler',
        run: (canAdmit) => crawlScheduler.runOnce(crawlScheduler.now(), canAdmit),
      },
      {
        name: 'customer-voice-scheduler',
        run: (canAdmit) => voiceScheduler.runOnce(voiceScheduler.now(), canAdmit),
      },
      { name: 'integration-dispatcher', run: (canAdmit) => dispatcher.runOnce(canAdmit) },
      { name: 'crawl-log-maintenance', run: (canAdmit) => crawlLogTick(db, new Date(), canAdmit) },
      { name: 'billing-recovery', run: billing },
    ] satisfies RunnerLane[],
    release: async () =>
      (await releaseOwnedLeases(leaseDb ?? db, ANALYTICS_LANE, { owner: analyticsOwner })) +
      (await releaseOwnedLeases(leaseDb ?? db, SITE_HEALTH_LANE, { owner: siteOwner })) +
      (await releaseOwnedLeases(leaseDb ?? db, DISCOVERY_LANE, { owner })) +
      (await releaseOwnedLeases(leaseDb ?? db, INTEGRATION_LANE, { owner: integration.owner })),
  };
}

export type RunnerOwners = Awaited<ReturnType<typeof runnerOwners>>;
