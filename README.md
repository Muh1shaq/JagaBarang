# Jaga Barang — Pengingat Perawatan Rumah & Kendaraan

**Jaga Barang** adalah aplikasi web MVP (*mobile-first*) berbahasa Indonesia untuk membantu keluarga atau penghuni rumah (1–10 orang) mengelola aset **Rumah** dan **Kendaraan**, menjadwalkan perawatan berkala, menyimpan foto kartu garansi/nota servis, serta membagikan pengingat ke WhatsApp.

## Fitur Utama (MVP)

- **Beranda (Dashboard Prioritas):** 4 kartu KPI (*Terlambat*, *Segera ≤ 7 Hari*, *Total Aset*, *Biaya Bulan Ini*), daftar perawatan prioritas berurut otomatis, filter cepat, tombol **Tandai Selesai** (*auto-reschedule*), dan **Bagikan ke WhatsApp**.
- **Katalog & Detail Aset (`/aset` & `/aset/[id]`):** Khusus kategori **Rumah** dan **Kendaraan** lengkap dengan status sisa masa garansi, unggah foto barang/kartu garansi, jadwal kustom, dan tab riwayat servis + total biaya kumulatif.
- **Template Perawatan Cepat:** Tambah aset beserta jadwal rekomendasi khas Indonesia (Cuci AC, Kuras Toren, Ganti Oli Motor/Mobil, Pajak STNK Tahunan & 5 Tahunan) dalam 1–2 klik.
- **Jadwal & Riwayat Pengeluaran (`/jadwal`):** Pencarian dan filter status jadwal rutin + perbandingan pengeluaran kategori **Rumah vs Kendaraan**.
- **Ruang Keluarga (`/keluarga`):** Kelola nama rumah tangga, salin kode/tautan undangan, kirim undangan ke WhatsApp, dan kelola anggota (maksimal 10 orang).
- **Mode Penyimpanan Ganda (`localStorage` + Siap Supabase):** Langsung berjalan tanpa konfigurasi server dengan data awal (*seed*) realistis Indonesia, dan otomatis terhubung ke Supabase jika variabel environment diisi.

## Cara Menjalankan Proyek

1. Instal dependensi:
   ```bash
   npm install
   ```

2. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

3. Buka `http://localhost:3000` di browser.

## Menghubungkan ke Supabase (Opsional)

1. Salin `.env.example` menjadi `.env.local` lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Jalankan skrip SQL di `supabase/schema.sql` pada SQL Editor proyek Supabase Anda.
