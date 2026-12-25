import { Asset, MaintenanceSchedule } from '@/types';
import { formatTanggalIndo, getTodayIso } from '@/lib/format';
import { diffInDays } from '@/lib/maintenance';

/** Titik pengingat sesuai PRD 4.6: H-7, H-3, Hari-H (+ Terlambat) */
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

export function getReminderMilestone(daysUntil: number): ReminderMilestone | null {
  if (daysUntil < 0) return 'terlambat';
  if (daysUntil === 0) return 'hari_h';
  if (daysUntil <= 3) return 'h3';
  if (daysUntil <= 7) return 'h7';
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
    const milestone = getReminderMilestone(daysUntil);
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
      return { title: `Hari ini: ${t}`, body: `${name} jatuh tempo hari ini (${due}).` };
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

  // Tandai terkirim lebih dulu agar tidak dobel saat efek berjalan dua kali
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
