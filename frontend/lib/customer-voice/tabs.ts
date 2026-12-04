export const CUSTOMER_VOICE_TABS = [
  { value: 'objections', label: 'Objections' },
  { value: 'praise', label: 'Praise' },
  { value: 'sources', label: 'Sources' },
  { value: 'products', label: 'Products' },
  { value: 'runs', label: 'Runs' },
] as const;

export type CustomerVoiceTab = (typeof CUSTOMER_VOICE_TABS)[number]['value'];
