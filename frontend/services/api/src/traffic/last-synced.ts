import { sql } from 'kysely';

import { addDays } from '../calendar-days.ts';
import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { isoDateText } from '../db/timestamps.ts';
import { WorkspaceScope } from '../db/workspace-scope.ts';
import { compareText } from '../text-order.ts';

const p = policy.traffic;

export type LastSynced = Readonly<{ earliest: string; window: readonly [string, string] }>;

export function lastSyncedStart(earliest: string, end: string): string {
  const floor = addDays(end, -(p.TRAFFIC_MAX_WINDOW_DAYS - 1));
  return compareText(earliest, floor) > 0 ? earliest : floor;
}

export async function lastSynced(
  db: Database,
  scope: Readonly<{ workspaceId: string; projectId: string }>,
): Promise<LastSynced | null> {
  const row = await new WorkspaceScope(scope.workspaceId)
    .selectFrom(db, 'integration_metric_rows')
    .select([isoDateText(sql`min(date)`).as('start'), isoDateText(sql`max(date)`).as('end')])
    .where('project_id', '=', scope.projectId)
    .where('dataset', 'in', p.TRAFFIC_CONSUMED_DATASETS)
    .executeTakeFirst();
  if (!row?.start || !row.end) return null;
  return { earliest: row.start, window: [lastSyncedStart(row.start, row.end), row.end] };
}

export function generationStart(earliest: string) {
  return sql<Date>`greatest(${earliest}::date, window_end - ${p.TRAFFIC_MAX_WINDOW_DAYS - 1}::int)`;
}
