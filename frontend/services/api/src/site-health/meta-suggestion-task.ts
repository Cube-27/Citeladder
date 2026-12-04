import { createHash } from 'node:crypto';

import {
  metaSuggestionField,
  metaSuggestionRuleSchema,
  type MetaSuggestionRule,
} from '@citeladder/contracts/site-health';
import { z } from 'zod';

import { meterFor } from '../billing/metering.ts';
import { policy } from '../config.ts';
import { metaSuggestionSystem } from '../config/meta-suggestions.ts';
import type { Database } from '../db/database.ts';
import { ApiError } from '../errors.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { ModelError } from '../models/http.ts';
import { configuredGateway } from '../perception/model-call.ts';
import { payloadString, taskProject, type Executor } from '../queue/executor.ts';
import type { QueueTask } from '../queue/task-queue.ts';
import { cleanText, lengthRange, pageEvidence, type PageEvidence } from './meta-suggestions.ts';
import { loadCrawl } from './reads/crawl.ts';

const P = policy.meta_suggestions;
const RESPONSE = z.object({ text: z.string() });
const BATCH_STOPS = new Set([
  'ai_credits_exhausted',
  'ai_pricing_unavailable',
  'entitlement_unresolved',
  'platform_spend_paused',
]);

type Pending = { id: string; site_url_id: string };
type Brand = { brand: string; language: string };
type Draft =
  | { kind: 'ready'; text: string; model: string; inputHash: string }
  | { kind: 'failed'; code: string };

function taskRule(task: QueueTask): MetaSuggestionRule {
  return metaSuggestionRuleSchema.parse(payloadString(task, 'rule_id'));
}

function pendingRows(db: Database, task: QueueTask) {
  return db
    .selectFrom('page_meta_suggestions')
    .select(['id', 'site_url_id'])
    .where('workspace_id', '=', task.workspace_id)
    .where('task_id', '=', task.id)
    .where('status', '=', 'pending')
    .orderBy('site_url_id')
    .execute();
}

async function settle(
  db: Database,
  task: QueueTask,
  { row, draft }: Readonly<{ row: Pending; draft: Draft }>,
) {
  const values =
    draft.kind === 'ready'
      ? {
          status: 'ready',
          suggestion: draft.text,
          model: draft.model.slice(0, 255),
          input_hash: draft.inputHash,
          error_code: '',
          generated_at: new Date(),
        }
      : { status: 'failed', error_code: draft.code.slice(0, 64) };
  await db
    .updateTable('page_meta_suggestions')
    .set(values)
    .where('workspace_id', '=', task.workspace_id)
    .where('id', '=', row.id)
    .where('task_id', '=', task.id)
    .where('status', '=', 'pending')
    .execute();
}

async function failAll(db: Database, task: QueueTask, code: string) {
  await db
    .updateTable('page_meta_suggestions')
    .set({ status: 'failed', error_code: code })
    .where('workspace_id', '=', task.workspace_id)
    .where('task_id', '=', task.id)
    .where('status', '=', 'pending')
    .execute();
}

function fits(text: string, rule: MetaSuggestionRule) {
  const range = lengthRange(rule);
  const length = [...text].length;
  return length >= range.min_chars && length <= range.max_chars;
}

async function draft(
  gateway: ModelGateway,
  {
    rule,
    evidence,
    brand,
  }: Readonly<{ rule: MetaSuggestionRule; evidence: PageEvidence; brand: Brand }>,
): Promise<Draft> {
  const field = metaSuggestionField(rule);
  const system = metaSuggestionSystem(field, lengthRange(rule));
  const user = JSON.stringify({
    field,
    brand: brand.brand,
    language: brand.language,
    page: evidence,
  });
  const inputHash = createHash('sha256').update(system).update('\n').update(user).digest('hex');
  let code = 'invalid_output';
  for (let attempt = 1; attempt <= P.model_max_attempts; attempt++) {
    try {
      const { value, result } = await gateway.structured(system, user, RESPONSE); // NOSONAR
      const text = cleanText(value.text.replace(/^["'“”]+|["'“”]+$/gu, ''), 1000);
      if (text && fits(text, rule))
        return { kind: 'ready', text, model: result.returned_model, inputHash };
      code = 'out_of_range';
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      if (error.code !== 'parse') return { kind: 'failed', code: `model_${error.code}` };
    }
  }
  return { kind: 'failed', code };
}

async function projectBrand(db: Database, task: QueueTask, projectId: string): Promise<Brand> {
  const project = await db
    .selectFrom('projects')
    .select(['brand_name', 'language_code'])
    .where('workspace_id', '=', task.workspace_id)
    .where('id', '=', projectId)
    .executeTakeFirstOrThrow();
  return { brand: project.brand_name, language: project.language_code };
}

export function metaSuggestionTask(
  gatewayFactory: () => ModelGateway | null = configuredGateway,
): Executor {
  return async (task, { db, checkCancelled }) => {
    const projectId = await taskProject(db, task);
    const rule = taskRule(task);
    const pending = await pendingRows(db, task);
    if (!pending.length) return;
    const raw = gatewayFactory();
    if (raw === null) return failAll(db, task, 'model_not_configured');
    const crawlId = payloadString(task, 'crawl_id');
    if (crawlId === null) throw new Error('meta_suggestions payload missing crawl_id');
    const crawl = await loadCrawl(db, task.workspace_id, crawlId);
    const pages = await pageEvidence(
      db,
      crawl,
      pending.map((row) => row.site_url_id),
    );
    const brand = await projectBrand(db, task, projectId);
    const gateway = meterFor(db, task.workspace_id).gateway(raw, 'meta_suggestions');
    for (const row of pending) {
      await checkCancelled('meta_suggestion_call'); // NOSONAR
      const evidence = pages.get(row.site_url_id);
      if (!evidence) {
        await settle(db, task, { row, draft: { kind: 'failed', code: 'page_unavailable' } }); // NOSONAR
        continue;
      }
      try {
        await settle(db, task, { row, draft: await draft(gateway, { rule, evidence, brand }) }); // NOSONAR
      } catch (error) {
        if (error instanceof ApiError && error.code && BATCH_STOPS.has(error.code))
          return failAll(db, task, error.code);
        throw error;
      }
    }
  };
}

export async function compensateMetaSuggestions(db: Database, task: QueueTask) {
  await failAll(db, task, 'task_failed');
}
