import type { ServiceConfig } from '../config.ts';
import { loadWorkerSettings } from '../config/analytics.ts';
import { interactiveExecution } from '../config/execution.ts';
import type { Database } from '../db/database.ts';
import { interactiveSlots } from '../http/interactive-slots.ts';
import { getLogger } from '../logging.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { configuredGateway } from '../perception/model-call.ts';
import { AnalyticsWorker } from '../workers/analytics-worker.ts';
import { metaSuggestionTask } from './meta-suggestion-task.ts';
import { requestMetaSuggestions } from './meta-suggestions.ts';

const logger = getLogger('app.site_health.meta_suggestions');

export async function generateMetaSuggestions(
  db: Database,
  input: Parameters<typeof requestMetaSuggestions>[1] &
    Readonly<{
      config: ServiceConfig;
      signal: AbortSignal;
      gateway?: () => ModelGateway | null;
    }>,
) {
  const { response, taskId } = await requestMetaSuggestions(db, input);
  const gateway = input.gateway ?? configuredGateway;
  if (taskId === null || gateway() === null) return response;
  const slot = interactiveSlots.tryAcquire();
  if (slot === null) return response;
  try {
    const signal = AbortSignal.any([
      slot.signal,
      input.signal,
      AbortSignal.timeout(interactiveExecution.timeoutSeconds * 1000),
    ]);
    const worker = new AnalyticsWorker(db, loadWorkerSettings(input.config.settings), {
      taskScope: { workspaceId: input.workspaceId, taskIds: [taskId] },
      executors: { meta_suggestions: metaSuggestionTask(gateway, signal) },
      signal,
    });
    await worker.runOnce();
  } catch (error) {
    logger.exception('meta_suggestions_inline_failed', error, { task_id: taskId });
  } finally {
    slot.release();
  }
  return response;
}
