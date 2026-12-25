# Jaga Barang — Pengingat Perawatan Rumah & Kendaraan (MVP v1.0)

**Jaga Barang** adalah aplikasi web *mobile-first* berbahasa Indonesia untuk membantu individu dan keluarga kecil (1–10 orang) mencatat aset rumah tangga dan kendaraan, menjadwalkan perawatan berkala, menyimpan bukti garansi/nota servis, serta menerima pengingat sebelum jadwal perawatan atau masa berlaku dokumen terlewat.

## Fitur Utama (Sesuai PRD v1.0)

- **Akun & Onboarding Cepat (`/masuk` & `/mulai`):** Daftar/Masuk → Buat Ruang Rumah Tangga (atau Mode Personal 1 orang / gabung dengan Kode Undangan) → Pilih 1–3 contoh aset dari Template Cepat → Langsung masuk ke Beranda dengan jadwal aktif.
- **Katalog Aset Rumah & Kendaraan (`/aset` & `/aset/[id]`):**
  - **Rumah:** Elektronik, Air & Plumbing, Listrik, Bangunan; lokasi ruangan, masa garansi, foto barang/kartu garansi.
  - **Kendaraan:** Motor, Mobil, Sepeda; nomor polisi, tahun produksi, odometer terakhir, masa berlaku Pajak STNK Tahunan & 5 Tahunan, foto dokumen/stiker servis.
  - Mendukung tambah, ubah, **arsipkan/pulihkan**, dan hapus aset.
- **Template Perawatan Cepat Khas Indonesia:** Cuci AC (3 bln), Kuras Toren Air (6 bln), Ganti Filter Air (3 bln), Bersihkan Tabung Mesin Cuci (6 bln), Cek Pompa Air (6 bln), Ganti Oli Motor (2 bln), Servis CVT/Rantai (6 bln), Ganti Oli Mobil (6 bln), Pajak STNK Tahunan (12 bln), dan Pajak 5 Tahunan/Ganti Plat (60 bln).
- **Dashboard Status & Prioritas (`/`):** Kartu ringkasan *Terlambat*, *Segera (H-7)*, *Total Aset*, dan *Estimasi Biaya Bulan Ini*, daftar prioritas berwarna (*Merah/Kuning/Hijau*), serta filter cepat.
- **Tandai Selesai & Riwayat Servis (`/jadwal`):** Form biaya (Rp), tanggal pengerjaan, teknisi/bengkel, catatan, unggah foto nota, *auto-reschedule* otomatis, serta rekap pengeluaran per aset maupun kategori Rumah vs Kendaraan.
- **Pengingat H-7, H-3, Hari-H & Bagikan ke WhatsApp:** Panel pengingat aplikasi + notifikasi browser, ringkasan email opsional, serta tombol bagikan ke WhatsApp per jadwal maupun seluruh daftar mendesak sekaligus.
- **Kolaborasi Ruang Rumah Tangga (`/keluarga`):** Kode & tautan undangan (maks. 10 anggota).

## Cara Menjalankan Proyek

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
3. Buka `http://localhost:3000` di browser (dapat langsung mendaftar akun baru atau menekan tombol **Coba Langsung dengan Data Contoh Keluarga** pada mode lokal).

## Menghubungkan ke Supabase (PostgreSQL + Auth + Storage + RLS)

1. Salin `.env.example` menjadi `.env.local`, lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Jalankan seluruh skrip SQL di `supabase/schema.sql` pada SQL Editor proyek Supabase Anda.
