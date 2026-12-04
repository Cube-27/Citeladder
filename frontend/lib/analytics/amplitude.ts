import { initAll, track } from '@amplitude/unified';

export function startAmplitude(apiKey: string | undefined): void {
  if (!apiKey) return;
  void initAll(apiKey, {
    serverZone: 'US',
    analytics: { autocapture: true },
    sessionReplay: { sampleRate: 1, privacyConfig: { defaultMaskLevel: 'conservative' } },
    engagement: { skip: true },
  });
}

export function trackSignedUp(): void {
  track('Signed Up');
}
