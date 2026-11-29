import {
  customerVoiceDepthSchema,
  customerVoiceMonthsSchema,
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
    status: customerVoiceRunStatusSchema.parse(row.status),
    stage: row.stage === null ? null : customerVoiceStageSchema.parse(row.stage),
    depth: customerVoiceDepthSchema.parse(row.depth),
    sources: runSources(row.sources),
    months: customerVoiceMonthsSchema.parse(row.months),
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at?.toISOString() ?? null,
    pages_planned: row.pages_planned,
    pages_read: row.pages_read,
    objections: row.objections,
    new_objections: row.new_objections,
    credits_charged: row.charged_credits,
  };
}
