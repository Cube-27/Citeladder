import type { Insertable } from 'kysely';

import type { Database } from '../db/database.ts';
import type { CustomerVoiceMentions } from '../generated/db-schema.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';

export type MentionRow = Insertable<CustomerVoiceMentions>;

export async function insertMentions(trx: Database, rows: readonly MentionRow[]) {
  if (rows.length)
    await trx
      .insertInto('customer_voice_mentions')
      .values([...rows])
      .execute();
}

export function moveObjectionMentions(
  trx: Database,
  scope: Scope & { groupId: string; intoId: string },
) {
  return trx
    .updateTable('customer_voice_mentions')
    .set({ objection_group_id: scope.intoId })
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('objection_group_id', '=', scope.groupId)
    .execute();
}
