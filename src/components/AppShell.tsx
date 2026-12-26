'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CalendarClock,
  Home,
  Loader2,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { getScheduleStatus } from '@/lib/maintenance';
import { CompleteMaintenanceModal } from '@/components/CompleteMaintenanceModal';
import { QuickTemplateModal } from '@/components/QuickTemplateModal';
import { AssetFormModal } from '@/components/AssetFormModal';
import { ToastStack } from '@/components/ToastStack';
import { ReminderBellButton, ReminderPanel } from '@/components/ReminderPanel';

const NAV_ITEMS = [
  { href: '/', label: 'Beranda', icon: Home },
  { href: '/aset', label: 'Aset', icon: Package },
  { href: '/jadwal', label: 'Jadwal', icon: CalendarClock },
  { href: '/keluarga', label: 'Keluarga', icon: Users },
];

const PUBLIC_ROUTES = ['/masuk', '/privasi'];

export function FullScreenLoader({ text = 'Memuat Jaga Barang...' }: { text?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F6F8F7]">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white">
        <ShieldCheck className="h-7 w-7" />
      </div>
      <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        {text}
      </div>
    </div>
  );
}

function initials(name: string) {
  return (
    name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'JB'
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authStatus,
    isDataLoaded,
    hasHousehold,
    currentUser,
    household,
    activeSchedules,
    signOut,
    openQuickTemplateModal,
  } = useJagaBarang();

  const isPublic = PUBLIC_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  const isOnboardingRoute =
    pathname === '/mulai' || pathname.startsWith('/mulai/');

  useEffect(() => {
    if (isPublic) return;
    if (authStatus === 'signedOut') {
      router.replace('/masuk');
    } else if (
      authStatus === 'signedIn' &&
      isDataLoaded &&
      !hasHousehold &&
      !isOnboardingRoute
    ) {
      router.replace('/mulai');
    }
  }, [
    isPublic,
    isOnboardingRoute,
    authStatus,
    isDataLoaded,
    hasHousehold,
    router,
  ]);

  if (isPublic || isOnboardingRoute) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] text-slate-900">
        {children}
        <ToastStack />
      </div>
    );
  }

  if (authStatus !== 'signedIn' || !hasHousehold) {
    return <FullScreenLoader />;
  }

  const urgentCount = activeSchedules.filter(
    (s) => getScheduleStatus(s.nextDueDate).urgency !== 'safe'
  ).length;
  const overdueCount = activeSchedules.filter(
    (s) => getScheduleStatus(s.nextDueDate).urgency === 'overdue'
  ).length;

  const isNavActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden md:fixed md:inset-y-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-slate-200/90 md:bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-slate-900">Jaga Barang</div>
              <div className="text-xs font-medium text-slate-500">Rumah & Kendaraan</div>
            </div>
          </div>
          <ReminderBellButton />
        </div>

        <div className="px-4 pt-4">
          <Link
            href="/keluarga"
            className="block rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 transition hover:border-teal-300 hover:bg-teal-50/40"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ruang Rumah Tangga
            </div>
            <div className="mt-0.5 truncate text-sm font-bold text-slate-800">{household.name}</div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>{household.members.length} / 10 Anggota</span>
              <span className="font-mono text-[11px] font-semibold text-teal-700">
                {household.inviteCode}
              </span>
            </div>
          </Link>
        </div>

        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={openQuickTemplateModal}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            <Sparkles className="h-4 w-4" />
            Tambah dari Template Cepat
          </button>
        </div>

        <nav className="mt-5 flex-1 space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-5 w-5 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.href === '/jadwal' && urgentCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      overdueCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {urgentCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Akun pengguna & tautan Kebijakan Privasi */}
        <div className="space-y-2.5 border-t border-slate-100 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-extrabold text-white">
              {initials(currentUser?.name ?? '')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-slate-800">{currentUser?.name}</div>
              <div className="truncate text-[11px] text-slate-500">{currentUser?.email}</div>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Keluar"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <Link
            href="/privasi"
            className="block text-center text-[11px] font-medium text-slate-400 transition hover:text-teal-700 hover:underline"
          >
            Kebijakan Privasi (UU PDP)
          </Link>
        </div>
      </aside>

      {/* Header Mobile */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold leading-tight text-slate-900">Jaga Barang</div>
            <div className="truncate text-[11px] font-medium text-slate-500">{household.name}</div>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <ReminderBellButton />
          <button
            type="button"
            onClick={openQuickTemplateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-200 transition hover:bg-teal-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-700" />
            <span>Template</span>
          </button>
        </div>
      </header>

      <div className="md:pl-64">
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-8">{children}</main>
      </div>

      {/* Bottom Navigation (mobile) */}
      <nav
        aria-label="Navigasi Utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 pb-safe pt-1.5 shadow-[0_-2px_10px_rgba(15,23,42,0.04)] backdrop-blur md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4px] text-teal-700' : 'text-slate-400'}`} />
                  {item.href === '/jadwal' && urgentCount > 0 && (
                    <span
                      className={`absolute -right-2.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                        overdueCount > 0 ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    >
                      {urgentCount}
                    </span>
                  )}
                </div>
                <span className="mt-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ToastStack />
      <ReminderPanel />
      <CompleteMaintenanceModal />
      <QuickTemplateModal />
      <AssetFormModal />
    </div>
  );
}
