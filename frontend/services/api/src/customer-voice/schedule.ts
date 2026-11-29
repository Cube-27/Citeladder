import { randomUUID } from 'node:crypto';

import {
  customerVoiceCadenceSchema,
  customerVoiceDepthSchema,
  customerVoiceMonthsSchema,
  customerVoiceScheduleOutcomeSchema,
  type CustomerVoiceCadence,
  type CustomerVoiceSchedule,
} from '@citeladder/contracts/customer-voice';
import type { Selectable } from 'kysely';

import { nextCadenceOccurrence } from '../calendar-days.ts';
import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import type { CustomerVoiceSchedules } from '../generated/db-schema.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import type { LeaseValues, LeaseWriter } from '../schedules/leased.ts';
import type { RunChoice } from './runs.ts';
import { runSources } from './run-views.ts';

const cv = policy.customer_voice;
export type ScheduleRow = Selectable<CustomerVoiceSchedules>;

export function nextRun(cadence: CustomerVoiceCadence, anchor: Date, after: Date) {
  return nextCadenceOccurrence(cv.cadences[cadence], anchor, after);
}

function scheduleView(row: ScheduleRow | undefined): CustomerVoiceSchedule | null {
  if (!row) return null;
  return {
    cadence: customerVoiceCadenceSchema.parse(row.cadence),
    depth: customerVoiceDepthSchema.parse(row.depth),
    sources: runSources(row.sources),
    months: customerVoiceMonthsSchema.parse(row.months),
    enabled: row.enabled,
    next_run_at: row.next_run_at?.toISOString() ?? null,
    last_outcome:
      row.last_outcome === null ? null : customerVoiceScheduleOutcomeSchema.parse(row.last_outcome),
  };
}

export const writeScheduleLease: LeaseWriter<LeaseValues> = (trx, target, values) =>
  trx
    .updateTable('customer_voice_schedules')
    .set(values)
    .where('workspace_id', 'in', target.workspaceIds)
    .where('id', 'in', target.ids)
    .execute();

export function scheduleRow(db: Database, scope: Scope) {
  return db
    .selectFrom('customer_voice_schedules')
    .selectAll()
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId);
}

export async function readSchedule(db: Database, scope: Scope) {
  return scheduleView(await scheduleRow(db, scope).executeTakeFirst());
}

function timingFor(
  current: ScheduleRow | undefined,
  cadence: CustomerVoiceCadence | null,
  at: Date,
) {
  if (cadence === null) return { enabled: false, next_run_at: null, last_outcome: null };
  if (current?.enabled && current.cadence === cadence) return {};
  return freshTiming(cadence, at);
}

function freshTiming(cadence: CustomerVoiceCadence, at: Date) {
  return {
    cadence,
    enabled: true,
    next_run_at: nextRun(cadence, at, at),
    failure_count: 0,
    last_error: '',
    last_failure_at: null,
    last_outcome: null,
  };
}

export function setSchedule(
  db: Database,
  scope: Scope,
  input: RunChoice & { cadence: CustomerVoiceCadence | null; userId: string | null; at?: Date },
) {
  return inTransaction(db, async (trx) => {
    const at = input.at ?? new Date();
    const current = await scheduleRow(trx, scope).forUpdate().executeTakeFirst();
    const choice = {
      depth: input.depth,
      sources: JSON.stringify(input.sources),
      months: input.months,
      updated_at: at,
    };
    const timing = timingFor(current, input.cadence, at);
    if (current) {
      const row = await trx
        .updateTable('customer_voice_schedules')
        .set({ ...choice, ...timing })
        .where('workspace_id', '=', scope.workspaceId)
        .where('id', '=', current.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      return scheduleView(row);
    }
    if (input.cadence === null) return null;
    const row = await trx
      .insertInto('customer_voice_schedules')
      .values({
        id: randomUUID(),
        workspace_id: scope.workspaceId,
        project_id: scope.projectId,
        ...freshTiming(input.cadence, at),
        depth: input.depth,
        sources: choice.sources,
        months: input.months,
        created_by_user_id: input.userId,
        created_at: at,
        updated_at: at,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return scheduleView(row);
  });
}
