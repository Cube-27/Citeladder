import { sql } from 'kysely';
import { z } from 'zod';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  costCredits,
  costMicrousd,
  modelPrice,
  requestFeeMicrousd,
} from '../src/billing/ai-pricing.ts';
import { policy } from '../src/config.ts';
import { objectionBacking } from '../src/customer-voice/backing.ts';
import { compensateCustomerVoiceRun } from '../src/customer-voice/executor.ts';
import { mentionsBrand, normalised, verifiedQuote } from '../src/customer-voice/quotes.ts';
import { customerVoiceOverview } from '../src/customer-voice/reads.ts';
import { cancelRun, createRun, estimateRun } from '../src/customer-voice/runs.ts';
import { saveSites } from '../src/customer-voice/sites.ts';
import { projectHoldsReservations } from '../src/entitlements/ledger.ts';
import { aiCreditBalance } from '../src/probes/status.ts';
import { listGroups, mergeGroups, saveGroups } from '../src/probes/objection-groups.ts';
import { DAY_MS } from '../src/calendar-days.ts';
import { meterFor } from '../src/billing/metering.ts';
import { extractMentions } from '../src/customer-voice/extract.ts';
import { readPages, type ReadPage } from '../src/customer-voice/research.ts';
import { createModelGateway, gatewaySettings } from '../src/models/gateway.ts';
import { discoverySettings } from '../src/projects/discovery-inputs.ts';
import { createResearchClient, ResearchBudget } from '../src/projects/research-evidence.ts';
import {
  BLOG,
  MODEL,
  REVIEW,
  SOURCES,
  execute,
  manual,
  research,
  runRows,
  tenant as fundedTenant,
} from './customer-voice-fixtures.ts';
import { testDatabase } from './support.ts';
import { VisibilityFixtures } from './visibility-fixtures.ts';

const db = testDatabase();
const fixtures = new VisibilityFixtures(db);
const QUICK = policy.customer_voice.depths.quick;
const tenant = (credits: number) => fundedTenant(fixtures, db, credits);

beforeEach(() => {
  vi.stubEnv('DEFAULT_AGENT_MODEL', MODEL);
  vi.stubEnv('KEENABLE_API_KEY', 'test-only');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await fixtures.cleanup();
});
afterAll(() => db.destroy());

async function results(
  t: { workspaceId: string; projectId: string },
  filter?: Parameters<typeof customerVoiceOverview>[2],
) {
  const overview = await customerVoiceOverview(db, t, filter);
  if (overview.results.state !== 'value') throw new Error('expected results');
  return overview.results;
}

async function internalCost(workspaceId: string, charged: 'all' | 'uncharged') {
  const row = await db
    .selectFrom('internal_costs')
    .select(sql<string>`coalesce(sum(cost_microusd), 0)`.as('spent'))
    .where('workspace_id', '=', workspaceId)
    .$if(charged === 'uncharged', (query) => query.where('charge', '<>', 'credits'))
    .executeTakeFirstOrThrow();
  return Number(row.spent);
}

describe('customer voice runs', () => {
  it('holds the estimate, keeps only quotes found on the page, maps objections onto existing groups and settles the cost once', async () => {
    const t = await tenant(1000);
    const [existing] = await saveGroups(db, t, ['Too expensive'], new Date()).then((ids) => [
      ...ids.values(),
    ]);
    const estimate = await estimateRun(db, t, { depth: 'quick', sources: SOURCES });
    await createRun(db, t, manual(t.userId));
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1000 - estimate.credits);
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(true);

    const { transport, fetched } = research();
    await execute(db, t, transport);
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(false);

    expect(fetched.sort()).toEqual([BLOG, REVIEW]);
    const groups = await listGroups(db, t);
    expect(groups.map((group) => group.name)).toEqual(['Too expensive', 'Slow shipping']);
    expect(groups[0]!.id).toBe(existing);
    const value = await results(t);
    expect(value.run).toMatchObject({ status: 'succeeded', pages_read: 2 });
    expect(value.figures.quotes).toEqual({ verified: 6, total: 7 });
    expect(value.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Too expensive', 2],
      ['Slow shipping', 1],
    ]);
    expect(
      value.objections.flatMap((theme) => theme.quotes.map((quote) => quote.text)),
    ).not.toContain('Nobody ever answered my support emails at all');
    expect(
      value.praise.map((theme) => [theme.name, theme.quotes.map((quote) => quote.text)]),
    ).toEqual([['Comfort', ['The shoes feel really comfortable on long runs']]]);
    expect(value.sources.map((source) => [source.domain, source.source_type])).toEqual(
      expect.arrayContaining([
        ['trustpilot.com', 'review_site'],
        ['runnerblog.net', 'blog'],
      ]),
    );
    expect((await objectionBacking(db, t))?.pages.get(existing!)).toBe(2);

    const [row] = await runRows(db, t.workspaceId);
    expect(row).toMatchObject({ estimated_credits: estimate.credits, searches: QUICK.searches });
    const fee = requestFeeMicrousd('keenable') ?? 0;
    const call = costMicrousd(modelPrice(MODEL)!, { input_tokens: 100, output_tokens: 20 }) ?? 0;
    const cost = fee * (QUICK.searches + 2) + call * 2;
    expect(Number(row!.cost_microusd)).toBe(cost);
    expect(value.run.credits_charged).toBe(costCredits(cost));
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1000 - costCredits(cost));
    expect(await internalCost(t.workspaceId, 'all')).toBe(cost);
    expect(await internalCost(t.workspaceId, 'uncharged')).toBe(0);
  });

  it('filters saved pages by source and period, keeping undated pages in a period', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    await execute(db, t, research().transport);

    const blogs = await results(t, { sources: ['blog'], period: 'all' });
    expect(blogs.figures.pages.total).toBe(1);
    expect(blogs.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Too expensive', 1],
    ]);
    const recent = await results(t, { sources: null, period: 'two_years' });
    expect(
      recent.sources.map((source) => [source.domain, source.urls.map((row) => row.url)]),
    ).toEqual([['runnerblog.net', [BLOG]]]);
    const all = await results(t, { sources: null, period: 'all' });
    expect(all.figures.pages.total).toBe(2);
  });

  it('searches only inside the run period and drops hits dated before it', async () => {
    const t = await tenant(1000);
    const at = new Date('2026-11-15T00:00:00Z');
    await createRun(db, t, { ...manual(t.userId, at), months: 3 });
    const run = research([REVIEW, BLOG], { [REVIEW]: '2026-07-01T00:00:00Z' });
    await execute(db, t, run.transport);

    expect(new Set(run.searches.map((body) => body.published_after))).toEqual(
      new Set(['2026-08-15T00:00:00.000Z']),
    );
    expect(run.fetched).toEqual([BLOG]);
  });

  it('saves checked project sites, refuses mistyped ones and searches the saved sites', async () => {
    const [t, other] = await Promise.all([tenant(1000), tenant(1000)]);
    const resolve = vi.fn(async (host: string) => {
      if (host === 'runerblog.nte') throw new Error('ENOTFOUND');
    });
    const before = await estimateRun(db, t, { depth: 'quick', sources: SOURCES });
    const sites = { ...before.sites, blog: [' https://www.RunnerBlog.net/reviews '] };
    expect(await saveSites(db, t, { sites, userId: t.userId, resolve })).toMatchObject({
      blog: ['runnerblog.net'],
    });
    expect(resolve.mock.calls).toEqual([['runnerblog.net']]);

    await expect(
      saveSites(db, t, { sites: { ...sites, blog: ['not a site'] }, userId: t.userId, resolve }),
    ).rejects.toMatchObject({ status: 422, code: 'customer_voice_site_invalid' });
    await expect(
      saveSites(db, t, {
        sites: { ...sites, forum: ['runerblog.nte'] },
        userId: t.userId,
        resolve,
      }),
    ).rejects.toMatchObject({ status: 422, code: 'customer_voice_site_invalid' });
    const after = await estimateRun(db, t, { depth: 'quick', sources: SOURCES });
    expect([after.sites.blog, after.sites.forum]).toEqual([['runnerblog.net'], before.sites.forum]);
    expect((await estimateRun(db, other, { depth: 'quick', sources: SOURCES })).sites.blog).toEqual(
      [],
    );
    await expect(
      saveSites(
        db,
        { workspaceId: other.workspaceId, projectId: t.projectId },
        { sites, userId: other.userId, resolve },
      ),
    ).rejects.toMatchObject({ status: 404 });

    await createRun(db, t, manual(t.userId));
    const run = research();
    await execute(db, t, run.transport);
    expect(run.searches.map((body) => body.site)).toContain('runnerblog.net');
  });

  it('leaves a run that read none of the filtered sources out of the trend', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    await execute(db, t, research([REVIEW]).transport);
    await createRun(db, t, manual(t.userId));
    await execute(db, t, research().transport);

    const blogs = await results(t, { sources: ['blog'], period: 'all' });
    expect(blogs.objections.map((theme) => [theme.name, theme.trend])).toEqual([
      ['Too expensive', 'unknown'],
    ]);
    const all = await results(t, { sources: null, period: 'all' });
    expect(all.objections.find((theme) => theme.name === 'Too expensive')?.trend).toBe('steady');
  });

  it('matches a brand with or without its accents and not a look-alike name', () => {
    expect(
      ['Cafe Coffee Day reviews', 'CAFÉ COFFEE DAY menu', 'Cafeteria Coffee Days'].map((text) =>
        mentionsBrand(text, 'Café Coffee Day'),
      ),
    ).toEqual([true, true, false]);
  });

  it('keeps a quote only when the whole quote appears on the page', () => {
    const page = normalised('Acme Corp is far too expensive for what you get, honestly.');
    expect(verifiedQuote('Far too EXPENSIVE for what you get!', page)).toBe(
      'Far too EXPENSIVE for what you get!',
    );
    expect(
      verifiedQuote('far too expensive for what you get, and the soles fell off in a week', page),
    ).toBeNull();
  });

  it('refuses a run the balance cannot cover with ai_credits_exhausted, holding and queuing nothing', async () => {
    const t = await tenant(1);
    await expect(createRun(db, t, manual(t.userId))).rejects.toMatchObject({
      status: 403,
      code: 'ai_credits_exhausted',
    });
    const tasks = await db
      .selectFrom('analytics_tasks')
      .select('id')
      .where('workspace_id', '=', t.workspaceId)
      .execute();
    expect([await runRows(db, t.workspaceId), tasks]).toEqual([[], []]);
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1);
  });

  it('reuses only pages search finds again inside the window and reads the rest', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    await execute(db, t, research().transport);

    await createRun(db, t, manual(t.userId));
    const again = research([REVIEW]);
    await execute(db, t, again.transport);
    expect(again.fetched).toEqual([]);
    const second = await results(t);
    expect(second.run.pages_read).toBe(1);
    expect(second.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Slow shipping', 1],
      ['Too expensive', 1],
    ]);

    const later = new Date(Date.now() + (policy.customer_voice.reuse_window_days + 1) * DAY_MS);
    await createRun(db, t, manual(t.userId, later));
    const third = research();
    await execute(db, t, third.transport);
    expect(third.fetched.sort()).toEqual([BLOG, REVIEW]);
    const rows = await runRows(db, t.workspaceId);
    expect(rows.map((row) => [row.pages_read, row.pages_reused])).toEqual([
      [2, 0],
      [1, 1],
      [2, 0],
    ]);
  });

  it('cancels a queued run, releasing the hold and cancelling its task', async () => {
    const t = await tenant(1000);
    const run = await createRun(db, t, manual(t.userId));
    const cancelled = await cancelRun(db, t, run.id);
    expect([cancelled.status, cancelled.credits_charged]).toEqual(['cancelled', 0]);
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(false);
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1000);
    const task = await db
      .selectFrom('analytics_tasks')
      .select('status')
      .where('workspace_id', '=', t.workspaceId)
      .executeTakeFirstOrThrow();
    expect(task.status).toBe(policy.task_queue.statuses.cancelled);
  });

  it('fails a run whose task gave up, settling its hold', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    const task = await db
      .selectFrom('analytics_tasks')
      .selectAll()
      .where('workspace_id', '=', t.workspaceId)
      .executeTakeFirstOrThrow();
    await compensateCustomerVoiceRun(db, { ...task, error_code: 'customer_voice_search_failed' });
    const [row] = await runRows(db, t.workspaceId);
    expect(row).toMatchObject({
      status: 'failed',
      error_code: 'customer_voice_search_failed',
      charged_credits: 0,
    });
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(false);
  });

  it('moves customer mentions when objection groups merge', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    await execute(db, t, research().transport);
    const ids = new Map((await listGroups(db, t)).map((group) => [group.name, group.id]));
    await mergeGroups(db, {
      ...t,
      groupId: ids.get('Slow shipping')!,
      intoId: ids.get('Too expensive')!,
    });
    const value = await results(t);
    expect(value.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Too expensive', 2],
    ]);
    expect((await objectionBacking(db, t))?.pages.get(ids.get('Too expensive')!)).toBe(2);
  });

  it('keeps runs and projections inside their workspace', async () => {
    const [owner, other] = await Promise.all([tenant(1000), tenant(1000)]);
    const run = await createRun(db, owner, manual(owner.userId));
    await execute(db, owner, research().transport);
    const foreign = { workspaceId: other.workspaceId, projectId: owner.projectId };

    expect((await customerVoiceOverview(db, owner)).results.state).toBe('value');
    expect((await customerVoiceOverview(db, foreign)).results).toEqual({ state: 'none' });
    await expect(cancelRun(db, foreign, run.id)).rejects.toMatchObject({ status: 404 });
    await expect(createRun(db, foreign, manual(other.userId))).rejects.toMatchObject({
      status: 404,
    });
  });
});

const page = (index: number): ReadPage => ({
  url: `https://blog.example/${index}`,
  urlHash: `hash-${index}`,
  domain: 'blog.example',
  title: '',
  publishedAt: '',
  sourceType: 'blog',
  classification: 'model',
  text: 'text',
  key: 'text',
  charCount: 4,
});

describe('customer voice research steps', () => {
  it('reads past failed and off-brand fetches until the page limit is met', async () => {
    const t = await tenant(1000);
    const transport = vi.fn(async (_url: unknown, init?: { body?: unknown }) => {
      const [url] = z
        .object({ urls: z.array(z.string()) })
        .parse(JSON.parse(typeof init?.body === 'string' ? init.body : '{}')).urls;
      return Response.json({
        results: [
          url === page(1).url
            ? { url, error: 'unreachable' }
            : { url, content: url === page(2).url ? 'Acmeco Corp ok' : 'Acme Corp ok', title: 't' },
        ],
      });
    });
    const client = createResearchClient(discoverySettings(), new ResearchBudget(10), transport, {
      meter: meterFor(db, t.workspaceId, { held: true }),
      feature: 'customer_voice_research',
    });
    const read = await readPages(client, {
      pages: [page(1), page(2), page(3), page(4)],
      brand: 'Acme Corp',
      limit: 2,
      spend: { microusd: 0 },
    });
    expect(read.map((each) => each.url)).toEqual([
      'https://blog.example/3',
      'https://blog.example/4',
    ]);
  });

  it('returns only the pages whose extraction call answered', async () => {
    const t = await tenant(1000);
    let calls = 0;
    const fetch = vi.fn(async () => {
      calls++;
      const content = calls === 1 ? JSON.stringify({ pages: [] }) : 'not json';
      return Response.json({
        model: MODEL,
        choices: [{ message: { content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 10, completion_tokens: 2 },
      });
    });
    const raw = createModelGateway(
      {
        ...gatewaySettings({}),
        apiKey: 'test-only',
        model: MODEL,
        baseUrl: 'https://model.test/v1',
      },
      { fetch, sleep: async () => {} },
    );
    const gateway = meterFor(db, t.workspaceId, { held: true }).gateway(
      raw,
      'customer_voice_research',
    );
    const pages = Array.from(
      { length: policy.customer_voice.pages_per_extraction + 1 },
      (_, index) => page(index),
    );
    const extraction = await extractMentions(gateway, {
      brand: 'Acme',
      website: 'https://acme.example/',
      pages,
      objectionGroups: [],
      praiseGroups: [],
      spend: { microusd: 0 },
      beforeCall: async () => {},
    });
    expect([extraction.pages.length, extraction.unanswered]).toEqual([
      policy.customer_voice.pages_per_extraction,
      false,
    ]);
  });
});
