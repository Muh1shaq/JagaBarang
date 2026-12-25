'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  Asset,
  CompleteMaintenanceInput,
  Household,
  JagaBarangDatabase,
  MaintenanceLog,
  MaintenanceSchedule,
} from '@/types';
import { createInitialSeedDatabase } from '@/data/seed';
import {
  NewAssetInput,
  NewScheduleInput,
  storageService,
} from '@/lib/storage';
import { formatTanggalIndo } from '@/lib/format';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'info' | 'error';
}

interface JagaBarangContextValue {
  isReady: boolean;
  storageMode: 'supabase' | 'local';
  household: Household;
  assets: Asset[];
  schedules: MaintenanceSchedule[];
  logs: MaintenanceLog[];
  toasts: ToastMessage[];
  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;

  // Global modal triggers so any screen can open quick actions seamlessly
  activeCompleteSchedule: MaintenanceSchedule | null;
  openCompleteModal: (schedule: MaintenanceSchedule) => void;
  closeCompleteModal: () => void;

  isQuickTemplateOpen: boolean;
  openQuickTemplateModal: () => void;
  closeQuickTemplateModal: () => void;

  assetModalState: { isOpen: boolean; editingAsset: Asset | null };
  openAddAssetModal: () => void;
  openEditAssetModal: (asset: Asset) => void;
  closeAssetModal: () => void;

  // Data operations
  updateHouseholdName: (name: string) => Promise<void>;
  regenerateInviteCode: () => Promise<void>;
  addHouseholdMember: (name: string, contact?: string) => Promise<void>;
  removeHouseholdMember: (memberId: string) => Promise<void>;
  createAssetWithSchedules: (
    assetInput: NewAssetInput,
    schedulesInput: NewScheduleInput[]
  ) => Promise<Asset>;
  updateAsset: (assetId: string, updates: Partial<NewAssetInput>) => Promise<void>;
  deleteAsset: (assetId: string) => Promise<void>;
  addSchedule: (assetId: string, input: NewScheduleInput) => Promise<void>;
  updateSchedule: (
    scheduleId: string,
    updates: Partial<NewScheduleInput>
  ) => Promise<void>;
  deleteSchedule: (scheduleId: string) => Promise<void>;
  completeMaintenance: (input: CompleteMaintenanceInput) => Promise<string>;
  resetDemoData: () => Promise<void>;
}

const JagaBarangContext = createContext<JagaBarangContextValue | null>(null);

export function JagaBarangProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<JagaBarangDatabase>(() =>
    createInitialSeedDatabase()
  );
  const [isReady, setIsReady] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Global Modal states
  const [activeCompleteSchedule, setActiveCompleteSchedule] =
    useState<MaintenanceSchedule | null>(null);
  const [isQuickTemplateOpen, setIsQuickTemplateOpen] = useState(false);
  const [assetModalState, setAssetModalState] = useState<{
    isOpen: boolean;
    editingAsset: Asset | null;
  }>({ isOpen: false, editingAsset: null });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, text, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    storageService
      .loadDatabase()
      .then((loaded) => {
        if (mounted) {
          setDb(loaded);
          setIsReady(true);
        }
      })
      .catch(() => {
        if (mounted) setIsReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const updateHouseholdName = useCallback(
    async (name: string) => {
      const next = await storageService.updateHouseholdName(name);
      setDb(next);
      showToast('Nama rumah tangga berhasil diperbarui.');
    },
    [showToast]
  );

  const regenerateInviteCode = useCallback(async () => {
    const next = await storageService.regenerateInviteCode();
    setDb(next);
    showToast('Kode undangan baru berhasil dibuat.', 'info');
  }, [showToast]);

  const addHouseholdMember = useCallback(
    async (name: string, contact?: string) => {
      const next = await storageService.addHouseholdMember(name, contact);
      setDb(next);
      showToast(`${name.trim()} ditambahkan ke ruang keluarga.`);
    },
    [showToast]
  );

  const removeHouseholdMember = useCallback(
    async (memberId: string) => {
      const next = await storageService.removeHouseholdMember(memberId);
      setDb(next);
      showToast('Anggota telah dihapus dari ruang keluarga.', 'info');
    },
    [showToast]
  );

  const createAssetWithSchedules = useCallback(
    async (assetInput: NewAssetInput, schedulesInput: NewScheduleInput[]) => {
      const { db: next, createdAsset } =
        await storageService.createAssetWithSchedules(assetInput, schedulesInput);
      setDb(next);
      const schText =
        schedulesInput.length > 0
          ? ` beserta ${schedulesInput.length} jadwal perawatan`
          : '';
      showToast(`Aset "${createdAsset.name}"${schText} berhasil ditambahkan!`);
      return createdAsset;
    },
    [showToast]
  );

  const updateAsset = useCallback(
    async (assetId: string, updates: Partial<NewAssetInput>) => {
      const next = await storageService.updateAsset(assetId, updates);
      setDb(next);
      showToast('Perubahan data aset berhasil disimpan.');
    },
    [showToast]
  );

  const deleteAsset = useCallback(
    async (assetId: string) => {
      const next = await storageService.deleteAsset(assetId);
      setDb(next);
      showToast('Aset beserta jadwalnya berhasil dihapus.', 'info');
    },
    [showToast]
  );

  const addSchedule = useCallback(
    async (assetId: string, input: NewScheduleInput) => {
      const next = await storageService.addSchedule(assetId, input);
      setDb(next);
      showToast(`Jadwal "${input.title}" berhasil ditambahkan.`);
    },
    [showToast]
  );

  const updateSchedule = useCallback(
    async (scheduleId: string, updates: Partial<NewScheduleInput>) => {
      const next = await storageService.updateSchedule(scheduleId, updates);
      setDb(next);
      showToast('Jadwal perawatan berhasil diperbarui.');
    },
    [showToast]
  );

  const deleteSchedule = useCallback(
    async (scheduleId: string) => {
      const next = await storageService.deleteSchedule(scheduleId);
      setDb(next);
      showToast('Jadwal perawatan dihapus.', 'info');
    },
    [showToast]
  );

  const completeMaintenance = useCallback(
    async (input: CompleteMaintenanceInput) => {
      const { db: next, nextDueDate } =
        await storageService.completeMaintenance(input);
      setDb(next);
      showToast(
        `Perawatan selesai dicatat! Jadwal berikutnya: ${formatTanggalIndo(
          nextDueDate
        )}.`
      );
      return nextDueDate;
    },
    [showToast]
  );

  const resetDemoData = useCallback(async () => {
    const next = await storageService.resetToSeedData();
    setDb(next);
    showToast('Data demo awal berhasil dipulihkan.', 'info');
  }, [showToast]);

  return (
    <JagaBarangContext.Provider
      value={{
        isReady,
        storageMode: storageService.getMode(),
        household: db.household,
        assets: db.assets,
        schedules: db.schedules,
        logs: db.logs,
        toasts,
        showToast,
        dismissToast,
        activeCompleteSchedule,
        openCompleteModal: (schedule) => setActiveCompleteSchedule(schedule),
        closeCompleteModal: () => setActiveCompleteSchedule(null),
        isQuickTemplateOpen,
        openQuickTemplateModal: () => setIsQuickTemplateOpen(true),
        closeQuickTemplateModal: () => setIsQuickTemplateOpen(false),
        assetModalState,
        openAddAssetModal: () =>
          setAssetModalState({ isOpen: true, editingAsset: null }),
        openEditAssetModal: (asset) =>
          setAssetModalState({ isOpen: true, editingAsset: asset }),
        closeAssetModal: () =>
          setAssetModalState({ isOpen: false, editingAsset: null }),
        updateHouseholdName,
        regenerateInviteCode,
        addHouseholdMember,
        removeHouseholdMember,
        createAssetWithSchedules,
        updateAsset,
        deleteAsset,
        addSchedule,
        updateSchedule,
        deleteSchedule,
        completeMaintenance,
        resetDemoData,
      }}
    >
      {children}
    </JagaBarangContext.Provider>
  );
}

export function useJagaBarang() {
  const ctx = useContext(JagaBarangContext);
  if (!ctx) {
    throw new Error('useJagaBarang harus digunakan di dalam JagaBarangProvider.');
  }
  return ctx;
}
