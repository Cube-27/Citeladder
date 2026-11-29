import {
  keepPreviousData,
  mutationOptions,
  queryOptions,
  type MutationFunction,
} from '@tanstack/react-query';
import type { z } from 'zod';

import {
  customerVoiceEstimateSchema,
  customerVoiceOverviewSchema,
  customerVoiceRunSchema,
  customerVoiceRunsSchema,
  customerVoiceScheduleSchema,
  customerVoiceSitesSchema,
  type CustomerVoiceDepth,
  type CustomerVoicePeriod,
  type CustomerVoiceRun,
  type CustomerVoiceSites,
  type CustomerVoiceSource,
  type customerVoiceRunRequestSchema,
  type customerVoiceScheduleRequestSchema,
} from '@citeladder/contracts/customer-voice';
import { strictValidate } from '@citeladder/contracts/validation';

import { saveBlob } from '@/lib/download';

import { apiClient, type ApiRequestOptions } from './client';
import { queryKeys } from './query-keys';
import type { ProjectScope } from './query-keys/scope';

export type CustomerVoiceChoice = Readonly<{
  depth: CustomerVoiceDepth;
  sources: readonly CustomerVoiceSource[];
}>;
export type CustomerVoiceFilter = Readonly<{
  sources: readonly CustomerVoiceSource[];
  period: CustomerVoicePeriod;
}>;
type RunRequest = z.input<typeof customerVoiceRunRequestSchema>;
type ScheduleRequest = z.input<typeof customerVoiceScheduleRequestSchema>;

const root = (projectId: string) => `/projects/${projectId}/customer-voice`;
const sourceParams = (sources: readonly CustomerVoiceSource[]) =>
  sources.map((source) => ['sources', source]);

const customerVoiceApi = {
  overview: async (projectId: string, filter: CustomerVoiceFilter, options?: ApiRequestOptions) => {
    const query = new URLSearchParams([...sourceParams(filter.sources), ['period', filter.period]]);
    return strictValidate(
      customerVoiceOverviewSchema,
      await apiClient.get(`${root(projectId)}?${query}`, options),
      'customerVoice.overview',
    );
  },
  runs: async (projectId: string, options?: ApiRequestOptions) =>
    strictValidate(
      customerVoiceRunsSchema,
      await apiClient.get(`${root(projectId)}/runs`, options),
      'customerVoice.runs',
    ),
  estimate: async (
    projectId: string,
    choice: CustomerVoiceChoice | null,
    options?: ApiRequestOptions,
  ) => {
    const path = choice
      ? `${root(projectId)}/estimate?${new URLSearchParams([['depth', choice.depth], ...sourceParams(choice.sources)])}`
      : `${root(projectId)}/estimate`;
    return strictValidate(
      customerVoiceEstimateSchema,
      await apiClient.get(path, options),
      'customerVoice.estimate',
    );
  },
  start: async (projectId: string, input: RunRequest, options?: ApiRequestOptions) =>
    strictValidate(
      customerVoiceRunSchema,
      await apiClient.post(`${root(projectId)}/runs`, input, options),
      'customerVoice.start',
    ),
  cancel: async (projectId: string, runId: string, options?: ApiRequestOptions) =>
    strictValidate(
      customerVoiceRunSchema,
      await apiClient.post(`${root(projectId)}/runs/${runId}/cancel`, {}, options),
      'customerVoice.cancel',
    ),
  schedule: async (projectId: string, input: ScheduleRequest, options?: ApiRequestOptions) =>
    strictValidate(
      customerVoiceScheduleSchema.nullable(),
      await apiClient.put(`${root(projectId)}/schedule`, input, options),
      'customerVoice.schedule',
    ),
  sites: async (projectId: string, input: CustomerVoiceSites, options?: ApiRequestOptions) =>
    strictValidate(
      customerVoiceSitesSchema,
      await apiClient.put(`${root(projectId)}/sites`, input, options),
      'customerVoice.sites',
    ),
  exportCsv: (projectId: string, options?: ApiRequestOptions) =>
    apiClient.getBlob(`${root(projectId)}/export`, options),
};

export const DEFAULT_VOICE_FILTER = {
  sources: [],
  period: 'year',
} as const satisfies CustomerVoiceFilter;

const scoped = (scope: ProjectScope) => ({ workspaceId: scope.workspaceId });
const POLL_MS = 5000;

const runActive = (run: Pick<CustomerVoiceRun, 'status'> | null | undefined) =>
  run?.status === 'queued' || run?.status === 'running';

export const customerVoiceQueries = {
  overview: (scope: ProjectScope, filter: CustomerVoiceFilter) =>
    queryOptions({
      queryKey: queryKeys.projects.customerVoiceOverview(scope, filter),
      queryFn: ({ signal }) =>
        customerVoiceApi.overview(scope.projectId, filter, { signal, ...scoped(scope) }),
      placeholderData: keepPreviousData,
      refetchInterval: (query) => (query.state.data?.active ? POLL_MS : false),
    }),
  runs: (scope: ProjectScope) =>
    queryOptions({
      queryKey: queryKeys.projects.customerVoiceRuns(scope),
      queryFn: ({ signal }) => customerVoiceApi.runs(scope.projectId, { signal, ...scoped(scope) }),
      refetchInterval: (query) => (runActive(query.state.data?.runs[0]) ? POLL_MS : false),
    }),
  estimate: (scope: ProjectScope, choice: CustomerVoiceChoice | null) =>
    queryOptions({
      queryKey: queryKeys.projects.customerVoiceEstimate(scope, choice),
      queryFn: ({ signal }) =>
        customerVoiceApi.estimate(scope.projectId, choice, { signal, ...scoped(scope) }),
      placeholderData: keepPreviousData,
    }),
};

function refreshing<I, R>(
  scope: ProjectScope,
  call: (input: I) => Promise<R>,
): MutationFunction<R, I> {
  return async (input, { client }) => {
    try {
      return await call(input);
    } finally {
      void client.invalidateQueries({ queryKey: queryKeys.projects.customerVoice(scope) });
      void client.invalidateQueries({ queryKey: queryKeys.projects.customerVoiceRuns(scope) });
    }
  };
}

export const customerVoiceMutations = {
  start: (scope: ProjectScope) =>
    mutationOptions({
      mutationFn: refreshing(scope, (input: RunRequest) =>
        customerVoiceApi.start(scope.projectId, input, scoped(scope)),
      ),
    }),
  cancel: (scope: ProjectScope) =>
    mutationOptions({
      mutationFn: refreshing(scope, (runId: string) =>
        customerVoiceApi.cancel(scope.projectId, runId, scoped(scope)),
      ),
    }),
  schedule: (scope: ProjectScope) =>
    mutationOptions({
      mutationFn: refreshing(scope, (input: ScheduleRequest) =>
        customerVoiceApi.schedule(scope.projectId, input, scoped(scope)),
      ),
    }),
  sites: (scope: ProjectScope) =>
    mutationOptions({
      mutationFn: refreshing(scope, (input: CustomerVoiceSites) =>
        customerVoiceApi.sites(scope.projectId, input, scoped(scope)),
      ),
    }),
  exportCsv: (scope: ProjectScope) =>
    mutationOptions({
      mutationFn: async () =>
        saveBlob(
          await customerVoiceApi.exportCsv(scope.projectId, scoped(scope)),
          'customer-voice.csv',
        ),
    }),
};
