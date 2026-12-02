import type { ArticleArt } from '@/lib/marketing-content/article-art';
import { formatSiteDate } from '@/lib/marketing-content/site-date';

import { ArticleArtView } from '../art/article-art';

import './article-cards.css';

type ArticleCategory = Readonly<{ id: string; label: string }>;

export type ArticleCardData = Readonly<{
  href: string;
  title: string;
  excerpt: string;
  category: ArticleCategory;
  date?: string;
  author?: Readonly<{ name: string; role?: string }>;
  art: ArticleArt;
  note?: string;
}>;

function initialsOf(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => word?.charAt(0) ?? '')
    .join('')
    .toUpperCase();
}

function ArticleCard({
  article,
  chip = article.category.label,
}: Readonly<{ article: ArticleCardData; chip?: string }>) {
  return (
    <a href={article.href} className="cl-acard focus-ring">
      <ArticleArtView art={article.art} />
      <div className="cl-acard-body">
        <h3 className="cl-heading cl-acard-title">{article.title}</h3>
        <p className="cl-body cl-acard-text">{article.excerpt}</p>
      </div>
      <div className="cl-acard-foot">
        {article.author && (
          <div className="cl-acard-author">
            <span className="cl-acard-avatar" aria-hidden>
              {initialsOf(article.author.name)}
            </span>
            <p>
              <span className="cl-acard-name">{article.author.name}</span>
              {article.author.role && <span className="cl-note">{article.author.role}</span>}
            </p>
          </div>
        )}
        <p className="cl-note cl-acard-meta">
          {article.date && <time dateTime={article.date}>{formatSiteDate(article.date)}</time>}
          <span className="cl-acard-chip">{chip}</span>
        </p>
      </div>
    </a>
  );
}

export function ArticleCardList({
  articles,
  chip = 'category',
}: Readonly<{ articles: readonly ArticleCardData[]; chip?: 'category' | 'note' }>) {
  return (
    <ul className="cl-agrid-list">
      {articles.map((article) => (
        <li key={article.href} data-article-category={article.category.id}>
          <ArticleCard article={article} chip={chip === 'note' ? article.note : undefined} />
        </li>
      ))}
    </ul>
  );
}

export function ArticleGrid({
  articles,
  categories,
}: Readonly<{ articles: readonly ArticleCardData[]; categories: readonly ArticleCategory[] }>) {
  return (
    <div data-article-grid>
      <fieldset className="cl-afilter" aria-label="Filter articles by category">
        <button
          type="button"
          className="cl-afilter-tab focus-ring"
          aria-pressed
          data-article-filter="all"
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className="cl-afilter-tab focus-ring"
            aria-pressed={false}
            data-article-filter={category.id}
          >
            {category.label}
          </button>
        ))}
      </fieldset>
      <ArticleCardList articles={articles} />
    </div>
  );
}
