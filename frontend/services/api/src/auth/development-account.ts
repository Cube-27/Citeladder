import type { Database } from '../db/database.ts';
import { policy } from '../config.ts';
import { resolveSettingSpec, type SettingSource } from '../config/settings.ts';

export function developmentEmail(env: SettingSource = process.env): string {
  return String(resolveSettingSpec(policy.settings.dev_login_email, env)).trim().toLowerCase();
}

export async function isDevelopmentAccount(
  db: Database,
  { userId, email }: { userId: string; email: string },
): Promise<boolean> {
  if (!email) return false;
  const user = await db
    .selectFrom('users')
    .select(['email', 'role', 'is_active'])
    .where('id', '=', userId)
    .executeTakeFirst();
  return !!user?.is_active && user.role === 'admin' && user.email.trim().toLowerCase() === email;
}
