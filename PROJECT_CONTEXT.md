# Konteks Proyek SIM-LSP

Dokumen ini menjadi ringkasan kerja untuk pengembang dan Codex. Perbarui saat arsitektur, aturan produk, atau status rilis berubah.

## Tujuan dan pengguna

SIM-LSP adalah aplikasi Sarana Prasarana Madrasah Darul Falah untuk pelaporan, antrean tindak lanjut, pengelolaan aset, informasi, dan pencadangan. Pengguna utama ialah Warga Madrasah, Sarpras/Admin, dan Pemilik Sistem. Ahmad Zainal Arifin adalah Pemilik Sistem.

## Arsitektur yang ditemukan

- **Web:** HTML, CSS, dan JavaScript tanpa bundler yang tercatat; PWA dengan `manifest.webmanifest` dan `sw.js`.
- **Hosting:** GitHub Pages. Workflow `.github/workflows/deploy-pages.yml` dipicu push ke `main`.
- **Backend bersama:** Supabase Auth, PostgreSQL, RPC, Storage, dan Edge Functions. Migrasi SQL berada di `supabase/migrations/`; skrip operasional di `supabase/sql/`.
- **Layanan terhubung:** Google Drive untuk backup; Firebase Cloud Messaging dan Web Push untuk notifikasi.
- **Android:** repo berisi `SIM-LSP-Android.apk`, tetapi source/build APK tidak disimpan di repo. Source TWA lokal yang ditemukan menunjukkan APK membuka konten web lewat Chrome, bukan WebView yang dikelola aplikasi.
- **iOS:** konfigurasi atau source iOS tidak ditemukan di repo.

`index.html` memuat Supabase JS dari jsDelivr; modul UI dan alur khusus tersebar di `phase1.js`, `report-merge.js`, `asset-report-link.js`, `report-suggestions.js`, dan `asset-usage-picker.js`. Modul browser memanggil Supabase Auth, RPC, dan Storage. Edge Functions menjadi perantara untuk operasi server seperti kelola akun, Drive backup, serta pengiriman notifikasi.

## Aturan produk yang wajib dijaga

1. Peran Warga, Sarpras/Admin, dan Pemilik Sistem menentukan data dan operasi yang boleh dilihat/dijalankan. Informasi sensitif hanya untuk pengelola/pemilik sesuai kode dan kebijakan.
2. Supabase adalah sumber data bersama. Hindari cache lokal lama menimpa data baru; perubahan penting perlu mempertimbangkan sinkronisasi dan pemulihan jika gagal.
3. Laporan perbaikan hanya mengubah aset yang ditautkan secara eksplisit. Tiket tidak membuat aset otomatis. Kondisi/status aset mengikuti tahap verifikasi, pengerjaan, dan keputusan akhir Admin.
4. Tiket pengadaan belum menambah inventaris sebelum hasil dicatat dan tiket diselesaikan. Edit pengadaan selesai harus menyelaraskan transaksi dan stok dengan aman.
5. Lokasi/objek formulir berasal dari katalog resmi. Isian warga bukan saran global sampai diverifikasi pengelola.
6. Laporan serupa tidak digabung otomatis. Kode tiket pelapor dipertahankan; perkembangan tiket induk diselaraskan ke peserta.
7. Status, komentar relevan, alasan penundaan, dan alasan penolakan harus tersimpan dan ikut ekspor sesuai hak akses.
8. UI harus nyaman di ponsel; tata letak desktop juga harus konsisten pada lebar layar besar.

## Status rilis yang tercatat

- **Web v1.6.47** (9 Des 2026, commit `b3557e8`): penghapusan laporan langsung menunggu RPC sebelum mengonfirmasi keberhasilan; kegagalan sinkronisasi memulihkan state lokal. Merge revisi mempertahankan hapusan tanpa konflik dan menandai hapus-vs-edit sebagai konflik; tindakan permanen tetap khusus Pemilik Sistem sesuai RPC. Cache shell `simlsp-shell-v61`; Pages run `48262588376` sukses dan HTTP live mengonfirmasi versi/cache serta status 200 pada file utama. Uji penghapusan tiket di perangkat pengguna setelah rilis masih tertunda.
- **Web v1.6.44** (6 Des 2026): panel **Lupa kata sandi?** membuka WhatsApp Admin/Sarpras dengan username yang diisi atau placeholder `(SILAHKAN DI ISI)`; alur login dan pendaftaran tidak berubah. Cache Service Worker `simlsp-shell-v58`.
- **Web v1.6.43** (6 Des 2026, commit `d917f73`): tiket perbaikan mendukung hingga 10 baris material gudang pada `report.assetUsages`; transaksi stok menyimpan `usageLineId`, stok diperiksa sekaligus, tiket lama dibaca lewat field tunggal, dan Warga melihat daftar material secara baca-saja. Cache Service Worker `simlsp-shell-v57`; Pages run `47638205295` sukses dan cek HTTP live memastikan versi/cache terbit. Uji langsung dengan akun Admin/Warga di situs produksi masih perlu dicatat.
- **Web v1.6.42** (4 Des 2026, commit `7626e31`): meningkatkan panel **Pemberitahuan** di `phase1.js` & `phase1.css` terinspirasi Facebook untuk menangani penumpukan notifikasi: tab filter **Semua** | **Belum dibaca (N)** (tab belum dibaca melakukan query langsung `is_read=false`), tombol **Tandai semua dibaca**, pengelompokan aktivitas per tiket/info dengan tombol buka-tutup `+N aktivitas sebelumnya` dan **✓ Tandai dibaca** per grup (serta otomatis menandai seluruh notifikasi belum dibaca dalam grup yang sama saat tiket dibuka), pemisah waktu **Hari ini** / **Sebelumnya** (WIB) dengan waktu relatif & ikon jenis, serta paginasi **Muat lebih banyak** per 20 item. Cache service worker dinaikkan ke `simlsp-shell-v56`.
- **Web v1.6.40–v1.6.41** (3 Des 2026, commit `81717fa` & `0c749fa`): merancang ulang kartu widget **Info Madrasah** di Dashboard dan halaman **Informasi Madrasah** (`?view=info`). Memperbaiki lencana kategori yang sebelumnya melebar 100% dan konflik spesifisitas CSS warna pill (`0c749fa`), menambah tanggal posting, lencana `📌 Disematkan`, indikator lampiran, serta tombol **Buka semua info →** pada detail Dashboard. Halaman **Informasi Madrasah** kini menampilkan kartu dalam grid responsif (`.phase1-info-grid`), tombol **Edit posting** dari Dashboard otomatis berpindah ke `?view=info` dan membuka editor, serta penghapusan posting membersihkan state detail/edit yang aktif. Cache service worker dinaikkan ke `simlsp-shell-v55`. Pages run `47074993764` (`81717fa`) sukses; run `47075706140` (`0c749fa`) gagal pada tahap internal `deploy-pages` sehingga rilis `v1.6.41` diterbitkan ulang lewat commit dokumentasi.
- **Web v1.6.39** (3 Des 2026, commit `c510f6f`): lencana `SIM-LSP` pada Beranda Warga (`renderCitizenDashboard`) diubah menjadi tombol foto profil interaktif (`phase1EnsureCitizenAvatarMark`) yang membuka modal pratinjau foto ukuran besar ala WhatsApp (`#phase1AvatarModal`) beserta tombol **Pasang foto / Ganti foto** dan **Hapus foto** yang terhubung langsung ke helper unggah/kompresi `user-avatars` (`phase1UploadAvatarFile`), sambil mempertahankan tombol avatar kecil di header kanan atas untuk membuka **Data perangkat**. Cache service worker dinaikkan ke `simlsp-shell-v53`. Pages run `47070445412` sukses dan berkas live terverifikasi via HTTP.
- **Web v1.6.38** (3 Des 2026, commit `b9d224a`): profil inventaris area pada `index.html` kini membuka tampilan ringkas **5 kolom** secara default (`Nama Aset`, `Stok`, `Status & Kondisi`, `Keterangan & Tanggal`, `Aksi` untuk Admin; 4 kolom untuk Warga) dengan tombol **Semua kolom** / **Tampilan ringkas** untuk melihat seluruh 12 kolom teknis atau mengedit sebaris lewat tombol **Edit**. Cache service worker dinaikkan ke `simlsp-shell-v52`. Pages run `47068358230` sukses; pemeriksaan HTTP dan browser live pada `?view=assets` mengonfirmasi 0 error console, tabel ringkas `E PENCAK` muat tanpa scroll horizontal pada `1366x768` (`1163.33px <= 1178.67px`), toggle ke 12 kolom dan kembali berjalan normal, serta 0 page-level overflow pada `390x844`.
- **Web v1.6.37** (3 Des 2026, commit `ec6e8e4`): memperbaiki `openEdit` pada `SIM-LSP-Daftar.html` (menghilangkan `ReferenceError: openEdit is not defined` dan mengaktifkan tombol **Ubah** per baris akun sambil tetap mengunci role Pemilik Sistem), melebarkan kartu Kelola Akun desktop (`.card.is-wide`) agar 7 kolom tabel tidak terpotong di tepi kanan, serta mengisolasi cache navigasi `sw.js` (`simlsp-shell-v51`) agar halaman standalone seperti `SIM-LSP-Daftar.html` tidak menimpa cache offline `APP_URL`/`INDEX_URL`. Pages run `47065108606` sukses; pemeriksaan HTTP dan browser live mengonfirmasi v1.6.37/cache v51, 0 error console, seluruh 7 kolom tabel muat pada `1366x768`, `#editBox` terbuka dan tertutup normal, serta 0 overflow pada `390x844`.
- **Web/Edge Function v1.6.36** (2 Des 2026): `simlsp-admin-accounts` membungkus respons `POST` dengan CORS dan menjawab `OPTIONS`. Workflow memakai CLI v2 dengan `--project-ref` dan mendeploy hanya fungsi akun. Pages run `46792086190` sukses, situs mengirim v1.6.36/cache v50; Edge Function run `46792086225` sukses dan Supabase mengonfirmasi v25 aktif (`verify_jwt=true`). Migrasi database `20261202022244_simlsp_fix_server_audit_key_role` memperbaiki RPC audit yang sebelumnya menolak secret server karena pemeriksaan klaim JWT lama; `EXECUTE` tetap hanya untuk `service_role`. Preflight produksi berhasil; penerbitan ulang kode dengan sesi Pemilik Sistem belum diuji.
- **Web v1.6.34** (2 Des 2026, commit `ac07f97`): Kelola Akun memeriksa sesi Pemilik Sistem lalu meneruskan JWT secara eksplisit ke Edge Function sebelum aksi akun/kode aktivasi. Pages run `46780967423` sukses; situs menyajikan helper otorisasi baru/cache v48. Uji pembuatan satu kode warga uji masih diperlukan.
- **Web v1.6.33** (1 Des 2026, commit `12ddd64`): backup Google Drive tidak lagi membatalkan seluruh snapshot hanya karena satu metadata foto historis tidak sesuai pola path saat ini. JSON tetap menyimpan metadata dan daftar catatan; foto valid tetap dicadangkan. Pages run `46670927256` dan Edge Function run `46670927283` sukses; situs menyajikan v1.6.33/cache v47. Verifikasi backup uji di Drive masih diperlukan.
- **Web v1.6.32** (1 Des 2026, commit `c04d615`): kolom tanggal daftar, pencarian nama, dan pilihan urutan tanggal pada Kelola Akun. Endpoint owner-only sudah menyediakan `created_at`; perubahan backend/database tidak diperlukan. Pages run `46641479097` sukses; situs menyajikan v1.6.32/cache v46. Pemeriksaan perangkat pengguna belum dilakukan.
- **Web v1.6.31** (1 Des 2026, commit `c8e89c2`): tampilan dikembalikan ke desain sebelum tema; fitur tema tidak lagi dimuat. Perbaikan navigasi v1.6.27 dan logout v1.6.28 dipertahankan. Pages run `46636717076` sukses; situs menyajikan v1.6.31/cache v45. Pemeriksaan visual pengguna belum dilakukan.
- **Web v1.6.30** (1 Des 2026, commit `2ff67d2`): tema CSS unggahan menjadi lapisan atas tanpa mematikan Modern Circuit 3D; backdrop bawaan tetap tampil di luar Mode Aman. Pages run `46632147411` sukses, situs menyajikan v1.6.30/cache v44. Uji visual pengguna masih tertunda.
- **Web v1.6.29** (1 Des 2026, commit `e42aca7`): memperbaiki lapisan efek pintu, latar sirkuit, dan animasi kartu untuk tema bawaan/unggahan; Pages run `46628908564` sukses, situs mengirim v1.6.29/cache v43. Uji visual pengguna masih tertunda.
- **Web v1.6.28** (1 Des 2026, commit implementasi `de95114`): logout dibatasi ke sesi perangkat saat ini, memiliki fallback lokal saat Auth gagal, dan memakai Supabase JS v2.120.0; cache shell `v42`. GitHub Pages run `46624687731` sukses dan versi/cache situs terverifikasi; uji logout pada perangkat pengguna masih perlu dicatat.
- **Web v1.6.27** (1 Des 2026): urutan menu stabil, navigasi mempertahankan posisi scroll, dan teks ringkasan kondisi aset dikontraskan; perubahan frontend saja, cache shell `v41`.
- **Perubahan Web v1.6.26** (1 Des 2026): tema bawaan **Modern Circuit 3D** dari CSS prototipe pengguna; fitur tema pribadi/global; perbaikan drawer mobile, transisi viewport, dan kontras gelap di halaman/modal/aset/info/SOP; Mode Aman. Tema dilepas dari aplikasi aktif pada v1.6.31.
- **Web v1.6.24**, commit `51f7c06` (30 Nov 2026): kamera langsung di halaman untuk bukti laporan dan foto hasil kerja, dengan tangkapan dibatasi 1200 piksel. GitHub Pages merespons versi 1.6.24 dan cache shell v38; pengguna mengonfirmasi alur kamera laporan, foto hasil kerja Admin, izin kamera Chrome, dan galeri (**Pilih dari HP**) berjalan tanpa refresh pada APK Android fisik (1 Des 2026).
- **Web v1.6.23**, commit `d03e2a5` (29 Nov 2026): perataan kolom antrean desktop lebar dan cache shell v37.
- **Web v1.6.22**, commit `74575ec`: pilihan ambil foto/pilih dari perangkat dan pemrosesan HEIC/HEIF; catatan rilis ada di arsip November.
- **APK:** README mencatat APK yang dibundel sebagai versionName 1.3, versionCode 4; konfigurasi/source pembentuk APK belum ditemukan.

## Sumber kebenaran dokumentasi

- Riwayat rilis: `CHANGELOG.md` dan `CHANGELOG-ARSIP/`.
- Operasional admin: `PANDUAN-ADMIN-SIM-LSP.md` dan `PANDUAN-Backup-Google-Drive.md`.
- Pemeriksaan regresi: `CHECKLIST-REGRESI-SIM-LSP.md`.
- Temuan dan keputusan kerja: `BUG_TRACKER.md` serta `PROGRESS_LOG.md`.

Jangan menyimpan sandi, token, private key, service account, atau nilai rahasia di dokumentasi maupun Git. Variabel/secret produksi dikelola melalui Supabase/GitHub secrets.
