import type { Database } from '../db/database.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';

export function succeededRuns(db: Database, scope: Scope, limit: number) {
  return db
    .selectFrom('customer_voice_runs')
    .selectAll()
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('status', '=', 'succeeded')
    .orderBy('completed_at', 'desc')
    .orderBy('id', 'desc')
    .limit(limit)
    .execute();
}

export async function objectionBacking(db: Database, scope: Scope) {
  const [run] = await succeededRuns(db, scope, 1);
  if (!run?.completed_at) return null;
  const rows = await db
    .selectFrom('customer_voice_mentions')
    .select('objection_group_id')
    .select((eb) => eb.fn.count<string>('page_id').distinct().as('pages'))
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('run_id', '=', run.id)
    .where('kind', '=', 'objection')
    .groupBy('objection_group_id')
    .execute();
  return {
    run: { run_id: run.id, completed_at: run.completed_at.toISOString() },
    pages: new Map(
      rows.flatMap((row) =>
        row.objection_group_id ? [[row.objection_group_id, Number(row.pages)]] : [],
      ),
    ),
  };
}
