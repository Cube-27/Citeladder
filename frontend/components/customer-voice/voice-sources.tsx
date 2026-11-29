import type { CustomerVoiceSource } from '@citeladder/contracts/customer-voice';

import { Absence } from '@/components/ui/absence';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Inline } from '@/components/ui/layout';
import { ShareSwatch } from '@/components/ui/share-bar';
import { TableCell, TableRow } from '@/components/ui/table';
import { SOURCE_LABEL, sourceTone, type CustomerVoiceValue } from '@/lib/customer-voice/view';
import { useDisplayTimeZone } from '@/lib/display-timezone';
import { formatDisplayDate, pluralCount } from '@/lib/format';

const COLUMNS: readonly DataTableColumn[] = [
  { key: 'site', label: 'Site', kind: 'identity' },
  { key: 'type', label: 'Type', width: 'category' },
  { key: 'pages', label: 'Pages', kind: 'number', width: 'shortMetric' },
  { key: 'themes', label: 'Themes using it', kind: 'number', width: 'metric' },
  { key: 'latest', label: 'Latest dated page', kind: 'date' },
];

export function SourceTypeLabel({ source }: Readonly<{ source: CustomerVoiceSource }>) {
  return (
    <Inline as="span" gap="tight">
      <ShareSwatch tone={sourceTone(source)} />
      {SOURCE_LABEL[source]}
    </Inline>
  );
}

export function SourcesTable({ data }: Readonly<{ data: CustomerVoiceValue }>) {
  const timeZone = useDisplayTimeZone();
  return (
    <DataTable
      title="Sources read"
      description={pluralCount(data.figures.pages.total, 'page')}
      columns={COLUMNS}
      state={
        data.sources.length
          ? undefined
          : { kind: 'empty', inline: true, message: 'No sources read.' }
      }
    >
      {data.sources.map((source) => (
        <TableRow key={source.domain}>
          <TableCell>{source.domain}</TableCell>
          <TableCell>
            <SourceTypeLabel source={source.source_type} />
          </TableCell>
          <TableCell numeric>{source.pages}</TableCell>
          <TableCell numeric>{source.themes}</TableCell>
          <TableCell>
            {source.latest_published_at ? (
              formatDisplayDate(source.latest_published_at, timeZone)
            ) : (
              <Absence state="none" label="No date" />
            )}
          </TableCell>
        </TableRow>
      ))}
    </DataTable>
  );
}
