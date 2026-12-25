import { IntervalUnit } from '@/types';

const BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Mengurai string YYYY-MM-DD menjadi objek Date pada zona waktu lokal (jam 00:00:00)
 * untuk mencegah pergeseran hari akibat UTC offset.
 */
export function parseLocalDate(isoDate: string): Date {
  if (!isoDate) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const clean = isoDate.split('T')[0];
  const [yearStr, monthStr, dayStr] = clean.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Mengubah Date lokal menjadi string YYYY-MM-DD.
 */
export function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Mengembalikan tanggal hari ini dalam format YYYY-MM-DD lokal.
 */
export function getTodayIso(): string {
  const now = new Date();
  return toIsoDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
}

/**
 * Format mata uang Rupiah Indonesia: contoh "Rp 75.000".
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safeAmount < 0;
  const absStr = Math.abs(safeAmount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${isNegative ? '-' : ''}Rp ${absStr}`;
}

/**
 * Format ribuan angka biasa (mis. odometer: "12.450 km").
 */
export function formatAngka(num: number): string {
  if (!Number.isFinite(num)) return '0';
  return Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Format tanggal Indonesia ringkas: contoh "25 Des 2026".
 */
export function formatTanggalIndo(isoDate?: string): string {
  if (!isoDate) return '-';
  const clean = isoDate.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);

  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return isoDate;
  return `${day} ${BULAN_PENDEK[monthIdx]} ${year}`;
}

/**
 * Format nama bulan & tahun saat ini: contoh "Desember 2026".
 */
export function formatBulanTahunIndo(isoDate?: string): string {
  const d = isoDate ? parseLocalDate(isoDate) : new Date();
  return `${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format teks interval perawatan dalam Bahasa Indonesia.
 */
export function formatInterval(value: number, unit: IntervalUnit): string {
  const unitMap: Record<IntervalUnit, string> = {
    days: 'hari',
    weeks: 'minggu',
    months: 'bulan',
    years: 'tahun',
  };
  return `Setiap ${value} ${unitMap[unit]}`;
}

/**
 * Kompresi gambar unggahan (foto aset/garansi/nota) di sisi klien menggunakan Canvas
 * agar hemat penyimpanan di localStorage maupun saat diunggah ke Supabase Storage.
 */
export function compressImageToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.76
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const result = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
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
          resolve(result);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
