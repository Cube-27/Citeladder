import { Check } from '@/lib/icons';

import { Art, Card, Pill, Placed, Tag } from './art-parts';

export function ArtSlackApproval() {
  return (
    <Art>
      <Placed kind="bubble" at={{ top: 8, right: 5 }}>
        Post this week’s AI visibility summary to #marketing
      </Placed>
      <Card at={{ top: 30, left: 5, width: 78 }}>
        <div className="cl-art-row">
          <img src="/brand/integrations/slack.svg" alt="" width={16} height={16} />
          <span className="cl-art-caption">Slack: send a message to #marketing</span>
        </div>
        <p className="cl-art-text">
          Mentioned in <strong>41 of 120 answers</strong> this week, up from 36. ChatGPT now cites
          acme.com/pricing.
        </p>
        <div className="cl-art-row">
          <Tag tone="accent">Waiting for your approval</Tag>
        </div>
      </Card>
      <Pill ring at={{ right: 8, bottom: 8 }}>
        <Check aria-hidden />
        Approve
      </Pill>
    </Art>
  );
}
