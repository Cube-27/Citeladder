import { randomBytes } from 'node:crypto';

import {
  customerVoiceCadenceSchema,
  customerVoiceDepthSchema,
} from '@citeladder/contracts/customer-voice';
import { sql } from 'kysely';

import { policy } from '../config.ts';
import { runSources } from '../customer-voice/run-views.ts';
import { createRun } from '../customer-voice/runs.ts';
import { claimDueSchedules, nextRun } from '../customer-voice/schedule.ts';
import type { Database } from '../db/database.ts';
import { ApiError } from '../errors.ts';
import { getLogger } from '../logging.ts';

const settings = policy.customer_voice.scheduler;
const SKIPPED = new Set(['customer_voice_run_active', 'ai_credits_exhausted']);
type ScheduleClaim = Awaited<ReturnType<typeof claimDueSchedules>>[number];
const logger = getLogger('workers.customer_voice_scheduler');

export class CustomerVoiceScheduler {
  readonly db: Database;
  readonly owner: string;
  readonly now: () => Date;
  constructor(db: Database, options: { owner?: string; now?: () => Date } = {}) {
    this.db = db;
    this.owner = options.owner ?? `customer-voice-scheduler-${randomBytes(6).toString('hex')}`;
    this.now = options.now ?? (() => new Date());
  }

  claimDue(at: Date, limit = settings.claim_batch_size) {
    return claimDueSchedules(this.db, {
      owner: this.owner,
      at,
      limit,
      leaseSeconds: settings.lease_ttl_seconds,
    });
  }

  planClaim(claim: ScheduleClaim, at = this.now()) {
    return this.db.transaction().execute(async (trx) => {
      const schedule = await trx
        .selectFrom('customer_voice_schedules')
        .selectAll()
        .where('workspace_id', '=', claim.workspaceId)
        .where('id', '=', claim.id)
        .where('lease_owner', '=', this.owner)
        .where('lease_expires_at', '>', sql<Date>`clock_timestamp()`)
        .forUpdate()
        .executeTakeFirst();
      if (!schedule) return false;
      const release = { lease_owner: null, lease_expires_at: null, updated_at: at };
      const scoped = trx
        .updateTable('customer_voice_schedules')
        .where('id', '=', schedule.id)
        .where('workspace_id', '=', claim.workspaceId);
      if (!schedule.enabled || schedule.next_run_at?.getTime() !== claim.scheduledFor.getTime()) {
        await scoped.set(release).execute();
        return false;
      }
      const next = nextRun(
        customerVoiceCadenceSchema.parse(schedule.cadence),
        claim.scheduledFor,
        at,
      );
      await sql`savepoint customer_voice_schedule_planning`.execute(trx);
      try {
        await createRun(
          trx,
          { workspaceId: schedule.workspace_id, projectId: schedule.project_id },
          {
            depth: customerVoiceDepthSchema.parse(schedule.depth),
            sources: runSources(schedule.sources),
            trigger: {
              kind: 'scheduled',
              scheduleId: schedule.id,
              scheduledFor: claim.scheduledFor,
            },
            at,
          },
        );
        await sql`release savepoint customer_voice_schedule_planning`.execute(trx);
        await scoped
          .set({
            ...release,
            next_run_at: next,
            last_run_at: at,
            last_outcome: 'created',
            failure_count: 0,
            last_error: '',
            last_failure_at: null,
          })
          .execute();
        return true;
      } catch (error) {
        await sql`rollback to savepoint customer_voice_schedule_planning`.execute(trx);
        await sql`release savepoint customer_voice_schedule_planning`.execute(trx);
        const code = error instanceof ApiError ? error.code : null;
        if (code && SKIPPED.has(code)) {
          const retry =
            code === 'customer_voice_run_active'
              ? new Date(at.getTime() + settings.active_run_retry_seconds * 1000)
              : next;
          await scoped.set({ ...release, next_run_at: retry, last_outcome: code }).execute();
          logger.info('scheduled_customer_voice_skipped', {
            schedule_id: schedule.id,
            reason: code,
          });
          return false;
        }
        const reason = code ?? 'customer_voice_planning_failed';
        const failures = schedule.failure_count + 1;
        const retrying = failures < settings.max_consecutive_failures;
        await scoped
          .set({
            ...release,
            failure_count: failures,
            last_outcome: 'failed',
            last_error: reason.slice(0, 64),
            last_failure_at: at,
            enabled: retrying,
            next_run_at: retrying
              ? new Date(at.getTime() + settings.failure_retry_seconds * 1000)
              : null,
          })
          .execute();
        logger.warning('scheduled_customer_voice_failed', {
          schedule_id: schedule.id,
          error: reason,
        });
        return false;
      }
    });
  }

  async runOnce(at = this.now(), canAdmit: () => boolean = () => true) {
    let created = 0;
    for (let count = 0; count < settings.claim_batch_size && canAdmit(); count++) {
      const [claim] = await this.claimDue(at, 1); // NOSONAR
      if (!claim) break;
      if (await this.planClaim(claim, this.now())) created++; // NOSONAR
    }
    return created;
  }
}
