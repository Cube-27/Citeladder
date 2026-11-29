import type { z } from 'zod';

import { costMicrousd, modelPrice, type TokenUsage } from '../billing/ai-pricing.ts';
import { policy } from '../config.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { ModelError } from '../models/http.ts';

const cv = policy.customer_voice;

export type Spend = { microusd: number };

function charge(gateway: ModelGateway, spend: Spend, usage: TokenUsage | null | undefined) {
  const price = modelPrice(gateway.model);
  if (price && usage) spend.microusd += costMicrousd(price, usage) ?? 0;
}

export async function askModel<Value>(
  gateway: ModelGateway,
  spend: Spend,
  request: { user: string; schema: z.ZodType<Value> },
): Promise<Value | null> {
  for (let attempt = 1; attempt <= cv.model_max_attempts; attempt++) {
    try {
      const { value, result } = await gateway.structured(
        // NOSONAR
        cv.system_template,
        request.user,
        request.schema,
      );
      charge(gateway, spend, result.usage);
      return value;
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      charge(gateway, spend, error.usage);
      if (error.code !== 'parse') throw error;
    }
  }
  return null;
}
