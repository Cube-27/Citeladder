import { createHash } from 'node:crypto';
import {
  agentConnectors,
  connectorById,
  type ConnectorConfig,
} from '../config/agent-connectors.ts';
import type { Database } from '../db/database.ts';
import { ConnectorError, type ConnectorFetch } from '../connectors/http.ts';
import { McpRpcError, McpSession } from '../connectors/mcp-client.ts';
import { grantToken, markReauth, storeToolList, type GrantRef } from '../connectors/tokens.ts';
import {
  cachedToolsSchema,
  callText,
  fetchToolList,
  namespaced,
  toolDefinition,
  type CachedTool,
} from '../connectors/tools.ts';
import { getLogger } from '../logging.ts';
import type { ConversationTool } from '../models/conversation.ts';
import type { Json, Scope } from './contracts.ts';
import { refused, type ToolOutcome } from './tools.ts';
import { bounded } from './turn-ending.ts';

const logger = getLogger('workers.agent.connectors');
type Entry = Readonly<{ connector: ConnectorConfig; grant: GrantRef; tool: CachedTool }>;
type GrantRow = Readonly<{
  id: string;
  connector_id: string;
  tools: unknown;
  tools_fetched_at: Date | null;
}>;

async function currentTools(
  db: Database,
  {
    scope,
    row,
    io,
    signal,
  }: { scope: Scope; row: GrantRow; io: ConnectorFetch; signal?: AbortSignal },
) {
  const connector = connectorById(row.connector_id);
  if (!connector) return [];
  const grant = { grantId: row.id, workspaceId: scope.workspaceId };
  const cached = cachedToolsSchema.safeParse(row.tools).data ?? [];
  const age = row.tools_fetched_at ? Date.now() - row.tools_fetched_at.getTime() : Infinity;
  let tools = cached;
  if (age >= agentConnectors.tool_list_ttl_seconds * 1000) {
    try {
      const token = await grantToken(db, { ...grant, io });
      tools = await fetchToolList({ io, connector, token, signal });
      await storeToolList(db, { ...grant, tools });
    } catch (error) {
      if (error instanceof ConnectorError && error.code === 'connector_reauth') return [];
      if (signal?.aborted) throw error;
      logger.warning('connector_tool_list_failed', {
        connector_id: connector.id,
        error_code: error instanceof ConnectorError ? error.code : 'unknown',
      });
    }
  }
  return tools.filter((tool) => tool.read_only).map((tool): Entry => ({ connector, grant, tool }));
}

export class TurnConnectors {
  readonly #db: Database;
  readonly #io: ConnectorFetch;
  readonly #tools: ReadonlyMap<string, Entry>;
  readonly #sessions = new Map<string, Promise<McpSession>>();
  readonly #rejected = new Map<string, string>();
  readonly #tokens = new Map<string, string>();
  private constructor(db: Database, io: ConnectorFetch, entries: readonly Entry[]) {
    this.#db = db;
    this.#io = io;
    this.#tools = new Map(
      entries.map((entry) => [namespaced(entry.connector, entry.tool.name), entry]),
    );
  }
  static async open(
    db: Database,
    { scope, io, signal }: { scope: Scope; io: ConnectorFetch; signal?: AbortSignal },
  ) {
    const rows = await db
      .selectFrom('agent_connector_grants as grant')
      .innerJoin('agent_connector_enablements as enablement', (join) =>
        join
          .onRef('enablement.workspace_id', '=', 'grant.workspace_id')
          .onRef('enablement.connector_id', '=', 'grant.connector_id'),
      )
      .select(['grant.id', 'grant.connector_id', 'grant.tools', 'grant.tools_fetched_at'])
      .where('grant.workspace_id', '=', scope.workspaceId)
      .where('grant.user_id', '=', scope.userId)
      .where('grant.status', '=', 'connected')
      .execute();
    const lists = await Promise.all(
      rows.map((row) => currentTools(db, { scope, row, io, signal })),
    );
    return new TurnConnectors(db, io, lists.flat());
  }
  definitions(): ConversationTool[] {
    return [...this.#tools.values()].map(({ connector, tool }) => toolDefinition(connector, tool));
  }
  has(name: string) {
    return this.#tools.has(name);
  }
  #session(entry: Entry, signal: AbortSignal) {
    const id = entry.connector.id;
    let opening = this.#sessions.get(id);
    if (!opening) {
      const rejected = this.#rejected.get(id);
      opening = grantToken(this.#db, { ...entry.grant, io: this.#io, rejected }).then((token) => {
        this.#tokens.set(id, token);
        return McpSession.open({ io: this.#io, connector: entry.connector, token, signal });
      });
      this.#sessions.set(id, opening);
      opening.catch(() => this.#sessions.delete(id));
    }
    return opening;
  }
  async #invoke(entry: Entry, args: Record<string, Json>, signal: AbortSignal) {
    for (let attempt = 0; ; attempt++) {
      const opening = this.#session(entry, signal);
      try {
        const session = await opening; // NOSONAR
        return await session.request(
          'tools/call',
          { name: entry.tool.name, arguments: args },
          signal,
        ); // NOSONAR
      } catch (error) {
        if (!(error instanceof ConnectorError && error.code === 'connector_unauthorized'))
          throw error;
        if (attempt > 0) {
          await markReauth(this.#db, entry.grant);
          throw new ConnectorError('connector_reauth');
        }
        this.#sessions.delete(entry.connector.id);
        const used = this.#tokens.get(entry.connector.id);
        if (used) this.#rejected.set(entry.connector.id, used);
      }
    }
  }
  async call(
    name: string,
    args: Record<string, Json>,
    { signal, maxChars }: { signal: AbortSignal; maxChars: number },
  ): Promise<ToolOutcome> {
    const entry = this.#tools.get(name);
    if (!entry)
      return refused('unknown_tool', `Unknown tool ${name}. Call one of the listed tools.`);
    try {
      const { text, isError } = callText(await this.#invoke(entry, args, signal));
      const shown = bounded(text, maxChars, '\n[result truncated at its size bound]');
      return {
        status: isError ? 'failed' : 'completed',
        text: shown,
        refs: [],
        received: [],
        omissions:
          shown === text ? [] : [{ reason: 'tool_result_truncated', count: 1, sections: [] }],
        hash: createHash('sha256').update(text).digest('hex'),
        error: isError ? 'connector_tool_error' : '',
      };
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof McpRpcError)
        return refused('invalid_arguments', error.message.slice(0, 500));
      if (error instanceof ConnectorError && error.code === 'connector_reauth')
        return refused(
          'connector_reauth',
          `${entry.connector.name} must be connected again in Settings. Answer without it.`,
        );
      logger.warning('connector_call_failed', {
        connector_id: entry.connector.id,
        error_code: error instanceof ConnectorError ? error.code : 'unknown',
      });
      return {
        ...refused(
          'connector_failed',
          `${entry.connector.name} did not answer. Answer without it.`,
        ),
        status: 'failed',
      };
    }
  }
  async close() {
    const opened = await Promise.allSettled(this.#sessions.values());
    await Promise.all(
      opened.flatMap((result) => (result.status === 'fulfilled' ? [result.value.close()] : [])),
    );
  }
}
