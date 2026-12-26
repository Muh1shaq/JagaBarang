'use client';

import React, { useEffect, useState } from 'react';
import {
  Bike,
  Camera,
  Check,
  CheckSquare,
  FileCheck2,
  FileText,
  Home,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { AssetCategory, NewScheduleInput } from '@/types';
import {
  getDefaultTemplateIds,
  getTemplatesByCategory,
  getTemplatesForAsset,
  HOME_SUBCATEGORIES,
  isMotorVehicle,
  TPL_TAX_ANNUAL,
  TPL_TAX_FIVE_YEAR,
  VEHICLE_SUBCATEGORIES,
} from '@/data/templates';
import {
  formatInterval,
  getTodayIso,
} from '@/lib/format';
import { calculateNextDueDate, findTaxSchedule } from '@/lib/maintenance';
import {
  ACCEPT_UPLOAD_ATTR,
  isPdfDocumentUrl,
  processSecureUpload,
} from '@/lib/security/fileSecurity';

export function AssetFormModal() {
  const {
    assetModalState,
    closeAssetModal,
    schedules,
    createAssetWithSchedules,
    updateAsset,
    addSchedule,
    updateSchedule,
    showToast,
  } = useJagaBarang();

  const { isOpen, editingAsset } = assetModalState;

  const [category, setCategory] = useState<AssetCategory>('home');
  const [subCategory, setSubCategory] = useState<string>('Elektronik');
  const [name, setName] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [locationOrPlate, setLocationOrPlate] = useState('');
  const [productionYearInput, setProductionYearInput] = useState('');
  const [odometerInput, setOdometerInput] = useState('');
  const [annualTaxDue, setAnnualTaxDue] = useState('');
  const [fiveYearTaxDue, setFiveYearTaxDue] = useState('');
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
      setProductionYearInput(
        editingAsset.productionYear ? String(editingAsset.productionYear) : ''
      );
      setOdometerInput(
        typeof editingAsset.odometerKm === 'number'
          ? String(editingAsset.odometerKm)
          : ''
      );
      const existingAnnual = findTaxSchedule(schedules, editingAsset.id, 'annual');
      const existingFive = findTaxSchedule(schedules, editingAsset.id, 'five');
      setAnnualTaxDue(existingAnnual?.nextDueDate || '');
      setFiveYearTaxDue(existingFive?.nextDueDate || '');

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
      setProductionYearInput('');
      setOdometerInput('');
      setAnnualTaxDue('');
      setFiveYearTaxDue('');
      setPurchaseDate('');
      setWarrantyExpiry('');
      setNotes('');
      setImageUrl(undefined);
      setSelectedTemplateIds(getDefaultTemplateIds('home', 'Elektronik'));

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
  }, [isOpen, editingAsset, schedules]);

  if (!isOpen) return null;

  const isMotor = category === 'vehicle' && isMotorVehicle(subCategory);

  const handleCategorySwitch = (nextCat: AssetCategory) => {
    setCategory(nextCat);
    const nextSub = nextCat === 'home' ? 'Elektronik' : 'Motor';
    setSubCategory(nextSub);
    if (!editingAsset) {
      setSelectedTemplateIds(getDefaultTemplateIds(nextCat, nextSub));
    }
  };

  const handleSubCategoryChange = (nextSub: string) => {
    setSubCategory(nextSub);
    if (!editingAsset) {
      setSelectedTemplateIds(getDefaultTemplateIds(category, nextSub));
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
    e.target.value = '';
    if (!file) return;
    try {
      const sanitizedUrl = await processSecureUpload(file);
      setImageUrl(sanitizedUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memproses file. Hanya izinkan JPG, PNG, WebP, atau PDF (maks 5 MB).';
      showToast(msg, 'error');
    }
  };

  const availableTemplates = getTemplatesForAsset(category, subCategory);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Nama aset wajib diisi.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const parsedYear =
        category === 'vehicle' && productionYearInput.trim()
          ? Number(productionYearInput)
          : undefined;

      const assetPayload = {
        category,
        subCategory,
        name: name.trim(),
        brandModel: brandModel.trim(),
        locationOrPlate: locationOrPlate.trim(),
        purchaseDate,
        warrantyExpiry,
        productionYear:
          parsedYear && parsedYear >= 1950 && parsedYear <= 2100
            ? Math.round(parsedYear)
            : undefined,
        odometerKm:
          isMotor && odometerInput.trim()
            ? Math.max(0, Math.round(Number(odometerInput)))
            : undefined,
        imageUrl,
        notes: notes.trim() || undefined,
      };

      if (editingAsset) {
        await updateAsset(editingAsset.id, assetPayload);

        // Sinkronisasi tanggal masa berlaku Pajak STNK Tahunan & 5 Tahunan (PRD 4.2)
        if (isMotor) {
          const existingAnnual = findTaxSchedule(
            schedules,
            editingAsset.id,
            'annual'
          );
          if (annualTaxDue) {
            if (existingAnnual) {
              if (existingAnnual.nextDueDate !== annualTaxDue) {
                await updateSchedule(
                  existingAnnual.id,
                  { nextDueDate: annualTaxDue },
                  true
                );
              }
            } else {
              await addSchedule(
                editingAsset.id,
                {
                  title: 'Pajak STNK Tahunan',
                  intervalValue: 12,
                  intervalUnit: 'months',
                  nextDueDate: annualTaxDue,
                  reminderDaysBefore: 7,
                  isActive: true,
                },
                true
              );
            }
          }

          const existingFive = findTaxSchedule(
            schedules,
            editingAsset.id,
            'five'
          );
          if (fiveYearTaxDue) {
            if (existingFive) {
              if (existingFive.nextDueDate !== fiveYearTaxDue) {
                await updateSchedule(
                  existingFive.id,
                  { nextDueDate: fiveYearTaxDue },
                  true
                );
              }
            } else {
              await addSchedule(
                editingAsset.id,
                {
                  title: 'Pajak 5 Tahunan/Ganti Plat',
                  intervalValue: 60,
                  intervalUnit: 'months',
                  nextDueDate: fiveYearTaxDue,
                  reminderDaysBefore: 7,
                  isActive: true,
                },
                true
              );
            }
          }
        }
      } else {
        const today = getTodayIso();
        const effectiveIds = new Set(selectedTemplateIds);
        const dueOverrides = { ...customDueDates };

        if (isMotor && annualTaxDue) {
          effectiveIds.add(TPL_TAX_ANNUAL);
          dueOverrides[TPL_TAX_ANNUAL] = annualTaxDue;
        }
        if (isMotor && fiveYearTaxDue) {
          effectiveIds.add(TPL_TAX_FIVE_YEAR);
          dueOverrides[TPL_TAX_FIVE_YEAR] = fiveYearTaxDue;
        }

        const allCategoryTemplates = getTemplatesByCategory(category);
        const schedulesToCreate: NewScheduleInput[] = allCategoryTemplates
          .filter((tpl) => effectiveIds.has(tpl.id))
          .map((tpl) => ({
            title: tpl.title,
            intervalValue: tpl.intervalValue,
            intervalUnit: tpl.intervalUnit,
            nextDueDate:
              dueOverrides[tpl.id] ||
              calculateNextDueDate(today, tpl.intervalValue, tpl.intervalUnit),
            reminderDaysBefore: tpl.reminderDaysBefore,
            isActive: true,
          }));

        await createAssetWithSchedules(assetPayload, schedulesToCreate);
      }
      closeAssetModal();
    } catch {
      // Pesan error sudah ditampilkan oleh context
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
                ? 'Perbarui detail barang, garansi, pajak STNK, atau dokumentasi'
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
                    Elektronik, air, listrik, bangunan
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
                    Motor, mobil, sepeda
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
                  onChange={(e) => handleSubCategoryChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {HOME_SUBCATEGORIES.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {VEHICLE_SUBCATEGORIES.map((veh) => (
                    <button
                      key={veh}
                      type="button"
                      onClick={() => handleSubCategoryChange(veh)}
                      className={`rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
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
                    : subCategory === 'Sepeda'
                    ? 'Mis. Sepeda Lipat Polygon'
                    : 'Mis. Honda Vario 160 / Toyota Avanza'
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Merek/Model & Lokasi / Plat Nomor */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Merek / Model
              </label>
              <input
                type="text"
                placeholder={
                  category === 'home'
                    ? 'Mis. Daikin Inverter 1 PK'
                    : 'Mis. Vario 160 CBS'
                }
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {category === 'home'
                  ? 'Lokasi Ruangan (Opsional)'
                  : isMotor
                  ? 'Nomor Polisi (Opsional)'
                  : 'Lokasi Penyimpanan (Opsional)'}
              </label>
              <input
                type="text"
                maxLength={60}
                placeholder={
                  category === 'home'
                    ? 'Mis. Kamar Utama, Dapur, Atap'
                    : isMotor
                    ? 'Opsional, mis. B 4512 KJT'
                    : 'Mis. Garasi Depan'
                }
                value={locationOrPlate}
                onChange={(e) => setLocationOrPlate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {isMotor && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Opsional — tidak akan pernah disertakan saat membagikan pengingat ke WhatsApp.
                </p>
              )}
            </div>
          </div>

          {/* Field Khusus Kendaraan (PRD 4.2): Tahun Produksi, Odometer, Masa Berlaku Pajak STNK */}
          {category === 'vehicle' && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Tahun Produksi (Opsional)
                  </label>
                  <input
                    type="number"
                    min={1970}
                    max={2100}
                    placeholder="Contoh: 2024"
                    value={productionYearInput}
                    onChange={(e) => setProductionYearInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                {isMotor && (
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
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {isMotor && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <FileCheck2 className="h-3.5 w-3.5 text-teal-700" />
                    Masa Berlaku Pajak STNK (Otomatis Terjadwal)
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Pajak STNK Tahunan
                      </label>
                      <input
                        type="date"
                        value={annualTaxDue}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAnnualTaxDue(val);
                          if (!editingAsset && val) {
                            setSelectedTemplateIds((prev) =>
                              prev.includes(TPL_TAX_ANNUAL)
                                ? prev
                                : [...prev, TPL_TAX_ANNUAL]
                            );
                            setCustomDueDates((prev) => ({
                              ...prev,
                              [TPL_TAX_ANNUAL]: val,
                            }));
                          }
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Pajak 5 Tahunan & Ganti Plat
                      </label>
                      <input
                        type="date"
                        value={fiveYearTaxDue}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFiveYearTaxDue(val);
                          if (!editingAsset && val) {
                            setSelectedTemplateIds((prev) =>
                              prev.includes(TPL_TAX_FIVE_YEAR)
                                ? prev
                                : [...prev, TPL_TAX_FIVE_YEAR]
                            );
                            setCustomDueDates((prev) => ({
                              ...prev,
                              [TPL_TAX_FIVE_YEAR]: val,
                            }));
                          }
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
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

          {/* Foto Aset / Kartu Garansi / Dokumen */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {category === 'home'
                ? 'Foto Barang / Kartu Garansi (Opsional, Maks. 5 MB)'
                : 'Foto Kendaraan / Dokumen / STNK (Opsional, Maks. 5 MB)'}
            </label>
            {imageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                {isPdfDocumentUrl(imageUrl) ? (
                  <div className="flex h-28 items-center justify-center gap-2 rounded-lg bg-white text-xs font-semibold text-slate-700">
                    <FileText className="h-5 w-5 text-teal-700" />
                    <span>Dokumen PDF Tersimpan (Tervalidasi ≤ 5 MB)</span>
                  </div>
                ) : (
                  <img
                    src={imageUrl}
                    alt="Preview Foto Aset / Garansi"
                    className="h-44 w-full rounded-lg object-cover"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setImageUrl(undefined)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Dokumen
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-xs font-medium text-slate-600 transition hover:border-teal-500 hover:bg-teal-50/40 hover:text-teal-800">
                <Camera className="h-4 w-4 text-slate-400" />
                <span>
                  Unggah JPG, PNG, WebP, atau PDF (Maks. 5 MB)
                </span>
                <input
                  type="file"
                  accept={ACCEPT_UPLOAD_ATTR}
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            )}
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span>
                Privasi (UU PDP): Metadata GPS otomatis dihapus dari foto. Demi keamanan, disarankan menyensor NIK/nomor rangka sensitif sebelum mengunggah foto STNK atau dokumen.
              </span>
            </p>
          </div>

          {/* Catatan */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catatan Aset (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Mis. Kontak teknisi langganan, spesifikasi oli mesin, atau letak penyimpanan kartu garansi."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {/* Template Perawatan Cepat (Muncul saat tambah aset baru) */}
          {!editingAsset && availableTemplates.length > 0 && (
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-4">
              <div className="mb-3 flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Template Perawatan Cepat (Rekomendasi{' '}
                    {category === 'home' ? 'Rumah' : subCategory})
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
                              onChange={(e) => {
                                const val = e.target.value;
                                setCustomDueDates((prev) => ({
                                  ...prev,
                                  [tpl.id]: val,
                                }));
                                if (tpl.id === TPL_TAX_ANNUAL) setAnnualTaxDue(val);
                                if (tpl.id === TPL_TAX_FIVE_YEAR) setFiveYearTaxDue(val);
                              }}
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
