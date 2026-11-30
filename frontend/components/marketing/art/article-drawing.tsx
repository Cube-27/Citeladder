import type { ReactNode } from 'react';

import type { ArtDrawing } from '@/lib/marketing-content/article-art';

import {
  Shopping,
  Versus,
  CitationCheck,
  Sources,
  Find,
  Mention,
  Ads,
  Wording,
  Recommend,
} from './drawings-answers';
import {
  Platforms,
  OverviewClicks,
  Share,
  Traffic,
  Matrix,
  CiteTrack,
  Rank,
  LlmsTxt,
  Models,
} from './drawings-charts';
import {
  Voices,
  Prompts,
  Crawlers,
  Links,
  Audit,
  Layers,
  Edit,
  Playbook,
  Climb,
  Balance,
  SelfHost,
  Alternatives,
  Checkout,
  OpenCode,
  Pipeline,
  WebSearch,
} from './drawings-flows';

const DRAWINGS = {
  shopping: Shopping,
  voices: Voices,
  platforms: Platforms,
  prompts: Prompts,
  'overview-clicks': OverviewClicks,
  versus: Versus,
  crawlers: Crawlers,
  share: Share,
  'citation-check': CitationCheck,
  links: Links,
  traffic: Traffic,
  audit: Audit,
  layers: Layers,
  edit: Edit,
  playbook: Playbook,
  sources: Sources,
  matrix: Matrix,
  'cite-track': CiteTrack,
  climb: Climb,
  balance: Balance,
  find: Find,
  'self-host': SelfHost,
  alternatives: Alternatives,
  rank: Rank,
  mention: Mention,
  ads: Ads,
  checkout: Checkout,
  'open-code': OpenCode,
  pipeline: Pipeline,
  wording: Wording,
  'web-search': WebSearch,
  'llms-txt': LlmsTxt,
  models: Models,
  recommend: Recommend,
} satisfies Record<ArtDrawing, () => ReactNode>;

export function ArticleDrawing({ subject }: Readonly<{ subject: ArtDrawing }>) {
  const Drawing = DRAWINGS[subject];
  return <Drawing />;
}
