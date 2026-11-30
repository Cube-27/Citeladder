import { EngineMark } from '@/components/ui/engine-mark';
import { Eye, Link2 } from '@/lib/icons';

import {
  ANSWER_SOURCES,
  BRANDS,
  ENGINE_NAMES,
  PAGE_RETRIEVALS,
  PROMPTS,
  THEMES,
  TREND,
} from '../screens/demo-data';

import { Art, Card, Dot, Glass, Item, Meter, Pill, Tag, Trend } from './art-parts';

const rivalTone = (index: number) => (index === 0 ? 'ink' : 'soft');

export function ArtTrend() {
  return (
    <Art>
      <Card at={{ top: 8, bottom: 8, left: 5, width: 60 }}>
        <span className="cl-art-caption">Visibility over time</span>
        <div className="cl-art-row">
          <span className="cl-art-stat">38.3%</span>
          <Tag>+4.1 pp</Tag>
        </div>
        <Trend values={TREND.acme} others={[TREND.northwind, TREND.lumen]} fill />
      </Card>
      <Glass at={{ top: 28, right: 4, width: 40 }} title="Brands" meta="8 weeks">
        {BRANDS.slice(0, 3).map((brand, index) => (
          <Item
            key={brand.name}
            lead={<Dot tone={brand.own ? 'accent' : rivalTone(index)} />}
            label={brand.name}
            value={`${brand.visibility.toFixed(1)}%`}
          />
        ))}
      </Glass>
    </Art>
  );
}

const LISTED_PROMPTS = [0, 2, 5].flatMap((index) => PROMPTS[index] ?? []);

export function ArtPrompts() {
  return (
    <Art>
      <Glass at={{ top: 8, right: 5, left: 5 }} title="Prompts" meta="120 tracked">
        {LISTED_PROMPTS.map((row) => (
          <Item key={row.prompt} label={row.prompt} value={`${row.visibility}%`}>
            <span className="cl-art-marks">
              {row.engines.map((engine) => (
                <EngineMark key={engine} engine={engine} />
              ))}
            </span>
          </Item>
        ))}
      </Glass>
      <Pill ring at={{ right: 8, bottom: 9 }}>
        <Eye aria-hidden />
        412 answers this week
      </Pill>
    </Art>
  );
}

export function ArtAnswer() {
  return (
    <Art>
      <Card at={{ top: 8, left: 5, width: 68 }}>
        <div className="cl-art-row">
          <EngineMark engine="chatgpt" />
          <span className="cl-art-caption">Best product analytics for startups</span>
        </div>
        <p className="cl-art-text">
          <strong>Acme Analytics</strong> is the easiest place to start, with a free tier and
          session replay in one plan. <Tag>1 acme.com</Tag>
        </p>
        <p className="cl-art-text">
          <strong>Northwind</strong> suits teams that already run a data warehouse.{' '}
          <Tag>4 northwind.io</Tag>
        </p>
      </Card>
      <Pill ring at={{ top: 5, right: 4 }}>
        Named 1st of 3
      </Pill>
      <Glass at={{ right: 4, bottom: 7, width: 42 }} title="Sources" meta="4 cited">
        {ANSWER_SOURCES.slice(0, 2).map((source) => (
          <Item
            key={source.domain}
            lead={<span className="cl-art-num">{source.index}</span>}
            label={source.domain}
          >
            {source.own && <Tag tone="accent">You</Tag>}
          </Item>
        ))}
      </Glass>
    </Art>
  );
}

const TOP_RETRIEVALS = Math.max(1, ...PAGE_RETRIEVALS.map((row) => row.retrievals));

export function ArtCitedUrl() {
  return (
    <Art>
      <Pill ring at={{ top: 8, left: 8, width: 62 }}>
        <Link2 aria-hidden />
        acme.com/pricing
        <span className="cl-art-muted">74 citations</span>
      </Pill>
      <Glass
        at={{ top: 27, right: 5, left: 14 }}
        title="Retrieved and cited"
        meta="This week"
        labelCol={6.6}
      >
        {PAGE_RETRIEVALS.map((row) => (
          <Item
            key={row.engine}
            lead={<EngineMark engine={row.engine} />}
            label={row.engine === 'google' ? 'AI Overviews' : ENGINE_NAMES[row.engine]}
            value={`${row.citations} cited`}
          >
            <Meter share={row.retrievals / TOP_RETRIEVALS} />
          </Item>
        ))}
      </Glass>
    </Art>
  );
}

export function ArtPerception() {
  return (
    <Art>
      <Glass at={{ top: 8, right: 4, width: 64 }} title="Themes" meta="412 answers" labelCol={10.4}>
        {THEMES.slice(0, 4).map((row) => (
          <Item key={row.theme} label={row.theme} value={<Tag>{row.tone}</Tag>}>
            <Meter share={row.positive / (row.positive + row.negative)} />
          </Item>
        ))}
      </Glass>
      <Card at={{ bottom: 9, left: 5, width: 27 }}>
        <span className="cl-art-caption">Net sentiment</span>
        <span className="cl-art-stat">+46</span>
        <Tag>Positive</Tag>
      </Card>
    </Art>
  );
}
