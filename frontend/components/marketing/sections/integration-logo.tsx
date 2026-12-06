import { EngineMark, type EngineKey } from '@/components/ui/engine-mark';
import { Icon } from '@/components/ui/icon';
import type { IconGlyph } from '@/lib/icons';

import { McpMark } from './mcp-mark';
import './integration-logo.css';

export type IntegrationMark =
  | { readonly kind: 'engine'; readonly engine: EngineKey }
  | { readonly kind: 'image'; readonly src: string }
  | { readonly kind: 'themed'; readonly light: string; readonly dark: string }
  | { readonly kind: 'icon'; readonly icon: IconGlyph }
  | { readonly kind: 'mcp' };

function LogoImage({ src, theme }: Readonly<{ src: string; theme?: 'light' | 'dark' }>) {
  return (
    <img
      src={src}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      className="cl-integration-logo-image"
      data-theme-mark={theme}
    />
  );
}

function markKey(mark: IntegrationMark): string {
  switch (mark.kind) {
    case 'engine':
      return mark.engine;
    case 'image':
      return mark.src;
    case 'themed':
      return mark.light;
    case 'icon':
    case 'mcp':
      return mark.kind;
    default: {
      const exhaustive: never = mark;
      return exhaustive;
    }
  }
}

export function IntegrationMarks({ marks }: Readonly<{ marks: readonly IntegrationMark[] }>) {
  return marks.map((mark) => <IntegrationLogo key={markKey(mark)} mark={mark} />);
}

export function IntegrationLogo({ mark }: Readonly<{ mark: IntegrationMark }>) {
  switch (mark.kind) {
    case 'engine':
      return <EngineMark engine={mark.engine} placement="feature" brand />;
    case 'image':
      return <LogoImage src={mark.src} />;
    case 'themed':
      return (
        <>
          <LogoImage src={mark.light} theme="light" />
          <LogoImage src={mark.dark} theme="dark" />
        </>
      );
    case 'icon':
      return <Icon icon={mark.icon} size="feature" />;
    case 'mcp':
      return <McpMark />;
    default: {
      const exhaustive: never = mark;
      return exhaustive;
    }
  }
}
