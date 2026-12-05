import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';

import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { DialogSheet } from '@/components/ui/dialog-sheet';
import { Inline, Stack } from '@/components/ui/layout';
import { StateBlock } from '@/components/ui/state-block';
import { Text } from '@/components/ui/typography';
import { providerQueries } from '@/lib/api/providers';
import type { LogicalEngine, ProviderConnection } from '@citeladder/contracts';
import {
  buildEngineCards,
  buildProviderGroups,
  transportForEngine,
  TRANSPORT_DOMAINS,
  type ProviderGroup,
} from '@/lib/providers/catalog';
import { useProviderConnection } from '@/lib/providers/use-provider-connection';
import { useActiveWorkspaceId, useWorkspaceCapability } from '@/lib/project/project-context';

import { ProviderConnectionFields } from './provider-connection-fields';
import { TRANSPORT_LOGOS } from './provider-row';

export function ProviderConnectSheet({
  id,
  engine,
  onClose,
}: Readonly<{ id: string; engine: LogicalEngine; onClose: () => void }>) {
  const catalogQuery = useQuery(providerQueries.catalog());
  const workspaceId = useActiveWorkspaceId();
  const connectionsQuery = useQuery({
    ...providerQueries.connections(workspaceId),
    enabled: workspaceId !== null,
  });
  const statesQuery = useQuery({
    ...providerQueries.states(workspaceId),
    enabled: workspaceId !== null,
  });
  const groups = buildProviderGroups(
    buildEngineCards(catalogQuery.data, statesQuery.data?.providers),
  );
  const transport = transportForEngine(groups, engine);
  const group = groups.find((candidate) => candidate.transport === transport);
  const sheet = (title: string, children: ReactNode) => (
    <DialogSheet
      id={id}
      label={title}
      title={title}
      lead={
        group ? (
          <BrandMark
            name={group.label}
            logoUrl={TRANSPORT_LOGOS[group.transport]}
            websiteUrl={TRANSPORT_DOMAINS[group.transport]}
          />
        ) : undefined
      }
      description={group ? `For ${group.engines.map((card) => card.label).join(', ')}` : undefined}
      onClose={onClose}
    >
      {children}
    </DialogSheet>
  );

  if (catalogQuery.isError || connectionsQuery.isError) {
    return sheet(
      'Connect a provider',
      <StateBlock
        kind="error"
        title="Couldn't load providers"
        error={catalogQuery.error ?? connectionsQuery.error}
        fallback="Couldn't load providers. The request failed or timed out."
        onRetry={() => {
          if (catalogQuery.isError) void catalogQuery.refetch();
          if (connectionsQuery.isError) void connectionsQuery.refetch();
        }}
        pending={catalogQuery.isFetching || connectionsQuery.isFetching}
      />,
    );
  }
  if (!catalogQuery.data || !connectionsQuery.data) {
    return sheet(
      'Connect a provider',
      <StateBlock kind="loading" label="Loading providers…" shape={{ kind: 'list' }} />,
    );
  }
  if (!group) {
    return sheet(
      'Connect a provider',
      <Text as="p" variant="body" tone="ink-2">
        This engine has no provider to connect.
      </Text>,
    );
  }
  return sheet(
    `Connect ${group.label}`,
    <ConnectForm group={group} connections={connectionsQuery.data} onClose={onClose} />,
  );
}

function ConnectForm({
  group,
  connections,
  onClose,
}: Readonly<{ group: ProviderGroup; connections: ProviderConnection[]; onClose: () => void }>) {
  const canManage = useWorkspaceCapability('manage_credentials');
  const state = useProviderConnection({ group, connections, onSaved: onClose });
  const { busy, configured, hasCredentialInput, hasPartialCredentialInput, saveMutation } = state;
  return canManage ? (
    <Stack gap="compact">
      <ProviderConnectionFields state={state} />
      <Inline gap="compact" justify="end">
        <Button type="button" variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button
          pending={saveMutation.isPending}
          pendingLabel="Saving & testing…"
          type="button"
          variant="primary"
          onClick={() => saveMutation.mutate()}
          disabled={busy || hasPartialCredentialInput || (!hasCredentialInput && !configured)}
        >
          Save & test
        </Button>
      </Inline>
    </Stack>
  ) : (
    <Inline gap="compact" justify="between">
      <Text as="p" variant="body" tone="ink-2">
        Ask a workspace owner to connect {group.label}.
      </Text>
      <Button type="button" variant="quiet" onClick={onClose}>
        Close
      </Button>
    </Inline>
  );
}
