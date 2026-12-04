import { policy } from '../config.ts';
import { covers, hostOf } from './plan.ts';
import { mentionsBrand, normalised } from './quotes.ts';

const products = policy.customer_voice.products;
const REVIEW_TIERS = products.review_tiers.map((tier) =>
  tier.map((source) => new RegExp(source, 'iu')),
);
const RATINGS = products.rating_patterns.map((source) => new RegExp(source, 'iu'));
const MARKUP = /[*_`#|[\]]+/gu;
const EVIDENCE_MAX = 512;

export type ListingFigures = {
  reviewCount: number | null;
  rating: number | null;
  evidence: string;
};
export type SearchHit = { url: string; title: string; text: string };

function earliest(patterns: readonly RegExp[], text: string) {
  let best: RegExpExecArray | null = null;
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match && (!best || match.index < best.index)) best = match;
  }
  return best;
}

export function countOf(raw: string): number | null {
  const text = raw.toLowerCase().replaceAll(/[\s,]/gu, '');
  const thousands = text.endsWith('k');
  const value = Number(thousands ? text.slice(0, -1) : text);
  if (!Number.isFinite(value) || (!thousands && !Number.isInteger(value))) return null;
  return Math.round(thousands ? value * 1000 : value);
}

function reviewCountOf(match: RegExpExecArray) {
  const counted = match.groups?.count;
  return counted === undefined ? 0 : countOf(counted);
}

export function parseListing(pageText: string): ListingFigures {
  const text = pageText.replaceAll(MARKUP, ' ').replaceAll(/\s+/gu, ' ');
  let reviews: RegExpExecArray | null = null;
  for (const tier of REVIEW_TIERS) {
    reviews ??= earliest(tier, text);
  }
  const reviewCount = reviews ? reviewCountOf(reviews) : null;
  const rated = earliest(RATINGS, text);
  const score = rated?.groups?.rating === undefined ? null : Number(rated.groups.rating);
  const rating = score !== null && score <= 5 && reviewCount !== 0 ? score : null;
  const evidence = [reviews?.[0], rating === null ? undefined : rated?.[0]]
    .filter((part) => part !== undefined)
    .join(' · ')
    .slice(0, EVIDENCE_MAX);
  return { reviewCount, rating, evidence };
}

const words = (text: string) => new Set(normalised(text).split(' ').filter(Boolean));

export function nameOverlap(input: { product: string; brand: string; text: string }) {
  const brand = words(input.brand);
  const wanted = [...words(input.product)].filter((word) => !brand.has(word));
  if (!wanted.length) return 0;
  const found = words(input.text);
  return wanted.filter((word) => found.has(word)).length / wanted.length;
}

function hostIn(url: string, domain: string) {
  try {
    return covers(hostOf(url), domain);
  } catch {
    return false;
  }
}

export function matchListing(
  hits: readonly SearchHit[],
  target: { brand: string; product: string; domain: string },
): string | null {
  let best: { url: string; score: number } | null = null;
  for (const hit of hits) {
    const text = `${hit.title} ${hit.url} ${hit.text}`;
    if (!hostIn(hit.url, target.domain) || !mentionsBrand(text, target.brand)) continue;
    const score = nameOverlap({ product: target.product, brand: target.brand, text });
    if (score >= products.min_name_overlap && (!best || score > best.score))
      best = { url: hit.url, score };
  }
  return best?.url ?? null;
}
