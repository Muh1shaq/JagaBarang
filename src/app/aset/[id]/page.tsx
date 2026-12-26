'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  Camera,
  Eye,
  FileCheck2,
  FileText,
  Gauge,
  History,
  MapPin,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { IntervalUnit } from '@/types';
import { getTemplatesForAsset, isMotorVehicle } from '@/data/templates';
import {
  formatAngka,
  formatInterval,
  formatRupiah,
  formatTanggalIndo,
  getTodayIso,
} from '@/lib/format';
import {
  calculateNextDueDate,
  findTaxSchedule,
  getWarrantyStatus,
  sortSchedulesByPriority,
} from '@/lib/maintenance';
import { ScheduleCard } from '@/components/ScheduleCard';
import { ArchivedBadge,
  AssetCategoryIcon,
  ScheduleStatusBadge,
  WarrantyBadge,
} from '@/components/StatusBadge';
import { isPdfDocumentUrl } from '@/lib/security/fileSecurity';
import { ImagePreviewModal } from '@/components/ImagePreviewModal';

export default function AssetDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const assetId = params?.id;

  const {
    household,
    allAssets,
    schedules,
    logs,
    resolveUserName,
    openEditAssetModal,
    openCompleteModal,
    setAssetArchived,
    deleteAsset,
    addSchedule,
    deleteSchedule,
  } = useJagaBarang();

  const [activeTab, setActiveTab] = useState<'jadwal' | 'riwayat'>('jadwal');
  const [isAddScheduleOpen, setIsAddScheduleOpen] = useState(false);
  const [confirmDeleteAsset, setConfirmDeleteAsset] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
  } | null>(null);

  // Form Jadwal Kustom
  const [schTitle, setSchTitle] = useState('');
  const [schIntervalVal, setSchIntervalVal] = useState(3);
  const [schIntervalUnit, setSchIntervalUnit] =
    useState<IntervalUnit>('months');
  const [schNextDue, setSchNextDue] = useState(() =>
    calculateNextDueDate(getTodayIso(), 3, 'months')
  );
  const [schReminderDays, setSchReminderDays] = useState(7);

  const asset = useMemo(
    () => allAssets.find((a) => a.id === assetId),
    [allAssets, assetId]
  );

  const assetSchedules = useMemo(() => {
    if (!asset) return [];
    return sortSchedulesByPriority(
      schedules.filter((s) => s.assetId === asset.id)
    );
  }, [schedules, asset]);

  const assetLogs = useMemo(() => {
    if (!asset) return [];
    return [...logs]
      .filter((l) => l.assetId === asset.id)
      .sort((a, b) => b.completedDate.localeCompare(a.completedDate));
  }, [logs, asset]);

  const cumulativeCost = useMemo(
    () => assetLogs.reduce((acc, item) => acc + (Number(item.costIdr) || 0), 0),
    [assetLogs]
  );

  if (!asset) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          Aset tidak ditemukan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Aset ini mungkin sudah dihapus atau tautannya tidak valid.
        </p>
        <Link
          href="/aset"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog Aset
        </Link>
      </div>
    );
  }

  const warrantyInfo = getWarrantyStatus(asset.warrantyExpiry);
  const categoryTemplates = getTemplatesForAsset(
    asset.category,
    asset.subCategory
  );
  const isMotor = asset.category === 'vehicle' && isMotorVehicle(asset.subCategory);
  const annualTax = isMotor
    ? findTaxSchedule(schedules, asset.id, 'annual')
    : undefined;
  const fiveYearTax = isMotor
    ? findTaxSchedule(schedules, asset.id, 'five')
    : undefined;

  const applyTemplateToCustomForm = (
    title: string,
    val: number,
    unit: IntervalUnit,
    remDays: number
  ) => {
    setSchTitle(title);
    setSchIntervalVal(val);
    setSchIntervalUnit(unit);
    setSchNextDue(calculateNextDueDate(getTodayIso(), val, unit));
    setSchReminderDays(remDays);
  };

  const handleAddCustomSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schTitle.trim()) return;
    await addSchedule(asset.id, {
      title: schTitle.trim(),
      intervalValue: Math.max(1, Number(schIntervalVal) || 1),
      intervalUnit: schIntervalUnit,
      nextDueDate: schNextDue || getTodayIso(),
      reminderDaysBefore: Math.max(0, Number(schReminderDays) || 7),
      isActive: true,
    });
    setSchTitle('');
    setIsAddScheduleOpen(false);
  };

  const handleConfirmDeleteAsset = async () => {
    await deleteAsset(asset.id);
    router.push('/aset');
  };

  return (
    <div className="space-y-6">
      {/* Navigasi Kembali & Aksi Aset (Ubah, Arsipkan, Hapus — PRD 4.2) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/aset"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-teal-700 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Katalog Aset
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openEditAssetModal(asset)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Ubah
          </button>
          <button
            type="button"
            onClick={() => setAssetArchived(asset.id, !asset.isArchived)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            {asset.isArchived ? (
              <>
                <ArchiveRestore className="h-3.5 w-3.5 text-teal-700" />
                Pulihkan
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" />
                Arsipkan
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteAsset(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        </div>
      </div>

      {/* Banner Status Arsip */}
      {asset.isArchived && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-xs text-slate-700 sm:flex-row sm:items-center">
          <span>
            Aset ini sedang <strong>diarsipkan</strong>. Jadwal perawatannya
            tidak ditampilkan di daftar aktif Beranda.
          </span>
          <button
            type="button"
            onClick={() => setAssetArchived(asset.id, false)}
            className="self-start rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 sm:self-auto"
          >
            Pulihkan Aset
          </button>
        </div>
      )}

      {/* Konfirmasi Hapus Aset */}
      {confirmDeleteAsset && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <h3 className="text-sm font-bold text-rose-900">
            Hapus &ldquo;{asset.name}&rdquo; beserta seluruh jadwal &
            riwayatnya?
          </h3>
          <p className="mt-1 text-xs text-rose-700">
            Jika barang hanya tidak lagi dipakai sementara, Anda dapat memilih{' '}
            <strong>Arsipkan</strong> agar catatan biayanya tetap tersimpan.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmDeleteAsset}
              className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Ya, Hapus Permanen
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteAsset(false)}
              className="rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Kartu Utama Informasi Aset */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
                  asset.category === 'home'
                    ? 'bg-teal-50 text-teal-700'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <AssetCategoryIcon
                  category={asset.category}
                  subCategory={asset.subCategory}
                  name={asset.name}
                  className="h-7 w-7"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {asset.category === 'home' ? 'Rumah' : 'Kendaraan'} •{' '}
                    {asset.subCategory}
                  </span>
                  <WarrantyBadge warrantyExpiry={asset.warrantyExpiry} />
                  {asset.isArchived && <ArchivedBadge />}
                </div>

                <h1 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {asset.name}
                </h1>
                {asset.brandModel && (
                  <p className="mt-0.5 text-sm font-medium text-slate-600">
                    {asset.brandModel}
                    {asset.productionYear ? ` (${asset.productionYear})` : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Thumbnail Foto Aset / Kartu Garansi / PDF */}
            {asset.imageUrl ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewImage({
                    url: asset.imageUrl!,
                    title: `Foto / Dokumen — ${asset.name}`,
                  })
                }
                className="group relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:w-44"
              >
                {isPdfDocumentUrl(asset.imageUrl) ? (
                  <div className="flex flex-col items-center gap-1 text-teal-700">
                    <FileText className="h-8 w-8" />
                    <span className="text-[11px] font-bold">Dokumen PDF</span>
                  </div>
                ) : (
                  <img
                    src={asset.imageUrl}
                    alt={asset.name}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-slate-900/70 py-1 text-[11px] font-semibold text-white">
                  <Eye className="h-3.5 w-3.5" />
                  Lihat Dokumen
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openEditAssetModal(asset)}
                className="inline-flex items-center gap-2 self-start rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-600 transition hover:border-teal-500 hover:text-teal-700"
              >
                <Camera className="h-4 w-4 text-slate-400" />
                Unggah Foto / Kartu Garansi
              </button>
            )}
          </div>

          {/* Grid Metadata */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50/80 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                {asset.category === 'home'
                  ? 'Lokasi Ruangan'
                  : isMotor
                  ? 'Nomor Polisi'
                  : 'Lokasi'}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-800">
                {asset.locationOrPlate || '-'}
              </div>
            </div>

            {asset.category === 'vehicle' ? (
              <div className="rounded-xl bg-slate-50/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Gauge className="h-3.5 w-3.5" />
                  {isMotor ? 'Odometer & Tahun' : 'Tahun Produksi'}
                </div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  {isMotor && typeof asset.odometerKm === 'number'
                    ? `${formatAngka(asset.odometerKm)} km`
                    : asset.productionYear
                    ? `Tahun ${asset.productionYear}`
                    : '-'}
                </div>
                {isMotor && asset.productionYear && (
                  <div className="text-[11px] text-slate-500">
                    Produksi {asset.productionYear}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  Tanggal Pembelian
                </div>
                <div className="mt-1 text-sm font-bold text-slate-800">
                  {formatTanggalIndo(asset.purchaseDate)}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-slate-50/80 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Batas Garansi
              </div>
              <div className="mt-1 text-sm font-bold text-slate-800">
                {asset.warrantyExpiry
                  ? formatTanggalIndo(asset.warrantyExpiry)
                  : '-'}
              </div>
              <div className="text-[11px] text-slate-500">
                {warrantyInfo.detailText}
              </div>
            </div>

            <div className="rounded-xl bg-teal-50/60 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
                <Receipt className="h-3.5 w-3.5" />
                Total Biaya Servis
              </div>
              <div className="mt-1 text-sm font-extrabold text-teal-900">
                {formatRupiah(cumulativeCost)}
              </div>
              <div className="text-[11px] text-teal-700">
                {assetLogs.length}x riwayat servis
              </div>
            </div>
          </div>

          {/* Info Masa Berlaku Pajak STNK Kendaraan Bermotor (PRD 4.2) */}
          {isMotor && (annualTax || fiveYearTax) && (
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <FileCheck2 className="h-3.5 w-3.5 text-teal-700" />
                  Pajak STNK Tahunan:
                </span>
                {annualTax ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {formatTanggalIndo(annualTax.nextDueDate)}
                    </span>
                    <ScheduleStatusBadge
                      nextDueDate={annualTax.nextDueDate}
                      showRelative={false}
                      size="sm"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">Belum diatur</span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <FileCheck2 className="h-3.5 w-3.5 text-teal-700" />
                  Pajak 5 Tahunan / Plat:
                </span>
                {fiveYearTax ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {formatTanggalIndo(fiveYearTax.nextDueDate)}
                    </span>
                    <ScheduleStatusBadge
                      nextDueDate={fiveYearTax.nextDueDate}
                      showRelative={false}
                      size="sm"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">Belum diatur</span>
                )}
              </div>
            </div>
          )}

          {/* Catatan Aset */}
          {asset.notes && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 text-xs text-slate-600">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <p className="leading-relaxed">{asset.notes}</p>
            </div>
          )}
        </div>
      </section>

      {/* Navigasi Tab: Jadwal Perawatan vs Riwayat Servis & Biaya */}
      <div className="flex items-center justify-between overflow-x-auto border-b border-slate-200">
        <div className="flex gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-xs font-bold transition sm:gap-2 sm:text-sm ${
              activeTab === 'jadwal'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Wrench className="h-4 w-4" />
            <span>Jadwal Perawatan</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
              {assetSchedules.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('riwayat')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-xs font-bold transition sm:gap-2 sm:text-sm ${
              activeTab === 'riwayat'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="h-4 w-4" />
            <span>Riwayat Servis & Biaya</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
              {assetLogs.length}
            </span>
          </button>
        </div>
      </div>

      {/* Konten Tab 1: Jadwal Perawatan Aktif */}
      {activeTab === 'jadwal' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 sm:text-sm">
              Kelola jadwal perawatan berkala untuk{' '}
              <strong className="text-slate-800">{asset.name}</strong>
            </p>
            <button
              type="button"
              onClick={() => setIsAddScheduleOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Tambah Jadwal Kustom
            </button>
          </div>

          {/* Form Tambah Jadwal Kustom */}
          {isAddScheduleOpen && (
            <form
              onSubmit={handleAddCustomSchedule}
              className="space-y-4 rounded-2xl border-2 border-teal-600/80 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Tambah Jadwal Perawatan Baru
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddScheduleOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Tutup
                </button>
              </div>

              {/* Pilihan Cepat dari Template */}
              {categoryTemplates.length > 0 && (
                <div>
                  <span className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Isi cepat dari rekomendasi:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {categoryTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          applyTemplateToCustomForm(
                            tpl.title,
                            tpl.intervalValue,
                            tpl.intervalUnit,
                            tpl.reminderDaysBefore
                          )
                        }
                        className="rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-medium text-teal-800 transition hover:bg-teal-100"
                      >
                        + {tpl.title} (
                        {formatInterval(
                          tpl.intervalValue,
                          tpl.intervalUnit
                        ).replace('Setiap ', '')}
                        )
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Tugas Perawatan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mis. Cek Freon / Lumasi Rantai"
                    value={schTitle}
                    onChange={(e) => setSchTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Interval Pengulangan
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={schIntervalVal}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        setSchIntervalVal(val);
                        setSchNextDue(
                          calculateNextDueDate(
                            getTodayIso(),
                            val,
                            schIntervalUnit
                          )
                        );
                      }}
                      className="w-16 rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <select
                      value={schIntervalUnit}
                      onChange={(e) => {
                        const unit = e.target.value as IntervalUnit;
                        setSchIntervalUnit(unit);
                        setSchNextDue(
                          calculateNextDueDate(
                            getTodayIso(),
                            schIntervalVal,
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
                    Jatuh Tempo Berikutnya
                  </label>
                  <input
                    type="date"
                    required
                    value={schNextDue}
                    onChange={(e) => setSchNextDue(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ingatkan Mulai
                  </label>
                  <select
                    value={schReminderDays}
                    onChange={(e) => setSchReminderDays(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value={7}>H-7 (7 hari sebelum)</option>
                    <option value={14}>H-14 (2 minggu sebelum)</option>
                    <option value={30}>H-30 (1 bulan sebelum)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddScheduleOpen(false)}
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

          {assetSchedules.length > 0 ? (
            <div className="space-y-3">
              {assetSchedules.map((sch) => (
                <ScheduleCard
                  key={sch.id}
                  schedule={sch}
                  asset={asset}
                  householdName={household.name}
                  hideAssetLink
                  onComplete={openCompleteModal}
                  onDelete={(target) => deleteSchedule(target.id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Belum ada jadwal perawatan untuk aset ini
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tambahkan jadwal kustom atau pilih rekomendasi perawatan di atas.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Konten Tab 2: Riwayat Servis & Biaya */}
      {activeTab === 'riwayat' && (
        <section className="space-y-4">
          {/* Ringkasan Biaya Kumulatif */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/60 p-5 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-800">
                Total Biaya Kumulatif ({asset.name})
              </span>
              <div className="mt-1 text-2xl font-extrabold text-teal-950">
                {formatRupiah(cumulativeCost)}
              </div>
            </div>
            <div className="text-xs font-medium text-teal-800">
              Tercatat dari <strong>{assetLogs.length}</strong> pengerjaan servis
            </div>
          </div>

          {assetLogs.length > 0 ? (
            <div className="space-y-3">
              {assetLogs.map((log) => {
                const sch = schedules.find((s) => s.id === log.scheduleId);
                return (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {formatTanggalIndo(log.completedDate)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            Oleh {resolveUserName(log.completedBy)}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900">
                          {sch?.title || 'Perawatan Aset'}
                        </h3>

                        {log.vendorName && (
                          <p className="text-xs font-medium text-teal-700">
                            Teknisi / Bengkel: {log.vendorName}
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
                              setPreviewImage({
                                url: log.receiptUrl!,
                                title: `Nota Servis — ${
                                  sch?.title || asset.name
                                } (${formatTanggalIndo(log.completedDate)})`,
                              })
                            }
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Belum ada riwayat servis untuk aset ini
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Klik tombol &ldquo;Tandai Selesai&rdquo; pada salah satu jadwal
                saat perawatan selesai dikerjakan.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Modal Pratinjau Foto Garansi / Nota */}
      <ImagePreviewModal
        imageUrl={previewImage?.url || null}
        title={previewImage?.title}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
