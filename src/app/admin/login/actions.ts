'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, SESSION_TTL, configProblem, issueToken, passwordMatches } from '@/lib/admin-auth';

// Best-effort brute-force guard (per server instance). Fine for one admin; use a shared store if you scale out.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const LOCK_MS = 10 * 60_000;

export async function login(_prev: { error: string | null }, fd: FormData): Promise<{ error: string | null }> {
  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const now = Date.now();
  const record = failures.get(ip);
  if (record && record.until > now && record.count >= MAX_FAILURES) return { error: 'Too many attempts. Try again in a few minutes.' };

  const problem = configProblem();
  if (problem) return { error: problem };

  let ok = false;
  try {
    ok = await passwordMatches(String(fd.get('password') ?? ''));
  } catch (e) {
    console.error('[admin login]', e);
    return { error: 'Login failed on the server. Check the terminal running npm run dev for details.' };
  }

  if (!ok) {
    const count = record && record.until > now ? record.count + 1 : 1;
    failures.set(ip, { count, until: now + LOCK_MS });
    await new Promise((r) => setTimeout(r, 600));
    return { error: 'Wrong password.' };
  }

  failures.delete(ip);
  cookies().set(SESSION_COOKIE, await issueToken(), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_TTL,
  });
  redirect('/admin');
}
