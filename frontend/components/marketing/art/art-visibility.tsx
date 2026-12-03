import { EngineMark, type EngineKey } from '@/components/ui/engine-mark';
import { ShoppingBag, TrendingUp } from '@/lib/icons';

import {
  ANSWER_SOURCES,
  CITED_DOMAINS,
  ENGINE_NAMES,
  ENGINE_ROWS,
  OWN_SHARE_OF_SHELF,
  SHELF,
  TREND,
  WEEKLY_REFERRALS,
} from '../screens/demo-data';

import { Art, Card, Glass, Item, Meter, Pill, Tag, Trend, count } from './art-parts';

export const ENGINE_SHORT: Readonly<Record<EngineKey, string>> = {
  ...ENGINE_NAMES,
  google: 'AI Overviews',
};

export function ArtVisibility() {
  return (
    <Art>
      <Glass at={{ top: 8, right: 5, width: 59 }} title="By engine" meta="This week" labelCol={6.6}>
        {ENGINE_ROWS.map((row) => (
          <Item
            key={row.engine}
            lead={<EngineMark engine={row.engine} />}
            label={ENGINE_SHORT[row.engine]}
            value={`${row.visibility.toFixed(1)}%`}
          >
            <Meter share={row.visibility / 100} />
          </Item>
        ))}
      </Glass>
      <Card at={{ top: 20, left: 5, width: 28 }}>
        <span className="cl-art-caption">Visibility</span>
        <span className="cl-art-stat">38.3%</span>
        <Trend values={TREND.acme} />
      </Card>
      <Pill ring at={{ bottom: 9, left: 9 }}>
        <TrendingUp aria-hidden />
        +4.1 pp
      </Pill>
    </Art>
  );
}

const CITATIONS = CITED_DOMAINS.reduce((total, domain) => total + domain.value, 0);
const CITED_SOURCE = ANSWER_SOURCES[0];

export function ArtSources() {
  return (
    <Art>
      <Glass
        at={{ top: 7, left: 5, width: 58 }}
        title="Cited domains"
        meta={`${count(CITATIONS)} citations`}
      >
        {CITED_DOMAINS.slice(0, 4).map((domain, index) => (
          <Item
            key={domain.label}
            lead={<span className="cl-art-num">{index + 1}</span>}
            label={domain.label}
            value={domain.value}
          >
            {domain.own && <Tag tone="accent">You</Tag>}
          </Item>
        ))}
      </Glass>
      <Card at={{ bottom: 7, right: 4, width: 50 }}>
        <div className="cl-art-row">
          <EngineMark engine="chatgpt" />
          <span className="cl-art-caption">ChatGPT answer</span>
        </div>
        <p className="cl-art-text">
          <strong>Acme Analytics</strong> is the easiest place to start.{' '}
          {CITED_SOURCE && <Tag>{`${CITED_SOURCE.index} ${CITED_SOURCE.domain}`}</Tag>}
        </p>
      </Card>
    </Art>
  );
}

const PEAK_REFERRALS = Math.max(1, ...WEEKLY_REFERRALS);

export function ArtReferrals() {
  return (
    <Art>
      <Card at={{ top: 8, bottom: 8, left: 5, width: 54 }}>
        <span className="cl-art-caption">Sessions from AI assistants</span>
        <div className="cl-art-row">
          <span className="cl-art-stat">1,846</span>
          <Tag>+41%</Tag>
        </div>
        <div className="cl-art-cols">
          {WEEKLY_REFERRALS.map((sessions, index) => (
            <span
              key={sessions}
              data-strong={index === WEEKLY_REFERRALS.length - 1 || undefined}
              style={{ '--art-height': `${(sessions / PEAK_REFERRALS) * 100}%` }}
            />
          ))}
        </div>
      </Card>
      <Glass at={{ top: 30, right: 4, width: 41 }} title="Last 28 days">
        <Item label="Share of sessions" value="3.0%" />
        <Item label="Key events" value="65" />
      </Glass>
    </Art>
  );
}

export function ArtCommerce() {
  return (
    <Art>
      <Glass
        at={{ top: 8, right: 5, left: 5 }}
        title="Recommended products"
        meta="48 answers"
        flow="row"
      >
        {SHELF.slice(0, 3).map((entry) => (
          <div key={entry.product} className="cl-art-product" data-own={entry.own || undefined}>
            <span className="cl-art-swatch" />
            <span className="cl-art-label">{entry.product}</span>
            <span className="cl-art-muted">{entry.domain}</span>
            <div className="cl-art-row">
              <span className="cl-art-label">{`${entry.answers} of 48`}</span>
              <Tag tone={entry.own ? 'accent' : 'plain'}>{`#${entry.best}`}</Tag>
            </div>
          </div>
        ))}
      </Glass>
      <Pill ring at={{ bottom: 7, left: 50 }} centre="x">
        <ShoppingBag aria-hidden />
        Share of shelf {OWN_SHARE_OF_SHELF}
      </Pill>
    </Art>
  );
}
