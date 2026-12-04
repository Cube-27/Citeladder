import {
  customerVoiceSourceSchema,
  type CustomerVoiceSites,
  type CustomerVoiceSource,
} from '@citeladder/contracts/customer-voice';
import { z } from 'zod';

import { requestFeeMicrousd } from '../billing/ai-pricing.ts';
import { policy } from '../config.ts';
import { hash } from '../crypto-text.ts';
import { getLogger } from '../logging.ts';
import type { ModelGateway } from '../models/gateway.ts';
import type { ResearchClient } from '../projects/research-evidence.ts';
import { publicUrl } from '../safe-fetch.ts';
import { askModel, type Spend } from './model.ts';
import { covers, hostOf, tableType, type PlannedQuery } from './plan.ts';
import { mentionsBrand, normalised } from './quotes.ts';

const cv = policy.customer_voice;
const logger = getLogger('app.customer_voice.research');
const KEENABLE_FEE = requestFeeMicrousd('keenable') ?? 0;

export type Candidate = {
  url: string;
  urlHash: string;
  domain: string;
  title: string;
  publishedAt: string;
};
type Typed = Candidate & {
  sourceType: CustomerVoiceSource;
  classification: 'domain_table' | 'model';
};
export type ReadPage = Typed & { text: string; key: string; charCount: number };

function settled<Result>(work: Promise<Result>): Promise<PromiseSettledResult<Result>> {
  return work.then(
    (value) => ({ status: 'fulfilled' as const, value }),
    (reason: unknown) => ({ status: 'rejected' as const, reason }),
  );
}

export async function pooled<Item, Result>(
  items: readonly Item[],
  work: (item: Item) => Promise<Result>,
  done: () => boolean = () => false,
): Promise<(PromiseSettledResult<Result> | undefined)[]> {
  const results: (PromiseSettledResult<Result> | undefined)[] = Array.from({
    length: items.length,
  });
  const queue = items.entries();
  const lane = async () => {
    while (!done()) {
      const next = queue.next();
      if (next.done) return;
      const [index, item] = next.value;
      results[index] = await settled(work(item)); // NOSONAR
    }
  };
  await Promise.all(Array.from({ length: Math.min(cv.research_concurrency, items.length) }, lane));
  return results;
}

type SearchHit = Awaited<ReturnType<ResearchClient['search']>>[number];

function candidateOf(
  result: SearchHit,
  site: { ownDomain: string; brand: string },
): Candidate | null {
  if (!mentionsBrand(`${result.title} ${result.url} ${result.text}`, site.brand)) return null;
  try {
    const canonical = publicUrl(result.url);
    canonical.hash = '';
    const domain = hostOf(result.url);
    if (covers(domain, site.ownDomain)) return null;
    return {
      url: result.url,
      urlHash: hash(canonical.href),
      domain,
      title: result.title,
      publishedAt: result.published_at,
    };
  } catch {
    return null;
  }
}

const before = (candidate: Candidate, since: Date) =>
  Boolean(candidate.publishedAt) && new Date(candidate.publishedAt) < since;

export async function searchCandidates(
  client: ResearchClient,
  input: {
    queries: readonly PlannedQuery[];
    perSearch: number;
    since: Date;
    ownDomain: string;
    brand: string;
    spend: Spend;
  },
) {
  const limits = { maximum: input.perSearch, publishedAfter: input.since.toISOString() };
  const outcomes = await pooled(input.queries, (planned) =>
    client.search(planned.query, planned.site, limits),
  );
  const succeeded = outcomes.filter((outcome) => outcome?.status === 'fulfilled');
  input.spend.microusd += succeeded.length * KEENABLE_FEE;
  if (succeeded.length < outcomes.length)
    logger.warning('customer_voice.search_failed', {
      failed: outcomes.length - succeeded.length,
      attempted: outcomes.length,
    });
  const seen = new Set<string>();
  const candidates = succeeded
    .flatMap((outcome) => outcome.value)
    .flatMap((result) => {
      const candidate = candidateOf(result, input);
      if (!candidate || seen.has(candidate.urlHash) || before(candidate, input.since)) return [];
      seen.add(candidate.urlHash);
      return [candidate];
    });
  return { candidates, searches: succeeded.length, failed: succeeded.length === 0 };
}

const classified = z.object({
  domains: z.array(
    z.object({
      domain: z.string(),
      type: z.union([customerVoiceSourceSchema, z.literal('other')]),
    }),
  ),
});

export async function typeCandidates(
  gateway: ModelGateway,
  input: {
    candidates: readonly Candidate[];
    sites: CustomerVoiceSites;
    sources: readonly CustomerVoiceSource[];
    spend: Spend;
  },
): Promise<Typed[]> {
  const known = new Map<string, Pick<Typed, 'sourceType' | 'classification'> | null>();
  for (const { domain } of input.candidates) {
    const type = tableType(domain, input.sites);
    if (type) known.set(domain, { sourceType: type, classification: 'domain_table' });
  }
  const unknown = [...new Set(input.candidates.map((candidate) => candidate.domain))].filter(
    (domain) => !known.has(domain),
  );
  const size = cv.classify_batch_size;
  const batches = Array.from({ length: Math.ceil(unknown.length / size) }, (_, index) =>
    unknown.slice(index * size, (index + 1) * size),
  );
  const typed = await Promise.all(
    batches.map(async (batch) => {
      const value = await askModel(gateway, input.spend, {
        user: cv.classify_template.replace('{domains}', batch.join('\n')),
        schema: classified,
      });
      const answered = new Map(
        (value?.domains ?? []).map((row) => [row.domain.toLowerCase(), row.type]),
      );
      return batch.map((domain) => {
        const type = answered.get(domain);
        return [
          domain,
          type && type !== 'other' ? { sourceType: type, classification: 'model' as const } : null,
        ] as const;
      });
    }),
  );
  for (const [domain, type] of typed.flat()) known.set(domain, type);
  const wanted = new Set(input.sources);
  return input.candidates.flatMap((candidate) => {
    const type = known.get(candidate.domain);
    return type && wanted.has(type.sourceType) ? [{ ...candidate, ...type }] : [];
  });
}

export async function readPages(
  client: ResearchClient,
  input: { pages: readonly Typed[]; brand: string; limit: number; spend: Spend },
): Promise<ReadPage[]> {
  let claimed = 0;
  const outcomes = await pooled(
    input.pages,
    async (page) => {
      claimed++;
      try {
        const fetched = await client.fetch(page.url, cv.page_text_max_chars);
        input.spend.microusd += KEENABLE_FEE;
        if (!mentionsBrand(fetched.text, input.brand)) throw new Error('page_off_brand');
        return fetched;
      } catch (error) {
        claimed--;
        throw error;
      }
    },
    () => claimed >= input.limit,
  );
  return input.pages.flatMap((page, index) => {
    const outcome = outcomes[index];
    if (outcome?.status !== 'fulfilled') return [];
    const text = outcome.value.text;
    return [
      {
        ...page,
        title: (outcome.value.title || page.title).slice(0, 512),
        publishedAt: outcome.value.published_at || page.publishedAt,
        text,
        key: normalised(text),
        charCount: text.length,
      },
    ];
  });
}
