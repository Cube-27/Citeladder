import { EngineMark } from '@/components/ui/engine-mark';
import { Sparkles } from '@/lib/icons';

import { ACTIONS, BOTS, INTEGRATIONS } from '../screens/demo-data';

import { Art, Card, Dot, Glass, Item, Tag } from './art-parts';

const LISTED_BOTS = BOTS.filter((row) =>
  ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Google-Extended'].includes(row.bot),
);

export function ArtCrawlers() {
  return (
    <Art>
      <Glass at={{ top: 8, left: 5, width: 68 }} title="AI crawlers" meta="acme.com/robots.txt">
        {LISTED_BOTS.map((row) => (
          <Item
            key={row.bot}
            label={row.bot}
            mono
            value={
              <Tag tone={row.policy === 'Restricted' ? 'accent' : 'plain'}>
                {row.policy === 'Restricted' ? 'Restricted' : 'Allowed'}
              </Tag>
            }
          >
            <span className="cl-art-muted">{row.operator}</span>
          </Item>
        ))}
      </Glass>
      <Card at={{ right: 4, bottom: 9, width: 26 }}>
        <span className="cl-art-caption">Restricted</span>
        <span className="cl-art-stat">2 of 8</span>
      </Card>
    </Art>
  );
}

export function ArtIntegrations() {
  return (
    <Art>
      <Glass at={{ top: 8, right: 5, width: 70 }} title="Data sources" meta="Read only">
        {INTEGRATIONS.map((row) => (
          <Item
            key={row.name}
            lead={row.google ? <EngineMark engine="google" /> : <Dot tone="ink" />}
            label={row.name}
            value={<Tag>{row.connected ? 'Connected' : 'Optional'}</Tag>}
          />
        ))}
      </Glass>
      <Card at={{ bottom: 9, left: 5, width: 26 }}>
        <span className="cl-art-caption">Connected</span>
        <span className="cl-art-stat">3</span>
      </Card>
    </Art>
  );
}

const LEAD_ACTION = ACTIONS[0];

export function ArtActions() {
  return (
    <Art>
      <Glass at={{ top: 8, right: 5, left: 5 }} title="Actions" meta="21 actions">
        {ACTIONS.slice(0, 3).map((row) => (
          <Item key={row.target} label={row.target} value={row.status}>
            <Tag tone={row.priority === 'High' ? 'accent' : 'plain'}>{row.priority}</Tag>
          </Item>
        ))}
      </Glass>
      <Card at={{ bottom: 7, left: 8, width: 46 }}>
        <span className="cl-art-caption">{LEAD_ACTION?.target}</span>
        <span className="cl-art-label">{LEAD_ACTION?.approach}</span>
      </Card>
    </Art>
  );
}

const OUTLINE = [
  'What session replay costs on each plan',
  'The Startup plan beside Northwind and Lumen',
  'Recordings per month and retention',
];

export function ArtBrief() {
  return (
    <Art>
      <Card at={{ top: 8, left: 5, width: 72 }}>
        <div className="cl-art-row" data-spread>
          <span className="cl-art-row">
            <Sparkles aria-hidden className="cl-art-icon" />
            <span className="cl-art-caption">Content brief</span>
          </span>
          <Tag>Draft</Tag>
        </div>
        <span className="cl-art-title">Session replay pricing page</span>
        {OUTLINE.map((line, index) => (
          <div key={line} className="cl-art-row">
            <span className="cl-art-num">{index + 1}</span>
            <span className="cl-art-text">{line}</span>
          </div>
        ))}
      </Card>
      <Glass at={{ right: 4, bottom: 7, width: 40 }} title="Sources">
        <Item label="northwind.io" value="/pricing" />
        <Item label="g2.com" value="/compare" />
      </Glass>
    </Art>
  );
}
