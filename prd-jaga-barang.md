# Product Requirements Document (PRD): Jaga Barang

**Versi:** 1.0 (MVP)\
**Nama Produk:** Jaga Barang\
**Platform:** Website (Mobile-First Responsive Web App)\
**Fokus Awal:** Perawatan Rumah & Kendaraan\
**Skala Penggunaan:** 1–10 anggota per rumah tangga (keluarga/penghuni rumah)

---

## 1. Ringkasan Produk & Tujuan

**Jaga Barang** adalah aplikasi web ringan untuk membantu individu dan keluarga kecil (1–10 orang) mencatat aset rumah tangga dan kendaraan, menjadwalkan perawatan berkala, menyimpan bukti garansi/nota servis, serta menerima pengingat sebelum jadwal perawatan atau masa berlaku dokumen terlewat.

### Masalah yang Diselesaikan

1. **Lupa jadwal perawatan rutin** seperti cuci AC, kuras toren air, ganti oli motor/mobil, hingga perpanjangan pajak STNK dan SIM, yang sering berujung pada kerusakan mahal atau denda.
2. **Riwayat servis dan kartu garansi tercecer** di berbagai chat, laci, atau galeri foto sehingga sulit melacak kapan terakhir kali barang diservis dan berapa biayanya.
3. **Koordinasi rumah tangga yang terputus**, misalnya pasangan atau anggota keluarga tidak tahu apakah servis AC atau perpanjangan pajak kendaraan sudah dikerjakan atau belum.

### Tujuan MVP

Menghadirkan website fungsional yang dapat dibangun sendiri (*solo developer*) dalam waktu singkat, langsung bisa dipakai sehari-hari dengan template perawatan khas Indonesia, dan mudah dikembangkan ke fitur lanjutan (seperti notifikasi WhatsApp otomatis dan pemindaian struk AI).

---

## 2. Target Pengguna

* **Individu & Keluarga Muda (1–5 orang):** Pemilik rumah/kontrakan yang memiliki beberapa perangkat elektronik rumah (AC, mesin cuci, pompa air) serta 1–3 kendaraan (motor/mobil).
* **Penghuni Kos / Kontrakan Bersama (2–10 orang):** Perlu memantau perawatan fasilitas bersama (AC, dispenser, pompa, motor operasional) secara transparan.
* **Pengurus Aset Keluarga:** Anak atau anggota keluarga yang membantu memantau jadwal servis dan pajak kendaraan milik orang tua.

---

## 3. Ruang Lingkup Produk (MVP)

| Kategori | Masuk Lingkup MVP (In-Scope) | Di Luar Lingkup MVP (Out-of-Scope) |
| :--- | :--- | :--- |
| **Jenis Aset** | Khusus **Rumah** (elektronik, instalasi, bangunan) dan **Kendaraan** (motor, mobil, sepeda) | Stok bahan makanan/kulkas, obat-obatan, inventaris kantor/gudang skala besar |
| **Penjadwalan** | Pengingat berbasis waktu (mingguan, bulanan, tahunan, kustom) + template siap pakai Indonesia | Pelacakan GPS/OBD otomatis untuk odometer kendaraan |
| **Dokumentasi** | Unggah foto aset, foto kartu garansi, dan foto nota servis | Pemindaian OCR/AI otomatis untuk membaca nota |
| **Notifikasi** | Indikator status di dashboard, pengingat email/browser, tombol bagikan pengingat ke WhatsApp | Integrasi WhatsApp Business API otomatis berbayar (Fase 2) |
| **Kolaborasi** | Ruang rumah tangga bersama (1–10 anggota via tautan/kode undangan) | Marketplace jasa teknisi/bengkel atau sistem pembayaran |

---

## 4. Fitur Inti & Spesifikasi Fungsional

### 4.1. Manajemen Ruang Rumah Tangga (*Household*)

* Pengguna dapat membuat satu ruang rumah tangga (misalnya *"Rumah Keluarga Budi"*) atau menggunakan mode personal (1 orang).
* Pemilik ruang dapat mengundang hingga 9 anggota lain (total maksimal 10 orang) melalui tautan atau kode undangan.
* Seluruh anggota dapat melihat daftar aset, jadwal perawatan, serta menandai tugas yang sudah selesai.

### 4.2. Katalog Aset (Rumah & Kendaraan)

Pengguna dapat menambah, mengubah, mengarsipkan, dan menghapus aset dalam dua kategori utama:

* **Rumah:** Nama aset (mis. *AC Kamar Utama*), sub-kategori (*Elektronik, Air & Plumbing, Listrik, Bangunan*), merek/model, lokasi ruangan, tanggal beli, tanggal habis garansi, catatan, dan unggah foto barang/kartu garansi.
* **Kendaraan:** Nama kendaraan (mis. *Honda Vario 160*), jenis (*Motor / Mobil*), nomor polisi (opsional), tahun produksi, odometer terakhir (input manual), masa berlaku pajak STNK tahunan & 5 tahunan, catatan, dan unggah foto dokumen/stiker servis.

### 4.3. Template Perawatan Cepat (Khas Indonesia)

Saat menambahkan aset, sistem menawarkan daftar jadwal perawatan rekomendasi yang bisa langsung dicentang agar pengguna tidak repot mengetik dari awal:

| Kategori | Contoh Aset | Rekomendasi Jadwal Bawaan | Interval Default |
| :--- | :--- | :--- | :--- |
| **Rumah** | AC | Cuci filter & unit AC | Setiap 3 bulan |
| **Rumah** | Toren / Tangki Air | Kuras dan bersihkan toren | Setiap 6 bulan |
| **Rumah** | Filter Air / Dispenser | Ganti cartridge filter / bersihkan galon | Setiap 3 bulan |
| **Rumah** | Pompa Air / Mesin Cuci | Pembersihan tabung & cek kebocoran | Setiap 6 bulan |
| **Kendaraan** | Motor | Ganti oli mesin & cek rem | Setiap 2 bulan |
| **Kendaraan** | Motor | Servis CVT / cek rantai & busi | Setiap 6 bulan |
| **Kendaraan** | Mobil | Ganti oli mesin & filter oli | Setiap 6 bulan |
| **Kendaraan** | Motor & Mobil | Pajak STNK Tahunan | Setiap 12 bulan |
| **Kendaraan** | Motor & Mobil | Pajak 5 Tahunan & Ganti Plat | Setiap 60 bulan |

### 4.4. Dashboard Status & Prioritas

Halaman utama menampilkan ringkasan kondisi seluruh aset secara instan:

* **Kartu Ringkasan:** Total aset (Rumah & Kendaraan), jumlah perawatan **Terlambat**, jumlah perawatan **Segera (H-7)**, dan estimasi total biaya perawatan bulan ini.
* **Daftar Jadwal Mendatang** dengan kode warna yang jelas:
  * **Merah (Terlambat):** Melewati tanggal jatuh tempo.
  * **Kuning (Segera):** Jatuh tempo dalam 7 hari ke depan.
  * **Hijau (Aman):** Masih lebih dari 7 hari lagi.
* **Filter Cepat:** Semua, Khusus Rumah, Khusus Kendaraan, atau Hanya yang Mendesak.

### 4.5. Penandaan Selesai & Riwayat Servis (*Service Log*)

* Setiap jadwal memiliki tombol **"Tandai Selesai"**.
* Saat ditekan, muncul form ringkas untuk mencatat: tanggal pengerjaan, biaya servis (Rp), nama bengkel/teknisi, catatan tambahan, dan unggah foto nota (opsional).
* **Auto-Reschedule:** Begitu disimpan, sistem otomatis mencatat riwayat ke *Service Log* dan menghitung tanggal jatuh tempo berikutnya berdasarkan interval yang diatur.
* Pengguna dapat melihat total pengeluaran perawatan per aset atau per kategori (Rumah vs Kendaraan).

### 4.6. Pengingat & Bagikan ke WhatsApp

* Pengingat otomatis di aplikasi (dan opsional via email) pada **H-7**, **H-3**, dan **Hari-H**.
* Tombol **"Bagikan ke WhatsApp"** (`wa.me`) pada tiap jadwal atau daftar mendesak yang menghasilkan pesan teks rapi berisi nama barang, tugas perawatan, dan tanggal jatuh tempo untuk diteruskan ke grup keluarga atau teknisi langganan.

---

## 5. Arsitektur Data (Skema Utama)

| Tabel / Entitas | Kolom Utama | Keterangan |
| :--- | :--- | :--- |
| `users` | `id`, `name`, `email`, `avatar_url`, `created_at` | Akun pengguna |
| `households` | `id`, `name`, `invite_code`, `owner_id`, `created_at` | Ruang bersama (maks. 10 anggota) |
| `household_members` | `id`, `household_id`, `user_id`, `role` (`owner`/`member`), `joined_at` | Relasi keanggotaan |
| `assets` | `id`, `household_id`, `category` (`home`/`vehicle`), `sub_category`, `name`, `brand_model`, `location_or_plate`, `purchase_date`, `warranty_expiry`, `odometer_km`, `image_url`, `notes` | Data aset rumah & kendaraan |
| `maintenance_schedules` | `id`, `asset_id`, `title`, `interval_value`, `interval_unit` (`days`/`weeks`/`months`/`years`), `last_done_date`, `next_due_date`, `reminder_days_before`, `is_active` | Jadwal perawatan rutin per aset |
| `maintenance_logs` | `id`, `schedule_id`, `asset_id`, `completed_by`, `completed_date`, `cost_idr`, `vendor_name`, `notes`, `receipt_url` | Riwayat servis & biaya |

---

## 6. Alur Pengguna Utama (User Flows)

1. **Onboarding Cepat (< 2 menit):** Daftar/Masuk → Buat Ruang Rumah Tangga → Pilih 1–3 contoh aset dari Template Cepat (mis. AC & Motor) → Langsung masuk ke Dashboard dengan jadwal aktif.
2. **Menandai Perawatan Selesai:** Buka Dashboard → Klik *"Tandai Selesai"* pada kartu *"Cuci AC Kamar Utama"* → Isi biaya Rp75.000 & nama teknisi → Simpan → Jadwal otomatis bergeser 3 bulan ke depan dan riwayat tersimpan.
3. **Mengundang Anggota Keluarga:** Buka Pengaturan Rumah → Salin kode/tautan undangan → Kirim ke pasangan/keluarga → Anggota masuk dan langsung melihat daftar perawatan yang sama.

---

## 7. Persyaratan Non-Fungsional & Tech Stack Rekomendasi

* **Desain & Responsivitas:** *Mobile-first* (nyaman diakses dari browser HP saat sedang di bengkel atau di rumah) sekaligus rapi di desktop.
* **Lokalisasi Indonesia:** Bahasa Indonesia yang natural dan ramah, format mata uang Rupiah (`Rp 150.000`), dan format tanggal Indonesia (`25 Des 2026`).
* **Rekomendasi Tech Stack (Solo Developer):**
  * **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + Lucide Icons (atau shadcn/ui).
  * **Backend & Database:** Supabase (PostgreSQL + Auth + Storage untuk foto nota/garansi + Row Level Security).
  * **Deployment:** Vercel (gratis untuk tahap awal).

---

## 8. Rencana Pengembangan Pasca-MVP (Fase 2)

1. **Notifikasi WhatsApp Otomatis:** Integrasi bot WA untuk mengirim pengingat H-3 langsung ke chat pengguna.
2. **Scan Nota & Kartu Garansi dengan AI (OCR):** Foto struk bengkel atau faktur pembelian untuk mengisi otomatis biaya, tanggal, dan masa garansi.
3. **Pelacak Odometer Pintar:** Pengingat ganti oli kendaraan berdasarkan estimasi pemakaian kilometer harian.
4. **Laporan Tahunan (PDF/CSV):** Rekap total biaya perawatan rumah dan kendaraan per tahun untuk perencanaan anggaran keluarga.