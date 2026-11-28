import type { ReactNode } from 'react';

import './badge.css';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'positive'
  | 'negative'
  | 'warning'
  | 'info'
  | 'ink'
  | 'selected';

export function Badge({
  children,
  dot = false,
  tone = 'neutral',
  look,
}: Readonly<{ children: ReactNode; dot?: boolean; tone?: BadgeTone; look?: 'method' }>) {
  return (
    <span data-badge-tone={tone} data-badge-look={look} className="cl-badge">
      {dot ? <span className="cl-badge-dot" aria-hidden /> : null}
      {children}
    </span>
  );
}
