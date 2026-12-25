'use client';

import React, { useEffect, useState } from 'react';
import {
  Bike,
  Camera,
  Check,
  CheckSquare,
  Home,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { AssetCategory } from '@/types';
import {
  getTemplatesByCategory,
  HOME_SUBCATEGORIES,
  VEHICLE_SUBCATEGORIES,
} from '@/data/templates';
import {
  compressImageToDataUrl,
  formatInterval,
  getTodayIso,
} from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';

export function AssetFormModal() {
  const {
    assetModalState,
    closeAssetModal,
    createAssetWithSchedules,
    updateAsset,
    showToast,
  } = useJagaBarang();

  const { isOpen, editingAsset } = assetModalState;

  const [category, setCategory] = useState<AssetCategory>('home');
  const [subCategory, setSubCategory] = useState<string>('Elektronik');
  const [name, setName] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [locationOrPlate, setLocationOrPlate] = useState('');
  const [odometerInput, setOdometerInput] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyExpiry, setWarrantyExpiry] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);

  // State pilihan template jadwal cepat (saat tambah aset baru)
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([]);
  const [customDueDates, setCustomDueDates] = useState<Record<string, string>>(
    {}
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingAsset) {
      setCategory(editingAsset.category);
      setSubCategory(
        editingAsset.subCategory ||
          (editingAsset.category === 'home' ? 'Elektronik' : 'Motor')
      );
      setName(editingAsset.name);
      setBrandModel(editingAsset.brandModel);
      setLocationOrPlate(editingAsset.locationOrPlate);
      setOdometerInput(
        editingAsset.odometerKm ? String(editingAsset.odometerKm) : ''
      );
      setPurchaseDate(editingAsset.purchaseDate || '');
      setWarrantyExpiry(editingAsset.warrantyExpiry || '');
      setNotes(editingAsset.notes || '');
      setImageUrl(editingAsset.imageUrl);
      setSelectedTemplateIds([]);
      setCustomDueDates({});
    } else {
      const today = getTodayIso();
      setCategory('home');
      setSubCategory('Elektronik');
      setName('');
      setBrandModel('');
      setLocationOrPlate('');
      setOdometerInput('');
      setPurchaseDate('');
      setWarrantyExpiry('');
      setNotes('');
      setImageUrl(undefined);
      setSelectedTemplateIds(['tpl-home-cuci-ac']);

      const defaults: Record<string, string> = {};
      for (const tpl of [
        ...getTemplatesByCategory('home'),
        ...getTemplatesByCategory('vehicle'),
      ]) {
        defaults[tpl.id] = calculateNextDueDate(
          today,
          tpl.intervalValue,
          tpl.intervalUnit
        );
      }
      setCustomDueDates(defaults);
    }
  }, [isOpen, editingAsset]);

  if (!isOpen) return null;

  const handleCategorySwitch = (nextCat: AssetCategory) => {
    setCategory(nextCat);
    if (nextCat === 'home') {
      setSubCategory('Elektronik');
      if (!editingAsset) {
        setSelectedTemplateIds(['tpl-home-cuci-ac']);
      }
    } else {
      setSubCategory('Motor');
      if (!editingAsset) {
        setSelectedTemplateIds(['tpl-veh-oli-motor', 'tpl-veh-pajak-tahunan']);
      }
    }
  };

  const handleVehicleTypeChange = (vehType: string) => {
    setSubCategory(vehType);
    if (!editingAsset) {
      if (vehType === 'Motor') {
        setSelectedTemplateIds(['tpl-veh-oli-motor', 'tpl-veh-pajak-tahunan']);
      } else {
        setSelectedTemplateIds(['tpl-veh-oli-mobil', 'tpl-veh-pajak-tahunan']);
      }
    }
  };

  const toggleTemplate = (tplId: string) => {
    setSelectedTemplateIds((prev) =>
      prev.includes(tplId)
        ? prev.filter((id) => id !== tplId)
        : [...prev, tplId]
    );
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 0.76);
      setImageUrl(dataUrl);
    } catch {
      showToast('Gagal membaca file gambar. Coba gambar lain.', 'error');
    }
  };

  const availableTemplates = getTemplatesByCategory(category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama aset wajib diisi.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const assetPayload = {
        category,
        subCategory,
        name: name.trim(),
        brandModel: brandModel.trim(),
        locationOrPlate: locationOrPlate.trim(),
        purchaseDate,
        warrantyExpiry,
        odometerKm:
          category === 'vehicle' && odometerInput.trim()
            ? Math.max(0, Math.round(Number(odometerInput)))
            : undefined,
        imageUrl,
        notes: notes.trim() || undefined,
      };

      if (editingAsset) {
        await updateAsset(editingAsset.id, assetPayload);
      } else {
        const today = getTodayIso();
        const schedulesToCreate = availableTemplates
          .filter((tpl) => selectedTemplateIds.includes(tpl.id))
          .map((tpl) => ({
            title: tpl.title,
            intervalValue: tpl.intervalValue,
            intervalUnit: tpl.intervalUnit,
            nextDueDate:
              customDueDates[tpl.id] ||
              calculateNextDueDate(today, tpl.intervalValue, tpl.intervalUnit),
            reminderDaysBefore: tpl.reminderDaysBefore,
            isActive: true,
          }));

        await createAssetWithSchedules(assetPayload, schedulesToCreate);
      }
      closeAssetModal();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan data aset.';
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={closeAssetModal}
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingAsset ? 'Ubah Data Aset' : 'Tambah Aset Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              {editingAsset
                ? 'Perbarui detail barang, garansi, atau foto dokumentasi'
                : 'Catat aset Rumah atau Kendaraan beserta jadwal perawatannya'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAssetModal}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {/* Pilihan Kategori Utama */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Kategori Aset
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCategorySwitch('home')}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                  category === 'home'
                    ? 'border-teal-600 bg-teal-50/60 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    category === 'home'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Home className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">Rumah</div>
                  <div className="text-[11px] text-slate-500">
                    AC, toren, pompa, listrik
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleCategorySwitch('vehicle')}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                  category === 'vehicle'
                    ? 'border-teal-600 bg-teal-50/60 text-teal-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    category === 'vehicle'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Bike className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">Kendaraan</div>
                  <div className="text-[11px] text-slate-500">
                    Motor & mobil keluarga
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Sub-Kategori / Jenis Kendaraan & Nama Aset */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === 'home' ? 'Sub-Kategori Rumah' : 'Jenis Kendaraan'}
              </label>
              {category === 'home' ? (
                <select
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {HOME_SUBCATEGORIES.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {VEHICLE_SUBCATEGORIES.map((veh) => (
                    <button
                      key={veh}
                      type="button"
                      onClick={() => handleVehicleTypeChange(veh)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        subCategory === veh
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {veh}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Aset <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder={
                  category === 'home'
                    ? 'Mis. AC Kamar Utama / Toren Air'
                    : 'Mis. Honda Vario 160 / Toyota Avanza'
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Merek/Tipe & Field Khusus Kategori */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Merek / Tipe
              </label>
              <input
                type="text"
                placeholder={
                  category === 'home'
                    ? 'Mis. Daikin Inverter 1 PK'
                    : 'Mis. Vario 160 CBS 2024'
                }
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === 'home'
                  ? 'Lokasi Ruangan'
                  : 'Nomor Polisi (Opsional)'}
              </label>
              <input
                type="text"
                placeholder={
                  category === 'home'
                    ? 'Mis. Kamar Utama, Dapur, Atap'
                    : 'Mis. B 4512 KJT'
                }
                value={locationOrPlate}
                onChange={(e) => setLocationOrPlate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Odometer Khusus Kendaraan */}
          {category === 'vehicle' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Odometer Terakhir (km)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Contoh: 12450"
                value={odometerInput}
                onChange={(e) => setOdometerInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 sm:max-w-xs"
              />
            </div>
          )}

          {/* Tanggal Beli & Tanggal Habis Garansi */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tanggal Beli (Opsional)
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tanggal Habis Garansi (Opsional)
              </label>
              <input
                type="date"
                value={warrantyExpiry}
                onChange={(e) => setWarrantyExpiry(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Foto Aset / Kartu Garansi */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Foto Aset / Kartu Garansi (Opsional)
            </label>
            {imageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={imageUrl}
                  alt="Preview Foto Aset / Garansi"
                  className="h-44 w-full rounded-lg object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl(undefined)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Foto
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-xs font-medium text-slate-600 transition hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-800">
                <Camera className="h-4 w-4 text-slate-400" />
                <span>Unggah Foto Barang atau Kartu Garansi (JPG/PNG)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Catatan */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catatan Aset (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Mis. Kontak teknisi langganan, kode oli mesin, atau letak penyimpanan buku garansi."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Template Perawatan Cepat (Muncul saat tambah aset baru) */}
          {!editingAsset && (
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4">
              <div className="mb-3 flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Template Perawatan Cepat (Rekomendasi{' '}
                    {category === 'home' ? 'Rumah' : 'Kendaraan'})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Centang jadwal rutin yang ingin langsung diaktifkan untuk
                    aset ini:
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {availableTemplates.map((tpl) => {
                  const isChecked = selectedTemplateIds.includes(tpl.id);
                  return (
                    <div
                      key={tpl.id}
                      className={`rounded-xl border p-3 transition ${
                        isChecked
                          ? 'border-teal-500 bg-white shadow-sm'
                          : 'border-slate-200 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleTemplate(tpl.id)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-900">
                                {tpl.title}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {formatInterval(
                                  tpl.intervalValue,
                                  tpl.intervalUnit
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {tpl.description}
                            </p>
                          </div>
                        </label>

                        {isChecked && (
                          <div className="flex items-center gap-1.5 pl-6 sm:pl-0">
                            <span className="text-[11px] font-medium text-slate-500">
                              Jatuh tempo:
                            </span>
                            <input
                              type="date"
                              value={customDueDates[tpl.id] || ''}
                              onChange={(e) =>
                                setCustomDueDates((prev) => ({
                                  ...prev,
                                  [tpl.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={closeAssetModal}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {editingAsset ? (
                <>
                  <Check className="h-4 w-4" />
                  Simpan Perubahan
                </>
              ) : (
                <>
                  <CheckSquare className="h-4 w-4" />
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Aset'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
