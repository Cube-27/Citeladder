import type { ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';
import { AlertTriangle, CheckCircle2, Info, XCircle, type IconGlyph } from '@/lib/icons';
import './callout.css';

export type CalloutTone = 'neutral' | 'info' | 'positive' | 'warning' | 'negative';

const TONE: Record<CalloutTone, { icon: IconGlyph; word: string }> = {
  neutral: { icon: Info, word: 'Note' },
  info: { icon: Info, word: 'Info' },
  positive: { icon: CheckCircle2, word: 'Success' },
  warning: { icon: AlertTriangle, word: 'Warning' },
  negative: { icon: XCircle, word: 'Error' },
};

export function Callout({
  tone = 'neutral',
  title,
  children,
}: Readonly<{
  tone?: CalloutTone;
  title?: ReactNode;
  children?: ReactNode;
}>) {
  if (children == null && title == null) return null;
  const style = TONE[tone];
  const word = <span className="sr-only">{`${style.word}: `}</span>;
  const urgent = tone === 'negative' || tone === 'warning';
  const Root = urgent ? 'div' : 'output';
  return (
    <Root role={urgent ? 'alert' : undefined} data-callout-tone={tone} className="cl-callout">
      <span aria-hidden className="cl-callout-icon">
        <Icon icon={style.icon} size="flush" />
      </span>
      <div className="cl-callout-body">
        {title != null ? (
          <p className="cl-callout-title">
            {word}
            {title}
          </p>
        ) : (
          word
        )}
        {children != null ? <div>{children}</div> : null}
      </div>
    </Root>
  );
}
