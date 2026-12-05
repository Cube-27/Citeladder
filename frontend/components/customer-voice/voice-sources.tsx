import { Fragment, useState } from 'react';

import type { CustomerVoiceSource } from '@citeladder/contracts/customer-voice';

import { Absence } from '@/components/ui/absence';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { useShownSpan } from '@/components/ui/data-table-fit';
import { ExpandToggle } from '@/components/ui/expand-toggle';
import { Inline } from '@/components/ui/layout';
import { pageNumberControls, useResizableTablePage } from '@/components/ui/pager';
import { ShareSwatch } from '@/components/ui/share-bar';
import { TableCell, TableRow } from '@/components/ui/table';
import { TextLink } from '@/components/ui/text-link';
import { SOURCE_LABEL, sourceTone, type CustomerVoiceValue } from '@/lib/customer-voice/view';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { formatDisplayDate, pluralCount } from '@/lib/format';

type Source = CustomerVoiceValue['sources'][number];

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'site', label: 'Site', kind: 'identity' },
  { key: 'type', label: 'Type', width: 'category' },
  { key: 'pages', label: 'Pages', kind: 'number', width: 'shortMetric' },
  { key: 'themes', label: 'Themes using it', kind: 'number', width: 'metric' },
  { key: 'latest', label: 'Latest dated page', kind: 'date' },
];

const URL_COLUMNS: readonly DataTableColumn[] = [
  { key: 'page', kind: 'identity', label: 'Page' },
  { key: 'published', label: 'Published', kind: 'date' },
];

export function SourceTypeLabel({ source }: Readonly<{ source: CustomerVoiceSource }>) {
  return (
    <Inline as="span" gap="tight">
      <ShareSwatch tone={sourceTone(source)} />
      {SOURCE_LABEL[source]}
    </Inline>
  );
}

function PublishedDate({ at }: Readonly<{ at: string | null }>) {
  const timeZone = useDisplayTimeZone();
  return at ? formatDisplayDate(at, timeZone) : <Absence state="none" label="No date" />;
}

export function SourcesTable({ data }: Readonly<{ data: CustomerVoiceValue }>) {
  const [open, setOpen] = useState<string | null>(null);
  const total = data.sources.length;
  const { page, setPage, pageCount, from, to, pageSize, pageSizeControl } = useResizableTablePage(
    total,
    { urlKey: 'sources_page' },
  );
  return (
    <DataTable
      title="Sources read"
      description={pluralCount(data.figures.pages.total, 'page')}
      columns={COLUMNS}
      pageSize={pageSize}
      pager={{
        range: { from, to, total, noun: 'sites' },
        pageSize: pageSizeControl,
        ...pageNumberControls(page, pageCount, setPage),
      }}
      state={total ? undefined : { kind: 'empty', inline: true, message: 'No sources read.' }}
    >
      {data.sources.slice(from - 1, to).map((source) => {
        const expanded = open === source.domain;
        return (
          <Fragment key={source.domain}>
            <TableRow>
              <TableCell>
                <ExpandToggle
                  open={expanded}
                  onToggle={() => setOpen(expanded ? null : source.domain)}
                >
                  {source.domain}
                </ExpandToggle>
              </TableCell>
              <TableCell>
                <SourceTypeLabel source={source.source_type} />
              </TableCell>
              <TableCell numeric>{source.pages}</TableCell>
              <TableCell numeric>{source.themes}</TableCell>
              <TableCell>
                <PublishedDate at={source.latest_published_at} />
              </TableCell>
            </TableRow>
            {expanded ? <UrlsRow source={source} /> : null}
          </Fragment>
        );
      })}
    </DataTable>
  );
}

function UrlsRow({ source }: Readonly<{ source: Source }>) {
  const span = useShownSpan(COLUMNS.map((column) => column.key));
  return (
    <TableRow>
      <TableCell nested colSpan={span}>
        <DataTable label={`Pages read on ${source.domain}`} columns={URL_COLUMNS}>
          {source.urls.map((page) => (
            <TableRow key={page.url}>
              <TableCell wrap="normal">
                <TextLink variant="external" href={page.url} text="inherit" underline="hover">
                  {page.title?.trim() || page.url}
                </TextLink>
              </TableCell>
              <TableCell>
                <PublishedDate at={page.published_at} />
              </TableCell>
            </TableRow>
          ))}
        </DataTable>
      </TableCell>
    </TableRow>
  );
}
