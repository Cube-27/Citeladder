import { AssistantMessage, ChatAvatar, ChatThread, UserMessage } from '@/components/ui/answer-chat';
import { EngineMark } from '@/components/ui/engine-mark';
import { StatusMark, type PriorityValue } from '@/components/ui/status-mark';
import { Tag } from '@/components/ui/tag';
import { ArrowUp, Check, Plug } from '@/lib/icons';

import { Card } from './card';
import { ACTIONS, KPIS, MCP_CALLS, type Severity } from './demo-data';
import { ScreenCard, ScreenStat } from './screen-parts';
import './screen-app.css';

const FIXES = ACTIONS.filter((action) => action.status === 'Open');
const PRIORITY = { High: 'high', Medium: 'medium', Low: 'low' } as const satisfies Record<
  Severity,
  PriorityValue
>;

export function ScreenAssistant() {
  return (
    <div className="cl-screen cl-screen--assistant">
      <div className="cl-screen-chat">
        <ChatThread label="Conversation">
          <UserMessage avatar={<ChatAvatar tone="you">AK</ChatAvatar>}>
            Prepare this week&rsquo;s AI visibility brief for Acme Analytics, with a fix list.
          </UserMessage>
          <AssistantMessage
            avatar={
              <ChatAvatar tone="engine">
                <EngineMark engine="claude" />
              </ChatAvatar>
            }
            name="Claude"
          >
            <Card>
              <div className="cl-screen-tools-head">
                <Plug aria-hidden className="cl-screen-tools-icon" />
                <span className="cl-screen-card-title">CiteLadder</span>
                <span className="cl-screen-note">{MCP_CALLS.length} tool calls, read only</span>
              </div>
              <ol className="cl-screen-tools">
                {MCP_CALLS.map((call) => (
                  <li key={call.tool}>
                    <Check aria-hidden className="cl-screen-tools-icon" />
                    <span className="cl-screen-mono">{call.tool}</span>
                    <span className="cl-screen-note">{call.result}</span>
                    <span className="cl-screen-note">{call.time}</span>
                  </li>
                ))}
              </ol>
            </Card>
            <p className="cl-screen-reply">
              Visibility rose 4.1 pp to 38.3%. robots.txt still restricts GPTBot and
              Google-Extended, so the fix list starts there.
            </p>
          </AssistantMessage>
        </ChatThread>
        <div className="cl-screen-composer">
          <span className="cl-screen-note">Reply to Claude</span>
          <Tag>
            <Plug aria-hidden />
            CiteLadder
          </Tag>
          <span className="cl-screen-send">
            <ArrowUp aria-hidden />
          </span>
        </div>
      </div>
      <ScreenCard
        eyebrow="Brief"
        title="Weekly AI visibility brief"
        meta="Acme Analytics, week of 27 Oct – 2 Nov 2026"
      >
        <div className="cl-screen-brief">
          <div className="cl-screen-brief-kpis">
            {KPIS.slice(0, 3).map((kpi) => (
              <ScreenStat
                key={kpi.label}
                label={kpi.label}
                value={kpi.value}
                unit={kpi.unit}
                change={kpi.change}
              />
            ))}
          </div>
          <span className="cl-screen-eyebrow">Fix list</span>
          <ol className="cl-screen-fixes">
            {FIXES.map((fix) => (
              <li key={fix.target}>
                <span className="cl-screen-fix">
                  <span className="cl-screen-mono">{fix.target}</span>
                  <span className="cl-screen-note">{fix.approach}</span>
                </span>
                <StatusMark variant="priority" value={PRIORITY[fix.priority]}>
                  {fix.priority}
                </StatusMark>
              </li>
            ))}
          </ol>
        </div>
      </ScreenCard>
    </div>
  );
}
