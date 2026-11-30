import { articleArtAlt, type ArticleArt } from '@/lib/marketing-content/article-art';

import { ArticleDrawing } from './article-drawing';
import {
  AnswerDrawing,
  BlockedDrawing,
  QuestionsDrawing,
  RankingDrawing,
  RobotsDrawing,
} from './drawings-derived';

import './article-art.css';

function ArtBody({ art }: Readonly<{ art: ArticleArt }>) {
  switch (art.kind) {
    case 'drawing':
      return <ArticleDrawing subject={art.subject} />;
    case 'robots':
      return <RobotsDrawing art={art} />;
    case 'blocked':
      return <BlockedDrawing art={art} />;
    case 'ranking':
      return <RankingDrawing art={art} />;
    case 'questions':
      return <QuestionsDrawing art={art} />;
    case 'answer':
      return <AnswerDrawing art={art} />;
    default: {
      const unknown: never = art;
      return unknown;
    }
  }
}

export function ArticleArtView({ art }: Readonly<{ art: ArticleArt }>) {
  return (
    <figure className="cl-aart" aria-label={articleArtAlt(art)}>
      <svg className="cl-adraw" viewBox="0 0 320 180" aria-hidden focusable="false">
        <ArtBody art={art} />
      </svg>
    </figure>
  );
}
