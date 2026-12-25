import { JagaBarangDatabase } from '@/types';
import { getTodayIso } from '@/lib/format';
import { addDaysIso, addMonthsIso } from '@/lib/maintenance';

/**
 * Menghasilkan data awal (seed data) realistis Indonesia yang dihitung
 * secara dinamis relatif terhadap tanggal hari ini agar status demo selalu akurat:
 * 1. AC Kamar Utama (Rumah) — Cuci AC (Terlambat 3 hari)
 * 2. Toren Air Atap (Rumah) — Kuras Toren Air (Aman, 45 hari lagi)
 * 3. Honda Vario 160 (Kendaraan) — Ganti Oli Mesin (Segera, 4 hari lagi) & Pajak STNK Tahunan (Aman, 4 bulan lagi)
 * 4. 4 entri riwayat servis realistis (termasuk pengeluaran bulan ini agar KPI bulan berjalan langsung hidup)
 */
export function createInitialSeedDatabase(todayIso = getTodayIso()): JagaBarangDatabase {
  const householdId = 'hh-keluarga-pratama';

  return {
    household: {
      id: householdId,
      name: 'Rumah Keluarga Pratama',
      inviteCode: 'JAGA-7K9P',
      members: [
        {
          id: 'mem-1',
          name: 'Budi Pratama',
          role: 'owner',
          contact: '0812-8890-4412',
          joinedAt: addMonthsIso(todayIso, -8),
        },
        {
          id: 'mem-2',
          name: 'Siti Rahma',
          role: 'member',
          contact: '0813-7721-9033',
          joinedAt: addMonthsIso(todayIso, -8),
        },
        {
          id: 'mem-3',
          name: 'Raka Pratama',
          role: 'member',
          contact: 'raka.pratama@email.id',
          joinedAt: addMonthsIso(todayIso, -3),
        },
      ],
    },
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
        warrantyExpiry: addMonthsIso(todayIso, 20), // Garansi kompresor masih aktif
        notes: 'Langganan teknisi Pak Hendra (0857-1122-3344). Gunakan mode tekanan semprot sedang.',
      },
      {
        id: 'ast-toren-atap',
        householdId,
        category: 'home',
        subCategory: 'Instalasi Air',
        name: 'Toren Air Atap',
        brandModel: 'Penguin TB 110 (1.050 Liter)',
        locationOrPlate: 'Dak Atap Belakang',
        purchaseDate: addMonthsIso(todayIso, -28),
        warrantyExpiry: addMonthsIso(todayIso, 32),
        notes: 'Matikan saklar pompa pendorong di dapur sebelum membuka keran pembuangan kuras.',
      },
      {
        id: 'ast-vario-160',
        householdId,
        category: 'vehicle',
        subCategory: 'Motor',
        name: 'Honda Vario 160',
        brandModel: 'Honda Vario 160 CBS (2024)',
        locationOrPlate: 'B 4512 KJT',
        purchaseDate: addMonthsIso(todayIso, -20),
        warrantyExpiry: addMonthsIso(todayIso, 16),
        odometerKm: 12450,
        notes: 'Pakai oli SPX-2 0.8L. STNK atas nama Budi Pratama, simpan fotokopi BPKB di laci kerja.',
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
        nextDueDate: addDaysIso(todayIso, -3), // Terlambat 3 hari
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
        nextDueDate: addDaysIso(todayIso, 4), // Segera, 4 hari lagi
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
        nextDueDate: addDaysIso(todayIso, 45), // Aman, 45 hari lagi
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
        nextDueDate: addMonthsIso(todayIso, 4), // Aman, 4 bulan lagi
        reminderDaysBefore: 14,
        isActive: true,
      },
    ],
    logs: [
      {
        id: 'log-1',
        scheduleId: 'sch-oli-vario',
        assetId: 'ast-vario-160',
        completedBy: 'Raka Pratama',
        completedDate: todayIso.slice(0, 8) + '01', // Awal bulan ini agar masuk KPI biaya perawatan bulan ini
        costIdr: 145000,
        vendorName: 'AHASS Tebet Raya',
        notes: 'Servis ringan CVT + ganti busi & oli gardan sekalian cek rem depan.',
      },
      {
        id: 'log-2',
        scheduleId: 'sch-kuras-toren',
        assetId: 'ast-toren-atap',
        completedBy: 'Budi Pratama',
        completedDate: addDaysIso(addMonthsIso(todayIso, -4), -15),
        costIdr: 120000,
        vendorName: 'Kang Dedi Teknik Air',
        notes: 'Kuras bersih lumut dasar toren & ganti seal radar pelampung otomatis.',
      },
      {
        id: 'log-3',
        scheduleId: 'sch-cuci-ac-utama',
        assetId: 'ast-ac-utama',
        completedBy: 'Siti Rahma',
        completedDate: addDaysIso(addMonthsIso(todayIso, -3), -3),
        costIdr: 85000,
        vendorName: 'Pak Hendra Teknik AC',
        notes: 'Cuci indoor & outdoor, tekanan freon masih normal dingin.',
      },
      {
        id: 'log-4',
        scheduleId: 'sch-pajak-vario',
        assetId: 'ast-vario-160',
        completedBy: 'Budi Pratama',
        completedDate: addMonthsIso(todayIso, -8),
        costIdr: 365000,
        vendorName: 'Aplikasi SIGNAL Samsat Digital',
        notes: 'Pembayaran PKB tahunan + SWDKLLJ via aplikasi SIGNAL, e-TBPKP tersimpan.',
      },
    ],
  };
}
