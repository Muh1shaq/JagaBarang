'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bike,
  CalendarClock,
  Eye,
  History,
  Home,
  MessageCircle,
  Plus,
  Receipt,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { AssetCategory, IntervalUnit, ScheduleUrgency } from '@/types';
import {
  formatRupiah,
  formatTanggalIndo,
  getTodayIso,
} from '@/lib/format';
import {
  buildWhatsAppUrgentListUrl,
  calculateNextDueDate,
  getCurrentMonthCost,
  getScheduleStatus,
  sortSchedulesByPriority,
} from '@/lib/maintenance';
import { ScheduleCard } from '@/components/ScheduleCard';
import { AssetCategoryIcon } from '@/components/StatusBadge';
import { ImagePreviewModal } from '@/components/ImagePreviewModal';

type StatusFilter = 'all' | ScheduleUrgency;

function JadwalContent() {
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get('tab') === 'riwayat' ? 'riwayat' : 'jadwal';

  const {
    household,
    assets,
    allAssets,
    schedules,
    activeSchedules,
    logs,
    resolveUserName,
    openCompleteModal,
    openQuickTemplateModal,
    addSchedule,
    deleteSchedule,
  } = useJagaBarang();

  const [activeTab, setActiveTab] = useState<'jadwal' | 'riwayat'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssetCategory>(
    'all'
  );

  // State tambah jadwal cepat di halaman /jadwal
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newIntervalVal, setNewIntervalVal] = useState(3);
  const [newIntervalUnit, setNewIntervalUnit] =
    useState<IntervalUnit>('months');
  const [newNextDue, setNewNextDue] = useState(() =>
    calculateNextDueDate(getTodayIso(), 3, 'months')
  );

  // Filter untuk tab riwayat
  const [logCategoryFilter, setLogCategoryFilter] = useState<
    'all' | AssetCategory
  >('all');
  const [logSearch, setLogSearch] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState<{
    url: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'riwayat') setActiveTab('riwayat');
    else if (tabParam === 'jadwal') setActiveTab('jadwal');
  }, [searchParams]);

  useEffect(() => {
    if (!selectedAssetId && assets.length > 0) {
      setSelectedAssetId(assets[0].id);
    }
  }, [assets, selectedAssetId]);

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets]
  );

  const allAssetMap = useMemo(
    () => new Map(allAssets.map((a) => [a.id, a])),
    [allAssets]
  );

  const sortedSchedules = useMemo(
    () => sortSchedulesByPriority(activeSchedules),
    [activeSchedules]
  );

  const urgentWaUrl = useMemo(() => {
    const today = getTodayIso();
    const urgent = sortedSchedules.filter(
      (s) => getScheduleStatus(s.nextDueDate, today).urgency !== 'safe'
    );
    if (urgent.length === 0) return null;
    return buildWhatsAppUrgentListUrl(
      urgent.map((schedule) => ({
        schedule,
        asset: assetMap.get(schedule.assetId),
      })),
      household.name
    );
  }, [sortedSchedules, assetMap, household.name]);

  const statusCounts = useMemo(() => {
    const today = getTodayIso();
    let overdue = 0;
    let due_soon = 0;
    let safe = 0;
    for (const sch of sortedSchedules) {
      const st = getScheduleStatus(sch.nextDueDate, today);
      if (st.urgency === 'overdue') overdue++;
      else if (st.urgency === 'due_soon') due_soon++;
      else safe++;
    }
    return {
      all: sortedSchedules.length,
      overdue,
      due_soon,
      safe,
    };
  }, [sortedSchedules]);

  const filteredSchedules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const today = getTodayIso();

    return sortedSchedules.filter((sch) => {
      const asset = assetMap.get(sch.assetId);
      if (categoryFilter !== 'all' && asset?.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all') {
        const st = getScheduleStatus(sch.nextDueDate, today);
        if (st.urgency !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        sch.title.toLowerCase().includes(q) ||
        (asset?.name.toLowerCase().includes(q) ?? false) ||
        (asset?.locationOrPlate.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sortedSchedules, assetMap, categoryFilter, statusFilter, searchQuery]);

  // Ringkasan Pengeluaran Rumah vs Kendaraan (termasuk aset yang diarsipkan)
  const expenseSummary = useMemo(() => {
    let homeTotal = 0;
    let homeCount = 0;
    let vehicleTotal = 0;
    let vehicleCount = 0;

    for (const log of logs) {
      const asset = allAssetMap.get(log.assetId);
      const cost = Number(log.costIdr) || 0;
      if (asset?.category === 'vehicle') {
        vehicleTotal += cost;
        vehicleCount++;
      } else {
        homeTotal += cost;
        homeCount++;
      }
    }

    const grandTotal = homeTotal + vehicleTotal;
    const homePct =
      grandTotal > 0 ? Math.round((homeTotal / grandTotal) * 100) : 50;
    const vehiclePct = grandTotal > 0 ? 100 - homePct : 50;
    const thisMonthTotal = getCurrentMonthCost(logs);

    return {
      homeTotal,
      homeCount,
      vehicleTotal,
      vehicleCount,
      grandTotal,
      homePct,
      vehiclePct,
      thisMonthTotal,
    };
  }, [logs, allAssetMap]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => b.completedDate.localeCompare(a.completedDate))
      .filter((log) => {
        const asset = allAssetMap.get(log.assetId);
        const sch = schedules.find((s) => s.id === log.scheduleId);
        const userName = resolveUserName(log.completedBy);
        if (
          logCategoryFilter !== 'all' &&
          asset?.category !== logCategoryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          (asset?.name.toLowerCase().includes(q) ?? false) ||
          (sch?.title.toLowerCase().includes(q) ?? false) ||
          (log.vendorName?.toLowerCase().includes(q) ?? false) ||
          (log.notes?.toLowerCase().includes(q) ?? false) ||
          userName.toLowerCase().includes(q)
        );
      });
  }, [logs, allAssetMap, schedules, logCategoryFilter, logSearch, resolveUserName]);

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssetId || !newTitle.trim()) return;
    await addSchedule(selectedAssetId, {
      title: newTitle.trim(),
      intervalValue: Math.max(1, Number(newIntervalVal) || 1),
      intervalUnit: newIntervalUnit,
      nextDueDate: newNextDue || getTodayIso(),
      reminderDaysBefore: 7,
      isActive: true,
    });
    setNewTitle('');
    setIsAddFormOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Jadwal & Riwayat Servis
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola seluruh pengingat perawatan rutin dan lacak pengeluaran rumah
            vs kendaraan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {urgentWaUrl && activeTab === 'jadwal' && (
            <a
              href={urgentWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:text-sm"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              Bagikan Mendesak ke WA
            </a>
          )}

          {assets.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab('jadwal');
                setIsAddFormOpen((prev) => !prev);
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:flex-initial sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Jadwal
            </button>
          ) : (
            <button
              type="button"
              onClick={openQuickTemplateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 sm:text-sm"
            >
              <Sparkles className="h-4 w-4" />
              Template Cepat
            </button>
          )}
        </div>
      </div>

      {/* Tab Utama: Jadwal Rutin vs Riwayat & Pengeluaran */}
      <div className="flex overflow-x-auto border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('jadwal')}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-3 pr-4 text-xs font-bold transition sm:gap-2 sm:pr-5 sm:text-sm ${
            activeTab === 'jadwal'
              ? 'border-teal-700 text-teal-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          <span>Jadwal Rutin</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
            {sortedSchedules.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-4 pb-3 text-xs font-bold transition sm:gap-2 sm:px-5 sm:text-sm ${
            activeTab === 'riwayat'
              ? 'border-teal-700 text-teal-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Riwayat & Pengeluaran</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
            {logs.length}
          </span>
        </button>
      </div>

      {/* TAB 1: JADWAL RUTIN */}
      {activeTab === 'jadwal' && (
        <div className="space-y-4">
          {isAddFormOpen && assets.length > 0 && (
            <form
              onSubmit={handleCreateSchedule}
              className="space-y-4 rounded-2xl border-2 border-teal-600/80 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Tambah Jadwal Perawatan Rutin
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAddFormOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Tutup
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pilih Aset
                  </label>
                  <select
                    value={selectedAssetId}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.category === 'home' ? 'Rumah' : 'Kendaraan'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Judul Perawatan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mis. Cuci AC / Ganti Oli"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Interval
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      required
                      value={newIntervalVal}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        setNewIntervalVal(val);
                        setNewNextDue(
                          calculateNextDueDate(
                            getTodayIso(),
                            val,
                            newIntervalUnit
                          )
                        );
                      }}
                      className="w-16 rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <select
                      value={newIntervalUnit}
                      onChange={(e) => {
                        const unit = e.target.value as IntervalUnit;
                        setNewIntervalUnit(unit);
                        setNewNextDue(
                          calculateNextDueDate(
                            getTodayIso(),
                            newIntervalVal,
                            unit
                          )
                        );
                      }}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="days">Hari</option>
                      <option value="weeks">Minggu</option>
                      <option value="months">Bulan</option>
                      <option value="years">Tahun</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    required
                    value={newNextDue}
                    onChange={(e) => setNewNextDue(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddFormOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          )}

          {/* Baris Pencarian & Filter */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari tugas perawatan, nama aset, ruangan, atau plat..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="inline-flex self-start rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: 'Semua Kategori' },
                    { id: 'home', label: 'Rumah' },
                    { id: 'vehicle', label: 'Kendaraan' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      categoryFilter === cat.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Status Urgensi */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'all',
                    label: 'Semua Status',
                    activeClass: 'bg-slate-900 text-white',
                  },
                  {
                    id: 'overdue',
                    label: 'Terlambat',
                    activeClass: 'bg-rose-600 text-white',
                  },
                  {
                    id: 'due_soon',
                    label: 'Segera (H-7)',
                    activeClass: 'bg-amber-500 text-white',
                  },
                  {
                    id: 'safe',
                    label: 'Aman',
                    activeClass: 'bg-emerald-600 text-white',
                  },
                ] as const
              ).map((st) => {
                const active = statusFilter === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? st.activeClass
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        active
                          ? 'bg-white/25 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {statusCounts[st.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daftar Jadwal */}
          {filteredSchedules.length > 0 ? (
            <div className="space-y-3">
              {filteredSchedules.map((schedule) => (
                <ScheduleCard
                  key={schedule.id}
                  schedule={schedule}
                  asset={assetMap.get(schedule.assetId)}
                  householdName={household.name}
                  onComplete={openCompleteModal}
                  onDelete={(target) => deleteSchedule(target.id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-bold text-slate-900">
                Tidak ada jadwal yang cocok dengan filter
              </p>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Ubah filter status/pencarian atau tambahkan aset baru dari
                Template Cepat.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setCategoryFilter('all');
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={openQuickTemplateModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Sparkles className="h-4 w-4" />
                  Template Cepat
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RIWAYAT & PENGELUARAN */}
      {activeTab === 'riwayat' && (
        <div className="space-y-5">
          {/* Kartu Ringkasan Pengeluaran Rumah vs Kendaraan */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Total Seluruh Riwayat
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Receipt className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatRupiah(expenseSummary.grandTotal)}
              </div>
              <p className="mt-1 text-xs text-teal-700">
                Terpakai bulan ini:{' '}
                <strong>{formatRupiah(expenseSummary.thisMonthTotal)}</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-teal-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-teal-800">
                  Perawatan Rumah
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Home className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-teal-900">
                {formatRupiah(expenseSummary.homeTotal)}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {expenseSummary.homeCount}x pengerjaan ({expenseSummary.homePct}
                %)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Perawatan Kendaraan
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Bike className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatRupiah(expenseSummary.vehicleTotal)}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {expenseSummary.vehicleCount}x pengerjaan (
                {expenseSummary.vehiclePct}%)
              </p>
            </div>
          </div>

          {expenseSummary.grandTotal > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                <span className="text-teal-700">
                  Rumah ({expenseSummary.homePct}%)
                </span>
                <span className="text-slate-700">
                  Kendaraan ({expenseSummary.vehiclePct}%)
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: `${expenseSummary.homePct}%` }}
                  className="bg-teal-600 transition-all"
                />
                <div
                  style={{ width: `${expenseSummary.vehiclePct}%` }}
                  className="bg-slate-700 transition-all"
                />
              </div>
            </div>
          )}

          {/* Filter & Pencarian Riwayat */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1">
              {(
                [
                  { id: 'all', label: 'Semua Riwayat' },
                  { id: 'home', label: 'Rumah' },
                  { id: 'vehicle', label: 'Kendaraan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLogCategoryFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    logCategoryFilter === tab.id
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cari riwayat, bengkel, catatan..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Daftar Riwayat Servis */}
          {filteredLogs.length > 0 ? (
            <div className="space-y-3">
              {filteredLogs.map((log) => {
                const asset = allAssetMap.get(log.assetId);
                const sch = schedules.find((s) => s.id === log.scheduleId);
                return (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition hover:border-slate-300 sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {formatTanggalIndo(log.completedDate)}
                          </span>
                          {asset && (
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                asset.category === 'home'
                                  ? 'bg-teal-50 text-teal-700'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {asset.category === 'home'
                                ? 'Rumah'
                                : 'Kendaraan'}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            {resolveUserName(log.completedBy)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {sch?.title || 'Perawatan Rutin'}
                          </h3>
                          {asset && (
                            <Link
                              href={`/aset/${asset.id}`}
                              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
                            >
                              <span>•</span>
                              <AssetCategoryIcon
                                category={asset.category}
                                subCategory={asset.subCategory}
                                name={asset.name}
                                className="h-3.5 w-3.5"
                              />
                              <span>{asset.name}</span>
                            </Link>
                          )}
                        </div>

                        {log.vendorName && (
                          <p className="text-xs font-medium text-slate-700">
                            Bengkel / Teknisi:{' '}
                            <span className="text-teal-800">
                              {log.vendorName}
                            </span>
                          </p>
                        )}

                        {log.notes && (
                          <p className="text-xs leading-relaxed text-slate-600">
                            {log.notes}
                          </p>
                        )}

                        {log.receiptUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewReceipt({
                                url: log.receiptUrl!,
                                title: `Nota Servis — ${
                                  sch?.title || 'Perawatan'
                                } (${formatTanggalIndo(log.completedDate)})`,
                              })
                            }
                            className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5 text-teal-700" />
                            Lihat Foto Nota
                          </button>
                        )}
                      </div>

                      <div className="shrink-0">
                        <span className="inline-block rounded-xl bg-slate-900 px-3.5 py-1.5 text-sm font-bold text-white">
                          {formatRupiah(log.costIdr)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-base font-bold text-slate-900">
                Belum ada riwayat pengeluaran yang cocok
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Setiap kali Anda menekan &ldquo;Tandai Selesai&rdquo; pada
                jadwal perawatan, riwayat dan biayanya tercatat otomatis di
                sini.
              </p>
            </div>
          )}
        </div>
      )}

      <ImagePreviewModal
        imageUrl={previewReceipt?.url || null}
        title={previewReceipt?.title}
        onClose={() => setPreviewReceipt(null)}
      />
    </div>
  );
}

export default function JadwalPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat jadwal perawatan...
        </div>
      }
    >
      <JadwalContent />
    </Suspense>
  );
}
