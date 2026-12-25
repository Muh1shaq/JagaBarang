import { AssetCategory, QuickAssetPreset, ScheduleTemplateItem } from '@/types';

/**
 * Daftar template jadwal perawatan cepat khas Indonesia
 * (ditampilkan saat menambah aset baru sesuai kategori Rumah / Kendaraan).
 */
export const SCHEDULE_TEMPLATES: ScheduleTemplateItem[] = [
  // Kategori: Rumah
  {
    id: 'tpl-home-cuci-ac',
    category: 'home',
    title: 'Cuci AC',
    description: 'Cuci filter, evaporator & cek tekanan freon unit AC',
    intervalValue: 3,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-kuras-toren',
    category: 'home',
    title: 'Kuras Toren Air',
    description: 'Bersihkan lumut & endapan lumpur di tangki toren air',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-filter-air',
    category: 'home',
    title: 'Ganti Filter Air',
    description: 'Ganti cartridge sedimen/karbon filter air rumah atau dispenser',
    intervalValue: 3,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-mesin-cuci',
    category: 'home',
    title: 'Bersihkan Tabung Mesin Cuci',
    description: 'Tub clean & bersihkan saringan kotoran mesin cuci',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },
  {
    id: 'tpl-home-pompa-air',
    category: 'home',
    title: 'Cek Pompa Air',
    description: 'Periksa otomatis pompa, tekanan tabung & potensi rembesan pipa',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
  },

  // Kategori: Kendaraan
  {
    id: 'tpl-veh-oli-motor',
    category: 'vehicle',
    title: 'Ganti Oli Mesin Motor',
    description: 'Ganti oli mesin rutin & cek kampas rem serta tekanan ban',
    intervalValue: 2,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Motor',
  },
  {
    id: 'tpl-veh-servis-cvt',
    category: 'vehicle',
    title: 'Servis CVT/Rantai',
    description: 'Bersihkan CVT & oli gardan (matic) atau pelumasan rantai & cek busi',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Motor',
  },
  {
    id: 'tpl-veh-oli-mobil',
    category: 'vehicle',
    title: 'Ganti Oli Mobil',
    description: 'Ganti oli mesin, filter oli, dan pengecekan fluida ruang mesin',
    intervalValue: 6,
    intervalUnit: 'months',
    reminderDaysBefore: 7,
    vehicleHint: 'Mobil',
  },
  {
    id: 'tpl-veh-pajak-tahunan',
    category: 'vehicle',
    title: 'Pajak STNK Tahunan',
    description: 'Pengesahan STNK & pembayaran PKB tahunan (Samsat / SIGNAL)',
    intervalValue: 12,
    intervalUnit: 'months',
    reminderDaysBefore: 14,
    vehicleHint: 'Semua',
  },
  {
    id: 'tpl-veh-pajak-5tahunan',
    category: 'vehicle',
    title: 'Pajak 5 Tahunan/Ganti Plat',
    description: 'Cek fisik kendaraan, perpanjangan STNK 5 tahunan & ganti plat nomor',
    intervalValue: 60,
    intervalUnit: 'months',
    reminderDaysBefore: 30,
    vehicleHint: 'Semua',
  },
];

export const HOME_SUBCATEGORIES = [
  'Elektronik',
  'Instalasi Air',
  'Instalasi Listrik',
  'Bangunan & Atap',
] as const;

export const VEHICLE_SUBCATEGORIES = ['Motor', 'Mobil'] as const;

export function getTemplatesByCategory(category: AssetCategory): ScheduleTemplateItem[] {
  return SCHEDULE_TEMPLATES.filter((item) => item.category === category);
}

/**
 * Paket "Tambah dari Template Cepat" (1-2 klik langsung jadi Aset + Jadwal).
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
    defaultLocationOrPlate: 'B 1234 XYZ',
    badgeLabel: 'Kendaraan • 3 Jadwal',
    description: 'Otomatis menjadwalkan Ganti Oli (2 bln), Servis CVT/Rantai (6 bln) & Pajak STNK.',
    scheduleTemplateIds: [
      'tpl-veh-oli-motor',
      'tpl-veh-servis-cvt',
      'tpl-veh-pajak-tahunan',
    ],
  },
  {
    id: 'preset-mobil',
    category: 'vehicle',
    subCategory: 'Mobil',
    defaultName: 'Mobil Keluarga',
    defaultBrandModel: 'Toyota Avanza / Honda Brio',
    defaultLocationOrPlate: 'B 8899 KLG',
    badgeLabel: 'Kendaraan • 3 Jadwal',
    description: 'Lengkap dengan Ganti Oli Mobil (6 bln), Pajak STNK Tahunan & Pajak 5 Tahunan.',
    scheduleTemplateIds: [
      'tpl-veh-oli-mobil',
      'tpl-veh-pajak-tahunan',
      'tpl-veh-pajak-5tahunan',
    ],
  },
  {
    id: 'preset-toren',
    category: 'home',
    subCategory: 'Instalasi Air',
    defaultName: 'Toren & Filter Air',
    defaultBrandModel: 'Penguin 1000L',
    defaultLocationOrPlate: 'Atap Belakang',
    badgeLabel: 'Rumah • 2 Jadwal',
    description: 'Menjadwalkan Kuras Toren Air (6 bln) dan Ganti Filter Air (3 bln).',
    scheduleTemplateIds: ['tpl-home-kuras-toren', 'tpl-home-filter-air'],
  },
  {
    id: 'preset-mesin-cuci',
    category: 'home',
    subCategory: 'Elektronik',
    defaultName: 'Mesin Cuci Front Load',
    defaultBrandModel: 'LG Inverter 8 Kg',
    defaultLocationOrPlate: 'Area Cuci Jemur',
    badgeLabel: 'Rumah • 1 Jadwal',
    description: 'Pengingat rutin Bersihkan Tabung Mesin Cuci setiap 6 bulan.',
    scheduleTemplateIds: ['tpl-home-mesin-cuci'],
  },
  {
    id: 'preset-pompa',
    category: 'home',
    subCategory: 'Instalasi Air',
    defaultName: 'Pompa Air Sumur/Pendorong',
    defaultBrandModel: 'Shimizu Jet Pump',
    defaultLocationOrPlate: 'Halaman Belakang',
    badgeLabel: 'Rumah • 1 Jadwal',
    description: 'Pengingat Cek Pompa Air & instalasi pipa setiap 6 bulan.',
    scheduleTemplateIds: ['tpl-home-pompa-air'],
  },
];
