'use client';

import React, { useState } from 'react';
import {
  Check,
  PencilLine,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { QUICK_ASSET_PRESETS, SCHEDULE_TEMPLATES } from '@/data/templates';
import { AssetCategory, QuickAssetPreset } from '@/types';
import { formatInterval, getTodayIso } from '@/lib/format';
import { calculateNextDueDate } from '@/lib/maintenance';
import { AssetCategoryIcon } from '@/components/StatusBadge';

export function QuickTemplateModal() {
  const {
    isQuickTemplateOpen,
    closeQuickTemplateModal,
    createAssetWithSchedules,
    openAddAssetModal,
  } = useJagaBarang();

  const [filterCat, setFilterCat] = useState<'all' | AssetCategory>('all');
  const [customizingPreset, setCustomizingPreset] =
    useState<QuickAssetPreset | null>(null);
  const [customName, setCustomName] = useState('');
  const [customLoc, setCustomLoc] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isQuickTemplateOpen) return null;

  const filteredPresets =
    filterCat === 'all'
      ? QUICK_ASSET_PRESETS
      : QUICK_ASSET_PRESETS.filter((p) => p.category === filterCat);

  const buildSchedulesFromPreset = (preset: QuickAssetPreset) => {
    const today = getTodayIso();
    return preset.scheduleTemplateIds
      .map((tplId) => SCHEDULE_TEMPLATES.find((t) => t.id === tplId))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .map((tpl) => ({
        title: tpl.title,
        intervalValue: tpl.intervalValue,
        intervalUnit: tpl.intervalUnit,
        nextDueDate: calculateNextDueDate(
          today,
          tpl.intervalValue,
          tpl.intervalUnit
        ),
        reminderDaysBefore: tpl.reminderDaysBefore,
        isActive: true,
      }));
  };

  const handleInstantAdd = async (preset: QuickAssetPreset) => {
    setIsSaving(true);
    try {
      await createAssetWithSchedules(
        {
          category: preset.category,
          subCategory: preset.subCategory,
          name: preset.defaultName,
          brandModel: preset.defaultBrandModel,
          locationOrPlate: preset.defaultLocationOrPlate,
          purchaseDate: '',
          warrantyExpiry: '',
          notes: 'Ditambahkan dari Template Cepat Jaga Barang.',
        },
        buildSchedulesFromPreset(preset)
      );
      setCustomizingPreset(null);
      closeQuickTemplateModal();
    } catch {
      // Pesan error sudah ditampilkan oleh context
    } finally {
      setIsSaving(false);
    }
  };

  const startCustomizing = (preset: QuickAssetPreset) => {
    setCustomizingPreset(preset);
    setCustomName(preset.defaultName);
    setCustomLoc(preset.defaultLocationOrPlate);
  };

  const handleCustomAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customizingPreset) return;
    setIsSaving(true);
    try {
      await createAssetWithSchedules(
        {
          category: customizingPreset.category,
          subCategory: customizingPreset.subCategory,
          name: customName.trim() || customizingPreset.defaultName,
          brandModel: customizingPreset.defaultBrandModel,
          locationOrPlate:
            customLoc.trim() || customizingPreset.defaultLocationOrPlate,
          purchaseDate: '',
          warrantyExpiry: '',
        },
        buildSchedulesFromPreset(customizingPreset)
      );
      setCustomizingPreset(null);
      closeQuickTemplateModal();
    } catch {
      // Pesan error sudah ditampilkan oleh context
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={closeQuickTemplateModal}
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                Tambah dari Template Cepat
              </h2>
              <p className="text-xs text-slate-500">
                1 klik untuk menambahkan aset populer beserta jadwal perawatannya
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeQuickTemplateModal}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Filter Kategori */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'home', label: 'Rumah' },
                  { id: 'vehicle', label: 'Kendaraan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterCat(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    filterCat === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                closeQuickTemplateModal();
                openAddAssetModal();
              }}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              Buat Aset Kustom Lengkap →
            </button>
          </div>

          {/* Inline Customizer jika pengguna ingin ubah nama/lokasi dulu */}
          {customizingPreset && (
            <form
              onSubmit={handleCustomAdd}
              className="rounded-2xl border-2 border-teal-600 bg-teal-50/50 p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-teal-800">
                  Sesuaikan Cepat: {customizingPreset.defaultName}
                </span>
                <button
                  type="button"
                  onClick={() => setCustomizingPreset(null)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700"
                >
                  Batal
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Aset
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {customizingPreset.category === 'home'
                      ? 'Lokasi Ruangan'
                      : 'Nomor Polisi (Opsional)'}
                  </label>
                  <input
                    type="text"
                    value={customLoc}
                    onChange={(e) => setCustomLoc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
                >
                  <Check className="h-4 w-4" />
                  Simpan Aset & Jadwal
                </button>
              </div>
            </form>
          )}

          {/* Grid Kartu Preset */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredPresets.map((preset) => {
              const schedules = preset.scheduleTemplateIds
                .map((id) => SCHEDULE_TEMPLATES.find((t) => t.id === id))
                .filter((t): t is NonNullable<typeof t> => Boolean(t));

              return (
                <div
                  key={preset.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          preset.category === 'home'
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <AssetCategoryIcon
                          category={preset.category}
                          subCategory={preset.subCategory}
                          name={preset.defaultName}
                          className="h-5 w-5"
                        />
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {preset.badgeLabel}
                      </span>
                    </div>

                    <h3 className="mt-3 text-sm font-bold text-slate-900">
                      {preset.defaultName}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {preset.description}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {schedules.map((sch) => (
                        <span
                          key={sch.id}
                          className="inline-flex items-center rounded-md bg-teal-50/80 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                        >
                          {sch.title} (
                          {formatInterval(
                            sch.intervalValue,
                            sch.intervalUnit
                          ).replace('Setiap ', '')}
                          )
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleInstantAdd(preset)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tambah Instan
                    </button>
                    <button
                      type="button"
                      onClick={() => startCustomizing(preset)}
                      title="Ubah nama/lokasi sebelum menyimpan"
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                      <PencilLine className="h-3.5 w-3.5" />
                      Ubah Nama
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
