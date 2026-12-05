import { act, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { MemoryRouter } from 'react-router-dom';

import { TooltipProvider } from '@/components/ui/tooltip';

const WORKSPACE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const { clearSession, logoutMock } = vi.hoisted(() => ({
  clearSession: vi.fn().mockResolvedValue(undefined),
  logoutMock: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/auth/session-guard', () => ({
  useSession: () => ({
    user: {
      id: '00000000-0000-4000-8000-000000000001',
      email: 'test.user@example.test',
      role: 'user',
      is_active: true,
      created_at: '2026-01-03T00:00:00Z',
      updated_at: '2026-07-14T09:22:00Z',
    },
    clearSession,
  }),
}));

vi.mock('@/lib/api/auth', () => ({
  authApi: { logout: logoutMock },
}));

import { QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';

import { ApiError } from '@/lib/api/errors';
import { createAppQueryClient } from '@/lib/api/query-client';
import { ProjectSelectionProvider } from '@/lib/project/project-scope';
import { testProjectSelection } from '@/test/render';

import { UserMenuController, UserMenuTrigger } from './user-menu';

function renderMenu(compact = false, path = '/visibility') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={createAppQueryClient()}>
        <TooltipProvider>
          <ProjectSelectionProvider value={testProjectSelection()}>
            <UserMenuController>
              <UserMenuTrigger presenter={compact ? 'compact' : 'sidebar'} />
            </UserMenuController>
          </ProjectSelectionProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function renderSplitMenu() {
  return render(
    <MemoryRouter initialEntries={['/visibility']}>
      <QueryClientProvider client={createAppQueryClient()}>
        <TooltipProvider>
          <ProjectSelectionProvider value={testProjectSelection()}>
            <UserMenuController>
              <>
                <UserMenuTrigger presenter="sidebar" />
                <UserMenuTrigger presenter="compact" />
              </>
            </UserMenuController>
          </ProjectSelectionProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('UserMenu', () => {
  afterEach(() => {
    window.localStorage.clear();
    document.cookie = 'citeladder_color_theme=; Max-Age=0; Path=/';
    document.cookie = 'citeladder_theme=; Max-Age=0; Path=/';
    delete document.documentElement.dataset.colorTheme;
    delete document.documentElement.dataset.theme;
    clearSession.mockClear();
    logoutMock.mockReset().mockResolvedValue(undefined);
  });

  it.each([
    ['/billing', 'page'],
    ['/pricing', 'page'],
    ['/settings?tab=members', 'page'],
    ['/settings?tab=integrations', null],
    ['/visibility', null],
  ])('marks the account button as the location on %s', (path, current) => {
    renderMenu(false, path);
    const account = screen.getByRole('button', { name: /test\.user@example\.test/i });
    if (current) expect(account).toHaveAttribute('aria-current', current);
    else expect(account).not.toHaveAttribute('aria-current');
  });

  it('shows Settings, Billing, MCP docs and Appearance above Sign out', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: /test\.user@example\.test/i }));

    const menu = await screen.findByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    const labels = items.map((item) => item.textContent ?? '');

    const settingsIndex = labels.findIndex((label) => /settings/i.test(label));
    const billingIndex = labels.findIndex((label) => /^billing$/i.test(label));
    const connectIndex = labels.findIndex((label) => /^mcp connections$/i.test(label));
    const appearanceIndex = labels.findIndex((label) => /^appearance$/i.test(label));
    const signOutIndex = labels.findIndex((label) => /sign out/i.test(label));

    expect(settingsIndex).toBeGreaterThanOrEqual(0);
    expect(billingIndex).toBe(settingsIndex + 1);
    expect(connectIndex).toBe(billingIndex + 1);
    expect(appearanceIndex).toBe(connectIndex + 1);
    expect(signOutIndex).toBe(appearanceIndex + 1);

    expect(items[settingsIndex]).toHaveAttribute('href', `/settings?workspace=${WORKSPACE}`);
    expect(items[billingIndex]).toHaveAttribute('href', `/billing?workspace=${WORKSPACE}`);
    expect(items[connectIndex]).toHaveAttribute(
      'href',
      `/settings?tab=connections&workspace=${WORKSPACE}`,
    );
    expect(items[connectIndex]).not.toHaveAttribute('target');

    await user.click(items[settingsIndex]!);
    await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('switches mode and color theme from the Appearance submenu and closes the menu on each choice', async () => {
    const user = userEvent.setup();
    renderMenu();

    const account = screen.getByRole('button', { name: /test\.user@example\.test/i });
    await user.click(account);
    const open = async (name: string | RegExp) => {
      act(() => screen.getByRole('menuitem', { name }).focus());
      await user.keyboard('{ArrowRight}');
    };
    const choose = async (name: string) => {
      const item = await screen.findByRole('menuitemradio', { name });
      act(() => item.focus());
      await user.keyboard('{Enter}');
      return item;
    };

    await screen.findByRole('menuitem', { name: 'Appearance' });
    await open('Appearance');
    await screen.findByRole('menuitem', { name: 'Color theme: Default' });
    await open('Color theme: Default');
    act(() => screen.getByRole('menuitemradio', { name: 'Dracula' }).focus());
    expect(document.documentElement).toHaveAttribute('data-color-theme', 'dracula');
    await choose('Catppuccin');

    await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(document.documentElement).toHaveAttribute('data-color-theme', 'catppuccin');
    expect(document.cookie).toContain('citeladder_color_theme=catppuccin');

    await user.click(account);
    await screen.findByRole('menuitem', { name: 'Appearance' });
    await open('Appearance');
    await open(/^Mode: /);
    await choose('Dark');
    await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveAttribute('data-color-theme', 'catppuccin');
  });

  it('keeps settings and sign out reachable from the compact mobile trigger', async () => {
    const user = userEvent.setup();
    renderMenu(true);

    await user.click(screen.getByRole('button', { name: /account menu/i }));

    expect(await screen.findByRole('menuitem', { name: /settings/i })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeVisible();
  });

  it('shares one logout controller and restores focus to the actual split trigger', async () => {
    const user = userEvent.setup();
    renderSplitMenu();

    const triggers = screen.getAllByRole('button');
    expect(triggers).toHaveLength(2);
    const desktopTrigger = triggers[0]!;
    const compactTrigger = triggers[1]!;

    await user.click(compactTrigger);
    expect(await screen.findByRole('menu')).toBeVisible();
    await user.keyboard('{Escape}');
    await vi.waitFor(() => expect(compactTrigger).toHaveFocus());

    await user.click(desktopTrigger);
    await user.click(await screen.findByRole('menuitem', { name: /sign out/i }));
    expect(logoutMock).toHaveBeenCalledOnce();
  });

  it('clears the client session only after the server confirms logout', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: /test\.user@example\.test/i }));
    await user.click(await screen.findByRole('menuitem', { name: /sign out/i }));

    expect(logoutMock).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(clearSession).toHaveBeenCalledOnce());
  });

  it('finishes signing out when the session had already expired', async () => {
    logoutMock.mockRejectedValueOnce(new ApiError('Unauthorized', 401, ''));
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: /test\.user@example\.test/i }));
    await user.click(await screen.findByRole('menuitem', { name: /sign out/i }));

    await vi.waitFor(() => expect(clearSession).toHaveBeenCalledOnce());
    expect(screen.queryByText(/session is still active/i)).not.toBeInTheDocument();
  });

  it('keeps the authenticated UI visible and offers a retry when logout fails', async () => {
    logoutMock.mockRejectedValueOnce(new Error('network down'));
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: /test\.user@example\.test/i }));
    await user.click(await screen.findByRole('menuitem', { name: /sign out/i }));
    await vi.waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /test\.user@example\.test/i }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/session is still active/i);
    expect(clearSession).not.toHaveBeenCalled();
    expect(screen.getAllByText('test.user@example.test')).not.toHaveLength(0);
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeEnabled();
  });
});
