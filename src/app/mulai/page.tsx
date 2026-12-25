'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Home,
  KeyRound,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { FullScreenLoader } from '@/components/AppShell';
import {
  buildPresetAsset,
  buildPresetSchedules,
  QUICK_ASSET_PRESETS,
} from '@/data/templates';
import { AssetCategoryIcon } from '@/components/StatusBadge';

function MulaiContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlInviteCode = searchParams.get('kode')?.trim().toUpperCase() || '';

  const {
    authStatus,
    isDataLoaded,
    hasHousehold,
    currentUser,
    allAssets,
    createHousehold,
    joinHousehold,
    createAssetWithSchedules,
    signOut,
    showToast,
  } = useJagaBarang();

  const firstName = currentUser?.name.split(' ')[0] || 'Keluarga';

  const [spaceMode, setSpaceMode] = useState<'create' | 'join'>(
    urlInviteCode ? 'join' : 'create'
  );
  const [usageType, setUsageType] = useState<'family' | 'personal'>('family');
  const [householdName, setHouseholdName] = useState('');
  const [inviteCode, setInviteCode] = useState(urlInviteCode);

  // Langkah 2: Pilih 1-3 contoh aset dari Template Cepat (PRD 6.1)
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([
    'preset-ac',
    'preset-motor',
  ]);
  const [justCreatedHousehold, setJustCreatedHousehold] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (urlInviteCode) {
      setSpaceMode('join');
      setInviteCode(urlInviteCode);
    }
  }, [urlInviteCode]);

  useEffect(() => {
    if (currentUser && !householdName) {
      setHouseholdName(`Rumah Keluarga ${firstName}`);
    }
  }, [currentUser, firstName, householdName]);

  useEffect(() => {
    if (authStatus === 'signedOut') {
      const target = urlInviteCode
        ? `/masuk?kode=${encodeURIComponent(urlInviteCode)}`
        : '/masuk';
      router.replace(target);
      return;
    }
    if (
      authStatus === 'signedIn' &&
      isDataLoaded &&
      hasHousehold &&
      allAssets.length > 0 &&
      !justCreatedHousehold
    ) {
      router.replace('/');
    }
  }, [
    authStatus,
    isDataLoaded,
    hasHousehold,
    allAssets.length,
    justCreatedHousehold,
    urlInviteCode,
    router,
  ]);

  if (authStatus !== 'signedIn' || !isDataLoaded) {
    return <FullScreenLoader />;
  }

  const showStep2 = hasHousehold;

  const handleUsageTypeSwitch = (nextType: 'family' | 'personal') => {
    setUsageType(nextType);
    setHouseholdName(
      nextType === 'personal'
        ? `Ruang Personal ${firstName}`
        : `Rumah Keluarga ${firstName}`
    );
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (spaceMode === 'create') {
        await createHousehold(
          householdName.trim() || `Rumah Keluarga ${firstName}`
        );
        setJustCreatedHousehold(true);
      } else {
        await joinHousehold(inviteCode);
        router.replace('/');
      }
    } catch {
      // Error sudah ditampilkan via toast
    } finally {
      setIsSubmitting(false);
    }
  };

  const togglePreset = (presetId: string) => {
    setSelectedPresetIds((prev) =>
      prev.includes(presetId)
        ? prev.filter((id) => id !== presetId)
        : [...prev, presetId]
    );
  };

  const handleStep2Submit = async () => {
    setIsSubmitting(true);
    try {
      const chosen = QUICK_ASSET_PRESETS.filter((p) =>
        selectedPresetIds.includes(p.id)
      );
      for (const preset of chosen) {
        await createAssetWithSchedules(
          buildPresetAsset(preset),
          buildPresetSchedules(preset),
          { silent: true }
        );
      }
      if (chosen.length > 0) {
        showToast(
          `${chosen.length} aset awal beserta jadwal rutinnya siap dipantau!`
        );
      }
      router.replace('/');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-10">
      {/* Baris Atas */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="text-base font-extrabold text-slate-900">
              Jaga Barang
            </div>
            <div className="text-xs text-slate-500">
              Halo, {currentUser?.name}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </button>
      </div>

      {/* Indikator Langkah */}
      <div className="mb-5 flex items-center gap-2 text-xs font-bold">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
            !showStep2
              ? 'bg-teal-700 text-white'
              : 'bg-teal-100 text-teal-800'
          }`}
        >
          1. Ruang Rumah Tangga
        </span>
        <span className="text-slate-300">→</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
            showStep2
              ? 'bg-teal-700 text-white'
              : 'bg-slate-200/80 text-slate-500'
          }`}
        >
          2. Pilih Template Cepat
        </span>
      </div>

      {/* LANGKAH 1: Buat Ruang Rumah Tangga atau Gabung via Kode Undangan */}
      {!showStep2 ? (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7">
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            Siapkan Ruang Rumah Tangga
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Buat ruang baru untuk rumah sendiri/keluarga, atau bergabung ke ruang
            yang sudah ada dengan kode undangan.
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSpaceMode('create')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                spaceMode === 'create'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Home className="h-4 w-4" />
              Buat Ruang Baru
            </button>
            <button
              type="button"
              onClick={() => setSpaceMode('join')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                spaceMode === 'join'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Pakai Kode Undangan
            </button>
          </div>

          <form onSubmit={handleStep1Submit} className="mt-5 space-y-4">
            {spaceMode === 'create' ? (
              <>
                {/* Pilihan Keluarga Bersama vs Mode Personal (1 Orang) sesuai PRD 4.1 */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleUsageTypeSwitch('family')}
                    className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                      usageType === 'family'
                        ? 'border-teal-600 bg-teal-50/60'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Users className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Keluarga / Bersama
                      </div>
                      <div className="text-xs text-slate-500">
                        Bisa mengundang hingga 10 orang anggota
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUsageTypeSwitch('personal')}
                    className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                      usageType === 'personal'
                        ? 'border-teal-600 bg-teal-50/60'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <User className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Mode Personal (1 Orang)
                      </div>
                      <div className="text-xs text-slate-500">
                        Untuk pemakaian pribadi sendiri
                      </div>
                    </div>
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nama Ruang Rumah Tangga
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mis. Rumah Keluarga Budi"
                    value={householdName}
                    onChange={(e) => setHouseholdName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Kode Undangan Keluarga
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: JAGA-7K9P"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Minta kode undangan dari pemilik ruang keluarga Anda.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? 'Memproses...'
                  : spaceMode === 'create'
                  ? 'Lanjut Pilih Template Cepat'
                  : 'Gabung ke Ruang Keluarga'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        /* LANGKAH 2: Pilih 1-3 contoh aset dari Template Cepat */
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Pilih Aset Awal dari Template Cepat
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Pilih 1–3 barang yang ada di rumah agar jadwal perawatan rutinnya
                langsung aktif (bisa diubah atau ditambah kapan saja).
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {QUICK_ASSET_PRESETS.map((preset) => {
              const checked = selectedPresetIds.includes(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => togglePreset(preset.id)}
                  className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    checked
                      ? 'border-teal-600 bg-teal-50/60 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      checked
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <AssetCategoryIcon
                      category={preset.category}
                      subCategory={preset.subCategory}
                      name={preset.defaultName}
                      className="h-5 w-5"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {preset.defaultName}
                      </span>
                      {checked && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <span className="mt-0.5 inline-block text-[11px] font-semibold text-teal-800">
                      {preset.badgeLabel}
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {preset.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => router.replace('/')}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:text-sm"
            >
              Lewati ke Beranda
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleStep2Submit}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? 'Menyiapkan...'
                  : selectedPresetIds.length > 0
                  ? `Aktifkan ${selectedPresetIds.length} Aset & Masuk Beranda`
                  : 'Masuk ke Beranda'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MulaiPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <MulaiContent />
    </Suspense>
  );
}
