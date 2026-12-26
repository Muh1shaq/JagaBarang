import { HouseholdMember } from '@/types';
import { LocalStore, StoredUser } from '@/lib/repository/types';
import { getTodayIso } from '@/lib/format';
import { addDaysIso, addMonthsIso } from '@/lib/maintenance';
import {
  createInviteExpiryIso,
  generateInviteCode,
  simpleHash,
} from '@/lib/ids';

export const DEMO_EMAIL = 'budi@contoh.id';
export const DEMO_PASSWORD = 'demo123';

/**
 * Data contoh realistis Indonesia, dengan kode undangan kriptografis 20-karakter
 * dan masa berlaku 48 jam:
 * 1. AC Kamar Utama — Cuci AC (Terlambat 3 hari)
 * 2. Toren Air Atap — Kuras Toren (Aman, 45 hari lagi)
 * 3. Honda Vario 160 — Ganti Oli Mesin (Segera, 4 hari lagi) & Pajak STNK Tahunan (Aman, 4 bulan lagi)
 * 4. 4 riwayat servis dengan biaya Rupiah
 */
export function createDemoStore(todayIso = getTodayIso()): LocalStore {
  const householdId = 'hh-keluarga-pratama';
  const pw = simpleHash(DEMO_PASSWORD);

  const users: StoredUser[] = [
    {
      id: 'usr-budi',
      name: 'Budi Pratama',
      email: DEMO_EMAIL,
      createdAt: addMonthsIso(todayIso, -8),
      passwordHash: pw,
    },
    {
      id: 'usr-siti',
      name: 'Siti Rahma',
      email: 'siti@contoh.id',
      createdAt: addMonthsIso(todayIso, -8),
      passwordHash: pw,
    },
    {
      id: 'usr-raka',
      name: 'Raka Pratama',
      email: 'raka@contoh.id',
      createdAt: addMonthsIso(todayIso, -3),
      passwordHash: pw,
    },
  ];

  const members: HouseholdMember[] = users.map((u, i) => ({
    id: `mem-${i + 1}`,
    householdId,
    userId: u.id,
    name: u.name,
    email: u.email,
    role: i === 0 ? 'owner' : 'member',
    joinedAt: u.createdAt,
  }));

  return {
    version: 2,
    users,
    sessionUserId: 'usr-budi',
    households: [
      {
        id: householdId,
        name: 'Rumah Keluarga Pratama',
        inviteCode: generateInviteCode(),
        inviteExpiresAt: createInviteExpiryIso(48),
        ownerId: 'usr-budi',
        createdAt: addMonthsIso(todayIso, -8),
        members,
      },
    ],
    assets: [
      {
        id: 'ast-ac-utama',
        householdId,
        category: 'home',
        subCategory: 'Elektronik',
        name: 'AC Kamar Utama',
        brandModel: 'Daikin Flash Inverter 1 PK (FTKQ25)',
        locationOrPlate: 'Kamar Tidur Utama',
        purchaseDate: addMonthsIso(todayIso, -16),
        warrantyExpiry: addMonthsIso(todayIso, 20),
        notes: 'Langganan teknisi Pak Hendra.',
        isArchived: false,
      },
      {
        id: 'ast-toren-atap',
        householdId,
        category: 'home',
        subCategory: 'Air & Plumbing',
        name: 'Toren Air Atap',
        brandModel: 'Penguin TB 110 (1.050 Liter)',
        locationOrPlate: 'Dak Atap Belakang',
        purchaseDate: addMonthsIso(todayIso, -28),
        warrantyExpiry: addMonthsIso(todayIso, 32),
        notes: 'Matikan saklar pompa pendorong di dapur sebelum menguras.',
        isArchived: false,
      },
      {
        id: 'ast-vario-160',
        householdId,
        category: 'vehicle',
        subCategory: 'Motor',
        name: 'Honda Vario 160',
        brandModel: 'Honda Vario 160 CBS',
        locationOrPlate: 'B 4512 KJT',
        purchaseDate: addMonthsIso(todayIso, -20),
        warrantyExpiry: addMonthsIso(todayIso, 16),
        productionYear: 2024,
        odometerKm: 12450,
        notes: 'Pakai oli SPX-2 0.8L. Fotokopi BPKB di laci kerja.',
        isArchived: false,
      },
    ],
    schedules: [
      {
        id: 'sch-cuci-ac-utama',
        assetId: 'ast-ac-utama',
        title: 'Cuci AC',
        intervalValue: 3,
        intervalUnit: 'months',
        lastDoneDate: addDaysIso(addMonthsIso(todayIso, -3), -3),
        nextDueDate: addDaysIso(todayIso, -3),
        reminderDaysBefore: 7,
        isActive: true,
      },
      {
        id: 'sch-oli-vario',
        assetId: 'ast-vario-160',
        title: 'Ganti Oli Mesin',
        intervalValue: 2,
        intervalUnit: 'months',
        lastDoneDate: addDaysIso(addMonthsIso(todayIso, -2), 4),
        nextDueDate: addDaysIso(todayIso, 4),
        reminderDaysBefore: 7,
        isActive: true,
      },
      {
        id: 'sch-kuras-toren',
        assetId: 'ast-toren-atap',
        title: 'Kuras Toren',
        intervalValue: 6,
        intervalUnit: 'months',
        lastDoneDate: addDaysIso(addMonthsIso(todayIso, -6), 45),
        nextDueDate: addDaysIso(todayIso, 45),
        reminderDaysBefore: 7,
        isActive: true,
      },
      {
        id: 'sch-pajak-vario',
        assetId: 'ast-vario-160',
        title: 'Pajak STNK Tahunan',
        intervalValue: 12,
        intervalUnit: 'months',
        lastDoneDate: addMonthsIso(todayIso, -8),
        nextDueDate: addMonthsIso(todayIso, 4),
        reminderDaysBefore: 7,
        isActive: true,
      },
    ],
    logs: [
      {
        id: 'log-1',
        scheduleId: 'sch-oli-vario',
        assetId: 'ast-vario-160',
        completedBy: 'usr-raka',
        completedDate: todayIso.slice(0, 8) + '01',
        costIdr: 145000,
        vendorName: 'AHASS Tebet Raya',
        notes: 'Ganti oli + cek rem depan & tekanan ban.',
      },
      {
        id: 'log-2',
        scheduleId: 'sch-kuras-toren',
        assetId: 'ast-toren-atap',
        completedBy: 'usr-budi',
        completedDate: addDaysIso(addMonthsIso(todayIso, -4), -15),
        costIdr: 120000,
        vendorName: 'Kang Dedi Teknik Air',
        notes: 'Kuras lumut dasar toren & ganti pelampung otomatis.',
      },
      {
        id: 'log-3',
        scheduleId: 'sch-cuci-ac-utama',
        assetId: 'ast-ac-utama',
        completedBy: 'usr-siti',
        completedDate: addDaysIso(addMonthsIso(todayIso, -3), -3),
        costIdr: 85000,
        vendorName: 'Pak Hendra Teknik AC',
        notes: 'Cuci indoor & outdoor, freon normal.',
      },
      {
        id: 'log-4',
        scheduleId: 'sch-pajak-vario',
        assetId: 'ast-vario-160',
        completedBy: 'usr-budi',
        completedDate: addMonthsIso(todayIso, -8),
        costIdr: 365000,
        vendorName: 'Aplikasi SIGNAL Samsat Digital',
        notes: 'PKB tahunan + SWDKLLJ via SIGNAL.',
      },
    ],
  };
}
