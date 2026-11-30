import type { ArticleArt } from '@/lib/marketing-content/article-art';
import { ARTICLE_ART } from '@/lib/marketing-content/article-art-specs';
import { ARTICLE_CARD_COPY, type ArticleCardCopy } from '@/lib/marketing-content/article-card-copy';
import { POSTS } from '@/lib/marketing-content/blog';
import { newestFirst } from '@/lib/marketing-content/blog-index';
import {
  RESEARCH_ARTICLES,
  STUDY_PAGES,
  moreGuides,
  researchAuthor,
  studyPagesUnder,
  type ResearchArticle,
} from './research-articles';

export const ARTICLE_CATEGORIES = [
  { id: 'guides', label: 'Guides' },
  { id: 'research', label: 'Research' },
  { id: 'buyer-prompts', label: 'Buyer prompts' },
  { id: 'claude-recommendations', label: 'Claude recommendations' },
  { id: 'ai-crawlers', label: 'AI crawlers' },
] as const;

type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export type CatalogArticle = Readonly<{
  href: string;
  title: string;
  excerpt: string;
  category: ArticleCategory;
  date?: string;
  author?: Readonly<{ name: string; role?: string }>;
  art: ArticleArt;
  note?: string;
  related: readonly string[];
}>;

const category = (id: ArticleCategory['id']): ArticleCategory => {
  const found = ARTICLE_CATEGORIES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Unknown article category "${id}"`);
  return found;
};

function tableAfter(markdown: string, heading: string): string[][] {
  const at = markdown.indexOf(heading);
  if (at === -1) return [];
  const lines = markdown.slice(at).split('\n');
  const start = lines.findIndex((line) => line.startsWith('|'));
  if (start === -1) return [];
  const end = lines.findIndex((line, index) => index > start && !line.startsWith('|'));
  return lines
    .slice(start, end === -1 ? undefined : end)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter((cells) => !cells.every((cell) => /^-+$/.test(cell)));
}

function authoredArt(path: string): ArticleArt {
  const art = ARTICLE_ART[path];
  if (!art) throw new Error(`${path}: no article image in ARTICLE_ART`);
  return art;
}

function authoredCopy(path: string): ArticleCardCopy {
  const copy = ARTICLE_CARD_COPY[path];
  if (!copy) throw new Error(`${path}: no card copy in ARTICLE_CARD_COPY`);
  return copy;
}

function crawlerFacts({ frontmatter, markdown }: ResearchArticle) {
  const facts = new Map(
    tableAfter(markdown, ' at a glance').map(([name = '', value = '']) => [name, value]),
  );
  const operator = facts.get('Operator');
  const purpose = facts.get('Purpose');
  const blocked = /[\d.]+%/.exec(frontmatter.index_meta ?? '')?.[0];
  if (!operator || !purpose || !blocked) {
    throw new Error(`${frontmatter.slug}: crawler facts missing`);
  }
  const token = (facts.get('robots.txt token') ?? frontmatter.title).replaceAll('`', '');
  return { operator, purpose, blocked, token };
}

function crawlerArt(article: ResearchArticle, alternate: boolean): ArticleArt {
  const { operator, purpose, blocked, token } = crawlerFacts(article);
  return alternate
    ? {
        kind: 'blocked',
        token,
        operator,
        purpose,
        blocked,
        share: Number.parseFloat(blocked) / 100,
      }
    : { kind: 'robots', token, operator, blocked };
}

function promptBrand({ frontmatter }: ResearchArticle): string {
  const brand = /for (.+?), drafted/.exec(frontmatter.title)?.[1];
  if (!brand) throw new Error(`${frontmatter.slug}: brand missing from the title`);
  return brand;
}

function buyerPromptArt(article: ResearchArticle): ArticleArt {
  const { frontmatter, markdown } = article;
  const [, first, ...rows] = tableAfter(markdown, '## Every question, side by side');
  const model = first?.[1];
  const questions = [first, ...rows]
    .filter((cells) => cells?.[1] === model)
    .flatMap((cells) => cells?.[3] ?? [])
    .slice(0, 3);
  if (questions.length === 0) throw new Error(`${frontmatter.slug}: buyer questions missing`);
  return { kind: 'questions', brand: promptBrand(article), items: questions };
}

function recommendationArt(
  { frontmatter, markdown }: ResearchArticle,
  alternate: boolean,
): ArticleArt {
  const rows = tableAfter(markdown, '## Brand shares in each condition')
    .slice(1, 5)
    .map(([label = '', value = '']) => ({ label, value, share: Number.parseFloat(value) / 100 }))
    .filter((row) => Number.isFinite(row.share));
  if (rows.length === 0) throw new Error(`${frontmatter.slug}: brand shares missing`);
  if (!alternate) {
    return {
      kind: 'ranking',
      title: 'Named by Claude',
      meta: 'From memory',
      layout: 'meters',
      rows,
    };
  }
  const question = /^- (.+?)(?: \([^)]*\))?$/m.exec(
    markdown.slice(markdown.indexOf('## The 20 prompts')),
  )?.[1];
  if (!question) throw new Error(`${frontmatter.slug}: prompts missing`);
  return {
    kind: 'answer',
    engine: 'claude',
    question,
    chips: rows.slice(0, 3).map((row) => row.label),
  };
}

const STUDY_KINDS = [
  {
    prefix: '/ai-crawlers/',
    id: 'ai-crawlers',
    art: crawlerArt,
    copy: (article: ResearchArticle): ArticleCardCopy => {
      const { operator, purpose } = crawlerFacts(article);
      return { title: article.frontmatter.title, summary: `${purpose} run by ${operator}.` };
    },
  },
  {
    prefix: '/buyer-prompts/',
    id: 'buyer-prompts',
    art: buyerPromptArt,
    copy: (article: ResearchArticle): ArticleCardCopy => ({
      title: `Buyer questions for ${promptBrand(article)}`,
      summary: 'Drafted by four Claude models at three effort levels.',
    }),
  },
  {
    prefix: '/claude-recommendations/',
    id: 'claude-recommendations',
    art: recommendationArt,
    copy: (article: ResearchArticle): ArticleCardCopy => ({
      title: article.frontmatter.title,
      summary: '20 buyer questions, asked three times each.',
    }),
  },
  {
    prefix: '/research/',
    id: 'research',
    art: (article: ResearchArticle) => authoredArt(article.frontmatter.slug),
    copy: (article: ResearchArticle) => authoredCopy(article.frontmatter.slug),
  },
] as const;

function researchEntry(
  article: ResearchArticle,
  kind: Readonly<{ id: ArticleCategory['id']; art: ArticleArt; copy: ArticleCardCopy }>,
): CatalogArticle {
  const { frontmatter } = article;
  const author = researchAuthor(article);
  return {
    href: frontmatter.slug,
    title: kind.copy.title,
    excerpt: kind.copy.summary,
    category: category(kind.id),
    date: frontmatter.published_at ?? frontmatter.reviewed_at,
    author: author && { name: author.name, role: author.role },
    art: kind.art,
    note: frontmatter.index_meta,
    related: moreGuides(article).map((guide) => guide.frontmatter.slug),
  };
}

function studyEntry(article: ResearchArticle): CatalogArticle {
  const kind = STUDY_KINDS.find(({ prefix }) => article.frontmatter.slug.startsWith(prefix));
  if (!kind) throw new Error(`${article.frontmatter.slug}: study page outside a known section`);
  const alternate = studyPagesUnder(kind.prefix).indexOf(article) % 2 === 1;
  return researchEntry(article, {
    id: kind.id,
    art: kind.art(article, alternate),
    copy: kind.copy(article),
  });
}

export const ARTICLE_CATALOG: readonly CatalogArticle[] = newestFirst([
  ...POSTS.map((post): CatalogArticle => {
    const href = `/blog/${post.slug}`;
    const copy = authoredCopy(href);
    return {
      href,
      title: copy.title,
      excerpt: copy.summary,
      category: category('guides'),
      date: post.date,
      author: post.author ? { name: post.author, role: post.authorRole } : undefined,
      art: authoredArt(href),
      related: post.relatedSlugs.map((slug) => `/blog/${slug}`),
    };
  }),
  ...RESEARCH_ARTICLES.map((article) =>
    researchEntry(article, {
      id: 'guides',
      art: authoredArt(article.frontmatter.slug),
      copy: authoredCopy(article.frontmatter.slug),
    }),
  ),
  ...STUDY_PAGES.map(studyEntry),
]);

const BY_HREF = new Map(ARTICLE_CATALOG.map((article) => [article.href, article]));

export function articleLinks(href: string) {
  const article = BY_HREF.get(href);
  if (!article) throw new Error(`${href}: not in the article catalog`);
  const peers = ARTICLE_CATALOG.filter(({ category: { id } }) => id === article.category.id);
  const at = peers.indexOf(article);
  const curated = article.related.flatMap((path) => BY_HREF.get(path) ?? []);
  const related = [...new Set([...curated, ...peers.slice(at + 1), ...peers.slice(0, at)])]
    .filter((candidate) => candidate !== article)
    .slice(0, 3);
  return { article, previous: at > 0 ? peers[at - 1] : undefined, next: peers[at + 1], related };
}
