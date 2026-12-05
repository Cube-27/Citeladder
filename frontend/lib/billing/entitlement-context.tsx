import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { billingQueries, type WorkspaceEntitlement } from '@/lib/api/billing';
import { AGENT_CAPABILITY } from '@/lib/config/billing';
import { useProjectContext } from '@/lib/project/project-context';

type EntitlementContextValue = {
  entitlement: WorkspaceEntitlement | null;
  isLoading: boolean;
  hasCapability: (key: string) => boolean;
  canStartPaidWork: boolean;
  managed: boolean;
};

const FAIL_CLOSED: Omit<EntitlementContextValue, 'isLoading'> = {
  entitlement: null,
  hasCapability: () => false,
  canStartPaidWork: false,
  managed: false,
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

export function EntitlementProvider({ children }: Readonly<{ children: ReactNode }>) {
  const { activeWorkspaceId: workspaceId, status } = useProjectContext();
  const entitlementQuery = useQuery({
    ...billingQueries.workspaceEntitlement(workspaceId ?? ''),
    enabled: workspaceId !== null,
  });

  const unresolved = workspaceId === null || status === 'resolving' || entitlementQuery.isLoading;

  const value = useMemo<EntitlementContextValue>(() => {
    const data = entitlementQuery.isError ? undefined : entitlementQuery.data;
    if (data?.status !== 'resolved') {
      return { ...FAIL_CLOSED, isLoading: unresolved };
    }
    const granted = new Map(data.capabilities.map((capability) => [capability.key, capability]));
    const hasCapability = (key: string) => {
      const capability = granted.get(key);
      if (!capability || capability.value === null) return false;
      if (capability.type === 'flag') return capability.value === true || capability.value === 1;
      if (capability.type === 'level') {
        if (typeof capability.value === 'number') return capability.value > 0;
        return (
          typeof capability.value === 'string' &&
          capability.value !== '' &&
          capability.value !== 'unset'
        );
      }
      return typeof capability.value === 'number' && capability.value > 0;
    };
    return {
      entitlement: data,
      isLoading: unresolved,
      hasCapability,
      canStartPaidWork: hasCapability(AGENT_CAPABILITY),
      managed: data.credential_mode === 'funded',
    };
  }, [entitlementQuery.data, entitlementQuery.isError, unresolved]);

  return <EntitlementContext.Provider value={value}>{children}</EntitlementContext.Provider>;
}

export function useEntitlement() {
  const context = useContext(EntitlementContext);
  if (!context) throw new Error('useEntitlement must be used within EntitlementProvider');
  return context;
}

export function useManagedPlan(): boolean {
  return useContext(EntitlementContext)?.managed ?? false;
}
