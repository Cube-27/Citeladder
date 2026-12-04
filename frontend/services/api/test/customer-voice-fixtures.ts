import { z } from 'zod';
import { vi } from 'vitest';

import { policy } from '../src/config.ts';
import { loadWorkerSettings } from '../src/config/analytics.ts';
import { customerVoiceRun } from '../src/customer-voice/executor.ts';
import type { Database } from '../src/db/database.ts';
import { createModelGateway, gatewaySettings } from '../src/models/gateway.ts';
import { AnalyticsWorker } from '../src/workers/analytics-worker.ts';
import { billingAccount, grant } from './prompt-fixtures.ts';
import type { VisibilityFixtures } from './visibility-fixtures.ts';

export const MODEL = 'claude-haiku-5-5';
export const SOURCES = ['review_site', 'blog'] as const;
export const REVIEW = 'https://www.trustpilot.com/review/acme.example';
export const BLOG = 'https://runnerblog.net/acme-review';
const LOOKALIKE = 'https://www.trustpilot.com/review/acmeco.example';
const OWN = 'https://acme.example/reviews';
const PAGES: Record<string, string> = {
  [REVIEW]:
    'Acme Corp is far too expensive for what you get, honestly. Shipping took three weeks to arrive. The shoes feel really comfortable on long runs.',
  [BLOG]:
    'I wanted lightweight trail shoes under a hundred dollars. Acme Corp costs too much compared with others.',
};
const SNIPPETS: Record<string, string> = {
  ...PAGES,
  [LOOKALIKE]: 'Acmeco Corp sandals fell apart within a week.',
  [OWN]: 'Acme Corp customer reviews',
};
const PUBLISHED: Record<string, string> = { [REVIEW]: '2015-03-01' };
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
const UNUSABLE = ['https://user:secret@reviews.example/acme', 'not a url'];

export async function tenant(fixtures: VisibilityFixtures, db: Database, credits: number) {
  const t = await fixtures.tenant();
  await grant(db, await billingAccount(db, t.workspaceId), { key: 'ai_credits', value: credits });
  return t;
}

export function research(
  found: readonly string[] = [REVIEW, BLOG, LOOKALIKE],
  dated: Readonly<Record<string, string>> = {},
) {
  const fetched: string[] = [];
  const searches: Record<string, unknown>[] = [];
  const transport = vi.fn((url: unknown, init?: { body?: unknown }) => {
    const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
    if (String(url).endsWith('/v1/search')) {
      searches.push(z.record(z.string(), z.unknown()).parse(body));
      return Promise.resolve(
        Response.json({
          results: [...found, ...UNUSABLE, OWN].map((page) => ({
            url: page,
            title: page,
            snippet: SNIPPETS[page] ?? '',
            published_at: dated[page],
          })),
        }),
      );
    }
    const [page] = z.object({ urls: z.array(z.string()) }).parse(body).urls;
    fetched.push(page!);
    return Promise.resolve(
      Response.json({
        results: [
          { url: page, content: PAGES[page!] ?? '', title: 'Page', published: PUBLISHED[page!] },
        ],
      }),
    );
  });
  return { transport, fetched, searches };
}

const promptOf = (body: unknown) =>
  z
    .object({ messages: z.array(z.object({ content: z.string() })) })
    .parse(body)
    .messages.map((message) => message.content)
    .join('\n');

function model() {
  const fetch = vi.fn((_url: unknown, init?: { body?: unknown }) => {
    const prompt = promptOf(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
    const pages = [...prompt.matchAll(/^Page (\d+): (\S+)$/gmu)].map((match) => ({
      page: Number(match[1]),
      ...z.record(z.string(), z.unknown()).parse(EXTRACTED[match[2]!] ?? {}),
    }));
    const content = prompt.includes('Classify each website')
      ? { domains: [{ domain: 'runnerblog.net', type: 'blog' }] }
      : { pages };
    return Promise.resolve(
      Response.json({
        model: MODEL,
        choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 20 },
      }),
    );
  });
  const gateway = createModelGateway(
    { ...gatewaySettings({}), apiKey: 'test-only', model: MODEL, baseUrl: 'https://model.test/v1' },
    { fetch, sleep: async () => {} },
  );
  return { gateway, fetch };
}

export async function execute(
  db: Database,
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

export const manual = (userId: string, at?: Date) => ({
  depth: 'quick' as const,
  sources: SOURCES,
  months: 12 as const,
  trigger: { kind: 'manual' as const, userId },
  at,
});

export function runRows(db: Database, workspaceId: string) {
  return db
    .selectFrom('customer_voice_runs')
    .selectAll()
    .where('workspace_id', '=', workspaceId)
    .orderBy('created_at')
    .execute();
}
