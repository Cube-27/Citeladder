import { randomBytes } from 'node:crypto';

import {
  customerVoiceCadenceSchema,
  customerVoiceDepthSchema,
  customerVoiceMonthsSchema,
} from '@citeladder/contracts/customer-voice';

import { policy } from '../config.ts';
import { createRun } from '../customer-voice/runs.ts';
import { runSources } from '../customer-voice/run-views.ts';
import { nextRun, scheduleRow, writeScheduleLease } from '../customer-voice/schedule.ts';
import type { Database } from '../db/database.ts';
import { getLogger } from '../logging.ts';
import {
  claimDueLeased,
  planLeasedClaim,
  runLeasedOnce,
  type LeasedClaim,
  type LeasedPolicy,
} from '../schedules/leased.ts';

const settings = policy.customer_voice.scheduler;
const POLICY: LeasedPolicy = {
  activeCode: 'customer_voice_run_active',
  skipped: new Set(['customer_voice_run_active', 'ai_credits_exhausted']),
  activeRetrySeconds: settings.active_run_retry_seconds,
  failureRetrySeconds: settings.failure_retry_seconds,
  maxConsecutiveFailures: settings.max_consecutive_failures,
  fallbackError: 'customer_voice_planning_failed',
  event: 'customer_voice',
  log: getLogger('workers.customer_voice_scheduler'),
};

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
    return claimDueLeased(
      this.db,
      { table: 'customer_voice_schedules', write: writeScheduleLease },
      {
        owner: this.owner,
        at,
        limit,
        leaseSeconds: settings.lease_ttl_seconds,
      },
    );
  }

  planClaim(claim: LeasedClaim, at = this.now()) {
    return planLeasedClaim(this.db, {
      table: 'customer_voice_schedules',
      write: writeScheduleLease,
      owner: this.owner,
      claim,
      at,
      policy: POLICY,
      next: (cadence) => nextRun(customerVoiceCadenceSchema.parse(cadence), claim.scheduledFor, at),
      start: async (trx, schedule) => {
        const scope = { workspaceId: schedule.workspace_id, projectId: schedule.project_id };
        const choice = await scheduleRow(trx, scope).executeTakeFirstOrThrow();
        const run = await createRun(trx, scope, {
          depth: customerVoiceDepthSchema.parse(choice.depth),
          sources: runSources(choice.sources),
          months: customerVoiceMonthsSchema.parse(choice.months),
          trigger: { kind: 'scheduled', scheduleId: schedule.id, scheduledFor: claim.scheduledFor },
          at,
        });
        return { run_id: run.id };
      },
    });
  }

  runOnce(at = this.now(), canAdmit: () => boolean = () => true) {
    return runLeasedOnce({
      batch: settings.claim_batch_size,
      canAdmit,
      claim: () => this.claimDue(at, 1),
      plan: (claim) => this.planClaim(claim, this.now()),
    });
  }
}
