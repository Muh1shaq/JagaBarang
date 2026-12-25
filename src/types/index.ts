export type AssetCategory = 'home' | 'vehicle';

export type IntervalUnit = 'days' | 'weeks' | 'months' | 'years';

export type ScheduleUrgency = 'overdue' | 'due_soon' | 'safe';

export type MemberRole = 'owner' | 'member';

/** Tabel `users` */
export interface UserAccount {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  createdAt: string; // YYYY-MM-DD
}

/** Tabel `household_members` (dengan nama & email pengguna untuk tampilan) */
export interface HouseholdMember {
  id: string;
  householdId: string;
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: string; // YYYY-MM-DD
}

/** Tabel `households` */
export interface Household {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  createdAt: string; // YYYY-MM-DD
  members: HouseholdMember[]; // Maksimal 10 anggota
}

/** Tabel `assets` */
export interface Asset {
  id: string;
  householdId: string;
  category: AssetCategory;
  subCategory: string; // Rumah: Elektronik, Air & Plumbing, Listrik, Bangunan | Kendaraan: Motor, Mobil, Sepeda
  name: string;
  brandModel: string;
  locationOrPlate: string; // Lokasi ruangan (Rumah) atau Nomor Polisi (Kendaraan)
  purchaseDate: string; // YYYY-MM-DD atau ''
  warrantyExpiry: string; // YYYY-MM-DD atau ''
  productionYear?: number; // Khusus kendaraan
  odometerKm?: number;
  imageUrl?: string;
  notes?: string;
  isArchived: boolean;
}

/** Tabel `maintenance_schedules` */
export interface MaintenanceSchedule {
  id: string;
  assetId: string;
  title: string;
  intervalValue: number;
  intervalUnit: IntervalUnit;
  lastDoneDate?: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  reminderDaysBefore: number;
  isActive: boolean;
}

/** Tabel `maintenance_logs` */
export interface MaintenanceLog {
  id: string;
  scheduleId: string;
  assetId: string;
  completedBy: string; // userId
  completedDate: string; // YYYY-MM-DD
  costIdr: number;
  vendorName?: string;
  notes?: string;
  receiptUrl?: string;
}

/** Data satu ruang rumah tangga yang sedang aktif */
export interface JagaBarangDatabase {
  household: Household;
  assets: Asset[];
  schedules: MaintenanceSchedule[];
  logs: MaintenanceLog[];
}

export type NewAssetInput = Omit<Asset, 'id' | 'householdId' | 'isArchived'>;
export type NewScheduleInput = Omit<MaintenanceSchedule, 'id' | 'assetId'>;

export interface ScheduleTemplateItem {
  id: string;
  category: AssetCategory;
  title: string;
  description: string;
  intervalValue: number;
  intervalUnit: IntervalUnit;
  reminderDaysBefore: number;
  vehicleHint?: 'Motor' | 'Mobil' | 'Semua';
}

export interface QuickAssetPreset {
  id: string;
  category: AssetCategory;
  subCategory: string;
  defaultName: string;
  defaultBrandModel: string;
  defaultLocationOrPlate: string;
  badgeLabel: string;
  description: string;
  scheduleTemplateIds: string[];
}

export interface CompleteMaintenanceInput {
  scheduleId: string;
  completedDate: string;
  costIdr: number;
  completedBy: string; // userId
  vendorName?: string;
  notes?: string;
  receiptUrl?: string;
  updatedOdometerKm?: number;
}
