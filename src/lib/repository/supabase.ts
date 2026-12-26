import {
  Asset,
  HouseholdMember,
  MaintenanceLog,
  MaintenanceSchedule,
  NewAssetInput,
  NewScheduleInput,
  UserAccount,
} from '@/types';
import { DataRepository } from '@/lib/repository/types';
import { getSupabaseClient } from '@/lib/supabase';
import { calculateNextDueDate } from '@/lib/maintenance';
import { generateId, generateInviteCode } from '@/lib/ids';
import {
  completeMaintenanceSchema,
  householdNameSchema,
  inviteCodeSchema,
  newAssetSchema,
  newScheduleSchema,
  partialAssetSchema,
  partialScheduleSchema,
  signInInputSchema,
  signUpInputSchema,
  validateOrThrow,
} from '@/lib/security/validation';
import { RateLimitAction } from '@/lib/security/rateLimit';

const BUCKET = 'jaga-barang';
const SIGNED_URL_EXPIRES_SECONDS = 30 * 60; // 30 menit (rentang aman 15-60 menit)
const STORAGE_PREFIX = 'sb://';

// Peta memori sementara signedUrl -> sb://path agar edit aset tidak menimpa referensi path
const signedToRawPathMap = new Map<string, string>();

function client() {
  const c = getSupabaseClient();
  if (!c) throw new Error('Supabase belum dikonfigurasi.');
  return c;
}

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

async function syncServerCookie(
  userId: string | null,
  action: 'login' | 'signup' | 'sync' = 'sync'
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!userId) {
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => undefined);
    return;
  }
  await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, action }),
  }).catch(() => undefined);
}

async function enforceServerRateLimit(action: RateLimitAction): Promise<void> {
  if (typeof window === 'undefined') return;
  const res = await fetch('/api/security/rate-limit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  if (res.status === 429) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      data.error || 'Terlalu banyak permintaan. Silakan tunggu sebentar.'
    );
  }
}

function extFromMime(mime: string): string {
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Mengunggah dokumen ke Private Bucket Supabase Storage di bawah folder household_id,
 * lalu menyimpan referensi internal `sb://<household_id>/...` (BUKAN URL publik permanen).
 */
async function uploadToPrivateBucket(
  value: string | undefined,
  householdId: string,
  subFolder: string
): Promise<string | undefined> {
  if (!value) return undefined;
  if (signedToRawPathMap.has(value)) {
    return signedToRawPathMap.get(value);
  }
  if (value.startsWith(STORAGE_PREFIX)) {
    return value;
  }
  if (!value.startsWith('data:')) {
    return value;
  }

  const blob = await (await fetch(value)).blob();
  const ext = extFromMime(blob.type);
  const objectPath = `${householdId}/${subFolder}/${generateId('doc')}.${ext}`;
  const { error } = await client()
    .storage.from(BUCKET)
    .upload(objectPath, blob, {
      contentType: blob.type || 'image/jpeg',
      upsert: false,
    });
  check(error);
  return `${STORAGE_PREFIX}${objectPath}`;
}

/**
 * Mengubah daftar referensi `sb://...` menjadi Signed URL berdurasi singkat (30 menit).
 */
async function resolveSignedUrls(
  rawUrls: Array<string | undefined>
): Promise<Map<string, string>> {
  const paths = Array.from(
    new Set(
      rawUrls
        .filter((u): u is string => Boolean(u && u.startsWith(STORAGE_PREFIX)))
        .map((u) => u.slice(STORAGE_PREFIX.length))
    )
  );
  const resolved = new Map<string, string>();
  if (paths.length === 0) return resolved;

  const { data, error } = await client()
    .storage.from(BUCKET)
    .createSignedUrls(paths, SIGNED_URL_EXPIRES_SECONDS);

  if (error || !data) return resolved;

  for (const item of data) {
    if (item.path && item.signedUrl) {
      const rawRef = `${STORAGE_PREFIX}${item.path}`;
      resolved.set(rawRef, item.signedUrl);
      signedToRawPathMap.set(item.signedUrl, rawRef);
    }
  }
  return resolved;
}

const ASSET_COLUMNS: Record<keyof NewAssetInput, string> = {
  category: 'category',
  subCategory: 'sub_category',
  name: 'name',
  brandModel: 'brand_model',
  locationOrPlate: 'location_or_plate',
  purchaseDate: 'purchase_date',
  warrantyExpiry: 'warranty_expiry',
  productionYear: 'production_year',
  odometerKm: 'odometer_km',
  imageUrl: 'image_url',
  notes: 'notes',
};

const SCHEDULE_COLUMNS: Record<keyof NewScheduleInput, string> = {
  title: 'title',
  intervalValue: 'interval_value',
  intervalUnit: 'interval_unit',
  lastDoneDate: 'last_done_date',
  nextDueDate: 'next_due_date',
  reminderDaysBefore: 'reminder_days_before',
  isActive: 'is_active',
};

function toRow<T extends object>(
  patch: Partial<T>,
  columns: Record<keyof T, string>
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  (Object.keys(patch) as (keyof T)[]).forEach((key) => {
    row[columns[key]] = patch[key] ?? null;
  });
  return row;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapAsset(a: any, signedMap: Map<string, string>): Asset {
  const rawImg: string | undefined = a.image_url ?? undefined;
  return {
    id: a.id,
    householdId: a.household_id,
    category: a.category,
    subCategory: a.sub_category,
    name: a.name,
    brandModel: a.brand_model ?? '',
    locationOrPlate: a.location_or_plate ?? '',
    purchaseDate: a.purchase_date ?? '',
    warrantyExpiry: a.warranty_expiry ?? '',
    productionYear: a.production_year ?? undefined,
    odometerKm: a.odometer_km ?? undefined,
    imageUrl: rawImg ? signedMap.get(rawImg) ?? rawImg : undefined,
    notes: a.notes ?? undefined,
    isArchived: Boolean(a.is_archived),
  };
}

function mapSchedule(s: any): MaintenanceSchedule {
  return {
    id: s.id,
    assetId: s.asset_id,
    title: s.title,
    intervalValue: s.interval_value,
    intervalUnit: s.interval_unit,
    lastDoneDate: s.last_done_date ?? undefined,
    nextDueDate: s.next_due_date,
    reminderDaysBefore: s.reminder_days_before,
    isActive: s.is_active,
  };
}

function mapLog(l: any, signedMap: Map<string, string>): MaintenanceLog {
  const rawReceipt: string | undefined = l.receipt_url ?? undefined;
  return {
    id: l.id,
    scheduleId: l.schedule_id,
    assetId: l.asset_id,
    completedBy: l.completed_by ?? '',
    completedDate: l.completed_date,
    costIdr: l.cost_idr,
    vendorName: l.vendor_name ?? undefined,
    notes: l.notes ?? undefined,
    receiptUrl: rawReceipt ? signedMap.get(rawReceipt) ?? rawReceipt : undefined,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const supabaseRepository: DataRepository = {
  mode: 'supabase',

  async getSession(): Promise<UserAccount | null> {
    const c = client();
    const { data } = await c.auth.getUser();
    const u = data.user;
    if (!u) {
      await syncServerCookie(null);
      return null;
    }
    await syncServerCookie(u.id, 'sync');
    const { data: row } = await c
      .from('users')
      .select('*')
      .eq('id', u.id)
      .maybeSingle();
    return {
      id: u.id,
      name:
        row?.name ??
        (u.user_metadata?.name as string | undefined) ??
        u.email ??
        'Pengguna',
      email: u.email ?? '',
      avatarUrl: row?.avatar_url ?? undefined,
      createdAt: (row?.created_at ?? u.created_at ?? '').slice(0, 10),
    };
  },

  async signUp(name, email, password) {
    await enforceServerRateLimit('signup');
    const clean = validateOrThrow(signUpInputSchema, { name, email, password });
    const { data, error } = await client().auth.signUp({
      email: clean.email,
      password: clean.password,
      options: { data: { name: clean.name } },
    });
    check(error);
    if (!data.session) {
      throw new Error(
        'Pendaftaran berhasil! Cek email Anda untuk konfirmasi, lalu masuk.'
      );
    }
    const user = await this.getSession();
    if (!user) throw new Error('Gagal memuat akun.');
    return user;
  },

  async signIn(email, password) {
    await enforceServerRateLimit('login');
    const clean = validateOrThrow(signInInputSchema, { email, password });
    const { error } = await client().auth.signInWithPassword({
      email: clean.email,
      password: clean.password,
    });
    if (error) throw new Error('Email atau kata sandi salah.');
    const user = await this.getSession();
    if (!user) throw new Error('Gagal memuat akun.');
    return user;
  },

  async signOut() {
    await client().auth.signOut();
    await syncServerCookie(null);
  },

  async deleteAccountAndAllData() {
    await enforceServerRateLimit('delete_account');
    const { error } = await client().rpc('delete_my_account_and_data');
    check(error);
    await client().auth.signOut();
    await syncServerCookie(null);
  },

  async loadHouseholdData(userId) {
    const c = client();
    const { data: membership, error } = await c
      .from('household_members')
      .select('household_id')
      .eq('user_id', userId)
      .limit(1);
    check(error);
    if (!membership || membership.length === 0) return null;
    const householdId = membership[0].household_id as string;

    const [hhRes, membersRes, assetsRes] = await Promise.all([
      c.from('households').select('*').eq('id', householdId).single(),
      c
        .from('household_members')
        .select('*, users(name, email)')
        .eq('household_id', householdId),
      c
        .from('assets')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false }),
    ]);
    check(hhRes.error);
    check(membersRes.error);
    check(assetsRes.error);

    const rawAssets = assetsRes.data ?? [];
    const assetIds = rawAssets.map((a) => a.id as string);

    let schedules: MaintenanceSchedule[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let rawLogs: any[] = [];
    if (assetIds.length > 0) {
      const [schRes, logRes] = await Promise.all([
        c.from('maintenance_schedules').select('*').in('asset_id', assetIds),
        c.from('maintenance_logs').select('*').in('asset_id', assetIds),
      ]);
      check(schRes.error);
      check(logRes.error);
      schedules = (schRes.data ?? []).map(mapSchedule);
      rawLogs = logRes.data ?? [];
    }

    const signedMap = await resolveSignedUrls([
      ...rawAssets.map((a) => a.image_url as string | undefined),
      ...rawLogs.map((l) => l.receipt_url as string | undefined),
    ]);

    const assets = rawAssets.map((a) => mapAsset(a, signedMap));
    const logs = rawLogs.map((l) => mapLog(l, signedMap));

    const hh = hhRes.data;
    const members: HouseholdMember[] = (membersRes.data ?? []).map((m) => ({
      id: m.id,
      householdId: m.household_id,
      userId: m.user_id,
      name: m.users?.name ?? 'Anggota',
      email: m.users?.email ?? '',
      role: m.role,
      joinedAt: m.joined_at,
    }));

    return {
      household: {
        id: hh.id,
        name: hh.name,
        inviteCode: hh.invite_code ?? '',
        inviteExpiresAt: hh.invite_expires_at ?? undefined,
        ownerId: hh.owner_id,
        createdAt: String(hh.created_at).slice(0, 10),
        members,
      },
      assets,
      schedules,
      logs,
    };
  },

  async createHousehold(_userId, name) {
    const cleanName = validateOrThrow(householdNameSchema, name);
    const { error } = await client().rpc('create_household', {
      p_id: generateId('hh'),
      p_name: cleanName,
      p_invite_code: generateInviteCode(),
    });
    check(error);
  },

  async joinHousehold(_userId, inviteCode) {
    await enforceServerRateLimit('join_invite');
    const cleanCode = validateOrThrow(inviteCodeSchema, inviteCode);
    const { error } = await client().rpc('join_household', {
      p_code: cleanCode,
    });
    check(error);
  },

  async updateHouseholdName(householdId, name) {
    const cleanName = validateOrThrow(householdNameSchema, name);
    const { error } = await client()
      .from('households')
      .update({ name: cleanName })
      .eq('id', householdId);
    check(error);
  },

  async regenerateInviteCode(householdId) {
    const { error } = await client().rpc('regenerate_household_invite', {
      p_household_id: householdId,
      p_new_code: generateInviteCode(),
    });
    check(error);
  },

  async revokeInviteCode(householdId) {
    const { error } = await client().rpc('revoke_household_invite', {
      p_household_id: householdId,
    });
    check(error);
  },

  async addHouseholdMember() {
    throw new Error('Anggota baru bergabung melalui kode atau tautan undangan.');
  },

  async removeHouseholdMember(_householdId, memberId) {
    const { error } = await client()
      .from('household_members')
      .delete()
      .eq('id', memberId);
    check(error);
  },

  async createAssetWithSchedules(householdId, input, schedules) {
    const cleanAsset = validateOrThrow(newAssetSchema, input);
    const cleanSchedules = schedules.map((s) =>
      validateOrThrow(newScheduleSchema, s)
    );
    const c = client();
    const id = generateId('ast');
    const storedImageRef = await uploadToPrivateBucket(
      cleanAsset.imageUrl,
      householdId,
      'aset'
    );
    const { error } = await c.from('assets').insert({
      id,
      household_id: householdId,
      is_archived: false,
      ...toRow<NewAssetInput>(
        { ...cleanAsset, imageUrl: storedImageRef },
        ASSET_COLUMNS
      ),
    });
    check(error);

    if (cleanSchedules.length > 0) {
      const { error: schErr } = await c.from('maintenance_schedules').insert(
        cleanSchedules.map((s) => ({
          id: generateId('sch'),
          asset_id: id,
          ...toRow<NewScheduleInput>(s, SCHEDULE_COLUMNS),
        }))
      );
      check(schErr);
    }
    return {
      ...cleanAsset,
      imageUrl: storedImageRef,
      id,
      householdId,
      isArchived: false,
    };
  },

  async updateAsset(assetId, updates) {
    const cleanUpdates = validateOrThrow(partialAssetSchema, updates);
    const c = client();
    const { data: assetRow, error: findErr } = await c
      .from('assets')
      .select('household_id')
      .eq('id', assetId)
      .single();
    check(findErr);
    if (!assetRow) throw new Error('Aset tidak ditemukan.');

    const patch = { ...cleanUpdates };
    if ('imageUrl' in patch) {
      patch.imageUrl = await uploadToPrivateBucket(
        patch.imageUrl,
        assetRow.household_id as string,
        'aset'
      );
    }
    const { error } = await c
      .from('assets')
      .update(toRow<NewAssetInput>(patch, ASSET_COLUMNS))
      .eq('id', assetId);
    check(error);
  },

  async setAssetArchived(assetId, archived) {
    const { error } = await client()
      .from('assets')
      .update({ is_archived: Boolean(archived) })
      .eq('id', assetId);
    check(error);
  },

  async deleteAsset(assetId) {
    const { error } = await client().from('assets').delete().eq('id', assetId);
    check(error);
  },

  async addSchedule(assetId, input) {
    const cleanSchedule = validateOrThrow(newScheduleSchema, input);
    const { error } = await client().from('maintenance_schedules').insert({
      id: generateId('sch'),
      asset_id: assetId,
      ...toRow<NewScheduleInput>(cleanSchedule, SCHEDULE_COLUMNS),
    });
    check(error);
  },

  async updateSchedule(scheduleId, updates) {
    const cleanUpdates = validateOrThrow(partialScheduleSchema, updates);
    const { error } = await client()
      .from('maintenance_schedules')
      .update(toRow<NewScheduleInput>(cleanUpdates, SCHEDULE_COLUMNS))
      .eq('id', scheduleId);
    check(error);
  },

  async deleteSchedule(scheduleId) {
    const { error } = await client()
      .from('maintenance_schedules')
      .delete()
      .eq('id', scheduleId);
    check(error);
  },

  async completeMaintenance(input) {
    const cleanInput = validateOrThrow(completeMaintenanceSchema, input);
    const c = client();
    const { data: row, error } = await c
      .from('maintenance_schedules')
      .select('*, assets!inner(household_id)')
      .eq('id', cleanInput.scheduleId)
      .single();
    check(error);
    const schedule = mapSchedule(row);
    const householdId = row.assets.household_id as string;

    const nextDueDate = calculateNextDueDate(
      cleanInput.completedDate,
      schedule.intervalValue,
      schedule.intervalUnit
    );
    const storedReceiptRef = await uploadToPrivateBucket(
      cleanInput.receiptUrl,
      householdId,
      'nota'
    );

    const { error: logErr } = await c.from('maintenance_logs').insert({
      id: generateId('log'),
      schedule_id: schedule.id,
      asset_id: schedule.assetId,
      completed_by: cleanInput.completedBy || null,
      completed_date: cleanInput.completedDate,
      cost_idr: cleanInput.costIdr,
      vendor_name: cleanInput.vendorName ?? null,
      notes: cleanInput.notes ?? null,
      receipt_url: storedReceiptRef ?? null,
    });
    check(logErr);

    const { error: schErr } = await c
      .from('maintenance_schedules')
      .update({
        last_done_date: cleanInput.completedDate,
        next_due_date: nextDueDate,
      })
      .eq('id', schedule.id);
    check(schErr);

    if (
      typeof cleanInput.updatedOdometerKm === 'number' &&
      cleanInput.updatedOdometerKm > 0
    ) {
      const { error: odoErr } = await c
        .from('assets')
        .update({ odometer_km: Math.round(cleanInput.updatedOdometerKm) })
        .eq('id', schedule.assetId);
      check(odoErr);
    }

    return nextDueDate;
  },
};
