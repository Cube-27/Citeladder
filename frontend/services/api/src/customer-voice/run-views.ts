import {
  customerVoiceDepthSchema,
  customerVoiceRunStatusSchema,
  customerVoiceSourceSchema,
  customerVoiceStageSchema,
  type CustomerVoiceRun,
} from '@citeladder/contracts/customer-voice';
import type { Selectable } from 'kysely';
import { z } from 'zod';

import type { CustomerVoiceRuns } from '../generated/db-schema.ts';

export type RunRow = Selectable<CustomerVoiceRuns>;

export const runSources = (value: unknown) =>
  z.array(customerVoiceSourceSchema).min(1).parse(value);

export function runView(row: RunRow): CustomerVoiceRun {
  return {
    id: row.id,
    trigger: row.trigger === 'scheduled' ? 'scheduled' : 'manual',
    status: customerVoiceRunStatusSchema.parse(row.status),
    stage: row.stage === null ? null : customerVoiceStageSchema.parse(row.stage),
    depth: customerVoiceDepthSchema.parse(row.depth),
    sources: runSources(row.sources),
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at?.toISOString() ?? null,
    searches: row.searches,
    pages_planned: row.pages_planned,
    pages_read: row.pages_read,
    pages_reused: row.pages_reused,
    objections: row.objections,
    new_objections: row.new_objections,
    quotes_total: row.quotes_total,
    quotes_verified: row.quotes_verified,
    credits_estimated: row.estimated_credits,
    credits_charged: row.charged_credits,
    error_code: row.error_code,
  };
}
