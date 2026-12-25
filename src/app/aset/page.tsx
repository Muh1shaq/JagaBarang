'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bike,
  Gauge,
  Home,
  MapPin,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { AssetCategory } from '@/types';
import { formatAngka } from '@/lib/format';
import { sortSchedulesByPriority } from '@/lib/maintenance';
import {
  AssetCategoryIcon,
  ScheduleStatusBadge,
  WarrantyBadge,
} from '@/components/StatusBadge';

export default function AssetsListPage() {
  const {
    assets,
    schedules,
    openAddAssetModal,
    openEditAssetModal,
    openQuickTemplateModal,
  } = useJagaBarang();

  const [categoryTab, setCategoryTab] = useState<'all' | AssetCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      if (categoryTab !== 'all' && asset.category !== categoryTab) {
        return false;
      }
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.brandModel.toLowerCase().includes(q) ||
        asset.locationOrPlate.toLowerCase().includes(q) ||
        asset.subCategory.toLowerCase().includes(q)
      );
    });
  }, [assets, categoryTab, searchQuery]);

  const counts = useMemo(
    () => ({
      all: assets.length,
      home: assets.filter((a) => a.category === 'home').length,
      vehicle: assets.filter((a) => a.category === 'vehicle').length,
    }),
    [assets]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Daftar Aset
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Simpan info perangkat rumah, kendaraan, masa garansi, dan jadwal
            perawatannya di satu tempat.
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
      </div>

      {/* Tab Kategori & Pencarian */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {(
            [
              { id: 'all', label: 'Semua', icon: Package },
              { id: 'home', label: 'Rumah', icon: Home },
              { id: 'vehicle', label: 'Kendaraan', icon: Bike },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = categoryTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari aset, ruangan, atau plat..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      </div>

      {/* Grid Daftar Aset */}
      {filteredAssets.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => {
            const assetSchedules = sortSchedulesByPriority(
              schedules.filter((s) => s.assetId === asset.id && s.isActive)
            );
            const nextSchedule = assetSchedules[0];

            return (
              <div
                key={asset.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:border-teal-300 hover:shadow-md"
              >
                <div>
                  {/* Foto Aset jika ada */}
                  {asset.imageUrl && (
                    <Link href={`/aset/${asset.id}`} className="block">
                      <img
                        src={asset.imageUrl}
                        alt={asset.name}
                        className="h-36 w-full object-cover"
                      />
                    </Link>
                  )}

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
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
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {asset.category === 'home' ? 'Rumah' : 'Kendaraan'}{' '}
                            • {asset.subCategory}
                          </span>
                          <Link
                            href={`/aset/${asset.id}`}
                            className="block text-base font-bold text-slate-900 group-hover:text-teal-700"
                          >
                            {asset.name}
                          </Link>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditAssetModal(asset)}
                        title="Ubah data aset"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>

                    {asset.brandModel && (
                      <p className="mt-2 truncate text-xs text-slate-500">
                        {asset.brandModel}
                      </p>
                    )}

                    {/* Info Lokasi / Plat / Odometer */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {asset.locationOrPlate && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {asset.locationOrPlate}
                        </span>
                      )}

                      {asset.category === 'vehicle' &&
                        typeof asset.odometerKm === 'number' && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            <Gauge className="h-3.5 w-3.5 text-slate-400" />
                            {formatAngka(asset.odometerKm)} km
                          </span>
                        )}
                    </div>

                    {/* Badge Garansi */}
                    <div className="mt-3">
                      <WarrantyBadge warrantyExpiry={asset.warrantyExpiry} />
                    </div>

                    {/* Jadwal Terdekat */}
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                      {nextSchedule ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Jadwal Terdekat ({assetSchedules.length} rutin)
                            </span>
                          </div>
                          <div className="truncate text-xs font-bold text-slate-800">
                            {nextSchedule.title}
                          </div>
                          <ScheduleStatusBadge
                            nextDueDate={nextSchedule.nextDueDate}
                            size="sm"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Belum ada jadwal perawatan aktif
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Kartu */}
                <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-3">
                  <Link
                    href={`/aset/${asset.id}`}
                    className="inline-flex w-full items-center justify-between text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    <span>Lihat Detail, Jadwal & Riwayat Servis</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Package className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            {searchQuery
              ? 'Aset tidak ditemukan'
              : 'Belum ada aset di kategori ini'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
            {searchQuery
              ? 'Coba kata kunci lain atau ubah filter kategori di atas.'
              : 'Mulai dalam hitungan detik menggunakan Template Cepat atau tambahkan detail aset secara manual.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={openQuickTemplateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
            >
              <Sparkles className="h-4 w-4" />
              Tambah dari Template Cepat
            </button>
            <button
              type="button"
              onClick={openAddAssetModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" />
              Tambah Aset Manual
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
