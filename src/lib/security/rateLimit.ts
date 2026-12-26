/**
 * Rate Limiter berbasis Sliding Window di memori server (dan fallback sisi klien)
 * untuk mencegah serangan brute-force & spam pada endpoint sensitif:
 * login, daftar, gabung kode undangan, unggah file, dan hapus akun.
 */

export type RateLimitAction =
  | 'login'
  | 'signup'
  | 'join_invite'
  | 'upload'
  | 'delete_account';

interface RateLimitRule {
  maxRequests: number;
  windowMs: number;
  errorMessage: string;
}

export const RATE_LIMIT_RULES: Record<RateLimitAction, RateLimitRule> = {
  login: {
    maxRequests: 5,
    windowMs: 60 * 1000, // 5 percobaan per menit
    errorMessage:
      'Terlalu banyak percobaan masuk. Silakan tunggu 1 menit sebelum mencoba kembali.',
  },
  signup: {
    maxRequests: 5,
    windowMs: 60 * 1000, // 5 pendaftaran per menit
    errorMessage:
      'Terlalu banyak percobaan pendaftaran. Silakan tunggu 1 menit lagi.',
  },
  join_invite: {
    maxRequests: 6,
    windowMs: 5 * 60 * 1000, // 6 percobaan kode undangan per 5 menit
    errorMessage:
      'Terlalu banyak percobaan kode undangan. Tunggu 5 menit untuk mencegah tebakan kode.',
  },
  upload: {
    maxRequests: 15,
    windowMs: 60 * 1000, // 15 unggahan file per menit
    errorMessage:
      'Terlalu banyak unggahan file dalam waktu singkat. Silakan tunggu sebentar.',
  },
  delete_account: {
    maxRequests: 3,
    windowMs: 5 * 60 * 1000,
    errorMessage:
      'Terlalu banyak permintaan sensitif. Silakan tunggu beberapa menit.',
  },
};

const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  message?: string;
}

export function checkRateLimit(
  action: RateLimitAction,
  identifier: string
): RateLimitResult {
  const rule = RATE_LIMIT_RULES[action];
  if (!rule) {
    return { allowed: true, remaining: 10, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const key = `${action}:${identifier || 'anonymous'}`;
  const cutoff = now - rule.windowMs;

  const existing = (buckets.get(key) || []).filter((ts) => ts > cutoff);

  if (existing.length >= rule.maxRequests) {
    const oldest = existing[0] || now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + rule.windowMs - now) / 1000)
    );
    buckets.set(key, existing);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      message: `${rule.errorMessage} (Coba lagi dalam ${retryAfterSeconds} detik)`,
    };
  }

  existing.push(now);
  buckets.set(key, existing);

  // Bersihkan map secara berkala agar tidak bocor memori
  if (buckets.size > 2000) {
    for (const [k, timestamps] of buckets.entries()) {
      if (timestamps.every((t) => t <= cutoff)) {
        buckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, rule.maxRequests - existing.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return headers.get('x-real-ip')?.trim() || '127.0.0.1';
}
