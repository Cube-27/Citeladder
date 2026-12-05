import { randomUUID } from 'node:crypto';

import type { Database } from '../db/database.ts';
import { ApiError, notFound } from '../errors.ts';
import {
  bigCommerceIO,
  verifyBigCommerceStore,
  type BigCommerceCredential,
  type BigCommerceIO,
} from './bigcommerce.ts';
import { IntegrationError } from './client.ts';
import { integrationSecrets } from './config.ts';
import { recordIntegrationEvents, recordRetiredMappings } from './events.ts';

export const BIGCOMMERCE_TRANSPORT = 'bigcommerce_token';
const PROVIDER = 'bigcommerce';
type Scope = Readonly<{ workspaceId: string; projectId: string }>;

export function storeRefusal(error: unknown): never {
  if (!(error instanceof IntegrationError)) throw error;
  if (error.code === 'grant_auth_failed' || error.code === 'store_not_found')
    throw new ApiError(422, error.message, { code: 'grant_auth_failed' });
  if (error.httpStatus === 429) throw new ApiError(429, error.message, { retryable: true });
  throw new ApiError(502, error.message, {
    code: 'commerce_store_unavailable',
    retryable: error.retryable,
  });
}

export async function connectBigCommerce(
  db: Database,
  input: Readonly<{ workspaceId: string; credential: BigCommerceCredential }>,
  io: BigCommerceIO = bigCommerceIO,
): Promise<string> {
  const { workspaceId, credential } = input;
  const { label } = await verifyBigCommerceStore(credential, io).catch(storeRefusal);
  const encrypted = integrationSecrets().cipher.encrypt(credential.token);
  try {
    return await db.transaction().execute(async (trx) => {
      const now = new Date();
      const existing = await trx
        .selectFrom('integration_connections')
        .select(['id', 'grant_id'])
        .where('workspace_id', '=', workspaceId)
        .where('provider', '=', PROVIDER)
        .where('account_ref', '=', credential.storeHash)
        .forUpdate()
        .executeTakeFirst();
      const grantId = existing?.grant_id ?? randomUUID();
      const connectionId = existing?.id ?? randomUUID();
      if (existing) {
        const grant = await trx
          .selectFrom('integration_oauth_grants')
          .select('token_revision')
          .where('id', '=', grantId)
          .where('workspace_id', '=', workspaceId)
          .forUpdate()
          .executeTakeFirstOrThrow();
        await trx
          .updateTable('integration_oauth_grants')
          .set({
            access_token_encrypted: encrypted,
            status: 'connected',
            token_revision: grant.token_revision + 1,
            refresh_claim_id: null,
            refresh_claim_expires_at: null,
            updated_at: now,
          })
          .where('id', '=', grantId)
          .where('workspace_id', '=', workspaceId)
          .execute();
        await trx
          .updateTable('integration_connections')
          .set({ label, updated_at: now })
          .where('id', '=', connectionId)
          .where('workspace_id', '=', workspaceId)
          .execute();
      } else {
        await trx
          .insertInto('integration_oauth_grants')
          .values({
            id: grantId,
            workspace_id: workspaceId,
            transport: BIGCOMMERCE_TRANSPORT,
            access_token_encrypted: encrypted,
            refresh_token_encrypted: '',
            token_expires_at: null,
            token_revision: 0,
            refresh_claim_id: null,
            refresh_claim_expires_at: null,
            granted_scopes: null,
            status: 'connected',
            created_at: now,
            updated_at: now,
          })
          .execute();
        await trx
          .insertInto('integration_connections')
          .values({
            id: connectionId,
            workspace_id: workspaceId,
            grant_id: grantId,
            provider: PROVIDER,
            label,
            account_ref: credential.storeHash,
            dataset_capabilities: '{}',
            last_synced_at: null,
            created_at: now,
            updated_at: now,
          })
          .execute();
      }
      await recordIntegrationEvents(trx, [
        {
          workspaceId,
          connectionId,
          grantId,
          type: 'integration.connected',
          message: 'Integration connected',
          payload: { provider: PROVIDER },
          at: now,
        },
      ]);
      return connectionId;
    });
  } catch (error) {
    if (String(error).includes('ix_integration_connections_store'))
      throw new ApiError(409, 'This store is already being connected', {
        code: 'mapping_active_owner_conflict',
      });
    throw error;
  }
}

export async function bigCommerceCredential(
  db: Database,
  input: Readonly<{ workspaceId: string; connectionId: string }>,
): Promise<BigCommerceCredential> {
  const row = await db
    .selectFrom('integration_connections as connection')
    .innerJoin('integration_oauth_grants as grant', (join) =>
      join
        .onRef('grant.id', '=', 'connection.grant_id')
        .onRef('grant.workspace_id', '=', 'connection.workspace_id'),
    )
    .select(['connection.account_ref', 'grant.status', 'grant.access_token_encrypted'])
    .where('connection.id', '=', input.connectionId)
    .where('connection.workspace_id', '=', input.workspaceId)
    .where('connection.provider', '=', PROVIDER)
    .executeTakeFirst();
  if (!row) throw notFound('Integration connection');
  const reconnect = () =>
    new IntegrationError('grant_auth_failed', 'Reconnect the BigCommerce store in Settings');
  if (row.status !== 'connected') throw reconnect();
  try {
    return {
      storeHash: row.account_ref,
      token: integrationSecrets().cipher.decrypt(row.access_token_encrypted),
    };
  } catch {
    throw reconnect();
  }
}

function activeStoreMapping(db: Database, workspaceId: string, storeHash: string) {
  return db
    .selectFrom('integration_property_mappings')
    .select(['id', 'project_id'])
    .where('workspace_id', '=', workspaceId)
    .where('provider', '=', PROVIDER)
    .where('property_ref', '=', storeHash)
    .where('status', '=', 'active');
}

const ownedElsewhere = () =>
  new ApiError(409, 'This BigCommerce store already syncs into another project', {
    code: 'mapping_active_owner_conflict',
  });

export async function refuseStoreOwnedElsewhere(db: Database, scope: Scope, storeHash: string) {
  const owner = await activeStoreMapping(db, scope.workspaceId, storeHash).executeTakeFirst();
  if (owner && owner.project_id !== scope.projectId) throw ownedElsewhere();
}

export async function linkCatalogStore(trx: Database, scope: Scope, storeHash: string) {
  const connection = await trx
    .selectFrom('integration_connections')
    .select('id')
    .where('workspace_id', '=', scope.workspaceId)
    .where('provider', '=', PROVIDER)
    .where('account_ref', '=', storeHash)
    .forKeyShare()
    .executeTakeFirst();
  if (!connection) return;
  const owner = await activeStoreMapping(trx, scope.workspaceId, storeHash)
    .forUpdate()
    .executeTakeFirst();
  if (owner?.project_id === scope.projectId) return;
  if (owner) throw ownedElsewhere();
  const now = new Date();
  const retired = await trx
    .updateTable('integration_property_mappings')
    .set({ status: 'disabled', updated_at: now })
    .where('workspace_id', '=', scope.workspaceId)
    .where('project_id', '=', scope.projectId)
    .where('provider', '=', PROVIDER)
    .where('status', '=', 'active')
    .returning(['id', 'connection_id', 'provider', 'property_ref', 'project_id'])
    .execute();
  await recordRetiredMappings(trx, scope.workspaceId, retired, now);
  await trx
    .insertInto('integration_property_mappings')
    .values({
      id: randomUUID(),
      workspace_id: scope.workspaceId,
      connection_id: connection.id,
      provider: PROVIDER,
      property_ref: storeHash,
      project_id: scope.projectId,
      status: 'active',
      created_at: now,
      updated_at: now,
    })
    .execute();
}
