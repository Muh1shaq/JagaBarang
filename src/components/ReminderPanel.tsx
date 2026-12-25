'use client';

import React from 'react';
import Link from 'next/link';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Mail,
  MessageCircle,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { formatTanggalIndo } from '@/lib/format';
import { buildWhatsAppReminderUrl } from '@/lib/maintenance';
import {
  buildEmailReminderUrl,
  getReminderMessage,
  REMINDER_LABELS,
  ReminderMilestone,
} from '@/lib/reminders';

const MILESTONE_STYLES: Record<ReminderMilestone, string> = {
  terlambat: 'bg-rose-100 text-rose-700',
  hari_h: 'bg-orange-100 text-orange-700',
  h3: 'bg-amber-100 text-amber-800',
  h7: 'bg-teal-100 text-teal-800',
};

export function ReminderBellButton({ className = '' }: { className?: string }) {
  const { reminders, openReminderPanel } = useJagaBarang();
  const hasOverdue = reminders.some((r) => r.milestone === 'terlambat');

  return (
    <button
      type="button"
      onClick={openReminderPanel}
      title="Pengingat perawatan (H-7, H-3, Hari-H)"
      aria-label={`Pengingat perawatan (${reminders.length})`}
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 ${className}`}
    >
      <Bell className="h-[18px] w-[18px]" />
      {reminders.length > 0 && (
        <span
          className={`absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
            hasOverdue ? 'bg-rose-500' : 'bg-amber-500'
          }`}
        >
          {reminders.length}
        </span>
      )}
    </button>
  );
}

export function ReminderPanel() {
  const {
    isReminderPanelOpen,
    closeReminderPanel,
    reminders,
    household,
    currentUser,
    notificationPermission,
    requestNotificationPermission,
    openCompleteModal,
  } = useJagaBarang();

  if (!isReminderPanelOpen) return null;

  const emailUrl =
    reminders.length > 0 && currentUser?.email
      ? buildEmailReminderUrl(reminders, currentUser.email, household.name)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-stretch sm:justify-end"
      onClick={closeReminderPanel}
    >
      <div
        className="flex max-h-[88vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:max-h-none sm:max-w-md sm:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pengingat Perawatan</h2>
            <p className="text-xs text-slate-500">Otomatis pada H-7, H-3, dan Hari-H</p>
          </div>
          <button
            type="button"
            onClick={closeReminderPanel}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status notifikasi browser & opsi kirim pengingat via email */}
        <div className="space-y-2 border-b border-slate-100 px-5 py-3">
          {notificationPermission === 'granted' ? (
            <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
              <BellRing className="h-4 w-4 text-teal-600" />
              Notifikasi browser aktif di perangkat ini.
            </div>
          ) : notificationPermission === 'denied' ? (
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Notifikasi diblokir. Izinkan notifikasi untuk situs ini di pengaturan browser.
            </div>
          ) : notificationPermission === 'unsupported' ? (
            <div className="flex items-start gap-2 text-xs text-slate-600">
              <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Browser ini belum mendukung notifikasi. Pengingat tetap tampil di aplikasi.
            </div>
          ) : (
            <button
              type="button"
              onClick={requestNotificationPermission}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <BellRing className="h-4 w-4" />
              Aktifkan Notifikasi Browser
            </button>
          )}

          {emailUrl && (
            <a
              href={emailUrl}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Mail className="h-3.5 w-3.5 text-slate-500" />
              Kirim Ringkasan Pengingat ke Email
            </a>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {reminders.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-slate-800">Tidak ada pengingat</p>
              <p className="mt-1 text-xs text-slate-500">
                Semua jadwal masih berada dalam status Aman.
              </p>
            </div>
          ) : (
            reminders.map((item) => {
              const msg = getReminderMessage(item);
              return (
                <div key={item.key} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${MILESTONE_STYLES[item.milestone]}`}
                    >
                      {REMINDER_LABELS[item.milestone]}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {formatTanggalIndo(item.schedule.nextDueDate)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{item.schedule.title}</h3>
                  {item.asset ? (
                    <Link
                      href={`/aset/${item.asset.id}`}
                      onClick={closeReminderPanel}
                      className="text-xs font-medium text-teal-700 hover:underline"
                    >
                      {item.asset.name}
                    </Link>
                  ) : null}
                  <p className="mt-1 text-xs text-slate-500">{msg.body}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeReminderPanel();
                        openCompleteModal(item.schedule);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tandai Selesai
                    </button>
                    <a
                      href={buildWhatsAppReminderUrl(item.schedule, item.asset, household.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                      WA
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
