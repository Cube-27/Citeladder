import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabase } from './support.ts';
import { AgentFixtures, reply, scripted, toolUse } from './agent-support.ts';
import { NotionServer } from './connector-fixtures.ts';
import { TurnConnectors } from '../src/agent/connector-tools.ts';
import {
  disconnectConnector,
  listConnectors,
  setConnectorEnabled,
} from '../src/connectors/grants.ts';
import { completeSignIn, startSignIn } from '../src/connectors/sign-in.ts';
import { grantToken, markReauth } from '../src/connectors/tokens.ts';
import { chatTranscripts } from '../src/agent/transcript.ts';
import { integrationSecrets } from '../src/integrations/config.ts';
import type { Scope } from '../src/agent/contracts.ts';

describe('Agent connectors on PostgreSQL', () => {
  const db = testDatabase();
  const fixtures = new AgentFixtures(db);
  const dropClients = async () => {
    const recorded = db
      .selectFrom('agent_connector_clients')
      .select('id')
      .where('client_id', '=', 'recorded-dcr-client');
    await db.deleteFrom('agent_connector_grants').where('client_ref', 'in', recorded).execute();
    await db
      .deleteFrom('agent_connector_clients')
      .where('client_id', '=', 'recorded-dcr-client')
      .execute();
  };
  beforeAll(dropClients);
  afterAll(async () => {
    await fixtures.cleanup();
    await dropClients();
    await db.destroy();
  });

  async function connected(scope: Scope, server = new NotionServer()) {
    await setConnectorEnabled(db, { ...scope, connectorId: 'notion', enabled: true });
    const started = await startSignIn(db, {
      ...scope,
      connectorId: 'notion',
      returnTo: null,
      io: server.fetch,
    });
    const { code, state } = server.authorize(started.url);
    await completeSignIn(db, { state, code, nonce: started.nonce, io: server.fetch });
    return { server, started, code, state };
  }
  const grant = (scope: Scope) =>
    db
      .selectFrom('agent_connector_grants')
      .selectAll()
      .where('workspace_id', '=', scope.workspaceId)
      .where('user_id', '=', scope.userId)
      .executeTakeFirstOrThrow();

  it('signs a member in with DCR and PKCE, keeps tokens encrypted and per member, and spends the state once', async () => {
    const scope = await fixtures.scope();
    const other = await fixtures.scope();
    const { server, started, code, state } = await connected(scope);
    const authorize = new URL(started.url);
    expect(Object.fromEntries(authorize.searchParams)).toMatchObject({
      client_id: 'recorded-dcr-client',
      code_challenge_method: 'S256',
      resource: 'https://mcp.notion.com/mcp',
      response_type: 'code',
    });
    const row = await grant(scope);
    expect(row.access_token_encrypted).not.toContain('access-1');
    expect(integrationSecrets().cipher.decrypt(row.access_token_encrypted)).toBe('access-1');
    expect(await listConnectors(db, scope)).toEqual([
      {
        id: 'notion',
        name: 'Notion',
        enabled: true,
        connection: {
          status: 'connected',
          connected_at: row.created_at.toISOString(),
          read_tools: 2,
        },
      },
    ]);
    expect(await listConnectors(db, other)).toEqual([
      { id: 'notion', name: 'Notion', enabled: false, connection: { status: 'not_connected' } },
    ]);
    await expect(
      completeSignIn(db, { state, code, nonce: started.nonce, io: server.fetch }),
    ).rejects.toMatchObject({ code: 'connector_state_invalid' });
    await expect(
      startSignIn(db, { ...other, connectorId: 'notion', returnTo: null, io: server.fetch }),
    ).rejects.toMatchObject({ code: 'connector_not_enabled' });
    const second = await startSignIn(db, {
      ...scope,
      connectorId: 'notion',
      returnTo: null,
      io: server.fetch,
    });
    const replay = server.authorize(second.url);
    await expect(
      completeSignIn(db, { ...replay, nonce: 'another-browser', io: server.fetch }),
    ).rejects.toMatchObject({ code: 'connector_state_invalid' });
    expect(server.calls.filter((call) => call.path === '/register')).toHaveLength(1);
  });

  it('refreshes an expired token once for concurrent callers and asks for reconnection on invalid_grant', async () => {
    const scope = await fixtures.scope();
    const { server } = await connected(scope);
    const row = await grant(scope);
    await db
      .updateTable('agent_connector_grants')
      .set({ token_expires_at: new Date(Date.now() - 1000) })
      .where('id', '=', row.id)
      .execute();
    const ref = { grantId: row.id, workspaceId: scope.workspaceId, io: server.fetch };
    const tokens = await Promise.all([
      grantToken(db, ref),
      grantToken(db, ref),
      grantToken(db, ref),
    ]);
    const fresh = { token: 'access-2', revision: row.token_revision + 1 };
    expect(tokens).toEqual([fresh, fresh, fresh]);
    expect(server.refreshes).toBe(1);
    expect((await grant(scope)).token_revision).toBe(row.token_revision + 1);
    await markReauth(db, { ...ref, revision: row.token_revision });
    expect((await listConnectors(db, scope))[0]?.connection.status).toBe('connected');
    server.refuseRefresh = true;
    await expect(grantToken(db, { ...ref, rejected: 'access-2' })).rejects.toMatchObject({
      code: 'connector_reauth',
    });
    expect((await listConnectors(db, scope))[0]?.connection.status).toBe('needs_reauth');
  });

  it("offers only enabled connectors' read tools, drops an expired list it cannot refresh, retries a 401 once and bounds the result", async () => {
    const scope = await fixtures.scope();
    const { server } = await connected(scope);
    const turn = await TurnConnectors.open(db, { scope, io: server.fetch });
    expect(turn.definitions().map((tool) => tool.name)).toEqual([
      'notion__notion-search',
      'notion__notion-fetch',
    ]);
    server.rejectNext = true;
    const outcome = await turn.call(
      'notion__notion-search',
      { query: 'content plan' },
      { signal: AbortSignal.timeout(5000), maxChars: 60 },
    );
    await turn.close();
    expect(outcome).toMatchObject({ status: 'completed', refs: [], received: [] });
    expect(outcome.text).toBe('Q4 content plan (page 1\n[result truncated at its size bound]');
    expect(server.refreshes).toBe(1);
    await db
      .updateTable('agent_connector_grants')
      .set({ tools_fetched_at: new Date(0) })
      .where('workspace_id', '=', scope.workspaceId)
      .where('user_id', '=', scope.userId)
      .execute();
    server.failToolList = true;
    expect((await TurnConnectors.open(db, { scope, io: server.fetch })).definitions()).toEqual([]);
    server.failToolList = false;
    await setConnectorEnabled(db, { ...scope, connectorId: 'notion', enabled: false });
    expect((await TurnConnectors.open(db, { scope, io: server.fetch })).definitions()).toEqual([]);
  });

  it('runs a connector read in a chat turn against the per-turn tool budget, transcript only', async () => {
    const scope = await fixtures.scope();
    const { server } = await connected(scope);
    const { run, lease } = await fixtures.claimed(scope);
    await db
      .updateTable('agent_runs')
      .set({ budget: { ...(run.budget as object), max_tool_calls: 1 } })
      .where('id', '=', run.id)
      .execute();
    const sent: string[][] = [];
    const model = scripted(
      [
        [
          toolUse('notion__notion-search', { query: 'content plan' }),
          toolUse('notion__notion-fetch', { id: '1f2e' }),
        ],
        reply('The Q4 plan publishes the pricing comparison.'),
      ],
      async (request) => {
        sent.push(
          request.tools.map((tool) => tool.name).filter((name) => name.startsWith('notion__')),
        );
      },
    );
    await fixtures
      .runtime(scope, model, {
        connectors: (database, input) =>
          TurnConnectors.open(database, { ...input, io: server.fetch }),
      })
      .execute(lease);
    expect(sent[0]).toEqual(['notion__notion-search', 'notion__notion-fetch']);
    const attempts = await db
      .selectFrom('agent_tool_attempts')
      .select(['tool_name', 'status', 'error_code'])
      .where('run_id', '=', run.id)
      .orderBy('tool_name', 'desc')
      .execute();
    expect(attempts).toEqual([
      { tool_name: 'notion__notion-search', status: 'completed', error_code: '' },
      { tool_name: 'notion__notion-fetch', status: 'refused', error_code: 'tool_budget_spent' },
    ]);
    const message = await db
      .selectFrom('agent_messages')
      .select(['content', 'evidence_refs'])
      .where('chat_id', '=', run.chat_id)
      .where('role', '=', 'agent')
      .executeTakeFirstOrThrow();
    expect(message).toEqual({
      content: 'The Q4 plan publishes the pricing comparison.',
      evidence_refs: [],
    });
    const results = async (userId: string) =>
      (await chatTranscripts(db, { ...scope, userId }, run.chat_id))
        .flatMap((item) => item.messages)
        .flatMap((entry) => entry.content)
        .filter((block) => block.type === 'tool_result')
        .map((block) => String(block.content));
    expect((await results(scope.userId))[0]).toContain('Q4 content plan');
    expect(await results(randomUUID())).toEqual(
      Array(2).fill("[Result from another member's connected account, withheld from this member]"),
    );
  });

  it("disconnect revokes at the vendor and removes only that member's grant", async () => {
    const scope = await fixtures.scope();
    const { server } = await connected(scope);
    await disconnectConnector(db, { ...scope, connectorId: 'notion', io: server.fetch });
    expect(server.revoked).toEqual(['refresh-1', 'access-1']);
    expect((await listConnectors(db, scope))[0]?.connection).toEqual({ status: 'not_connected' });
    await expect(
      disconnectConnector(db, { ...scope, connectorId: 'notion', io: server.fetch }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
