import { MCP_SERVER_URL } from '@/lib/config/mcp-clients';
import { AGENT_NOTE, type PlatformPage } from './platform-page-types';

export const IMPROVE_PAGES: readonly PlatformPage[] = [
  {
    path: '/platform/content-optimization',
    updated: '2026-12-06',
    title: 'AI Content Optimization Grounded in Citations | CiteLadder',
    description:
      'AI content optimization from your tracked answers: see the content angles competitors and publishers get cited for, then improve a page or write one with the Agent.',
    heading: 'Find the content AI answers cite and your site lacks',
    lead: 'See the topics AI answers cite your competitors and publishers for, and get a page to improve or a page to write for each one.',
    cta: 'demo',
    screen: 'content-optimization',
    note: AGENT_NOTE,
    highlights: [
      {
        title: 'Content angles',
        body: 'You use this after your visibility runs, and it gives you the competitor and publisher pages AI answers cite for your prompts, grouped by topic into content angles.',
      },
      {
        title: 'A page to improve or a page to write',
        body: 'When one of your content pages matches an angle but is not cited, you get an Action to improve it. When none matches, you get a planned page to write.',
      },
      {
        title: 'The evidence on every Action',
        body: 'Each Action lists the cited pages behind its angle, with their title, site, classification and citation counts, and the dates they come from.',
      },
    ],
    features: [
      {
        title: 'See what AI answers cite on other sites',
        body: 'After a visibility run, CiteLadder reads the titles of the competitor and publisher pages AI answers cite for your prompts and groups them by prompt topic into content angles, such as a pricing comparison or a setup guide. A model only groups and names the titles. The counts, prompts, engines and whether your own page is cited come from your stored answers.',
        points: [
          'Pages from competitor sites and from editorial and publisher sites',
          'Forums, social sites, directories and marketplaces left out',
          'Grouped by the topics of your tracked prompts',
          'Refreshed after each new visibility run or crawl',
        ],
        media: { kind: 'card' },
      },
      {
        title: 'Content work in Actions',
        body: 'Pages to improve and pages to write appear in Actions, in the same priority order as the rest of your work. Each Action names the page, or a planned page to write, and lists its angle, the prompts the angle covers, and the sites and competitors cited for it. You get counts from the evidence, with no content scores or grades.',
        points: [
          'Articles, guides, how-tos, listicles, comparison, alternative and case study pages',
          'A planned page, named by its angle, when no content page matches',
          'Site Health findings on a content page share its Action',
          'Why this matters shows the cited pages for each angle',
        ],
        media: { kind: 'card' },
      },
      {
        title: 'Hand the page to the Agent',
        body: 'Open an Action and choose Write this page for a planned page, or Work on this for one of your pages. The chat is attached to the Action, so the Agent starts from its evidence and your confirmed business context and writes the whole draft.',
        points: [
          'Write this page drafts a new article or guide',
          'Work on this refreshes the existing page',
          'The context used is listed with each draft',
          'Saved as a draft in WordPress.com or Webflow once you connect it',
        ],
        media: { kind: 'split', screen: 'agent-brief' },
      },
      {
        title: 'Every draft keeps its revisions',
        body: 'The Agent writes the whole piece and edits it in place. Edit sections yourself, ask for a change to one part, and compare any version with the latest.',
        points: [
          'The full draft first, edited in place',
          'Section-level edits and follow-ups',
          'Full revision history',
        ],
        media: { kind: 'split', screen: 'agent-chat' },
      },
    ],
    steps: [
      {
        title: 'Run visibility audits',
        body: 'Track your buyer prompts. After each run, CiteLadder groups the pages AI answers cite into content angles.',
      },
      {
        title: 'Open Actions',
        body: 'See the content pages to improve and the planned pages to write among your Actions, each with its angle and the sites cited for it.',
      },
      {
        title: 'Hand it to the Agent',
        body: 'Choose Write this page or Work on this, then review and revise the draft.',
      },
      {
        title: 'Ship and check',
        body: 'Publish through your own process, mark the work implemented, and see in later runs whether AI answers cite your page.',
      },
    ],
    questions: [
      'Which topics do AI answers cite our competitors for when we have no page on them?',
      'Which of our guides covers a topic but never gets cited?',
      'Which publisher pages do AI answers cite for our pricing comparison prompts?',
      'Which new page should we write next, and which pages is it up against?',
    ],
    faqs: [
      {
        q: 'What does content optimization do in CiteLadder?',
        a: 'It groups the competitor and publisher pages AI answers cite for your prompts into content angles, checks whether one of your content pages covers each angle and is cited, and lists the gaps as pages to improve or pages to write. The Agent then drafts the work for your team to review.',
      },
      {
        q: 'Where does the evidence come from?',
        a: 'From your own visibility runs: the titles of the competitor and publisher pages cited for your tracked prompts. Your content pages come from your latest Site Health crawl.',
      },
      {
        q: 'Does it score or grade my content?',
        a: 'No. Each Action shows counts from the evidence: the prompts an angle covers and the sites and competitors cited for it.',
      },
      {
        q: 'Does it publish automatically?',
        a: 'No. Drafting, publishing and marking the work implemented are separate decisions your team makes. When WordPress.com or Webflow is connected, the Agent can save the page there as a draft after you approve it; it never publishes.',
      },
      {
        q: 'Will it invent facts about my company?',
        a: 'The Agent works from your confirmed business context and saved evidence, and it is instructed not to invent company, product, customer, price or statistic facts. Your team reviews every draft before it is used.',
      },
      {
        q: 'Is it in the free trial?',
        a: 'The Agent, which writes the drafts, is not part of the free trial. Book a demo to try content optimization with your own project.',
      },
    ],
    closing: 'Find your next page in the pages AI answers cite',
    related: [
      '/blog/how-to-optimize-content-for-ai-search',
      '/platform/agents',
      '/platform/cited-sources',
      '/platform/site-health',
      '/platform/ai-visibility',
      '/platform/search-demand',
    ],
  },
  {
    path: '/platform/agents',
    updated: '2026-12-06',
    title: 'AI SEO Agent Grounded in Your Evidence and Connected to Your Tools | CiteLadder',
    description:
      'An AI agent that reads your saved CiteLadder evidence, drafts briefs, edits and plans, and sends the work to Slack, Notion, Linear, Jira, Confluence, WordPress.com and Webflow after you approve it.',
    heading: 'An Agent that starts from your evidence and works in your tools',
    lead: 'Ask about your AI visibility, get drafts based on your own data, and send the work to the tools your team already uses.',
    cta: 'demo',
    screen: 'actions',
    note: AGENT_NOTE,
    highlights: [
      {
        title: 'Grounded answers',
        body: 'It reads the visibility, site, demand and traffic records in your project before it answers.',
      },
      {
        title: 'Skills for the job',
        body: 'Diagnosis, content, technical fixes, internal links, earned media, growth plans and prompt portfolios.',
      },
      {
        title: 'Connected to your tools',
        body: 'Slack, Notion, Linear, Jira and Confluence, WordPress.com and Webflow, each signed in with your own account.',
      },
      {
        title: 'Writes wait for you',
        body: 'A change to your project or a write to a connected tool stops at a card until you approve it. It never publishes.',
      },
    ],
    features: [
      {
        title: 'Hand off from any finding',
        body: 'Ask the Agent from Site Health, Search Demand or Keyword Research and the evidence comes with it. Mention open Actions to bring their diagnoses into the conversation. Each step it reads is shown as it works.',
        points: [
          'The evidence travels with the handoff',
          'Several documents in one conversation',
          'Step-by-step reads shown as it works',
        ],
        media: { kind: 'split', screen: 'agent-chat' },
      },
      {
        title: 'Connect the tools your team works in',
        body: 'Sign in to Slack, Notion, Linear, Jira and Confluence, WordPress.com or Webflow through each vendor’s official MCP server. The Agent reads what your account can read there and brings it into the conversation.',
        points: [
          'Each person connects their own account',
          'Owners and Admins choose which connectors the workspace offers',
          'Switch a connector off for one chat',
        ],
        media: { kind: 'connectors' },
      },
      {
        title: 'Send the work where it gets done',
        body: 'Skills hand the result to the right tool, so a finding becomes a ticket, a report or a draft without copying it across.',
        points: [
          'File an Action as a Linear issue or a Jira ticket',
          'Save a report to Notion or Confluence, or post it to Slack',
          'Draft a WordPress.com post or a Webflow CMS item',
        ],
        media: { kind: 'card' },
      },
      {
        title: 'One skill per job',
        body: 'Each skill tells the Agent which evidence to read and what to hand back, such as a growth plan, a fix brief or a comparison page.',
        points: [
          'AI visibility diagnosis and growth plans',
          'Technical health and internal links',
          'Content, comparison pages and programmatic page pilots',
          'Search Console optimization, search opportunities and earned authority',
          'Prompt discovery and measuring results',
        ],
        media: { kind: 'card' },
      },
      {
        title: 'Every write stops at your approval',
        body: 'The Agent reads on its own, inside limits set for each run. A crawl, a data purchase, a prompt change or a write to a connected tool is staged as a card showing what will run, and nothing happens until you approve it. CMS writes are drafts, and it never declares that a change worked without new evidence.',
        points: [
          'Only the person whose account a write uses can approve it',
          'Tick always allow to let one connected tool run without a card',
          'Step and size limits on every run',
        ],
        media: { kind: 'split', screen: 'agent-brief' },
      },
    ],
    steps: [
      {
        title: 'Open the Agent',
        body: 'Switch from Dashboard to Agent, or ask from any finding.',
      },
      {
        title: 'Connect your tools',
        body: 'In Settings → Connectors, click Connect and sign in with your own account.',
      },
      {
        title: 'Choose a skill',
        body: 'Pick the job, or describe it and let the Agent suggest one.',
      },
      {
        title: 'Approve what it sends',
        body: 'Review the draft, then approve the ticket, page, message or CMS draft it prepared.',
      },
    ],
    questions: [
      'Why does a competitor win comparisons we lose?',
      'What should we fix first across our open Actions?',
      'Which prompts are missing from our portfolio?',
      'What is a realistic growth plan for next quarter?',
      'Did the changes we shipped last month move anything?',
    ],
    faqs: [
      {
        q: 'Does the Agent fix every affected page automatically?',
        a: 'No. It prepares bounded, reviewable work for a specific target. Your team decides what to implement.',
      },
      {
        q: 'What can the Agent see?',
        a: 'The saved evidence in the project you are working in: visibility results, sources, Site Health, Search Console, GA4, AI traffic, saved research and Actions. When you connect a tool, it can also read what your own account can read there.',
      },
      {
        q: 'Which tools can the Agent connect to?',
        a: 'Slack, Notion, Linear, Jira and Confluence, WordPress.com and Webflow, each through the vendor’s official MCP server. An Owner or Admin turns a connector on in Settings → Connectors, then each person signs in with their own account.',
      },
      {
        q: 'Which model does it use?',
        a: 'The Agent runs on models CiteLadder hosts, and each turn uses AI credits from your plan.',
      },
      {
        q: 'Can it take actions on my behalf?',
        a: 'Only when you approve. It proposes changes to your project, such as activating prompts, starting a crawl or buying data, and writes to connected tools, such as a Linear issue or a Slack message. Each one waits on a card until you approve it, unless you ticked always allow for that tool. It never publishes: CMS writes are drafts.',
      },
      {
        q: 'Is the Agent in the free trial?',
        a: 'No. Book a demo to try it with your own project.',
      },
    ],
    closing: 'Ask about your project and send the work to your team’s tools',
    related: [
      '/platform/integrations',
      '/platform/content-optimization',
      '/platform/site-health',
      '/platform/mcp',
    ],
  },
  {
    path: '/platform/mcp',
    updated: '2026-11-18',
    title: 'AI Visibility MCP Server for Claude, ChatGPT & More | CiteLadder',
    description:
      'Connect Claude, ChatGPT, Gemini, Grok, Cursor and other MCP clients to your CiteLadder visibility, site and search evidence, read-only.',
    heading: 'Your CiteLadder evidence, in your AI assistant',
    lead: 'Ask Claude, ChatGPT and other assistants about your AI visibility, right where you already work.',
    cta: 'mcp',
    screen: 'mcp',
    highlights: [
      {
        title: '1. Connect',
        body: `Use Connect, or add ${MCP_SERVER_URL} as a custom connector in your assistant.`,
      },
      {
        title: '2. Sign in and approve',
        body: 'Sign in to CiteLadder, choose which workspaces the assistant may read. No API key to copy.',
      },
      {
        title: '3. Ask a question',
        body: 'Try “Which competitors appear most in our latest AI visibility results?”',
      },
    ],
    features: [
      {
        title: 'Ask questions grounded in recorded evidence',
        body: 'Read visibility results and trends by topic, prompts and their past answers, competitors and suggested competitors, perception, fact checks, query fan-outs, ads, cited sources, Actions, Site Health, performance, AI referrals, AI crawler logs, per-product Commerce metrics, search performance and saved Keyword Research datasets. Every answer comes from a dated record.',
        points: [
          'Interactive visibility and Site Health views in assistants that show apps',
          'Unavailable data is reported as unavailable, never as zero',
          'Links back to the screen in CiteLadder that shows the record',
        ],
        media: { kind: 'card' },
      },
      {
        title: 'Briefs and fix lists in your assistant',
        body: 'Use the assistant your team already works in to prepare briefs, reports and fix lists from the same evidence as the app.',
        points: [
          'Weekly AI visibility brief across engines and competitors',
          'Site fix brief from the latest Site Health crawl',
        ],
        media: { kind: 'split', screen: 'mcp-brief' },
      },
    ],
    steps: [
      {
        title: 'Add the connector',
        body: `Click Connect for your assistant, or paste ${MCP_SERVER_URL} as a custom connector.`,
      },
      {
        title: 'Sign in',
        body: 'Sign in to CiteLadder in your browser. There is no API key to create or paste.',
      },
      {
        title: 'Approve workspaces',
        body: 'Choose which workspaces the assistant may read.',
      },
      {
        title: 'Ask',
        body: 'Ask in plain language. The assistant lists your projects, reads the records it needs and answers from them.',
      },
    ],
    questions: [
      'Which competitors appear most in our latest AI visibility results?',
      'Summarize what changed in our AI visibility this week.',
      'Which Site Health issues affect our most-cited pages?',
      'Which sources do AI answers cite for our top prompts?',
      'How much traffic did AI assistants send us last month?',
      'Which prompts do our competitors win that we do not?',
    ],
    faqs: [
      {
        q: 'What is the CiteLadder MCP server?',
        a: `A hosted Model Context Protocol server at ${MCP_SERVER_URL}. It lets a compatible AI assistant read your CiteLadder project evidence so you can ask questions about it in plain language, and show interactive visibility and Site Health views. It only reads.`,
      },
      {
        q: 'Which assistants does it work with?',
        a: 'Claude, ChatGPT, Gemini, Grok, Cursor, Claude Code and Codex, plus any client that supports remote MCP servers with browser sign-in. Some assistants limit custom connectors by plan or region.',
      },
      {
        q: 'What do I need to connect?',
        a: 'A CiteLadder workspace with an active trial or subscription, and a project for the assistant to read. If you are new, the sign-in step lets you create an account and set up a project first.',
      },
      {
        q: 'Can an assistant change my website or my data through MCP?',
        a: 'No. The connection is read-only. Prompts, audits, crawls, keyword research and Actions are changed in the CiteLadder app, and it never publishes or changes your site.',
      },
      {
        q: 'Does reading a tool refresh the data?',
        a: 'No. It returns saved evidence with its observation date. Refresh data in CiteLadder, then ask again.',
      },
      {
        q: 'What can the assistant see?',
        a: 'Only the workspaces you approve, and only while you remain a member. Data an assistant has already read is held under that assistant’s own terms.',
      },
      {
        q: 'How do I disconnect?',
        a: 'Open Settings → MCP connections in CiteLadder and remove the connection. Workspace Owners and Admins can also remove any connection to their workspace.',
      },
      {
        q: 'Is there a REST API too?',
        a: 'Yes: on paid plans the same data and scoped actions are available through a REST API at https://api.citeladder.com/v1, with keys from Settings → API keys.',
      },
    ],
    closing: 'Ask your assistant about your AI visibility',
    related: ['/platform/integrations', '/platform/agents'],
  },
];
