import type { ReactNode } from 'react';

import { ICONS, type IconGlyph } from '@/lib/icons';

import './art.css';
import './art-app.css';

const NAV = [
  {
    title: 'Home',
    items: [
      ['Overview', ICONS.overview],
      ['Actions', ICONS.opportunities],
    ],
  },
  {
    title: 'Brand',
    items: [
      ['Insights', ICONS.insights],
      ['Perception', ICONS.perception],
      ['Competitors', ICONS.competitors],
    ],
  },
  {
    title: 'AI visibility',
    items: [
      ['Prompts', ICONS.prompts],
      ['Sources', ICONS.visibility],
      ['Runs', ICONS.runs],
    ],
  },
  {
    title: 'Web analytics',
    items: [
      ['AI traffic', ICONS.aiTraffic],
      ['Top pages', ICONS.pageExplorer],
    ],
  },
  {
    title: 'Website',
    items: [['Site health', ICONS.site]],
  },
  {
    title: 'SEO',
    items: [
      ['Performance', ICONS.performance],
      ['Keyword research', ICONS.searchIntelligence],
    ],
  },
  {
    title: 'Commerce',
    items: [
      ['Shopping', ICONS.reports],
      ['Products', ICONS.products],
    ],
  },
] as const;

const AGENT_NAV = [
  {
    title: null,
    items: [
      ['New chat', ICONS.newChat],
      ['Skills', ICONS.skills],
      ['Context', ICONS.context],
    ],
  },
  {
    title: 'Chats',
    items: [
      ['Why did we drop on Gemini?', null],
      ['Draft a session replay page', null],
      ['Which sources cite Northwind?', null],
    ],
  },
] as const;

type AppNav = (typeof NAV)[number]['items'][number][0];
type AppChat = (typeof AGENT_NAV)[1]['items'][number][0];

export type AppPlace = Readonly<{ kind: 'page'; nav: AppNav } | { kind: 'agent'; chat: AppChat }>;

type NavGroup = Readonly<{
  title: string | null;
  items: readonly (readonly [string, IconGlyph | null])[];
}>;

const OPEN_COUNTS: Readonly<Partial<Record<string, number>>> = { Actions: 7 };
const MODES = ['Dashboard', 'Agent'] as const;

function Sidebar({ place }: Readonly<{ place: AppPlace }>) {
  const groups: readonly NavGroup[] = place.kind === 'agent' ? AGENT_NAV : NAV;
  const current = place.kind === 'agent' ? place.chat : place.nav;
  const mode = place.kind === 'agent' ? 'Agent' : 'Dashboard';
  return (
    <div className="cl-artapp-side">
      <span className="cl-artapp-ident">
        <span className="cl-artapp-logo" />
        <span>Acme Analytics</span>
      </span>
      <span className="cl-artapp-seg">
        {MODES.map((label) => (
          <span key={label} data-on={label === mode || undefined}>
            {label}
          </span>
        ))}
      </span>
      {groups.map((group) => (
        <div key={group.title ?? 'top'} className="cl-artapp-group">
          {group.title && <p>{group.title}</p>}
          {group.items.map(([label, Glyph]) => (
            <span key={label} className="cl-artapp-nav" data-on={label === current || undefined}>
              {Glyph && <Glyph aria-hidden />}
              <span>{label}</span>
              {OPEN_COUNTS[label] !== undefined && (
                <span className="cl-artapp-count">{OPEN_COUNTS[label]}</span>
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function AppWindow({
  place,
  title,
  action,
  tabs,
  children,
}: Readonly<{
  place: AppPlace;
  title: string;
  action?: string;
  tabs?: readonly [string, ...string[]];
  children: ReactNode;
}>) {
  return (
    <div className="cl-art cl-art--app">
      <div className="cl-art-canvas">
        <div className="cl-artapp">
          <Sidebar place={place} />
          <div className="cl-artapp-main">
            <div className="cl-artapp-head">
              <span className="cl-artapp-title">{title}</span>
              {action && <span className="cl-artapp-btn">{action}</span>}
            </div>
            {tabs && (
              <div className="cl-artapp-tabs">
                {tabs.map((label, index) => (
                  <span key={label} data-on={index === 0 || undefined}>
                    {label}
                  </span>
                ))}
              </div>
            )}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Stats({
  items,
}: Readonly<{ items: readonly (readonly [label: string, value: string])[] }>) {
  return (
    <div className="cl-artapp-stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <span className="cl-art-caption">{label}</span>
          <span className="cl-artapp-stat">{value}</span>
        </div>
      ))}
    </div>
  );
}

export function Panel({
  title,
  meta,
  labelCol,
  children,
}: Readonly<{ title: string; meta?: string; labelCol?: number; children: ReactNode }>) {
  return (
    <div
      className="cl-artapp-panel"
      style={{ '--art-label-col': labelCol === undefined ? undefined : `${labelCol}em` }}
    >
      <div className="cl-art-head">
        <span className="cl-art-title">{title}</span>
        {meta && <span className="cl-art-muted">{meta}</span>}
      </div>
      {children}
    </div>
  );
}

export function Line({
  lead,
  label,
  mono = false,
  children,
  value,
}: Readonly<{
  lead?: ReactNode;
  label: string;
  mono?: boolean;
  children?: ReactNode;
  value?: ReactNode;
}>) {
  return (
    <div className="cl-artapp-line">
      {lead}
      <span className="cl-art-label" data-mono={mono || undefined}>
        {label}
      </span>
      {children}
      {value !== undefined && <span className="cl-art-value">{value}</span>}
    </div>
  );
}
