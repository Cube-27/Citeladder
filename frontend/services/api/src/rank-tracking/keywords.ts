import { randomUUID } from 'node:crypto';

import type {
  RankKeywordsAdded,
  RankKeywordsAddRequest,
  RankKeywordsImportRequest,
} from '@citeladder/contracts/rank-tracking';
import { parse } from 'csv-parse/sync';

import { casefold } from '../casefold.ts';
import { policy } from '../config.ts';
import { inTransaction, type Database } from '../db/database.ts';
import { fitsIndexKey } from '../db/index-key.ts';
import { ApiError, notFound } from '../errors.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { resolveMarkets } from '../projects/markets.ts';

const rt = policy.rank_tracking;

export const keywordKey = (keyword: string) =>
  casefold(keyword.split(/\s+/u).filter(Boolean).join(' '));

export function rankKeywords(db: Database, scope: Scope) {
  return db
    .selectFrom('rank_keywords')
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId);
}

export function csvKeywords(csv: string): string[] {
  let rows: unknown;
  try {
    rows = parse(csv, { relax_column_count: true, skip_empty_lines: true, trim: true, bom: true });
  } catch {
    throw new ApiError(422, 'The file is not a readable CSV', { code: 'rank_csv_invalid' });
  }
  const cells = Array.isArray(rows)
    ? rows.flatMap((row) => (Array.isArray(row) && typeof row[0] === 'string' ? [row[0]] : []))
    : [];
  const [first, ...rest] = cells;
  const body = first !== undefined && casefold(first) === casefold(rt.csv_header) ? rest : cells;
  return body.map((cell) => cell.trim()).filter(Boolean);
}

export function addKeywords(
  db: Database,
  scope: Scope,
  input: RankKeywordsAddRequest & { userId: string | null; at?: Date },
): Promise<RankKeywordsAdded> {
  return inTransaction(db, async (trx) => {
    const at = input.at ?? new Date();
    const project = await trx
      .selectFrom('projects')
      .select('id')
      .where('workspace_id', '=', scope.workspaceId)
      .where('id', '=', scope.projectId)
      .forNoKeyUpdate()
      .executeTakeFirst();
    if (!project) throw notFound('Project');
    await resolveMarkets(trx, scope, [input.market_id]);
    const existingRows = await rankKeywords(trx, scope)
      .select(['keyword_key', 'market_id', 'device'])
      .execute();
    const existingKeys = new Set(
      existingRows
        .filter((row) => row.market_id === input.market_id && row.device === input.device)
        .map((row) => row.keyword_key),
    );
    let room = rt.max_keywords - existingRows.length;
    const rejected: RankKeywordsAdded['rejected'] = [];
    const seen = new Set<string>();
    const rows = [];
    let existing = 0;
    for (const raw of input.keywords) {
      const keyword = raw.trim().split(/\s+/u).join(' ');
      const key = keywordKey(keyword);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (existingKeys.has(key)) existing++;
      else if (Array.from(keyword).length > rt.keyword_max_chars || !fitsIndexKey(key))
        rejected.push({ keyword, reason: 'too_long' });
      else if (room <= 0) rejected.push({ keyword, reason: 'limit' });
      else {
        room--;
        rows.push({
          id: randomUUID(),
          workspace_id: scope.workspaceId,
          project_id: scope.projectId,
          keyword,
          keyword_key: key,
          market_id: input.market_id,
          device: input.device,
          created_by_user_id: input.userId,
          created_at: at,
        });
      }
    }
    const inserted = rows.length
      ? await trx
          .insertInto('rank_keywords')
          .values(rows)
          .onConflict((conflict) => conflict.doNothing())
          .returning('id')
          .execute()
      : [];
    return {
      added: inserted.length,
      existing: existing + rows.length - inserted.length,
      rejected,
    };
  });
}

export async function importKeywords(
  db: Database,
  scope: Scope,
  input: RankKeywordsImportRequest & { userId: string | null },
) {
  const keywords = csvKeywords(input.csv);
  if (!keywords.length)
    throw new ApiError(422, 'The file has no keywords', { code: 'rank_csv_empty' });
  return addKeywords(db, scope, { ...input, keywords });
}

export async function deleteKeyword(db: Database, scope: Scope, keywordId: string) {
  const deleted = await db
    .deleteFrom('rank_keywords')
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('id', '=', keywordId)
    .executeTakeFirst();
  if (deleted.numDeletedRows === 0n) throw notFound('Keyword');
}
