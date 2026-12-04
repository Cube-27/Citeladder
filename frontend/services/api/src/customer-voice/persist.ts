import { randomUUID } from 'node:crypto';

import type { Database } from '../db/database.ts';
import { listGroups, saveGroups } from '../probes/objection-groups.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { idsByName, nameKey } from '../projects/themes.ts';
import type { Mention } from './extract.ts';
import { insertMentions, type MentionRow } from './mentions.ts';
import type { Listing } from './products.ts';
import type { ReadPage } from './research.ts';
import { ACTIVE_RUN_STATUSES, endRun, lockRun, type reusablePages } from './runs.ts';

type Reused = Awaited<ReturnType<typeof reusablePages>>;

export const praiseGroups = (scope: Scope) => ({
  ...scope,
  table: 'customer_voice_praise_groups' as const,
});

async function savePraiseGroups(
  db: Database,
  scope: Scope & { at: Date },
  names: readonly string[],
) {
  if (names.length)
    await db
      .insertInto('customer_voice_praise_groups')
      .values(
        names.map((name) => ({
          id: randomUUID(),
          workspace_id: scope.workspaceId,
          project_id: scope.projectId,
          name,
          created_at: scope.at,
          updated_at: scope.at,
        })),
      )
      .onConflict((conflict) => conflict.doNothing())
      .execute();
  return idsByName(await listGroups(db, praiseGroups(scope)));
}

async function reusedMentions(db: Database, scope: Scope, pageIds: readonly string[]) {
  if (!pageIds.length) return [];
  const rows = await db
    .selectFrom('customer_voice_mentions as m')
    .innerJoin('customer_voice_runs as r', (join) =>
      join.onRef('r.id', '=', 'm.run_id').onRef('r.workspace_id', '=', 'm.workspace_id'),
    )
    .select(['m.page_id', 'm.run_id', 'm.kind', 'm.objection_group_id', 'm.praise_group_id'])
    .select(['m.quote', 'm.rank'])
    .where('m.workspace_id', '=', scope.workspaceId)
    .where('m.project_id', '=', scope.projectId)
    .where('m.page_id', 'in', [...pageIds])
    .where('r.status', '=', 'succeeded')
    .orderBy('r.created_at', 'desc')
    .orderBy('m.rank')
    .execute();
  const source = new Map<string, string>();
  return rows.filter((row) => {
    const run = source.get(row.page_id) ?? row.run_id;
    source.set(row.page_id, run);
    return run === row.run_id;
  });
}

type RunResult = {
  searches: number;
  reused: Reused;
  pages: readonly ReadPage[];
  mentions: readonly Mention[];
  quotesTotal: number;
  newObjectionGroups: readonly string[];
  newPraiseGroups: readonly string[];
  listings: readonly Listing[];
  model: { provider: string; model: string };
};

function listingRows(scope: Scope & { runId: string; at: Date }, listings: readonly Listing[]) {
  return listings.map(({ product, channel, channelRank, outcome }) => {
    const listed = outcome.kind === 'listed' ? outcome : null;
    return {
      id: randomUUID(),
      workspace_id: scope.workspaceId,
      project_id: scope.projectId,
      run_id: scope.runId,
      product_id: product.id,
      product_name: product.name.slice(0, 512),
      product_url: product.url.slice(0, 2048),
      product_rank: product.rank,
      channel_kind: channel.kind,
      channel_domain: channel.domain.slice(0, 255),
      channel_name: channel.name.slice(0, 255),
      channel_rank: channelRank,
      outcome: outcome.kind,
      url: listed?.url.slice(0, 2048) ?? null,
      review_count: listed?.figures.reviewCount ?? null,
      rating: listed?.figures.rating ?? null,
      evidence: listed?.figures.evidence ?? '',
      fetched_at: listed?.fetchedAt ?? null,
      created_at: scope.at,
    };
  });
}

function usedNames(
  mentions: readonly Mention[],
  kind: 'objection' | 'praise',
  names: readonly string[],
) {
  const used = new Set(
    mentions.flatMap((mention) =>
      mention.kind === kind && mention.group.kind === 'new' ? [nameKey(mention.group.name)] : [],
    ),
  );
  return names.filter((name) => used.has(nameKey(name)));
}

export function persistRun(scope: Scope & { runId: string }, result: RunResult) {
  return async (trx: Database) => {
    const run = await lockRun(trx, scope, scope.runId);
    if (!run || !ACTIVE_RUN_STATUSES.includes(run.status)) return;
    const at = new Date();
    const pageRows = result.pages.map((page) => ({
      id: randomUUID(),
      workspace_id: scope.workspaceId,
      project_id: scope.projectId,
      run_id: run.id,
      url: page.url.slice(0, 2048),
      url_hash: page.urlHash,
      domain: page.domain.slice(0, 255),
      source_type: page.sourceType,
      classification: page.classification,
      title: page.title.slice(0, 512),
      published_at: publishedAt(page.publishedAt),
      char_count: page.charCount,
      fetched_at: at,
    }));
    if (pageRows.length) await trx.insertInto('customer_voice_pages').values(pageRows).execute();
    const runPages = [
      ...pageRows.map((page) => ({ page_id: page.id, reused: false })),
      ...result.reused.map((page) => ({ page_id: page.id, reused: true })),
    ].map((row) => ({
      ...row,
      workspace_id: scope.workspaceId,
      project_id: scope.projectId,
      run_id: run.id,
    }));
    if (runPages.length)
      await trx.insertInto('customer_voice_run_pages').values(runPages).execute();
    const listings = listingRows({ ...scope, runId: run.id, at }, result.listings);
    if (listings.length)
      await trx.insertInto('customer_voice_product_listings').values(listings).execute();
    const before = new Set((await listGroups(trx, scope)).map((group) => group.id));
    const [objectionIds, praiseIds, copied] = await Promise.all([
      saveGroups(
        trx,
        scope,
        usedNames(result.mentions, 'objection', result.newObjectionGroups),
        at,
      ),
      savePraiseGroups(
        trx,
        { ...scope, at },
        usedNames(result.mentions, 'praise', result.newPraiseGroups),
      ),
      reusedMentions(
        trx,
        scope,
        result.reused.map((page) => page.id),
      ),
    ]);
    const pageOf = new Map(pageRows.map((page) => [page.url_hash, page.id]));
    const base = {
      workspace_id: scope.workspaceId,
      project_id: scope.projectId,
      run_id: run.id,
      created_at: at,
    };
    const fresh = result.mentions.flatMap((mention): MentionRow[] => {
      const pageId = pageOf.get(mention.urlHash);
      if (!pageId) return [];
      const row = {
        ...base,
        id: randomUUID(),
        page_id: pageId,
        quote: mention.quote,
        rank: mention.rank,
      };
      if (mention.kind === 'phrase')
        return [{ ...row, kind: 'phrase', objection_group_id: null, praise_group_id: null }];
      const ids = mention.kind === 'objection' ? objectionIds : praiseIds;
      const group =
        mention.group.kind === 'existing' ? mention.group.id : ids.get(nameKey(mention.group.name));
      if (!group) return [];
      return [
        {
          ...row,
          kind: mention.kind,
          objection_group_id: mention.kind === 'objection' ? group : null,
          praise_group_id: mention.kind === 'praise' ? group : null,
        },
      ];
    });
    const rows = [
      ...fresh,
      ...copied.map((row) => ({ ...base, ...row, run_id: run.id, id: randomUUID() })),
    ];
    await insertMentions(trx, rows);
    const objections = new Set(
      rows.flatMap((row) => (row.objection_group_id ? [row.objection_group_id] : [])),
    );
    await endRun(trx, run, {
      status: 'succeeded',
      errorCode: null,
      at,
      results: {
        searches: result.searches,
        pages_read: pageRows.length + result.reused.length,
        pages_reused: result.reused.length,
        objections: objections.size,
        new_objections: [...objections].filter((id) => !before.has(id)).length,
        quotes_total: result.quotesTotal + copied.length,
        quotes_verified: rows.length,
        model_provider: result.model.provider.slice(0, 64),
        model: result.model.model.slice(0, 255),
      },
    });
  };
}

function publishedAt(value: string) {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}
