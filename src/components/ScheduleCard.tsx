'use client';

import React from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Repeat,
  Trash2,
} from 'lucide-react';
import { Asset, MaintenanceSchedule } from '@/types';
import { formatInterval, formatTanggalIndo } from '@/lib/format';
import {
  buildWhatsAppReminderUrl,
  getScheduleStatus,
} from '@/lib/maintenance';
import { AssetCategoryIcon, ScheduleStatusBadge } from '@/components/StatusBadge';

interface ScheduleCardProps {
  schedule: MaintenanceSchedule;
  asset?: Asset;
  householdName?: string;
  onComplete: (schedule: MaintenanceSchedule) => void;
  onDelete?: (schedule: MaintenanceSchedule) => void;
  hideAssetLink?: boolean;
}

export function ScheduleCard({
  schedule,
  asset,
  householdName,
  onComplete,
  onDelete,
  hideAssetLink = false,
}: ScheduleCardProps) {
  const status = getScheduleStatus(schedule.nextDueDate);
  const waUrl = buildWhatsAppReminderUrl(schedule, asset, householdName);

  const borderAccent =
    status.urgency === 'overdue'
      ? 'border-l-rose-500'
      : status.urgency === 'due_soon'
      ? 'border-l-amber-500'
      : 'border-l-emerald-500';

  return (
    <div
      className={`group relative rounded-2xl border border-slate-200/90 border-l-4 ${borderAccent} bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md sm:p-5`}
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
        {/* Info Utama */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <ScheduleStatusBadge nextDueDate={schedule.nextDueDate} />
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Repeat className="h-3.5 w-3.5 text-slate-400" />
              {formatInterval(schedule.intervalValue, schedule.intervalUnit)}
            </span>
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-900 sm:text-lg">
              {schedule.title}
            </h3>

            {asset && !hideAssetLink && (
              <Link
                href={`/aset/${asset.id}`}
                className="mt-1 inline-flex max-w-full items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800 hover:underline"
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    asset.category === 'home'
                      ? 'bg-teal-50 text-teal-700'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <AssetCategoryIcon
                    category={asset.category}
                    subCategory={asset.subCategory}
                    name={asset.name}
                    className="h-3.5 w-3.5"
                  />
                </span>
                <span className="truncate">{asset.name}</span>
                {asset.locationOrPlate && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {asset.locationOrPlate}
                  </span>
                )}
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Jatuh tempo: {formatTanggalIndo(schedule.nextDueDate)}
            </span>
            {schedule.lastDoneDate && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                Terakhir selesai: {formatTanggalIndo(schedule.lastDoneDate)}
              </span>
            )}
          </div>
        </div>

        {/* Tombol Aksi Cepat */}
        <div className="flex flex-wrap items-center gap-2 pt-1 sm:shrink-0 sm:pt-0">
          <button
            type="button"
            onClick={() => onComplete(schedule)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.99] sm:flex-initial sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4" />
            Tandai Selesai
          </button>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Bagikan pengingat ke WhatsApp"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:text-sm"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <span>Bagikan ke WA</span>
          </a>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(schedule)}
              title="Hapus jadwal ini"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
