'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
import { repository } from '@/lib/storage';
import { formatTanggalIndo, getTodayIso } from '@/lib/format';
import {
  dispatchBrowserNotifications,
  getActiveReminders,
  getNotificationPermission,
  NotificationPermissionState,
  registerReminderServiceWorker,
  ReminderItem,
} from '@/lib/reminders';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'info' | 'error';
}

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

const EMPTY_HOUSEHOLD: Household = {
  id: '',
  name: '',
  inviteCode: '',
  ownerId: '',
  createdAt: '',
  members: [],
};

interface JagaBarangContextValue {
  // Akun & sesi
  authStatus: AuthStatus;
  currentUser: UserAccount | null;
  isDataLoaded: boolean;
  hasHousehold: boolean;
  isOwner: boolean;
  storageMode: 'supabase' | 'local';
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  startDemo: () => Promise<void>;

  // Data
  household: Household;
  assets: Asset[]; // aset aktif (tidak diarsipkan)
  archivedAssets: Asset[];
  allAssets: Asset[];
  schedules: MaintenanceSchedule[];
  activeSchedules: MaintenanceSchedule[]; // jadwal aktif milik aset yang tidak diarsipkan
  logs: MaintenanceLog[];
  resolveUserName: (userId: string) => string;

  // Pengingat H-7 / H-3 / Hari-H
  reminders: ReminderItem[];
  notificationPermission: NotificationPermissionState;
  requestNotificationPermission: () => Promise<void>;
  isReminderPanelOpen: boolean;
  openReminderPanel: () => void;
  closeReminderPanel: () => void;

  // Toast
  toasts: ToastMessage[];
  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;

  // Modal global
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

  // Operasi rumah tangga
  createHousehold: (name: string) => Promise<void>;
  joinHousehold: (inviteCode: string) => Promise<void>;
  updateHouseholdName: (name: string) => Promise<void>;
  regenerateInviteCode: () => Promise<void>;
  revokeInviteCode: () => Promise<void>;
  addHouseholdMember: (name: string, email: string) => Promise<void>;
  removeHouseholdMember: (memberId: string) => Promise<void>;
  deleteAccountAndAllData: () => Promise<void>;

  // Operasi aset & jadwal
  createAssetWithSchedules: (
    assetInput: NewAssetInput,
    schedulesInput: NewScheduleInput[],
    options?: { silent?: boolean }
  ) => Promise<void>;
  updateAsset: (assetId: string, updates: Partial<NewAssetInput>) => Promise<void>;
  setAssetArchived: (assetId: string, archived: boolean) => Promise<void>;
  deleteAsset: (assetId: string) => Promise<void>;
  addSchedule: (assetId: string, input: NewScheduleInput, silent?: boolean) => Promise<void>;
  updateSchedule: (
    scheduleId: string,
    updates: Partial<NewScheduleInput>,
    silent?: boolean
  ) => Promise<void>;
  deleteSchedule: (scheduleId: string) => Promise<void>;
  completeMaintenance: (input: CompleteMaintenanceInput) => Promise<string>;
  resetDemoData: () => Promise<void>;
}

const JagaBarangContext = createContext<JagaBarangContextValue | null>(null);

export function JagaBarangProvider({ children }: { children: React.ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const currentUserRef = useRef<UserAccount | null>(null);
  const [data, setData] = useState<JagaBarangDatabase | null>(null);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>('default');
  const [isReminderPanelOpen, setIsReminderPanelOpen] = useState(false);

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
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
    },
    []
  );

  const setUser = useCallback((user: UserAccount | null) => {
    currentUserRef.current = user;
    setCurrentUser(user);
  }, []);

  const refresh = useCallback(async (userId: string) => {
    const loaded = await repository.loadHouseholdData(userId);
    setData(loaded);
    setIsDataLoaded(true);
    return loaded;
  }, []);

  // Muat sesi saat aplikasi dibuka
  useEffect(() => {
    let mounted = true;
    setNotificationPermission(getNotificationPermission());
    registerReminderServiceWorker();
    (async () => {
      try {
        const user = await repository.getSession();
        if (!mounted) return;
        if (user) {
          setUser(user);
          await refresh(user.id);
          if (mounted) setAuthStatus('signedIn');
        } else {
          setAuthStatus('signedOut');
        }
      } catch {
        if (mounted) setAuthStatus('signedOut');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refresh, setUser]);

  const errorMessage = (err: unknown) =>
    err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.';

  /** Jalankan operasi data, muat ulang data, lalu tampilkan toast */
  const run = useCallback(
    async <T,>(
      fn: () => Promise<T>,
      success?: string,
      variant: ToastMessage['variant'] = 'success'
    ): Promise<T> => {
      try {
        const result = await fn();
        const user = currentUserRef.current;
        if (user) await refresh(user.id);
        if (success) showToast(success, variant);
        return result;
      } catch (err) {
        showToast(errorMessage(err), 'error');
        throw err;
      }
    },
    [refresh, showToast]
  );

  const requireUserId = () => {
    const user = currentUserRef.current;
    if (!user) throw new Error('Silakan masuk terlebih dahulu.');
    return user.id;
  };

  // ---------- Akun ----------
  const finishAuth = useCallback(
    async (user: UserAccount, greeting: string) => {
      setUser(user);
      await refresh(user.id);
      setAuthStatus('signedIn');
      showToast(greeting);
    },
    [refresh, setUser, showToast]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        const user = await repository.signIn(email, password);
        await finishAuth(user, `Selamat datang kembali, ${user.name}!`);
      } catch (err) {
        showToast(errorMessage(err), 'error');
        throw err;
      }
    },
    [finishAuth, showToast]
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const user = await repository.signUp(name, email, password);
        await finishAuth(user, `Akun berhasil dibuat. Halo, ${user.name}!`);
      } catch (err) {
        showToast(errorMessage(err), 'error');
        throw err;
      }
    },
    [finishAuth, showToast]
  );

  const startDemo = useCallback(async () => {
    if (!repository.startDemo) return;
    const user = await repository.startDemo();
    await finishAuth(user, 'Data contoh dimuat. Selamat mencoba Jaga Barang!');
  }, [finishAuth]);

  const signOut = useCallback(async () => {
    await repository.signOut();
    setUser(null);
    setData(null);
    setIsDataLoaded(false);
    setAuthStatus('signedOut');
    showToast('Anda telah keluar dari akun.', 'info');
  }, [setUser, showToast]);

  // ---------- Data turunan ----------
  const household = data?.household ?? EMPTY_HOUSEHOLD;
  const householdId = household.id;
  const allAssets = useMemo(() => data?.assets ?? [], [data]);
  const assets = useMemo(() => allAssets.filter((a) => !a.isArchived), [allAssets]);
  const archivedAssets = useMemo(() => allAssets.filter((a) => a.isArchived), [allAssets]);
  const schedules = useMemo(() => data?.schedules ?? [], [data]);
  const logs = useMemo(() => data?.logs ?? [], [data]);
  const activeSchedules = useMemo(() => {
    const ids = new Set(assets.map((a) => a.id));
    return schedules.filter((s) => s.isActive && ids.has(s.assetId));
  }, [assets, schedules]);

  const reminders = useMemo(
    () => getActiveReminders(activeSchedules, assets, getTodayIso()),
    [activeSchedules, assets]
  );

  useEffect(() => {
    if (notificationPermission === 'granted' && reminders.length > 0) {
      dispatchBrowserNotifications(reminders);
    }
  }, [reminders, notificationPermission]);

  const requestNotificationPermission = useCallback(async () => {
    if (getNotificationPermission() === 'unsupported') {
      showToast('Browser ini belum mendukung notifikasi.', 'error');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') {
      showToast('Notifikasi aktif. Anda akan diingatkan pada H-7, H-3, dan Hari-H.');
    } else {
      showToast('Izin notifikasi tidak diberikan.', 'info');
    }
  }, [showToast]);

  const resolveUserName = useCallback(
    (userId: string) => {
      const member = household.members.find((m) => m.userId === userId);
      if (member) return member.name;
      if (currentUser?.id === userId) return currentUser.name;
      return 'Mantan Anggota';
    },
    [household.members, currentUser]
  );

  // ---------- Rumah tangga ----------
  const createHousehold = useCallback(
    (name: string) =>
      run(() => repository.createHousehold(requireUserId(), name), 'Ruang rumah tangga berhasil dibuat!'),
    [run]
  );

  const joinHousehold = useCallback(
    (code: string) =>
      run(() => repository.joinHousehold(requireUserId(), code), 'Berhasil bergabung ke ruang rumah tangga!'),
    [run]
  );

  const updateHouseholdName = useCallback(
    (name: string) =>
      run(() => repository.updateHouseholdName(householdId, name), 'Nama rumah tangga diperbarui.'),
    [run, householdId]
  );

  const regenerateInviteCode = useCallback(
    () =>
      run(
        () => repository.regenerateInviteCode(householdId),
        'Kode undangan kriptografis baru (berlaku 48 jam) telah dibuat.',
        'info'
      ),
    [run, householdId]
  );

  const revokeInviteCode = useCallback(
    () =>
      run(
        () => repository.revokeInviteCode(householdId),
        'Kode undangan telah dicabut dan dinonaktifkan.',
        'info'
      ),
    [run, householdId]
  );

  const deleteAccountAndAllData = useCallback(async () => {
    try {
      await repository.deleteAccountAndAllData();
      setUser(null);
      setData(null);
      setIsDataLoaded(false);
      setAuthStatus('signedOut');
      showToast(
        'Akun beserta seluruh data pribadi Anda telah dihapus permanen.',
        'info'
      );
    } catch (err) {
      showToast(errorMessage(err), 'error');
      throw err;
    }
  }, [setUser, showToast]);

  const addHouseholdMember = useCallback(
    (name: string, email: string) =>
      run(
        () => repository.addHouseholdMember(householdId, name, email),
        `${name.trim()} ditambahkan ke ruang keluarga.`
      ),
    [run, householdId]
  );

  const removeHouseholdMember = useCallback(
    (memberId: string) =>
      run(() => repository.removeHouseholdMember(householdId, memberId), 'Anggota dihapus.', 'info'),
    [run, householdId]
  );

  // ---------- Aset & jadwal ----------
  const createAssetWithSchedules = useCallback(
    async (
      assetInput: NewAssetInput,
      schedulesInput: NewScheduleInput[],
      options?: { silent?: boolean }
    ) => {
      const extra = schedulesInput.length > 0 ? ` beserta ${schedulesInput.length} jadwal` : '';
      await run(
        () => repository.createAssetWithSchedules(householdId, assetInput, schedulesInput),
        options?.silent ? undefined : `Aset "${assetInput.name}"${extra} berhasil ditambahkan!`
      );
    },
    [run, householdId]
  );

  const updateAsset = useCallback(
    (assetId: string, updates: Partial<NewAssetInput>) =>
      run(() => repository.updateAsset(assetId, updates), 'Perubahan aset disimpan.'),
    [run]
  );

  const setAssetArchived = useCallback(
    (assetId: string, archived: boolean) =>
      run(
        () => repository.setAssetArchived(assetId, archived),
        archived ? 'Aset diarsipkan. Jadwalnya tidak lagi muncul di Beranda.' : 'Aset dipulihkan dari arsip.',
        'info'
      ),
    [run]
  );

  const deleteAsset = useCallback(
    (assetId: string) => run(() => repository.deleteAsset(assetId), 'Aset beserta jadwalnya dihapus.', 'info'),
    [run]
  );

  const addSchedule = useCallback(
    (assetId: string, input: NewScheduleInput, silent?: boolean) =>
      run(() => repository.addSchedule(assetId, input), silent ? undefined : `Jadwal "${input.title}" ditambahkan.`),
    [run]
  );

  const updateSchedule = useCallback(
    (scheduleId: string, updates: Partial<NewScheduleInput>, silent?: boolean) =>
      run(() => repository.updateSchedule(scheduleId, updates), silent ? undefined : 'Jadwal diperbarui.'),
    [run]
  );

  const deleteSchedule = useCallback(
    (scheduleId: string) => run(() => repository.deleteSchedule(scheduleId), 'Jadwal dihapus.', 'info'),
    [run]
  );

  const completeMaintenance = useCallback(
    async (input: CompleteMaintenanceInput) => {
      const next = await run(() => repository.completeMaintenance(input));
      showToast(`Perawatan selesai dicatat! Jadwal berikutnya: ${formatTanggalIndo(next)}.`);
      return next;
    },
    [run, showToast]
  );

  const resetDemoData = useCallback(async () => {
    if (!repository.resetDemo) return;
    await run(async () => {
      const user = await repository.resetDemo!();
      setUser(user);
    }, 'Data contoh awal dipulihkan.', 'info');
  }, [run, setUser]);

  return (
    <JagaBarangContext.Provider
      value={{
        authStatus,
        currentUser,
        isDataLoaded,
        hasHousehold: data !== null,
        isOwner: Boolean(currentUser && household.ownerId === currentUser.id),
        storageMode: repository.mode,
        signIn,
        signUp,
        signOut,
        startDemo,
        household,
        assets,
        archivedAssets,
        allAssets,
        schedules,
        activeSchedules,
        logs,
        resolveUserName,
        reminders,
        notificationPermission,
        requestNotificationPermission,
        isReminderPanelOpen,
        openReminderPanel: () => setIsReminderPanelOpen(true),
        closeReminderPanel: () => setIsReminderPanelOpen(false),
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
        openAddAssetModal: () => setAssetModalState({ isOpen: true, editingAsset: null }),
        openEditAssetModal: (asset) => setAssetModalState({ isOpen: true, editingAsset: asset }),
        closeAssetModal: () => setAssetModalState({ isOpen: false, editingAsset: null }),
        createHousehold,
        joinHousehold,
        updateHouseholdName,
        regenerateInviteCode,
        revokeInviteCode,
        addHouseholdMember,
        removeHouseholdMember,
        deleteAccountAndAllData,
        createAssetWithSchedules,
        updateAsset,
        setAssetArchived,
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
