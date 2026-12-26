import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkRateLimit,
  extractClientIp,
} from '@/lib/security/rateLimit';

const rateLimitBodySchema = z.object({
  action: z.enum([
    'login',
    'signup',
    'join_invite',
    'upload',
    'delete_account',
  ]),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = rateLimitBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Tipe aksi tidak dikenali.' },
        { status: 400 }
      );
    }

    const ip = extractClientIp(request.headers);
    const result = checkRateLimit(parsed.data.action, ip);

    if (!result.allowed) {
      return NextResponse.json(
        {
          allowed: false,
          error: result.message,
          retryAfterSeconds: result.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(result.retryAfterSeconds) },
        }
      );
    }

    return NextResponse.json({
      allowed: true,
      remaining: result.remaining,
    });
  } catch {
    return NextResponse.json(
      { error: 'Permintaan tidak valid.' },
      { status: 400 }
    );
  }
}
