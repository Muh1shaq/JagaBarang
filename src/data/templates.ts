import {
  AssetCategory,
  NewAssetInput,
  NewScheduleInput,
  QuickAssetPreset,
  ScheduleTemplateItem,
} from '@/types';
import { getTodayIso } from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';

export const TPL_TAX_ANNUAL = 'tpl-veh-pajak-tahunan';
export const TPL_TAX_FIVE_YEAR = 'tpl-veh-pajak-5tahunan';

/**
 * Template jadwal perawatan cepat khas Indonesia (PRD 4.3).
 */
export const SCHEDULE_TEMPLATES: ScheduleTemplateItem[] = [
  // Rumah
  {
    id: 'tpl-home-cuci-ac',
    category: 'home',
    title: 'Cuci AC',
    description: 'Cuci filter & unit AC, cek tekanan freon',
    intervalValue: 3,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-kuras-toren',
    category: 'home',
    title: 'Kuras Toren Air',
    description: 'Kuras dan bersihkan toren / tangki air',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-filter-air',
    category: 'home',
    title: 'Ganti Filter Air',
    description: 'Ganti cartridge filter air / bersihkan galon dispenser',
    intervalValue: 3,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-mesin-cuci',
    category: 'home',
    title: 'Bersihkan Tabung Mesin Cuci',
    description: 'Pembersihan tabung & cek kebocoran mesin cuci',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-pompa-air',
    category: 'home',
    title: 'Cek Pompa Air',
    description: 'Pembersihan & cek kebocoran pompa air',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },

  // Kendaraan
  {
    id: 'tpl-veh-oli-motor',
    category: 'vehicle',
    title: 'Ganti Oli Mesin Motor',
    description: 'Ganti oli mesin & cek rem',
    intervalValue: 2,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Motor',
  },
  {
    id: 'tpl-veh-servis-cvt',
    category: 'vehicle',
    title: 'Servis CVT/Rantai',
    description: 'Servis CVT / cek rantai & busi',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Motor',
  },
  {
    id: 'tpl-veh-oli-mobil',
    category: 'vehicle',
    title: 'Ganti Oli Mobil',
    description: 'Ganti oli mesin & filter oli',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Mobil',
  },
  {
    id: TPL_TAX_ANNUAL,
    category: 'vehicle',
    title: 'Pajak STNK Tahunan',
    description: 'Pengesahan STNK & pembayaran PKB tahunan',
    intervalValue: 12,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Semua',
  },
  {
    id: TPL_TAX_FIVE_YEAR,
    category: 'vehicle',
    title: 'Pajak 5 Tahunan/Ganti Plat',
    description: 'Perpanjangan STNK 5 tahunan & ganti plat nomor',
    intervalValue: 60,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Semua',
  },
];

/** Sub-kategori sesuai PRD 4.2 */
export const HOME_SUBCATEGORIES = [
  'Elektronik',
  'Air & Plumbing',
  'Listrik',
  'Bangunan',
] as const;

/** Jenis kendaraan sesuai PRD (motor, mobil, sepeda) */
export const VEHICLE_SUBCATEGORIES = ['Motor', 'Mobil', 'Sepeda'] as const;

/** Kendaraan bermotor yang memiliki STNK, plat nomor & odometer */
export function isMotorVehicle(subCategory: string): boolean {
  return subCategory === 'Motor' || subCategory === 'Mobil';
}

export function getTemplatesByCategory(category: AssetCategory): ScheduleTemplateItem[] {
  return SCHEDULE_TEMPLATES.filter((item) => item.category === category);
}

/** Template yang relevan untuk jenis aset tertentu */
export function getTemplatesForAsset(
  category: AssetCategory,
  subCategory?: string
): ScheduleTemplateItem[] {
  const list = getTemplatesByCategory(category);
  if (category === 'home') return list;
  if (subCategory === 'Motor') {
    return list.filter((t) => t.vehicleHint === 'Motor' || t.vehicleHint === 'Semua');
  }
  if (subCategory === 'Mobil') {
    return list.filter((t) => t.vehicleHint === 'Mobil' || t.vehicleHint === 'Semua');
  }
  if (subCategory === 'Sepeda') return [];
  return list;
}

/** Template yang langsung tercentang saat membuat aset baru */
export function getDefaultTemplateIds(
  category: AssetCategory,
  subCategory: string
): string[] {
  if (category === 'home') {
    if (subCategory === 'Elektronik') return ['tpl-home-cuci-ac'];
    if (subCategory === 'Air & Plumbing') return ['tpl-home-kuras-toren'];
    return [];
  }
  if (subCategory === 'Motor') return ['tpl-veh-oli-motor', TPL_TAX_ANNUAL];
  if (subCategory === 'Mobil') return ['tpl-veh-oli-mobil', TPL_TAX_ANNUAL];
  return [];
}

/**
 * Paket "Tambah dari Template Cepat" (1–2 klik langsung jadi Aset + Jadwal).
 */
export const QUICK_ASSET_PRESETS: QuickAssetPreset[] = [
  {
    id: 'preset-ac',
    category: 'home',
    subCategory: 'Elektronik',
    defaultName: 'AC Ruang Keluarga',
    defaultBrandModel: 'Panasonic / Daikin 1 PK',
    defaultLocationOrPlate: 'Ruang Keluarga',
    badgeLabel: 'Rumah • 1 Jadwal',
    description: 'Langsung aktif dengan jadwal Cuci AC setiap 3 bulan.',
    scheduleTemplateIds: ['tpl-home-cuci-ac'],
  },
  {
    id: 'preset-motor',
    category: 'vehicle',
    subCategory: 'Motor',
    defaultName: 'Motor Harian',
    defaultBrandModel: 'Honda Beat / Yamaha NMAX',
    defaultLocationOrPlate: '',
    badgeLabel: 'Kendaraan • 3 Jadwal',
    description: 'Ganti Oli (2 bln), Servis CVT/Rantai (6 bln) & Pajak STNK Tahunan.',
    scheduleTemplateIds: ['tpl-veh-oli-motor', 'tpl-veh-servis-cvt', TPL_TAX_ANNUAL],
  },
  {
    id: 'preset-mobil',
    category: 'vehicle',
    subCategory: 'Mobil',
    defaultName: 'Mobil Keluarga',
    defaultBrandModel: 'Toyota Avanza / Honda Brio',
    defaultLocationOrPlate: '',
    badgeLabel: 'Kendaraan • 3 Jadwal',
    description: 'Ganti Oli Mobil (6 bln), Pajak STNK Tahunan & Pajak 5 Tahunan.',
    scheduleTemplateIds: ['tpl-veh-oli-mobil', TPL_TAX_ANNUAL, TPL_TAX_FIVE_YEAR],
  },
  {
    id: 'preset-toren',
    category: 'home',
    subCategory: 'Air & Plumbing',
    defaultName: 'Toren & Filter Air',
    defaultBrandModel: 'Penguin 1000L',
    defaultLocationOrPlate: 'Atap Belakang',
    badgeLabel: 'Rumah • 2 Jadwal',
    description: 'Kuras Toren Air (6 bln) dan Ganti Filter Air (3 bln).',
    scheduleTemplateIds: ['tpl-home-kuras-toren', 'tpl-home-filter-air'],
  },
  {
    id: 'preset-mesin-cuci',
    category: 'home',
    subCategory: 'Elektronik',
    defaultName: 'Mesin Cuci',
    defaultBrandModel: 'LG Inverter 8 Kg',
    defaultLocationOrPlate: 'Area Cuci Jemur',
    badgeLabel: 'Rumah • 1 Jadwal',
    description: 'Bersihkan Tabung Mesin Cuci setiap 6 bulan.',
    scheduleTemplateIds: ['tpl-home-mesin-cuci'],
  },
  {
    id: 'preset-pompa',
    category: 'home',
    subCategory: 'Air & Plumbing',
    defaultName: 'Pompa Air',
    defaultBrandModel: 'Shimizu Jet Pump',
    defaultLocationOrPlate: 'Halaman Belakang',
    badgeLabel: 'Rumah • 1 Jadwal',
    description: 'Cek Pompa Air & kebocoran setiap 6 bulan.',
    scheduleTemplateIds: ['tpl-home-pompa-air'],
  },
];

export function buildPresetAsset(
  preset: QuickAssetPreset,
  overrides?: { name?: string; locationOrPlate?: string }
): NewAssetInput {
  return {
    category: preset.category,
    subCategory: preset.subCategory,
    name: overrides?.name?.trim() || preset.defaultName,
    brandModel: preset.defaultBrandModel,
    locationOrPlate: overrides?.locationOrPlate?.trim() ?? preset.defaultLocationOrPlate,
    purchaseDate: '',
    warrantyExpiry: '',
  };
}

export function buildPresetSchedules(
  preset: QuickAssetPreset,
  todayIso = getTodayIso()
): NewScheduleInput[] {
  return preset.scheduleTemplateIds
    .map((id) => SCHEDULE_TEMPLATES.find((t) => t.id === id))
    .filter((t): t is ScheduleTemplateItem => Boolean(t))
    .map((tpl) => ({
      title: tpl.title,
      intervalValue: tpl.intervalValue,
      intervalUnit: tpl.intervalUnit,
      nextDueDate: calculateNextDueDate(todayIso, tpl.intervalValue, tpl.intervalUnit),
      reminderDaysBefore: tpl.reminderDaysBefore,
      isActive: true,
    }));
}
