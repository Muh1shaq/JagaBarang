export type AssetCategory = 'home' | 'vehicle';

export type IntervalUnit = 'days' | 'weeks' | 'months' | 'years';

export type ScheduleUrgency = 'overdue' | 'due_soon' | 'safe';

export type MemberRole = 'owner' | 'member';

export interface HouseholdMember {
  id: string;
  name: string;
  role: MemberRole;
  contact?: string;
  joinedAt: string; // YYYY-MM-DD
}

export interface Household {
  id: string;
  name: string;
  inviteCode: string;
  members: HouseholdMember[]; // Maksimal 10 anggota
}

export interface Asset {
  id: string;
  householdId: string;
  category: AssetCategory;
  subCategory: string; // Mis. 'Elektronik', 'Instalasi Air', 'Instalasi Listrik', 'Bangunan' atau 'Motor', 'Mobil'
  name: string;
  brandModel: string;
  locationOrPlate: string; // Lokasi ruangan (Rumah) atau Nomor Polisi (Kendaraan)
  purchaseDate: string; // YYYY-MM-DD atau ''
  warrantyExpiry: string; // YYYY-MM-DD atau ''
  odometerKm?: number;
  imageUrl?: string;
  notes?: string;
}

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

export interface MaintenanceLog {
  id: string;
  scheduleId: string;
  assetId: string;
  completedBy: string;
  completedDate: string; // YYYY-MM-DD
  costIdr: number;
  vendorName?: string;
  notes?: string;
  receiptUrl?: string;
}

export interface JagaBarangDatabase {
  household: Household;
  assets: Asset[];
  schedules: MaintenanceSchedule[];
  logs: MaintenanceLog[];
}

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
  completedBy: string;
  vendorName?: string;
  notes?: string;
  receiptUrl?: string;
  updatedOdometerKm?: number;
}
