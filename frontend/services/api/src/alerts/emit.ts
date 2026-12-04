import { randomUUID } from 'node:crypto';

import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import type { ProjectScope } from '../projects/brand-profile.ts';
import { enqueueTask } from '../queue/enqueue.ts';
import type { Finding } from './detail.ts';

const { alerts } = policy;

async function targets(trx: Database, scope: ProjectScope) {
  const [recipients, webhook] = await Promise.all([
    trx
      .selectFrom('project_alert_recipients')
      .select(['channel', 'user_id'])
      .where('workspace_id', '=', scope.workspaceId)
      .where('project_id', '=', scope.projectId)
      .orderBy('channel')
      .orderBy('user_id')
      .execute(),
    trx
      .selectFrom('workspace_alert_webhooks')
      .select('workspace_id')
      .where('workspace_id', '=', scope.workspaceId)
      .executeTakeFirst(),
  ]);
  return recipients.filter((recipient) => recipient.channel === 'email' || webhook !== undefined);
}

export function emitFindings(
  db: Database,
  scope: ProjectScope,
  findings: readonly Finding[],
): Promise<string[]> {
  if (!findings.length) return Promise.resolve([]);
  return inTransaction(db, async (trx) => {
    const recipients = await targets(trx, scope);
    const emitted: string[] = [];
    for (const finding of findings) {
      const at = new Date();
      const inserted = await trx
        .insertInto('alerts')
        .values({
          id: randomUUID(),
          workspace_id: scope.workspaceId,
          project_id: scope.projectId,
          rule_kind: finding.detail.kind,
          source_kind: finding.sourceKind,
          source_id: finding.sourceId,
          dedupe_key: finding.dedupeKey,
          subject_ids: JSON.stringify(finding.subjectIds),
          detail: JSON.stringify(finding.detail),
          created_at: at,
        })
        .onConflict((conflict) => conflict.constraint('uq_alerts_dedupe').doNothing())
        .returning('id')
        .executeTakeFirst();
      if (!inserted) continue;
      emitted.push(inserted.id);
      if (!recipients.length) continue;
      await trx
        .insertInto('alert_deliveries')
        .values(
          recipients.map((recipient) => ({
            id: randomUUID(),
            workspace_id: scope.workspaceId,
            project_id: scope.projectId,
            alert_id: inserted.id,
            channel: recipient.channel,
            user_id: recipient.user_id,
            status: 'pending',
            attempt_count: 0,
            error_code: '',
            created_at: at,
            updated_at: at,
          })),
        )
        .execute();
      await enqueueTask(trx, {
        workspaceId: scope.workspaceId,
        projectId: scope.projectId,
        kind: alerts.delivery_task_kind,
        payload: { alert_id: inserted.id },
        keyParts: [inserted.id],
        maxAttempts: alerts.task_max_attempts,
      });
    }
    return emitted;
  });
}
