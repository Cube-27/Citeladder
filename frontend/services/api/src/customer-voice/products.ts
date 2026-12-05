import { requestFeeMicrousd } from '../billing/ai-pricing.ts';
import { productMetrics } from '../commerce/products.ts';
import { policy } from '../config.ts';
import type { Database } from '../db/database.ts';
import type { ProjectScope as Scope } from '../projects/brand-profile.ts';
import type { ResearchClient } from '../projects/research-evidence.ts';
import { matchListing, parseListing, type ListingFigures } from './listings.ts';
import type { Spend } from './model.ts';
import { marketOf } from './plan.ts';
import { mentionsBrand } from './quotes.ts';
import { pooled } from '../lists.ts';

const cfg = policy.customer_voice.products;
const KEENABLE_FEE = requestFeeMicrousd('keenable') ?? 0;

export type ShelfProduct = { id: string; name: string; url: string; rank: number };
export type Channel = { kind: 'brand_site' | 'marketplace'; domain: string; name: string };
type Outcome =
  | { kind: 'listed'; url: string; figures: ListingFigures; fetchedAt: Date }
  | { kind: 'not_listed' }
  | { kind: 'unavailable' };
export type Listing = {
  product: ShelfProduct;
  channel: Channel;
  channelRank: number;
  outcome: Outcome;
};

export async function mostVisibleProducts(db: Database, scope: Scope): Promise<ShelfProduct[]> {
  const page = await productMetrics(db, scope, {
    source: 'catalog',
    category: null,
    windowDays: cfg.window_days,
    engine: null,
    promptSet: null,
    q: null,
    sort: 'visibility',
    cursor: null,
    limit: cfg.max_products,
  });
  return page.items
    .filter((item) => item.kind === 'owned' && item.appearances > 0)
    .map((item, rank) => ({ id: item.holder_id, name: item.name, url: item.url, rank }));
}

export function listingChannels(countryCode: string, ownDomain: string): Channel[] {
  return [
    { kind: 'brand_site', domain: ownDomain, name: ownDomain },
    ...marketOf(countryCode).marketplaces.map((market) => ({
      kind: 'marketplace' as const,
      ...market,
    })),
  ];
}

type Job = Pick<Listing, 'product' | 'channel' | 'channelRank'>;
type Context = { client: ResearchClient; brand: string; spend: Spend };

async function read(context: Context, url: string, onlyBrand: boolean): Promise<Outcome> {
  const page = await context.client.fetch(url, cfg.page_text_max_chars);
  context.spend.microusd += KEENABLE_FEE;
  if (onlyBrand && !mentionsBrand(page.text, context.brand)) return { kind: 'not_listed' };
  return { kind: 'listed', url, figures: parseListing(page.text), fetchedAt: new Date() };
}

async function outcomeOf(context: Context, job: Job): Promise<Outcome> {
  const { product, channel } = job;
  if (channel.kind === 'brand_site') return read(context, product.url, false);
  const query = cfg.query_template
    .replaceAll('{brand}', context.brand)
    .replaceAll('{product}', product.name);
  const hits = await context.client.search(query, channel.domain, {
    maximum: cfg.results_per_search,
  });
  context.spend.microusd += KEENABLE_FEE;
  const url = matchListing(hits, {
    brand: context.brand,
    product: product.name,
    domain: channel.domain,
  });
  return url ? read(context, url, true) : { kind: 'not_listed' };
}

export async function researchListings(
  client: ResearchClient,
  input: {
    products: readonly ShelfProduct[];
    channels: readonly Channel[];
    brand: string;
    spend: Spend;
    stopped: () => boolean;
    beforeCall: () => Promise<void>;
  },
): Promise<Listing[]> {
  const jobs = input.products.flatMap((product) =>
    input.channels.map((channel, channelRank) => ({ product, channel, channelRank })),
  );
  const context = { client, brand: input.brand, spend: input.spend };
  const outcomes = await pooled(
    jobs,
    async (job) => {
      await input.beforeCall();
      return outcomeOf(context, job);
    },
    { concurrency: policy.customer_voice.research_concurrency, done: input.stopped },
  );
  return jobs.map((job, index) => {
    const outcome = outcomes[index];
    return {
      ...job,
      outcome: outcome?.status === 'fulfilled' ? outcome.value : { kind: 'unavailable' },
    };
  });
}
