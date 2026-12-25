import { Asset, Household, MaintenanceLog, MaintenanceSchedule, UserAccount } from '@/types';
import { DataRepository, LocalStore, StoredUser } from '@/lib/repository/types';
import { createDemoStore } from '@/data/seed';
import { getTodayIso } from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';
import {
  generateId,
  generateInviteCode,
  MAX_HOUSEHOLD_MEMBERS,
  simpleHash,
} from '@/lib/ids';

const STORAGE_KEY = 'jaga_barang_mvp_db_v2';

function emptyStore(): LocalStore {
  return {
    version: 2,
    users: [],
    sessionUserId: null,
    households: [],
    assets: [],
    schedules: [],
    logs: [],
  };
}

function read(): LocalStore {
  if (typeof window === 'undefined') return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as LocalStore;
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.users)) {
      return emptyStore();
    }
    return parsed;
  } catch {
    return emptyStore();
  }
}

function write(store: LocalStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    throw new Error('Penyimpanan lokal browser penuh. Coba gunakan foto yang lebih kecil.');
  }
}

const normEmail = (email: string) => email.trim().toLowerCase();

function toPublicUser(user: StoredUser): UserAccount {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

function householdOf(store: LocalStore, userId: string): Household | undefined {
  return store.households.find((h) => h.members.some((m) => m.userId === userId));
}

function requireHousehold(store: LocalStore, householdId: string): Household {
  const h = store.households.find((x) => x.id === householdId);
  if (!h) throw new Error('Ruang rumah tangga tidak ditemukan.');
  return h;
}

function uniqueInviteCode(store: LocalStore): string {
  let code = generateInviteCode();
  while (store.households.some((h) => h.inviteCode === code)) {
    code = generateInviteCode();
  }
  return code;
}

export const localRepository: DataRepository = {
  mode: 'local',

  async getSession() {
    const s = read();
    const user = s.users.find((u) => u.id === s.sessionUserId);
    return user ? toPublicUser(user) : null;
  },

  async signUp(name, email, password) {
    const s = read();
    const e = normEmail(email);
    if (!name.trim()) throw new Error('Nama wajib diisi.');
    if (!e.includes('@')) throw new Error('Format email tidak valid.');
    if (password.length < 6) throw new Error('Kata sandi minimal 6 karakter.');

    const existing = s.users.find((u) => u.email === e);
    let user: StoredUser;
    if (existing) {
      if (existing.passwordHash) {
        throw new Error('Email sudah terdaftar. Silakan masuk.');
      }
      // Akun undangan: lengkapi pendaftaran
      existing.passwordHash = simpleHash(password);
      existing.name = name.trim();
      s.households.forEach((h) =>
        h.members.forEach((m) => {
          if (m.userId === existing.id) m.name = existing.name;
        })
      );
      user = existing;
    } else {
      user = {
        id: generateId('usr'),
        name: name.trim(),
        email: e,
        createdAt: getTodayIso(),
        passwordHash: simpleHash(password),
      };
      s.users.push(user);
    }
    s.sessionUserId = user.id;
    write(s);
    return toPublicUser(user);
  },

  async signIn(email, password) {
    const s = read();
    const user = s.users.find((u) => u.email === normEmail(email));
    if (!user || !user.passwordHash || user.passwordHash !== simpleHash(password)) {
      throw new Error('Email atau kata sandi salah.');
    }
    s.sessionUserId = user.id;
    write(s);
    return toPublicUser(user);
  },

  async signOut() {
    const s = read();
    s.sessionUserId = null;
    write(s);
  },

  async startDemo() {
    const s = createDemoStore();
    write(s);
    const user = s.users.find((u) => u.id === s.sessionUserId)!;
    return toPublicUser(user);
  },

  async resetDemo() {
    const s = createDemoStore();
    write(s);
    const user = s.users.find((u) => u.id === s.sessionUserId)!;
    return toPublicUser(user);
  },

  async loadHouseholdData(userId) {
    const s = read();
    const household = householdOf(s, userId);
    if (!household) return null;
    const assets = s.assets.filter((a) => a.householdId === household.id);
    const ids = new Set(assets.map((a) => a.id));
    return {
      household,
      assets,
      schedules: s.schedules.filter((x) => ids.has(x.assetId)),
      logs: s.logs.filter((l) => ids.has(l.assetId)),
    };
  },

  async createHousehold(userId, name) {
    const s = read();
    if (householdOf(s, userId)) {
      throw new Error('Anda sudah tergabung di ruang rumah tangga.');
    }
    const user = s.users.find((u) => u.id === userId);
    if (!user) throw new Error('Akun tidak ditemukan.');
    const householdId = generateId('hh');
    const today = getTodayIso();
    s.households.push({
      id: householdId,
      name: name.trim() || `Rumah ${user.name}`,
      inviteCode: uniqueInviteCode(s),
      ownerId: userId,
      createdAt: today,
      members: [
        {
          id: generateId('mem'),
          householdId,
          userId,
          name: user.name,
          email: user.email,
          role: 'owner',
          joinedAt: today,
        },
      ],
    });
    write(s);
  },

  async joinHousehold(userId, inviteCode) {
    const s = read();
    const code = inviteCode.trim().toUpperCase();
    const household = s.households.find((h) => h.inviteCode.toUpperCase() === code);
    if (!household) throw new Error('Kode undangan tidak ditemukan.');
    if (householdOf(s, userId)) {
      throw new Error('Anda sudah tergabung di ruang rumah tangga.');
    }
    if (household.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      throw new Error(`Ruang ini sudah penuh (maksimal ${MAX_HOUSEHOLD_MEMBERS} anggota).`);
    }
    const user = s.users.find((u) => u.id === userId);
    if (!user) throw new Error('Akun tidak ditemukan.');
    household.members.push({
      id: generateId('mem'),
      householdId: household.id,
      userId,
      name: user.name,
      email: user.email,
      role: 'member',
      joinedAt: getTodayIso(),
    });
    write(s);
  },

  async updateHouseholdName(householdId, name) {
    const s = read();
    const h = requireHousehold(s, householdId);
    h.name = name.trim() || h.name;
    write(s);
  },

  async regenerateInviteCode(householdId) {
    const s = read();
    const h = requireHousehold(s, householdId);
    h.inviteCode = uniqueInviteCode(s);
    write(s);
  },

  async addHouseholdMember(householdId, name, email) {
    const s = read();
    const h = requireHousehold(s, householdId);
    if (h.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      throw new Error(`Maksimal ${MAX_HOUSEHOLD_MEMBERS} anggota per rumah tangga telah tercapai.`);
    }
    const e = normEmail(email);
    if (!name.trim()) throw new Error('Nama anggota wajib diisi.');
    if (!e.includes('@')) throw new Error('Email anggota wajib diisi dengan benar.');

    let user = s.users.find((u) => u.email === e);
    if (user) {
      if (householdOf(s, user.id)) {
        throw new Error('Pengguna dengan email ini sudah tergabung di ruang rumah tangga.');
      }
    } else {
      user = {
        id: generateId('usr'),
        name: name.trim(),
        email: e,
        createdAt: getTodayIso(),
        passwordHash: '',
      };
      s.users.push(user);
    }
    h.members.push({
      id: generateId('mem'),
      householdId: h.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: 'member',
      joinedAt: getTodayIso(),
    });
    write(s);
  },

  async removeHouseholdMember(householdId, memberId) {
    const s = read();
    const h = requireHousehold(s, householdId);
    const target = h.members.find((m) => m.id === memberId);
    if (target?.role === 'owner') {
      throw new Error('Pemilik ruang rumah tangga tidak dapat dihapus.');
    }
    h.members = h.members.filter((m) => m.id !== memberId);
    write(s);
  },

  async createAssetWithSchedules(householdId, input, schedules) {
    const s = read();
    const asset: Asset = { ...input, id: generateId('ast'), householdId, isArchived: false };
    const newSchedules: MaintenanceSchedule[] = schedules.map((sch) => ({
      ...sch,
      id: generateId('sch'),
      assetId: asset.id,
    }));
    s.assets.unshift(asset);
    s.schedules.push(...newSchedules);
    write(s);
    return asset;
  },

  async updateAsset(assetId, updates) {
    const s = read();
    s.assets = s.assets.map((a) => (a.id === assetId ? { ...a, ...updates } : a));
    write(s);
  },

  async setAssetArchived(assetId, archived) {
    const s = read();
    s.assets = s.assets.map((a) => (a.id === assetId ? { ...a, isArchived: archived } : a));
    write(s);
  },

  async deleteAsset(assetId) {
    const s = read();
    s.assets = s.assets.filter((a) => a.id !== assetId);
    s.schedules = s.schedules.filter((x) => x.assetId !== assetId);
    s.logs = s.logs.filter((l) => l.assetId !== assetId);
    write(s);
  },

  async addSchedule(assetId, input) {
    const s = read();
    s.schedules.push({ ...input, id: generateId('sch'), assetId });
    write(s);
  },

  async updateSchedule(scheduleId, updates) {
    const s = read();
    s.schedules = s.schedules.map((x) => (x.id === scheduleId ? { ...x, ...updates } : x));
    write(s);
  },

  async deleteSchedule(scheduleId) {
    const s = read();
    s.schedules = s.schedules.filter((x) => x.id !== scheduleId);
    write(s);
  },

  async completeMaintenance(input) {
    const s = read();
    const schedule = s.schedules.find((x) => x.id === input.scheduleId);
    if (!schedule) throw new Error('Jadwal perawatan tidak ditemukan.');

    const nextDueDate = calculateNextDueDate(
      input.completedDate,
      schedule.intervalValue,
      schedule.intervalUnit
    );

    const log: MaintenanceLog = {
      id: generateId('log'),
      scheduleId: schedule.id,
      assetId: schedule.assetId,
      completedBy: input.completedBy,
      completedDate: input.completedDate,
      costIdr: Math.max(0, Math.round(Number(input.costIdr) || 0)),
      vendorName: input.vendorName?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      receiptUrl: input.receiptUrl || undefined,
    };

    schedule.lastDoneDate = input.completedDate;
    schedule.nextDueDate = nextDueDate;

    if (typeof input.updatedOdometerKm === 'number' && input.updatedOdometerKm > 0) {
      const odo = Math.round(input.updatedOdometerKm);
      s.assets = s.assets.map((a) =>
        a.id === schedule.assetId ? { ...a, odometerKm: odo } : a
      );
    }

    s.logs.unshift(log);
    write(s);
    return nextDueDate;
  },
};
