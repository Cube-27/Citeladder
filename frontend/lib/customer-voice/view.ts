import type {
  CustomerVoiceResults,
  CustomerVoiceRun,
  CustomerVoiceSource,
} from '@citeladder/contracts/customer-voice';

import type { SeriesTone } from '@/components/ui/series-palette';
import { pluralCount } from '@/lib/format';

export type SourceGroup = 'review' | 'forum' | 'blog' | 'social' | 'reddit';

export const SOURCE_GROUPS = [
  { value: 'review', label: 'Review sites', sources: ['review_site'] },
  { value: 'forum', label: 'Forums', sources: ['forum'] },
  { value: 'blog', label: 'Blogs', sources: ['blog'] },
  { value: 'social', label: 'Social and video', sources: ['social', 'video'] },
  { value: 'reddit', label: 'Reddit', sources: ['reddit'] },
] as const satisfies readonly {
  value: SourceGroup;
  label: string;
  sources: readonly CustomerVoiceSource[];
}[];

const GROUP_OF = {
  review_site: 'review',
  forum: 'forum',
  blog: 'blog',
  social: 'social',
  video: 'social',
  reddit: 'reddit',
} as const satisfies Record<CustomerVoiceSource, SourceGroup>;

export const GROUP_TONE = {
  review: 'rival-1',
  forum: 'rival-2',
  blog: 'rival-3',
  social: 'other',
  reddit: 'rival-4',
} as const satisfies Record<SourceGroup, SeriesTone>;

export const sourceTone = (source: CustomerVoiceSource): SeriesTone => GROUP_TONE[GROUP_OF[source]];

export const SOURCE_LABEL = {
  review_site: 'Review site',
  forum: 'Forum',
  blog: 'Blog',
  social: 'Social',
  video: 'Video',
  reddit: 'Reddit',
} as const satisfies Record<CustomerVoiceSource, string>;

const SOURCE_NOUN = {
  review_site: 'review',
  forum: 'forum',
  blog: 'blog',
  social: 'social post',
  video: 'video',
  reddit: 'Reddit thread',
} as const satisfies Record<CustomerVoiceSource, string>;

export function groupsOf(sources: readonly CustomerVoiceSource[]): SourceGroup[] {
  return SOURCE_GROUPS.flatMap((group) =>
    group.sources.some((source) => sources.includes(source)) ? [group.value] : [],
  );
}

export function sourcesOf(groups: readonly SourceGroup[]): CustomerVoiceSource[] {
  return SOURCE_GROUPS.flatMap((group) => (groups.includes(group.value) ? group.sources : []));
}

export function sourcesLabel(sources: readonly CustomerVoiceSource[]): string {
  const chosen = groupsOf(sources);
  return SOURCE_GROUPS.filter((group) => chosen.includes(group.value))
    .map((group) => group.label)
    .join(', ');
}

export function pagesByTypeLine(
  byType: readonly Readonly<{ source_type: CustomerVoiceSource; pages: number }>[],
): string {
  return [...byType]
    .filter((row) => row.pages > 0)
    .sort((a, b) => b.pages - a.pages)
    .map((row) => pluralCount(row.pages, SOURCE_NOUN[row.source_type]))
    .join(' · ');
}

export type CustomerVoiceValue = Extract<CustomerVoiceResults, { state: 'value' }>;
export type ThemeKind = 'objection' | 'praise';
export type Trend = CustomerVoiceValue['praise'][number]['trend'];
type TrendView =
  | Readonly<{
      kind: 'known';
      label: string;
      direction: 'up' | 'down' | 'flat' | 'new';
      tone: 'positive' | 'negative' | 'ink-2';
    }>
  | Readonly<{ kind: 'unknown' }>;

export function trendView(trend: Trend, theme: ThemeKind): TrendView {
  const worse = theme === 'objection';
  switch (trend) {
    case 'rising':
      return {
        kind: 'known',
        label: 'Rising',
        direction: 'up',
        tone: worse ? 'negative' : 'positive',
      };
    case 'fading':
      return {
        kind: 'known',
        label: 'Fading',
        direction: 'down',
        tone: worse ? 'positive' : 'negative',
      };
    case 'steady':
      return { kind: 'known', label: 'Steady', direction: 'flat', tone: 'ink-2' };
    case 'new':
      return { kind: 'known', label: 'New', direction: 'new', tone: 'ink-2' };
    case 'unknown':
      return { kind: 'unknown' };
    default: {
      const unreachable: never = trend;
      return unreachable;
    }
  }
}

const STAGES = [
  { stage: 'searching', label: 'Searching sources' },
  { stage: 'reading', label: 'Reading pages' },
  { stage: 'grouping', label: 'Grouping into themes' },
  { stage: 'matching', label: 'Matching objections' },
] as const satisfies readonly { stage: NonNullable<CustomerVoiceRun['stage']>; label: string }[];

type StageStep = Readonly<{ label: string; status: 'done' | 'running' | 'pending' }>;

export function stageSteps(run: Pick<CustomerVoiceRun, 'stage'>): StageStep[] {
  const current = STAGES.findIndex((step) => step.stage === run.stage);
  return STAGES.map((step, index) => {
    if (current === -1 || index > current) return { label: step.label, status: 'pending' };
    return { label: step.label, status: index < current ? 'done' : 'running' };
  });
}

export function stageOf(run: Pick<CustomerVoiceRun, 'stage'>) {
  const index = STAGES.findIndex((step) => step.stage === run.stage);
  const stage = STAGES[index];
  return stage ? { number: index + 1, label: stage.label } : null;
}

export const STAGE_COUNT = STAGES.length;

export const RUN_STATUS = {
  queued: { value: 'queued', label: 'Queued' },
  running: { value: 'running', label: 'Running' },
  succeeded: { value: 'completed', label: 'Complete' },
  failed: { value: 'failed', label: 'Failed' },
  cancelled: { value: 'cancelled', label: 'Cancelled' },
} as const satisfies Record<
  CustomerVoiceRun['status'],
  { value: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'; label: string }
>;

type Dated = Pick<CustomerVoiceRun, 'status' | 'created_at'>;

export function failedSince<R extends Dated>(
  runs: readonly R[],
  latest: Pick<CustomerVoiceRun, 'created_at'> | null,
): R | null {
  const settled = runs.find((run) => run.status !== 'queued' && run.status !== 'running');
  if (!settled || (settled.status !== 'failed' && settled.status !== 'cancelled')) return null;
  if (!latest) return settled;
  return Date.parse(settled.created_at) > Date.parse(latest.created_at) ? settled : null;
}
