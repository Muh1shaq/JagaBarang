import {
  Asset,
  CompleteMaintenanceInput,
  Household,
  JagaBarangDatabase,
  MaintenanceLog,
  MaintenanceSchedule,
  NewAssetInput,
  NewScheduleInput,
  UserAccount,
} from '@/types';

export interface StoredUser extends UserAccount {
  passwordHash: string;
}

export interface LocalStore {
  version: 2;
  users: StoredUser[];
  sessionUserId: string | null;
  households: Household[];
  assets: Asset[];
  schedules: MaintenanceSchedule[];
  logs: MaintenanceLog[];
}

/**
 * Kontrak repository dengan isolasi rumah tangga (Anti-IDOR),
 * manajemen kode undangan berbatas waktu, dan penghapusan akun penuh (UU PDP).
 */
export interface DataRepository {
  mode: 'local' | 'supabase';

  // Akun (tabel users)
  getSession(): Promise<UserAccount | null>;
  signUp(name: string, email: string, password: string): Promise<UserAccount>;
  signIn(email: string, password: string): Promise<UserAccount>;
  signOut(): Promise<void>;
  deleteAccountAndAllData(): Promise<void>;
  startDemo?: () => Promise<UserAccount>;
  resetDemo?: () => Promise<UserAccount>;

  // Ruang rumah tangga
  loadHouseholdData(userId: string): Promise<JagaBarangDatabase | null>;
  createHousehold(userId: string, name: string): Promise<void>;
  joinHousehold(userId: string, inviteCode: string): Promise<void>;
  updateHouseholdName(householdId: string, name: string): Promise<void>;
  regenerateInviteCode(householdId: string): Promise<void>;
  revokeInviteCode(householdId: string): Promise<void>;
  addHouseholdMember(householdId: string, name: string, email: string): Promise<void>;
  removeHouseholdMember(householdId: string, memberId: string): Promise<void>;

  // Aset
  createAssetWithSchedules(
    householdId: string,
    asset: NewAssetInput,
    schedules: NewScheduleInput[]
  ): Promise<Asset>;
  updateAsset(assetId: string, updates: Partial<NewAssetInput>): Promise<void>;
  setAssetArchived(assetId: string, archived: boolean): Promise<void>;
  deleteAsset(assetId: string): Promise<void>;

  // Jadwal & riwayat
  addSchedule(assetId: string, input: NewScheduleInput): Promise<void>;
  updateSchedule(scheduleId: string, updates: Partial<NewScheduleInput>): Promise<void>;
  deleteSchedule(scheduleId: string): Promise<void>;
  completeMaintenance(input: CompleteMaintenanceInput): Promise<string>;
}
