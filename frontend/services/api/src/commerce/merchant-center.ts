import {
  commerceMerchantCenterSchema,
  merchantCenterDestinationSchema,
  merchantCenterIssueSchema,
  type CommerceMerchantCenter,
} from '@citeladder/contracts/commerce-suite';
import { sql } from 'kysely';
import { z } from 'zod';

import type { Database } from '../db/database.ts';
import type { CommerceScope } from './reads.ts';

const destinationsSchema = z.array(merchantCenterDestinationSchema);
const issuesSchema = z.array(merchantCenterIssueSchema);

export function merchantIssueCounts(scope: CommerceScope) {
  const ws = scope.workspaceId,
    project = scope.projectId;
  return sql`
    merchant_run AS (
      SELECT s.sync_run_id FROM merchant_center_product_statuses s
      JOIN integration_sync_runs r
        ON r.workspace_id = s.workspace_id AND r.id = s.sync_run_id AND r.status = 'succeeded'
      WHERE s.workspace_id = ${ws} AND s.project_id = ${project}
      ORDER BY s.observed_at DESC, s.sync_run_id LIMIT 1
    ),
    merchant_issues AS (
      SELECT s.product_id, sum(s.issue_count)::int AS issues
      FROM merchant_center_product_statuses s
      JOIN merchant_run mr ON mr.sync_run_id = s.sync_run_id
      WHERE s.workspace_id = ${ws} AND s.project_id = ${project} AND s.product_id IS NOT NULL
      GROUP BY s.product_id
    )`;
}

async function latestRun(db: Database, scope: CommerceScope) {
  return db
    .selectFrom('merchant_center_product_statuses as s')
    .innerJoin('integration_sync_runs as r', (join) =>
      join
        .onRef('r.workspace_id', '=', 's.workspace_id')
        .onRef('r.id', '=', 's.sync_run_id')
        .on('r.status', '=', 'succeeded'),
    )
    .select(['s.sync_run_id', 's.observed_at'])
    .where('s.workspace_id', '=', scope.workspaceId)
    .where('s.project_id', '=', scope.projectId)
    .orderBy('s.observed_at', 'desc')
    .orderBy('s.sync_run_id')
    .limit(1)
    .executeTakeFirst();
}

export async function merchantCenterPanel(
  db: Database,
  scope: CommerceScope,
  productId: string,
): Promise<CommerceMerchantCenter> {
  const run = await latestRun(db, scope);
  if (!run) return { kind: 'not_synced' };
  const offers = await db
    .selectFrom('merchant_center_product_statuses')
    .select(['offer_id', 'account_ref', 'destinations', 'issues'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('sync_run_id', '=', run.sync_run_id)
    .where('product_id', '=', productId)
    .orderBy('offer_id')
    .orderBy('merchant_product_name')
    .execute();
  const observedAt = run.observed_at.toISOString();
  const [first] = offers;
  if (!first) return { kind: 'not_listed', observed_at: observedAt };
  return commerceMerchantCenterSchema.parse({
    kind: 'listed',
    observed_at: observedAt,
    account_ref: first.account_ref,
    offers: offers.map((offer) => ({
      offer_id: offer.offer_id,
      destinations: destinationsSchema.parse(offer.destinations),
      issues: issuesSchema.parse(offer.issues),
    })),
  });
}
