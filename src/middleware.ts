import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getSecurityHeaders } from '@/lib/security/headers';
import {
  SESSION_COOKIE_NAME,
  verifySignedSessionToken,
} from '@/lib/security/sessionCookie';

const PUBLIC_PATHS = ['/masuk', '/privasi', '/sw.js'];
const PUBLIC_API_PREFIXES = ['/api/auth/session', '/api/security/rate-limit'];

function applySecurityHeaders(res: NextResponse): NextResponse {
  const isDev = process.env.NODE_ENV !== 'production';
  for (const { key, value } of getSecurityHeaders(isDev)) {
    res.headers.set(key, value);
  }
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  const isPublicPage = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isPublicApi = PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p));

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  // 1. Cek sesi cookie HttpOnly Jaga Barang
  const rawSessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verifiedLocalSession = await verifySignedSessionToken(rawSessionCookie);
  let isAuthenticated = Boolean(verifiedLocalSession);

  // 2. Jika Supabase dikonfigurasi, verifikasi juga sesi di sisi server melalui @supabase/ssr
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
            })
          );
        },
      },
    });

    const { data } = await supabase.auth.getUser();
    if (data.user) {
      isAuthenticated = true;
    }
  }

  // Izinkan halaman publik & endpoint auth publik dengan security headers tetap aktif
  if (isPublicPage || isPublicApi) {
    return applySecurityHeaders(response);
  }

  // Proteksi seluruh endpoint API privat
  if (pathname.startsWith('/api/')) {
    if (!isAuthenticated) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'Sesi tidak valid atau belum masuk.' },
          { status: 401 }
        )
      );
    }
    return applySecurityHeaders(response);
  }

  // Proteksi seluruh rute halaman aplikasi di sisi server
  if (!isAuthenticated) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/masuk';
    const inviteCode = searchParams.get('kode');
    loginUrl.search = inviteCode
      ? `?kode=${encodeURIComponent(inviteCode)}`
      : '';
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return applySecurityHeaders(response);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
