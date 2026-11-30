import type { ReactNode } from 'react';

import { Card, CardHeader } from '@/components/marketing/screens/card';
import { Delta } from '@/components/ui/delta';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TabTrackFace } from '@/components/marketing/screens/tab-track-face';
import { cn } from '@/lib/utils';

import type { Change } from './demo-data';
import './screen-parts.css';

function CardEyebrow({ children }: Readonly<{ children: ReactNode }>) {
  return <span className="cl-screen-label">{children}</span>;
}

export function ScreenTabs({
  items,
  selected,
}: Readonly<{ items: readonly Readonly<{ label: string; count?: number }>[]; selected: string }>) {
  return <TabTrackFace items={items} selected={selected} />;
}

export function ScreenSite({ label, mono = false }: Readonly<{ label: string; mono?: boolean }>) {
  return (
    <span className="cl-screen-site">
      <span className={cn('cl-screen-site-text', mono && 'cl-screen-mono')}>{label}</span>
    </span>
  );
}

function ScreenNote({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="cl-screen-note">{children}</p>;
}

export function ScreenCols({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="cl-screen-cols">{children}</div>;
}

export function ScreenStack({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="cl-screen-stack">{children}</div>;
}

export function ScreenDelta({ change, period }: Readonly<{ change: Change; period?: string }>) {
  return (
    <Delta
      value={change.value}
      unit={change.unit}
      precision={change.precision}
      policy={change.policy}
      context={period}
    />
  );
}

export function ScreenStat({
  label,
  value,
  unit,
  change,
  period = 'vs last week',
}: Readonly<{ label: string; value: string; unit?: string; change?: Change; period?: string }>) {
  return (
    <div className="cl-screen-stat">
      <span className="cl-screen-eyebrow">{label}</span>
      <span className="cl-screen-stat-value">
        {value}
        {unit && <span className="cl-screen-stat-unit">{unit}</span>}
      </span>
      {change && <ScreenDelta change={change} period={period} />}
    </div>
  );
}

function ScreenCardTitle({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="cl-screen-card-title">{children}</p>;
}

export function ScreenChartCard({
  title,
  controls,
  footnote,
  children,
}: Readonly<{ title: string; controls?: ReactNode; footnote?: string; children: ReactNode }>) {
  return (
    <Card>
      <CardHeader actions={controls && <span className="contents">{controls}</span>}>
        <ScreenCardTitle>{title}</ScreenCardTitle>
      </CardHeader>
      <div className="cl-screen-card-body">
        <div className="min-w-0">{children}</div>
        {footnote && <ScreenNote>{footnote}</ScreenNote>}
      </div>
    </Card>
  );
}

export function ScreenCard({
  eyebrow,
  title,
  action,
  meta,
  children,
}: Readonly<{
  eyebrow?: string;
  title?: string;
  action?: ReactNode;
  meta?: string;
  children: ReactNode;
}>) {
  return (
    <Card>
      {title && (
        <CardHeader actions={action}>
          {eyebrow && <CardEyebrow>{eyebrow}</CardEyebrow>}
          <ScreenCardTitle>{title}</ScreenCardTitle>
          {meta && <ScreenNote>{meta}</ScreenNote>}
        </CardHeader>
      )}
      {children}
    </Card>
  );
}

const SCREEN_COL = {
  xs: 'cl-screen-col--xs',
  sm: 'cl-screen-col--sm',
  md: 'cl-screen-col--md',
  lg: 'cl-screen-col--lg',
  xl: 'cl-screen-col--xl',
} as const;

type ColumnWidth = keyof typeof SCREEN_COL;

export type ScreenColumn<Row> = Readonly<{
  header: string;
  width?: ColumnWidth;
  numeric?: boolean;
  cell: (row: Row) => ReactNode;
}>;

export function ScreenTable<Row>({
  caption,
  rows,
  rowKey,
  columns,
  own,
  selected,
}: Readonly<{
  caption: string;
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  columns: readonly ScreenColumn<Row>[];
  own?: (row: Row) => boolean;
  selected?: (row: Row) => boolean;
}>) {
  return (
    <Table fixed ariaLabel={caption}>
      <colgroup>
        {columns.map((column) => (
          <col key={column.header} className={column.width && SCREEN_COL[column.width]} />
        ))}
      </colgroup>
      <TableHeader>
        <tr>
          {columns.map((column) => (
            <TableHead key={column.header} numeric={column.numeric}>
              {column.header}
            </TableHead>
          ))}
        </tr>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow
            key={rowKey(row)}
            highlight={own?.(row)}
            aria-selected={selected ? selected(row) : undefined}
          >
            {columns.map((column) => (
              <TableCell key={column.header} numeric={column.numeric}>
                <span className="cl-screen-cell">{column.cell(row)}</span>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function ScreenTableCard({
  eyebrow,
  title,
  action,
  meta,
  children,
}: Readonly<{
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  meta?: string;
  children: ReactNode;
}>) {
  return (
    <Card>
      <CardHeader actions={action}>
        {eyebrow && <CardEyebrow>{eyebrow}</CardEyebrow>}
        <ScreenCardTitle>{title}</ScreenCardTitle>
        {meta && <ScreenNote>{meta}</ScreenNote>}
      </CardHeader>
      {children}
    </Card>
  );
}
