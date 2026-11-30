import { EngineMark } from '@/components/ui/engine-mark';
import { articleArtAlt, type ArticleArt, type ArtNode } from '@/lib/marketing-content/article-art';

import { Art, Card, Dot, Glass, Item, Meter, Pill, Tag, sharePercent } from './art-parts';

import './article-art.css';

type ArtOf<Kind extends ArticleArt['kind']> = Extract<ArticleArt, { kind: Kind }>;

function RobotsArt({ art }: Readonly<{ art: ArtOf<'robots'> }>) {
  return (
    <>
      <Glass title="robots.txt" meta={art.operator}>
        <Item mono label={`User-agent: ${art.token}`} />
        <Item mono label="Disallow: /" />
      </Glass>
      <Card>
        <span className="cl-art-caption">Top sites blocking it</span>
        <span className="cl-art-stat">{art.blocked}</span>
      </Card>
    </>
  );
}

function BlockedArt({ art }: Readonly<{ art: ArtOf<'blocked'> }>) {
  return (
    <Card>
      <div className="cl-art-row" data-spread>
        <span className="cl-art-label" data-mono>
          {art.token}
        </span>
        <Tag>{art.purpose}</Tag>
      </div>
      <span className="cl-art-caption">Top sites blocking it</span>
      <div className="cl-art-row">
        <span className="cl-art-stat">{art.blocked}</span>
        <Meter share={art.share} />
      </div>
      <span className="cl-art-muted">{art.operator}</span>
    </Card>
  );
}

function ListArt({ art }: Readonly<{ art: ArtOf<'list'> }>) {
  return (
    <Card>
      <div className="cl-art-row" data-spread>
        <span className="cl-art-title">{art.title}</span>
        <span className="cl-art-muted">{art.meta}</span>
      </div>
      {art.items.map((item) => (
        <div key={item} className="cl-art-row">
          <Dot tone="accent" />
          <span className="cl-art-label">{item}</span>
        </div>
      ))}
    </Card>
  );
}

function StepsArt({ art }: Readonly<{ art: ArtOf<'steps'> }>) {
  return (
    <Glass title={art.title}>
      {art.steps.map((step, index) => (
        <Item key={step} lead={<span className="cl-art-num">{index + 1}</span>} label={step} />
      ))}
    </Glass>
  );
}

function RankingArt({ art }: Readonly<{ art: ArtOf<'ranking'> }>) {
  return (
    <Glass title={art.title} meta={art.meta} labelCol={8.5}>
      {art.rows.map((row) => (
        <Item key={row.label} label={row.label} value={row.value}>
          <Meter share={row.share} />
        </Item>
      ))}
    </Glass>
  );
}

function BarsArt({ art }: Readonly<{ art: ArtOf<'bars'> }>) {
  return (
    <Card>
      <div className="cl-art-row" data-spread>
        <span className="cl-art-title">{art.title}</span>
        <span className="cl-art-muted">{art.meta}</span>
      </div>
      <div className="cl-aart-bars">
        {art.bars.map((bar) => (
          <div key={bar.label} className="cl-aart-bar">
            <span className="cl-art-value">{bar.value}</span>
            <span className="cl-aart-bar-track">
              <span style={{ '--art-height': sharePercent(bar.share) }} />
            </span>
            <span className="cl-art-muted">{bar.label}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function RingArt({ art }: Readonly<{ art: ArtOf<'ring'> }>) {
  return (
    <>
      <Card>
        <div className="cl-art-row">
          <span className="cl-aart-ring" style={{ '--art-width': sharePercent(art.share) }} />
          <div className="cl-aart-stack">
            <span className="cl-art-caption">{art.caption}</span>
            <span className="cl-art-stat">{art.stat}</span>
          </div>
        </div>
      </Card>
      <Pill ring>{art.note}</Pill>
    </>
  );
}

function TreeChip({ node }: Readonly<{ node: ArtNode }>) {
  return (
    <span className="cl-aart-chip">
      {node.engine && <EngineMark engine={node.engine} />}
      {node.label}
    </span>
  );
}

function TreeArt({ art }: Readonly<{ art: ArtOf<'tree'> }>) {
  return (
    <div className="cl-aart-tree">
      <TreeChip node={art.root} />
      {art.rows.map((row) => (
        <div key={row.map((node) => node.label).join()} className="cl-aart-branch">
          {row.map((node) => (
            <TreeChip key={node.label} node={node} />
          ))}
        </div>
      ))}
    </div>
  );
}

function QuestionsArt({ art }: Readonly<{ art: ArtOf<'questions'> }>) {
  return (
    <Card>
      <div className="cl-art-row">
        <span className="cl-art-title">Buyer questions</span>
        <span className="cl-art-muted">{art.brand}</span>
      </div>
      {art.items.map((item) => (
        <div key={item} className="cl-art-row">
          <Dot tone="accent" />
          <span className="cl-art-label">{item}</span>
        </div>
      ))}
    </Card>
  );
}

function StatArt({ art }: Readonly<{ art: ArtOf<'stat'> }>) {
  return (
    <>
      <Card>
        <span className="cl-art-caption">{art.caption}</span>
        <span className="cl-art-stat">{art.stat}</span>
      </Card>
      <Pill ring>{art.note}</Pill>
    </>
  );
}

function VersusArt({ art }: Readonly<{ art: ArtOf<'versus'> }>) {
  return (
    <>
      {[art.left, art.right].map((column) => (
        <Glass key={column.title} title={column.title}>
          {column.items.map((item) => (
            <Item key={item} label={item} />
          ))}
        </Glass>
      ))}
    </>
  );
}

function AnswerArt({ art }: Readonly<{ art: ArtOf<'answer'> }>) {
  return (
    <Card>
      <div className="cl-art-row">
        <EngineMark engine={art.engine} />
        <span className="cl-art-text">
          <strong>{art.question}</strong>
        </span>
      </div>
      <div className="cl-art-row">
        {art.chips.map((chip) => (
          <Tag key={chip}>{chip}</Tag>
        ))}
      </div>
    </Card>
  );
}

function ArtBody({ art }: Readonly<{ art: ArticleArt }>) {
  switch (art.kind) {
    case 'robots':
      return <RobotsArt art={art} />;
    case 'blocked':
      return <BlockedArt art={art} />;
    case 'list':
      return <ListArt art={art} />;
    case 'steps':
      return <StepsArt art={art} />;
    case 'ranking':
      return <RankingArt art={art} />;
    case 'bars':
      return <BarsArt art={art} />;
    case 'stat':
      return <StatArt art={art} />;
    case 'ring':
      return <RingArt art={art} />;
    case 'tree':
      return <TreeArt art={art} />;
    case 'questions':
      return <QuestionsArt art={art} />;
    case 'versus':
      return <VersusArt art={art} />;
    case 'answer':
      return <AnswerArt art={art} />;
    default: {
      const unknown: never = art;
      return unknown;
    }
  }
}

const FADE_ROWS = 4;

function fade(art: ArticleArt): 'bottom' | 'right' | undefined {
  switch (art.kind) {
    case 'questions':
      return 'right';
    case 'steps':
      return art.steps.length >= FADE_ROWS ? 'bottom' : undefined;
    case 'list':
      return art.items.length >= FADE_ROWS ? 'bottom' : undefined;
    case 'ranking':
      return art.rows.length >= FADE_ROWS ? 'bottom' : undefined;
    case 'robots':
    case 'blocked':
    case 'bars':
    case 'stat':
    case 'ring':
    case 'tree':
    case 'versus':
    case 'answer':
      return undefined;
    default: {
      const unknown: never = art;
      return unknown;
    }
  }
}

export function ArticleArtView({ art }: Readonly<{ art: ArticleArt }>) {
  return (
    <figure
      className="cl-aart"
      data-kind={art.kind}
      data-fade={fade(art)}
      aria-label={articleArtAlt(art)}
    >
      <div inert>
        <Art>
          <ArtBody art={art} />
        </Art>
      </div>
    </figure>
  );
}
