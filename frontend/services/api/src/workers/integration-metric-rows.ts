import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';

import { adoptReportingTimezone } from '../crawl-logs/state.ts';
import type { Database } from '../db/database.ts';
import { integrationPolicy } from '../integrations/config.ts';
import type { normalizedRows } from '../integrations/normalize.ts';
import type { extractMetadata } from '../integrations/partitions.ts';

const METRIC_INSERT_BATCH = 2_000;

type MetricRun = Readonly<{
  workspace_id: string;
  project_id: string;
  mapping_id: string;
  property_ref: string;
  resync_seq: number;
}>;

export async function insertMetricRows(
  trx: Database,
  input: Readonly<{
    run: MetricRun;
    provider: string;
    dataset: string;
    artifactId: string;
    rows: ReturnType<typeof normalizedRows>['rows'];
  }>,
): Promise<void> {
  const { run, rows } = input;
  const createdAt = new Date();
  for (let index = 0; index < rows.length; index += METRIC_INSERT_BATCH) {
    await trx // NOSONAR
      .insertInto('integration_metric_rows')
      .values(
        rows.slice(index, index + METRIC_INSERT_BATCH).map((row) => ({
          id: randomUUID(),
          workspace_id: run.workspace_id,
          project_id: run.project_id,
          property_ref: run.property_ref,
          provider: input.provider,
          dataset: input.dataset,
          date: new Date(`${row.date}T00:00:00Z`),
          dimension_key: row.dimension_key,
          metrics: JSON.stringify(row.metrics),
          source_artifact_id: input.artifactId,
          resync_seq: run.resync_seq,
          importer_version: integrationPolicy.importer_version,
          created_at: createdAt,
        })),
      )
      .onConflict((conflict) =>
        conflict
          .columns([
            'project_id',
            'property_ref',
            'provider',
            'dataset',
            'date',
            'dimension_key',
            'resync_seq',
          ])
          .doNothing(),
      )
      .execute();
  }
}

export async function adoptGa4Metadata(
  trx: Database,
  run: MetricRun,
  metadata: ReturnType<typeof extractMetadata>,
): Promise<void> {
  const updated = await trx
    .updateTable('integration_property_mappings')
    .set({
      reporting_timezone: metadata.timeZone,
      currency_code: metadata.currencyCode,
    })
    .where('workspace_id', '=', run.workspace_id)
    .where('id', '=', run.mapping_id)
    .where(sql<boolean>`not exists (
      select 1 from integration_sync_runs newer
      join integration_import_artifacts artifact on artifact.workspace_id=newer.workspace_id and artifact.sync_run_id=newer.id
      where newer.workspace_id=${run.workspace_id}::uuid and newer.mapping_id=${run.mapping_id}::uuid
        and newer.resync_seq>${run.resync_seq} and artifact.provider='ga4')`)
    .returning('id')
    .executeTakeFirst();
  if (updated && metadata.timeZone) {
    await adoptReportingTimezone(
      trx,
      { workspaceId: run.workspace_id, projectId: run.project_id },
      metadata.timeZone,
    );
  }
}
