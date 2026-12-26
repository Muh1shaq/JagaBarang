import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ALLOWED_UPLOAD_MIMES,
  MAX_UPLOAD_BYTES,
  verifyFileMagicBytes,
} from '@/lib/security/fileSecurity';
import {
  checkRateLimit,
  extractClientIp,
} from '@/lib/security/rateLimit';

const uploadValidateSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.enum(ALLOWED_UPLOAD_MIMES, {
    error: 'Format file hanya boleh JPEG, PNG, WebP, atau PDF.',
  }),
  sizeBytes: z
    .number()
    .int()
    .min(1, 'File kosong tidak diizinkan.')
    .max(MAX_UPLOAD_BYTES, 'Ukuran file maksimal 5 MB.'),
  headerBytes: z.array(z.number().int().min(0).max(255)).min(5).max(32),
});

export async function POST(request: NextRequest) {
  const ip = extractClientIp(request.headers);
  const rl = checkRateLimit('upload', ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: rl.message },
      {
        status: 429,
        headers: { 'Retry-After': String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();
    const parsed = uploadValidateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || 'Metadata file tidak valid.',
        },
        { status: 400 }
      );
    }

    const { mimeType, headerBytes } = parsed.data;
    const isMagicValid = verifyFileMagicBytes(
      new Uint8Array(headerBytes),
      mimeType
    );

    if (!isMagicValid) {
      return NextResponse.json(
        {
          error:
            'Tanda tangan file (magic bytes) tidak cocok dengan format yang diklaim.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: 'Permintaan validasi file tidak valid.' },
      { status: 400 }
    );
  }
}
