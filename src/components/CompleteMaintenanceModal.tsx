'use client';

import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  Gauge,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import {
  formatInterval,
  formatRupiah,
  formatTanggalIndo,
  getTodayIso,
} from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';
import { isMotorVehicle } from '@/data/templates';
import {
  ACCEPT_UPLOAD_ATTR,
  isPdfDocumentUrl,
  processSecureUpload,
} from '@/lib/security/fileSecurity';

const QUICK_COST_CHIPS = [0, 50000, 85000, 150000, 300000];

export function CompleteMaintenanceModal() {
  const {
    activeCompleteSchedule,
    closeCompleteModal,
    allAssets,
    household,
    currentUser,
    completeMaintenance,
    showToast,
  } = useJagaBarang();

  const [completedDate, setCompletedDate] = useState(getTodayIso());
  const [costInput, setCostInput] = useState('');
  const [completedBy, setCompletedBy] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [notes, setNotes] = useState('');
  const [odometerInput, setOdometerInput] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const asset = activeCompleteSchedule
    ? allAssets.find((a) => a.id === activeCompleteSchedule.assetId)
    : undefined;
  const showOdometer = Boolean(
    asset && asset.category === 'vehicle' && isMotorVehicle(asset.subCategory)
  );

  useEffect(() => {
    if (activeCompleteSchedule) {
      setCompletedDate(getTodayIso());
      setCostInput('');
      setCompletedBy(currentUser?.id || household.members[0]?.userId || '');
      setVendorName('');
      setNotes('');
      setReceiptUrl(undefined);
      const linkedAsset = allAssets.find(
        (a) => a.id === activeCompleteSchedule.assetId
      );
      setOdometerInput(
        linkedAsset?.category === 'vehicle' &&
          isMotorVehicle(linkedAsset.subCategory) &&
          linkedAsset.odometerKm
          ? String(linkedAsset.odometerKm)
          : ''
      );
    }
  }, [activeCompleteSchedule, allAssets, household.members, currentUser]);

  if (!activeCompleteSchedule) return null;

  const previewNextDueDate = calculateNextDueDate(
    completedDate || getTodayIso(),
    activeCompleteSchedule.intervalValue,
    activeCompleteSchedule.intervalUnit
  );

  const parsedCost = Math.max(0, Number(costInput.replace(/\D/g, '')) || 0);

  const handleReceiptChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const sanitizedDataUrl = await processSecureUpload(file);
      setReceiptUrl(sanitizedDataUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memproses dokumen nota. Gunakan JPG, PNG, WebP, atau PDF (maks 5 MB).';
      showToast(msg, 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const updatedOdo =
        showOdometer && odometerInput.trim()
          ? Number(odometerInput)
          : undefined;

      await completeMaintenance({
        scheduleId: activeCompleteSchedule.id,
        completedDate: completedDate || getTodayIso(),
        costIdr: parsedCost,
        completedBy: completedBy || currentUser?.id || '',
        vendorName,
        notes,
        receiptUrl,
        updatedOdometerKm: updatedOdo,
      });
      closeCompleteModal();
    } catch {
      // Pesan error sudah ditampilkan oleh context
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={closeCompleteModal}
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Catat Riwayat Servis
            </span>
            <h2 className="text-lg font-bold text-slate-900">
              {activeCompleteSchedule.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCompleteModal}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Info Auto-Reschedule */}
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div className="text-xs text-teal-900">
                <p className="font-semibold">
                  {asset ? `${asset.name}` : 'Aset'} •{' '}
                  {formatInterval(
                    activeCompleteSchedule.intervalValue,
                    activeCompleteSchedule.intervalUnit
                  )}
                </p>
                <p className="mt-0.5 text-teal-800">
                  Jadwal jatuh tempo berikutnya akan otomatis diatur ke{' '}
                  <strong className="underline decoration-teal-400">
                    {formatTanggalIndo(previewNextDueDate)}
                  </strong>
                  .
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Tanggal Pengerjaan */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tanggal Pengerjaan <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={completedDate}
                  onChange={(e) => setCompletedDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            {/* Diselesaikan Oleh */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Dicatat / Diselesaikan Oleh
              </label>
              <select
                value={completedBy}
                onChange={(e) => setCompletedBy(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {household.members.map((m) => (
                  <option key={m.id} value={m.userId}>
                    {m.name} {m.userId === currentUser?.id ? '(Anda)' : m.role === 'owner' ? '(Pemilik)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Biaya Servis (Rp) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Biaya Perawatan (Rp)
              </label>
              <span className="text-xs font-semibold text-teal-700">
                {formatRupiah(parsedCost)}
              </span>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-slate-400">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Contoh: 85000 (kosongkan jika gratis)"
                value={costInput}
                onChange={(e) =>
                  setCostInput(e.target.value.replace(/[^\d]/g, ''))
                }
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_COST_CHIPS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCostInput(String(val))}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    parsedCost === val && costInput !== ''
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {val === 0 ? 'Rp 0 (Sendiri)' : formatRupiah(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Nama Bengkel / Teknisi & Odometer jika Kendaraan */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              showOdometer ? 'sm:grid-cols-2' : ''
            }`}
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Bengkel / Teknisi (Opsional)
              </label>
              <input
                type="text"
                placeholder="Mis. Pak Hendra AC / AHASS"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {showOdometer && (
              <div>
                <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Gauge className="h-3.5 w-3.5 text-slate-400" />
                  Update Odometer (km)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Mis. 14500"
                  value={odometerInput}
                  onChange={(e) => setOdometerInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            )}
          </div>

          {/* Catatan */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Mis. Ganti oli mesin + bersihkan saringan udara, kondisi aman."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Upload Foto / PDF Nota */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Foto / PDF Nota Servis (Opsional, Maks. 5 MB)
            </label>
            {receiptUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                {isPdfDocumentUrl(receiptUrl) ? (
                  <div className="flex h-24 items-center justify-center gap-2 rounded-lg bg-white text-xs font-semibold text-slate-700">
                    <FileText className="h-5 w-5 text-teal-700" />
                    <span>Dokumen PDF Nota Terlampir (Tervalidasi)</span>
                  </div>
                ) : (
                  <img
                    src={receiptUrl}
                    alt="Preview Nota Servis"
                    className="h-36 w-full rounded-lg object-cover"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setReceiptUrl(undefined)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3.5 text-xs font-medium text-slate-600 transition hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-800">
                <Camera className="h-4 w-4 text-slate-400" />
                <span>Unggah Nota Servis (JPG, PNG, WebP, atau PDF ≤ 5 MB)</span>
                <input
                  type="file"
                  accept={ACCEPT_UPLOAD_ATTR}
                  onChange={handleReceiptChange}
                  className="hidden"
                />
              </label>
            )}
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              Metadata lokasi GPS (EXIF) pada foto otomatis dihapus demi keamanan privasi.
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={closeCompleteModal}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isSubmitting ? 'Menyimpan...' : 'Simpan & Jadwalkan Ulang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
