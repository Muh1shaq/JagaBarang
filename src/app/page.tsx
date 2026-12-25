'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Clock,
  MessageCircle,
  Package,
  Plus,
  Receipt,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import {
  formatBulanTahunIndo,
  formatRupiah,
  formatTanggalIndo,
  getTodayIso,
} from '@/lib/format';
import {
  buildWhatsAppUrgentListUrl,
  getMonthCostEstimate,
  getScheduleStatus,
  sortSchedulesByPriority,
} from '@/lib/maintenance';
import { ScheduleCard } from '@/components/ScheduleCard';
import { AssetCategoryIcon, WarrantyBadge } from '@/components/StatusBadge';
import { REMINDER_LABELS } from '@/lib/reminders';

type QuickFilter = 'all' | 'home' | 'vehicle' | 'urgent';

export default function DashboardPage() {
  const {
    household,
    assets,
    allAssets,
    schedules,
    activeSchedules,
    logs,
    reminders,
    resolveUserName,
    openReminderPanel,
    openCompleteModal,
    openQuickTemplateModal,
    openAddAssetModal,
  } = useJagaBarang();

  const [activeFilter, setActiveFilter] = useState<QuickFilter>('all');
  const todayIso = getTodayIso();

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

  const urgentSchedules = useMemo(
    () =>
      sortedSchedules.filter((sch) => {
        const st = getScheduleStatus(sch.nextDueDate, todayIso);
        return st.urgency === 'overdue' || st.urgency === 'due_soon';
      }),
    [sortedSchedules, todayIso]
  );

  const kpi = useMemo(() => {
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const sch of sortedSchedules) {
      const status = getScheduleStatus(sch.nextDueDate, todayIso);
      if (status.urgency === 'overdue') overdueCount++;
      else if (status.urgency === 'due_soon') dueSoonCount++;
    }

    const homeAssets = assets.filter((a) => a.category === 'home').length;
    const vehicleAssets = assets.filter((a) => a.category === 'vehicle').length;
    const monthEstimate = getMonthCostEstimate(logs, sortedSchedules, todayIso);

    return {
      overdueCount,
      dueSoonCount,
      totalAssets: assets.length,
      homeAssets,
      vehicleAssets,
      monthEstimate,
    };
  }, [sortedSchedules, assets, logs, todayIso]);

  const filteredSchedules = useMemo(() => {
    return sortedSchedules.filter((sch) => {
      const asset = assetMap.get(sch.assetId);
      if (activeFilter === 'home') return asset?.category === 'home';
      if (activeFilter === 'vehicle') return asset?.category === 'vehicle';
      if (activeFilter === 'urgent') {
        const st = getScheduleStatus(sch.nextDueDate, todayIso);
        return st.urgency === 'overdue' || st.urgency === 'due_soon';
      }
      return true;
    });
  }, [sortedSchedules, activeFilter, assetMap, todayIso]);

  const urgentWaUrl = useMemo(() => {
    if (urgentSchedules.length === 0) return null;
    return buildWhatsAppUrgentListUrl(
      urgentSchedules.map((schedule) => ({
        schedule,
        asset: assetMap.get(schedule.assetId),
      })),
      household.name
    );
  }, [urgentSchedules, assetMap, household.name]);

  const recentLogs = useMemo(() => {
    return [...logs]
      .sort((a, b) => b.completedDate.localeCompare(a.completedDate))
      .slice(0, 3);
  }, [logs]);

  return (
    <div className="space-y-7">
      {/* Header Sambutan */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Ringkasan Hari Ini • {formatTanggalIndo(todayIso)}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {household.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau jadwal perawatan rumah & kendaraan agar tetap awet dan bebas
            denda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openQuickTemplateModal}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 sm:flex-initial sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-teal-700" />
            Template Cepat
          </button>
          <button
            type="button"
            onClick={openAddAssetModal}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:flex-initial sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            Tambah Aset
          </button>
        </div>
      </section>

      {/* Banner Pengingat Aktif (H-7, H-3, Hari-H, Terlambat — PRD 4.6) */}
      {reminders.length > 0 && (
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <BellRing className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-950 sm:text-sm">
                <span>{reminders.length} Pengingat Perawatan Aktif</span>
                <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  {REMINDER_LABELS[reminders[0].milestone]}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-amber-900/90">
                Termasuk <strong>{reminders[0].schedule.title}</strong>
                {reminders[0].asset ? ` (${reminders[0].asset.name})` : ''}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openReminderPanel}
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100/50"
            >
              Lihat Pengingat
            </button>
            {urgentWaUrl && (
              <a
                href={urgentWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Bagikan Daftar Mendesak ke WA
              </a>
            )}
          </div>
        </section>
      )}

      {/* 4 Kartu KPI Ringkasan Status (PRD 4.4) */}
      <section
        aria-label="Ringkasan Status Perawatan"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        {/* KPI 1: Terlambat (Merah) */}
        <button
          type="button"
          onClick={() => setActiveFilter('urgent')}
          className="group rounded-2xl border border-rose-200/90 bg-white p-4 text-left shadow-sm transition hover:border-rose-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">
              Terlambat
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700 sm:text-3xl">
            {kpi.overdueCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
            {kpi.overdueCount > 0
              ? 'Lewat tanggal jatuh tempo'
              : 'Tidak ada yang terlewat'}
          </p>
        </button>

        {/* KPI 2: Segera H-7 (Kuning/Amber) */}
        <button
          type="button"
          onClick={() => setActiveFilter('urgent')}
          className="group rounded-2xl border border-amber-200/90 bg-white p-4 text-left shadow-sm transition hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800">
              Segera (H-7)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700 sm:text-3xl">
            {kpi.dueSoonCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
            Jatuh tempo ≤ 7 hari
          </p>
        </button>

        {/* KPI 3: Total Aset Terdaftar */}
        <Link
          href="/aset"
          className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition hover:border-teal-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Total Aset
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {kpi.totalAssets}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
            {kpi.homeAssets} Rumah • {kpi.vehicleAssets} Kendaraan
          </p>
        </Link>

        {/* KPI 4: Estimasi Total Biaya Perawatan Bulan Ini (PRD 4.4) */}
        <Link
          href="/jadwal?tab=riwayat"
          className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition hover:border-teal-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">
              Est. Biaya Bulan Ini
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 truncate text-lg font-extrabold text-slate-900 sm:text-2xl">
            {formatRupiah(kpi.monthEstimate.total)}
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs">
            {kpi.monthEstimate.projected > 0
              ? `Terpakai ${formatRupiah(kpi.monthEstimate.spent)} + jadwal`
              : formatBulanTahunIndo(todayIso)}
          </p>
        </Link>
      </section>

      {/* Daftar Jadwal Mendatang / Prioritas */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Daftar Perawatan Prioritas
            </h2>
            <p className="text-xs text-slate-500">
              Diurutkan otomatis dari yang paling mendesak (Terlambat → Segera →
              Aman)
            </p>
          </div>

          {/* Filter Cepat: Semua, Mendesak, Rumah, Kendaraan */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                {
                  id: 'all',
                  label: 'Semua',
                  count: sortedSchedules.length,
                },
                {
                  id: 'urgent',
                  label: 'Mendesak',
                  count: kpi.overdueCount + kpi.dueSoonCount,
                },
                {
                  id: 'home',
                  label: 'Rumah',
                  count: sortedSchedules.filter(
                    (s) => assetMap.get(s.assetId)?.category === 'home'
                  ).length,
                },
                {
                  id: 'vehicle',
                  label: 'Kendaraan',
                  count: sortedSchedules.filter(
                    (s) => assetMap.get(s.assetId)?.category === 'vehicle'
                  ).length,
                },
              ] as const
            ).map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredSchedules.length > 0 ? (
          <div className="space-y-3">
            {filteredSchedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                asset={assetMap.get(schedule.assetId)}
                householdName={household.name}
                onComplete={openCompleteModal}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <Wrench className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900">
              {activeFilter === 'urgent'
                ? 'Tidak ada jadwal yang mendesak!'
                : 'Belum ada jadwal perawatan pada kategori ini'}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
              {activeFilter === 'urgent'
                ? 'Seluruh aset rumah dan kendaraan Anda berada dalam status Aman.'
                : 'Gunakan Template Cepat untuk menambahkan aset populer beserta pengingat servisnya hanya dalam 1 klik.'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {activeFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Lihat Semua Jadwal
                </button>
              ) : null}
              <button
                type="button"
                onClick={openQuickTemplateModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
              >
                <Sparkles className="h-4 w-4" />
                Tambah dari Template Cepat
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Panel Bawah: Sekilas Aset & Riwayat Servis Terakhir */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Sekilas Aset */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Aset Rumah & Kendaraan
              </h2>
              <p className="text-xs text-slate-500">
                Pantau masa garansi dan detail barang
              </p>
            </div>
            <Link
              href="/aset"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Semua Aset <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {assets.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {assets.slice(0, 4).map((asset) => (
                <Link
                  key={asset.id}
                  href={`/aset/${asset.id}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-90"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        asset.category === 'home'
                          ? 'bg-teal-50 text-teal-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <AssetCategoryIcon
                        category={asset.category}
                        subCategory={asset.subCategory}
                        name={asset.name}
                        className="h-5 w-5"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {asset.name}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {asset.locationOrPlate || asset.subCategory}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <WarrantyBadge warrantyExpiry={asset.warrantyExpiry} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Belum ada aset tercatat. Tambahkan aset dari Template Cepat.
            </p>
          )}
        </div>

        {/* Sekilas Riwayat Servis Terakhir */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Catatan Servis Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                Histori pengerjaan & pengeluaran keluarga
              </p>
            </div>
            <Link
              href="/jadwal?tab=riwayat"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Semua Riwayat <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentLogs.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {recentLogs.map((log) => {
                const asset = allAssetMap.get(log.assetId);
                const sch = schedules.find((s) => s.id === log.scheduleId);
                return (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">
                        {sch?.title || 'Perawatan Rutin'}{' '}
                        {asset ? `— ${asset.name}` : ''}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {formatTanggalIndo(log.completedDate)} • Oleh{' '}
                        {resolveUserName(log.completedBy)}
                        {log.vendorName ? ` (${log.vendorName})` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                      {formatRupiah(log.costIdr)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Belum ada riwayat perawatan yang diselesaikan.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
