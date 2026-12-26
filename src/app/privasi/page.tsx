'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  EyeOff,
  FileLock2,
  Lock,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useJagaBarang } from '@/context/JagaBarangContext';

export default function PrivasiPage() {
  const { authStatus, hasHousehold } = useJagaBarang();
  const backHref =
    authStatus === 'signedIn' ? (hasHousehold ? '/' : '/mulai') : '/masuk';
  const backLabel =
    authStatus === 'signedIn'
      ? hasHousehold
        ? 'Kembali ke Beranda'
        : 'Kembali ke Onboarding'
      : 'Kembali ke Halaman Masuk';

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-teal-700 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 ring-1 ring-inset ring-teal-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          Kepatuhan UU PDP
        </span>
      </div>

      <article className="space-y-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
        <header className="border-b border-slate-100 pb-5">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Kebijakan Privasi & Pelindungan Data Pribadi
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <strong>Jaga Barang</strong> berkomitmen melindungi privasi keluarga
            Anda sesuai prinsip Undang-Undang Nomor 27 Tahun 2022 tentang
            Pelindungan Data Pribadi (UU PDP) Republik Indonesia.
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Terakhir diperbarui: 25 Des 2026
          </p>
        </header>

        {/* 1. Data yang Dikumpulkan */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="h-5 w-5 text-teal-700" />
            <h2>1. Data yang Kami Kumpulkan & Tujuannya</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Kami menerapkan prinsip <strong>minimasi data</strong> — hanya
            memproses informasi yang benar-benar diperlukan untuk mengingatkan
            jadwal perawatan Rumah dan Kendaraan Anda:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>
              <strong>Data Akun & Keanggotaan:</strong> Nama tampilan dan alamat
              email untuk identifikasi anggota di dalam ruang rumah tangga
              (maksimal 10 orang).
            </li>
            <li>
              <strong>Data Aset & Jadwal Servis:</strong> Nama perangkat rumah
              atau kendaraan, merek, masa garansi, jadwal perawatan, serta
              catatan biaya servis.
            </li>
            <li>
              <strong>Data Opsional:</strong> Nomor polisi kendaraan serta foto
              barang/kartu garansi/nota servis sepenuhnya <em>opsional</em> dan
              dapat dikosongkan kapan saja.
            </li>
          </ul>
        </section>

        {/* 2. Pembersihan Metadata EXIF & Privasi WhatsApp */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <EyeOff className="h-5 w-5 text-teal-700" />
            <h2>2. Pembersihan Lokasi GPS & Privasi Pesan WhatsApp</h2>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>
              <strong>Pembersihan Otomatis EXIF/GPS:</strong> Setiap foto yang
              Anda unggah diproses ulang terlebih dahulu untuk menghapus
              metadata EXIF kamera, sehingga koordinat GPS lokasi rumah Anda
              tidak ikut tersimpan.
            </li>
            <li>
              <strong>Anjuran Sensor Dokumen:</strong> Jika Anda mengunggah foto
              STNK atau faktur pembelian, kami menyarankan untuk menutup/menyensor
              NIK, nomor rangka, atau alamat lengkap yang tidak diperlukan.
            </li>
            <li>
              <strong>Redaksi Pesan WhatsApp:</strong> Fitur{' '}
              <em>&ldquo;Bagikan ke WhatsApp&rdquo;</em> dirancang agar{' '}
              <strong>tidak pernah</strong> menyertakan nomor polisi, lokasi
              detail ruangan/alamat rumah, ataupun token rahasia ke dalam teks
              pesan otomatis — hanya nama aset, nama tugas perawatan, dan
              tanggal jatuh tempo.
            </li>
          </ul>
        </section>

        {/* 3. Isolasi & Keamanan Penyimpanan */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileLock2 className="h-5 w-5 text-teal-700" />
            <h2>3. Isolasi Antar Rumah Tangga & Penyimpanan Dokumen</h2>
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
            <li>
              <strong>Isolasi Ketat (Row Level Security):</strong> Setiap aset,
              jadwal, dan riwayat biaya diisolasi berdasarkan ruang rumah tangga.
              Pengguna di luar ruang keluarga Anda tidak dapat membaca atau
              mengubah data Anda.
            </li>
            <li>
              <strong>Penyimpanan Privat & Tautan Sementara:</strong> Pada mode
              cloud (Supabase), file unggahan (maksimal 5 MB, format
              JPG/PNG/WebP/PDF) disimpan di dalam <em>Private Bucket</em> dan
              hanya diakses melalui <em>Signed URL</em> sementara (30 menit),
              bukan URL publik permanen.
            </li>
            <li>
              <strong>Kode Undangan Kriptografis 48 Jam:</strong> Kode undangan
              keluarga dibuat secara acak kriptografis (20 karakter), otomatis
              kedaluwarsa dalam 48 jam, dan dapat direset atau dicabut kapan
              saja oleh pemilik ruang.
            </li>
          </ul>
        </section>

        {/* 4. Hak Subjek Data & Penghapusan Akun */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Trash2 className="h-5 w-5 text-rose-600" />
            <h2>4. Hak Anda & Penghapusan Akun Permanen</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Sesuai UU PDP, Anda memegang kendali penuh untuk melihat,
            memperbarui, mengarsipkan, maupun menghapus seluruh data pribadi
            Anda secara mandiri tanpa birokrasi rumit.
          </p>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Lock className="h-4 w-4 text-teal-700" />
              Cara Menghapus Akun & Seluruh Data:
            </div>
            <p className="mt-1">
              Buka menu <strong>Keluarga</strong> → gulir ke bagian{' '}
              <strong>Privasi & Penghapusan Data</strong> → tekan tombol{' '}
              <strong>&ldquo;Hapus Akun & Semua Data&rdquo;</strong> dan selesaikan
              konfirmasi ganda. Seluruh akun, ruang rumah tangga yang Anda
              miliki, aset, jadwal, riwayat servis, serta dokumen unggahan akan
              dihapus secara permanen.
            </p>
          </div>
        </section>
      </article>
    </div>
  );
}
