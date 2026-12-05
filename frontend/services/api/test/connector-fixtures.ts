import { createHash } from 'node:crypto';
import recorded from './fixtures/connectors/notion-mcp.json' with { type: 'json' };
import type { ConnectorFetch } from '../src/connectors/http.ts';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

export class NotionServer {
  readonly calls: { method: string; path: string; body: string }[] = [];
  readonly challenges = new Map<string, string>();
  readonly valid = new Set<string>();
  refreshes = 0;
  refuseRefresh = false;
  issued = 0;
  rejectNext = false;
  failToolList = false;
  readonly revoked: string[] = [];
  readonly toolCalls: { name: string; arguments: unknown }[] = [];
  readonly fetch: ConnectorFetch = async (url, init) => {
    const { pathname } = new URL(url);
    const body = typeof init.body === 'string' ? init.body : '';
    const method = init.method ?? 'GET';
    this.calls.push({ method, path: pathname, body });
    if (pathname === '/.well-known/oauth-protected-resource/mcp')
      return json(recorded.protected_resource);
    if (pathname === '/.well-known/oauth-authorization-server')
      return json(recorded.authorization_server);
    if (pathname === '/register') return json(recorded.registration, 201);
    if (pathname === '/token') return this.token(new URLSearchParams(body));
    if (pathname === '/mcp') return this.mcp(method, body, new Headers(init.headers));
    return json({ error: 'not_found' }, 404);
  };
  authorize(authorizeUrl: string) {
    const url = new URL(authorizeUrl);
    const code = `code-${this.challenges.size + 1}`;
    this.challenges.set(code, url.searchParams.get('code_challenge') ?? '');
    return { code, state: url.searchParams.get('state') ?? '' };
  }
  private issue() {
    const access = `access-${++this.issued}`;
    this.valid.add(access);
    return {
      access_token: access,
      refresh_token: `refresh-${this.issued}`,
      token_type: 'bearer',
      expires_in: 3600,
    };
  }
  private token(form: URLSearchParams) {
    if (form.get('token_type_hint')) {
      this.revoked.push(form.get('token') ?? '');
      return json({});
    }
    if (form.get('grant_type') === 'refresh_token') {
      this.refreshes++;
      if (this.refuseRefresh) return json({ error: 'invalid_grant' }, 400);
      return json(this.issue());
    }
    const challenge = this.challenges.get(form.get('code') ?? '');
    const verifier = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    if (
      !challenge ||
      challenge !== verifier ||
      form.get('client_id') !== recorded.registration.client_id
    )
      return json({ error: 'invalid_grant' }, 400);
    return json(this.issue());
  }
  private mcp(method: string, body: string, headers: Headers) {
    const token = (headers.get('authorization') ?? '').replace('Bearer ', '');
    if (!this.valid.has(token) || this.rejectNext) {
      this.rejectNext = false;
      return new Response(null, { status: 401 });
    }
    if (method === 'DELETE') return new Response(null, { status: 200 });
    const message = JSON.parse(body) as {
      id?: number;
      method: string;
      params?: { name?: string; arguments?: unknown };
    };
    if (message.id === undefined) return new Response(null, { status: 202 });
    if (message.method === 'initialize')
      return json({ jsonrpc: '2.0', id: message.id, result: recorded.initialize }, 200, {
        'mcp-session-id': 'session-1',
      });
    if (message.method === 'tools/list' && this.failToolList)
      return new Response(null, { status: 503 });
    if (message.method === 'tools/list')
      return json({ jsonrpc: '2.0', id: message.id, result: { tools: recorded.tools } });
    const name = message.params?.name ?? '';
    this.toolCalls.push({ name, arguments: message.params?.arguments });
    const answer = name === 'notion-create-pages' ? recorded.create_result : recorded.search_result;
    const event = `event: message\rdata: ${JSON.stringify({ jsonrpc: '2.0', id: message.id, result: answer })}\r\r`;
    return new Response(`: keepalive\r\r${event}`, {
      status: 200,
      headers: { 'content-type': 'Text/Event-Stream; charset=utf-8' },
    });
  }
}
