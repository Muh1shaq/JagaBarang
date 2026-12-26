import {
  Asset,
  Household,
  MaintenanceLog,
  MaintenanceSchedule,
  UserAccount,
} from '@/types';
import { DataRepository, LocalStore, StoredUser } from '@/lib/repository/types';
import { createDemoStore } from '@/data/seed';
import { getTodayIso } from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';
import {
  createInviteExpiryIso,
  generateId,
  generateInviteCode,
  isInviteExpired,
  MAX_HOUSEHOLD_MEMBERS,
  simpleHash,
} from '@/lib/ids';
import {
  completeMaintenanceSchema,
  householdNameSchema,
  inviteCodeSchema,
  memberAddSchema,
  newAssetSchema,
  newScheduleSchema,
  partialAssetSchema,
  partialScheduleSchema,
  signInInputSchema,
  signUpInputSchema,
  validateOrThrow,
} from '@/lib/security/validation';
import { checkRateLimit, RateLimitAction } from '@/lib/security/rateLimit';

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
    // Migrasi mulus kode undangan lama (<16 karakter) & masa berlaku 48 jam
    let migrated = false;
    for (const h of parsed.households) {
      if (h.inviteCode && h.inviteCode.length < 16) {
        h.inviteCode = generateInviteCode();
        migrated = true;
      }
      if (h.inviteCode && !h.inviteExpiresAt) {
        h.inviteExpiresAt = createInviteExpiryIso(48);
        migrated = true;
      }
    }
    if (migrated) {
      write(parsed);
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
    throw new Error(
      'Penyimpanan lokal browser penuh. Coba gunakan ukuran dokumen yang lebih kecil.'
    );
  }
}

async function syncServerSessionCookie(
  userId: string | null,
  action: 'login' | 'signup' | 'sync' = 'sync'
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (!userId) {
      await fetch('/api/auth/session', { method: 'DELETE' });
      return;
    }
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action }),
    });
    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        data.error || 'Terlalu banyak percobaan. Silakan tunggu sebentar.'
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Terlalu banyak')) {
      throw err;
    }
  }
}

async function enforceRateLimit(action: RateLimitAction): Promise<void> {
  const localCheck = checkRateLimit(action, 'browser-client');
  if (!localCheck.allowed) {
    throw new Error(localCheck.message || 'Terlalu banyak permintaan.');
  }
  if (typeof window === 'undefined') return;
  try {
    const res = await fetch('/api/security/rate-limit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.status === 429) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(
        payload.error || 'Terlalu banyak permintaan. Silakan tunggu sebentar.'
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Terlalu banyak')) {
      throw err;
    }
  }
}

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
  return store.households.find((h) =>
    h.members.some((m) => m.userId === userId)
  );
}

/** Anti-IDOR: wajib memiliki sesi aktif */
function requireSessionUserId(store: LocalStore): string {
  if (!store.sessionUserId) {
    throw new Error('Akses ditolak: silakan masuk terlebih dahulu.');
  }
  return store.sessionUserId;
}

/** Anti-IDOR: verifikasi pengguna adalah anggota sah dari householdId */
function assertHouseholdMember(store: LocalStore, householdId: string): Household {
  const uid = requireSessionUserId(store);
  const h = store.households.find((x) => x.id === householdId);
  if (!h || !h.members.some((m) => m.userId === uid)) {
    throw new Error('Akses ditolak: Anda bukan anggota ruang rumah tangga ini.');
  }
  return h;
}

/** Anti-IDOR: verifikasi pengguna adalah pemilik sah (owner) dari householdId */
function assertHouseholdOwner(store: LocalStore, householdId: string): Household {
  const uid = requireSessionUserId(store);
  const h = assertHouseholdMember(store, householdId);
  if (h.ownerId !== uid) {
    throw new Error(
      'Akses ditolak: hanya pemilik ruang rumah tangga yang dapat melakukan tindakan ini.'
    );
  }
  return h;
}

/** Anti-IDOR: verifikasi pengguna adalah anggota rumah tangga pemilik aset terkait */
function assertAssetAccess(store: LocalStore, assetId: string): Asset {
  const asset = store.assets.find((a) => a.id === assetId);
  if (!asset) throw new Error('Aset tidak ditemukan.');
  assertHouseholdMember(store, asset.householdId);
  return asset;
}

/** Anti-IDOR: verifikasi pengguna berhak mengakses jadwal melalui kepemilikan rumah tangga asetnya */
function assertScheduleAccess(
  store: LocalStore,
  scheduleId: string
): MaintenanceSchedule {
  const sch = store.schedules.find((x) => x.id === scheduleId);
  if (!sch) throw new Error('Jadwal perawatan tidak ditemukan.');
  assertAssetAccess(store, sch.assetId);
  return sch;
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
    if (user) {
      await syncServerSessionCookie(user.id, 'sync');
      return toPublicUser(user);
    }
    await syncServerSessionCookie(null);
    return null;
  },

  async signUp(name, email, password) {
    await enforceRateLimit('signup');
    const clean = validateOrThrow(signUpInputSchema, { name, email, password });
    const s = read();

    const existing = s.users.find((u) => u.email === clean.email);
    let user: StoredUser;
    if (existing) {
      if (existing.passwordHash) {
        throw new Error('Email sudah terdaftar. Silakan masuk.');
      }
      existing.passwordHash = simpleHash(clean.password);
      existing.name = clean.name;
      s.households.forEach((h) =>
        h.members.forEach((m) => {
          if (m.userId === existing.id) m.name = existing.name;
        })
      );
      user = existing;
    } else {
      user = {
        id: generateId('usr'),
        name: clean.name,
        email: clean.email,
        createdAt: getTodayIso(),
        passwordHash: simpleHash(clean.password),
      };
      s.users.push(user);
    }

    await syncServerSessionCookie(user.id, 'signup');
    s.sessionUserId = user.id;
    write(s);
    return toPublicUser(user);
  },

  async signIn(email, password) {
    await enforceRateLimit('login');
    const clean = validateOrThrow(signInInputSchema, { email, password });
    const s = read();
    const user = s.users.find((u) => u.email === clean.email);
    if (
      !user ||
      !user.passwordHash ||
      user.passwordHash !== simpleHash(clean.password)
    ) {
      throw new Error('Email atau kata sandi salah.');
    }
    await syncServerSessionCookie(user.id, 'login');
    s.sessionUserId = user.id;
    write(s);
    return toPublicUser(user);
  },

  async signOut() {
    const s = read();
    s.sessionUserId = null;
    write(s);
    await syncServerSessionCookie(null);
  },

  async deleteAccountAndAllData() {
    await enforceRateLimit('delete_account');
    const s = read();
    const uid = requireSessionUserId(s);

    // Hapus seluruh ruang rumah tangga yang dimiliki pengguna beserta aset, jadwal, dan log-nya
    const ownedHouseholdIds = new Set(
      s.households.filter((h) => h.ownerId === uid).map((h) => h.id)
    );
    const removedAssetIds = new Set(
      s.assets
        .filter((a) => ownedHouseholdIds.has(a.householdId))
        .map((a) => a.id)
    );

    s.households = s.households
      .filter((h) => !ownedHouseholdIds.has(h.id))
      .map((h) => ({
        ...h,
        members: h.members.filter((m) => m.userId !== uid),
      }));
    s.assets = s.assets.filter((a) => !ownedHouseholdIds.has(a.householdId));
    s.schedules = s.schedules.filter((sch) => !removedAssetIds.has(sch.assetId));
    s.logs = s.logs
      .filter((l) => !removedAssetIds.has(l.assetId))
      .map((l) => (l.completedBy === uid ? { ...l, completedBy: '' } : l));
    s.users = s.users.filter((u) => u.id !== uid);
    s.sessionUserId = null;

    write(s);
    await syncServerSessionCookie(null);
  },

  async startDemo() {
    const s = createDemoStore();
    const user = s.users.find((u) => u.id === s.sessionUserId)!;
    await syncServerSessionCookie(user.id, 'sync');
    write(s);
    return toPublicUser(user);
  },

  async resetDemo() {
    const s = createDemoStore();
    const user = s.users.find((u) => u.id === s.sessionUserId)!;
    await syncServerSessionCookie(user.id, 'sync');
    write(s);
    return toPublicUser(user);
  },

  async loadHouseholdData(userId) {
    const s = read();
    if (s.sessionUserId !== userId) {
      return null;
    }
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
    const cleanName = validateOrThrow(householdNameSchema, name);
    const s = read();
    const uid = requireSessionUserId(s);
    if (uid !== userId) throw new Error('Akses tidak sah.');
    if (householdOf(s, uid)) {
      throw new Error('Anda sudah tergabung di ruang rumah tangga.');
    }
    const user = s.users.find((u) => u.id === uid);
    if (!user) throw new Error('Akun tidak ditemukan.');
    const householdId = generateId('hh');
    const today = getTodayIso();
    s.households.push({
      id: householdId,
      name: cleanName,
      inviteCode: uniqueInviteCode(s),
      inviteExpiresAt: createInviteExpiryIso(48),
      ownerId: uid,
      createdAt: today,
      members: [
        {
          id: generateId('mem'),
          householdId,
          userId: uid,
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
    await enforceRateLimit('join_invite');
    const cleanCode = validateOrThrow(inviteCodeSchema, inviteCode);
    const s = read();
    const uid = requireSessionUserId(s);
    if (uid !== userId) throw new Error('Akses tidak sah.');

    const household = s.households.find(
      (h) => Boolean(h.inviteCode) && h.inviteCode.toUpperCase() === cleanCode
    );
    if (!household) {
      throw new Error('Kode undangan tidak ditemukan atau sudah dicabut.');
    }
    if (isInviteExpired(household.inviteExpiresAt)) {
      throw new Error(
        'Kode undangan sudah kedaluwarsa (melewati batas 48 jam). Minta pemilik ruang membuat kode baru.'
      );
    }
    if (householdOf(s, uid)) {
      throw new Error('Anda sudah tergabung di ruang rumah tangga.');
    }
    if (household.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      throw new Error(
        `Ruang ini sudah penuh (maksimal ${MAX_HOUSEHOLD_MEMBERS} anggota).`
      );
    }
    const user = s.users.find((u) => u.id === uid);
    if (!user) throw new Error('Akun tidak ditemukan.');
    household.members.push({
      id: generateId('mem'),
      householdId: household.id,
      userId: uid,
      name: user.name,
      email: user.email,
      role: 'member',
      joinedAt: getTodayIso(),
    });
    write(s);
  },

  async updateHouseholdName(householdId, name) {
    const cleanName = validateOrThrow(householdNameSchema, name);
    const s = read();
    const h = assertHouseholdOwner(s, householdId);
    h.name = cleanName;
    write(s);
  },

  async regenerateInviteCode(householdId) {
    const s = read();
    const h = assertHouseholdOwner(s, householdId);
    h.inviteCode = uniqueInviteCode(s);
    h.inviteExpiresAt = createInviteExpiryIso(48);
    write(s);
  },

  async revokeInviteCode(householdId) {
    const s = read();
    const h = assertHouseholdOwner(s, householdId);
    h.inviteCode = '';
    h.inviteExpiresAt = undefined;
    write(s);
  },

  async addHouseholdMember(householdId, name, email) {
    const clean = validateOrThrow(memberAddSchema, { name, email });
    const s = read();
    const h = assertHouseholdOwner(s, householdId);
    if (h.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      throw new Error(
        `Maksimal ${MAX_HOUSEHOLD_MEMBERS} anggota per rumah tangga telah tercapai.`
      );
    }

    let user = s.users.find((u) => u.email === clean.email);
    if (user) {
      if (householdOf(s, user.id)) {
        throw new Error(
          'Pengguna dengan email ini sudah tergabung di ruang rumah tangga.'
        );
      }
    } else {
      user = {
        id: generateId('usr'),
        name: clean.name,
        email: clean.email,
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
    const h = assertHouseholdOwner(s, householdId);
    const target = h.members.find((m) => m.id === memberId);
    if (!target) throw new Error('Anggota tidak ditemukan.');
    if (target.role === 'owner') {
      throw new Error('Pemilik ruang rumah tangga tidak dapat dikeluarkan.');
    }
    h.members = h.members.filter((m) => m.id !== memberId);
    write(s);
  },

  async createAssetWithSchedules(householdId, input, schedules) {
    const cleanAsset = validateOrThrow(newAssetSchema, input);
    const cleanSchedules = schedules.map((sch) =>
      validateOrThrow(newScheduleSchema, sch)
    );
    const s = read();
    assertHouseholdMember(s, householdId);

    const asset: Asset = {
      ...cleanAsset,
      id: generateId('ast'),
      householdId,
      isArchived: false,
    };
    const newSchedules: MaintenanceSchedule[] = cleanSchedules.map((sch) => ({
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
    const cleanUpdates = validateOrThrow(partialAssetSchema, updates);
    const s = read();
    assertAssetAccess(s, assetId);
    s.assets = s.assets.map((a) =>
      a.id === assetId ? { ...a, ...cleanUpdates } : a
    );
    write(s);
  },

  async setAssetArchived(assetId, archived) {
    const s = read();
    assertAssetAccess(s, assetId);
    s.assets = s.assets.map((a) =>
      a.id === assetId ? { ...a, isArchived: Boolean(archived) } : a
    );
    write(s);
  },

  async deleteAsset(assetId) {
    const s = read();
    assertAssetAccess(s, assetId);
    s.assets = s.assets.filter((a) => a.id !== assetId);
    s.schedules = s.schedules.filter((x) => x.assetId !== assetId);
    s.logs = s.logs.filter((l) => l.assetId !== assetId);
    write(s);
  },

  async addSchedule(assetId, input) {
    const cleanSchedule = validateOrThrow(newScheduleSchema, input);
    const s = read();
    assertAssetAccess(s, assetId);
    s.schedules.push({ ...cleanSchedule, id: generateId('sch'), assetId });
    write(s);
  },

  async updateSchedule(scheduleId, updates) {
    const cleanUpdates = validateOrThrow(partialScheduleSchema, updates);
    const s = read();
    assertScheduleAccess(s, scheduleId);
    s.schedules = s.schedules.map((x) =>
      x.id === scheduleId ? { ...x, ...cleanUpdates } : x
    );
    write(s);
  },

  async deleteSchedule(scheduleId) {
    const s = read();
    assertScheduleAccess(s, scheduleId);
    s.schedules = s.schedules.filter((x) => x.id !== scheduleId);
    write(s);
  },

  async completeMaintenance(input) {
    const cleanInput = validateOrThrow(completeMaintenanceSchema, input);
    const s = read();
    const uid = requireSessionUserId(s);
    const schedule = assertScheduleAccess(s, cleanInput.scheduleId);

    const nextDueDate = calculateNextDueDate(
      cleanInput.completedDate,
      schedule.intervalValue,
      schedule.intervalUnit
    );

    const log: MaintenanceLog = {
      id: generateId('log'),
      scheduleId: schedule.id,
      assetId: schedule.assetId,
      completedBy: cleanInput.completedBy || uid,
      completedDate: cleanInput.completedDate,
      costIdr: cleanInput.costIdr,
      vendorName: cleanInput.vendorName,
      notes: cleanInput.notes,
      receiptUrl: cleanInput.receiptUrl,
    };

    schedule.lastDoneDate = cleanInput.completedDate;
    schedule.nextDueDate = nextDueDate;

    if (
      typeof cleanInput.updatedOdometerKm === 'number' &&
      cleanInput.updatedOdometerKm > 0
    ) {
      const odo = Math.round(cleanInput.updatedOdometerKm);
      s.assets = s.assets.map((a) =>
        a.id === schedule.assetId ? { ...a, odometerKm: odo } : a
      );
    }

    s.logs.unshift(log);
    write(s);
    return nextDueDate;
  },
};
