import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { routeApiHostRequest, type ApiHostEnv } from './worker';

const env: ApiHostEnv = {
  ORIGIN_UPSTREAM: 'https://origin.citeladder.com',
  ORIGIN_TOKEN: 'a'.repeat(32),
  PUBLIC_API_HOST: 'api.citeladder.com',
};
const SOURCE = '11111111-1111-4111-8111-111111111111';

afterEach(() => vi.unstubAllGlobals());

function captureUpstream() {
  const sent: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      sent.push(request);
      return new Response('{}', { status: 202 });
    }),
  );
  return sent;
}

async function forwardAll(authorization: string, calls: readonly (readonly [string, string])[]) {
  const sent = captureUpstream();
  for (const [method, path] of calls) {
    const response = await routeApiHostRequest(
      new Request('https://api.citeladder.com' + path, {
        method,
        headers: { authorization, cookie: 'session=private' },
      }),
      env,
    );
    expect(response.status).toBe(202);
  }
  expect(sent.every((request) => request.headers.get('cookie') === null)).toBe(true);
  expect(sent.every((request) => request.headers.get('authorization') === authorization)).toBe(
    true,
  );
  return sent;
}

const forwarded = (request: Request) => `${request.method} ${new URL(request.url).pathname}`;

describe('API host route ownership', () => {
  it('serves only the configured host', async () => {
    const sent = captureUpstream();
    const response = await routeApiHostRequest(
      new Request(`https://citeladder-api-host.workers.dev/v1/crawl-logs/ingest/${SOURCE}`, {
        method: 'POST',
        body: '{}',
      }),
      env,
    );
    expect(response.status).toBe(404);
    expect(sent).toHaveLength(0);
  });
  it.each(['ingest', 'firehose'])(
    'forwards POST /v1/crawl-logs/%s with the origin token and API public host, without cookies',
    async (kind) => {
      const sent = captureUpstream();
      const payload = new Uint8Array([31, 139, 1, 2]);
      const response = await routeApiHostRequest(
        new Request(`https://api.citeladder.com/v1/crawl-logs/${kind}/${SOURCE}`, {
          method: 'POST',
          headers: {
            authorization: 'Bearer clw_test',
            'content-encoding': 'gzip',
            cookie: 'session=private',
          },
          body: payload,
        }),
        env,
      );
      expect(response.status).toBe(202);
      expect(sent[0]!.url).toBe(`https://origin.citeladder.com/v1/crawl-logs/${kind}/${SOURCE}`);
      expect(new Uint8Array(await sent[0]!.arrayBuffer())).toEqual(payload);
      expect(sent[0]!.headers.get('authorization')).toBe('Bearer clw_test');
      expect(sent[0]!.headers.get('x-citeladder-origin-token')).toBeNull();
      expect(sent[0]!.headers.get('x-citeladder-origin-signature')).toMatch(/^[0-9a-f]{64}$/u);
      expect(sent[0]!.headers.get('x-citeladder-public-host')).toBe('api.citeladder.com');
      expect(sent[0]!.headers.get('cookie')).toBeNull();
    },
  );
  it('forwards public API calls with their bearer key and method, without cookies', async () => {
    const sent = await forwardAll('Bearer cl_live_test', [
      ['GET', '/v1/projects?limit=10'],
      ['GET', '/v1/openapi.json'],
      ['POST', `/v1/projects/${SOURCE}/audits`],
      ['PATCH', `/v1/projects/${SOURCE}/prompts/${SOURCE}`],
      ['DELETE', `/v1/projects/${SOURCE}/topics/${SOURCE}`],
    ]);
    expect(sent.map(forwarded)).toEqual([
      'GET /v1/projects',
      'GET /v1/openapi.json',
      `POST /v1/projects/${SOURCE}/audits`,
      `PATCH /v1/projects/${SOURCE}/prompts/${SOURCE}`,
      `DELETE /v1/projects/${SOURCE}/topics/${SOURCE}`,
    ]);
  });
  it('forwards MCP and its OAuth endpoints with every method the protocol uses', async () => {
    const sent = await forwardAll('Bearer mcp_access', [
      ['POST', '/mcp'],
      ['GET', '/mcp'],
      ['POST', '/mcp/register'],
      ['OPTIONS', '/mcp/register'],
      ['GET', '/authorize?client_id=c&response_type=code'],
      ['POST', '/token'],
      ['POST', '/revoke'],
      ['GET', '/.well-known/oauth-authorization-server'],
      ['GET', '/.well-known/oauth-protected-resource/mcp'],
    ]);
    expect(sent.map(forwarded)).toEqual([
      'POST /mcp',
      'GET /mcp',
      'POST /mcp/register',
      'OPTIONS /mcp/register',
      'GET /authorize',
      'POST /token',
      'POST /revoke',
      'GET /.well-known/oauth-authorization-server',
      'GET /.well-known/oauth-protected-resource/mcp',
    ]);
    expect(new URL(sent[4]!.url).search).toBe('?client_id=c&response_type=code');
    expect(sent[0]!.headers.get('x-citeladder-public-host')).toBe('api.citeladder.com');
  });
  it('answers everything else with a JSON 404 and never reaches the origin', async () => {
    const sent = captureUpstream();
    for (const [method, path] of [
      ['GET', '/pricing'],
      ['POST', '/'],
      ['GET', '/api/v1/auth/me'],
      ['POST', '/api/v1/crawl-logs/ingest/' + SOURCE],
      ['GET', '/v1/crawl-logs/ingest/' + SOURCE],
      ['POST', '/v1/crawl-logs/ingest/not-a-uuid'],
      ['PUT', `/v1/projects/${SOURCE}/topics`],
      ['GET', '/v1'],
      ['GET', '/mcp/oauth/consent?transaction=abc'],
      ['POST', '/mcp/oauth/consent'],
      ['GET', '/mcp/sse'],
      ['GET', '/.well-known/openid-configuration'],
    ] as const) {
      const response = await routeApiHostRequest(
        new Request('https://api.citeladder.com' + path, { method }),
        env,
      );
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: { code: 'not_found' } });
    }
    expect(sent).toHaveLength(0);
  });
  it('permanently redirects a reader on the bare host to the API docs', async () => {
    const sent = captureUpstream();
    const response = await routeApiHostRequest(new Request('https://api.citeladder.com/'), env);
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('https://docs.citeladder.com/api/');
    expect(sent).toHaveLength(0);
  });
  it('disallows every crawler from robots.txt without reaching the origin', async () => {
    const sent = captureUpstream();
    const response = await routeApiHostRequest(
      new Request('https://api.citeladder.com/robots.txt'),
      env,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('User-agent: *\nDisallow: /\n');
    expect(sent).toHaveLength(0);
  });
  it('answers the OpenAI apps challenge from its setting without reaching the origin', async () => {
    const sent = captureUpstream();
    const challenge = (method: string, config: ApiHostEnv) =>
      routeApiHostRequest(
        new Request('https://api.citeladder.com/.well-known/openai-apps-challenge', { method }),
        config,
      );
    const configured = { ...env, OPENAI_APPS_CHALLENGE: 'oa-challenge-token' };
    const response = await challenge('GET', configured);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('oa-challenge-token');
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect((await challenge('POST', configured)).status).toBe(404);
    expect((await challenge('GET', env)).status).toBe(404);
    expect(sent).toHaveLength(0);
  });
  it('answers the Muse challenge only at its token path without reaching the origin', async () => {
    const sent = captureUpstream();
    const challenge = (method: string, token: string, config: ApiHostEnv) =>
      routeApiHostRequest(
        new Request(`https://api.citeladder.com/.well-known/muse-challenge/${token}`, { method }),
        config,
      );
    const configured = { ...env, MUSE_CHALLENGE: 'ab12' };
    const response = await challenge('GET', 'ab12', configured);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('muse-challenge=ab12');
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect((await challenge('GET', 'cd34', configured)).status).toBe(404);
    expect((await challenge('POST', 'ab12', configured)).status).toBe(404);
    expect((await challenge('GET', 'ab12', env)).status).toBe(404);
    expect(sent).toHaveLength(0);
  });
  it('refuses plain HTTP unless local Wrangler opts in', async () => {
    const sent = captureUpstream();
    const request = () =>
      new Request(`http://api.citeladder.com/v1/crawl-logs/ingest/${SOURCE}`, {
        method: 'POST',
        body: '{}',
      });
    expect((await routeApiHostRequest(request(), env)).status).toBe(404);
    expect(sent).toHaveLength(0);
    const local = {
      ...env,
      ORIGIN_UPSTREAM: 'http://api-service:8100',
      LOCAL_WORKER_ORIGIN: 'true',
    };
    expect((await routeApiHostRequest(request(), local)).status).toBe(202);
  });
});
