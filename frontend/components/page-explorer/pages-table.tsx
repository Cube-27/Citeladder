import { Fragment, useState, type ReactNode } from 'react';
import { PageTabEnd } from '@/components/templates/page-tab-end';
import type { z } from 'zod';
import type { aiTrafficPagesSchema } from '@citeladder/contracts/ai-traffic';
import { Absence } from '@/components/ui/absence';
import { DataTable, type DataTableColumn, type DataTableState } from '@/components/ui/data-table';
import { StatusMark } from '@/components/ui/status-mark';
import { TableCell, TableRow, TableTime, UrlText } from '@/components/ui/table';
import { Pressable } from '@/components/ui/pressable';
import { TextLink } from '@/components/ui/text-link';
import { SearchX } from '@/lib/icons';
import type { TrafficPagesSort } from '@/lib/config/crawl-logs';
import { DisplayTime } from '@/components/ui/display-time';
import { aiTrafficQueries, type TrafficTableScope } from '@/lib/api/ai-traffic';
import { formatCount, formatMean, ownOrigin } from '@/lib/format';
import { useProjectScope } from '@/lib/project/active-project-scope';
import { useCursorTableQuery } from '@/lib/table/use-cursor-table-query';
import { UrlPanel, TrafficLeg, trafficLegExplanation } from '@/components/ai-traffic/url-panel';
import { ClampText } from '@/components/ui/clamp-text';

type PageRow = z.infer<typeof aiTrafficPagesSchema>['items'][number];

const SORT_BY_COLUMN: Readonly<Record<string, TrafficPagesSort>> = {
  path: 'url_asc',
  clicks: 'clicks_desc',
  impressions: 'impressions_desc',
  organic: 'organic_sessions_desc',
  crawl: 'requests_desc',
  referrals: 'sessions_desc',
  'key-events': 'key_events_desc',
  citations: 'citations_desc',
  findings: 'findings_desc',
};

const PAGE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'path', label: 'Page', kind: 'identity' },
  { key: 'clicks', label: 'Clicks', kind: 'number' },
  { key: 'impressions', label: 'Impressions', kind: 'number', priority: 'low' },
  { key: 'position', label: 'Position', kind: 'number', priority: 'low' },
  { key: 'organic', label: 'Organic sessions', kind: 'number' },
  { key: 'referrals', label: 'AI referrals', kind: 'number' },
  { key: 'citations', label: 'Citations', kind: 'number' },
  { key: 'findings', label: 'Issues', kind: 'number' },
  { key: 'crawl', label: 'Bot requests', kind: 'number' },
  { key: 'coverage', label: 'Coverage', kind: 'status', width: 'category' },
  { key: 'key-events', label: 'Key events', kind: 'number', priority: 'low' },
  { key: 'last-crawl', label: 'Last crawl', kind: 'date', priority: 'low' },
  { key: 'errors', label: '4xx / 5xx', kind: 'number', priority: 'low' },
];

const ABSENT: Readonly<Record<string, (row: PageRow) => boolean>> = {
  clicks: (row) => row.search_clicks.value === null,
  impressions: (row) => row.search_impressions === null,
  position: (row) => row.search_position === null,
  organic: (row) => row.organic_sessions.value === null,
  crawl: (row) => row.crawl.value === null,
  referrals: (row) => row.referrals.value === null,
  citations: (row) => row.citations.value === null,
  coverage: (row) => !partialCoverage(row),
  findings: (row) => row.findings.value === null,
  'key-events': (row) => row.key_events === null,
  'last-crawl': (row) => row.last_crawl === null,
  errors: (row) => row.errors_4xx === null && row.errors_5xx === null,
};

function measuredPageColumns<C extends Pick<DataTableColumn, 'key'>>(
  columns: readonly C[],
  rows: readonly PageRow[],
): C[] {
  if (!rows.length) return [...columns];
  return columns.filter((column) => {
    const absent = ABSENT[column.key];
    return !absent || !rows.every(absent);
  });
}

function pageColumns(
  sort: TrafficPagesSort,
  onSort: (sort: TrafficPagesSort) => void,
): readonly DataTableColumn[] {
  return PAGE_COLUMNS.map((column) => {
    const order = SORT_BY_COLUMN[column.key];
    if (!order) return column;
    return {
      ...column,
      sort: {
        active: sort === order,
        descending: order !== 'url_asc',
        onSort: () => onSort(order),
      },
    };
  });
}

const NOTHING_MEASURED: DataTableState = {
  kind: 'not_measured',
  description: 'No signal measured these pages in this window.',
};

export function PagesTable({
  workspaceId,
  projectId,
  filters,
  sort,
  onSort,
  onClearFilters,
}: TrafficTableScope &
  Readonly<{
    sort: TrafficPagesSort;
    onSort: (sort: TrafficPagesSort) => void;
    onClearFilters: (() => void) | null;
  }>) {
  const [urlHash, setUrlHash] = useState<string | null>(null);
  const { page, table } = useCursorTableQuery({
    workspaceId,
    scopeId: projectId,
    scope: { ...filters, sort },
    query: (request) =>
      aiTrafficQueries.pages({ workspaceId, projectId }, { ...filters, sort, ...request }),
    noun: 'pages',
    loading: 'Loading pages…',
    subject: 'the pages',
    empty: () =>
      onClearFilters
        ? { kind: 'filtered', onClear: onClearFilters }
        : { kind: 'empty', icon: SearchX, heading: 'No pages were observed' },
  });
  const rows = page?.items ?? [];
  const columns = measuredPageColumns(pageColumns(sort, onSort), rows);
  const nothingMeasured = rows.length > 0 && columns.length === 1;
  return (
    <>
      <InventoryDate data={page} />
      <DataTable
        label="Pages with search, analytics, AI and site health signals"
        columns={columns}
        {...table}
        state={nothingMeasured ? NOTHING_MEASURED : table.state}
      >
        {rows.map((r) => (
          <TrafficPageRow key={r.url_hash} r={r} columns={columns} onOpen={setUrlHash} />
        ))}
      </DataTable>
      <UrlPanel
        urlHash={urlHash}
        onClose={() => setUrlHash(null)}
        fromRow
        filters={{
          range: filters.range,
          verification: filters.verification,
          bot_id: filters.bot_id,
        }}
      />
    </>
  );
}

function Unavailable({ reason }: Readonly<{ reason: string }>) {
  return <Absence state="unavailable" reason={reason} />;
}

function partialCoverage(row: PageRow): boolean {
  return [
    row.search_clicks,
    row.organic_sessions,
    row.crawl,
    row.referrals,
    row.citations,
    row.findings,
  ].some((leg) => leg.value !== null && leg.coverage === 'partial');
}

function TrafficErrors({ page }: Readonly<{ page: PageRow }>) {
  const reason = trafficLegExplanation(page.crawl, 'Crawler requests');
  if (page.errors_4xx === null && page.errors_5xx === null)
    return <Unavailable reason={`4xx and 5xx unavailable: ${reason}`} />;
  return (
    <>
      {page.errors_4xx ?? <Unavailable reason={`4xx unavailable: ${reason}`} />} /{' '}
      {page.errors_5xx ?? <Unavailable reason={`5xx unavailable: ${reason}`} />}
    </>
  );
}

const CELLS: Readonly<Record<string, (row: PageRow) => ReactNode>> = {
  clicks: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.search_clicks} unit="clicks" />
    </TableCell>
  ),
  impressions: (r) => (
    <TableCell numeric>
      {r.search_impressions === null ? (
        <Unavailable reason={trafficLegExplanation(r.search_clicks, 'Search Console')} />
      ) : (
        formatCount(r.search_impressions)
      )}
    </TableCell>
  ),
  position: (r) => (
    <TableCell numeric>
      {r.search_position === null ? (
        <Unavailable
          reason={
            r.search_clicks.value === null
              ? trafficLegExplanation(r.search_clicks, 'Search Console')
              : 'No average position in this window.'
          }
        />
      ) : (
        formatMean(r.search_position)
      )}
    </TableCell>
  ),
  organic: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.organic_sessions} unit="sessions" />
    </TableCell>
  ),
  crawl: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.crawl} unit="requests" />
    </TableCell>
  ),
  referrals: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.referrals} unit="sessions" />
    </TableCell>
  ),
  citations: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.citations} unit="citations" />
    </TableCell>
  ),
  coverage: (r) => (
    <TableCell>
      {partialCoverage(r) ? <StatusMark tone="warning">Partial</StatusMark> : null}
    </TableCell>
  ),
  'key-events': (r) => (
    <TableCell numeric>
      {r.key_events === null ? (
        <Unavailable reason="Key events unavailable for this window." />
      ) : (
        formatCount(r.key_events)
      )}
    </TableCell>
  ),
  findings: (r) => (
    <TableCell numeric>
      <TrafficLeg leg={r.findings} unit="findings" />
    </TableCell>
  ),
  'last-crawl': (r) => (
    <TableCell>
      {r.last_crawl ? (
        <TableTime value={r.last_crawl} />
      ) : (
        <Unavailable reason="Last crawl unavailable for this window." />
      )}
    </TableCell>
  ),
  errors: (r) => (
    <TableCell numeric>
      <TrafficErrors page={r} />
    </TableCell>
  ),
};

function TrafficPageRow({
  r,
  columns,
  onOpen,
}: Readonly<{
  r: PageRow;
  columns: readonly DataTableColumn[];
  onOpen: (hash: string) => void;
}>) {
  const { project } = useProjectScope();
  return (
    <TableRow>
      <TableCell>
        <TextLink asChild text="inherit" underline="hover">
          <Pressable
            onClick={() => onOpen(r.url_hash)}
            box="row"
            aria-label={`View signals for ${r.canonical_url}`}
          >
            <UrlText
              url={r.canonical_url}
              origin={ownOrigin(r.canonical_url, project.website_url)}
            />
          </Pressable>
        </TextLink>
      </TableCell>
      {columns.map((column) => (
        <Fragment key={column.key}>{CELLS[column.key]?.(r)}</Fragment>
      ))}
    </TableRow>
  );
}

function InventoryDate({
  data,
}: Readonly<{ data: z.infer<typeof aiTrafficPagesSchema> | undefined }>) {
  const date = data?.observed_crawl_coverage.inventory_date;
  if (!date) return null;
  return (
    <PageTabEnd fallback={null}>
      <ClampText>
        Inventory <DisplayTime value={date} dateOnly />
      </ClampText>
    </PageTabEnd>
  );
}
