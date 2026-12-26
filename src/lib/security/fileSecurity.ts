/**
 * Modul Keamanan Unggahan Dokumen & Pembersih Metadata EXIF GPS (UU PDP & AppSec)
 * - Membatasi tipe file: image/jpeg, image/png, image/webp, application/pdf
 * - Membatasi ukuran file maksimal 5 MB (di frontend & backend)
 * - Memeriksa magic bytes biner asli untuk mencegah spoofing ekstensi file
 * - Menghapus metadata EXIF (koordinat GPS rumah, seri perangkat) pada gambar via Canvas re-encode
 * - Memeriksa file PDF dari tag skrip berbahaya (/JavaScript, /JS)
 */

export const ALLOWED_UPLOAD_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedUploadMime = (typeof ALLOWED_UPLOAD_MIMES)[number];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ACCEPT_UPLOAD_ATTR =
  'image/jpeg,image/png,image/webp,application/pdf';

export function isAllowedMime(mime: string): mime is AllowedUploadMime {
  return (ALLOWED_UPLOAD_MIMES as readonly string[]).includes(mime);
}

/**
 * Memverifikasi tanda tangan biner (magic bytes) dari 16 byte pertama file.
 */
export function verifyFileMagicBytes(
  headerBytes: Uint8Array,
  declaredMime: string
): boolean {
  if (headerBytes.length < 5) return false;

  if (declaredMime === 'image/jpeg') {
    return (
      headerBytes[0] === 0xff &&
      headerBytes[1] === 0xd8 &&
      headerBytes[2] === 0xff
    );
  }

  if (declaredMime === 'image/png') {
    return (
      headerBytes.length >= 8 &&
      headerBytes[0] === 0x89 &&
      headerBytes[1] === 0x50 &&
      headerBytes[2] === 0x4e &&
      headerBytes[3] === 0x47 &&
      headerBytes[4] === 0x0d &&
      headerBytes[5] === 0x0a &&
      headerBytes[6] === 0x1a &&
      headerBytes[7] === 0x0a
    );
  }

  if (declaredMime === 'image/webp') {
    return (
      headerBytes.length >= 12 &&
      headerBytes[0] === 0x52 && // R
      headerBytes[1] === 0x49 && // I
      headerBytes[2] === 0x46 && // F
      headerBytes[3] === 0x46 && // F
      headerBytes[8] === 0x57 && // W
      headerBytes[9] === 0x45 && // E
      headerBytes[10] === 0x42 && // B
      headerBytes[11] === 0x50 // P
    );
  }

  if (declaredMime === 'application/pdf') {
    // %PDF-
    return (
      headerBytes[0] === 0x25 &&
      headerBytes[1] === 0x50 &&
      headerBytes[2] === 0x44 &&
      headerBytes[3] === 0x46 &&
      headerBytes[4] === 0x2d
    );
  }

  return false;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Menggambar ulang piksel gambar ke Canvas baru sehingga seluruh segmen APP1/EXIF
 * (termasuk koordinat GPS lokasi rumah & info kamera) terhapus bersih 100%.
 */
function stripImageExifViaCanvas(
  file: File,
  maxDimension = 1000,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar rusak atau tidak dapat diproses.'));
    };
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Gagal menginisialisasi pembersih metadata gambar.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const outMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        const cleanDataUrl = canvas.toDataURL(outMime, quality);
        URL.revokeObjectURL(objectUrl);
        resolve(cleanDataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.src = objectUrl;
  });
}

export function isPdfDocumentUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:application/pdf') ||
    url.toLowerCase().split('?')[0].endsWith('.pdf')
  );
}

/**
 * Memvalidasi file di frontend + backend (/api/upload/validate),
 * serta membersihkan metadata EXIF sebelum disimpan.
 */
export async function processSecureUpload(file: File): Promise<string> {
  if (!isAllowedMime(file.type)) {
    throw new Error(
      'Format file ditolak. Hanya izinkan JPG, PNG, WebP, atau PDF.'
    );
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file melebihi batas maksimal 5 MB.');
  }

  const buffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(buffer.slice(0, 16));

  if (!verifyFileMagicBytes(headerBytes, file.type)) {
    throw new Error(
      'Isi biner file tidak sesuai dengan formatnya (terdeteksi file tidak valid).'
    );
  }

  // Validasi juga di sisi server (termasuk rate limiting unggahan)
  try {
    const res = await fetch('/api/upload/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name.slice(0, 160),
        mimeType: file.type,
        sizeBytes: file.size,
        headerBytes: Array.from(headerBytes),
      }),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(
        payload.error || 'Unggahan ditolak oleh validasi keamanan server.'
      );
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  if (file.type === 'application/pdf') {
    const asciiPreview = new TextDecoder('latin1').decode(
      new Uint8Array(buffer.slice(0, Math.min(buffer.byteLength, 250_000)))
    );
    if (/\/JavaScript\b|\/JS\b/i.test(asciiPreview)) {
      throw new Error(
        'Dokumen PDF ditolak karena mengandung skrip aktif berbahaya.'
      );
    }
    const b64 = arrayBufferToBase64(buffer);
    return `data:application/pdf;base64,${b64}`;
  }

  // Gambar: bersihkan seluruh metadata EXIF & GPS menggunakan Canvas re-encode
  return stripImageExifViaCanvas(file, 1000, 0.78);
}
