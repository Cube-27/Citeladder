import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vite-plus/test';

import type { AgentConnector } from '@citeladder/contracts/agent-connectors';
import { agentConnectorsApi } from '@/lib/api/agent-connectors';
import { renderWithProviders, selectionAs, type TestRole } from '@/test/render';

const { list, enable, disconnect, navigate } = vi.hoisted(() => ({
  list: vi.fn<() => Promise<AgentConnector[]>>(),
  enable: vi.fn<(workspaceId: string, connectorId: string) => Promise<void>>(),
  disconnect: vi.fn<(workspaceId: string, connectorId: string) => Promise<void>>(),
  navigate: vi.fn<(url: string) => void>(),
}));
Object.assign(agentConnectorsApi, { list, enable, disconnect });
vi.mock('@/lib/navigation/hard-navigate', () => ({ hardNavigate: navigate }));

import { AgentConnectors } from './agent-connectors';

const notion = (patch: Partial<AgentConnector>): AgentConnector => ({
  id: 'notion',
  name: 'Notion',
  enabled: false,
  connection: { status: 'not_connected' },
  ...patch,
});

function renderTab(role: TestRole) {
  return renderWithProviders(<AgentConnectors />, { projectSelection: selectionAs(role) });
}

beforeEach(() => {
  list.mockReset();
  enable.mockReset().mockResolvedValue(undefined);
  disconnect.mockReset().mockResolvedValue(undefined);
  navigate.mockReset();
});

it('lets only an Owner or Admin turn a connector on for the workspace', async () => {
  const user = userEvent.setup();
  list.mockResolvedValue([notion({})]);
  const member = renderTab('member');
  const row = await screen.findByTestId('connector-row-notion');
  expect(row).toHaveTextContent('NotionAsk a workspace owner or admin.Off');
  expect(within(row).queryByRole('button')).toBeNull();
  member.unmount();

  renderTab('admin');
  await user.click(await screen.findByRole('button', { name: 'Turn on' }));
  expect(enable.mock.calls[0]?.[1]).toBe('notion');
});

it('connects a member through the sign-in route and disconnects only after confirmation, even once turned off', async () => {
  const user = userEvent.setup();
  list.mockResolvedValueOnce([notion({ enabled: true })]);
  const view = renderTab('member');
  await user.click(await screen.findByRole('button', { name: 'Connect' }));
  expect(navigate.mock.calls[0]?.[0]).toMatch(
    /\/agent\/connectors\/workspaces\/([^/]+)\/notion\/connect\?return_to=%2Fsettings%3Ftab%3Dconnectors%26workspace%3D\1$/u,
  );
  view.unmount();

  list.mockResolvedValue([
    notion({
      enabled: false,
      connection: { status: 'connected', connected_at: '2026-12-01T10:00:00Z', read_tools: 2 },
    }),
  ]);
  renderTab('member');
  const row = await screen.findByTestId('connector-row-notion');
  expect(row).toHaveTextContent('Off');
  await user.click(within(row).getByRole('button', { name: 'Disconnect' }));
  expect(disconnect).not.toHaveBeenCalled();
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Disconnect' }),
  );
  expect(disconnect.mock.calls[0]?.[1]).toBe('notion');
});
