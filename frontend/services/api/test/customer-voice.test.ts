import { z } from 'zod';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  costCredits,
  costMicrousd,
  modelPrice,
  requestFeeMicrousd,
} from '../src/billing/ai-pricing.ts';
import { policy } from '../src/config.ts';
import { loadWorkerSettings } from '../src/config/analytics.ts';
import { objectionBacking } from '../src/customer-voice/backing.ts';
import { customerVoiceRun } from '../src/customer-voice/executor.ts';
import { customerVoiceOverview } from '../src/customer-voice/reads.ts';
import { cancelRun, createRun, estimateRun } from '../src/customer-voice/runs.ts';
import { setSchedule } from '../src/customer-voice/schedule.ts';
import { projectHoldsReservations } from '../src/entitlements/ledger.ts';
import { createModelGateway, gatewaySettings } from '../src/models/gateway.ts';
import { aiCreditBalance } from '../src/probes/status.ts';
import { listGroups, saveGroups } from '../src/probes/objection-groups.ts';
import { AnalyticsWorker } from '../src/workers/analytics-worker.ts';
import { CustomerVoiceScheduler } from '../src/workers/customer-voice-scheduler.ts';
import { billingAccount, grant } from './prompt-fixtures.ts';
import { testDatabase } from './support.ts';
import { VisibilityFixtures } from './visibility-fixtures.ts';

const db = testDatabase();
const fixtures = new VisibilityFixtures(db);
const MODEL = 'claude-haiku-5-5';
const QUICK = policy.customer_voice.depths.quick;
const SOURCES = ['review_site', 'blog'] as const;
const REVIEW = 'https://www.trustpilot.com/review/acme.example';
const BLOG = 'https://runnerblog.net/acme-review';
const PAGES: Record<string, string> = {
  [REVIEW]:
    'Acme Corp is far too expensive for what you get, honestly. Shipping took three weeks to arrive. The shoes feel really comfortable on long runs.',
  [BLOG]:
    'I wanted lightweight trail shoes under a hundred dollars. Acme Corp costs too much compared with others.',
};
const EXTRACTED: Record<string, unknown> = {
  [REVIEW]: {
    objections: [
      { group: 'Too expensive', quote: 'far too expensive for what you get' },
      { group: 'Slow shipping', quote: 'Shipping took three weeks to arrive' },
      { group: 'Bad support', quote: 'Nobody ever answered my support emails at all' },
    ],
    praise: [{ group: 'Comfort', quote: 'The shoes feel really comfortable on long runs' }],
    phrases: ['comfortable on long runs'],
  },
  [BLOG]: {
    objections: [
      { group: 'too EXPENSIVE', quote: 'Acme Corp costs too much compared with others' },
    ],
    praise: [],
    phrases: ['lightweight trail shoes under a hundred dollars'],
  },
};

beforeEach(() => {
  vi.stubEnv('DEFAULT_AGENT_MODEL', MODEL);
  vi.stubEnv('KEENABLE_API_KEY', 'test-only');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await fixtures.cleanup();
});
afterAll(() => db.destroy());

async function tenant(credits: number) {
  const t = await fixtures.tenant();
  await grant(db, await billingAccount(db, t.workspaceId), { key: 'ai_credits', value: credits });
  return t;
}

function research() {
  const fetched: string[] = [];
  const transport = vi.fn(async (url: unknown, init?: { body?: unknown }) => {
    const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
    if (String(url).endsWith('/v1/search'))
      return Response.json({
        results: [REVIEW, BLOG, 'https://acme.example/reviews'].map((page) => ({
          url: page,
          title: page,
        })),
      });
    const [page] = z.object({ urls: z.array(z.string()) }).parse(body).urls;
    fetched.push(page!);
    return Response.json({ results: [{ url: page, content: PAGES[page!] ?? '', title: 'Page' }] });
  });
  return { transport, fetched };
}

const promptOf = (body: unknown) =>
  z
    .object({ messages: z.array(z.object({ content: z.string() })) })
    .parse(body)
    .messages.map((message) => message.content)
    .join('\n');

function model() {
  const fetch = vi.fn(async (_url: unknown, init?: { body?: unknown }) => {
    const prompt = promptOf(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
    const pages = [...prompt.matchAll(/^Page (\d+): (\S+)$/gmu)].map((match) => ({
      page: Number(match[1]),
      ...z.record(z.string(), z.unknown()).parse(EXTRACTED[match[2]!]),
    }));
    const content = prompt.includes('Classify each website')
      ? { domains: [{ domain: 'runnerblog.net', type: 'blog' }] }
      : { pages };
    return Response.json({
      model: MODEL,
      choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 100, completion_tokens: 20 },
    });
  });
  const gateway = createModelGateway(
    { ...gatewaySettings({}), apiKey: 'test-only', model: MODEL, baseUrl: 'https://model.test/v1' },
    { fetch, sleep: async () => {} },
  );
  return { gateway, fetch };
}

async function execute(
  t: { workspaceId: string },
  transport: ReturnType<typeof research>['transport'],
) {
  const { gateway, fetch } = model();
  const ids = (
    await db
      .selectFrom('analytics_tasks')
      .select('id')
      .where('workspace_id', '=', t.workspaceId)
      .where('task_kind', '=', policy.customer_voice.task_kind)
      .execute()
  ).map((row) => row.id);
  const worker = new AnalyticsWorker(db, loadWorkerSettings({}), {
    executors: { customer_voice_run: customerVoiceRun({ gateway: () => gateway, transport }) },
    taskScope: { workspaceId: t.workspaceId, taskIds: ids },
  });
  await worker.runUntilIdle();
  return fetch;
}

const manual = (userId: string) => ({
  depth: 'quick' as const,
  sources: SOURCES,
  trigger: { kind: 'manual' as const, userId },
});

describe('customer voice runs', () => {
  it('holds the estimate, keeps only quotes found on the page, maps objections onto existing groups and settles the cost', async () => {
    const t = await tenant(1000);
    const [existing] = await saveGroups(db, t, ['Too expensive'], new Date()).then((ids) => [
      ...ids.values(),
    ]);
    const estimate = await estimateRun(db, t, { depth: 'quick', sources: SOURCES });
    const run = await createRun(db, t, manual(t.userId));
    expect(run.credits_estimated).toBe(estimate.credits);
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1000 - estimate.credits);
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(true);

    const { transport, fetched } = research();
    await execute(t, transport);
    expect(await projectHoldsReservations(db, t.workspaceId, t.projectId)).toBe(false);

    expect(fetched.sort()).toEqual([BLOG, REVIEW]);
    const groups = await listGroups(db, t);
    expect(groups.map((group) => group.name)).toEqual(['Too expensive', 'Slow shipping']);
    expect(groups[0]!.id).toBe(existing);
    const overview = await customerVoiceOverview(db, t);
    if (overview.results.state !== 'value') throw new Error('expected results');
    const results = overview.results;
    expect(results.run).toMatchObject({
      status: 'succeeded',
      searches: QUICK.searches,
      pages_read: 2,
      pages_reused: 0,
    });
    expect(results.figures.quotes).toEqual({ verified: 6, total: 7 });
    expect(results.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Too expensive', 2],
      ['Slow shipping', 1],
    ]);
    expect(
      results.objections.flatMap((theme) => theme.quotes.map((quote) => quote.text)),
    ).not.toContain('Nobody ever answered my support emails at all');
    expect(
      results.praise.map((theme) => [theme.name, theme.quotes.map((quote) => quote.text)]),
    ).toEqual([['Comfort', ['The shoes feel really comfortable on long runs']]]);
    expect(results.sources.map((source) => [source.domain, source.source_type])).toEqual(
      expect.arrayContaining([
        ['trustpilot.com', 'review_site'],
        ['runnerblog.net', 'blog'],
      ]),
    );
    expect((await objectionBacking(db, t))?.pages.get(existing!)).toBe(2);

    const fee = requestFeeMicrousd('keenable') ?? 0;
    const call = costMicrousd(modelPrice(MODEL)!, { input_tokens: 100, output_tokens: 20 }) ?? 0;
    const charged = costCredits(fee * (QUICK.searches + 2) + call * 2);
    expect(results.run.credits_charged).toBe(charged);
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1000 - charged);
  });

  it('refuses a run the balance cannot cover with ai_credits_exhausted, holding and queuing nothing', async () => {
    const t = await tenant(1);
    await expect(createRun(db, t, manual(t.userId))).rejects.toMatchObject({
      status: 403,
      code: 'ai_credits_exhausted',
    });
    const [runs, tasks] = await Promise.all([
      db
        .selectFrom('customer_voice_runs')
        .select('id')
        .where('workspace_id', '=', t.workspaceId)
        .execute(),
      db
        .selectFrom('analytics_tasks')
        .select('id')
        .where('workspace_id', '=', t.workspaceId)
        .execute(),
    ]);
    expect([runs, tasks]).toEqual([[], []]);
    expect(await aiCreditBalance(db, t.workspaceId, new Date())).toBe(1);
  });

  it('reuses pages read inside the window instead of fetching them again', async () => {
    const t = await tenant(1000);
    await createRun(db, t, manual(t.userId));
    await execute(t, research().transport);
    expect((await estimateRun(db, t, { depth: 'quick', sources: SOURCES })).reused_pages).toBe(2);

    await createRun(db, t, manual(t.userId));
    const again = research();
    const modelCalls = await execute(t, again.transport);

    expect(again.fetched).toEqual([]);
    expect(modelCalls).not.toHaveBeenCalled();
    const overview = await customerVoiceOverview(db, t);
    if (overview.results.state !== 'value') throw new Error('expected results');
    expect(overview.results.run).toMatchObject({
      status: 'succeeded',
      pages_read: 2,
      pages_reused: 2,
    });
    expect(overview.results.objections.map((theme) => [theme.name, theme.pages])).toEqual([
      ['Too expensive', 2],
      ['Slow shipping', 1],
    ]);
  });

  it('keeps runs and projections inside their workspace', async () => {
    const [owner, other] = await Promise.all([tenant(1000), tenant(1000)]);
    const run = await createRun(db, owner, manual(owner.userId));
    await execute(owner, research().transport);
    const foreign = { workspaceId: other.workspaceId, projectId: owner.projectId };

    expect((await customerVoiceOverview(db, owner)).results.state).toBe('value');
    expect((await customerVoiceOverview(db, foreign)).results).toEqual({ state: 'none' });
    await expect(cancelRun(db, foreign, run.id)).rejects.toMatchObject({ status: 404 });
    await expect(createRun(db, foreign, manual(other.userId))).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('customer voice schedules', () => {
  it('creates a monthly schedule whose due run is enqueued once across schedulers', async () => {
    const t = await tenant(1000);
    const at = new Date('2026-11-01T00:00:00Z');
    const schedule = await setSchedule(db, t, {
      depth: 'quick',
      sources: SOURCES,
      cadence: 'monthly',
      userId: t.userId,
      at,
    });
    expect(schedule).toMatchObject({
      cadence: 'monthly',
      enabled: true,
      next_run_at: '2026-12-01T00:00:00.000Z',
    });
    const due = new Date('2026-12-01T00:00:00Z');
    const scheduler = (owner: string) => new CustomerVoiceScheduler(db, { owner, now: () => due });

    const created = await Promise.all([
      scheduler('one').runOnce(due),
      scheduler('two').runOnce(due),
    ]);
    expect(created.toSorted()).toEqual([0, 1]);
    expect(await scheduler('three').runOnce(due)).toBe(0);

    const runs = await db
      .selectFrom('customer_voice_runs')
      .select(['trigger', 'scheduled_for'])
      .where('workspace_id', '=', t.workspaceId)
      .execute();
    expect(runs).toEqual([{ trigger: 'scheduled', scheduled_for: due }]);
    const tasks = await db
      .selectFrom('analytics_tasks')
      .select('task_kind')
      .where('workspace_id', '=', t.workspaceId)
      .execute();
    expect(tasks).toEqual([{ task_kind: policy.customer_voice.task_kind }]);
    const next = await db
      .selectFrom('customer_voice_schedules')
      .select('next_run_at')
      .where('workspace_id', '=', t.workspaceId)
      .executeTakeFirstOrThrow();
    expect(next.next_run_at).toEqual(new Date('2027-01-01T00:00:00Z'));
  });
});
