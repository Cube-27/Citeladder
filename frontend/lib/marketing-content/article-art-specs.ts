import type { ArticleArt } from './article-art';

export const ARTICLE_ART: Readonly<Record<string, ArticleArt>> = {
  '/blog/auditing-content-for-llms-ai-search': {
    kind: 'steps',
    title: 'AI search readiness audit',
    steps: [
      'Check the public response',
      'Inspect crawl permissions',
      'Check content delivery',
      'Verify claims and structured data',
    ],
  },
  '/blog/ai-search-buyer-prompt-generation': {
    kind: 'steps',
    title: 'Prompt portfolio',
    steps: [
      'Start with business structure',
      'Topics a buyer would recognise',
      'You choose the mix',
      'Review against the mix',
    ],
  },
  '/blog/track-products-in-chatgpt-shopping': {
    kind: 'answer',
    engine: 'chatgpt',
    question: 'Which prompts to track for products',
    chips: ['Carousel card', 'Sponsored', 'Win rate'],
  },
  '/blog/connecting-owned-evidence-ai-search': {
    kind: 'list',
    title: 'Owned evidence',
    meta: 'Five layers',
    items: [
      'Start with evidence boundaries',
      'The five evidence layers',
      'Join evidence without flattening it',
    ],
  },
  '/blog/how-to-optimize-content-for-ai-search': {
    kind: 'steps',
    title: 'Content for AI search',
    steps: [
      'Track the questions your buyers ask',
      'See which pages AI answers cite',
      'Read the content angles',
      'Improve a page or create one',
    ],
  },
  '/blog/customer-voice-research-ai-answers': {
    kind: 'steps',
    title: 'Voice of customer',
    steps: [
      'Decide where to look',
      'Search with buyer wording',
      'Keep only verified quotes',
      'Group objections and praise',
    ],
  },
  '/blog/jev-internal-linking-citeladder': {
    kind: 'steps',
    title: 'Internal links',
    steps: [
      'Shortlist related pages',
      'Let Jev judge each page pair',
      'Keep anchor text grounded',
      'Verify on a later crawl',
    ],
  },
  '/blog/action-playbook-winning-ai-citations': {
    kind: 'list',
    title: 'Citation findings',
    meta: 'Change record',
    items: [
      'Capture the answer',
      'Read the source in context',
      'Choose a gap you can address',
      'Make the answer easy to verify',
    ],
  },
  '/generative-engine-optimization': {
    kind: 'answer',
    engine: 'gemini',
    question: 'What is generative engine optimization?',
    chips: ['GEO', 'AI answers', 'Measurement'],
  },
  '/blog/verify-improve-ai-search-visibility': {
    kind: 'steps',
    title: 'AI visibility check',
    steps: [
      'Define the brand you are checking',
      'Choose buyer questions',
      'Record the conditions',
      'Classify what happened',
    ],
  },
  '/ai-citation-tracking': {
    kind: 'stat',
    caption: 'Real citations analysed',
    stat: '249',
    note: 'One tracked brand, two engines',
  },
  '/blog/how-to-improve-ai-visibility': {
    kind: 'steps',
    title: 'Improve AI visibility',
    steps: [
      'Map buyer questions to decisions',
      'Fix access for the AI surface',
      'Improve the answer itself',
      'Add evidence you can defend',
    ],
  },
  '/best-ai-visibility-platforms': {
    kind: 'tree',
    root: { label: 'AI visibility platforms' },
    rows: [
      [{ label: 'OtterlyAI' }, { label: 'Peec AI' }, { label: 'Ahrefs' }, { label: 'Semrush' }],
    ],
  },
  '/blog/geo-vs-seo': {
    kind: 'versus',
    left: {
      title: 'SEO',
      items: ['Search discovery', 'Technical fundamentals', 'Content fundamentals'],
    },
    right: { title: 'GEO', items: ['Representation', 'Source selection', 'Question panels'] },
  },
  '/blog/how-accurate-are-ai-citations': {
    kind: 'steps',
    title: 'Verify an AI citation',
    steps: [
      'Separate checkable claims',
      'Verify the source identity',
      'Find the supporting passage',
      'Record a verdict',
    ],
  },
  '/blog/will-ai-replace-seo': {
    kind: 'answer',
    engine: 'google',
    question: 'Is SEO being replaced by AI?',
    chips: ['Click data', 'Zero-click', 'Measurement'],
  },
  '/blog/can-chatgpt-find-citations': {
    kind: 'answer',
    engine: 'chatgpt',
    question: 'Can ChatGPT find citations?',
    chips: ['Retrieved candidates', 'DOI check', 'Verified notes'],
  },
  '/open-source': {
    kind: 'list',
    title: 'Self-hosted',
    meta: 'AGPL-3.0',
    items: ['Quickstart with Docker', 'No login, bound to localhost', 'Engines and answers'],
  },
  '/compare/profound-alternatives': {
    kind: 'tree',
    root: { label: 'Profound alternatives' },
    rows: [
      [{ label: 'Otterly AI' }, { label: 'Scrunch' }, { label: 'Peec AI' }, { label: 'AthenaHQ' }],
    ],
  },
  '/llm-rank-tracker': {
    kind: 'list',
    title: 'Position in an AI answer',
    meta: 'LLM rank',
    items: ['Order of first mention', 'List position', 'Only defined when named'],
  },
  '/track-brand-mentions-chatgpt': {
    kind: 'steps',
    title: 'Brand mentions in ChatGPT',
    steps: [
      'Write prompts a buyer would type',
      'Control the conditions',
      'Log one row per answer',
      'See visits in Google Analytics 4',
    ],
  },
  '/blog/ai-search-market-share-2026': {
    kind: 'stat',
    caption: 'ChatGPT share of AI search',
    stat: '46–80%',
    note: 'By yardstick and month',
  },
  '/blog/ai-referral-traffic-statistics-2026': {
    kind: 'ranking',
    layout: 'bars',
    title: 'AI share of traffic',
    meta: 'By dataset',
    rows: [
      { label: 'Ahrefs', value: '0.43%', share: 1 },
      { label: 'StatCounter', value: '0.24%', share: 0.56 },
      { label: 'Semrush', value: '0.14%', share: 0.33 },
    ],
  },
  '/blog/google-ai-overviews-statistics-2026': {
    kind: 'list',
    title: 'AI Overviews prevalence',
    meta: 'By study',
    items: [
      'Pew: what people searched',
      'Semrush: a keyword database',
      'Conductor and BrightEdge: vendor indexes',
    ],
  },
  '/blog/ads-in-ai-answers': {
    kind: 'tree',
    root: { label: 'Ads in AI answers' },
    rows: [
      [
        { label: 'ChatGPT', engine: 'chatgpt' },
        { label: 'AI Overviews', engine: 'google' },
        { label: 'Gemini app', engine: 'gemini' },
      ],
    ],
  },
  '/blog/agentic-commerce-statistics-2026': {
    kind: 'list',
    title: 'Agentic commerce',
    meta: '2026 data',
    items: ['AI referral growth', 'Conversion', 'In-chat checkout', 'Google UCP'],
  },
  '/blog/best-open-source-aeo-platforms': {
    kind: 'tree',
    root: { label: 'Open source AEO' },
    rows: [
      [{ label: 'OpenSEO' }, { label: 'Elmo' }, { label: 'CiteLadder' }, { label: 'Ansvisor' }],
    ],
  },
  '/blog/build-ai-visibility-tracker': {
    kind: 'tree',
    root: { label: 'Collecting AI answers' },
    rows: [
      [
        { label: 'OpenAI', engine: 'chatgpt' },
        { label: 'Anthropic', engine: 'claude' },
        { label: 'Gemini', engine: 'gemini' },
      ],
      [{ label: 'DataForSEO' }],
    ],
  },
  '/research/ai-crawlers-robots-txt-2026': {
    kind: 'ranking',
    layout: 'bars',
    title: 'Blocked in robots.txt',
    meta: '6,130 sites',
    rows: [
      { label: 'GPTBot', value: '15.5%', share: 1 },
      { label: 'Googlebot', value: '1.5%', share: 0.1 },
    ],
  },
  '/research/claude-prompt-wording-2026': {
    kind: 'stat',
    caption: 'Wording styles per question',
    stat: '10',
    note: '20 questions, three runs each',
  },
  '/research/claude-web-search-2026': {
    kind: 'stat',
    caption: 'Searches when told to search',
    stat: '5,261',
    note: '400 buyer questions',
  },
  '/research/llms-txt-adoption-2026': {
    kind: 'stat',
    caption: 'Serve a valid llms.txt',
    stat: '12.4%',
    note: '6,943 sites checked',
    share: 0.124,
  },
  '/research/prompt-builder-model-comparison-2026': {
    kind: 'tree',
    root: { label: 'Prompt Builder', engine: 'claude' },
    rows: [
      [
        { label: 'Haiku 5.5' },
        { label: 'Sonnet 5.5' },
        { label: 'Opus 5.5' },
        { label: 'Fable 5.1' },
      ],
    ],
  },
  '/research/who-claude-recommends-2026': {
    kind: 'stat',
    caption: 'Answers from memory',
    stat: '1,200',
    note: '20 categories',
  },
};
