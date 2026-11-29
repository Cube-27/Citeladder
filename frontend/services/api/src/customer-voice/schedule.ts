import { randomUUID } from 'node:crypto';

import {
  customerVoiceCadenceSchema,
  customerVoiceDepthSchema,
  type CustomerVoiceCadence,
  type CustomerVoiceSchedule,
} from '@citeladder/contracts/customer-voice';
import { sql, type Selectable } from 'kysely';

import { nextCadenceOccurrence } from '../calendar-days.ts';
import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import type { CustomerVoiceSchedules } from '../generated/db-schema.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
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
    enabled: row.enabled,
    next_run_at: row.next_run_at?.toISOString() ?? null,
    last_outcome: row.last_outcome,
  };
}

function scheduleRow(db: Database, scope: Scope) {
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
  if (cadence === null) return { enabled: false, next_run_at: null };
  if (current?.enabled && current.cadence === cadence) return {};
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
    const choice = { depth: input.depth, sources: JSON.stringify(input.sources), updated_at: at };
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
        cadence: input.cadence,
        depth: input.depth,
        sources: choice.sources,
        enabled: true,
        next_run_at: nextRun(input.cadence, at, at),
        failure_count: 0,
        last_error: '',
        created_by_user_id: input.userId,
        created_at: at,
        updated_at: at,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return scheduleView(row);
  });
}

export function claimDueSchedules(
  db: Database,
  options: { owner: string; at: Date; limit: number; leaseSeconds: number },
) {
  return db.transaction().execute(async (trx) => {
    const due = await trx
      .selectFrom('customer_voice_schedules')
      .select(['id', 'workspace_id', 'project_id', 'next_run_at'])
      .where('enabled', '=', true)
      .where('next_run_at', '<=', options.at)
      .where((eb) =>
        eb.or([
          eb('lease_expires_at', 'is', null),
          eb('lease_expires_at', '<=', sql<Date>`clock_timestamp()`),
        ]),
      )
      .orderBy('next_run_at')
      .orderBy('id')
      .limit(options.limit)
      .forUpdate()
      .skipLocked()
      .execute();
    if (due.length)
      await trx
        .updateTable('customer_voice_schedules')
        .set({
          lease_owner: options.owner,
          lease_expires_at: sql<Date>`clock_timestamp() + ${options.leaseSeconds} * interval '1 second'`,
          updated_at: options.at,
        })
        .where(
          'id',
          'in',
          due.map((row) => row.id),
        )
        .execute();
    return due.map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      projectId: row.project_id,
      scheduledFor: row.next_run_at ?? options.at,
    }));
  });
}
