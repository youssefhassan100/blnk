import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, tokenValid } from '@/lib/admin-auth';

export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === '/admin/login') return NextResponse.next();
  let ok = false;
  try { ok = await tokenValid(req.cookies.get(SESSION_COOKIE)?.value); } catch { /* missing secret → treated as logged out */ }
  return ok ? NextResponse.next() : NextResponse.redirect(new URL('/admin/login', req.url));
}

export const config = { matcher: ['/admin/:path*'] };
