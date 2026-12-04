import { meterFor } from '../billing/metering.ts';
import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { parseUuid } from '../http/uuid.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { configuredGateway } from '../perception/model-call.ts';
import { listGroups } from '../probes/objection-groups.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { discoverySettings } from '../projects/discovery-inputs.ts';
import {
  createResearchClient,
  ResearchBudget,
  type ResearchTransport,
} from '../projects/research-evidence.ts';
import {
  payloadCount,
  payloadString,
  taskProject,
  TerminalExecutorError,
  type Executor,
} from '../queue/executor.ts';
import type { QueueTask } from '../queue/task-queue.ts';
import { extractMentions } from './extract.ts';
import type { Spend } from './model.ts';
import { persistRun, praiseGroups } from './persist.ts';
import { hostOf, listingCalls, monthsBefore, planQueries } from './plan.ts';
import { listingChannels, mostVisibleProducts, researchListings } from './products.ts';
import { readPages, searchCandidates, typeCandidates } from './research.ts';
import { runSources } from './run-views.ts';
import { projectSites } from './sites.ts';
import {
  ACTIVE_RUN_STATUSES,
  addRunCost,
  endRun,
  lockRun,
  markStage,
  reusablePages,
} from './runs.ts';
import { customerVoiceDepthSchema } from '@citeladder/contracts/customer-voice';

const cv = policy.customer_voice;

function runScope(db: Database, task: QueueTask) {
  const runId = parseUuid(payloadString(task, 'run_id'));
  if (runId === null) throw new Error('customer_voice_run payload missing run_id');
  return taskProject(db, task).then((projectId) => ({
    workspaceId: task.workspace_id,
    projectId,
    runId,
  }));
}

function loadRun(db: Database, scope: Scope & { runId: string }) {
  return db
    .selectFrom('customer_voice_runs as r')
    .innerJoin('projects as p', (join) =>
      join.onRef('p.id', '=', 'r.project_id').onRef('p.workspace_id', '=', 'r.workspace_id'),
    )
    .selectAll('r')
    .select('p.website_url')
    .where('r.workspace_id', '=', scope.workspaceId)
    .where('r.project_id', '=', scope.projectId)
    .where('r.id', '=', scope.runId)
    .executeTakeFirst();
}

function ownDomain(websiteUrl: string) {
  try {
    return hostOf(websiteUrl);
  } catch {
    return '';
  }
}

export type RunDependencies = {
  gateway: () => ModelGateway | null;
  transport: ResearchTransport;
};

const LIVE: RunDependencies = { gateway: configuredGateway, transport: fetch };

export function customerVoiceRun(deps: RunDependencies = LIVE): Executor {
  return async (task, { db, checkCancelled }) => {
    const scope = await runScope(db, task);
    const run = await loadRun(db, scope);
    if (!run || !ACTIVE_RUN_STATUSES.includes(run.status)) return;
    const raw = deps.gateway();
    if (!raw) throw new TerminalExecutorError('model_not_configured');
    const settings = discoverySettings(process.env);
    if (!settings.keenable_api_key)
      throw new TerminalExecutorError('external_research_unavailable');
    const depthName = customerVoiceDepthSchema.parse(run.depth);
    const depth = cv.depths[depthName];
    const sources = runSources(run.sources);
    const sites = await projectSites(db, scope, run.country_code);
    const since = monthsBefore(run.created_at, run.months);
    const meter = meterFor(db, task.workspace_id, { held: true });
    const gateway = meter.gateway(raw, 'customer_voice_research');
    const metered = { meter, feature: 'customer_voice_research' } as const;
    const client = createResearchClient(
      settings,
      new ResearchBudget(depth.searches + depth.pages),
      deps.transport,
      metered,
    );
    const planned = payloadCount(task, 'products') ?? 0;
    const shelf = (await mostVisibleProducts(db, scope)).slice(0, planned);
    const channels = listingChannels(run.country_code, ownDomain(run.website_url));
    const calls = listingCalls(shelf.length, channels.length - 1);
    const listingClient = createResearchClient(
      settings,
      new ResearchBudget(calls.searches + calls.pages),
      deps.transport,
      metered,
    );
    const spend: Spend = { microusd: 0 };
    const flush = async () => {
      const microusd = spend.microusd;
      spend.microusd = 0;
      await addRunCost(db, scope, microusd);
    };
    const stage = async (update: Parameters<typeof markStage>[2]) => {
      await flush();
      await markStage(db, scope, update);
    };
    try {
      await stage({ stage: 'searching' });
      await checkCancelled('customer_voice_search');
      const found = await searchCandidates(client, {
        queries: planQueries({
          brand: run.brand_name,
          sites,
          sources,
          depth: depthName,
        }),
        perSearch: depth.results_per_search,
        since,
        ownDomain: ownDomain(run.website_url),
        brand: run.brand_name,
        spend,
      });
      if (found.failed) throw new TerminalExecutorError('customer_voice_search_failed');
      const stored = await reusablePages(db, scope, {
        sources,
        hashes: found.candidates.map((candidate) => candidate.urlHash),
        at: run.created_at,
      });
      const reused = stored.slice(0, depth.pages);
      const known = new Set(stored.map((page) => page.url_hash));
      const wanted = depth.pages - reused.length;
      const typed =
        wanted > 0
          ? await typeCandidates(gateway, {
              candidates: found.candidates.filter((candidate) => !known.has(candidate.urlHash)),
              sites,
              sources,
              spend,
            })
          : [];
      await stage({
        stage: 'reading',
        searches: found.searches,
        pages_planned: reused.length + Math.min(wanted, typed.length),
      });
      await checkCancelled('customer_voice_fetch');
      const read = await readPages(client, {
        pages: typed,
        brand: run.brand_name,
        limit: wanted,
        spend,
      });
      await stage({ stage: 'grouping', pages_read: reused.length + read.length });
      const [objectionGroups, praise] = await Promise.all([
        listGroups(db, scope),
        listGroups(db, praiseGroups(scope)),
      ]);
      let stopped = false;
      const [extracted, listed] = await Promise.allSettled([
        extractMentions(gateway, {
          brand: run.brand_name,
          website: run.website_url,
          pages: read,
          objectionGroups,
          praiseGroups: praise,
          spend,
          beforeCall: () => checkCancelled('customer_voice_extract'),
        }).then(
          (value) => {
            stopped = value.unanswered;
            return value;
          },
          (error: unknown) => {
            stopped = true;
            throw error;
          },
        ),
        researchListings(listingClient, {
          products: shelf,
          channels,
          brand: run.brand_name,
          spend,
          stopped: () => stopped,
          beforeCall: () => checkCancelled('customer_voice_listings'),
        }),
      ]);
      if (extracted.status === 'rejected') throw extracted.reason;
      await checkCancelled('customer_voice_listings');
      const extraction = extracted.value;
      if (extraction.unanswered)
        throw new TerminalExecutorError('customer_voice_extraction_failed');
      await stage({ stage: 'matching' });
      return {
        error: null,
        persist: persistRun(scope, {
          searches: found.searches,
          reused,
          pages: extraction.pages,
          mentions: extraction.mentions,
          quotesTotal: extraction.total,
          newObjectionGroups: extraction.newObjectionGroups,
          newPraiseGroups: extraction.newPraiseGroups,
          listings: listed.status === 'fulfilled' ? listed.value : [],
          model: { provider: raw.adapter, model: raw.model },
        }),
      };
    } finally {
      await flush();
    }
  };
}

export async function compensateCustomerVoiceRun(db: Database, task: QueueTask) {
  const scope = await runScope(db, task);
  await db.transaction().execute(async (trx) => {
    const run = await lockRun(trx, scope, scope.runId);
    if (!run || !ACTIVE_RUN_STATUSES.includes(run.status)) return;
    await endRun(trx, run, {
      status: 'failed',
      errorCode: (task.error_code || 'customer_voice_run_failed').slice(0, 64),
      at: new Date(),
    });
  });
}
