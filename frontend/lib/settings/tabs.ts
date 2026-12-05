export const SETTINGS_TABS = [
  { value: 'account', label: 'Account' },
  { value: 'workspace', label: 'Workspace' },
  { value: 'alerts', label: 'Alerts' },
  { value: 'providers', label: 'Providers' },
  { value: 'integrations', label: 'Integrations' },
  { value: 'connectors', label: 'Connectors' },
  { value: 'connections', label: 'MCP connections' },
  { value: 'api-keys', label: 'API keys' },
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number]['value'];
