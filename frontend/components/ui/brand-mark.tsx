import { useState, type ReactNode } from 'react';

import { EngineFrame, type EngineKey } from '@/components/ui/engine-svg';
import { brandInitials } from '@/lib/brand/initials';
import { brandMarkSources } from '@/lib/brand/mark-sources';
import { cn } from '@/lib/utils';

const PLACEMENT = {
  text: {
    pixels: 14,
    box: 'size-3.5 rounded-mark text-caption-strong',
    image: 'size-3.5',
  },
  inline: {
    pixels: 16,
    box: 'size-4 rounded-mark text-caption-strong',
    image: 'size-4',
  },
  row: {
    pixels: 20,
    box: 'size-5 rounded-mark text-caption',
    image: 'size-5',
  },
  header: {
    pixels: 24,
    box: 'bg-panel size-10 rounded-control text-heading',
    image: 'size-6',
  },
} as const;

export type BrandMarkPlacement = keyof typeof PLACEMENT;

const failedSources = new Set<string>();
const loadedSources = new Set<string>();

export type LogoSource = Readonly<{
  kind?: 'logo';
  name: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  entity?: 'brand' | 'site';
}>;

type GlyphSource = Readonly<{ kind: 'glyph'; glyph: EngineKey; children: ReactNode }>;

export function BrandMark(
  props: Readonly<(LogoSource | GlyphSource) & { placement?: BrandMarkPlacement }>,
) {
  const placement = props.placement ?? 'row';
  const spec = PLACEMENT[placement];
  return (
    <span
      aria-hidden
      data-brand-mark={placement}
      className={cn(
        'grid shrink-0 place-items-center',
        props.kind === 'glyph' ? spec.image : ['overflow-hidden', spec.box],
      )}
    >
      {props.kind === 'glyph' ? (
        <EngineFrame engine={props.glyph} size={placement} flow="block">
          {props.children}
        </EngineFrame>
      ) : (
        <LogoImage source={props} placement={placement} />
      )}
    </span>
  );
}

function LogoImage({
  source: { name, logoUrl, websiteUrl, entity = 'brand' },
  placement,
}: Readonly<{ source: LogoSource; placement: BrandMarkPlacement }>) {
  const [, setFailures] = useState(0);
  const spec = PLACEMENT[placement];
  const src = brandMarkSources({ logoUrl, websiteUrl, pixels: spec.pixels }).find(
    (candidate) => !failedSources.has(candidate),
  );
  const [letter = '?'] = brandInitials(name.replace(/^www\./u, ''));
  if (src)
    return (
      <img
        key={src}
        src={src}
        alt=""
        width={spec.pixels}
        height={spec.pixels}
        decoding={loadedSources.has(src) ? 'sync' : 'async'}
        className={cn('block object-contain', spec.image, placement !== 'header' && 'rounded-mark')}
        onLoad={() => loadedSources.add(src)}
        onError={() => {
          failedSources.add(src);
          setFailures((count) => count + 1);
        }}
      />
    );
  return (
    <span
      className={cn(
        'grid place-items-center font-emphasis uppercase',
        entity === 'site'
          ? 'border-control-line text-ink-2 rounded-mark border'
          : 'bg-mark-ink text-on-ink',
        placement === 'header' ? 'size-full' : spec.image,
      )}
    >
      {letter}
    </span>
  );
}
