import { EngineMark, type EngineKey } from '@/components/ui/engine-mark';
import { Bot, Check, Sparkles } from '@/lib/icons';

import { ACTIONS, MCP_CALLS } from '../screens/demo-data';

import { Art, Card, Dot, Glass, Item, Pill, Placed, Tag } from './art-parts';

export function ArtAgent() {
  return (
    <Art>
      <Placed kind="bubble" at={{ top: 9, right: 5 }}>
        Why did we drop on Gemini this week?
      </Placed>
      <Card at={{ top: 31, left: 5, width: 76 }}>
        <div className="cl-art-row">
          <Bot aria-hidden className="cl-art-icon" />
          <span className="cl-art-caption">Agent</span>
        </div>
        <p className="cl-art-text">
          Gemini named you in <strong>36 of 120 answers</strong>, down from 43. robots.txt blocks
          Google-Extended on /docs/.
        </p>
        <div className="cl-art-row">
          <Tag tone="accent">Action added</Tag>
          <span className="cl-art-label">Let Gemini read /docs/ again</span>
        </div>
      </Card>
      <Pill ring at={{ right: 8, bottom: 8 }}>
        <Sparkles aria-hidden />
        Draft brief
      </Pill>
    </Art>
  );
}

const CLIENTS: readonly Readonly<{ engine: EngineKey; left: number }>[] = [
  { engine: 'claude', left: 20 },
  { engine: 'chatgpt', left: 37 },
  { engine: 'gemini', left: 54 },
  { engine: 'google', left: 71 },
];

export function ArtMcp() {
  return (
    <Art>
      {CLIENTS.map((client) => (
        <Placed key={client.engine} kind="node" at={{ top: 8, left: client.left }}>
          <EngineMark engine={client.engine} />
        </Placed>
      ))}
      {CLIENTS.map((client) => (
        <Placed
          key={client.engine}
          kind="link"
          at={{ top: 22, left: client.left + 4.5, height: 10 }}
        />
      ))}
      <Glass at={{ top: 32, left: 12, width: 76 }} title="CiteLadder MCP" meta="Read only">
        {MCP_CALLS.slice(0, 3).map((call) => (
          <Item
            key={call.tool}
            lead={<Check aria-hidden className="cl-art-icon" />}
            label={call.tool}
            mono
            value={call.time}
          />
        ))}
      </Glass>
    </Art>
  );
}

const FIXES = ACTIONS.filter((action) => action.status === 'Open').slice(0, 2);

export function ArtMcpBrief() {
  return (
    <Art>
      <Placed kind="bubble" at={{ top: 7, right: 5 }}>
        Prepare this week&rsquo;s brief with a fix list
      </Placed>
      <Card at={{ top: 22, left: 5, width: 72 }}>
        <div className="cl-art-row">
          <EngineMark engine="claude" />
          <span className="cl-art-caption">Used CiteLadder, {MCP_CALLS.length} tools</span>
        </div>
        <div className="cl-art-row">
          {MCP_CALLS.slice(0, 2).map((call) => (
            <Tag key={call.tool}>{call.tool}</Tag>
          ))}
        </div>
        <p className="cl-art-text">
          Visibility rose <strong>4.1 pp to 38.3%</strong>. Two fixes come first.
        </p>
      </Card>
      <Glass at={{ right: 4, bottom: 6, width: 52 }} title="Fix list" meta="7 open">
        {FIXES.map((fix) => (
          <Item
            key={fix.target}
            lead={<Dot tone={fix.priority === 'High' ? 'accent' : 'soft'} />}
            label={fix.target}
            value={fix.priority}
          />
        ))}
      </Glass>
    </Art>
  );
}
