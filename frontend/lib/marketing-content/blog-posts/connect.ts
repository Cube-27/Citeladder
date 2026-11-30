import type { BlogPost } from '../blog';
import { FOUNDER } from '../people';
import { BLOG_SOURCES } from '../blog-sources';

export const POST_CONNECT: BlogPost = {
  slug: 'connecting-owned-evidence-ai-search',
  title: 'Building an owned evidence system for AI search',
  seoTitle: 'How to Build an AI Search Visibility Data Stack for AEO',
  seoDescription:
    'Build an evidence-led AEO data stack across your website, Search Console, GA4, crawler access, and controlled AI visibility observations.',
  excerpt:
    'Connect crawl evidence, search demand, referral traffic, crawler policy, and controlled answer observations without pretending they measure the same thing.',
  image: '/blog/editorial/article-connect.png',
  cardImage: '/blog/editorial/article-connect.svg',
  date: '2026-09-03',
  dateModified: '2026-11-30',
  readTime: '6 min read',
  author: FOUNDER.name,
  authorRole: FOUNDER.role,
  authorUrl: FOUNDER.linkedin,
  tags: ['AEO Foundations', 'Evidence Systems', 'Data Integration'],
  relatedSlugs: [
    'auditing-content-for-llms-ai-search',
    'action-playbook-winning-ai-citations',
    'ai-search-buyer-prompt-generation',
  ],
  sources: [BLOG_SOURCES.gaAiAssistant, BLOG_SOURCES.gscAiReport, BLOG_SOURCES.openaiCrawlers],
  body: [
    {
      type: 'paragraph',
      text: 'An AEO data stack joins five kinds of evidence: a crawl of your own site, Search Console search demand, GA4 referral traffic, crawler access policy and saved AI answer observations. Each measures a different thing, so store each with its source and date and keep them distinct.',
    },
    { type: 'heading', text: 'What is an AEO data stack?' },
    {
      type: 'paragraph',
      text: 'An AEO data stack is useful only when every signal keeps its meaning. A crawl describes what your site exposed at a moment in time. Search Console describes Google search performance. Analytics describes visits that reached your site. Controlled answer observations describe what a chosen model returned under recorded conditions.',
    },
    {
      type: 'callout',
      title: 'Observed is not inferred',
      text: 'Observed evidence is captured directly: a page response, a referral click, a reported impression, or a saved answer. Inferred evidence is an interpretation, such as why a page was cited or whether a change caused a result. Store and label both, but never merge them.',
      tone: 'info',
    },
    { type: 'heading', text: 'What data does an AEO data stack need?' },
    {
      type: 'checklist',
      items: [
        {
          title: 'Owned-site crawl evidence',
          description:
            'URLs, status codes, canonical signals, headings, structured data, internal links, and extractable page text captured during an explicit crawl.',
        },
        {
          title: 'Search demand',
          description:
            'Queries, pages, clicks, impressions, and positions reported by Search Console, with the dimensions and date range retained.',
        },
        {
          title: 'Referral traffic',
          description:
            'Sessions and engagement from attributable sources in GA4, including the native AI Assistant channel when available.',
        },
        {
          title: 'Crawler access policy',
          description:
            'The robots.txt rules and page directives that govern whether named crawlers are allowed to fetch content.',
        },
        {
          title: 'Controlled answer observations',
          description:
            'Saved prompts, model and locale conditions, raw responses, observed mentions, and observed citations.',
        },
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'Google now provides a native AI Assistant default channel in Analytics, so use that classification before maintaining a custom regex as the primary workflow. ',
        { type: 'citation', sourceId: 'ga-ai-assistant' },
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'Search Console can report Google generative-AI search appearances, but the report remains a Google-owned view with its own eligibility, dimensions, and aggregation. It is not a universal AI citation ledger. ',
        { type: 'citation', sourceId: 'gsc-ai-report' },
      ],
    },
    { type: 'heading', text: 'Crawler policy is configuration, not proof of a visit' },
    {
      type: 'richParagraph',
      content: [
        'OpenAI distinguishes OAI-SearchBot, which supports search discovery, from GPTBot, which is used for training controls. A robots rule can allow or disallow access, but it does not prove that a crawler visited a page. CiteLadder evaluates public crawler policy, and on paid plans it reads the server logs you send to show which known crawlers fetched your pages. ',
        { type: 'citation', sourceId: 'openai-crawlers' },
      ],
    },
    { type: 'heading', text: 'How to join the data without losing its meaning' },
    {
      type: 'list',
      ordered: true,
      items: [
        'Normalize URLs while retaining the exact source URL and capture time.',
        'Keep provider rows append-only and attach the provider, dimensions, and observation window.',
        'Separate unavailable and failed observations from valid zero values.',
        'Compare like-for-like windows and prompt conditions before describing movement.',
        'Link every recommendation back to the crawl, report row, or answer observation that supports it.',
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'Once the foundation is connected, use the ',
        {
          type: 'link',
          text: 'content audit guide',
          href: '/blog/auditing-content-for-llms-ai-search',
        },
        ' to find page-level gaps and the ',
        {
          type: 'link',
          text: 'four-part measurement taxonomy',
          href: '/blog/verify-improve-ai-search-visibility',
        },
        ' to keep those evidence streams distinct once they are reported. Explore ',
        { type: 'link', text: 'Search Demand', href: '/platform/search-demand' },
        ' for first-party query and page evidence, or ',
        { type: 'link', text: 'Keyword Research', href: '/platform/keyword-research' },
        ' for optional external keyword, competitor and backlink research',
        '.',
      ],
    },
  ],
};
