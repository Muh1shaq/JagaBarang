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

const BUCKET = 'jaga-barang';

function client() {
  const c = getSupabaseClient();
  if (!c) throw new Error('Supabase belum dikonfigurasi.');
  return c;
}

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Unggah foto (data URL hasil kompresi) ke Supabase Storage, kembalikan URL publik */
async function uploadIfDataUrl(value: string | undefined, folder: string) {
  if (!value || !value.startsWith('data:')) return value;
  const blob = await (await fetch(value)).blob();
  const path = `${folder}/${generateId('img')}.jpg`;
  const { error } = await client()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: blob.type || 'image/jpeg' });
  check(error);
  return client().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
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
function mapAsset(a: any): Asset {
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
    imageUrl: a.image_url ?? undefined,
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

function mapLog(l: any): MaintenanceLog {
  return {
    id: l.id,
    scheduleId: l.schedule_id,
    assetId: l.asset_id,
    completedBy: l.completed_by ?? '',
    completedDate: l.completed_date,
    costIdr: l.cost_idr,
    vendorName: l.vendor_name ?? undefined,
    notes: l.notes ?? undefined,
    receiptUrl: l.receipt_url ?? undefined,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Repository Supabase: PostgreSQL + Auth + Storage + Row Level Security.
 * Jalankan supabase/schema.sql terlebih dahulu.
 */
export const supabaseRepository: DataRepository = {
  mode: 'supabase',

  async getSession(): Promise<UserAccount | null> {
    const c = client();
    const { data } = await c.auth.getUser();
    const u = data.user;
    if (!u) return null;
    const { data: row } = await c.from('users').select('*').eq('id', u.id).maybeSingle();
    return {
      id: u.id,
      name: row?.name ?? (u.user_metadata?.name as string | undefined) ?? u.email ?? 'Pengguna',
      email: u.email ?? '',
      avatarUrl: row?.avatar_url ?? undefined,
      createdAt: (row?.created_at ?? u.created_at ?? '').slice(0, 10),
    };
  },

  async signUp(name, email, password) {
    const { data, error } = await client().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() } },
    });
    check(error);
    if (!data.session) {
      throw new Error('Pendaftaran berhasil! Cek email Anda untuk konfirmasi, lalu masuk.');
    }
    const user = await this.getSession();
    if (!user) throw new Error('Gagal memuat akun.');
    return user;
  },

  async signIn(email, password) {
    const { error } = await client().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error('Email atau kata sandi salah.');
    const user = await this.getSession();
    if (!user) throw new Error('Gagal memuat akun.');
    return user;
  },

  async signOut() {
    await client().auth.signOut();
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
      c.from('household_members').select('*, users(name, email)').eq('household_id', householdId),
      c.from('assets').select('*').eq('household_id', householdId).order('created_at', { ascending: false }),
    ]);
    check(hhRes.error);
    check(membersRes.error);
    check(assetsRes.error);

    const assets = (assetsRes.data ?? []).map(mapAsset);
    const assetIds = assets.map((a) => a.id);

    let schedules: MaintenanceSchedule[] = [];
    let logs: MaintenanceLog[] = [];
    if (assetIds.length > 0) {
      const [schRes, logRes] = await Promise.all([
        c.from('maintenance_schedules').select('*').in('asset_id', assetIds),
        c.from('maintenance_logs').select('*').in('asset_id', assetIds),
      ]);
      check(schRes.error);
      check(logRes.error);
      schedules = (schRes.data ?? []).map(mapSchedule);
      logs = (logRes.data ?? []).map(mapLog);
    }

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
        inviteCode: hh.invite_code,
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
    const { error } = await client().rpc('create_household', {
      p_id: generateId('hh'),
      p_name: name.trim(),
      p_invite_code: generateInviteCode(),
    });
    check(error);
  },

  async joinHousehold(_userId, inviteCode) {
    const { error } = await client().rpc('join_household', {
      p_code: inviteCode.trim().toUpperCase(),
    });
    check(error);
  },

  async updateHouseholdName(householdId, name) {
    const { error } = await client().from('households').update({ name: name.trim() }).eq('id', householdId);
    check(error);
  },

  async regenerateInviteCode(householdId) {
    const { error } = await client()
      .from('households')
      .update({ invite_code: generateInviteCode() })
      .eq('id', householdId);
    check(error);
  },

  async addHouseholdMember() {
    throw new Error('Anggota baru bergabung melalui kode atau tautan undangan.');
  },

  async removeHouseholdMember(_householdId, memberId) {
    const { error } = await client().from('household_members').delete().eq('id', memberId);
    check(error);
  },

  async createAssetWithSchedules(householdId, input, schedules) {
    const c = client();
    const id = generateId('ast');
    const imageUrl = await uploadIfDataUrl(input.imageUrl, `${householdId}/aset`);
    const { error } = await c.from('assets').insert({
      id,
      household_id: householdId,
      is_archived: false,
      ...toRow<NewAssetInput>({ ...input, imageUrl }, ASSET_COLUMNS),
    });
    check(error);

    if (schedules.length > 0) {
      const { error: schErr } = await c.from('maintenance_schedules').insert(
        schedules.map((s) => ({
          id: generateId('sch'),
          asset_id: id,
          ...toRow<NewScheduleInput>(s, SCHEDULE_COLUMNS),
        }))
      );
      check(schErr);
    }
    return { ...input, imageUrl, id, householdId, isArchived: false };
  },

  async updateAsset(assetId, updates) {
    const patch = { ...updates };
    if ('imageUrl' in patch) {
      patch.imageUrl = await uploadIfDataUrl(patch.imageUrl, `aset/${assetId}`);
    }
    const { error } = await client()
      .from('assets')
      .update(toRow<NewAssetInput>(patch, ASSET_COLUMNS))
      .eq('id', assetId);
    check(error);
  },

  async setAssetArchived(assetId, archived) {
    const { error } = await client().from('assets').update({ is_archived: archived }).eq('id', assetId);
    check(error);
  },

  async deleteAsset(assetId) {
    const { error } = await client().from('assets').delete().eq('id', assetId);
    check(error);
  },

  async addSchedule(assetId, input) {
    const { error } = await client()
      .from('maintenance_schedules')
      .insert({ id: generateId('sch'), asset_id: assetId, ...toRow<NewScheduleInput>(input, SCHEDULE_COLUMNS) });
    check(error);
  },

  async updateSchedule(scheduleId, updates) {
    const { error } = await client()
      .from('maintenance_schedules')
      .update(toRow<NewScheduleInput>(updates, SCHEDULE_COLUMNS))
      .eq('id', scheduleId);
    check(error);
  },

  async deleteSchedule(scheduleId) {
    const { error } = await client().from('maintenance_schedules').delete().eq('id', scheduleId);
    check(error);
  },

  async completeMaintenance(input) {
    const c = client();
    const { data: row, error } = await c
      .from('maintenance_schedules')
      .select('*')
      .eq('id', input.scheduleId)
      .single();
    check(error);
    const schedule = mapSchedule(row);

    const nextDueDate = calculateNextDueDate(
      input.completedDate,
      schedule.intervalValue,
      schedule.intervalUnit
    );
    const receiptUrl = await uploadIfDataUrl(input.receiptUrl, `nota/${schedule.assetId}`);

    const { error: logErr } = await c.from('maintenance_logs').insert({
      id: generateId('log'),
      schedule_id: schedule.id,
      asset_id: schedule.assetId,
      completed_by: input.completedBy || null,
      completed_date: input.completedDate,
      cost_idr: Math.max(0, Math.round(Number(input.costIdr) || 0)),
      vendor_name: input.vendorName?.trim() || null,
      notes: input.notes?.trim() || null,
      receipt_url: receiptUrl ?? null,
    });
    check(logErr);

    const { error: schErr } = await c
      .from('maintenance_schedules')
      .update({ last_done_date: input.completedDate, next_due_date: nextDueDate })
      .eq('id', schedule.id);
    check(schErr);

    if (typeof input.updatedOdometerKm === 'number' && input.updatedOdometerKm > 0) {
      const { error: odoErr } = await c
        .from('assets')
        .update({ odometer_km: Math.round(input.updatedOdometerKm) })
        .eq('id', schedule.assetId);
      check(odoErr);
    }

    return nextDueDate;
  },
};
