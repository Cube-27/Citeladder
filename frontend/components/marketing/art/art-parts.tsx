import type { ReactNode } from 'react';

import { chartPath } from '@/components/ui/chart';

import './art.css';

export const count = (value: number) => value.toLocaleString('en-US');

export type ArtPlace = Readonly<
  Partial<Record<'top' | 'right' | 'bottom' | 'left' | 'width' | 'height', number>>
>;

const PLACED = {
  card: 'div',
  glass: 'div',
  bubble: 'div',
  pill: 'span',
  link: 'span',
  node: 'span',
} as const;

function percent(value: number | undefined) {
  if (value === undefined) return undefined;
  return value === 0 ? '0' : `${value}%`;
}

export function Placed({
  kind,
  at,
  children,
  ...data
}: Readonly<{
  kind: keyof typeof PLACED;
  at?: ArtPlace;
  children?: ReactNode;
  'data-ring'?: true;
  'data-align'?: 'center';
  'data-centre'?: 'x' | 'both';
}>) {
  const Tag = PLACED[kind];
  return (
    <Tag
      {...data}
      data-art={kind}
      data-at={at ? '' : undefined}
      style={{
        '--art-top': percent(at?.top),
        '--art-right': percent(at?.right),
        '--art-bottom': percent(at?.bottom),
        '--art-left': percent(at?.left),
        '--art-width': percent(at?.width),
        '--art-height': percent(at?.height),
      }}
    >
      {children}
    </Tag>
  );
}

export function Art({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="cl-art">
      <div className="cl-art-canvas">{children}</div>
    </div>
  );
}

export function Card({
  at,
  align,
  children,
}: Readonly<{ at?: ArtPlace; align?: 'center'; children: ReactNode }>) {
  return (
    <Placed kind="card" at={at} data-align={align}>
      {children}
    </Placed>
  );
}

export function Pill({
  at,
  centre,
  ring = false,
  children,
}: Readonly<{ at?: ArtPlace; centre?: 'x' | 'both'; ring?: boolean; children: ReactNode }>) {
  return (
    <Placed kind="pill" at={at} data-ring={ring || undefined} data-centre={centre}>
      {children}
    </Placed>
  );
}

export function Glass({
  at,
  title,
  meta,
  labelCol,
  flow,
  children,
}: Readonly<{
  at?: ArtPlace;
  title: string;
  meta?: ReactNode;
  labelCol?: number;
  flow?: 'row';
  children: ReactNode;
}>) {
  return (
    <Placed kind="glass" at={at}>
      <div className="cl-art-head">
        <span className="cl-art-title">{title}</span>
        {meta && <span className="cl-art-muted">{meta}</span>}
      </div>
      <div
        className="cl-art-items"
        data-flow={flow}
        style={{ '--art-label-col': labelCol === undefined ? undefined : `${labelCol}em` }}
      >
        {children}
      </div>
    </Placed>
  );
}

export function Item({
  lead,
  label,
  mono = false,
  children,
  value,
}: Readonly<{
  lead?: ReactNode;
  label: ReactNode;
  mono?: boolean;
  children?: ReactNode;
  value?: ReactNode;
}>) {
  return (
    <div className="cl-art-item">
      {lead}
      <span className="cl-art-label" data-mono={mono || undefined}>
        {label}
      </span>
      {children}
      {value !== undefined && <span className="cl-art-value">{value}</span>}
    </div>
  );
}

export function Dot({ tone }: Readonly<{ tone: 'accent' | 'soft' | 'ink' }>) {
  return <span className="cl-art-dot" data-tone={tone} />;
}

export function Tag({
  tone = 'plain',
  children,
}: Readonly<{ tone?: 'plain' | 'accent' | 'warning'; children: ReactNode }>) {
  return (
    <span className="cl-art-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export const sharePercent = (share: number) => `${Math.min(1, Math.max(0, share)) * 100}%`;

export function Meter({ share }: Readonly<{ share: number }>) {
  return (
    <span className="cl-art-meter">
      <span style={{ '--art-width': sharePercent(share) }} />
    </span>
  );
}

const TREND_W = 100;
const TREND_H = 40;

export function Trend({
  values,
  others = [],
  fill = false,
}: Readonly<{
  values: readonly number[];
  others?: readonly (readonly number[])[];
  fill?: boolean;
}>) {
  const all = [values, ...others].flat();
  const low = Math.min(...all);
  const span = Math.max(...all) - low || 1;
  const path = (series: readonly number[]) =>
    chartPath(
      series.map(
        (value, index) =>
          [
            series.length > 1 ? (index / (series.length - 1)) * TREND_W : 0,
            (1 - (value - low) / span) * TREND_H,
          ] as const,
      ),
    );
  const line = path(values);
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 -2 ${TREND_W} ${TREND_H + 4}`}
      preserveAspectRatio="none"
      className="cl-art-trend"
      data-fill={fill || undefined}
    >
      {others.length === 0 && (
        <path
          d={`${line}L${TREND_W} ${TREND_H + 2}L0 ${TREND_H + 2}Z`}
          className="cl-art-fill-wash"
        />
      )}
      {others.map((series, index) => (
        <path
          key={series.join(',')}
          d={path(series)}
          fill="none"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className={index === 0 ? 'cl-art-stroke-ink' : 'cl-art-stroke-soft'}
        />
      ))}
      <path
        d={line}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="cl-art-stroke"
      />
    </svg>
  );
}
