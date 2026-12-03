import type { Database } from '../db/database.ts';
import { isRetryableContention } from '../db/errors.ts';
import { IntegrationError } from '../integrations/client.ts';
import { recordIntegrationEvents } from '../integrations/events.ts';
import type { TaskFor } from '../queue/task-queue.ts';

export function valueDate(value: string): string {
  return value.slice(0, 10);
}

export function failureDetail(failure: unknown): string {
  try {
    return JSON.stringify(failure) ?? 'Unknown integration failure';
  } catch {
    return 'Unserializable integration failure';
  }
}

export function startedEvents(trx: Database, runs: readonly TaskFor<'integration_sync_runs'>[]) {
  return recordIntegrationEvents(
    trx,
    runs.map((run) => ({
      workspaceId: run.workspace_id,
      connectionId: run.connection_id,
      type: 'integration.sync_started',
      message: 'Integration sync started',
      payload: { sync_run_id: run.id },
    })),
  );
}

export function retryableFailure(failure: unknown): boolean {
  return (
    (failure instanceof IntegrationError && failure.retryable) ||
    isRetryableContention(failure) ||
    (failure instanceof Error && failure.message === 'Query read timeout')
  );
}

export function failureCode(failure: unknown): string {
  return failure instanceof IntegrationError ? failure.code : 'provider_api_error';
}
