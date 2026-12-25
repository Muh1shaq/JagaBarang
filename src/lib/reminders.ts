import { Asset, MaintenanceSchedule } from '@/types';
import { formatTanggalIndo, getTodayIso } from '@/lib/format';
import { diffInDays } from '@/lib/maintenance';

/** Titik pengingat sesuai PRD 4.6: H-7, H-3, Hari-H (+ Terlambat & pengingat kustom) */
export type ReminderMilestone = 'terlambat' | 'hari_h' | 'h3' | 'h7';

export const REMINDER_LABELS: Record<ReminderMilestone, string> = {
  terlambat: 'Terlambat',
  hari_h: 'Hari-H',
  h3: 'H-3',
  h7: 'H-7',
};

export interface ReminderItem {
  key: string;
  schedule: MaintenanceSchedule;
  asset?: Asset;
  milestone: ReminderMilestone;
  daysUntil: number;
}

export type NotificationPermissionState = NotificationPermission | 'unsupported';

export function getReminderMilestone(
  daysUntil: number,
  reminderDaysBefore = 7
): ReminderMilestone | null {
  const windowDays = Math.max(7, Number(reminderDaysBefore) || 7);
  if (daysUntil < 0) return 'terlambat';
  if (daysUntil === 0) return 'hari_h';
  if (daysUntil <= 3) return 'h3';
  if (daysUntil <= windowDays) return 'h7';
  return null;
}

export function getActiveReminders(
  schedules: MaintenanceSchedule[],
  assets: Asset[],
  todayIso = getTodayIso()
): ReminderItem[] {
  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const items: ReminderItem[] = [];
  for (const schedule of schedules) {
    if (!schedule.isActive) continue;
    const daysUntil = diffInDays(schedule.nextDueDate, todayIso);
    const milestone = getReminderMilestone(daysUntil, schedule.reminderDaysBefore);
    if (!milestone) continue;
    items.push({
      key: `${schedule.id}:${schedule.nextDueDate}:${milestone}`,
      schedule,
      asset: assetMap.get(schedule.assetId),
      milestone,
      daysUntil,
    });
  }
  return items.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function getReminderMessage(item: ReminderItem): { title: string; body: string } {
  const name = item.asset?.name ?? 'Aset';
  const due = formatTanggalIndo(item.schedule.nextDueDate);
  const t = item.schedule.title;
  switch (item.milestone) {
    case 'terlambat':
      return {
        title: `Terlambat: ${t}`,
        body: `${name} — sudah lewat ${Math.abs(item.daysUntil)} hari dari jatuh tempo (${due}).`,
      };
    case 'hari_h':
      return { title: `Hari-H: ${t}`, body: `${name} jatuh tempo hari ini (${due}).` };
    case 'h3':
      return {
        title: `H-3: ${t}`,
        body: `${name} jatuh tempo ${item.daysUntil} hari lagi (${due}).`,
      };
    default:
      return {
        title: `H-7: ${t}`,
        body: `${name} jatuh tempo ${item.daysUntil} hari lagi (${due}).`,
      };
  }
}

/**
 * Tautan pengingat email opsional (PRD 4.6) untuk dikirim ke email anggota keluarga.
 */
export function buildEmailReminderUrl(
  items: ReminderItem[],
  recipientEmail: string,
  householdName?: string
): string {
  const subject = `[Jaga Barang] Pengingat Perawatan — ${householdName || 'Rumah Tangga'}`;
  const lines = [
    `Halo,`,
    '',
    `Berikut daftar pengingat perawatan aset di ${householdName || 'Jaga Barang'}:`,
    '',
    ...items.map((item, idx) => {
      const assetName = item.asset?.name ?? 'Aset';
      const loc = item.asset?.locationOrPlate ? ` (${item.asset.locationOrPlate})` : '';
      return `${idx + 1}. [${REMINDER_LABELS[item.milestone]}] ${item.schedule.title} — ${assetName}${loc} (Jatuh tempo: ${formatTanggalIndo(item.schedule.nextDueDate)})`;
    }),
    '',
    'Jangan lupa tandai selesai di aplikasi Jaga Barang setelah dikerjakan.',
  ];
  return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(lines.join('\n'))}`;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export function registerReminderServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

const SENT_KEY = 'jaga_barang_notif_terkirim_v1';

/**
 * Mengirim notifikasi browser satu kali untuk setiap titik pengingat
 * (H-7, H-3, Hari-H, Terlambat) per jadwal.
 */
export async function dispatchBrowserNotifications(items: ReminderItem[]): Promise<void> {
  if (getNotificationPermission() !== 'granted') return;

  let sent: string[] = [];
  try {
    sent = JSON.parse(window.localStorage.getItem(SENT_KEY) || '[]') as string[];
  } catch {
    sent = [];
  }
  const sentSet = new Set(sent);
  const activeKeys = new Set(items.map((i) => i.key));
  const fresh = items.filter((i) => !sentSet.has(i.key));
  if (fresh.length === 0) return;

  const next = [...sent.filter((k) => activeKeys.has(k)), ...fresh.map((i) => i.key)];
  window.localStorage.setItem(SENT_KEY, JSON.stringify(next));

  const registration =
    'serviceWorker' in navigator
      ? await navigator.serviceWorker.getRegistration().catch(() => undefined)
      : undefined;

  for (const item of fresh) {
    const { title, body } = getReminderMessage(item);
    try {
      if (registration) {
        await registration.showNotification(title, { body, tag: item.key });
      } else {
        new Notification(title, { body, tag: item.key });
      }
    } catch {
      // Abaikan jika perangkat tidak mendukung
    }
  }
}
