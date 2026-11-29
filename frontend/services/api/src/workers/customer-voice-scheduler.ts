import { randomBytes } from 'node:crypto';

import { policy } from '../config.ts';
import { claimDueSchedules, planScheduledRun } from '../customer-voice/schedule.ts';
import type { Database } from '../db/database.ts';

const settings = policy.customer_voice.scheduler;
type ScheduleClaim = Awaited<ReturnType<typeof claimDueSchedules>>[number];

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
    return planScheduledRun(this.db, { owner: this.owner, claim, at });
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
