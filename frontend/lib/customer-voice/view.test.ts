import { describe, expect, it } from 'vitest';

import { failedSince, groupsOf, pagesByTypeLine, sourcesOf, stageSteps, trendView } from './view';

describe('trendView', () => {
  it.each([
    ['rising', 'objection', { label: 'Rising', direction: 'up', tone: 'negative' }],
    ['rising', 'praise', { label: 'Rising', direction: 'up', tone: 'positive' }],
    ['fading', 'objection', { label: 'Fading', direction: 'down', tone: 'positive' }],
    ['fading', 'praise', { label: 'Fading', direction: 'down', tone: 'negative' }],
    ['steady', 'objection', { label: 'Steady', direction: 'flat', tone: 'ink-2' }],
    ['new', 'praise', { label: 'New', direction: 'new', tone: 'ink-2' }],
  ] as const)('reads %s for %s', (trend, kind, view) => {
    expect(trendView(trend, kind)).toEqual({ kind: 'known', ...view });
  });

  it('keeps an unknown trend apart from steady', () => {
    expect(trendView('unknown', 'objection')).toEqual({ kind: 'unknown' });
  });
});

describe('stageSteps', () => {
  it('marks earlier stages done and the current one running', () => {
    expect(stageSteps({ stage: 'grouping' }).map((step) => step.status)).toEqual([
      'done',
      'done',
      'running',
      'pending',
    ]);
  });

  it('leaves every stage pending while queued', () => {
    expect(stageSteps({ stage: null }).map((step) => step.status)).toEqual([
      'pending',
      'pending',
      'pending',
      'pending',
    ]);
  });
});

const run = (
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled',
  created_at: string,
) => ({
  status,
  created_at,
});

describe('failedSince', () => {
  const latest = { created_at: '2026-11-10T00:00:00Z' };

  it('returns a failed run newer than the shown results, skipping the active one', () => {
    const failed = run('failed', '2026-11-20T00:00:00Z');
    expect(failedSince([run('running', '2026-11-21T00:00:00Z'), failed], latest)).toBe(failed);
  });

  it('ignores a failure older than the shown results', () => {
    expect(failedSince([run('failed', '2026-11-01T00:00:00Z')], latest)).toBeNull();
  });

  it('ignores a newer success and reports a cancelled run when nothing succeeded yet', () => {
    expect(failedSince([run('succeeded', '2026-11-20T00:00:00Z')], latest)).toBeNull();
    const cancelled = run('cancelled', '2026-11-01T00:00:00Z');
    expect(failedSince([cancelled], null)).toBe(cancelled);
  });
});

describe('source groups', () => {
  it('folds social and video into one group and back', () => {
    expect(groupsOf(['video', 'review_site'])).toEqual(['review', 'social']);
    expect(sourcesOf(['social', 'forum'])).toEqual(['forum', 'social', 'video']);
  });

  it('lists pages by type, largest first, dropping zeros', () => {
    expect(
      pagesByTypeLine([
        { source_type: 'forum', pages: 12 },
        { source_type: 'reddit', pages: 0 },
        { source_type: 'review_site', pages: 31 },
        { source_type: 'blog', pages: 1 },
      ]),
    ).toBe('31 reviews · 12 forums · 1 blog');
  });
});
