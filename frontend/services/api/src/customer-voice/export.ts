import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import { assertExportBound } from '../http/table-export.ts';
import { listGroups } from '../probes/objection-groups.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import { succeededRuns } from './backing.ts';
import { praiseGroups } from './persist.ts';
import { runMentions, runPages } from './reads.ts';

export const CUSTOMER_VOICE_EXPORT_COLUMNS = [
  'kind',
  'theme',
  'quote',
  'source_type',
  'domain',
  'url',
  'published_at',
] as const;

export async function customerVoiceExportRows(db: Database, scope: Scope) {
  const [run] = await succeededRuns(db, scope, 1);
  if (!run) return [];
  const [pages, mentions, objections, praise] = await Promise.all([
    runPages(db, scope, [run.id]),
    runMentions(db, scope, [run.id]),
    listGroups(db, scope),
    listGroups(db, praiseGroups(scope)),
  ]);
  assertExportBound(
    mentions.length,
    policy.customer_voice.export_max_rows,
    'this run holds more quotes than one file holds; open them from the tabs',
  );
  const pageOf = new Map(pages.map((page) => [page.id, page]));
  const names = new Map([...objections, ...praise].map((group) => [group.id, group.name]));
  return mentions.flatMap((mention) => {
    const page = pageOf.get(mention.page_id);
    if (!page) return [];
    const group = mention.objection_group_id ?? mention.praise_group_id;
    return [
      {
        kind: mention.kind,
        theme: group ? (names.get(group) ?? '') : '',
        quote: mention.quote,
        source_type: page.source_type,
        domain: page.domain,
        url: page.url,
        published_at: page.published_at?.toISOString().slice(0, 10) ?? '',
      },
    ];
  });
}
