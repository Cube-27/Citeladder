import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test';

import { createAppQueryClient, getAppQueryClient, setAppQueryClient } from '@/lib/api/query-client';
import { queryKeys } from '@/lib/api/query-keys';
import { mswServer } from '@/test/msw-server';

import { leaveWhenSignedIn } from './signed-in-redirect';

const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'owner@example.test',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

async function destination(path: string): Promise<string | null> {
  try {
    await leaveWhenSignedIn(new Request(`https://citeladder.local${path}`));
    return null;
  } catch (thrown) {
    if (thrown instanceof Response) return thrown.headers.get('Location');
    throw thrown;
  }
}

beforeAll(() => mswServer.listen({ onUnhandledRequest: 'error' }));
afterAll(() => mswServer.close());
beforeEach(() => setAppQueryClient(createAppQueryClient()));
afterEach(() => {
  mswServer.resetHandlers();
  setAppQueryClient(undefined);
});

describe('leaveWhenSignedIn', () => {
  it('sends a signed-in visitor of the sign-in form into the app', async () => {
    mswServer.use(http.get('/api/v1/auth/me', () => HttpResponse.json({ user: USER })));
    expect(await destination('/login')).toBe('/');
    expect(await destination('/login?return_to=%2Finvitations%2Faccept%3Ftoken%3Dabc')).toBe(
      '/invitations/accept?token=abc',
    );
    expect(await destination('/login?return_to=%2F%2Fevil.example')).toBe('/');
  });

  it('keeps a signed-out visitor on the form even with a stale signed-in read cached', async () => {
    getAppQueryClient().setQueryData(queryKeys.auth.me(), USER);
    mswServer.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({ detail: 'Not authenticated' }, { status: 401 }),
      ),
    );
    expect(await destination('/login')).toBeNull();
  });
});
