export const MAX_HOUSEHOLD_MEMBERS = 10;
export const DEFAULT_INVITE_TTL_HOURS = 48;

const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function getCryptoRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  // Fallback Node.js apabila globalThis.crypto tidak tersedia
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const nodeCrypto = require('crypto') as typeof import('crypto');
  return new Uint8Array(nodeCrypto.randomBytes(length));
}

/**
 * Menghasilkan ID entitas menggunakan CSPRNG (crypto.getRandomValues), bukan Math.random().
 */
export function generateId(prefix: string): string {
  const bytes = getCryptoRandomBytes(12);
  let token = '';
  for (let i = 0; i < bytes.length; i++) {
    token += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return `${prefix}-${token}`;
}

/**
 * Menghasilkan kode undangan acak kriptografis sepanjang 20 karakter acak
 * (melebihi syarat minimal 16 karakter) dalam format mudah dibaca:
 * JAGA-XXXX-XXXX-XXXX-XXXX
 */
export function generateInviteCode(): string {
  const bytes = getCryptoRandomBytes(20);
  const groups: string[] = [];
  for (let g = 0; g < 4; g++) {
    let chunk = '';
    for (let i = 0; i < 5; i++) {
      const idx = bytes[g * 5 + i] % SAFE_ALPHABET.length;
      chunk += SAFE_ALPHABET[idx];
    }
    groups.push(chunk);
  }
  return `JAGA-${groups.join('-')}`;
}

/**
 * Menghasilkan waktu kedaluwarsa kode undangan (default 48 jam dari sekarang).
 */
export function createInviteExpiryIso(hours = DEFAULT_INVITE_TTL_HOURS): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

/**
 * Mengecek apakah kode undangan sudah kedaluwarsa atau dicabut.
 */
export function isInviteExpired(expiresAt?: string | null): boolean {
  if (!expiresAt) return true;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return true;
  return Date.now() >= ts;
}

/**
 * Hash kata sandi simulasi untuk mode demo lokal (PBKDF-style multi-round).
 * Catatan: Mode produksi memakai Supabase Auth (bcrypt/Argon2 di server).
 */
export function simpleHash(input: string): string {
  const salted = `jb-v2-salt::${input}::pepper`;
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let round = 0; round < 64; round++) {
    for (let i = 0; i < salted.length; i++) {
      const ch = salted.charCodeAt(i) ^ round;
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 =
      Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
      Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 =
      Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
      Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  }
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
