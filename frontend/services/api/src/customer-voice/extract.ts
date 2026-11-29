import { z } from 'zod';

import { policy } from '../config.ts';
import type { ModelGateway } from '../models/gateway.ts';
import { mapObjections, type GroupRef } from '../probes/label-model.ts';
import { askModel, type Spend } from './model.ts';
import { verifiedQuote } from './quotes.ts';
import type { ReadPage } from './research.ts';

const cv = policy.customer_voice;
type Named = { id: string; name: string };

const point = z.object({ group: z.string(), quote: z.string().default('') });
const extractionOutput = z.object({
  pages: z.array(
    z.object({
      page: z.int().positive(),
      objections: z.array(point).default([]),
      praise: z.array(point).default([]),
      phrases: z.array(z.string()).default([]),
    }),
  ),
});
type Extraction = z.infer<typeof extractionOutput>;

export type Mention =
  | { kind: 'objection' | 'praise'; urlHash: string; group: GroupRef; quote: string; rank: number }
  | { kind: 'phrase'; urlHash: string; group: null; quote: string; rank: number };

function render(template: string, slots: Record<string, string>) {
  return template.replaceAll(/\{[a-z_]+\}/gu, (slot) => slots[slot] ?? slot);
}

const quoted = (names: readonly string[]) =>
  names.map((name) => `"${name}"`).join(', ') || '(none yet)';

function extractionRequest(input: {
  brand: string;
  objections: readonly string[];
  praise: readonly string[];
  pages: readonly ReadPage[];
}) {
  return render(cv.extract_template, {
    '{brand}': input.brand,
    '{groups}': quoted(input.objections),
    '{praise}': quoted(input.praise),
    '{quote_max}': String(cv.quote_max_chars),
    '{max_items}': String(cv.max_mentions_per_page),
    '{max_phrases}': String(cv.max_phrases_per_page),
    '{pages}': input.pages
      .map(
        (page, index) =>
          `Page ${index + 1}: ${page.url}\n${page.text.slice(0, cv.page_text_max_chars)}`,
      )
      .join('\n\n'),
  });
}

type GroupState = { groups: readonly Named[]; named: string[] };

function mapGroups(
  output: Extraction,
  pages: readonly ReadPage[],
  input: { field: 'objections' | 'praise'; state: GroupState },
) {
  const answers = pages.map((page) => ({ taskId: page.urlHash, text: page.key }));
  const mapped = mapObjections(
    {
      answers: output.pages.map((row) => ({ answer: row.page, reasons: row[input.field] })),
    },
    answers,
    {
      groups: input.state.groups,
      named: input.state.named,
      maxItems: cv.max_mentions_per_page,
      maxNewGroups: cv.max_new_groups_per_run,
      nameMaxChars: policy.probes.group_name_max_chars,
    },
  );
  input.state.named = mapped.newGroups;
  return mapped.items;
}

function mentionsOf(
  output: Extraction,
  pages: readonly ReadPage[],
  state: { objections: GroupState; praise: GroupState },
) {
  const byHash = new Map(pages.map((page) => [page.urlHash, page]));
  const candidates: Mention[] = [
    ...mapGroups(output, pages, { field: 'objections', state: state.objections }).map((item) => ({
      kind: 'objection' as const,
      urlHash: item.taskId,
      group: item.group,
      quote: item.quote,
      rank: item.rank,
    })),
    ...mapGroups(output, pages, { field: 'praise', state: state.praise }).map((item) => ({
      kind: 'praise' as const,
      urlHash: item.taskId,
      group: item.group,
      quote: item.quote,
      rank: item.rank,
    })),
    ...output.pages.flatMap((row) => {
      const page = pages[row.page - 1];
      if (!page) return [];
      return row.phrases.slice(0, cv.max_phrases_per_page).map((phrase, rank) => ({
        kind: 'phrase' as const,
        urlHash: page.urlHash,
        group: null,
        quote: phrase,
        rank,
      }));
    }),
  ];
  const kept = candidates.flatMap((mention) => {
    const page = byHash.get(mention.urlHash);
    const quote = page ? verifiedQuote(mention.quote, page.key) : null;
    return quote ? [{ ...mention, quote }] : [];
  });
  return { kept, total: candidates.length };
}

export async function extractMentions(
  gateway: ModelGateway,
  input: {
    brand: string;
    pages: readonly ReadPage[];
    objectionGroups: readonly Named[];
    praiseGroups: readonly Named[];
    spend: Spend;
    beforeCall: () => Promise<void>;
  },
) {
  const state: { objections: GroupState; praise: GroupState } = {
    objections: { groups: input.objectionGroups, named: [] },
    praise: { groups: input.praiseGroups, named: [] },
  };
  const mentions: Mention[] = [];
  let total = 0;
  let batches = 0;
  let answered = 0;
  for (let start = 0; start < input.pages.length; start += cv.pages_per_extraction) {
    const pages = input.pages.slice(start, start + cv.pages_per_extraction);
    batches++;
    await input.beforeCall(); // NOSONAR
    const request = extractionRequest({
      brand: input.brand,
      objections: [...input.objectionGroups.map((group) => group.name), ...state.objections.named],
      praise: [...input.praiseGroups.map((group) => group.name), ...state.praise.named],
      pages,
    });
    const output = await askModel(gateway, input.spend, {
      user: request,
      schema: extractionOutput,
    }); // NOSONAR
    if (!output) continue;
    answered++;
    const found = mentionsOf(output, pages, state);
    mentions.push(...found.kept);
    total += found.total;
  }
  return {
    mentions,
    total,
    unanswered: batches > 0 && answered === 0,
    newObjectionGroups: state.objections.named,
    newPraiseGroups: state.praise.named,
  };
}
