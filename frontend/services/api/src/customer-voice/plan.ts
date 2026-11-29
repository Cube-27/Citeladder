import type { CustomerVoiceDepth, CustomerVoiceSource } from '@citeladder/contracts/customer-voice';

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

function marketOf(countryCode: string): Market {
  return cv.markets[countryCode.toUpperCase()] ?? cv.markets.default;
}

export function planQueries(input: {
  brand: string;
  countryCode: string;
  sources: readonly CustomerVoiceSource[];
  depth: CustomerVoiceDepth;
}): PlannedQuery[] {
  const market = marketOf(input.countryCode);
  const limit = cv.depths[input.depth].searches;
  const lanes = input.sources.map((sourceType) =>
    cv.queries[sourceType].flatMap((entry) => {
      const sites = entry.market_list ? market[entry.market_list] : [entry.site ?? null];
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

export function hostOf(url: string) {
  return new URL(url).hostname.toLowerCase().replace(/^www\./u, '');
}

export const covers = (domain: string, listed: string) =>
  domain === listed || domain.endsWith(`.${listed}`);

export function tableType(domain: string, countryCode: string): CustomerVoiceSource | null {
  const listed = Object.entries(cv.domain_types).find(([key]) => covers(domain, key));
  if (listed) return listed[1];
  const market = marketOf(countryCode);
  if (market.review_sites.some((site) => covers(domain, site))) return 'review_site';
  if (market.forums.some((site) => covers(domain, site))) return 'forum';
  return null;
}

function pricedModel(model: string) {
  const price = modelPrice(model);
  if (!price)
    throw new ApiError(503, 'AI pricing is not configured for this model', {
      code: 'ai_pricing_unavailable',
    });
  return price;
}

export function marketSites(countryCode: string) {
  const market = marketOf(countryCode);
  return { review_site: market.review_sites, forum: market.forums };
}

export function estimateCredits(input: {
  depth: CustomerVoiceDepth;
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
  const credits =
    costCredits(fee * (depth.searches + newPages)) +
    extractions * reservationCredits(price, extractBytes, output) +
    classifications * reservationCredits(price, classifyBytes, output);
  return { searches: depth.searches, pagesMax: depth.pages, credits };
}
