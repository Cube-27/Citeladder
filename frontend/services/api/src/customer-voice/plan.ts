import type {
  CustomerVoiceDepth,
  CustomerVoiceSiteKind,
  CustomerVoiceSites,
  CustomerVoiceSource,
} from '@citeladder/contracts/customer-voice';

import {
  costCredits,
  modelPrice,
  requestFeeMicrousd,
  reservationCredits,
} from '../billing/ai-pricing.ts';
import { policy } from '../config.ts';
import { ApiError } from '../errors.ts';
import { callOutputCap } from '../models/http.ts';

const cv = policy.customer_voice;

export type PlannedQuery = { query: string; site: string | null; sourceType: CustomerVoiceSource };
type Market = (typeof cv.markets)[string];
type ListName = NonNullable<(typeof cv.queries)[CustomerVoiceSource][number]['market_list']>;

const LIST_KIND = {
  review_sites: 'review_site',
  forums: 'forum',
  blogs: 'blog',
} as const satisfies Record<ListName, CustomerVoiceSiteKind>;

export const SITE_KINDS = [
  'review_site',
  'forum',
  'blog',
] as const satisfies readonly CustomerVoiceSiteKind[];

export function marketOf(countryCode: string): Market {
  return cv.markets[countryCode.toUpperCase()] ?? cv.markets.default;
}

export function planQueries(input: {
  brand: string;
  sites: CustomerVoiceSites;
  sources: readonly CustomerVoiceSource[];
  depth: CustomerVoiceDepth;
}): PlannedQuery[] {
  const limit = cv.depths[input.depth].searches;
  const lanes = input.sources.map((sourceType) =>
    cv.queries[sourceType].flatMap((entry) => {
      const sites = entry.market_list
        ? input.sites[LIST_KIND[entry.market_list]]
        : [entry.site ?? null];
      const query = entry.template.replaceAll('{brand}', input.brand);
      return sites.map((site) => ({ query, site, sourceType }));
    }),
  );
  const planned: PlannedQuery[] = [];
  const longest = Math.max(0, ...lanes.map((lane) => lane.length));
  for (let index = 0; index < longest; index++)
    for (const lane of lanes) {
      const next = lane[index];
      if (next && planned.length < limit) planned.push(next);
    }
  return planned;
}

export const listingCalls = (products: number, marketplaces: number) => ({
  searches: products * marketplaces,
  pages: products * (marketplaces + 1),
});

export function monthsBefore(at: Date, months: number) {
  const start = new Date(at);
  start.setUTCMonth(start.getUTCMonth() - months);
  return start;
}

export function hostOf(url: string) {
  return new URL(url).hostname.toLowerCase().replace(/^www\./u, '');
}

export const covers = (domain: string, listed: string) =>
  domain === listed || domain.endsWith(`.${listed}`);

export function tableType(domain: string, sites: CustomerVoiceSites): CustomerVoiceSource | null {
  const listed = Object.entries(cv.domain_types).find(([key]) => covers(domain, key));
  if (listed) return listed[1];
  return SITE_KINDS.find((kind) => sites[kind].some((site) => covers(domain, site))) ?? null;
}

function pricedModel(model: string) {
  const price = modelPrice(model);
  if (!price)
    throw new ApiError(503, 'AI pricing is not configured for this model', {
      code: 'ai_pricing_unavailable',
    });
  return price;
}

export function defaultSites(countryCode: string): CustomerVoiceSites {
  const market = marketOf(countryCode);
  return { review_site: [...market.review_sites], forum: [...market.forums], blog: [] };
}

export function estimateCredits(input: {
  depth: CustomerVoiceDepth;
  countryCode: string;
  model: string;
  maxOutputTokens: number;
}) {
  const depth = cv.depths[input.depth];
  const price = pricedModel(input.model);
  const newPages = depth.pages;
  const fee = requestFeeMicrousd('keenable') ?? 0;
  const output = callOutputCap(
    input.maxOutputTokens,
    policy.models.feature_output_tokens.customer_voice_research,
  );
  const templateBytes = cv.system_template.length * 4 + cv.extract_template.length * 4;
  const extractBytes = templateBytes + cv.pages_per_extraction * cv.page_text_max_chars * 4;
  const classifyBytes = cv.classify_template.length * 4 + cv.classify_batch_size * 255;
  const extractions = Math.ceil(newPages / cv.pages_per_extraction);
  const classifications = Math.ceil(
    (depth.searches * depth.results_per_search) / cv.classify_batch_size,
  );
  const listing = listingCalls(
    cv.products.max_products,
    marketOf(input.countryCode).marketplaces.length,
  );
  const credits =
    costCredits(fee * (depth.searches + newPages + listing.searches + listing.pages)) +
    extractions * reservationCredits(price, extractBytes, output) +
    classifications * reservationCredits(price, classifyBytes, output);
  return {
    searches: depth.searches,
    pagesMax: depth.pages,
    listingSearches: listing.searches,
    listingPages: listing.pages,
    credits,
  };
}
