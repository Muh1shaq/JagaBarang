'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { FullScreenLoader } from '@/components/AppShell';

function MasukContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteCode = searchParams.get('kode')?.trim() || '';

  const {
    authStatus,
    isDataLoaded,
    hasHousehold,
    storageMode,
    signIn,
    signUp,
    startDemo,
  } = useJagaBarang();

  const [mode, setMode] = useState<'signin' | 'signup'>(
    inviteCode ? 'signup' : 'signin'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (authStatus !== 'signedIn' || !isDataLoaded) return;
    if (hasHousehold) {
      router.replace('/');
    } else {
      const target = inviteCode
        ? `/mulai?kode=${encodeURIComponent(inviteCode)}`
        : '/mulai';
      router.replace(target);
    }
  }, [authStatus, isDataLoaded, hasHousehold, inviteCode, router]);

  if (authStatus === 'loading' || authStatus === 'signedIn') {
    return <FullScreenLoader />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUp(name, email, password);
      } else {
        await signIn(email, password);
      }
    } catch {
      // Error sudah ditampilkan melalui toast
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartDemo = async () => {
    setIsSubmitting(true);
    try {
      await startDemo();
      router.replace('/');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Identitas Brand */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
            Jaga Barang
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pengingat perawatan rumah & kendaraan untuk keluarga Indonesia
          </p>
        </div>

        {/* Banner Kode Undangan */}
        {inviteCode && (
          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-3.5 text-center text-xs text-teal-900">
            Undangan terdeteksi (<strong className="font-mono">{inviteCode}</strong>
            ). Masuk atau daftar untuk langsung bergabung ke ruang keluarga.
          </div>
        )}

        {/* Kartu Masuk / Daftar */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`rounded-lg py-2 text-xs font-bold transition sm:text-sm ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="Mis. Budi Pratama"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="nama@email.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              <span>
                {isSubmitting
                  ? 'Memproses...'
                  : mode === 'signup'
                  ? 'Daftar & Mulai'
                  : 'Masuk ke Akun'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {storageMode === 'local' && (
            <div className="mt-5 border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleStartDemo}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-bold text-teal-800 transition hover:bg-teal-100 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 text-teal-700" />
                Coba Langsung dengan Data Contoh Keluarga
              </button>
            </div>
          )}
        </div>
        {/* Tautan Kebijakan Privasi (UU PDP) */}
        <p className="text-center text-xs text-slate-500">
          Dengan menggunakan Jaga Barang, Anda menyetujui{' '}
          <Link
            href="/privasi"
            className="font-semibold text-teal-700 hover:underline"
          >
            Kebijakan Privasi & Pelindungan Data (UU PDP)
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <MasukContent />
    </Suspense>
  );
}
