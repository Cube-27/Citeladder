import type { CustomerVoiceProducts } from '@citeladder/contracts/customer-voice';

import { Absence } from '@/components/ui/absence';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { FigureStrip, type FigureSegment } from '@/components/ui/figure-strip';
import { ProjectLink } from '@/components/ui/project-link';
import { TableActionsCell, TableCell, TableRow } from '@/components/ui/table';
import { TextLink } from '@/components/ui/text-link';
import { Text } from '@/components/ui/typography';
import { productReviewsHandoffHref } from '@/lib/agent/handoff';
import { formatCount, formatMean } from '@/lib/format';

type Row = CustomerVoiceProducts['rows'][number];
type Cell = Row['cells'][number];

const GAP_LABEL = {
  none_anywhere: 'No reviews anywhere',
  none_on_site: 'No reviews on site',
  few_on_site: 'Few reviews on site',
} as const satisfies Partial<Record<Row['gap'], string>>;

export function ProductsTab({ data }: Readonly<{ data: CustomerVoiceProducts }>) {
  return (
    <>
      {data.rows.length ? <ProductFigures data={data} /> : null}
      <ProductTable data={data} />
    </>
  );
}

function ProductFigures({ data }: Readonly<{ data: CustomerVoiceProducts }>) {
  const { figures } = data;
  const products = formatCount(data.rows.length);
  const site = data.channels.find((channel) => channel.kind === 'brand_site');
  const segments: FigureSegment[] = [
    {
      key: 'reviews',
      label: 'Reviews',
      value: `${formatCount(figures.reviews)}${figures.complete ? '' : '+'}`,
      sub: figures.complete
        ? `Top ${products} products, all channels`
        : 'Some listings unavailable',
    },
    figures.average_rating === null
      ? {
          key: 'rating',
          label: 'Average rating',
          value: null,
          missingState: figures.rated ? 'none' : 'not_measured',
        }
      : {
          key: 'rating',
          label: 'Average rating',
          value: formatMean(figures.average_rating),
          sub: 'Weighted by review count',
        },
    {
      key: 'site',
      label: 'No reviews on site',
      value: `${formatCount(figures.none_on_site)} of ${products}`,
      sub: site?.name ? `Top products on ${site.name}` : 'Top products',
    },
    {
      key: 'few',
      label: `Under ${formatCount(data.few_below)} reviews`,
      value: `${formatCount(figures.under_few)} of ${products}`,
      sub: 'Across every channel',
    },
  ];
  return <FigureStrip label="Product review figures" segments={segments} subLine />;
}

function ProductTable({ data }: Readonly<{ data: CustomerVoiceProducts }>) {
  const columns: readonly DataTableColumn[] = [
    { key: 'product', label: 'Product', kind: 'identity' },
    ...data.channels.map((channel, index): DataTableColumn => ({
      key: `channel-${index}`,
      label: channel.name,
      kind: 'number',
      width: 'shortMetric',
    })),
    { key: 'rating', label: 'Rating', kind: 'number', width: 'shortMetric' },
    { key: 'gap', label: 'Gap', width: 'category' },
    { key: 'actions', label: 'Actions', kind: 'actions' },
  ];
  return (
    <DataTable
      paging={{ noun: 'products' }}
      title="Reviews by product"
      description="Review count per channel · rating across all"
      columns={columns}
      state={
        data.rows.length
          ? undefined
          : { kind: 'empty', inline: true, message: 'No products on the AI shelf in this run.' }
      }
    >
      {data.rows.map((row) => (
        <TableRow key={row.id}>
          <TableCell wrap="normal">{row.name}</TableCell>
          {row.cells.map((cell, index) => (
            <TableCell key={data.channels[index]?.domain ?? index} numeric>
              <ListingCount cell={cell} />
            </TableCell>
          ))}
          <TableCell numeric>
            {row.rating === null ? (
              <Absence
                state={row.rated ? 'none' : 'not_measured'}
                label={row.rated ? 'No rating' : 'Rating unknown'}
              />
            ) : (
              formatMean(row.rating)
            )}
          </TableCell>
          <TableCell>
            <Gap gap={row.gap} />
          </TableCell>
          <TableActionsCell>
            <Button variant="quiet" asChild>
              <ProjectLink
                href={productReviewsHandoffHref(row)}
                aria-label={`Ask agent about ${row.name}`}
              >
                Ask agent
              </ProjectLink>
            </Button>
          </TableActionsCell>
        </TableRow>
      ))}
    </DataTable>
  );
}

function ListingCount({ cell }: Readonly<{ cell: Cell }>) {
  switch (cell.kind) {
    case 'listed':
      return (
        <TextLink variant="external" href={cell.url} text="inherit" underline="hover">
          {cell.reviews === null ? 'Listed' : formatCount(cell.reviews)}
        </TextLink>
      );
    case 'not_listed':
      return <Absence state="none" label="No listing found" />;
    case 'unavailable':
      return (
        <Text variant="body" tone="ink-2">
          Unavailable
        </Text>
      );
    default: {
      const unreachable: never = cell;
      return unreachable;
    }
  }
}

function Gap({ gap }: Readonly<{ gap: Row['gap'] }>) {
  switch (gap) {
    case 'none_anywhere':
    case 'none_on_site':
    case 'few_on_site':
      return GAP_LABEL[gap];
    case 'unknown':
      return <Absence state="not_measured" label="Site reviews unknown" />;
    case 'no_gap':
      return <Absence state="none" label="No gap" />;
    default: {
      const unreachable: never = gap;
      return unreachable;
    }
  }
}
