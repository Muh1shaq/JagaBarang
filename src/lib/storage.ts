import {
  Asset,
  CompleteMaintenanceInput,
  Household,
  HouseholdMember,
  JagaBarangDatabase,
  MaintenanceLog,
  MaintenanceSchedule,
} from '@/types';
import { createInitialSeedDatabase } from '@/data/seed';
import { getTodayIso } from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

const LOCAL_STORAGE_KEY = 'jaga_barang_mvp_db_v1';
export const MAX_HOUSEHOLD_MEMBERS = 10;

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `JAGA-${code}`;
}

function readLocalDb(): JagaBarangDatabase {
  if (typeof window === 'undefined') {
    return createInitialSeedDatabase();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialSeedDatabase();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as JagaBarangDatabase;
    if (!parsed || !parsed.household || !Array.isArray(parsed.assets)) {
      const seeded = createInitialSeedDatabase();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed;
  } catch {
    return createInitialSeedDatabase();
  }
}

function writeLocalDb(db: JagaBarangDatabase): JagaBarangDatabase {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.error('Gagal menyimpan ke localStorage (kemungkinan ukuran gambar penuh):', err);
      throw new Error(
        'Penyimpanan lokal browser penuh. Coba gunakan ukuran foto yang lebih kecil.'
      );
    }
  }
  return db;
}

export type NewAssetInput = Omit<Asset, 'id' | 'householdId'>;
export type NewScheduleInput = Omit<MaintenanceSchedule, 'id' | 'assetId'>;

/**
 * Service / Repository terpadu untuk Jaga Barang.
 * Otomatis menggunakan Supabase apabila environment variable tersedia,
 * atau jatuh ke mode penyimpanan lokal (localStorage + data seed Indonesia) tanpa setup server.
 */
export const storageService = {
  getMode(): 'supabase' | 'local' {
    return isSupabaseConfigured ? 'supabase' : 'local';
  },

  async loadDatabase(): Promise<JagaBarangDatabase> {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { data: hhRows, error: hhErr } = await supabase
          .from('households')
          .select('*')
          .limit(1);

        if (!hhErr && hhRows && hhRows.length > 0) {
          const hh = hhRows[0];
          const [membersRes, assetsRes, schedulesRes, logsRes] = await Promise.all([
            supabase.from('household_members').select('*').eq('household_id', hh.id),
            supabase.from('assets').select('*').eq('household_id', hh.id),
            supabase.from('maintenance_schedules').select('*'),
            supabase
              .from('maintenance_logs')
              .select('*')
              .order('completed_date', { ascending: false }),
          ]);

          const household: Household = {
            id: hh.id,
            name: hh.name,
            inviteCode: hh.invite_code,
            members: (membersRes.data || []).map((m) => ({
              id: m.id,
              name: m.name,
              role: m.role,
              contact: m.contact || undefined,
              joinedAt: m.joined_at,
            })),
          };

          const assets: Asset[] = (assetsRes.data || []).map((a) => ({
            id: a.id,
            householdId: a.household_id,
            category: a.category,
            subCategory: a.sub_category,
            name: a.name,
            brandModel: a.brand_model,
            locationOrPlate: a.location_or_plate,
            purchaseDate: a.purchase_date,
            warrantyExpiry: a.warranty_expiry,
            odometerKm: a.odometer_km ?? undefined,
            imageUrl: a.image_url ?? undefined,
            notes: a.notes ?? undefined,
          }));

          const assetIds = new Set(assets.map((a) => a.id));

          const schedules: MaintenanceSchedule[] = (schedulesRes.data || [])
            .filter((s) => assetIds.has(s.asset_id))
            .map((s) => ({
              id: s.id,
              assetId: s.asset_id,
              title: s.title,
              intervalValue: s.interval_value,
              intervalUnit: s.interval_unit,
              lastDoneDate: s.last_done_date ?? undefined,
              nextDueDate: s.next_due_date,
              reminderDaysBefore: s.reminder_days_before,
              isActive: s.is_active,
            }));

          const logs: MaintenanceLog[] = (logsRes.data || [])
            .filter((l) => assetIds.has(l.asset_id))
            .map((l) => ({
              id: l.id,
              scheduleId: l.schedule_id,
              assetId: l.asset_id,
              completedBy: l.completed_by,
              completedDate: l.completed_date,
              costIdr: l.cost_idr,
              vendorName: l.vendor_name ?? undefined,
              notes: l.notes ?? undefined,
              receiptUrl: l.receipt_url ?? undefined,
            }));

          return { household, assets, schedules, logs };
        }
      } catch (err) {
        console.warn('Koneksi Supabase gagal, beralih ke mode penyimpanan lokal:', err);
      }
    }

    return readLocalDb();
  },

  async resetToSeedData(): Promise<JagaBarangDatabase> {
    const seeded = createInitialSeedDatabase();
    return writeLocalDb(seeded);
  },

  async updateHouseholdName(name: string): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const cleanName = name.trim() || 'Rumah Keluarga';
    const updated: JagaBarangDatabase = {
      ...db,
      household: {
        ...db.household,
        name: cleanName,
      },
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from('households')
        .update({ name: cleanName })
        .eq('id', db.household.id);
    }

    return writeLocalDb(updated);
  },

  async regenerateInviteCode(): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const newCode = generateInviteCode();
    const updated: JagaBarangDatabase = {
      ...db,
      household: {
        ...db.household,
        inviteCode: newCode,
      },
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from('households')
        .update({ invite_code: newCode })
        .eq('id', db.household.id);
    }

    return writeLocalDb(updated);
  },

  async addHouseholdMember(name: string, contact?: string): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    if (db.household.members.length >= MAX_HOUSEHOLD_MEMBERS) {
      throw new Error(
        `Maksimal ${MAX_HOUSEHOLD_MEMBERS} anggota per rumah tangga telah tercapai.`
      );
    }

    const newMember: HouseholdMember = {
      id: generateId('mem'),
      name: name.trim(),
      role: 'member',
      contact: contact?.trim() || undefined,
      joinedAt: getTodayIso(),
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('household_members').insert({
        id: newMember.id,
        household_id: db.household.id,
        name: newMember.name,
        role: newMember.role,
        contact: newMember.contact ?? null,
        joined_at: newMember.joinedAt,
      });
    }

    return writeLocalDb({
      ...db,
      household: {
        ...db.household,
        members: [...db.household.members, newMember],
      },
    });
  },

  async removeHouseholdMember(memberId: string): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const target = db.household.members.find((m) => m.id === memberId);
    if (target?.role === 'owner') {
      throw new Error('Pemilik ruang rumah tangga tidak dapat dihapus.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('household_members').delete().eq('id', memberId);
    }

    return writeLocalDb({
      ...db,
      household: {
        ...db.household,
        members: db.household.members.filter((m) => m.id !== memberId),
      },
    });
  },

  async createAssetWithSchedules(
    assetInput: NewAssetInput,
    schedulesInput: NewScheduleInput[]
  ): Promise<{ db: JagaBarangDatabase; createdAsset: Asset }> {
    const db = readLocalDb();
    const newAsset: Asset = {
      ...assetInput,
      id: generateId('ast'),
      householdId: db.household.id,
    };

    const newSchedules: MaintenanceSchedule[] = schedulesInput.map((sch) => ({
      ...sch,
      id: generateId('sch'),
      assetId: newAsset.id,
    }));

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('assets').insert({
        id: newAsset.id,
        household_id: newAsset.householdId,
        category: newAsset.category,
        sub_category: newAsset.subCategory,
        name: newAsset.name,
        brand_model: newAsset.brandModel,
        location_or_plate: newAsset.locationOrPlate,
        purchase_date: newAsset.purchaseDate,
        warranty_expiry: newAsset.warrantyExpiry,
        odometer_km: newAsset.odometerKm ?? null,
        image_url: newAsset.imageUrl ?? null,
        notes: newAsset.notes ?? null,
      });

      if (newSchedules.length > 0) {
        await supabase.from('maintenance_schedules').insert(
          newSchedules.map((s) => ({
            id: s.id,
            asset_id: s.assetId,
            title: s.title,
            interval_value: s.intervalValue,
            interval_unit: s.intervalUnit,
            last_done_date: s.lastDoneDate ?? null,
            next_due_date: s.nextDueDate,
            reminder_days_before: s.reminderDaysBefore,
            is_active: s.isActive,
          }))
        );
      }
    }

    const nextDb = writeLocalDb({
      ...db,
      assets: [newAsset, ...db.assets],
      schedules: [...newSchedules, ...db.schedules],
    });

    return { db: nextDb, createdAsset: newAsset };
  },

  async updateAsset(
    assetId: string,
    updates: Partial<NewAssetInput>
  ): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const nextAssets = db.assets.map((asset) =>
      asset.id === assetId ? { ...asset, ...updates } : asset
    );

    const supabase = getSupabaseClient();
    if (supabase) {
      const target = nextAssets.find((a) => a.id === assetId);
      if (target) {
        await supabase
          .from('assets')
          .update({
            category: target.category,
            sub_category: target.subCategory,
            name: target.name,
            brand_model: target.brandModel,
            location_or_plate: target.locationOrPlate,
            purchase_date: target.purchaseDate,
            warranty_expiry: target.warrantyExpiry,
            odometer_km: target.odometerKm ?? null,
            image_url: target.imageUrl ?? null,
            notes: target.notes ?? null,
          })
          .eq('id', assetId);
      }
    }

    return writeLocalDb({
      ...db,
      assets: nextAssets,
    });
  },

  async deleteAsset(assetId: string): Promise<JagaBarangDatabase> {
    const db = readLocalDb();

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('assets').delete().eq('id', assetId);
    }

    return writeLocalDb({
      ...db,
      assets: db.assets.filter((a) => a.id !== assetId),
      schedules: db.schedules.filter((s) => s.assetId !== assetId),
      logs: db.logs.filter((l) => l.assetId !== assetId),
    });
  },

  async addSchedule(
    assetId: string,
    input: NewScheduleInput
  ): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const newSchedule: MaintenanceSchedule = {
      ...input,
      id: generateId('sch'),
      assetId,
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('maintenance_schedules').insert({
        id: newSchedule.id,
        asset_id: newSchedule.assetId,
        title: newSchedule.title,
        interval_value: newSchedule.intervalValue,
        interval_unit: newSchedule.intervalUnit,
        last_done_date: newSchedule.lastDoneDate ?? null,
        next_due_date: newSchedule.nextDueDate,
        reminder_days_before: newSchedule.reminderDaysBefore,
        is_active: newSchedule.isActive,
      });
    }

    return writeLocalDb({
      ...db,
      schedules: [...db.schedules, newSchedule],
    });
  },

  async updateSchedule(
    scheduleId: string,
    updates: Partial<NewScheduleInput>
  ): Promise<JagaBarangDatabase> {
    const db = readLocalDb();
    const nextSchedules = db.schedules.map((s) =>
      s.id === scheduleId ? { ...s, ...updates } : s
    );

    const supabase = getSupabaseClient();
    if (supabase) {
      const target = nextSchedules.find((s) => s.id === scheduleId);
      if (target) {
        await supabase
          .from('maintenance_schedules')
          .update({
            title: target.title,
            interval_value: target.intervalValue,
            interval_unit: target.intervalUnit,
            last_done_date: target.lastDoneDate ?? null,
            next_due_date: target.nextDueDate,
            reminder_days_before: target.reminderDaysBefore,
            is_active: target.isActive,
          })
          .eq('id', scheduleId);
      }
    }

    return writeLocalDb({
      ...db,
      schedules: nextSchedules,
    });
  },

  async deleteSchedule(scheduleId: string): Promise<JagaBarangDatabase> {
    const db = readLocalDb();

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from('maintenance_schedules').delete().eq('id', scheduleId);
    }

    return writeLocalDb({
      ...db,
      schedules: db.schedules.filter((s) => s.id !== scheduleId),
    });
  },

  /**
   * Menandai jadwal perawatan selesai:
   * 1. Menambahkan catatan baru ke maintenance_logs
   * 2. Memperbarui lastDoneDate pada jadwal tersebut
   * 3. Menghitung nextDueDate otomatis berdasarkan intervalValue & intervalUnit
   * 4. Memperbarui odometer kendaraan (jika diisi)
   */
  async completeMaintenance(
    input: CompleteMaintenanceInput
  ): Promise<{ db: JagaBarangDatabase; nextDueDate: string }> {
    const db = readLocalDb();
    const schedule = db.schedules.find((s) => s.id === input.scheduleId);
    if (!schedule) {
      throw new Error('Jadwal perawatan tidak ditemukan.');
    }

    const nextDueDate = calculateNextDueDate(
      input.completedDate,
      schedule.intervalValue,
      schedule.intervalUnit
    );

    const newLog: MaintenanceLog = {
      id: generateId('log'),
      scheduleId: schedule.id,
      assetId: schedule.assetId,
      completedBy: input.completedBy.trim() || 'Anggota Keluarga',
      completedDate: input.completedDate,
      costIdr: Math.max(0, Math.round(Number(input.costIdr) || 0)),
      vendorName: input.vendorName?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      receiptUrl: input.receiptUrl || undefined,
    };

    const nextSchedules = db.schedules.map((s) =>
      s.id === schedule.id
        ? {
            ...s,
            lastDoneDate: input.completedDate,
            nextDueDate,
          }
        : s
    );

    const nextAssets =
      typeof input.updatedOdometerKm === 'number' && input.updatedOdometerKm > 0
        ? db.assets.map((a) =>
            a.id === schedule.assetId
              ? { ...a, odometerKm: Math.round(input.updatedOdometerKm!) }
              : a
          )
        : db.assets;

    const supabase = getSupabaseClient();
    if (supabase) {
      await Promise.all([
        supabase.from('maintenance_logs').insert({
          id: newLog.id,
          schedule_id: newLog.scheduleId,
          asset_id: newLog.assetId,
          completed_by: newLog.completedBy,
          completed_date: newLog.completedDate,
          cost_idr: newLog.costIdr,
          vendor_name: newLog.vendorName ?? null,
          notes: newLog.notes ?? null,
          receipt_url: newLog.receiptUrl ?? null,
        }),
        supabase
          .from('maintenance_schedules')
          .update({
            last_done_date: input.completedDate,
            next_due_date: nextDueDate,
          })
          .eq('id', schedule.id),
      ]);

      if (typeof input.updatedOdometerKm === 'number' && input.updatedOdometerKm > 0) {
        await supabase
          .from('assets')
          .update({ odometer_km: Math.round(input.updatedOdometerKm) })
          .eq('id', schedule.assetId);
      }
    }

    const nextDb = writeLocalDb({
      ...db,
      assets: nextAssets,
      schedules: nextSchedules,
      logs: [newLog, ...db.logs],
    });

    return { db: nextDb, nextDueDate };
  },
};
