/**
 * Penandatanganan & verifikasi cookie sesi HttpOnly menggunakan Web Crypto HMAC-SHA256
 * (kompatibel di Edge Middleware maupun Node.js API Route).
 */

export const SESSION_COOKIE_NAME = 'jb_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

function getSecretKeyMaterial(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  // Fallback lokal deterministik hanya untuk mode pengembangan / demo lokal
  return 'jaga-barang-local-dev-hmac-secret-key-2026-aman';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeTextBase64Url(text: string): string {
  return toBase64Url(new TextEncoder().encode(text));
}

function decodeTextBase64Url(b64url: string): string | null {
  try {
    const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

async function signPayload(payloadB64: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(getSecretKeyMaterial()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

/** Perbandingan waktu konstan (constant-time) untuk mencegah timing attack */
function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export interface SessionTokenPayload {
  uid: string;
  exp: number; // epoch ms
}

export async function createSignedSessionToken(userId: string): Promise<string> {
  const payload: SessionTokenPayload = {
    uid: userId,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadB64 = encodeTextBase64Url(JSON.stringify(payload));
  const signature = await signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export async function verifySignedSessionToken(
  token?: string | null
): Promise<SessionTokenPayload | null> {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  const expectedSig = await signPayload(payloadB64);
  if (!timingSafeEqualStr(providedSig, expectedSig)) {
    return null;
  }

  const jsonStr = decodeTextBase64Url(payloadB64);
  if (!jsonStr) return null;

  try {
    const parsed = JSON.parse(jsonStr) as SessionTokenPayload;
    if (!parsed.uid || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSecureCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}
