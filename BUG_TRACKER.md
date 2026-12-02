# Bug Tracker SIM-LSP

Status di bawah ini membedakan perubahan yang sudah masuk Git dari perilaku yang sudah diuji pada perangkat/situs. Prioritas: **P0** menghentikan layanan/risiko data serius; **P1** alur inti atau keamanan; **P2** gangguan penting dengan alternatif; **P3** perbaikan kualitas.

| ID | Prioritas | Status | Ringkasan | Bukti / langkah berikutnya |
|---|---|---|---|---|
| SIM-028 | P1 | Kandidat v1.6.35; uji Pemilik Sistem tertunda | Halaman Kelola Akun menampilkan pesan layanan belum aktif saat membuat kode aktivasi. | v1.6.34 belum mengatasi gejala. Kandidat mengganti `functions.invoke()` dengan `fetch()` langsung agar bearer JWT dan publishable key terkirim jelas, serta memetakan HTTP 401/403/404 terpisah. Uji buat satu kode setelah rilis. |
| SIM-027 | P1 | Web/Edge Function v1.6.33 terbit; backup nyata tertunda | Backup otomatis gagal total bila satu foto historis memiliki path Storage yang tidak lagi memenuhi pola saat ini. | Bukti panel 1 Des 2026: tiket `MI-26-052` menghentikan backup sebelum unggah. Commit `12ddd64`; Pages run `46670927256` dan Edge Function run `46670927283` sukses. Fungsi kini mencadangkan JSON/Excel dan foto valid, lalu mencatat metadata lampiran bermasalah di JSON serta status backup. Jalankan backup uji; periksa folder Drive dan catatan tanpa mengubah tiket historis. |
| SIM-026 | P2 | Fitur tema dilepas; Web v1.6.31 terbit; pemeriksaan visual pengguna tertunda | Efek tema kustom tidak berjalan konsisten pada perangkat pengguna. | Commit `c8e89c2`; Pages run `46636717076` sukses. Situs menyajikan v1.6.31/cache v45 tanpa loader atau aset tema aktif. Field global tetap dipertahankan di payload bersama. Fitur dihentikan, efeknya tidak diverifikasi pada perangkat. |
| SIM-025 | P1 | Web v1.6.28 terbit; verifikasi perangkat pengguna tertunda | Tombol Keluar dapat tetap menampilkan sesi aktif saat permintaan logout Supabase gagal atau menunggu respons. | Commit `de95114`; Pages run `46624687731` sukses dan situs mengirim v1.6.28/cache v42. Perbaikan memakai scope `local`, penanganan error, fallback sesi lokal, dan Supabase JS v2.120.0. Verifikasi logout pada browser/APK serta sesi perangkat lain masih diperlukan. |
| SIM-024 | P1 | **Selesai** (Web v1.6.24) | Setelah foto diambil lewat kamera Android dan dikonfirmasi, aplikasi refresh sebelum foto tampak di form. | Commit `51f7c06` (Web v1.6.24, cache v38). Pengguna mengonfirmasi pada APK Android fisik (1 Des 2026): izin kamera Chrome berhasil, **Ambil foto** laporan Perbaikan & foto hasil kerja Admin tampil dan tersimpan tanpa refresh, serta **Pilih dari HP** berjalan normal. |
| SIM-023 | P2 | Implementasi masuk `main`; verifikasi visual tertunda | Kolom antrean desktop lebar tidak sejajar saat teks status berbeda panjang. | Commit `d03e2a5`, aturan grid desktop dan cache v37. Periksa situs pada layar desktop fullscreen serta windowed; pastikan ponsel tetap baik. |
| SIM-022 | P1 | Perbaikan database tercatat diterapkan; uji pengguna tertunda | Kirim komentar gagal dengan `record "new" has no field "by"`. | Commit `2ad25d0`; arsip menyatakan migrasi Supabase diterapkan dan kegagalan notifikasi diisolasi. Uji kirim komentar dan notifikasi pada tiket uji. |
| SIM-021 | P2 | Web v1.6.22; verifikasi Android nyata tertunda | Form foto sebelumnya hanya membuka galeri, dan sebagian upload gagal. | Commit `74575ec` mencatat pilihan kamera/galeri dan HEIC/HEIF. Uji kamera langsung, galeri, izin, ukuran/format, dan upload pada beberapa Android/browser. |
| AUD-001 | P1 | Perlu audit handler, belum dinyatakan bug | Beberapa Edge Function mengatur `verify_jwt = false`. | `supabase/config.toml`; audit handler per fungsi untuk validasi token, identitas, dan peran. Jangan menyimpulkan celah hanya dari flag gateway. |
| AUD-002 | P1 | Risiko yang perlu diuji | Konflik sinkronisasi atau cache lama berpotensi menimpa data baru. | Telusuri alur tulis/muat ulang di `index.html` dan `phase1.js`; uji dua sesi/perangkat dan kegagalan jaringan dengan data uji. |
| AUD-003 | P1 | Proses rilis perlu dipastikan | SQL, Edge Functions, dan web memiliki alur deployment berbeda. | Cocokkan setiap perubahan dengan workflow terkait dan checklist pascarilis; pastikan status server dicatat terpisah dari status Git. |
| AUD-004 | P2 | Fakta konfigurasi; keputusan diperlukan | Dependency Supabase browser memakai major range `@2` dari CDN; workflow CLI memakai `latest`. | `index.html`, `.github/workflows/deploy-supabase-functions.yml`. Tinjau strategi pin versi dan pembaruan terjadwal sebelum mengubahnya. |
| AUD-005 | P2 | Batasan source | Repo memuat APK tetapi source/build Android tidak ditemukan. | README mencatat APK v1.3/versionCode 4. Tentukan repo/build reproducible dan tata kelola signing untuk rilis Android berikutnya. |
| AUD-006 | P2 | Perlu penelusuran | Penanganan pesan error lintas layanan mungkin belum seragam. | Audit jalur kegagalan Auth, RPC, Storage, Drive, dan push; kumpulkan contoh error tanpa data sensitif. |

## Aturan pembaruan

- Gunakan ID stabil; jangan menghapus temuan selesai, ubah status menjadi **Selesai** dan tautkan commit/rilis.
- Untuk bug baru, catat gejala, versi/perangkat/peran, langkah reproduksi, bukti, dampak, dan hasil verifikasi.
- “Diperbaiki di kode” berbeda dari “terverifikasi pada layanan/perangkat”.
- Jangan menempelkan sandi, token, foto privat, atau data pribadi ke tracker.
