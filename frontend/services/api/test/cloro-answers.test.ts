import { describe, expect, it } from 'vitest';
import { providerPolicy, providerSettings, type Engine } from '../src/providers/config.ts';
import { answerRequestSchema, type AnswerRequest } from '../src/answer-engines/contracts.ts';
import { executeAnswer } from '../src/answer-engines/execute.ts';
import recorded from './fixtures/answer-engines/cloro-responses.json' with { type: 'json' };

function request(engine: Engine, country_code = 'gb'): AnswerRequest {
  const route = providerPolicy.routes[engine];
  return answerRequestSchema.parse({
    logical_engine: engine,
    transport_provider: route.transport_provider,
    transport_model: route.transport_model,
    prompt: ' Which running shoes suit beginners? ',
    system_instruction: 'Answer neutrally.',
    retrieval_enabled: true,
    max_output_tokens: 512,
    timeout_seconds: 1,
    reasoning_effort: '',
    anthropic_thinking: null,
    country_code,
    anthropic_max_uses: 0,
    openai_max_tool_calls: 0,
  });
}

type Sent = { url: string; init: RequestInit };
function run(answerRequest: AnswerRequest, reply: () => Response, sent: Sent[] = []) {
  return executeAnswer(
    answerRequest,
    { secret: 'cloro-test-key', base_url: '' },
    providerSettings({}),
    async (url, init) => {
      sent.push({ url: String(url), init: init ?? {} });
      return reply();
    },
  );
}
const ok = (body: unknown) => () =>
  Response.json(body, { headers: { 'x-request-id': 'req-1', 'x-credits-charged': '6' } });

describe('cloro consumer-app answers', () => {
  it.each([
    [
      'chatgpt_full_cloro',
      '/v1/monitor/chatgpt',
      'prompt',
      { markdown: true, searchQueries: true },
    ],
    ['chatgpt_search_cloro', '/v1/monitor/chatgpt', 'prompt', { markdown: true }],
    ['google_ai_overview_cloro', '/v1/monitor/google', 'query', { aioverview: { markdown: true } }],
    ['google_ai_mode_cloro', '/v1/monitor/aimode', 'prompt', { markdown: true }],
    ['gemini_cloro', '/v1/monitor/gemini', 'prompt', { markdown: true }],
    ['bing_ai_mode', '/v1/monitor/bing/aimode', 'prompt', { markdown: true }],
    ['meta_ai', '/v1/monitor/meta-ai', 'prompt', { markdown: true }],
  ] as const)(
    '%s posts the prompt and market to %s with the API key',
    async (engine, path, field, include) => {
      const sent: Sent[] = [];
      const reply =
        engine === 'google_ai_overview_cloro' ? recorded.google_ai_overview : recorded.bing_ai_mode;
      await run(request(engine), ok(reply), sent);
      expect(sent).toHaveLength(1);
      expect(sent[0]!.url).toBe(`https://api.cloro.dev${path}`);
      expect(new Headers(sent[0]!.init.headers).get('authorization')).toBe('Bearer cloro-test-key');
      expect(JSON.parse(String(sent[0]!.init.body))).toEqual({
        [field]: 'Which running shoes suit beginners?',
        country: 'GB',
        include,
      });
    },
  );

  it('falls back to the configured country when the market has none', async () => {
    const sent: Sent[] = [];
    await run(request('meta_ai', ''), ok(recorded.bing_ai_mode), sent);
    expect(JSON.parse(String(sent[0]!.init.body))).toMatchObject({ country: 'US' });
  });

  it('reads cited pills, deduplicated sources and the charged credits from a recorded Bing AI Mode answer', async () => {
    const answer = await run(request('bing_ai_mode'), ok(recorded.bing_ai_mode));
    expect(
      answer.answer_text.startsWith('Small marketing agencies most commonly use **NetHunt CRM**'),
    ).toBe(true);
    expect(answer.citations.map((citation) => [citation.ordinal, citation.domain])).toEqual([
      [0, 'nethunt.com'],
      [1, 'nethunt.com'],
      [2, 'nethunt.com'],
      [3, 'nethunt.com'],
    ]);
    expect(answer.retrieved_sources?.map((source) => source.domain)).toEqual([
      'nethunt.com',
      'forbes.com',
      'leadsavvy.pro',
    ]);
    expect(answer).toMatchObject({
      transport_provider: 'cloro',
      transport_model: 'bing-aimode',
      search_used: true,
      search_events: [],
      provider_metadata: { id: 'req-1', credits_charged: 6, model: 'bing-aimode' },
    });
    const blank = await run(request('bing_ai_mode'), () =>
      Response.json(recorded.bing_ai_mode, { headers: { 'x-credits-charged': ' ' } }),
    );
    expect(blank.provider_metadata).toMatchObject({ credits_charged: null });
  });

  it('reads every page Meta AI searched as retrieved and its search step as a search event', async () => {
    const answer = await run(request('meta_ai'), ok(recorded.meta_ai));
    expect(answer.citations.map((citation) => citation.domain)).toEqual([
      'software.firstreviewers.com',
      'velotouch.com',
      'runsonwhat.com',
      'mentionfox.com',
    ]);
    expect(answer.retrieved_sources?.map((source) => source.domain)).toEqual([
      'runsonwhat.com',
      'strategicrevenueinsights.com',
      'resonatehq.com',
      'stackedreview.com',
      'destinationcrm.com',
    ]);
    expect(answer.search_events.map((event) => event.query)).toEqual([
      'Searching CRM usage trends',
    ]);
  });

  it('keeps ChatGPT fan-out queries and cites its sources when the answer has no pills', async () => {
    const answer = await run(request('chatgpt_full_cloro'), ok(recorded.chatgpt));
    expect(answer.search_events.map((event) => event.query)).toEqual([
      'best running shoes for flat feet 2026',
    ]);
    expect(answer.citations.map((citation) => citation.url)).toEqual([
      'https://www.runnersworld.com/gear/flat-feet',
      'https://www.brooksrunning.com/adrenaline',
      'https://www.runnersworld.com/gear/flat-feet',
    ]);
    expect(answer.retrieved_sources).toHaveLength(2);
    expect(answer.provider_metadata).toMatchObject({
      model: 'gpt-5-3',
      query_text_available: true,
    });
  });

  it('reads the AI Overview from a Google Search reply and reports an absent one as its own outcome', async () => {
    const overview = await run(
      request('google_ai_overview_cloro'),
      ok(recorded.google_ai_overview),
    );
    expect(overview.answer_text).toContain(
      '**CRM (Customer Relationship Management) for small agencies**',
    );
    expect(overview.citations.map((citation) => citation.domain)).toEqual([
      'salesforce.com',
      'hubspot.com',
      'uschamber.com',
      'uschamber.com',
    ]);
    await expect(
      run(request('google_ai_overview_cloro'), ok(recorded.google_without_ai_overview)),
    ).rejects.toMatchObject({ code: 'no_ai_overview', retryable: false });
    await expect(
      run(
        request('google_ai_overview_cloro'),
        ok({ ...recorded.google_without_ai_overview, result: { aioverview: null } }),
      ),
    ).rejects.toMatchObject({ code: 'no_ai_overview', retryable: false });
    await expect(
      run(request('google_ai_mode_cloro'), ok(recorded.google_without_ai_overview)),
    ).rejects.toMatchObject({ code: 'empty_answer' });
  });

  it.each([
    [
      403,
      { success: false, error: { code: 'INSUFFICIENT_CREDITS', message: 'Insufficient credits' } },
      'provider_account_unavailable',
      false,
    ],
    [
      401,
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid API key' } },
      'auth_failure',
      false,
    ],
    [
      429,
      { success: false, error: { code: 'CONCURRENCY_LIMIT_EXCEEDED', message: 'Too many' } },
      'rate_limit',
      true,
    ],
    [
      502,
      { success: false, error: { code: 'EXTERNAL_SERVICE_ERROR', message: 'Upstream' } },
      'server_error',
      true,
    ],
  ] as const)('maps HTTP %i to %s', async (status, body, code, retryable) => {
    await expect(
      run(request('gemini_cloro'), () => Response.json(body, { status })),
    ).rejects.toMatchObject({ code, retryable });
  });
});
