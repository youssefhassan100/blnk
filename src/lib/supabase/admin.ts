import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { SESSION_COOKIE, tokenValid } from '@/lib/admin-auth';

export async function isAdminSession(): Promise<boolean> {
  try { return await tokenValid(cookies().get(SESSION_COOKIE)?.value); } catch { return false; }
}

/**
 * Service-role client (bypasses RLS). Server Actions are public HTTP endpoints, so every call
 * re-checks the session cookie instead of trusting that the page which rendered the form was protected.
 */
export async function adminDb() {
  if (!(await isAdminSession())) throw new Error('Unauthorized');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
