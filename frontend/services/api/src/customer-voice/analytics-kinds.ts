import { policy } from '../config.ts';
import type { AnalyticsKinds } from '../queue/executor.ts';
import { compensateCustomerVoiceRun, customerVoiceRun } from './executor.ts';

export const customerVoiceKinds = {
  customer_voice_run: {
    run: customerVoiceRun(),
    compensate: compensateCustomerVoiceRun,
    leaseTtlSeconds: policy.customer_voice.lease_ttl_seconds,
  },
} as const satisfies AnalyticsKinds;
