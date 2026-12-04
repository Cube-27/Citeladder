import { randomUUID } from 'node:crypto';

import { asApiErrorCode } from '@citeladder/contracts/error-codes';
import type {
  CustomerVoiceDepth,
  CustomerVoiceEstimate,
  CustomerVoiceMonths,
  CustomerVoiceSource,
  customerVoiceStageSchema,
} from '@citeladder/contracts/customer-voice';
import { sql, type Updateable } from 'kysely';
import type { z } from 'zod';

import { enqueueAlertEvaluation } from '../alerts/triggers.ts';
import { holdProviderCredits, settleProviderCredits } from '../billing/metering.ts';
import { DAY_MS } from '../calendar-days.ts';
import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import type { CustomerVoiceRuns } from '../generated/db-schema.ts';
import { ApiError, notFound } from '../errors.ts';
import { gatewaySettings } from '../models/gateway.ts';
import { aiCreditBalance } from '../probes/status.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { cancelTask, enqueueTask } from '../queue/enqueue.ts';
import { estimateCredits } from './plan.ts';
import { mostVisibleProducts } from './products.ts';
import { runView } from './run-views.ts';
import { projectSites } from './sites.ts';

const cv = policy.customer_voice;
export const ACTIVE_RUN_STATUSES = ['queued', 'running'];

export type RunStage = z.infer<typeof customerVoiceStageSchema>;
export type RunChoice = {
  depth: CustomerVoiceDepth;
  sources: readonly CustomerVoiceSource[];
  months: CustomerVoiceMonths;
};
export type RunTrigger =
  | { kind: 'manual'; userId: string }
  | { kind: 'scheduled'; scheduleId: string; scheduledFor: Date };

export function reusablePages(
  db: Database,
  scope: Scope,
  found: { sources: readonly CustomerVoiceSource[]; hashes: readonly string[]; at: Date },
) {
  if (!found.hashes.length) return Promise.resolve([]);
  return db
    .selectFrom('customer_voice_pages')
    .distinctOn('url_hash')
    .select(['id', 'url', 'url_hash', 'domain', 'source_type', 'fetched_at'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('url_hash', 'in', [...found.hashes])
    .where('fetched_at', '>=', new Date(found.at.getTime() - cv.reuse_window_days * DAY_MS))
    .where('source_type', 'in', [...found.sources])
    .orderBy('url_hash')
    .orderBy('fetched_at', 'desc')
    .orderBy('id', 'desc')
    .execute();
}

function quote(
  choice: Pick<RunChoice, 'depth'>,
  market: { countryCode: string; products: number },
) {
  const gateway = gatewaySettings();
  return estimateCredits({
    depth: choice.depth,
    ...market,
    model: gateway.model,
    maxOutputTokens: gateway.maxOutputTokens,
  });
}

export async function estimateRun(
  db: Database,
  scope: Scope,
  choice: Pick<RunChoice, 'depth' | 'sources'>,
): Promise<CustomerVoiceEstimate> {
  const [project, balance] = await Promise.all([
    db
      .selectFrom('projects')
      .select('country_code')
      .where('workspace_id', '=', scope.workspaceId)
      .where('id', '=', scope.projectId)
      .executeTakeFirst(),
    aiCreditBalance(db, scope.workspaceId, new Date()),
  ]);
  if (!project) throw notFound('Project');
  const products = (await mostVisibleProducts(db, scope)).length;
  const estimate = quote(choice, { countryCode: project.country_code, products });
  const sites = await projectSites(db, scope, project.country_code);
  return {
    depth: choice.depth,
    sources: [...choice.sources],
    searches: estimate.searches + estimate.listingSearches,
    pages_max: estimate.pagesMax + estimate.listingPages,
    sites,
    credits: estimate.credits,
    balance,
  };
}

export function createRun(
  db: Database,
  scope: Scope,
  input: RunChoice & { trigger: RunTrigger; at?: Date },
) {
  return inTransaction(db, async (trx) => {
    const at = input.at ?? new Date();
    const project = await trx
      .selectFrom('projects')
      .select(['brand_name', 'country_code', 'language_code'])
      .where('workspace_id', '=', scope.workspaceId)
      .where('id', '=', scope.projectId)
      .forNoKeyUpdate()
      .executeTakeFirst();
    if (!project) throw notFound('Project');
    const active = await trx
      .selectFrom('customer_voice_runs')
      .select('id')
      .where('workspace_id', '=', scope.workspaceId)
      .where('project_id', '=', scope.projectId)
      .where('status', 'in', ACTIVE_RUN_STATUSES)
      .executeTakeFirst();
    if (active)
      throw new ApiError(409, 'Customer voice research is already running for this project', {
        code: asApiErrorCode('customer_voice_run_active'),
      });
    const products = (await mostVisibleProducts(trx, scope)).length;
    const estimate = quote(input, { countryCode: project.country_code, products });
    const id = randomUUID();
    const scheduled = input.trigger.kind === 'scheduled' ? input.trigger : null;
    await trx
      .insertInto('customer_voice_runs')
      .values({
        id,
        workspace_id: scope.workspaceId,
        project_id: scope.projectId,
        trigger: input.trigger.kind,
        schedule_id: scheduled?.scheduleId ?? null,
        scheduled_for: scheduled?.scheduledFor ?? null,
        status: 'queued',
        stage: null,
        depth: input.depth,
        sources: JSON.stringify(input.sources),
        months: input.months,
        country_code: project.country_code,
        language_code: project.language_code,
        brand_name: project.brand_name,
        estimated_credits: estimate.credits,
        cost_microusd: 0,
        searches: 0,
        pages_planned: estimate.pagesMax,
        pages_read: 0,
        pages_reused: 0,
        objections: 0,
        new_objections: 0,
        quotes_total: 0,
        quotes_verified: 0,
        extraction_version: cv.extraction_version,
        created_by_user_id: input.trigger.kind === 'manual' ? input.trigger.userId : null,
        created_at: at,
        updated_at: at,
      })
      .execute();
    const callId = await holdProviderCredits(
      trx,
      { workspaceId: scope.workspaceId, feature: 'customer_voice' },
      { provider: 'keenable', model: 'customer_voice' },
      estimate.credits,
    );
    const taskId = await enqueueTask(trx, {
      workspaceId: scope.workspaceId,
      projectId: scope.projectId,
      kind: cv.task_kind,
      payload: { run_id: id, products },
      keyParts: [id],
      maxAttempts: cv.task_max_attempts,
    });
    const row = await trx
      .updateTable('customer_voice_runs')
      .set({ platform_call_id: callId, analytics_task_id: taskId })
      .where('workspace_id', '=', scope.workspaceId)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return runView(row);
  });
}

export function lockRun(trx: Database, scope: Scope, runId: string) {
  return trx
    .selectFrom('customer_voice_runs')
    .selectAll()
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', runId)
    .forUpdate()
    .executeTakeFirst();
}

type RunResults = Pick<
  Updateable<CustomerVoiceRuns>,
  | 'searches'
  | 'pages_read'
  | 'pages_reused'
  | 'objections'
  | 'new_objections'
  | 'quotes_total'
  | 'quotes_verified'
  | 'model_provider'
  | 'model'
>;

type Ending = {
  status: 'succeeded' | 'failed' | 'cancelled';
  errorCode: string | null;
  at: Date;
  results?: RunResults;
};

export async function endRun(
  trx: Database,
  run: NonNullable<Awaited<ReturnType<typeof lockRun>>>,
  ending: Ending,
) {
  const charged = run.platform_call_id
    ? await settleProviderCredits(trx, run.platform_call_id, Number(run.cost_microusd))
    : null;
  const ended = await trx
    .updateTable('customer_voice_runs')
    .set({
      ...ending.results,
      status: ending.status,
      stage: null,
      error_code: ending.errorCode,
      charged_credits: charged ?? run.charged_credits,
      completed_at: ending.at,
      updated_at: ending.at,
    })
    .where('workspace_id', '=', run.workspace_id)
    .where('id', '=', run.id)
    .returningAll()
    .executeTakeFirstOrThrow();
  if (ending.status !== 'cancelled')
    await enqueueAlertEvaluation(
      trx,
      { workspaceId: run.workspace_id, projectId: run.project_id },
      { source_kind: 'customer_voice_run', source_id: run.id },
    );
  return ended;
}

export function cancelRun(db: Database, scope: Scope, runId: string) {
  return inTransaction(db, async (trx) => {
    const at = new Date();
    const found = await trx
      .selectFrom('customer_voice_runs')
      .select('analytics_task_id')
      .where('workspace_id', '=', scope.workspaceId)
      .where('project_id', '=', scope.projectId)
      .where('id', '=', runId)
      .executeTakeFirst();
    if (!found) throw notFound('Run');
    if (found.analytics_task_id)
      await cancelTask(trx, { workspaceId: scope.workspaceId, id: found.analytics_task_id }, at);
    const run = await lockRun(trx, scope, runId);
    if (!run) throw notFound('Run');
    if (!ACTIVE_RUN_STATUSES.includes(run.status)) return runView(run);
    return runView(await endRun(trx, run, { status: 'cancelled', errorCode: null, at }));
  });
}

export function addRunCost(db: Database, scope: Scope & { runId: string }, microusd: number) {
  if (microusd <= 0) return Promise.resolve();
  return db
    .updateTable('customer_voice_runs')
    .set({ cost_microusd: sql`cost_microusd + ${Math.ceil(microusd)}`, updated_at: new Date() })
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', scope.runId)
    .execute()
    .then(() => undefined);
}

export function markStage(
  db: Database,
  scope: Scope & { runId: string },
  update: { stage: RunStage } & Pick<
    Updateable<CustomerVoiceRuns>,
    'searches' | 'pages_planned' | 'pages_read'
  >,
) {
  const at = new Date();
  return db
    .updateTable('customer_voice_runs')
    .set({
      status: 'running',
      started_at: sql<Date>`coalesce(started_at, ${at})`,
      updated_at: at,
      ...update,
    })
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', scope.runId)
    .where('status', 'in', ACTIVE_RUN_STATUSES)
    .execute();
}
