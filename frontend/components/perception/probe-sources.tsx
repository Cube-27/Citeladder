import type { ProbePage } from '@citeladder/contracts/probes';

import { Absence } from '@/components/ui/absence';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { useShownSpan } from '@/components/ui/data-table-fit';
import { StatusMark } from '@/components/ui/status-mark';
import { TableCell, TableCellLines, TableRow, UrlText } from '@/components/ui/table';
import { TextLink } from '@/components/ui/text-link';
import { classificationLabel, standingLabel } from '@citeladder/contracts/page-labels';
import { classificationBadgeValue } from '@/lib/runs/status';
import { typeLabel } from '@/lib/visibility/sources';

const PAGE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'page', kind: 'identity', label: 'Page' },
  { key: 'page-type', label: 'Page type', width: 'category' },
  { key: 'type', label: 'Source type', width: 'category' },
  { key: 'mentions', label: 'Mentions you', width: 'category' },
  { key: 'citations', label: 'Citations', kind: 'number', width: 'shortMetric' },
];

export function SourcePagesRow({
  label,
  pages,
  columns,
  standing = true,
}: Readonly<{
  label: string;
  pages: readonly ProbePage[];
  columns: readonly DataTableColumn[];
  standing?: boolean;
}>) {
  const span = useShownSpan(columns.map((column) => column.key));
  return (
    <TableRow>
      <TableCell nested colSpan={span}>
        <DataTable
          paging={{ noun: 'pages' }}
          label={label}
          columns={standing ? PAGE_COLUMNS : PAGE_COLUMNS.filter(({ key }) => key !== 'mentions')}
          state={
            pages.length ? undefined : { kind: 'empty', inline: true, message: 'No pages cited.' }
          }
        >
          {pages.map((page) => (
            <TableRow key={page.url}>
              <TableCell>
                <TableCellLines
                  primary={
                    <TextLink variant="external" href={page.url} text="inherit">
                      {page.title || page.domain}
                    </TextLink>
                  }
                  secondary={<UrlText url={page.url} />}
                  secondaryTooltip={page.url}
                />
              </TableCell>
              <TableCell>
                {typeLabel(page.page_format, 'url') ?? <Absence state="not_measured" />}
              </TableCell>
              <TableCell>
                <StatusMark
                  variant="classification"
                  value={classificationBadgeValue(page.classification)}
                >
                  {classificationLabel(page.classification)}
                </StatusMark>
              </TableCell>
              {standing ? <TableCell>{standingLabel(page.standing)}</TableCell> : null}
              <TableCell numeric>{page.citations}</TableCell>
            </TableRow>
          ))}
        </DataTable>
      </TableCell>
    </TableRow>
  );
}
