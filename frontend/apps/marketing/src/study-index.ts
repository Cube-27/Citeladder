import type { StudyIndex } from '@/lib/marketing-content/studies/index-types';
import { ARTICLE_CATALOG } from './article-catalog';
import { studyPagesUnder } from './research-articles';

export function studyGroups(index: StudyIndex, prefix: string) {
  const pages = studyPagesUnder(prefix);
  const unknown = pages.filter(
    ({ frontmatter }) => !index.groups.some((group) => group.title === frontmatter.index_group),
  );
  if (unknown.length > 0) {
    throw new Error(
      `Study pages without a known index_group: ${unknown.map(({ frontmatter }) => frontmatter.slug).join(', ')}`,
    );
  }
  return index.groups.map((group) => {
    const slugs = new Set(
      pages
        .filter(({ frontmatter }) => frontmatter.index_group === group.title)
        .map(({ frontmatter }) => frontmatter.slug),
    );
    return {
      title: group.title,
      description: group.description,
      items: ARTICLE_CATALOG.filter(({ href }) => slugs.has(href)),
    };
  });
}
