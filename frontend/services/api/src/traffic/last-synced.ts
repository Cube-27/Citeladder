import { sql } from 'kysely';

import { addDays } from '../calendar-days.ts';
import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { isoDateText } from '../db/timestamps.ts';
import { WorkspaceScope } from '../db/workspace-scope.ts';
import { compareText } from '../text-order.ts';

const p = policy.traffic;

export async function lastSyncedWindow(
  db: Database,
  scope: Readonly<{ workspaceId: string; projectId: string }>,
): Promise<[string, string] | null> {
  const row = await new WorkspaceScope(scope.workspaceId)
    .selectFrom(db, 'integration_metric_rows')
    .select([isoDateText(sql`min(date)`).as('start'), isoDateText(sql`max(date)`).as('end')])
    .where('project_id', '=', scope.projectId)
    .where('dataset', 'in', p.TRAFFIC_CONSUMED_DATASETS)
    .executeTakeFirst();
  if (!row?.start || !row.end) return null;
  const floor = addDays(row.end, -(p.TRAFFIC_MAX_WINDOW_DAYS - 1));
  return [compareText(row.start, floor) > 0 ? row.start : floor, row.end];
}
