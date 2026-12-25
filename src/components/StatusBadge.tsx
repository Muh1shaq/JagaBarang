'use client';

import React from 'react';
import {
  Archive,
  Bike,
  Car,
  Droplets,
  Home,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { AssetCategory, ScheduleUrgency } from '@/types';
import { getScheduleStatus, getWarrantyStatus } from '@/lib/maintenance';

export function ScheduleStatusBadge({
  nextDueDate,
  showRelative = true,
  size = 'md',
}: {
  nextDueDate: string;
  showRelative?: boolean;
  size?: 'sm' | 'md';
}) {
  const status = getScheduleStatus(nextDueDate);

  const styles: Record<ScheduleUrgency, string> = {
    overdue: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    due_soon: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    safe: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  };

  const dotStyles: Record<ScheduleUrgency, string> = {
    overdue: 'bg-rose-500',
    due_soon: 'bg-amber-500',
    safe: 'bg-emerald-500',
  };

  const paddingClass =
    size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${paddingClass} ${styles[status.urgency]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotStyles[status.urgency]}`} />
      <span>{status.badgeText}</span>
      {showRelative && (
        <span className="font-normal opacity-85">• {status.relativeText}</span>
      )}
    </span>
  );
}

export function WarrantyBadge({ warrantyExpiry }: { warrantyExpiry?: string }) {
  const info = getWarrantyStatus(warrantyExpiry);

  if (info.state === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 ring-1 ring-inset ring-teal-200">
        <ShieldCheck className="h-3.5 w-3.5" />
        {info.badgeLabel}
      </span>
    );
  }

  if (info.state === 'expiring') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
        <ShieldAlert className="h-3.5 w-3.5" />
        {info.badgeLabel} ({info.detailText})
      </span>
    );
  }

  if (info.state === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
        <ShieldOff className="h-3.5 w-3.5 text-slate-400" />
        {info.badgeLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500">
      Tidak Ada Data Garansi
    </span>
  );
}

export function ArchivedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
      <Archive className="h-3 w-3" />
      Diarsipkan
    </span>
  );
}

export function AssetCategoryIcon({
  category,
  subCategory,
  name = '',
  className = 'h-5 w-5',
}: {
  category: AssetCategory;
  subCategory?: string;
  name?: string;
  className?: string;
}) {
  const lower = `${subCategory || ''} ${name}`.toLowerCase();

  if (category === 'vehicle') {
    if (lower.includes('mobil')) {
      return <Car className={className} />;
    }
    return <Bike className={className} />;
  }

  if (lower.includes('ac') || lower.includes('pendingin') || lower.includes('kipas')) {
    return <Wind className={className} />;
  }
  if (
    lower.includes('toren') ||
    lower.includes('air') ||
    lower.includes('plumbing') ||
    lower.includes('pompa') ||
    lower.includes('cuci')
  ) {
    return <Droplets className={className} />;
  }
  if (lower.includes('listrik') || lower.includes('panel') || lower.includes('genset')) {
    return <Zap className={className} />;
  }
  if (lower.includes('bangunan') || lower.includes('atap')) {
    return <Home className={className} />;
  }

  return <Wrench className={className} />;
}
