import { Search, Sparkles } from '@/lib/icons';

import { CONTENT_WORK, DEMAND_SIGNALS, FAILED_CHECKS, KEYWORDS } from '../screens/demo-data';

import { Art, Card, Dot, Glass, Item, Pill, Tag, Trend, count } from './art-parts';

export function ArtSiteHealth() {
  return (
    <Art>
      <Card at={{ top: 12, left: 4, width: 25 }} align="center">
        <svg aria-hidden focusable="false" viewBox="0 0 100 100" className="cl-art-gauge">
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            strokeWidth="11"
            className="cl-art-stroke-wash"
          />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray="206 252"
            transform="rotate(-90 50 50)"
            className="cl-art-stroke"
          />
          <text
            x="50"
            y="59"
            textAnchor="middle"
            fontSize="27"
            fontWeight="500"
            className="cl-art-fill-ink"
          >
            82
          </text>
        </svg>
        <span className="cl-art-caption">Health score</span>
      </Card>
      <Glass
        at={{ top: 22, right: 3, width: 66 }}
        title="Failed checks"
        meta={`${FAILED_CHECKS.length} open`}
      >
        {FAILED_CHECKS.slice(0, 4).map((row) => (
          <Item
            key={row.check}
            lead={<Dot tone={row.severity === 'High' ? 'accent' : 'soft'} />}
            label={row.check}
            value={`${row.pages} pages`}
          />
        ))}
      </Glass>
    </Art>
  );
}

const EMERGING = DEMAND_SIGNALS.find((row) => row.signal === 'Emerging');
const EMERGING_TREND = [18, 24, 20, 42, 50, 72];

export function ArtDemand() {
  return (
    <Art>
      <Card at={{ top: 7, left: 5, width: 56 }}>
        <div className="cl-art-row" data-spread>
          <span className="cl-art-caption">{EMERGING?.query}</span>
          <Tag tone="accent">{EMERGING?.signal}</Tag>
        </div>
        <span className="cl-art-stat">{EMERGING?.figure}</span>
        <Trend values={EMERGING_TREND} />
      </Card>
      <Glass at={{ bottom: 6, right: 4, width: 86 }} title="Search signals" meta="18 signals">
        {DEMAND_SIGNALS.slice(0, 2).map((row) => (
          <Item key={row.query} label={row.query} value={row.figure}>
            <Tag>{row.signal}</Tag>
          </Item>
        ))}
      </Glass>
    </Art>
  );
}

export function ArtKeywords() {
  return (
    <Art>
      <Pill ring at={{ top: 8, left: 8, width: 62 }}>
        <Search aria-hidden />
        acme.com
        <span className="cl-art-muted">google.com, United States</span>
      </Pill>
      <Glass at={{ top: 27, right: 5, left: 14 }} title="Ranked keywords" meta="1,284 keywords">
        {KEYWORDS.slice(1, 5).map((row) => (
          <Item key={row.keyword} label={row.keyword} value={`#${row.position}`}>
            <span className="cl-art-muted">{`${count(row.volume)} searches`}</span>
          </Item>
        ))}
      </Glass>
    </Art>
  );
}

const LEAD_WORK = CONTENT_WORK[0];

export function ArtContent() {
  return (
    <Art>
      <Glass
        at={{ top: 8, right: 5, left: 5 }}
        title="Content gaps"
        meta={`${CONTENT_WORK.length} open`}
      >
        {CONTENT_WORK.slice(0, 3).map((row) => (
          <Item
            key={row.page}
            label={row.planned ? row.page : row.page.replace('acme.com', '')}
            value={`${row.prompts} prompts`}
          >
            <Tag tone={row.planned ? 'accent' : 'plain'}>
              {row.planned ? 'New page' : 'Improve'}
            </Tag>
          </Item>
        ))}
      </Glass>
      <Card at={{ bottom: 7, right: 4, width: 50 }}>
        <div className="cl-art-row">
          <Sparkles aria-hidden className="cl-art-icon" />
          <span className="cl-art-caption">Lead angle</span>
        </div>
        <span className="cl-art-label">{LEAD_WORK?.angle}</span>
      </Card>
    </Art>
  );
}
