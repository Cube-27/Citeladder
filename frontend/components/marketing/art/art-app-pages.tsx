import type { ComponentType } from 'react';

import { EngineMark } from '@/components/ui/engine-mark';
import { Check } from '@/lib/icons';

import {
  CITED_DOMAINS,
  CONTENT_WORK,
  DEMAND_SIGNALS,
  ENGINE_ROWS,
  FAILED_CHECKS,
  KEYWORDS,
  MCP_CALLS,
  OWN_SHARE_OF_SHELF,
  SHELF,
  TREND,
  WEEKLY_REFERRALS,
} from '../screens/demo-data';

import { AppWindow, Line, Panel, Stats } from './art-app';
import { Dot, Meter, Placed, Tag, Trend, count } from './art-parts';
import { ENGINE_SHORT } from './art-visibility';

function AppVisibility() {
  return (
    <AppWindow place={{ kind: 'page', nav: 'Insights' }} title="Insights" action="Launch run">
      <Stats
        items={[
          ['Visibility', '38.3%'],
          ['Share of voice', '30.8%'],
          ['Position', '1.7'],
        ]}
      />
      <Panel title="Visibility" meta="8 weeks">
        <div className="cl-artapp-chart">
          <Trend values={TREND.acme} others={[TREND.northwind, TREND.lumen]} fill />
        </div>
      </Panel>
      <Panel title="By engine" meta="This week" labelCol={6.6}>
        {ENGINE_ROWS.map((row) => (
          <Line
            key={row.engine}
            lead={<EngineMark engine={row.engine} />}
            label={ENGINE_SHORT[row.engine]}
            value={`${row.visibility.toFixed(1)}%`}
          >
            <Meter share={row.visibility / 100} />
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

const TOP_DOMAIN = Math.max(1, ...CITED_DOMAINS.map((domain) => domain.value));

function AppSources() {
  return (
    <AppWindow
      place={{ kind: 'page', nav: 'Sources' }}
      title="Sources"
      action="Launch run"
      tabs={['Domains', 'URLs', 'Query fanouts']}
    >
      <Stats
        items={[
          ['Citations', '1,046'],
          ['Yours', '212'],
          ['Domains', '38'],
        ]}
      />
      <Panel title="Cited domains" meta="This week" labelCol={7.4}>
        {CITED_DOMAINS.slice(0, 7).map((domain, index) => (
          <Line
            key={domain.label}
            lead={<span className="cl-art-num">{index + 1}</span>}
            label={domain.label}
            value={domain.value}
          >
            <Meter share={domain.value / TOP_DOMAIN} />
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

const PEAK_REFERRALS = Math.max(1, ...WEEKLY_REFERRALS);
const ASSISTANTS = [
  ['chatgpt', 1012],
  ['claude', 438],
  ['gemini', 264],
  ['google', 132],
] as const;

function AppReferrals() {
  return (
    <AppWindow
      place={{ kind: 'page', nav: 'AI traffic' }}
      title="AI traffic"
      tabs={['Referrals', 'Crawlers', 'Pages']}
    >
      <Stats
        items={[
          ['Sessions', '1,846'],
          ['Share of sessions', '3.0%'],
          ['Key events', '65'],
        ]}
      />
      <Panel title="Sessions from AI assistants" meta="8 weeks">
        <div className="cl-artapp-chart">
          <div className="cl-art-cols">
            {WEEKLY_REFERRALS.map((sessions, index) => (
              <span
                key={sessions}
                data-strong={index === WEEKLY_REFERRALS.length - 1 || undefined}
                style={{ '--art-height': `${(sessions / PEAK_REFERRALS) * 100}%` }}
              />
            ))}
          </div>
        </div>
        {ASSISTANTS.map(([engine, sessions]) => (
          <Line
            key={engine}
            lead={<EngineMark engine={engine} />}
            label={ENGINE_SHORT[engine]}
            value={count(sessions)}
          />
        ))}
      </Panel>
    </AppWindow>
  );
}

function AppCommerce() {
  return (
    <AppWindow place={{ kind: 'page', nav: 'Shopping' }} title="Shopping" action="Launch run">
      <Stats
        items={[
          ['Share of shelf', OWN_SHARE_OF_SHELF],
          ['Answers', '48'],
          ['Best position', '#1'],
        ]}
      />
      <Panel title="Recommended products" meta="48 answers">
        {SHELF.map((entry) => (
          <Line
            key={entry.product}
            lead={<Dot tone={entry.own ? 'accent' : 'ink'} />}
            label={entry.product}
            value={`#${entry.best}`}
          >
            <span className="cl-art-muted">{`${entry.answers} of 48`}</span>
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

function AppSiteHealth() {
  return (
    <AppWindow
      place={{ kind: 'page', nav: 'Site health' }}
      title="Site health"
      action="Run new crawl"
      tabs={['Overview', 'Pages', 'AEO readiness']}
    >
      <Stats
        items={[
          ['Health score', '82'],
          ['Pages', '214'],
          ['Failed checks', String(FAILED_CHECKS.length)],
        ]}
      />
      <Panel title="Failed checks" meta="Pages">
        {FAILED_CHECKS.map((row) => (
          <Line
            key={row.check}
            lead={<Dot tone={row.severity === 'High' ? 'accent' : 'soft'} />}
            label={row.check}
            value={row.pages}
          />
        ))}
      </Panel>
    </AppWindow>
  );
}

const KEYWORD_ACTION = 'New analysis';

function AppDemand() {
  return (
    <AppWindow
      place={{ kind: 'page', nav: 'Keyword research' }}
      title="Keyword research"
      action={KEYWORD_ACTION}
      tabs={['Demand', 'Keywords', 'Backlinks']}
    >
      <Stats
        items={[
          ['Signals', '18'],
          ['Emerging', '4'],
          ['Striking distance', '6'],
        ]}
      />
      <Panel title="Search signals" meta="Last 28 days">
        {DEMAND_SIGNALS.map((row) => (
          <Line key={row.query} label={row.query} value={row.figure}>
            <Tag tone={row.signal === 'Emerging' ? 'accent' : 'plain'}>{row.signal}</Tag>
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

function AppKeywords() {
  return (
    <AppWindow
      place={{ kind: 'page', nav: 'Keyword research' }}
      title="Keyword research"
      action={KEYWORD_ACTION}
      tabs={['Keywords', 'Demand', 'Backlinks']}
    >
      <Stats
        items={[
          ['Keywords', '1,284'],
          ['Top 3', '96'],
          ['Top 10', '312'],
        ]}
      />
      <Panel title="Ranked keywords" meta="google.com, United States">
        {KEYWORDS.slice(0, 7).map((row) => (
          <Line key={row.keyword} label={row.keyword} value={`#${row.position}`}>
            <span className="cl-art-muted">{count(row.volume)}</span>
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

function AppContent() {
  return (
    <AppWindow place={{ kind: 'page', nav: 'Actions' }} title="Actions">
      <Stats
        items={[
          ['Open', '7'],
          ['High priority', '2'],
          ['Content gaps', String(CONTENT_WORK.length)],
        ]}
      />
      <Panel title="Content gaps" meta="Prompts">
        {CONTENT_WORK.map((row) => (
          <Line
            key={row.page}
            label={row.planned ? row.page : row.page.replace('acme.com', '')}
            value={row.prompts}
          >
            <Tag tone={row.planned ? 'accent' : 'plain'}>
              {row.planned ? 'New page' : 'Improve'}
            </Tag>
          </Line>
        ))}
      </Panel>
    </AppWindow>
  );
}

function AppAgent() {
  return (
    <AppWindow place={{ kind: 'agent', chat: 'Why did we drop on Gemini?' }} title="Agent">
      <Placed kind="bubble">Why did we drop on Gemini this week?</Placed>
      <div className="cl-artapp-panel cl-artapp-reply">
        <p className="cl-art-text">
          Gemini named you in <strong>36 of 120 answers</strong>, down from 43. robots.txt blocks
          Google-Extended on /docs/.
        </p>
        <div className="cl-art-row">
          <Tag tone="accent">Action added</Tag>
          <span className="cl-art-label">Let Gemini read /docs/ again</span>
        </div>
      </div>
      <Panel title="Gemini" meta="8 weeks">
        <div className="cl-artapp-chart">
          <Trend values={[43, 44, 42, 43, 41, 40, 38, 36]} fill />
        </div>
      </Panel>
    </AppWindow>
  );
}

function AppMcp() {
  return (
    <AppWindow place={{ kind: 'agent', chat: 'Which sources cite Northwind?' }} title="MCP server">
      <Stats
        items={[
          ['Clients', '4'],
          ['Calls today', '128'],
          ['Access', 'Read only'],
        ]}
      />
      <Panel title="Tool calls" meta="Today">
        {MCP_CALLS.map((call) => (
          <Line
            key={call.tool}
            lead={<Check aria-hidden className="cl-art-icon" />}
            label={call.tool}
            mono
            value={call.time}
          />
        ))}
      </Panel>
    </AppWindow>
  );
}

const APP_PAGES = new Map<string, ComponentType>([
  ['/platform/ai-visibility', AppVisibility],
  ['/platform/cited-sources', AppSources],
  ['/platform/ai-referral-analytics', AppReferrals],
  ['/platform/product-visibility', AppCommerce],
  ['/platform/site-health', AppSiteHealth],
  ['/platform/search-demand', AppDemand],
  ['/platform/keyword-research', AppKeywords],
  ['/platform/content-optimization', AppContent],
  ['/platform/agents', AppAgent],
  ['/platform/mcp', AppMcp],
]);

export function appPage(href: string): ComponentType | undefined {
  return APP_PAGES.get(href);
}
