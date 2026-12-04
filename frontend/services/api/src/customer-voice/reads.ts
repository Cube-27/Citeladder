import {
  customerVoiceSourceSchema,
  type CustomerVoiceOverview,
  type CustomerVoicePeriod,
  type CustomerVoiceResults,
  type CustomerVoiceRuns,
  type CustomerVoiceSource,
} from '@citeladder/contracts/customer-voice';

import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { listGroups } from '../probes/objection-groups.ts';
import { latestObjectionScores } from '../probes/objections.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { succeededRuns } from './backing.ts';
import { productListings } from './listing-reads.ts';
import { praiseGroups } from './persist.ts';
import { monthsBefore } from './plan.ts';
import { normalised } from './quotes.ts';
import { runView, type RunRow } from './run-views.ts';
import { ACTIVE_RUN_STATUSES } from './runs.ts';
import { readSchedule } from './schedule.ts';

const cv = policy.customer_voice;
type Value = Extract<CustomerVoiceResults, { state: 'value' }>;
type Theme = Value['praise'][number];

export function runPages(db: Database, scope: Scope, runIds: readonly string[]) {
  return db
    .selectFrom('customer_voice_run_pages as rp')
    .innerJoin('customer_voice_pages as p', (join) =>
      join.onRef('p.id', '=', 'rp.page_id').onRef('p.workspace_id', '=', 'rp.workspace_id'),
    )
    .select([
      'rp.run_id',
      'p.id',
      'p.url',
      'p.title',
      'p.domain',
      'p.source_type',
      'p.published_at',
    ])
    .where('rp.workspace_id', '=', scope.workspaceId)
    .where('rp.project_id', '=', scope.projectId)
    .where('rp.run_id', 'in', [...runIds])
    .execute();
}

export function runMentions(db: Database, scope: Scope, runIds: readonly string[]) {
  return db
    .selectFrom('customer_voice_mentions')
    .select(['run_id', 'page_id', 'kind', 'objection_group_id', 'praise_group_id', 'quote', 'rank'])
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('run_id', 'in', [...runIds])
    .orderBy('rank')
    .orderBy('id')
    .execute();
}

type PageRow = Awaited<ReturnType<typeof runPages>>[number];
type MentionRow = Awaited<ReturnType<typeof runMentions>>[number];
export type ResultsFilter = {
  sources: readonly CustomerVoiceSource[] | null;
  period: CustomerVoicePeriod;
};

function periodStart(period: CustomerVoicePeriod, at: Date) {
  return period === 'all' ? null : monthsBefore(at, cv.period_months[period]);
}

function filtered(pages: readonly PageRow[], filter: ResultsFilter, at: Date) {
  const start = periodStart(filter.period, at);
  return pages.filter(
    (page) =>
      (!filter.sources || filter.sources.includes(sourceOf(page.source_type))) &&
      (!start || !page.published_at || page.published_at >= start),
  );
}

const sourceOf = (value: string): CustomerVoiceSource => customerVoiceSourceSchema.parse(value);

function mixOf(pages: readonly PageRow[]) {
  const counts = Map.groupBy(pages, (page) => sourceOf(page.source_type));
  return customerVoiceSourceSchema.options.flatMap((source_type) => {
    const pagesOfType = counts.get(source_type)?.length ?? 0;
    return pagesOfType ? [{ source_type, pages: pagesOfType }] : [];
  });
}

function trendOf(history: readonly number[], shares: readonly number[]): Theme['trend'] {
  const latest = shares.at(-1);
  if (latest === undefined || shares.length < 2) return 'unknown';
  if (history.slice(0, -1).every((count) => !count)) return 'new';
  const prior = shares.slice(0, -1);
  const delta = latest - prior.reduce((sum, share) => sum + share, 0) / prior.length;
  if (delta >= cv.trend_threshold_points) return 'rising';
  if (delta <= -cv.trend_threshold_points) return 'fading';
  return 'steady';
}

function themes(input: {
  groups: readonly { id: string; name: string }[];
  field: 'objection_group_id' | 'praise_group_id';
  latest: RunRow;
  runs: readonly RunRow[];
  pages: readonly PageRow[];
  mentions: readonly MentionRow[];
}): Theme[] {
  const { latest } = input;
  const ordered = input.runs.toReversed();
  const pageById = new Map(input.pages.map((page) => [`${page.run_id}:${page.id}`, page]));
  const readIn = Map.groupBy(input.pages, (page) => page.run_id);
  const byGroup = Map.groupBy(input.mentions, (mention) => mention[input.field]);
  return input.groups
    .flatMap((group) => {
      const own = byGroup.get(group.id) ?? [];
      const byRun = Map.groupBy(own, (mention) => mention.run_id);
      const pagesIn = (runId: string) =>
        new Set((byRun.get(runId) ?? []).map((mention) => mention.page_id));
      const latestPages = pagesIn(latest.id);
      const counts = ordered.flatMap((run) => {
        const read = readIn.get(run.id)?.length ?? 0;
        const pages = run.id === latest.id ? latestPages.size : pagesIn(run.id).size;
        return read ? [{ pages, read }] : [];
      });
      const shares = counts.map((count) => (count.pages / count.read) * 100);
      const current = [...latestPages].flatMap((id) => pageById.get(`${latest.id}:${id}`) ?? []);
      if (!current.length) return [];
      const seen = new Set<string>();
      const quotes = (byRun.get(latest.id) ?? [])
        .flatMap((mention) => {
          const page = pageById.get(`${latest.id}:${mention.page_id}`);
          const key = normalised(mention.quote);
          if (!page || seen.has(key)) return [];
          seen.add(key);
          return [
            {
              text: mention.quote,
              source_type: sourceOf(page.source_type),
              domain: page.domain,
              url: page.url,
              published_at: page.published_at?.toISOString() ?? null,
            },
          ];
        })
        .slice(0, cv.max_quotes_per_group);
      return [
        {
          id: group.id,
          name: group.name,
          pages: current.length,
          source_mix: mixOf(current),
          trend: trendOf(
            counts.map((count) => count.pages),
            shares,
          ),
          quotes,
        },
      ];
    })
    .sort((a, b) => b.pages - a.pages || a.name.localeCompare(b.name));
}

function phrasesOf(mentions: readonly MentionRow[]) {
  const byText = Map.groupBy(
    mentions.filter((mention) => mention.kind === 'phrase'),
    (mention) => normalised(mention.quote),
  );
  return [...byText.values()]
    .flatMap(([first, ...rest]) =>
      first
        ? [{ text: first.quote, pages: new Set([first, ...rest].map((m) => m.page_id)).size }]
        : [],
    )
    .sort((a, b) => b.pages - a.pages || a.text.localeCompare(b.text))
    .slice(0, cv.max_phrases);
}

function sourcesOf(pages: readonly PageRow[], mentions: readonly MentionRow[]) {
  return [...Map.groupBy(pages, (page) => page.domain)]
    .flatMap(([domain, rows]) => {
      const [first] = rows;
      if (!first) return [];
      const ids = new Set(rows.map((row) => row.id));
      const themesUsing = new Set(
        mentions.flatMap((mention) => {
          const group = mention.objection_group_id ?? mention.praise_group_id;
          return ids.has(mention.page_id) && group ? [group] : [];
        }),
      );
      const dated = rows.flatMap((row) => (row.published_at ? [row.published_at.getTime()] : []));
      return [
        {
          domain,
          source_type: sourceOf(first.source_type),
          pages: rows.length,
          themes: themesUsing.size,
          latest_published_at: dated.length ? new Date(Math.max(...dated)).toISOString() : null,
          urls: rows
            .toSorted(
              (a, b) =>
                (b.published_at?.getTime() ?? 0) - (a.published_at?.getTime() ?? 0) ||
                a.url.localeCompare(b.url),
            )
            .map((row) => ({
              url: row.url,
              title: row.title,
              published_at: row.published_at?.toISOString() ?? null,
            })),
        },
      ];
    })
    .sort((a, b) => b.pages - a.pages || a.domain.localeCompare(b.domain))
    .slice(0, cv.max_sources);
}

async function results(
  db: Database,
  scope: Scope,
  filter: ResultsFilter,
): Promise<CustomerVoiceResults> {
  const runs = await succeededRuns(db, scope, cv.history_runs);
  const latest = runs[0];
  if (!latest) return { state: 'none' };
  const ids = runs.map((run) => run.id);
  const [allPages, allMentions, objectionGroups, praise, ai, products] = await Promise.all([
    runPages(db, scope, ids),
    runMentions(db, scope, ids),
    listGroups(db, scope),
    listGroups(db, praiseGroups(scope)),
    latestObjectionScores(db, scope),
    productListings(db, scope, latest.id),
  ]);
  const pages = filtered(allPages, filter, new Date());
  const kept = new Set(pages.map((page) => page.id));
  const mentions = allMentions.filter((mention) => kept.has(mention.page_id));
  const latestPages = pages.filter((page) => page.run_id === latest.id);
  const latestMentions = mentions.filter((mention) => mention.run_id === latest.id);
  const shared = { latest, runs, pages, mentions };
  const objections = themes({
    ...shared,
    groups: objectionGroups,
    field: 'objection_group_id',
  }).map((theme) => ({ ...theme, ai_score: ai?.scoreOf(theme.id) ?? null }));
  return {
    state: 'value',
    run: runView(latest),
    figures: {
      pages: { total: latestPages.length, by_type: mixOf(latestPages) },
      objections: {
        found: objections.length,
        rising: objections.filter((theme) => theme.trend === 'rising').length,
      },
      ai_raised: {
        raised: objections.filter((theme) => theme.ai_score !== null).length,
        of: objections.length,
        probe_created_at: ai?.createdAt ?? null,
      },
      quotes: { verified: latest.quotes_verified, total: latest.quotes_total },
    },
    objections,
    praise: themes({ ...shared, groups: praise, field: 'praise_group_id' }),
    phrases: phrasesOf(latestMentions),
    sources: sourcesOf(latestPages, latestMentions),
    products,
  };
}

function activeRun(db: Database, scope: Scope) {
  return db
    .selectFrom('customer_voice_runs')
    .selectAll()
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('status', 'in', ACTIVE_RUN_STATUSES)
    .executeTakeFirst();
}

const ALL_RESULTS: ResultsFilter = { sources: null, period: 'all' };

export async function customerVoiceOverview(
  db: Database,
  scope: Scope,
  filter: ResultsFilter = ALL_RESULTS,
): Promise<CustomerVoiceOverview> {
  const [active, schedule, value] = await Promise.all([
    activeRun(db, scope),
    readSchedule(db, scope),
    results(db, scope, filter),
  ]);
  return { active: active ? runView(active) : null, schedule, results: value };
}

export async function customerVoiceRuns(db: Database, scope: Scope): Promise<CustomerVoiceRuns> {
  const [rows, schedule] = await Promise.all([
    db
      .selectFrom('customer_voice_runs')
      .selectAll()
      .where('workspace_id', '=', scope.workspaceId)
      .where('project_id', '=', scope.projectId)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(cv.max_runs)
      .execute(),
    readSchedule(db, scope),
  ]);
  return { runs: rows.map(runView), schedule };
}
