import { sql } from 'kysely';

import type { Database } from '../db/database.ts';
import { integrationPolicy } from './config.ts';
import { selectedPartitions } from './partitions.ts';

export type PrunedRun = Readonly<{
  id: string;
  workspace_id: string;
  project_id: string;
  property_ref: string;
  window_start: string;
  window_end: string;
}>;

export async function pruneSupersededMetricRows(
  db: Database,
  run: PrunedRun,
  signal?: AbortSignal,
): Promise<number> {
  const datasets = await db
    .selectFrom('integration_import_artifacts')
    .select('dataset')
    .distinct()
    .where('workspace_id', '=', run.workspace_id)
    .where('sync_run_id', '=', run.id)
    .execute();
  if (datasets.length === 0) return 0;
  const partitions = (
    await selectedPartitions(db, {
      workspaceId: run.workspace_id,
      projectId: run.project_id,
      start: run.window_start,
      end: run.window_end,
      datasets: datasets.map((row) => row.dataset),
    })
  ).filter((partition) => partition.property_ref === run.property_ref);
  const size = integrationPolicy.superseded_row_delete_batch;
  const chunk = integrationPolicy.superseded_partition_chunk;
  let deleted = 0;
  for (let index = 0; index < partitions.length; index += chunk) {
    const group = partitions.slice(index, index + chunk);
    for (;;) {
      signal?.throwIfAborted();
      const result = await sql`delete from integration_metric_rows where id in (
        select m.id from integration_metric_rows m
        join unnest(${group.map((p) => p.provider)}::text[], ${group.map((p) => p.dataset)}::text[],
          ${group.map((p) => p.day)}::date[], ${group.map((p) => p.resync_seq)}::integer[])
          as s(provider, dataset, day, resync_seq)
          on m.provider = s.provider and m.dataset = s.dataset and m.date = s.day
            and m.resync_seq < s.resync_seq
        where m.workspace_id = ${run.workspace_id}::uuid and m.project_id = ${run.project_id}::uuid
          and m.property_ref = ${run.property_ref}
        limit ${size})`.execute(db); // NOSONAR
      const count = Number(result.numAffectedRows ?? 0);
      deleted += count;
      if (count < size) break;
    }
  }
  return deleted;
}
