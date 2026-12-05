import { scopedKeys, type ProjectScope } from './scope';

export const authKeys = {
  all: ['auth'] as const,
  me: () => ['auth', 'me'] as const,
  policies: () => ['auth', 'policies'] as const,
  terms: () => ['auth', 'terms'] as const,
  security: () => ['auth', 'security'] as const,
};

export const workspaceKeys = {
  all: ['workspaces'] as const,
  list: () => ['workspaces', 'list'] as const,
  access: (workspaceId: string) => ['workspaces', 'access', workspaceId] as const,
  members: (workspaceId: string) => ['workspaces', 'members', workspaceId] as const,
  invitations: (workspaceId: string) => ['workspaces', 'invitations', workspaceId] as const,
};

export function isAccessRecoveryKey(key: readonly unknown[]): boolean {
  const [domain, resource] = key;
  return (
    domain === 'auth' || (domain === 'workspaces' && (resource === 'list' || resource === 'access'))
  );
}

const projects = scopedKeys('projects');
export const projectKeys = {
  ...projects,
  summaries: (workspaceId: string) => ['projects', 'summaries', workspaceId] as const,
  detail: (projectId: string) => ['projects', 'detail', projectId] as const,
  isDetail: (key: readonly unknown[]) => key[0] === 'projects' && key[1] === 'detail',
  commandCenter: (scope: ProjectScope) => projects.read('command-center', scope),
  brandProfile: (scope: ProjectScope) => projects.read('brand-profile', scope),
  businessMap: (scope: ProjectScope) => projects.read('business-map', scope),
  brandFacts: (scope: ProjectScope) => projects.read('brand-facts', scope),
  factCheckPrompts: (scope: ProjectScope) => projects.read('fact-check-prompts', scope),
  themes: (scope: ProjectScope) => projects.read('themes', scope),
  probes: (scope: ProjectScope) => projects.read('probes', scope),
  probeQuote: (scope: ProjectScope, choice: { engines: readonly string[]; repetitions: number }) =>
    projects.read('probes', scope, 'quote', choice.engines, choice.repetitions),
  probeRead: (scope: ProjectScope, view: 'market' | 'objections', basis: string) =>
    projects.read('probes', scope, view, basis),
  markets: (scope: ProjectScope) => projects.read('markets', scope),
  rankTracking: (scope: ProjectScope) => projects.read('rank-tracking', scope),
  rankHistory: (scope: ProjectScope, keywordId: string) =>
    projects.read('rank-tracking', scope, 'history', keywordId),
  customerVoice: (scope: ProjectScope) => projects.read('customer-voice', scope),
  customerVoiceOverview: (
    scope: ProjectScope,
    filter: { sources: readonly string[]; period: string },
  ) => projects.read('customer-voice', scope, filter.period, filter.sources),
  customerVoiceRuns: (scope: ProjectScope) => projects.read('customer-voice', scope, 'runs'),
  customerVoiceEstimate: (
    scope: ProjectScope,
    choice: { depth: string; sources: readonly string[] } | null,
  ) => projects.read('customer-voice', scope, 'estimate', choice?.depth ?? null, choice?.sources),
};

const prompts = scopedKeys('prompts');
export const promptKeys = {
  ...prompts,
  sets: (scope: ProjectScope) => prompts.read('sets', scope),
  candidates: (scope: ProjectScope, promptSetId: string | null) =>
    prompts.read('candidates', scope, promptSetId),
  generate: (scope: ProjectScope) => prompts.read('generate', scope),
};

const topics = scopedKeys('topics');
export const topicKeys = {
  ...topics,
  list: (scope: ProjectScope) => topics.read('list', scope),
  seedQueries: (scope: ProjectScope) => topics.read('seed-queries', scope),
};

export const providerKeys = {
  all: ['providers'] as const,
  allConnections: () => ['providers', 'connections'] as const,
  allStates: () => ['providers', 'states'] as const,
  connections: (workspaceId: string) => ['providers', 'connections', workspaceId] as const,
  connection: (connectionId: string) => ['providers', 'connection', connectionId] as const,
  catalog: () => ['providers', 'catalog'] as const,
  states: (workspaceId: string) => ['providers', 'states', workspaceId] as const,
};
export const policyKeys = {
  workspace: (workspaceId: string) => ['policies', workspaceId] as const,
};

export const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: (workspaceId: string) => ['api-keys', workspaceId] as const,
};

export const alertKeys = {
  all: ['alerts'] as const,
  settings: (projectId: string) => ['alerts', 'settings', projectId] as const,
};
export const agentConnectorKeys = {
  all: ['agent-connectors'] as const,
  list: (workspaceId: string | null) => ['agent-connectors', workspaceId] as const,
};

export const mcpConnectionKeys = {
  all: ['mcp-connections'] as const,
  list: (workspaceId?: string) => ['mcp-connections', workspaceId ?? 'account'] as const,
};
