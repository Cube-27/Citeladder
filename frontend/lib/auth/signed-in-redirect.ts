import { redirect } from 'react-router-dom';

import { authQueries } from '@/lib/api/auth';
import { getAppQueryClient } from '@/lib/api/query-client';
import { safeAuthReturnPath } from '@/lib/auth/auth-return-path';

export async function leaveWhenSignedIn(request: Request): Promise<null> {
  try {
    await getAppQueryClient().ensureQueryData(authQueries.me());
  } catch {
    return null;
  }
  throw redirect(safeAuthReturnPath(new URL(request.url).searchParams.get('return_to')) ?? '/');
}
