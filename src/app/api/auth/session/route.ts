import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createSignedSessionToken,
  getSecureCookieOptions,
  SESSION_COOKIE_NAME,
} from '@/lib/security/sessionCookie';
import {
  checkRateLimit,
  extractClientIp,
  RateLimitAction,
} from '@/lib/security/rateLimit';

const sessionBodySchema = z.object({
  userId: z.string().trim().min(2).max(120),
  action: z.enum(['login', 'signup', 'sync']).optional().default('sync'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = sessionBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parameter sesi tidak valid.' },
        { status: 400 }
      );
    }

    const { userId, action } = parsed.data;
    if (action === 'login' || action === 'signup') {
      const ip = extractClientIp(request.headers);
      const rl = checkRateLimit(action as RateLimitAction, ip);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: rl.message },
          {
            status: 429,
            headers: { 'Retry-After': String(rl.retryAfterSeconds) },
          }
        );
      }
    }

    const token = await createSignedSessionToken(userId);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE_NAME, token, getSecureCookieOptions());
    return res;
  } catch {
    return NextResponse.json(
      { error: 'Gagal memproses sesi autentikasi.' },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', getSecureCookieOptions(0));
  return res;
}
