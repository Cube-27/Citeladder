import { useId, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/typography';
import { Check, Lock } from '@/lib/icons';
import { cn } from '@/lib/utils';

export function ChoiceTileGroup({
  label,
  aside,
  banner,
  children,
}: Readonly<{ label: string; aside?: ReactNode; banner?: ReactNode; children: ReactNode }>) {
  const labelId = useId();
  return (
    <fieldset aria-labelledby={labelId} className="grid gap-2">
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <Text as="span" id={labelId} variant="caption-strong" tone="ink-2">
          {label}
        </Text>
        {aside ? (
          <Text as="span" variant="caption" tone="ink-2">
            {aside}
          </Text>
        ) : null}
      </span>
      {banner}
      <div className="phone:grid-cols-1 grid grid-cols-3 gap-2">{children}</div>
    </fieldset>
  );
}

export type ChoiceTileStatus = 'selected' | 'available' | 'connect';
export type ChoiceTileConnect = 'pill' | 'lock';

function TileCue({
  status,
  connect,
}: Readonly<{ status: ChoiceTileStatus; connect: ChoiceTileConnect }>) {
  if (status === 'selected')
    return (
      <span className="bg-primary text-on-primary size-check grid shrink-0 place-items-center rounded-full">
        <Icon icon={Check} size="flush" />
      </span>
    );
  if (status === 'available')
    return (
      <span className="bg-panel border-control-edge size-check shrink-0 rounded-full border" />
    );
  if (connect === 'lock')
    return (
      <span className="text-ink-2 flex shrink-0">
        <Icon icon={Lock} size="flush" />
      </span>
    );
  return (
    <span className="text-caption text-accent-text bg-accent-wash rounded-control shrink-0 px-2 py-0.5">
      + Connect
    </span>
  );
}

export function ChoiceTile({
  lead,
  label,
  caption,
  status,
  connect = 'pill',
  srStatus,
  expanded,
  controls,
  onClick,
}: Readonly<{
  lead?: ReactNode;
  label: string;
  caption?: string | null;
  status: ChoiceTileStatus;
  connect?: ChoiceTileConnect;
  srStatus?: string;
  expanded?: boolean;
  controls?: string;
  onClick: () => void;
}>) {
  const selected = status === 'selected';
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={onClick}
      className={cn(
        'focus-ring rounded-control flex min-w-0 items-center justify-between gap-3 border px-3 py-2 text-left transition-colors',
        selected || expanded
          ? 'border-accent bg-accent-wash'
          : 'border-control-line bg-panel hover:overlay-hover',
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {lead}
        <span className="flex min-w-0 flex-col">
          <span className="text-label text-ink text-balance">
            {label}
            {srStatus ? <span className="sr-only">, {srStatus}</span> : null}
          </span>
          {caption ? (
            <span aria-hidden className="text-caption text-ink-2">
              {caption}
            </span>
          ) : null}
        </span>
      </span>
      <span aria-hidden className="flex shrink-0">
        <TileCue status={status} connect={connect} />
      </span>
    </button>
  );
}
