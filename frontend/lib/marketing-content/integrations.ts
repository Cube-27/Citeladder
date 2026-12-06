import type { PlatformPage } from './platform-page-types';

type IntegrationPageRecord = Pick<
  PlatformPage,
  'path' | 'updated' | 'title' | 'description' | 'heading' | 'lead' | 'faqs' | 'closing' | 'related'
>;

export const INTEGRATIONS_PAGE: IntegrationPageRecord = {
  path: '/platform/integrations',
  updated: '2026-12-06',
  title: 'Integrations: Search, Analytics, Logs, AI Engines & Team Tools | CiteLadder',
  description:
    'Connect Google Search Console, GA4, Bing, Merchant Center, Shopify, BigCommerce, CDN logs, AI engine APIs, DataForSEO, cloro and MCP clients, and let the Agent work in Slack, Notion, Linear, Jira, Confluence, WordPress.com and Webflow.',
  heading: 'Connect your data and the tools your team works in',
  lead: 'Bring in search, analytics, commerce and log data, collect answers from AI engines, and let the Agent send work to Slack, Linear, Notion and your CMS.',
  faqs: [
    {
      q: 'Which integrations are available?',
      a: 'Google Search Console, GA4, Bing Webmaster Tools, Google Merchant Center, Shopify storefronts, BigCommerce, AI crawler logs from Cloudflare, Amazon CloudFront, Google Cloud, a webhook or an upload, the OpenAI, Anthropic, Google and xAI APIs, DataForSEO, cloro, MCP clients, and the Agent connectors for Slack, Notion, Linear, Jira and Confluence, WordPress.com and Webflow.',
    },
    {
      q: 'How do Agent connectors sign in?',
      a: 'Each connector uses the vendor’s official MCP server. An Owner or Admin turns it on in Settings → Connectors, then each person clicks Connect and signs in with their own account. The Agent reads only what that account can read.',
    },
    {
      q: 'Can the Agent change things in my tools?',
      a: 'Every write, such as a Slack message, a Linear issue or a Notion page, stops at a card showing the tool and its inputs, and runs only after you approve it. If you tick always allow on a card, later calls to that one tool run without asking. You can revoke it in Settings → Connectors.',
    },
    {
      q: 'Is there a native Shopify sync?',
      a: 'Commerce imports a public Shopify storefront by its URL. There is no Shopify app. A connected BigCommerce store keeps its catalog in sync.',
    },
    {
      q: 'Which servers can send crawler logs?',
      a: 'Cloudflare, Amazon CloudFront and Google Cloud load balancers and Cloud Run connect directly. Any other server or CDN can post logs to a webhook or upload a file.',
    },
    {
      q: 'Can I use my own model provider?',
      a: 'For answer-engine and research providers, yes: connect your own keys and those calls bill to your provider account. The Agent always runs on models CiteLadder hosts.',
    },
  ],
  closing: 'Start with AI visibility and add data sources as you need them',
  related: [
    '/platform/agents',
    '/platform/mcp',
    '/platform/search-demand',
    '/platform/ai-referral-analytics',
    '/platform/product-visibility',
  ],
};

export const SLACK_INSTALL_URL =
  'https://slack.com/oauth/v2/authorize?client_id=11665744866883.12814901801348&scope=app_mentions:read,channels:history,groups:history,im:history&user_scope=canvases:read,canvases:write,channels:history,channels:read,chat:write,groups:history,groups:read,im:history,mpim:history,search:read.files,search:read.im,search:read.mpim,search:read.private,search:read.public,search:read.users,users:read,users:read.email';

type TitledText = Readonly<{ title: string; body: string }>;

export const SLACK_PAGE: Omit<IntegrationPageRecord, 'related'> &
  Readonly<{
    meta: string;
    capabilities: readonly TitledText[];
    steps: readonly TitledText[];
    safeguards: readonly TitledText[];
  }> = {
  path: '/platform/integrations/slack',
  updated: '2026-12-06',
  title: 'CiteLadder for Slack: the AI Visibility Agent in Your Workspace | CiteLadder',
  description:
    'Add CiteLadder to Slack so the Agent can search and read your channels and threads with your own account, and post messages and canvases after you approve them.',
  heading: 'CiteLadder for Slack',
  lead: 'Let the CiteLadder Agent search and read your Slack, and post the messages and canvases you approve. It works with your own Slack account.',
  meta: 'After installing, sign in to CiteLadder and click Connect on Slack in Settings → Connectors.',
  capabilities: [
    {
      title: 'Search Slack',
      body: 'Find messages, files, channels and people your account can see.',
    },
    {
      title: 'Read channels and threads',
      body: 'Bring a channel’s history or a thread into the conversation as context.',
    },
    {
      title: 'Post messages',
      body: 'Share a report or an Action summary in a channel or a direct message.',
    },
    {
      title: 'Write canvases',
      body: 'Create or update a Slack canvas with a brief, a plan or a weekly report.',
    },
  ],
  steps: [
    {
      title: 'Add CiteLadder to Slack',
      body: 'Click Add to Slack and approve the app for your workspace.',
    },
    {
      title: 'Sign in to CiteLadder',
      body: 'Open CiteLadder and sign in to your workspace.',
    },
    {
      title: 'Connect Slack',
      body: 'In Settings → Connectors, click Connect on Slack. An Owner or Admin turns Slack on for the workspace first.',
    },
    {
      title: 'Ask the Agent',
      body: 'Ask about a thread, or have a skill post a report. Writes wait for your approval unless you allowed that tool.',
    },
  ],
  safeguards: [
    {
      title: 'Your own access',
      body: 'The Agent signs in as you and sees only the channels, messages and files your Slack account can see.',
    },
    {
      title: 'Approval before writes',
      body: 'A message or canvas waits on a card with its channel and text until you approve it, unless you ticked always allow for that Slack tool. Only you can approve writes made with your account.',
    },
    {
      title: 'Tokens stay on the server',
      body: 'Slack tokens are encrypted, never sent to the browser and never given to the model.',
    },
    {
      title: 'Not saved as evidence',
      body: 'What the Agent reads from Slack is never saved as evidence. Its replies are part of the chat, so members who can open the chat can read them.',
    },
  ],
  faqs: [
    {
      q: 'What does the CiteLadder Slack app do?',
      a: 'It connects your Slack account to the CiteLadder Agent. The Agent can search Slack, read channels and threads, and post messages and canvases you approve, while it works on your AI visibility, content and site fixes.',
    },
    {
      q: 'Does it post without asking?',
      a: 'No. Every message and canvas stops at an approval card in CiteLadder. You can tick always allow on a card to let that one Slack tool run without asking again, and revoke it in Settings → Connectors.',
    },
    {
      q: 'Do I need to be a Slack admin?',
      a: 'No, unless your Slack workspace requires app approval. Then a Slack admin approves CiteLadder first. In CiteLadder, an Owner or Admin turns the Slack connector on for the workspace.',
    },
    {
      q: 'Is it included in the free trial?',
      a: 'No. The Agent, and with it the Slack connector, is not part of the free trial. Book a demo to try it with your own project.',
    },
    {
      q: 'How do I remove it?',
      a: 'Click Disconnect on Slack in Settings → Connectors, then remove the app from your Slack workspace’s app settings.',
    },
  ],
  closing: 'Bring the CiteLadder Agent into Slack',
};
