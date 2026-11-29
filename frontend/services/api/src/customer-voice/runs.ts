import { randomUUID } from 'node:crypto';

import { asApiErrorCode } from '@citeladder/contracts/error-codes';
import type {
  CustomerVoiceDepth,
  CustomerVoiceEstimate,
  CustomerVoiceSource,
  customerVoiceStageSchema,
} from '@citeladder/contracts/customer-voice';
import { sql, type Updateable } from 'kysely';
import type { z } from 'zod';

import { holdProviderCredits, settleProviderCredits } from '../billing/metering.ts';
import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import type { CustomerVoiceRuns } from '../generated/db-schema.ts';
import { ApiError, notFound } from '../errors.ts';
import { gatewaySettings } from '../models/gateway.ts';
import { aiCreditBalance } from '../probes/status.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { cancelTask, enqueueTask } from '../queue/enqueue.ts';
import { estimateCredits } from './plan.ts';
import { runView } from './run-views.ts';

const cv = policy.customer_voice;
export const ACTIVE_RUN_STATUSES = ['queued', 'running'];
const DAY_MS = 86_400_000;

export type RunStage = z.infer<typeof customerVoiceStageSchema>;
export type RunChoice = { depth: CustomerVoiceDepth; sources: readonly CustomerVoiceSource[] };
export type RunTrigger =
  | { kind: 'manual'; userId: string }
  | { kind: 'scheduled'; scheduleId: string; scheduledFor: Date };

export function reusablePages(db: Database, scope: Scope, choice: RunChoice & { at: Date }) {
  const latest = db
    .selectFrom('customer_voice_pages')
    .distinctOn('url_hash')
    .select(['id', 'url', 'url_hash', 'domain', 'source_type', 'fetched_at'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('fetched_at', '>=', new Date(choice.at.getTime() - cv.reuse_window_days * DAY_MS))
    .where('source_type', 'in', [...choice.sources])
    .orderBy('url_hash')
    .orderBy('fetched_at', 'desc')
    .orderBy('id', 'desc');
  return db
    .selectFrom(latest.as('latest'))
    .selectAll()
    .orderBy('fetched_at', 'desc')
    .orderBy('id', 'desc')
    .limit(cv.depths[choice.depth].pages)
    .execute();
}

function quote(choice: RunChoice, reusedPages: number) {
  const gateway = gatewaySettings();
  return estimateCredits({
    depth: choice.depth,
    reusedPages,
    model: gateway.model,
    maxOutputTokens: gateway.maxOutputTokens,
  });
}

export async function estimateRun(
  db: Database,
  scope: Scope,
  choice: RunChoice,
): Promise<CustomerVoiceEstimate> {
  const at = new Date();
  const [reused, balance] = await Promise.all([
    reusablePages(db, scope, { ...choice, at }),
    aiCreditBalance(db, scope.workspaceId, at),
  ]);
  const estimate = quote(choice, reused.length);
  const oldest = reused.at(-1)?.fetched_at ?? null;
  return {
    depth: choice.depth,
    sources: [...choice.sources],
    searches: estimate.searches,
    pages_max: estimate.pagesMax,
    reused_pages: reused.length,
    reused_since: oldest?.toISOString() ?? null,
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
    const reused = await reusablePages(trx, scope, { ...input, at });
    const estimate = quote(input, reused.length);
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
      payload: { run_id: id },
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

type Ending = { status: 'succeeded' | 'failed' | 'cancelled'; errorCode: string | null; at: Date };

export async function endRun(
  trx: Database,
  run: NonNullable<Awaited<ReturnType<typeof lockRun>>>,
  ending: Ending,
) {
  const charged = run.platform_call_id
    ? await settleProviderCredits(trx, run.platform_call_id, Number(run.cost_microusd))
    : null;
  return trx
    .updateTable('customer_voice_runs')
    .set({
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
  update: { stage: RunStage; searches?: number },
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

export function recordResults(
  trx: Database,
  run: { workspace_id: string; id: string },
  results: RunResults,
) {
  return trx
    .updateTable('customer_voice_runs')
    .set(results)
    .where('workspace_id', '=', run.workspace_id)
    .where('id', '=', run.id)
    .execute();
}
