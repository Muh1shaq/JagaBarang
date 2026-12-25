'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageCircle,
  Pencil,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { MAX_HOUSEHOLD_MEMBERS } from '@/lib/storage';
import { formatTanggalIndo } from '@/lib/format';
import { buildWhatsAppInviteUrl } from '@/lib/maintenance';

export default function KeluargaPage() {
  const {
    household,
    currentUser,
    isOwner,
    storageMode,
    updateHouseholdName,
    addHouseholdMember,
    removeHouseholdMember,
    signOut,
    showToast,
  } = useJagaBarang();

  const [isEditingName, setIsEditingName] = useState(false);
  const [householdNameInput, setHouseholdNameInput] = useState(household.name);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');

  useEffect(() => {
    setHouseholdNameInput(household.name);
  }, [household.name]);

  const memberCount = household.members.length;
  const isFull = memberCount >= MAX_HOUSEHOLD_MEMBERS;

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const inviteLink = originUrl
    ? `${originUrl}/mulai?kode=${encodeURIComponent(household.inviteCode)}`
    : `/mulai?kode=${encodeURIComponent(household.inviteCode)}`;

  const waInviteUrl = buildWhatsAppInviteUrl(
    household.name,
    household.inviteCode,
    originUrl
  );

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      showToast(
        type === 'code'
          ? 'Kode undangan berhasil disalin!'
          : 'Tautan undangan berhasil disalin!'
      );
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      showToast('Gagal menyalin ke papan klip.', 'error');
    }
  };

  const handleSaveHouseholdName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdNameInput.trim()) return;
    await updateHouseholdName(householdNameInput.trim());
    setIsEditingName(false);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || !memberEmail.trim()) return;
    try {
      await addHouseholdMember(memberName.trim(), memberEmail.trim());
      setMemberName('');
      setMemberEmail('');
    } catch {
      // Pesan error sudah ditampilkan melalui toast
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Ruang Rumah Tangga
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Koordinasikan jadwal perawatan rumah & kendaraan bersama anggota
            keluarga atau penghuni rumah (1–{MAX_HOUSEHOLD_MEMBERS} orang).
          </p>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex self-start items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 md:hidden"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar ({currentUser?.name.split(' ')[0]})
        </button>
      </div>

      {/* Kartu Identitas Rumah Tangga & Kode Undangan */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Info Ruang Rumah Tangga */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Nama Ruang Rumah Tangga
                </span>
                {!isEditingName ? (
                  <div className="mt-0.5 flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {household.name}
                    </h2>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setIsEditingName(true)}
                        title="Ubah nama rumah tangga"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveHouseholdName}
                    className="mt-1 flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={householdNameInput}
                      onChange={(e) => setHouseholdNameInput(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingName(false);
                        setHouseholdNameInput(household.name);
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Kapasitas Anggota */}
          <div className="mt-6 rounded-xl bg-slate-50 p-4">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600">Kapasitas Ruang Bersama</span>
              <span
                className={
                  isFull
                    ? 'font-bold text-amber-700'
                    : 'font-bold text-teal-700'
                }
              >
                {memberCount} / {MAX_HOUSEHOLD_MEMBERS} Anggota
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                style={{
                  width: `${Math.min(
                    100,
                    (memberCount / MAX_HOUSEHOLD_MEMBERS) * 100
                  )}%`,
                }}
                className={`h-full rounded-full transition-all ${
                  isFull ? 'bg-amber-500' : 'bg-teal-600'
                }`}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Seluruh anggota dapat melihat daftar aset, jadwal perawatan, serta
              menandai tugas yang sudah selesai.
            </p>
          </div>
        </div>

        {/* Kartu Kode & Tautan Undangan (PRD 4.1 & 6.3) */}
        <div className="flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/80 via-white to-white p-5 shadow-sm lg:col-span-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
              Undang Anggota Keluarga
            </span>
            <p className="mt-1 text-xs text-slate-500">
              Bagikan kode atau tautan ini untuk mengundang hingga{' '}
              {MAX_HOUSEHOLD_MEMBERS - 1} anggota lain.
            </p>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-teal-200 bg-white px-4 py-3">
              <span className="font-mono text-xl font-extrabold tracking-widest text-teal-900">
                {household.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(household.inviteCode, 'code')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Disalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin Kode
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => handleCopy(inviteLink, 'link')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="h-4 w-4 text-teal-600" />
                  Tautan Undangan Tersalin!
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 text-slate-500" />
                  Salin Tautan Undangan
                </>
              )}
            </button>

            <a
              href={waInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              Kirim Undangan ke WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Daftar Anggota */}
      <section
        className={`grid grid-cols-1 gap-6 ${
          storageMode === 'local' && isOwner ? 'lg:grid-cols-3' : ''
        }`}
      >
        <div
          className={`rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm ${
            storageMode === 'local' && isOwner ? 'lg:col-span-2' : ''
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Anggota ({memberCount})
              </h2>
              <p className="text-xs text-slate-500">
                Anggota keluarga atau penghuni yang bergabung di ruang ini
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {household.members.map((member) => {
              const initials = member.name
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              const isMe = member.userId === currentUser?.id;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                        member.role === 'owner'
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {initials || 'AK'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">
                          {member.name}
                          {isMe ? ' (Anda)' : ''}
                        </span>
                        {member.role === 'owner' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                            <Crown className="h-3 w-3 text-amber-600" />
                            Pemilik
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Anggota
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {member.email ? `${member.email} • ` : ''}
                        Bergabung {formatTanggalIndo(member.joinedAt)}
                      </div>
                    </div>
                  </div>

                  {isOwner && member.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => removeHouseholdMember(member.id)}
                      title={`Keluarkan ${member.name}`}
                      className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Daftarkan Anggota Langsung (tersedia di mode lokal untuk pemilik ruang) */}
        {storageMode === 'local' && isOwner && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">
                Tambah Anggota
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Daftarkan anggota keluarga atau minta mereka membuka tautan
              undangan di atas.
            </p>

            {isFull ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <strong>Batas maksimal 10 anggota tercapai.</strong> Hapus salah
                satu anggota terlebih dahulu jika ingin mengganti anggota baru.
              </div>
            ) : (
              <form onSubmit={handleAddMember} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Anggota <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mis. Ibu Ani / Dimas"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email Anggota <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="anggota@email.id"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:text-sm"
                >
                  <UserPlus className="h-4 w-4" />
                  Tambahkan ke Keluarga
                </button>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
