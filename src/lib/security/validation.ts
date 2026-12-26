import { z } from 'zod';

/**
 * Sanitasi teks input untuk menghapus karakter kontrol tak terlihat
 * sekaligus menjaga teks bebas dari payload berbahaya.
 */
export function sanitizePlainText(input: string): string {
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
}

const cleanString = (min: number, max: number, fieldLabel: string) =>
  z
    .string({ error: `${fieldLabel} wajib diisi.` })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(min, `${fieldLabel} minimal ${min} karakter.`)
        .max(max, `${fieldLabel} maksimal ${max} karakter.`)
    );

const optionalCleanString = (max: number, fieldLabel: string) =>
  z
    .string()
    .transform(sanitizePlainText)
    .pipe(z.string().max(max, `${fieldLabel} maksimal ${max} karakter.`))
    .optional()
    .or(z.literal(''));

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return (
      dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
    );
  }, 'Tanggal kalender tidak valid.');

export const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || isoDateSchema.safeParse(val).success,
    'Format tanggal opsional tidak valid.'
  );

export const signUpInputSchema = z.object({
  name: cleanString(2, 80, 'Nama lengkap'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email tidak valid.')
    .max(120, 'Email maksimal 120 karakter.'),
  password: z
    .string()
    .min(6, 'Kata sandi minimal 6 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
});

export const signInInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email tidak valid.')
    .max(120),
  password: z.string().min(1, 'Kata sandi wajib diisi.').max(128),
});

export const householdNameSchema = cleanString(
  2,
  80,
  'Nama ruang rumah tangga'
);

export const inviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(8, 'Kode undangan tidak valid.')
  .max(40, 'Kode undangan terlalu panjang.')
  .regex(/^[A-Z0-9-]+$/, 'Kode undangan hanya boleh berisi huruf, angka, dan tanda hubung.');

export const memberAddSchema = z.object({
  name: cleanString(2, 80, 'Nama anggota'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email anggota tidak valid.')
    .max(120),
});

const safeDocumentUrlSchema = z
  .string()
  .max(7_500_000, 'Ukuran dokumen melebihi batas 5 MB.')
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('data:image/jpeg;base64,') ||
      val.startsWith('data:image/png;base64,') ||
      val.startsWith('data:image/webp;base64,') ||
      val.startsWith('data:application/pdf;base64,') ||
      val.startsWith('sb://') ||
      val.startsWith('https://'),
    'Format URL atau data dokumen tidak diizinkan.'
  )
  .optional();

export const newAssetSchema = z.object({
  category: z.enum(['home', 'vehicle']),
  subCategory: cleanString(2, 40, 'Sub-kategori'),
  name: cleanString(1, 100, 'Nama aset'),
  brandModel: z
    .string()
    .transform(sanitizePlainText)
    .pipe(z.string().max(100, 'Merek/model maksimal 100 karakter.')),
  locationOrPlate: z
    .string()
    .transform(sanitizePlainText)
    .pipe(z.string().max(60, 'Lokasi/nomor polisi maksimal 60 karakter.')),
  purchaseDate: optionalIsoDateSchema,
  warrantyExpiry: optionalIsoDateSchema,
  productionYear: z
    .number()
    .int('Tahun produksi harus bilangan bulat.')
    .min(1950, 'Tahun produksi minimal 1950.')
    .max(2100, 'Tahun produksi tidak valid.')
    .optional(),
  odometerKm: z
    .number()
    .int('Odometer harus bilangan bulat.')
    .min(0, 'Odometer tidak boleh negatif.')
    .max(9_999_999, 'Nilai odometer terlalu besar.')
    .optional(),
  imageUrl: safeDocumentUrlSchema,
  notes: optionalCleanString(1000, 'Catatan aset').transform((v) =>
    v ? v : undefined
  ),
});

export const partialAssetSchema = newAssetSchema.partial();

export const newScheduleSchema = z.object({
  title: cleanString(1, 100, 'Judul jadwal perawatan'),
  intervalValue: z
    .number()
    .int()
    .min(1, 'Interval minimal 1.')
    .max(3650, 'Interval terlalu besar.'),
  intervalUnit: z.enum(['days', 'weeks', 'months', 'years']),
  lastDoneDate: isoDateSchema.optional(),
  nextDueDate: isoDateSchema,
  reminderDaysBefore: z
    .number()
    .int()
    .min(0, 'Pengingat tidak boleh negatif.')
    .max(365, 'Pengingat maksimal 365 hari.'),
  isActive: z.boolean(),
});

export const partialScheduleSchema = newScheduleSchema.partial();

export const completeMaintenanceSchema = z.object({
  scheduleId: cleanString(2, 80, 'ID jadwal'),
  completedDate: isoDateSchema,
  costIdr: z
    .number()
    .int()
    .min(0, 'Biaya perawatan tidak boleh negatif.')
    .max(1_000_000_000, 'Nominal biaya melebihi batas wajar.'),
  completedBy: z.string().trim().max(120),
  vendorName: optionalCleanString(100, 'Nama bengkel/teknisi').transform((v) =>
    v ? v : undefined
  ),
  notes: optionalCleanString(1000, 'Catatan servis').transform((v) =>
    v ? v : undefined
  ),
  receiptUrl: safeDocumentUrlSchema,
  updatedOdometerKm: z
    .number()
    .int()
    .min(0, 'Odometer tidak boleh negatif.')
    .max(9_999_999, 'Nilai odometer terlalu besar.')
    .optional(),
});

export function validateOrThrow<T>(schema: z.ZodType<T>, payload: unknown): T {
  const res = schema.safeParse(payload);
  if (!res.success) {
    const firstIssue = res.error.issues[0];
    throw new Error(firstIssue?.message || 'Data input tidak valid.');
  }
  return res.data;
}
