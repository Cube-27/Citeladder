import type { ArticleArt } from '@/lib/marketing-content/article-art';

import { Bot, Star, Store } from './drawing-parts';
import { Crawlers } from './drawings-flows';

type ArtOf<Kind extends ArticleArt['kind']> = Readonly<{
  art: Extract<ArticleArt, { kind: Kind }>;
}>;

export function RobotsDrawing({ art }: ArtOf<'robots'>) {
  return (
    <>
      <Crawlers />
      <text x="176" y="64">
        {art.blocked}
      </text>
      <text x="250" y="140">
        {art.token}
      </text>
    </>
  );
}

const RING = { x: 232, y: 86, r: 46 };

export function BlockedDrawing({ art }: ArtOf<'blocked'>) {
  const angle = art.share * 2 * Math.PI;
  const endX = RING.x + RING.r * Math.sin(angle);
  const endY = RING.y - RING.r * Math.cos(angle);
  return (
    <>
      <Bot x={90} y={86} />
      <text x="90" y="140">
        {art.token}
      </text>
      <path data-tone="faint" d="M134 86H178" />
      <circle data-tone="faint" cx={RING.x} cy={RING.y} r={RING.r} />
      <path
        data-tone="accent"
        d={`M${RING.x} ${RING.y - RING.r}A${RING.r} ${RING.r} 0 ${art.share > 0.5 ? 1 : 0} 1 ${endX} ${endY}`}
      />
      <circle data-tone="dot" cx={endX} cy={endY} r="3.5" />
      <text x={RING.x} y={RING.y + 5}>
        {art.blocked}
      </text>
    </>
  );
}

const QUESTION_ROWS = [40, 90, 140];

export function QuestionsDrawing({ art }: ArtOf<'questions'>) {
  return (
    <>
      <Store x={22} y={46} />
      <text x="56" y="130">
        {art.brand}
      </text>
      {art.items.slice(0, QUESTION_ROWS.length).map((item, index) => {
        const y = QUESTION_ROWS[index] ?? 0;
        return (
          <g key={item}>
            <path data-tone="faint" d={`M90 78C130 78 130 ${y} 168 ${y}`} />
            <rect
              data-tone={index === 0 ? 'wash' : undefined}
              x="168"
              y={y - 13}
              width="130"
              height="26"
              rx="13"
            />
            <circle cx="183" cy={y - 1} r="4" />
            <path d={`M186 ${y + 2}l3 3M198 ${y}H${204 + Math.min(item.length, 80)}`} />
          </g>
        );
      })}
      <circle data-tone="dot" cx="90" cy="78" r="3.5" />
    </>
  );
}

const BAR = { x: 128, width: 130, step: 38 };

export function RankingDrawing({ art }: ArtOf<'ranking'>) {
  return (
    <>
      {art.rows.map((row, index) => {
        const y = 20 + BAR.step * index;
        const width = BAR.width * row.share;
        return (
          <g key={row.label}>
            <text data-anchor="end" x={BAR.x - 10} y={y + 17}>
              {row.label}
            </text>
            <rect
              data-tone={index === 0 ? 'wash' : undefined}
              x={BAR.x}
              y={y}
              width={width}
              height="24"
              rx="4"
            />
            <text data-anchor="start" x={BAR.x + width + 8} y={y + 17}>
              {row.value}
            </text>
          </g>
        );
      })}
    </>
  );
}

export function AnswerDrawing({ art }: ArtOf<'answer'>) {
  return (
    <>
      <rect x="50" y="20" width="220" height="140" rx="8" />
      {art.chips.map((chip, index) => {
        const y = 32 + 42 * index;
        return (
          <g key={chip}>
            <rect
              data-tone={index === 0 ? 'wash' : undefined}
              x="62"
              y={y}
              width="196"
              height="32"
              rx="5"
            />
            {index === 0 ? <Star x={80} y={y + 16} /> : <circle cx="80" cy={y + 16} r="6" />}
            <text data-anchor="start" x="96" y={y + 21}>
              {chip}
            </text>
          </g>
        );
      })}
    </>
  );
}
