import type { BlogPost } from '../blog';
import { PRODUCT_HEAD } from '../people';
import { BLOG_SOURCES } from '../blog-sources';

export const POST_CUSTOMER_VOICE: BlogPost = {
  slug: 'customer-voice-research-ai-answers',
  title: 'How to do voice of customer research from public reviews and forums',
  seoTitle: 'How to Do Voice of Customer Research from Reviews and Forums',
  seoDescription:
    'How to do voice of customer research from public reviews, forums, blogs and video, the sources AI engines cite, with every quote kept with its link.',
  excerpt:
    'Customers write down why they hesitate on public review sites, forums and blogs, the same sources AI engines cite. A practical method for researching them.',
  image: '/blog/editorial/article-citations.png',
  date: '2026-11-29',
  dateModified: '2026-11-30',
  readTime: '8 min read',
  author: PRODUCT_HEAD.name,
  authorRole: PRODUCT_HEAD.role,
  authorUrl: PRODUCT_HEAD.linkedin,
  tags: ['Customer Voice', 'Objections', 'AI Visibility'],
  relatedSlugs: ['action-playbook-winning-ai-citations', 'ai-search-buyer-prompt-generation'],
  sources: [
    BLOG_SOURCES.vocSprig,
    BLOG_SOURCES.vocEffectiveConversion,
    BLOG_SOURCES.vocSplitBase,
    BLOG_SOURCES.vocThematic,
    BLOG_SOURCES.vocChattermill,
    BLOG_SOURCES.vocVocAi,
    BLOG_SOURCES.vocKite,
    BLOG_SOURCES.vocGraphed,
    BLOG_SOURCES.vocHubspot,
    BLOG_SOURCES.vocOtterly,
    BLOG_SOURCES.vocProfound,
    BLOG_SOURCES.vocAhrefs,
    BLOG_SOURCES.vocSearchEngineLand,
    BLOG_SOURCES.vocArxivGeo,
    BLOG_SOURCES.vocLightsite,
  ],
  closing: {
    secondary: { href: '/solutions', label: 'Explore team workflows' },
    heading: 'See what customers and AI answers say about your brand',
    body: 'Run Customer voice in CiteLadder to collect objections and praise with verified quotes, then compare each objection with what AI answers raise in Perception.',
  },
  body: [
    {
      type: 'paragraph',
      text: 'Voice of customer research means reading what customers say about you in their own words, sorting it into groups and acting on what it says. Much of it is already public: long before a buyer talks to your sales team, other customers have written down why they hesitated, in reviews, forum threads, blog posts, comment sections and video reviews.',
    },
    {
      type: 'paragraph',
      text: 'Those pages are public, and many are the sources AI engines cite when buyers ask about a brand. Researching them shows you what customers say about you, where they say it, and how that changes over time.',
    },
    { type: 'heading', text: 'What is voice of customer research?' },
    {
      type: 'richParagraph',
      content: [
        "Voice of customer (VoC) research collects first-person evidence from the people who buy from you, in their own words, and turns it into decisions. The method goes back to Griffin and Hauser's 1993 paper in Marketing Science, which used one-hour interviews with 10 to 30 customers to build a ranked list of needs",
        ' ',
        { type: 'citation', sourceId: 'sprig' },
        '.',
      ],
    },
    { type: 'paragraph', text: 'Today a VoC programme usually draws on four kinds of evidence:' },
    {
      type: 'list',
      items: [
        'Surveys such as NPS, CSAT and open-ended questions.',
        'Interviews and sales or support calls.',
        'Support tickets and chat transcripts.',
        'Public conversation: reviews, forums, social posts, blogs and videos.',
      ],
    },
    {
      type: 'paragraph',
      text: 'The first three need access to your customers. The fourth is public, so you can start it today, and it is the evidence buyers and AI answers can also read.',
    },
    { type: 'heading', text: 'Review mining and voice of customer tools' },
    {
      type: 'richParagraph',
      content: [
        'Most teams start by hand. Copywriters call it review mining: read reviews of your product and your competitors, copy useful sentences word for word into a sheet with the link, and group them into themes such as problems, outcomes and objections',
        ' ',
        { type: 'citation', sourceId: 'effectiveconversion' },
        ' ',
        { type: 'citation', sourceId: 'splitbase' },
        '. The output is a list of objections, each with a counter-answer for your pricing page, FAQ or sales deck.',
      ],
    },
    { type: 'paragraph', text: 'Manual review mining works, but it has limits:' },
    {
      type: 'list',
      items: [
        'It is slow, so it happens once and goes stale.',
        'It covers the sources the researcher thought of.',
        'Quotes lose their links, so nobody can check them later.',
        'Nothing shows whether an objection is growing or fading.',
      ],
    },
    { type: 'paragraph', text: 'Software covers parts of this.' },
    {
      type: 'table',
      headers: ['Tool type', 'What it reads', 'What you get'],
      rows: [
        [
          'Feedback analytics (for example Thematic, Chattermill)',
          'Surveys, tickets, calls and review feeds you connect',
          'Themes, sentiment and score drivers',
        ],
        [
          'Review analytics (for example VOC.AI)',
          'Marketplace reviews, mostly Amazon',
          'Complaint and praise clusters, buyer language',
        ],
        [
          'Social listening (for example Brandwatch, Talkwalker)',
          'Social posts, forums, news',
          'Mentions and sentiment over time',
        ],
        [
          'Marketing research agents (for example Kite)',
          'Your call transcripts, documents and files you share',
          'Customer findings with source quotes, used for messaging',
        ],
        [
          'AI dashboards (for example Graphed)',
          'Business data you connect, including feedback',
          'Dashboards with sentiment and verbatim quotes',
        ],
        [
          'AI visibility trackers',
          'AI answers to prompts you choose',
          'Mentions, citations and a sentiment score for AI answers',
        ],
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'The descriptions in the table come from the vendor pages and tool roundups cited here',
        ' ',
        { type: 'citation', sourceId: 'thematic' },
        ' ',
        { type: 'citation', sourceId: 'chattermill' },
        ' ',
        { type: 'citation', sourceId: 'vocai' },
        ' ',
        { type: 'citation', sourceId: 'kite' },
        ' ',
        { type: 'citation', sourceId: 'graphed' },
        ' ',
        { type: 'citation', sourceId: 'hubspot' },
        ' ',
        { type: 'citation', sourceId: 'otterly' },
        ' ',
        { type: 'citation', sourceId: 'profound' },
        '.',
      ],
    },
    {
      type: 'paragraph',
      text: "These tools leave two gaps. Feedback tools need data you already collect, so a team without a survey programme or a ticket system starts with nothing. AI visibility trackers score the tone of AI answers but don't read the customer sources behind them.",
    },
    {
      type: 'richParagraph',
      content: [
        'Even AI visibility vendors say the second gap matters. Ahrefs advises treating AI sentiment findings "as clues to investigate alongside customer feedback, not a replacement for it"',
        ' ',
        { type: 'citation', sourceId: 'ahrefs' },
        '.',
      ],
    },
    { type: 'heading', text: 'Why public reviews and forums matter for AI answers' },
    {
      type: 'richParagraph',
      content: [
        'Public sources are also where AI engines look. An analysis of 30 million cited sources by Peec AI found Reddit was the most-cited domain across ChatGPT, Google AI Mode, Gemini, Perplexity and AI Overviews, with YouTube and LinkedIn next, and review platforms such as Yelp and G2 appearing often in recommendation queries',
        ' ',
        { type: 'citation', sourceId: 'sel' },
        '. A 2026 study of AI citations found forum pages receive 78% more citations than articles on the same websites',
        ' ',
        { type: 'citation', sourceId: 'arxiv-geo' },
        '. The engines differ, and their source mixes change over time',
        ' ',
        { type: 'citation', sourceId: 'lightsite' },
        '.',
      ],
    },
    {
      type: 'paragraph',
      text: 'So the review sites, forums, blogs and videos where customers talk about you are the same places buyers and AI engines read. Researching them gives you, for every objection:',
    },
    {
      type: 'list',
      ordered: true,
      items: [
        'How many public pages raise it, and whether that number is rising.',
        'Which sources raise it: review sites, forums, blogs, social or video.',
        'Whether AI answers raise it when buyers ask about your brand.',
      ],
    },
    { type: 'heading', text: 'How to do voice of customer research in 8 steps' },
    { type: 'subheading', text: '1. Decide where to look' },
    {
      type: 'paragraph',
      text: 'Pick the source types that matter in your market: review sites, forums, blogs, social and video. Review sites vary by country, so include the ones your buyers use.',
    },
    { type: 'subheading', text: '2. Search with buyer wording' },
    {
      type: 'paragraph',
      text: 'Use the searches a buyer would run before choosing you: "[brand] reviews", "[brand] pros and cons", "[brand] honest review" and "[brand] experiences". Add site searches for the review sites and forums in your market.',
    },
    { type: 'subheading', text: '3. Keep only verified quotes' },
    {
      type: 'paragraph',
      text: 'Copy each quote word for word with its page link. Before a quote goes into your report, check that the exact words appear on the page. A paraphrase in quote marks will mislead the person who acts on it.',
    },
    { type: 'subheading', text: '4. Group objections and praise' },
    {
      type: 'paragraph',
      text: 'Sort quotes into short groups: "setup takes too long", "pricing is unclear", "support is slow to reply". Reuse an existing group when a new quote fits, and add a group only for a new reason. Keep praise in its own groups; it tells you which claims customers already back.',
    },
    { type: 'paragraph', text: 'A sheet with these columns is enough:' },
    {
      type: 'table',
      headers: ['Column', 'What goes in it'],
      rows: [
        ['Quote', "The customer's exact words"],
        ['Link', 'The page the quote is on'],
        ['Source type', 'Review site, forum, blog, social or video'],
        ['Kind', 'Objection or praise'],
        ['Group', 'The short reason, such as "pricing is unclear"'],
        ['Run', 'The date of the research round'],
      ],
    },
    { type: 'subheading', text: '5. Count pages and watch the trend' },
    {
      type: 'paragraph',
      text: 'For each group, count the pages that raise it, note the source mix, and compare with your previous run. Pages are a fairer count than quotes, since one long thread can repeat the same complaint many times.',
    },
    { type: 'subheading', text: '6. Compare with AI answers' },
    {
      type: 'paragraph',
      text: 'Ask AI assistants the questions buyers ask about your brand, and record which objections each answer raises and how early. Put the AI result next to the customer count for the same objection.',
    },
    { type: 'subheading', text: '7. Act on the top objections' },
    {
      type: 'paragraph',
      text: 'For each objection raised on the most pages, decide whether it is a product problem or an explanation problem. If customers are right, it belongs on the roadmap. If the facts have changed or were never explained, answer it on the page that should answer it, with the conditions and limits stated, and keep the customer quotes as evidence for the change.',
    },
    { type: 'subheading', text: '8. Repeat on a schedule' },
    {
      type: 'paragraph',
      text: 'Run the research monthly or quarterly with the same sources so the trend means something.',
    },
    { type: 'heading', text: 'How CiteLadder does it' },
    {
      type: 'richParagraph',
      content: [
        { type: 'link', text: 'Customer voice', href: '/platform/ai-visibility' },
        ' in CiteLadder runs this method for you. Open Brand › Customer voice and choose:',
      ],
    },
    {
      type: 'list',
      items: [
        'Sources: review sites, forums, blogs, social and video.',
        'Depth: Quick reads up to 30 pages, Standard up to 80 and Deep up to 150.',
        'Repeat: once, monthly or quarterly.',
      ],
    },
    {
      type: 'paragraph',
      text: 'Before you confirm, you see the estimate in AI credits and your balance. A run is billed in AI credits for the searches, page reads and model calls it makes.',
    },
    { type: 'paragraph', text: 'Results are organised in four tabs:' },
    {
      type: 'list',
      items: [
        'Objections: each objection with the pages that raise it, the source mix, the trend since earlier runs, and up to five customer quotes with links. “AI raises it” shows the position score for the same objection in AI answers, taken from Perception › Objections.',
        'Praise: what customers value, with the same detail.',
        'Sources: the sites the run read, by source type.',
        'Runs: your run history.',
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'A quote is kept only when its exact words are found on the page it came from. You can filter by source type and by period. The ',
        {
          type: 'link',
          text: 'Customer voice documentation',
          href: 'https://docs.citeladder.com/customer-voice/',
        },
        ' covers each setting.',
      ],
    },
    {
      type: 'richParagraph',
      content: [
        'The link also runs the other way. Perception › Objections has a Customers column, showing how many pages in the latest Customer voice run raise each objection, and a “Backed by customers” figure that counts how many of the objections AI answers raised are also raised by customers.',
      ],
    },
    {
      type: 'callout',
      tone: 'info',
      text: 'Customer voice reads public pages. It does not read your private reviews, surveys or support tickets, and it records what customers wrote; it does not decide whether a complaint is fair.',
    },
    { type: 'heading', text: 'Start with your top three objections' },
    {
      type: 'richParagraph',
      content: [
        'One round of research is enough to begin. Run it, take the three objections raised on the most pages, and see which sources they come from. Fix the explanation where the facts support you, take the rest to the product team, and run the research again next quarter to see what changed. Related reading: ',
        {
          type: 'link',
          text: 'How to turn AI citation findings into useful website improvements',
          href: '/blog/action-playbook-winning-ai-citations',
        },
        ' and ',
        {
          type: 'link',
          text: 'From keywords to buyer questions',
          href: '/blog/ai-search-buyer-prompt-generation',
        },
        '.',
      ],
    },
  ],
};
