import { Cloud, ShoppingBag, Upload } from '@/lib/icons';

import type { IntegrationMark } from '../sections/integration-logo';

export type IntegrationEntry = Readonly<{
  name: string;
  marks: readonly [IntegrationMark, ...IntegrationMark[]];
  body: string;
  href?: string;
}>;

export type IntegrationGroup = Readonly<{
  id: string;
  title: string;
  lead: string;
  link: Readonly<{ href: string; label: string }>;
  items: readonly IntegrationEntry[];
}>;

const image = (name: string): IntegrationMark => ({
  kind: 'image',
  src: `/brand/integrations/${name}`,
});

const themed = (light: string, dark: string): IntegrationMark => ({
  kind: 'themed',
  light: `/brand/integrations/${light}`,
  dark: `/brand/integrations/${dark}`,
});

export const AGENT_CONNECTORS: readonly IntegrationEntry[] = [
  {
    name: 'Slack',
    marks: [image('slack.svg')],
    body: 'Search and read channels and threads, and post messages and canvases.',
    href: '/platform/integrations/slack',
  },
  {
    name: 'Notion',
    marks: [image('notion.png')],
    body: 'Read pages for context and save reports to a page.',
  },
  {
    name: 'Linear',
    marks: [themed('linear.svg', 'linear-white.svg')],
    body: 'Turn an Action into an issue for your team.',
  },
  {
    name: 'Jira and Confluence',
    marks: [image('jira.svg'), image('confluence.svg')],
    body: 'File Actions as Jira tickets and save reports to Confluence.',
  },
  {
    name: 'WordPress.com',
    marks: [themed('wordpress.png', 'wordpress-white.png')],
    body: 'Draft posts from a brief and read Jetpack traffic stats.',
  },
  {
    name: 'Webflow',
    marks: [image('webflow.svg')],
    body: 'Draft CMS items and page edits for your review.',
  },
];

export const INTEGRATION_GROUPS: readonly IntegrationGroup[] = [
  {
    id: 'search',
    title: 'Search and analytics',
    lead: 'Your own search and traffic data, each with its own consent.',
    link: { href: '/platform/search-demand', label: 'Search Demand' },
    items: [
      {
        name: 'Google Search Console',
        marks: [image('googlesearchconsole.png')],
        body: 'Queries, pages, clicks and impressions for your site.',
      },
      {
        name: 'Google Analytics 4',
        marks: [image('googleanalytics.png')],
        body: 'Sessions, AI referrals and key events by landing page.',
      },
      {
        name: 'Bing Webmaster Tools',
        marks: [image('bing.png')],
        body: 'Bing search queries and pages through Microsoft sign-in.',
      },
    ],
  },
  {
    id: 'agent',
    title: 'Agent connectors',
    lead: 'Each person signs in with their own account. Writes wait for their approval unless they allow a tool.',
    link: { href: '/platform/agents', label: 'AI Agent' },
    items: AGENT_CONNECTORS,
  },
  {
    id: 'mcp',
    title: 'AI assistants',
    lead: 'Read your CiteLadder evidence from the assistant you already use.',
    link: { href: '/platform/mcp', label: 'MCP' },
    items: [
      {
        name: 'Claude',
        marks: [{ kind: 'engine', engine: 'claude' }],
        body: 'Claude and Claude Code through a custom connector.',
      },
      {
        name: 'ChatGPT',
        marks: [{ kind: 'engine', engine: 'chatgpt' }],
        body: 'ChatGPT and Codex through the CiteLadder MCP server.',
      },
      {
        name: 'Other MCP clients',
        marks: [{ kind: 'mcp' }],
        body: 'Gemini, Grok, Cursor and any client with remote MCP and browser sign-in.',
      },
    ],
  },
  {
    id: 'engines',
    title: 'AI answers and research',
    lead: 'The providers behind your visibility runs and research, with your own keys if you prefer.',
    link: { href: '/platform/ai-visibility', label: 'AI Visibility' },
    items: [
      {
        name: 'OpenAI',
        marks: [{ kind: 'engine', engine: 'chatgpt' }],
        body: 'ChatGPT answers through the OpenAI API.',
      },
      {
        name: 'Anthropic',
        marks: [{ kind: 'engine', engine: 'claude' }],
        body: 'Claude answers through the Anthropic API.',
      },
      {
        name: 'Google Gemini',
        marks: [{ kind: 'engine', engine: 'gemini' }],
        body: 'Gemini answers through the Google API.',
      },
      {
        name: 'xAI',
        marks: [{ kind: 'engine', engine: 'grok' }],
        body: 'Grok answers through the xAI API.',
      },
      {
        name: 'DataForSEO',
        marks: [image('dataforseo.png')],
        body: 'Perplexity, Google AI Overviews and AI Mode answers, plus keyword and backlink research.',
      },
      {
        name: 'cloro',
        marks: [image('cloro.png')],
        body: 'Bing AI Mode, Meta AI and answers from the consumer apps.',
      },
    ],
  },
  {
    id: 'commerce',
    title: 'Commerce',
    lead: 'Your product catalog, so AI answers can be checked product by product.',
    link: { href: '/platform/product-visibility', label: 'Product Visibility' },
    items: [
      {
        name: 'Google Merchant Center',
        marks: [image('google.png')],
        body: 'Import your product feed from Merchant Center.',
      },
      {
        name: 'Shopify',
        marks: [image('shopify.png')],
        body: 'Import a public Shopify storefront by its URL.',
      },
      {
        name: 'BigCommerce',
        marks: [{ kind: 'icon', icon: ShoppingBag }],
        body: 'Connect a store and keep its catalog in sync.',
      },
    ],
  },
  {
    id: 'logs',
    title: 'AI crawler logs',
    lead: 'On paid plans, send logs from the edge you already run.',
    link: { href: '/platform/ai-referral-analytics', label: 'AI Referral Analytics' },
    items: [
      {
        name: 'Cloudflare',
        marks: [image('cloudflare.png')],
        body: 'A Cloudflare Worker or a Logpush job.',
      },
      {
        name: 'Amazon CloudFront',
        marks: [{ kind: 'icon', icon: Cloud }],
        body: 'CloudFront log streams.',
      },
      {
        name: 'Google Cloud',
        marks: [image('googlecloud.png')],
        body: 'Load balancer and Cloud Run logs through Pub/Sub.',
      },
      {
        name: 'Webhook and upload',
        marks: [{ kind: 'icon', icon: Upload }],
        body: 'Post batches from any server, or upload a log file.',
      },
    ],
  },
];
