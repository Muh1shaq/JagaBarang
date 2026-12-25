import {
  Asset,
  IntervalUnit,
  MaintenanceLog,
  MaintenanceSchedule,
  ScheduleUrgency,
} from '@/types';
import {
  formatTanggalIndo,
  getTodayIso,
  parseLocalDate,
  toIsoDateString,
} from '@/lib/format';

/**
 * Menambahkan hari ke tanggal YYYY-MM-DD secara aman di zona waktu lokal.
 */
export function addDaysIso(baseIso: string, days: number): string {
  const date = parseLocalDate(baseIso);
  date.setDate(date.getDate() + days);
  return toIsoDateString(date);
}

/**
 * Menambahkan bulan ke tanggal YYYY-MM-DD dengan pengamanan akhir bulan
 * (mis. 31 Jan + 1 bulan -> 28/29 Feb).
 */
export function addMonthsIso(baseIso: string, months: number): string {
  const date = parseLocalDate(baseIso);
  const originalDay = date.getDate();
  const targetMonthIndex = date.getMonth() + months;
  const targetDate = new Date(date.getFullYear(), targetMonthIndex, 1);
  const maxDayInTargetMonth = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0
  ).getDate();
  targetDate.setDate(Math.min(originalDay, maxDayInTargetMonth));
  return toIsoDateString(targetDate);
}

/**
 * Menghitung nextDueDate otomatis (Auto-Reschedule) berdasarkan tanggal pengerjaan
 * dan interval jadwal perawatan.
 */
export function calculateNextDueDate(
  completedDateIso: string,
  intervalValue: number,
  intervalUnit: IntervalUnit
): string {
  const safeVal = Math.max(1, Number(intervalValue) || 1);
  switch (intervalUnit) {
    case 'days':
      return addDaysIso(completedDateIso, safeVal);
    case 'weeks':
      return addDaysIso(completedDateIso, safeVal * 7);
    case 'months':
      return addMonthsIso(completedDateIso, safeVal);
    case 'years':
      return addMonthsIso(completedDateIso, safeVal * 12);
    default:
      return addMonthsIso(completedDateIso, safeVal);
  }
}

/**
 * Menghitung selisih hari kalender antara targetIso dan refIso (target - ref).
 */
export function diffInDays(targetIso: string, refIso = getTodayIso()): number {
  const target = parseLocalDate(targetIso);
  const ref = parseLocalDate(refIso);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - ref.getTime()) / msPerDay);
}

export interface ScheduleStatusInfo {
  urgency: ScheduleUrgency;
  daysUntil: number;
  badgeText: string; // 'Terlambat' | 'Segera' | 'Aman'
  relativeText: string; // mis. 'Terlambat 3 hari' | '4 hari lagi' | '45 hari lagi' | '4 bulan lagi'
}

/**
 * Menentukan status warna & teks jadwal perawatan:
 * - Merah (Terlambat): lewat jatuh tempo (< 0 hari)
 * - Kuning/Amber (Segera): jatuh tempo dalam <= 7 hari (0..7 hari)
 * - Hijau (Aman): jatuh tempo > 7 hari
 */
export function getScheduleStatus(
  nextDueDate: string,
  todayIso = getTodayIso()
): ScheduleStatusInfo {
  const daysUntil = diffInDays(nextDueDate, todayIso);

  if (daysUntil < 0) {
    const lateDays = Math.abs(daysUntil);
    return {
      urgency: 'overdue',
      daysUntil,
      badgeText: 'Terlambat',
      relativeText: `Terlambat ${lateDays} hari`,
    };
  }

  if (daysUntil <= 7) {
    let relativeText = `${daysUntil} hari lagi`;
    if (daysUntil === 0) relativeText = 'Hari ini';
    else if (daysUntil === 1) relativeText = 'Besok (1 hari lagi)';

    return {
      urgency: 'due_soon',
      daysUntil,
      badgeText: 'Segera',
      relativeText,
    };
  }

  const relativeText =
    daysUntil >= 60
      ? `${Math.round(daysUntil / 30)} bulan lagi`
      : `${daysUntil} hari lagi`;

  return {
    urgency: 'safe',
    daysUntil,
    badgeText: 'Aman',
    relativeText,
  };
}

/**
 * Mengurutkan jadwal perawatan dari yang paling mendesak (Terlambat -> Segera -> Aman).
 */
export function sortSchedulesByPriority(
  schedules: MaintenanceSchedule[]
): MaintenanceSchedule[] {
  return [...schedules].sort((a, b) => {
    const diff =
      parseLocalDate(a.nextDueDate).getTime() -
      parseLocalDate(b.nextDueDate).getTime();
    if (diff !== 0) return diff;
    return a.title.localeCompare(b.title, 'id');
  });
}

export type WarrantyState = 'active' | 'expiring' | 'expired' | 'none';

export interface WarrantyStatusInfo {
  state: WarrantyState;
  badgeLabel: string;
  detailText: string;
}

/**
 * Mengecek sisa masa garansi aset.
 */
export function getWarrantyStatus(
  warrantyExpiry?: string,
  todayIso = getTodayIso()
): WarrantyStatusInfo {
  if (!warrantyExpiry) {
    return {
      state: 'none',
      badgeLabel: 'Garansi Belum Diisi',
      detailText: 'Tidak ada tanggal garansi',
    };
  }

  const daysLeft = diffInDays(warrantyExpiry, todayIso);

  if (daysLeft < 0) {
    return {
      state: 'expired',
      badgeLabel: 'Garansi Habis',
      detailText: `Berakhir ${formatTanggalIndo(warrantyExpiry)}`,
    };
  }

  if (daysLeft <= 30) {
    return {
      state: 'expiring',
      badgeLabel: 'Garansi Segera Habis',
      detailText:
        daysLeft === 0
          ? 'Berakhir hari ini'
          : `Sisa ${daysLeft} hari (${formatTanggalIndo(warrantyExpiry)})`,
    };
  }

  const sisaLabel =
    daysLeft >= 60
      ? `Sisa ${Math.round(daysLeft / 30)} bulan`
      : `Sisa ${daysLeft} hari`;

  return {
    state: 'active',
    badgeLabel: `Garansi Aktif • ${sisaLabel}`,
    detailText: `Sampai ${formatTanggalIndo(warrantyExpiry)}`,
  };
}

/**
 * Menghitung total pengeluaran perawatan pada bulan berjalan.
 */
export function getCurrentMonthCost(
  logs: MaintenanceLog[],
  todayIso = getTodayIso()
): number {
  const today = parseLocalDate(todayIso);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  return logs.reduce((sum, log) => {
    const d = parseLocalDate(log.completedDate);
    if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
      return sum + (Number(log.costIdr) || 0);
    }
    return sum;
  }, 0);
}

/**
 * Membuat tautan WhatsApp (https://wa.me/?text=...) berisi pesan pengingat perawatan yang rapi.
 */
export function buildWhatsAppReminderUrl(
  schedule: MaintenanceSchedule,
  asset?: Asset,
  householdName?: string
): string {
  const status = getScheduleStatus(schedule.nextDueDate);
  const assetName = asset ? asset.name : 'Aset Rumah/Kendaraan';
  const detailLoc =
    asset?.locationOrPlate
      ? ` (${asset.locationOrPlate})`
      : '';
  const dueFormatted = formatTanggalIndo(schedule.nextDueDate);
  const header = householdName
    ? `*Pengingat Perawatan — ${householdName}*`
    : `*Pengingat Perawatan — Jaga Barang*`;

  const lines = [
    header,
    '',
    `Halo! Sekadar mengingatkan jadwal perawatan berikut:`,
    `• *Aset:* ${assetName}${detailLoc}`,
    `• *Tugas:* ${schedule.title}`,
    `• *Jatuh Tempo:* ${dueFormatted} _(${status.badgeText}: ${status.relativeText})_`,
    '',
    `Mohon kabari atau tandai selesai di aplikasi *Jaga Barang* jika sudah dikerjakan ya. Terima kasih!`,
  ];

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Membuat tautan WhatsApp berisi seluruh daftar perawatan mendesak (PRD 4.6).
 */
export function buildWhatsAppUrgentListUrl(
  items: { schedule: MaintenanceSchedule; asset?: Asset }[],
  householdName?: string
): string {
  const header = `*Daftar Perawatan Mendesak — ${householdName || 'Jaga Barang'}*`;
  const lines: string[] = [header, ''];
  items.forEach(({ schedule, asset }, idx) => {
    const status = getScheduleStatus(schedule.nextDueDate);
    const loc = asset?.locationOrPlate ? ` (${asset.locationOrPlate})` : '';
    lines.push(
      `${idx + 1}. *${schedule.title}* — ${asset?.name ?? 'Aset'}${loc}`,
      `    Jatuh tempo: ${formatTanggalIndo(schedule.nextDueDate)} _(${status.badgeText}: ${status.relativeText})_`
    );
  });
  lines.push(
    '',
    'Yuk dibagi tugasnya, lalu tandai selesai di aplikasi *Jaga Barang* setelah dikerjakan. Terima kasih!'
  );
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Mencari jadwal pajak kendaraan (tahunan / 5 tahunan) milik sebuah aset.
 */
export function findTaxSchedule(
  schedules: MaintenanceSchedule[],
  assetId: string,
  kind: 'annual' | 'five'
): MaintenanceSchedule | undefined {
  return schedules.find((s) => {
    if (s.assetId !== assetId) return false;
    const t = s.title.toLowerCase();
    if (!t.includes('pajak')) return false;
    const isFive = t.includes('5 tahun') || t.includes('plat');
    return kind === 'five' ? isFive : !isFive;
  });
}

export interface MonthCostEstimate {
  spent: number; // biaya yang sudah dikeluarkan bulan ini
  projected: number; // perkiraan biaya jadwal yang jatuh tempo s.d. akhir bulan
  projectedCount: number;
  total: number;
}

/**
 * Estimasi total biaya perawatan bulan ini (PRD 4.4):
 * biaya terpakai + perkiraan biaya jadwal yang jatuh tempo sampai akhir bulan
 * (berdasarkan biaya pengerjaan terakhir masing-masing jadwal).
 */
export function getMonthCostEstimate(
  logs: MaintenanceLog[],
  activeSchedules: MaintenanceSchedule[],
  todayIso = getTodayIso()
): MonthCostEstimate {
  const spent = getCurrentMonthCost(logs, todayIso);
  const today = parseLocalDate(todayIso);
  const endOfMonth = toIsoDateString(
    new Date(today.getFullYear(), today.getMonth() + 1, 0)
  );

  let projected = 0;
  let projectedCount = 0;
  for (const s of activeSchedules) {
    if (s.nextDueDate > endOfMonth) continue;
    projectedCount++;
    const last = logs
      .filter((l) => l.scheduleId === s.id)
      .sort((a, b) => b.completedDate.localeCompare(a.completedDate))[0];
    projected += last ? Number(last.costIdr) || 0 : 0;
  }

  return { spent, projected, projectedCount, total: spent + projected };
}

/**
 * Membuat tautan WhatsApp untuk mengundang anggota keluarga baru.
 */
export function buildWhatsAppInviteUrl(
  householdName: string,
  inviteCode: string,
  originUrl?: string
): string {
  const joinLink = originUrl
    ? `${originUrl}/mulai?kode=${encodeURIComponent(inviteCode)}`
    : `Kode: ${inviteCode}`;

  const lines = [
    `*Undangan Ruang Keluarga — Jaga Barang*`,
    '',
    `Yuk bergabung ke *${householdName}* di aplikasi *Jaga Barang* supaya kita bisa memantau jadwal perawatan rumah & kendaraan bersama!`,
    '',
    `• *Kode Undangan:* ${inviteCode}`,
    `• *Tautan:* ${joinLink}`,
  ];

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
