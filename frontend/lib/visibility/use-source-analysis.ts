import { useCallback, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { retainSameShapeData } from '@/lib/api/query-client';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { visibilityQueries } from '@/lib/api/visibility-queries';
import { TABLE_DEFAULT_PAGE_SIZE } from '@/lib/config/tables';
import type { SourceFilters } from '@/components/visibility/source-rows';
import type { useVisibilityQueries } from '@/lib/visibility/use-visibility-dashboard';
import { availableTypes, type SourcesData } from '@/lib/visibility/sources';

export type SourceQueries = ReturnType<typeof useVisibilityQueries>;

function set<T>(value: T | null | undefined): T | undefined {
  return value ?? undefined;
}

const SOURCE_DOMAIN_OPTIONS = 50;

export type SourceScope = {
  dimension: 'domain' | 'url';
  domain: string | null;
  cursor: string | null;
  asOf: string | null;
  sourceType: string | null;
  gapOnly: boolean;
  pageSize: number;
};

function selectionParams(
  filters: Pick<SourceFilters, 'engine' | 'cohort'>,
  queries: SourceQueries,
) {
  return {
    audit_id: queries.selectedRunIds ? undefined : set(queries.activeRunId),
    audit_ids: queries.selectedRunIds,
    engine: set(filters.engine === 'all' ? null : filters.engine),
    cohort: filters.cohort,
  };
}

export function topicSelectionParams(
  filters: Pick<SourceFilters, 'engine' | 'cohort'>,
  queries: SourceQueries,
) {
  return { ...selectionParams(filters, queries), topic: queries.topic };
}

export type WindowFilters = Pick<SourceFilters, 'engine' | 'cohort' | 'market' | 'selectedRunId'>;

export function windowSelectionParams(filters: WindowFilters, queries: SourceQueries) {
  const engine = set(filters.engine === 'all' ? null : filters.engine);
  if (queries.selectionMode === 'range')
    return { market: set(filters.market), engine, cohort: filters.cohort, ...queries.window };
  return {
    audit_id: set(filters.selectedRunId ?? queries.activeRunId),
    engine,
    cohort: filters.cohort,
  };
}

export function windowSelectionReady(filters: WindowFilters, queries: SourceQueries): boolean {
  if (!queries.selectionReady) return false;
  return queries.selectionMode === 'range' || Boolean(filters.selectedRunId ?? queries.activeRunId);
}

export function selectionEnabled(queries: SourceQueries): boolean {
  return Boolean(queries.activeRunId && queries.selectedRunIds?.length !== 0);
}

function sourceParams(filters: SourceFilters, queries: SourceQueries, scope: SourceScope) {
  const comparison = queries.visibilityQuery.data?.comparison;
  return {
    ...topicSelectionParams(filters, queries),
    baseline_audit_ids:
      comparison?.status === 'comparable' ? comparison.baseline_audit_ids : undefined,
    domain: set(scope.domain),
    source_type: set(scope.sourceType),
    standing: scope.gapOnly ? ('gap' as const) : undefined,
    dimension: scope.dimension,
    cursor: set(scope.cursor),
    as_of: set(scope.asOf),
    limit: scope.pageSize,
  };
}

function projectScope(queries: SourceQueries): ProjectScope {
  return { workspaceId: queries.workspaceId, projectId: queries.projectId };
}

function selectionSettled(queries: SourceQueries): boolean {
  return (
    queries.selectionReady &&
    Boolean(queries.activeRunId) &&
    !queries.visibilityQuery.isPlaceholderData
  );
}

export function useSourceAnalysis(
  filters: SourceFilters,
  queries: SourceQueries,
  scope: SourceScope,
) {
  const params = sourceParams(filters, queries, scope);
  const sourceQuery = useQuery({
    ...visibilityQueries.sources(projectScope(queries), params),
    enabled: selectionSettled(queries),
    placeholderData: (data, query) =>
      retainSameShapeData(
        { scopeId: queries.projectId, shape: { dimension: scope.dimension } },
        data,
        query,
      ),
  });
  return { params, sourceQuery };
}

export function useSourceSeries(
  filters: SourceFilters,
  queries: SourceQueries,
  scope: Pick<SourceScope, 'dimension' | 'domain' | 'sourceType'> & {
    url?: string | null;
    enabled?: boolean;
  },
) {
  const params = {
    ...topicSelectionParams(filters, queries),
    dimension: scope.dimension,
    granularity: filters.granularity === 'run' ? 'day' : filters.granularity,
    domain: set(scope.domain),
    url: set(scope.url),
    source_type: set(scope.sourceType),
  };
  return useQuery({
    ...visibilityQueries.sourceSeries(projectScope(queries), params),
    enabled: Boolean(queries.activeRunId) && scope.enabled !== false,
    placeholderData: (data, query) =>
      retainSameShapeData(
        { scopeId: queries.projectId, shape: { dimension: scope.dimension } },
        data,
        query,
      ),
  });
}

export function useSourceUrl(filters: SourceFilters, queries: SourceQueries, url: string | null) {
  const params = { ...topicSelectionParams(filters, queries), url: url ?? '' };
  return useQuery({
    ...visibilityQueries.sourceUrl(
      { workspaceId: queries.workspaceId, projectId: queries.projectId },
      params,
    ),
    enabled: Boolean(queries.activeRunId && url),
  });
}

type SourceParams = ReturnType<typeof sourceParams>;

function useCachedSources(
  queries: SourceQueries,
  match: Partial<SourceParams>,
): SourcesData | undefined {
  const client = useQueryClient();
  const { queryKey } = visibilityQueries.sources(projectScope(queries), match);
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(onChange),
    [client],
  );
  const widest = () =>
    client
      .getQueriesData<SourcesData>({ queryKey })
      .reduce<SourcesData | undefined>(
        (best, [, data]) => (data && data.items.length > (best?.items.length ?? -1) ? data : best),
        undefined,
      );
  return useSyncExternalStore(subscribe, widest);
}

function unfilteredMatch(filters: SourceFilters, queries: SourceQueries, scope: OptionScope) {
  return {
    ...topicSelectionParams(filters, queries),
    dimension: scope.dimension,
    domain: set(scope.domain),
    source_type: undefined,
    standing: undefined,
  };
}

type OptionScope = Pick<SourceScope, 'dimension' | 'domain'> & {
  enabled: boolean;
  fetchMissing: boolean;
};

function useSourceOptions(
  filters: SourceFilters,
  queries: SourceQueries,
  scope: OptionScope & { limit: number },
) {
  const match = unfilteredMatch(filters, queries, scope);
  const cached = useCachedSources(queries, match);
  const comparison = queries.visibilityQuery.data?.comparison;
  const fallback = useQuery({
    ...visibilityQueries.sources(projectScope(queries), {
      ...match,
      baseline_audit_ids:
        comparison?.status === 'comparable' ? comparison.baseline_audit_ids : undefined,
      limit: scope.limit,
    }),
    enabled: scope.enabled && scope.fetchMissing && !cached && selectionSettled(queries),
  });
  return cached ?? fallback.data;
}

export function useSourceDomains(filters: SourceFilters, queries: SourceQueries, enabled: boolean) {
  const data = useSourceOptions(filters, queries, {
    dimension: 'domain',
    domain: null,
    enabled,
    fetchMissing: true,
    limit: SOURCE_DOMAIN_OPTIONS,
  });
  return (data?.items ?? []).map((item) => item.key).filter(Boolean);
}

export function useSourceTypes(filters: SourceFilters, queries: SourceQueries, scope: OptionScope) {
  const data = useSourceOptions(filters, queries, { ...scope, limit: TABLE_DEFAULT_PAGE_SIZE });
  return availableTypes(data?.category_totals, scope.dimension);
}
