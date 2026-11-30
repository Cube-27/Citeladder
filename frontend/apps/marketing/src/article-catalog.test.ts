// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';

import { ARTICLE_CATALOG, articleLinks } from './article-catalog';

const artOf = (href: string) => articleLinks(href).article.art;

describe('article catalog', () => {
  it('draws each study image from the facts on its own page', () => {
    expect(artOf('/ai-crawlers/gptbot')).toEqual({
      kind: 'blocked',
      token: 'GPTBot',
      operator: 'OpenAI',
      purpose: 'AI training crawler',
      blocked: '15.5%',
      share: 0.155,
    });
    expect(artOf('/ai-crawlers/applebot-extended')).toEqual({
      kind: 'robots',
      token: 'Applebot-Extended',
      operator: 'Apple',
      blocked: '13.1%',
    });
    expect(artOf('/claude-recommendations/accounting-software-for-small-businesses')).toMatchObject(
      {
        kind: 'ranking',
        rows: [
          { label: 'Xero', value: '85%', share: 0.85 },
          { label: 'QuickBooks', value: '80%', share: 0.8 },
          { label: 'Wave', value: '65%', share: 0.65 },
          { label: 'FreshBooks', value: '55%', share: 0.55 },
        ],
      },
    );
    expect(artOf('/claude-recommendations/ai-writing-tools-for-marketing')).toEqual({
      kind: 'answer',
      engine: 'claude',
      question: "What's the best AI writing tool for marketing teams right now?",
      chips: ['Jasper', 'Copy.ai', 'ChatGPT'],
    });
    expect(artOf('/buyer-prompts/airbnb')).toMatchObject({ kind: 'questions', brand: 'Airbnb' });
  });

  it('links an article to its neighbours and three related articles in its category', () => {
    const guides = ARTICLE_CATALOG.filter(({ category }) => category.id === 'guides');
    const [first, second, third] = guides.map(({ href }) => href);
    expect(first).toBe('/blog/customer-voice-research-ai-answers');
    const newest = articleLinks(first!);
    expect(newest.previous).toBeUndefined();
    expect(newest.next?.href).toBe(second);
    expect(articleLinks(second!).previous?.href).toBe(first);
    expect(articleLinks(second!).next?.href).toBe(third);
    expect(newest.related.map(({ href }) => href)).toEqual([
      '/blog/action-playbook-winning-ai-citations',
      '/blog/ai-search-buyer-prompt-generation',
      second,
    ]);
    const crawler = articleLinks('/ai-crawlers/applebot-extended');
    expect(crawler.related.map(({ href }) => href).slice(0, 2)).toEqual([
      '/ai-crawlers/applebot',
      '/research/ai-crawlers-robots-txt-2026',
    ]);
    expect(crawler.related).toHaveLength(3);
    expect(() => articleLinks('/blog/does-not-exist')).toThrow('not in the article catalog');
  });
});
