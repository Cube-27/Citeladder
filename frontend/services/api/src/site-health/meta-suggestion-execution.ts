import type { ServiceConfig } from '../config.ts';
import { loadWorkerSettings } from '../config/analytics.ts';
import type { Database } from '../db/database.ts';
import { ApiError } from '../errors.ts';
import { interactiveSlots, type InteractiveSlot } from '../http/interactive-slots.ts';
import { getLogger } from '../logging.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { configuredGateway } from '../perception/model-call.ts';
import { AnalyticsWorker } from '../workers/analytics-worker.ts';
import { metaSuggestionTask } from './meta-suggestion-task.ts';
import { requestMetaSuggestions } from './meta-suggestions.ts';

const logger = getLogger('app.site_health.meta_suggestions');

function freeSlot(): InteractiveSlot | null {
  try {
    return interactiveSlots.acquire();
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) return null;
    throw error;
  }
}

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
  const slot = freeSlot();
  if (slot === null) return response;
  try {
    const worker = new AnalyticsWorker(db, loadWorkerSettings(input.config.settings), {
      taskScope: { workspaceId: input.workspaceId, taskIds: [taskId] },
      executors: { meta_suggestions: metaSuggestionTask(gateway) },
      signal: AbortSignal.any([slot.signal, input.signal]),
    });
    await worker.runUntilIdle(1);
  } catch (error) {
    logger.exception('meta_suggestions_inline_failed', error, { task_id: taskId });
  } finally {
    slot.release();
  }
  return response;
}
