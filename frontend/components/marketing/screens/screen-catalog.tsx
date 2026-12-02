import type { ComponentType } from 'react';

import type { PlatformScreen } from '@/lib/marketing-content/platform-pages';

import { ArtAgent, ArtMcp } from '../art/art-agent';
import { ArtAnswer, ArtCitedUrl, ArtPerception, ArtPrompts, ArtTrend } from '../art/art-answers';
import { ArtActions, ArtBrief, ArtCrawlers, ArtIntegrations } from '../art/art-site';
import { ArtCommerce, ArtReferrals, ArtSources, ArtVisibility } from '../art/art-visibility';
import { ArtContent, ArtDemand, ArtKeywords, ArtSiteHealth } from '../art/art-work';

import { ProductFrame, type FrameFit } from './product-frame';
import { ScreenAssistant } from './screen-assistant';
import { ScreenVisibility } from './screens-visibility';

type CatalogEntry = Readonly<{
  View: ComponentType;
  fit: FrameFit;
  label: string;
}>;

const vignette = (View: ComponentType, label: string): CatalogEntry => ({
  View,
  fit: 'fluid',
  label,
});

export const SCREEN_CATALOG: Readonly<Record<PlatformScreen, CatalogEntry>> = {
  visibility: {
    View: ScreenVisibility,
    fit: 'scale',
    label: 'The Visibility page for Acme Analytics',
  },
  trend: vignette(
    ArtTrend,
    'Acme Analytics visibility over eight weeks against Northwind and Lumen',
  ),
  prompts: vignette(ArtPrompts, 'The tracked prompts for Acme Analytics'),
  keywords: vignette(ArtKeywords, 'Keyword research for acme.com'),
  actions: vignette(ArtActions, 'Actions for acme.com, highest priority first'),
  'content-optimization': vignette(
    ArtContent,
    'Content-gap Actions for acme.com: content pages to improve and pages to write, each with its lead angle',
  ),
  answer: vignette(ArtAnswer, 'A ChatGPT answer that names Acme Analytics first'),
  sources: vignette(ArtSources, 'Domains cited in answers about Acme Analytics'),
  'cited-url': vignette(ArtCitedUrl, 'acme.com/pricing: which engines retrieve and cite it'),
  'site-health': vignette(ArtSiteHealth, 'Site health for acme.com: score 82, 7 failed checks'),
  'crawler-access': vignette(ArtCrawlers, 'AI crawler access to acme.com from robots.txt'),
  demand: vignette(
    ArtDemand,
    'Demand signals in Keyword research for acme.com: a query in striking distance, a CTR gap, two pages on one query and an emerging query',
  ),
  referrals: vignette(ArtReferrals, 'Sessions referred to acme.com by AI assistants'),
  perception: vignette(ArtPerception, 'How AI engines describe Acme Analytics'),
  engines: vignette(ArtVisibility, 'Acme Analytics visibility on each engine'),
  'agent-chat': vignette(ArtAgent, 'The Agent answering why Acme dropped on Gemini'),
  'agent-brief': vignette(
    ArtBrief,
    'A content brief the Agent drafted for a session replay pricing page',
  ),
  assistant: {
    View: ScreenAssistant,
    fit: 'scale',
    label:
      'Claude calling CiteLadder MCP tools to prepare a weekly AI visibility brief and fix list',
  },
  mcp: vignette(ArtMcp, 'Read-only tool calls an assistant made to the CiteLadder MCP server'),
  integrations: vignette(ArtIntegrations, 'Data sources connected to acme.com'),
  commerce: vignette(ArtCommerce, 'Which products AI answers recommended for Acme Startup'),
};

export const MODULE_SCREENS = {
  '/platform/ai-visibility': 'engines',
  '/platform/cited-sources': 'sources',
  '/platform/ai-referral-analytics': 'referrals',
  '/platform/product-visibility': 'commerce',
  '/platform/site-health': 'site-health',
  '/platform/search-demand': 'demand',
  '/platform/keyword-research': 'keywords',
  '/platform/content-optimization': 'content-optimization',
  '/platform/agents': 'agent-chat',
  '/platform/mcp': 'mcp',
} satisfies Record<string, PlatformScreen>;

const MODULE_SCREEN_BY_HREF = new Map<string, PlatformScreen>(Object.entries(MODULE_SCREENS));

export function moduleScreen(href: string): PlatformScreen | undefined {
  return MODULE_SCREEN_BY_HREF.get(href);
}

export function CatalogFrame({ screen }: Readonly<{ screen: PlatformScreen }>) {
  const { View, label, fit } = SCREEN_CATALOG[screen];
  return (
    <ProductFrame label={label} fit={fit} stage={fit === 'fluid'}>
      <View />
    </ProductFrame>
  );
}
