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
  payloadString,
  taskProject,
  TerminalExecutorError,
  type Executor,
} from '../queue/executor.ts';
import type { QueueTask } from '../queue/task-queue.ts';
import { extractMentions } from './extract.ts';
import type { Spend } from './model.ts';
import { listPraiseGroups, persistRun } from './persist.ts';
import { hostOf, planQueries } from './plan.ts';
import { readPages, searchCandidates, typeCandidates } from './research.ts';
import { runSources } from './run-views.ts';
import { ACTIVE_RUN_STATUSES, addRunCost, endRun, lockRun, reusablePages } from './runs.ts';
import {
  customerVoiceDepthSchema,
  customerVoiceStageSchema,
} from '@citeladder/contracts/customer-voice';
import type { z } from 'zod';

const cv = policy.customer_voice;
type Stage = z.infer<typeof customerVoiceStageSchema>;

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

export function customerVoiceRun(
  deps: RunDependencies = { gateway: configuredGateway, transport: fetch },
): Executor {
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
    const meter = meterFor(db, task.workspace_id);
    const gateway = meter.gateway(raw, 'customer_voice_research');
    const client = createResearchClient(
      settings,
      new ResearchBudget(depth.searches + depth.pages),
      deps.transport,
      { meter, feature: 'customer_voice_research' },
    );
    const spend: Spend = { microusd: 0 };
    const flush = async () => {
      const microusd = spend.microusd;
      spend.microusd = 0;
      await addRunCost(db, scope, microusd);
    };
    const stage = async (next: Stage, fields: { searches?: number } = {}) => {
      await flush();
      await db
        .updateTable('customer_voice_runs')
        .set({
          status: 'running',
          stage: next,
          started_at: run.started_at ?? new Date(),
          updated_at: new Date(),
          ...fields,
        })
        .where('workspace_id', '=', scope.workspaceId)
        .where('id', '=', scope.runId)
        .where('status', 'in', ACTIVE_RUN_STATUSES)
        .execute();
    };
    try {
      await stage('searching');
      const reused = await reusablePages(db, scope, {
        depth: depthName,
        sources,
        at: run.created_at,
      });
      await checkCancelled('customer_voice_search');
      const found = await searchCandidates(client, {
        queries: planQueries({
          brand: run.brand_name,
          countryCode: run.country_code,
          sources,
          depth: depthName,
        }),
        perSearch: depth.results_per_search,
        excluded: new Set(reused.map((page) => page.url_hash)),
        ownDomain: ownDomain(run.website_url),
        spend,
      });
      if (found.failed && !reused.length)
        throw new TerminalExecutorError('customer_voice_search_failed');
      const typed = await typeCandidates(gateway, {
        candidates: found.candidates,
        countryCode: run.country_code,
        sources,
        spend,
      });
      await stage('reading', { searches: found.searches });
      await checkCancelled('customer_voice_fetch');
      const pages = await readPages(client, {
        pages: typed.slice(0, Math.max(0, depth.pages - reused.length)),
        spend,
      });
      await stage('grouping');
      const [objectionGroups, praiseGroups] = await Promise.all([
        listGroups(db, scope),
        listPraiseGroups(db, scope),
      ]);
      const extraction = await extractMentions(gateway, {
        brand: run.brand_name,
        pages,
        objectionGroups,
        praiseGroups,
        spend,
        beforeCall: () => checkCancelled('customer_voice_extract'),
      });
      await stage('matching');
      return {
        error: null,
        persist: persistRun(scope, {
          searches: found.searches,
          reused,
          pages,
          mentions: extraction.mentions,
          quotesTotal: extraction.total,
          newObjectionGroups: extraction.newObjectionGroups,
          newPraiseGroups: extraction.newPraiseGroups,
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
