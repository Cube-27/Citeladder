import { useEffect, useState, type ReactNode } from 'react';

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

const FAILURE_RETRY_MS = 5 * 60 * 1000;
const RETRY_DELAYS_MS = [2_000, 15_000, 45_000] as const;
const failedSources = new Map<string, number>();

function markFailed(src: string) {
  failedSources.set(src, Date.now());
}

function recentlyFailed(src: string) {
  const failedAt = failedSources.get(src);
  return failedAt !== undefined && Date.now() - failedAt < FAILURE_RETRY_MS;
}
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

type Retry = Readonly<{ src: string; failures: number; wait: number }>;

function LogoImage({
  source: { name, logoUrl, websiteUrl, entity = 'brand' },
  placement,
}: Readonly<{ source: LogoSource; placement: BrandMarkPlacement }>) {
  const [failedHere, setFailedHere] = useState<readonly string[]>([]);
  const [retry, setRetry] = useState<Retry | null>(null);
  const [loadedHere, setLoadedHere] = useState<string | null>(null);
  useEffect(() => {
    if (!retry?.wait) return;
    const timer = setTimeout(() => setRetry({ ...retry, wait: 0 }), retry.wait);
    return () => clearTimeout(timer);
  }, [retry]);
  const spec = PLACEMENT[placement];
  const sources = brandMarkSources({ logoUrl, websiteUrl });
  const src = sources.find(
    (candidate) => !failedHere.includes(candidate) && !recentlyFailed(candidate),
  );
  const current = retry?.src === src ? retry : null;
  const shape = cn('block', spec.image, placement !== 'header' && 'rounded-mark');
  const placeholder = <span className={cn('bg-well', shape)} />;
  if (src && current?.wait) return placeholder;
  if (src) {
    const loaded = loadedHere === src || loadedSources.has(src);
    return (
      <img
        key={`${src}#${current?.failures ?? 0}`}
        src={src}
        alt=""
        width={spec.pixels}
        height={spec.pixels}
        decoding={loaded ? 'sync' : 'async'}
        className={cn('object-contain', shape, !loaded && 'bg-well')}
        onLoad={() => {
          loadedSources.add(src);
          setLoadedHere(src);
        }}
        onError={() => {
          const failures = current?.failures ?? 0;
          const wait = RETRY_DELAYS_MS[failures];
          if (wait !== undefined) {
            setRetry({ src, failures: failures + 1, wait });
            return;
          }
          markFailed(src);
          setFailedHere((failed) => [...failed, src]);
        }}
      />
    );
  }
  if (sources.some((candidate) => loadedSources.has(candidate))) return placeholder;
  const [letter = '?'] = brandInitials(name.replace(/^www\./u, ''));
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
