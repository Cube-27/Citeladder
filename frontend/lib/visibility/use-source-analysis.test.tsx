import { http, HttpResponse } from 'msw';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { afterAll, afterEach, beforeAll, expect, it } from 'vite-plus/test';

import { useTableFilters } from '@/components/visibility/table-filters';
import { VisibilitySources } from '@/components/visibility/visibility-sources';
import type { Visibility } from '@citeladder/contracts';
import { mswServer } from '@/test/msw-server';
import { makeProject } from '@/test/fixtures/project';
import { renderWithProviders } from '@/test/render';
import { setUrlParams } from '@/lib/navigation/url-state';
import type { SourcesData } from '@/lib/visibility/sources';
import { useVisibilityFilters } from '@/lib/visibility/use-visibility-dashboard';

import type { SourceQueries } from './use-source-analysis';

beforeAll(() => mswServer.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  mswServer.resetHandlers();
  window.history.replaceState(null, '', '/');
});
afterAll(() => mswServer.close());

const RUN_ID = '00000000-0000-4000-8000-000000000001';
const BASELINE_ID = '00000000-0000-4000-8000-000000000002';
const project = makeProject();

function row(key: string): SourcesData['items'][number] {
  return {
    key,
    retrieved: null,
    responses: 2,
    prompts: 1,
    annotations: 2,
    urls: 1,
    response_rate: 0.5,
    prompt_coverage: 0.5,
    retrieval_rate: null,
    citation_share: 0.5,
    citation_rate: 1,
    ownership: [],
    categories: [],
    taxonomy_versions: [],
    category_unavailable: false,
    response_delta: null,
    url_hash: null,
    inspection_state: null,
    opportunity_id: null,
    standing: null,
    action_id: null,
    title: null,
    page_format: null,
    page_format_method: null,
    last_cited_at: null,
    mentions: 0,
    brands: [],
  };
}

function sources(keys: string[]): SourcesData {
  return {
    total: keys.length,
    responses: 4,
    prompts: 2,
    total_citations: 4,
    category_totals: {},
    next_cursor: null,
    as_of: '2026-03-01T00:00:00Z',
    comparison_status: 'no_baseline',
    retrieval: { responses: 0, unavailable_engines: [] },
    items: keys.map(row),
  };
}

type Selection = (engine: string) => Promise<unknown>;

const measured: Selection = () => Promise.resolve({ audit_id: RUN_ID });

function Sources({ selection = measured }: Readonly<{ selection?: Selection }>) {
  const filters = useVisibilityFilters();
  const visibilityQuery = useQuery({
    queryKey: ['sources-test-selection', filters.engine],
    queryFn: async () => (await selection(filters.engine)) as Visibility,
    placeholderData: keepPreviousData,
  });
  const queries = {
    workspaceId: project.workspace_id,
    projectId: project.id,
    activeRunId: visibilityQuery.data?.audit_id ?? null,
    selectedRunIds: undefined,
    topic: undefined,
    selectionReady: true,
    visibilityQuery,
  } as unknown as SourceQueries;
  useTableFilters({ view: filters.activeTab, filters, queries });
  const tab = filters.activeTab === 'urls' ? 'urls' : 'domains';
  return <VisibilitySources tab={tab} filters={filters} queries={queries} />;
}

function held() {
  let release = () => {};
  const done = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { done, release };
}

function readName(kind: string, params: URLSearchParams): string {
  const baseline = params.has('baseline_audit_ids') ? 'baseline' : null;
  return [kind, params.get('dimension'), params.get('domain'), params.get('engine'), baseline]
    .filter(Boolean)
    .join(' ');
}

function serveSources(reads: string[], urlsHeld: Promise<void>) {
  mswServer.use(
    http.get('/api/v1/projects/:projectId/visibility/sources/movers', ({ request }) =>
      HttpResponse.json({
        dimension: new URL(request.url).searchParams.get('dimension'),
        comparison_status: 'comparable',
        current_citations: 4,
        previous_citations: 4,
        risers: [],
        fallers: [],
      }),
    ),
    http.get('/api/v1/projects/:projectId/visibility/sources/series', ({ request }) => {
      const params = new URL(request.url).searchParams;
      reads.push(readName('series', params));
      return HttpResponse.json({
        dimension: params.get('dimension'),
        granularity: 'day',
        buckets: [],
        bucket_responses: [],
        series: [],
      });
    }),
    http.get('/api/v1/projects/:projectId/visibility/sources', async ({ request }) => {
      const params = new URL(request.url).searchParams;
      const domain = params.get('domain');
      reads.push(readName('sources', params));
      if (!domain) return HttpResponse.json(sources(['harborandpine.com', 'reddit.com']));
      await urlsHeld;
      return HttpResponse.json(sources(['https://harborandpine.com/menu']));
    }),
  );
}

it('opens a domain with one sources and one series read and never shows its rows as URLs', async () => {
  const reads: string[] = [];
  const urls = held();
  serveSources(reads, urls.done);
  window.history.replaceState(null, '', '/visibility?tab=domains');
  const user = userEvent.setup();
  renderWithProviders(<Sources />, {
    projectSelection: { activeProject: project, activeProjectId: project.id, status: 'ready' },
  });

  const domainRow = await screen.findByRole('button', { name: /harborandpine\.com/u });
  const onDomains = reads.splice(0).sort();
  await user.click(domainRow);
  await waitFor(() => expect(reads).toContain('sources url harborandpine.com'));

  expect(screen.queryByText('reddit.com')).toBeNull();
  urls.release();
  expect(await screen.findByText('harborandpine.com/menu')).toBeVisible();
  expect(onDomains).toEqual(['series domain', 'sources domain']);
  expect(reads.sort()).toEqual(['series url harborandpine.com', 'sources url harborandpine.com']);
});

it('reads the sources once with the baseline after a filter change, not first without it', async () => {
  const reads: string[] = [];
  serveSources(reads, Promise.resolve());
  const comparison = held();
  const selection: Selection = async (engine) => {
    if (engine === 'all') return { audit_id: RUN_ID };
    await comparison.done;
    return {
      audit_id: RUN_ID,
      comparison: { status: 'comparable', baseline_audit_ids: [BASELINE_ID] },
    };
  };
  window.history.replaceState(null, '', '/visibility?tab=domains');
  renderWithProviders(<Sources selection={selection} />, {
    projectSelection: { activeProject: project, activeProjectId: project.id, status: 'ready' },
  });
  await screen.findByRole('button', { name: /harborandpine\.com/u });
  reads.splice(0);

  act(() => setUrlParams({ engine: 'claude' }));
  comparison.release();

  await waitFor(() => expect(reads).toContain('sources domain claude baseline'));
  expect(reads.filter((read) => read.startsWith('sources'))).toEqual([
    'sources domain claude baseline',
  ]);
});
