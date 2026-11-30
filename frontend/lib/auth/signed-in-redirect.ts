import { redirect, redirectDocument } from 'react-router-dom';

import { authQueries } from '@/lib/api/auth';
import { getAppQueryClient } from '@/lib/api/query-client';
import { safeAuthReturnPath } from '@/lib/auth/auth-return-path';

export async function leaveWhenSignedIn(request: Request): Promise<null> {
  try {
    await getAppQueryClient().fetchQuery({ ...authQueries.me(), staleTime: 0 });
  } catch {
    return null;
  }
  const returnTo = safeAuthReturnPath(new URL(request.url).searchParams.get('return_to'));
  throw returnTo ? redirectDocument(returnTo) : redirect('/');
}
