import { z } from 'zod';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { costCredits, requestFeeMicrousd } from '../src/billing/ai-pricing.ts';
import { auditRuntime } from '../src/audits/config.ts';
import { policy } from '../src/config.ts';
import { productListings } from '../src/customer-voice/listing-reads.ts';
import { matchListing, parseListing } from '../src/customer-voice/listings.ts';
import { estimateCredits } from '../src/customer-voice/plan.ts';
import { listingChannels, researchListings } from '../src/customer-voice/products.ts';
import { meterFor } from '../src/billing/metering.ts';
import { discoverySettings } from '../src/projects/discovery-inputs.ts';
import { createResearchClient, ResearchBudget } from '../src/projects/research-evidence.ts';
import { customerVoiceOverview } from '../src/customer-voice/reads.ts';
import { createRun, estimateRun } from '../src/customer-voice/runs.ts';
import { auditTenant } from './audit-fixtures.ts';
import { recordAnswer } from './commerce-answer-fixtures.ts';
import { importCatalog } from './commerce-support.ts';
import { execute, manual, MODEL } from './customer-voice-fixtures.ts';
import { billingAccount, grant } from './prompt-fixtures.ts';
import { testDatabase } from './support.ts';
import { VisibilityFixtures } from './visibility-fixtures.ts';

const db = testDatabase();
const fixtures = new VisibilityFixtures(db);
const QUICK = policy.customer_voice.depths.quick;

beforeEach(() => {
  vi.stubEnv('DEFAULT_AGENT_MODEL', MODEL);
  vi.stubEnv('KEENABLE_API_KEY', 'test-only');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await fixtures.cleanup();
});
afterAll(() => db.destroy());

describe('product listing parsing', () => {
  it.each([
    ['4.3 out of 5 stars\n**1,234** global ratings', 1234, 4.3],
    ['4.2★ 1,234 Ratings & 156 Reviews', 156, 4.2],
    ['4.1★ | 1.2k Ratings', 1200, 4.1],
    ['Rated 4.8 out of 5. Based on 12 reviews', 12, 4.8],
    ['Knitted blanket. No reviews yet. 5 out of 5 for comfort', 0, null],
    ['Be the first to write a review', 0, null],
    ['Organic cotton baby blanket, 120 x 120 cm', null, null],
  ])('reads %j as %j reviews rated %j', (text, reviewCount, rating) => {
    expect(parseListing(text)).toMatchObject({ reviewCount, rating });
  });

  it('keeps the matched text as evidence', () => {
    expect(parseListing('4.3 out of 5 stars, 1,234 global ratings').evidence).toBe(
      '1,234 global ratings · 4.3 out of 5',
    );
  });
});

describe('product listing matching', () => {
  const target = { brand: 'Acme Corp', product: 'Acme Road Runner', domain: 'amazon.in' };
  const hit = (url: string, title: string, text = '') => ({ url, title, text });

  it('takes the listing on the marketplace that names the brand and the product', () => {
    expect(
      matchListing(
        [
          hit('https://www.amazon.in/acmeco-road-runner/dp/1', 'Acmeco Road Runner'),
          hit('https://www.flipkart.com/road-runner/p/2', 'Acme Corp Road Runner'),
          hit('https://www.amazon.in/acme-trail/dp/3', 'Acme Corp Trail Climber'),
          hit('https://www.amazon.in/dp/4', 'Road Runner shoes', 'Sold by Acme Corp'),
        ],
        target,
      ),
    ).toBe('https://www.amazon.in/dp/4');
    expect(
      matchListing([hit('https://www.amazon.in/dp/3', 'Acme Corp Trail Climber')], target),
    ).toBeNull();
  });
});

describe('product listing markets', () => {
  it('picks the marketplace list from the project country, with a default', () => {
    const names = (country: string) =>
      listingChannels(country, 'acme.example').map((channel) => channel.name);
    expect(names('in')).toEqual(['acme.example', 'Amazon', 'Flipkart', 'FirstCry', 'Myntra']);
    expect(listingChannels('GB', 'acme.example')[1]?.domain).toBe('amazon.co.uk');
    expect(listingChannels('BR', 'acme.example').map((channel) => channel.domain)).toEqual([
      'acme.example',
      'amazon.com',
    ]);
  });

  it('prices one search per marketplace and one read per channel for each product', () => {
    const quote = (countryCode: string) =>
      estimateCredits({
        depth: 'quick',
        countryCode,
        products: 20,
        model: MODEL,
        maxOutputTokens: 4096,
      });
    const india = quote('IN');
    const other = quote('BR');
    const fee = requestFeeMicrousd('keenable') ?? 0;
    const base = QUICK.searches + QUICK.pages;
    expect([
      india.listingSearches,
      india.listingPages,
      other.listingSearches,
      other.listingPages,
    ]).toEqual([80, 100, 20, 40]);
    expect(india.credits - other.credits).toBe(
      costCredits(fee * (base + 180)) - costCredits(fee * (base + 60)),
    );
  });
});

const CATALOG = [
  'link,title,brand,price,currency,category',
  'https://acme.example/products/road,Acme Road Runner,Acme,120,USD,Road',
  'https://acme.example/products/trail,Acme Trail Climber,Acme,90,USD,Trail',
  'https://acme.example/products/sock,Acme Sock Liner,Acme,10,USD,Socks',
].join('\n');
const AMAZON = 'https://www.amazon.in/acme-road-runner/dp/B01';
const FLIPKART = 'https://www.flipkart.com/road-runner/p/9';
const PAGES: Record<string, string> = {
  'https://acme.example/products/road': 'Acme Corp Road Runner. Be the first to write a review.',
  'https://acme.example/products/trail': 'Acme Corp Trail Climber. Rated 4.5 out of 5, 3 reviews',
  'https://acme.example/products/sock': 'Acme Corp Sock Liner. No reviews yet.',
  [AMAZON]: 'Acme Corp Road Runner 4.3 out of 5 stars 1,234 global ratings',
  [FLIPKART]: 'Road Runner sneakers 4.0 out of 5 from 80 reviews',
};
const HITS: Record<string, { url: string; title: string; snippet: string }[]> = {
  'amazon.in': [{ url: AMAZON, title: 'Acme Corp Road Runner Shoes', snippet: '' }],
  'flipkart.com': [{ url: FLIPKART, title: 'Acme Corp Road Runner', snippet: '' }],
};

function shelfResearch() {
  return vi.fn(async (url: unknown, init?: { body?: unknown }) => {
    const body = z
      .object({
        query: z.string().optional(),
        site: z.string().optional(),
        urls: z.array(z.string()).optional(),
      })
      .parse(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
    if (String(url).endsWith('/v1/search')) {
      if (body.site === 'firstcry.com' && !body.query?.includes('Trail'))
        return new Response('down', { status: 500 });
      return Response.json({ results: HITS[body.site ?? ''] ?? [] });
    }
    const page = body.urls?.[0] ?? '';
    return Response.json({ results: [{ url: page, content: PAGES[page] ?? '', title: 'Page' }] });
  });
}

describe('customer voice product listing calls', () => {
  it('makes no paid listing call once the run is cancelled', async () => {
    const t = await fixtures.tenant();
    const transport = shelfResearch();
    const client = createResearchClient(discoverySettings(), new ResearchBudget(50), transport, {
      meter: meterFor(db, t.workspaceId, { held: true }),
      feature: 'customer_voice_research',
    });
    let calls = 0;
    const listings = await researchListings(client, {
      products: [
        {
          id: 'road',
          name: 'Acme Road Runner',
          url: 'https://acme.example/products/road',
          rank: 1,
        },
        { id: 'sock', name: 'Acme Sock Liner', url: 'https://acme.example/products/sock', rank: 2 },
      ],
      channels: listingChannels('IN', 'acme.example'),
      brand: 'Acme Corp',
      spend: { microusd: 0 },
      stopped: () => false,
      beforeCall: async () => {
        calls += 1;
        if (calls > 1) throw new Error('cancelled');
      },
    });
    expect(transport.mock.calls).toHaveLength(1);
    expect(listings.filter((listing) => listing.outcome.kind === 'unavailable')).toHaveLength(
      listings.length - 1,
    );
  });
});

describe('customer voice product listings', () => {
  it('reads the most visible products on the brand site and the market’s marketplaces, inside the workspace', async () => {
    const t = await auditTenant(db, fixtures);
    const other = await fixtures.tenant();
    await grant(db, await billingAccount(db, t.workspaceId), { key: 'ai_credits', value: 100_000 });
    await db
      .updateTable('projects')
      .set({ country_code: 'IN' })
      .where('id', '=', t.projectId)
      .execute();
    const scope = { workspaceId: t.workspaceId, projectId: t.projectId };
    await importCatalog(db, scope, CATALOG);
    const runtime = { ...auditRuntime({}), activeLimit: 10 };
    for (const text of [
      '1. Acme Road Runner\n2. Acme Trail Climber',
      '1. Acme Road Runner\n2. Acme Trail Climber\n3. Acme Sock Liner',
      '1. Acme Road Runner',
    ])
      await recordAnswer(db, t, text, { runtime, worker: 'voice-products' });

    const estimate = await estimateRun(db, scope, { depth: 'quick', sources: ['blog'] });
    expect([estimate.searches, estimate.pages_max]).toEqual([
      QUICK.searches + 12,
      QUICK.pages + 15,
    ]);
    const run = await createRun(db, scope, { ...manual(t.userId), sources: ['blog'] });
    await execute(db, t, shelfResearch());

    const overview = await customerVoiceOverview(db, scope);
    if (overview.results.state !== 'value') throw new Error('expected results');
    const { products } = overview.results;
    expect(products.channels.map((channel) => channel.name)).toEqual([
      'acme.example',
      'Amazon',
      'Flipkart',
      'FirstCry',
      'Myntra',
    ]);
    expect(
      products.rows.map((row) => [
        row.name,
        row.cells,
        row.rating,
        row.gap,
        row.complete,
        row.rated,
      ]),
    ).toEqual([
      [
        'Acme Road Runner',
        [
          { kind: 'listed', url: 'https://acme.example/products/road', reviews: 0, rating: null },
          { kind: 'listed', url: AMAZON, reviews: 1234, rating: 4.3 },
          { kind: 'not_listed' },
          { kind: 'unavailable' },
          { kind: 'not_listed' },
        ],
        4.3,
        'none_on_site',
        false,
        false,
      ],
      [
        'Acme Trail Climber',
        [
          { kind: 'listed', url: 'https://acme.example/products/trail', reviews: 3, rating: 4.5 },
          { kind: 'not_listed' },
          { kind: 'not_listed' },
          { kind: 'not_listed' },
          { kind: 'not_listed' },
        ],
        4.5,
        'few_on_site',
        true,
        true,
      ],
      [
        'Acme Sock Liner',
        [
          { kind: 'listed', url: 'https://acme.example/products/sock', reviews: 0, rating: null },
          { kind: 'not_listed' },
          { kind: 'not_listed' },
          { kind: 'unavailable' },
          { kind: 'not_listed' },
        ],
        null,
        'none_on_site',
        false,
        false,
      ],
    ]);
    expect(products.figures).toEqual({
      reviews: 1237,
      average_rating: (4.3 * 1234 + 4.5 * 3) / 1237,
      complete: false,
      rated: false,
      none_on_site: 2,
      under_few: 1,
    });
    const amazon = await db
      .selectFrom('customer_voice_product_listings')
      .select(['run_id', 'url', 'evidence', 'fetched_at'])
      .where('workspace_id', '=', t.workspaceId)
      .where('url', '=', AMAZON)
      .executeTakeFirstOrThrow();
    expect(amazon).toMatchObject({
      run_id: run.id,
      evidence: '1,234 global ratings · 4.3 out of 5',
      fetched_at: expect.any(Date),
    });
    const foreign = { workspaceId: other.workspaceId, projectId: t.projectId };
    expect((await productListings(db, foreign, run.id)).rows).toEqual([]);
    expect((await productListings(db, scope, run.id)).rows).toHaveLength(3);
  });
});
