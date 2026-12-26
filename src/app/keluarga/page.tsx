'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';
import { MAX_HOUSEHOLD_MEMBERS } from '@/lib/storage';
import { formatTanggalIndo } from '@/lib/format';
import { buildWhatsAppInviteUrl } from '@/lib/maintenance';
import { isInviteExpired } from '@/lib/ids';

const DELETE_CONFIRM_PHRASE = 'HAPUS DATA';

function formatExpiryInfo(expiresAt?: string): string {
  if (!expiresAt) return 'Tidak aktif';
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return 'Tidak aktif';
  const diffMs = ts - Date.now();
  if (diffMs <= 0) return 'Kedaluwarsa (lewat 48 jam)';
  const hoursLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  return `Aktif • kedaluwarsa dalam ~${hoursLeft} jam`;
}

export default function KeluargaPage() {
  const router = useRouter();
  const {
    household,
    currentUser,
    isOwner,
    storageMode,
    updateHouseholdName,
    regenerateInviteCode,
    revokeInviteCode,
    addHouseholdMember,
    removeHouseholdMember,
    deleteAccountAndAllData,
    signOut,
    showToast,
  } = useJagaBarang();

  const [isEditingName, setIsEditingName] = useState(false);
  const [householdNameInput, setHouseholdNameInput] = useState(household.name);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');

  // State dialog konfirmasi ganda "Hapus Akun & Semua Data" (UU PDP)
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleteAckChecked, setDeleteAckChecked] = useState(false);
  const [deletePhraseInput, setDeletePhraseInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setHouseholdNameInput(household.name);
  }, [household.name]);

  const memberCount = household.members.length;
  const isFull = memberCount >= MAX_HOUSEHOLD_MEMBERS;

  const hasActiveInvite =
    Boolean(household.inviteCode) &&
    !isInviteExpired(household.inviteExpiresAt);

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : '';
  const inviteLink = hasActiveInvite
    ? originUrl
      ? `${originUrl}/mulai?kode=${encodeURIComponent(household.inviteCode)}`
      : `/mulai?kode=${encodeURIComponent(household.inviteCode)}`
    : '';

  const waInviteUrl = hasActiveInvite
    ? buildWhatsAppInviteUrl(household.name, household.inviteCode, originUrl)
    : '#';

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    if (!text) return;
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
      // Error sudah ditampilkan melalui toast
    }
  };

  const closeDeleteModal = () => {
    setDeleteStep(0);
    setDeleteAckChecked(false);
    setDeletePhraseInput('');
  };

  const handleFinalDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletePhraseInput.trim().toUpperCase() !== DELETE_CONFIRM_PHRASE) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteAccountAndAllData();
      closeDeleteModal();
      router.replace('/masuk');
    } catch {
      // Error sudah ditampilkan oleh context
    } finally {
      setIsDeleting(false);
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
                      maxLength={80}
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

        {/* Kartu Kode & Tautan Undangan Kriptografis (Masa Berlaku 48 Jam) */}
        <div className="flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/80 via-white to-white p-5 shadow-sm lg:col-span-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                Kode Undangan Keluarga
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  hasActiveInvite
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                <Clock className="h-3 w-3" />
                {hasActiveInvite
                  ? formatExpiryInfo(household.inviteExpiresAt)
                  : household.inviteCode
                  ? 'Kedaluwarsa'
                  : 'Dicabut'}
              </span>
            </div>

            {hasActiveInvite ? (
              <div className="mt-3 space-y-2 rounded-xl border border-teal-200 bg-white p-3.5">
                <div className="break-all font-mono text-sm font-extrabold tracking-wider text-teal-900">
                  {household.inviteCode}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(household.inviteCode, 'code')}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Kode Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Salin Kode Undangan
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-600">
                {household.inviteCode
                  ? 'Kode undangan telah melewati masa berlaku 48 jam.'
                  : 'Kode undangan saat ini telah dicabut oleh pemilik ruang.'}{' '}
                {isOwner && 'Buat kode baru di bawah jika ingin mengundang anggota.'}
              </div>
            )}

            {/* Kontrol Pemilik: Reset (48 Jam) atau Cabut Kode Undangan */}
            {isOwner && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={regenerateInviteCode}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {hasActiveInvite ? 'Reset Kode (48 Jam)' : 'Buat Kode Baru'}
                </button>
                {household.inviteCode && (
                  <button
                    type="button"
                    onClick={revokeInviteCode}
                    title="Cabut dan nonaktifkan kode undangan saat ini"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Cabut
                  </button>
                )}
              </div>
            )}
          </div>

          {hasActiveInvite && (
            <div className="mt-4 space-y-2 border-t border-teal-100 pt-3">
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
          )}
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
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Keluarkan</span>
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
                <strong>Batas maksimal 10 anggota tercapai.</strong> Keluarkan
                salah satu anggota terlebih dahulu jika ingin mengganti anggota.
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
                    maxLength={80}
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
                    maxLength={120}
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

      {/* Kartu Privasi Data & Penghapusan Akun (UU PDP) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">
                Privasi & Pelindungan Data Pribadi (UU PDP)
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Pelajari bagaimana data rumah tangga Anda dilindungi atau hapus
              akun beserta seluruh data secara permanen kapan saja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/privasi"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Baca Kebijakan Privasi
            </Link>
            <button
              type="button"
              onClick={() => setDeleteStep(1)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Akun & Semua Data
            </button>
          </div>
        </div>
      </section>

      {/* Modal Konfirmasi Ganda: Hapus Akun & Semua Data */}
      {deleteStep > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          onClick={closeDeleteModal}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                    Konfirmasi Tahap {deleteStep} dari 2
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Hapus Akun & Semua Data
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {deleteStep === 1 ? (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Tindakan ini akan menghapus akun{' '}
                  <strong>{currentUser?.email}</strong> secara permanen dan{' '}
                  <strong>tidak dapat dibatalkan</strong>:
                </p>
                <ul className="list-disc space-y-1 rounded-xl bg-rose-50/70 p-3.5 pl-7 text-xs text-rose-900">
                  {isOwner ? (
                    <>
                      <li>
                        Seluruh ruang <strong>{household.name}</strong> beserta
                        keanggotaan di dalamnya
                      </li>
                      <li>
                        Seluruh data aset Rumah & Kendaraan, jadwal perawatan,
                        dan riwayat pengeluaran
                      </li>
                      <li>
                        Seluruh foto barang, kartu garansi, dan dokumen nota
                      </li>
                    </>
                  ) : (
                    <>
                      <li>Profil akun dan akses keanggotaan Anda dari ruang ini</li>
                      <li>Sesi masuk dan preferensi perangkat Anda</li>
                    </>
                  )}
                </ul>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={deleteAckChecked}
                    onChange={(e) => setDeleteAckChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <span>
                    Saya memahami bahwa seluruh data yang dihapus tidak dapat
                    dipulihkan kembali.
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!deleteAckChecked}
                    onClick={() => setDeleteStep(2)}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-40"
                  >
                    Lanjut ke Konfirmasi Akhir →
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFinalDeleteAccount} className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Sebagai konfirmasi akhir, ketik{' '}
                  <strong className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-rose-700">
                    {DELETE_CONFIRM_PHRASE}
                  </strong>{' '}
                  pada kolom di bawah ini:
                </p>

                <input
                  type="text"
                  required
                  autoFocus
                  placeholder={`Ketik ${DELETE_CONFIRM_PHRASE}`}
                  value={deletePhraseInput}
                  onChange={(e) => setDeletePhraseInput(e.target.value)}
                  className="w-full rounded-xl border border-rose-300 px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-slate-900 focus:border-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(1)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isDeleting ||
                      deletePhraseInput.trim().toUpperCase() !==
                        DELETE_CONFIRM_PHRASE
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isDeleting ? 'Menghapus...' : 'Hapus Permanen Sekarang'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
