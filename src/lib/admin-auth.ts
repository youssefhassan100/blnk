/**
 * Password-only admin session. Works in both the Edge runtime (middleware) and Node (server actions),
 * so it sticks to Web Crypto. A session is "<expiry>.<HMAC of expiry>" stored in an httpOnly cookie.
 */
const enc = new TextEncoder();

export const SESSION_COOKIE = 'blnk_admin';
export const SESSION_TTL = 60 * 60 * 24 * 7; // seconds

/**
 * Signing key. Uses ADMIN_SESSION_SECRET when it is set (32+ chars); otherwise it is derived from
 * ADMIN_PASSWORD + the service-role key, so a missing secret can never lock you out of the panel.
 * Changing the password therefore also invalidates every existing session.
 */
function signingKey(): string {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 32) return explicit;
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (!password) throw new Error('ADMIN_PASSWORD is not set.');
  return `blnk-session::${password}::${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''}`;
}

/** Human-readable reason the login cannot work, or null when the environment is fine. */
export function configProblem(): string | null {
  if (!process.env.ADMIN_PASSWORD?.trim()) {
    return 'ADMIN_PASSWORD was not found. The file must be named exactly .env.local (not .env.local.txt), sit next to package.json, and the server must be restarted (Ctrl+C, then npm run dev).';
  }
  return null;
}

async function hmac(message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(signingKey()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Both sides are hashed first, so the comparison is constant-time and length-independent. */
export async function passwordMatches(input: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD?.trim();
  if (!expected) throw new Error('ADMIN_PASSWORD is not set.');
  return safeEqual(await hmac(`pw:${input.trim()}`), await hmac(`pw:${expected}`));
}

export async function issueToken(): Promise<string> {
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_TTL);
  return `${exp}.${await hmac(`session:${exp}`)}`;
}

export async function tokenValid(token: string | null | undefined): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(`session:${exp}`));
}
