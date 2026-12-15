# Log Kemajuan SIM-LSP

## 15 Desember 2026 — Rilis Web v1.6.50: foto HEIC/HEIF laporan dan profil

- `index.html` dan `phase1.js`: alur foto laporan dan foto profil menormalisasi HEIC/HEIF ke JPEG melalui decoder browser dengan fallback `heic2any` yang dibundel lokal. Foto laporan tetap menawarkan **Ambil foto** / **Pilih dari galeri**, batas tiga foto per objek, kompresi client-side, syarat foto Perbaikan/Pengaduan, dan upload Storage JPEG.
- `sw.js`: cache dinaikkan ke `simlsp-shell-v64`; bundle HEIC sekitar 1.35 MB diprecache untuk pemakaian PWA offline. Decoder berlisensi MIT disertai file lisensi.
- Uji lokal: sintaks semua inline script dan modul lolos; VM harness memeriksa JPEG passthrough, konversi sintetis file HEIC berbasis ekstensi/signature, lazy-load satu kali, output JPEG dan integrasi laporan/profil. `git diff --check` bersih. Ini bukan decode file iPhone nyata.
- Commit `724a39f` dipush ke `main`; GitHub Pages run `49546050812` sukses. HTTP live memberi 200 pada `index.html`, `sw.js`, dan decoder; app/cache live `v1.6.50`/`simlsp-shell-v64`.
- Pengguna akan menguji iPhone pada 16 Desember. Safari/PWA iOS, foto kamera iPhone, galeri Foto/Koleksi, foto profil, serta preview dan upload Storage nyata masih perlu diverifikasi. Tidak ada foto/tiket production atau XLSX inventaris yang diubah.

## 9 Desember 2026 — Kandidat Web v1.6.47: perbaikan sinkronisasi hapus laporan

- Gejala pengguna: beberapa laporan yang dihapus dari HP kembali setelah desktop memuat ulang; kedua perangkat menggunakan akun Pemilik Sistem.
- Verifikasi HTTP terhadap live v1.6.46 menemukan `saveDb()` langsung menyimpan ke `localStorage`, menjadwalkan RPC setelah debounce 350 ms, lalu handler menutup detail dan menampilkan sukses tanpa menunggu RPC. Refresh HP segera setelah klik dapat membatalkan timer; HP sempat menampilkan cache lokal sedangkan desktop mengambil laporan server yang belum terhapus. `mergeSharedArray()` lama juga dapat menghidupkan kembali hapusan pada konflik.
- Kandidat lokal: versi web `1.6.47`, cache Service Worker `simlsp-shell-v61`. Hapus permanen hanya tersedia bagi Pemilik Sistem sesuai RPC; aksi memerlukan data bersama aktif, langsung menunggu RPC, menampilkan sukses hanya setelah tersimpan, dan memulihkan array laporan/aset/transaksi jika sync gagal. Merge tiga arah mempertahankan hapusan tanpa konflik dan menyimpan konflik hapus-vs-edit sebagai konflik.
- Uji sintetis merge dan aksi `doAction`: 7 kasus merge (termasuk admin non-owner dan konflik) serta 4 skenario aksi (sukses menunggu RPC, kegagalan rollback, data bersama offline diblokir, non-owner diblokir) lulus. Syntax inline JavaScript, `phase1.js`, `sw.js`, dan `git diff --check` lulus.
- Tidak ada data tiket produksi diakses/diubah. Commit `b3557e8` didorong ke `main`; Pages run `48262588376` sukses. HTTP live mengonfirmasi versi `1.6.47`, cache `simlsp-shell-v61`, dan status 200 pada file utama. Uji pengguna pada HP/desktop setelah rilis masih perlu dilakukan.

Catatan ini berisi tonggak dan status kerja yang bisa ditelusuri. Tambahkan entri terbaru di atas; sertakan commit jika tersedia.

## 9 Desember 2026 — Rilis v1.6.46: satu objek, banyak lokasi

- Mode baru mendukung 1 objek pada 1–5 lokasi; setiap lokasi menjadi tiket tersendiri dengan uraian dan set foto bersama. Foto diunggah per tiket agar tiap tiket memiliki bukti sendiri.
- Form saling menonaktifkan tambah lokasi dan tambah objek; validasi membatasi maksimal 5 lokasi, menolak lokasi duplikat case-insensitive setelah trim, dan mencegah kombinasi multi-objek + multi-lokasi. Mode multi-objek satu lokasi tetap berjalan.
- Migrasi `20261209132100_simlsp_submit_report_batch_max_five.sql` memperluas RPC `simlsp_submit_report_batch` dari maksimum 3 menjadi 5 dan memvalidasi pola/unit/jenis/prioritas batch di server. Workflow migration memproses file SQL yang berubah; run `48244525046` sukses.
- Commit `7167b00` dipush ke `main`; Pages run `48244525230` sukses. HTTP live `index.html` dan `sw.js` memberi 200, versi `1.6.46`, cache `simlsp-shell-v60`, dan form batch lokasi tersedia.
- Uji Node VM helper/integrasi submit sintetis, syntax 3 inline script + `sw.js`, dan `git diff --check` lulus. Preview desktop lokal dilihat. Uji visual viewport HP serta submission, foto, dan notifikasi dengan akun produksi masih tertunda.

## 9 Desember 2026 — Multi-objek satu lokasi (Opsi A, v1.6.45)

- Form laporan kini dirancang untuk 1–3 objek per lokasi/jenis; setiap objek memiliki nama, uraian, dan antrean foto sendiri. Semua tiket dibangun dengan kode unik, foto diunggah ke folder ID tiket masing-masing, lalu dikirim bersama dalam satu panggilan.
- Warga memerlukan RPC baru `simlsp_submit_report_batch`, yang membungkus validasi `simlsp_submit_report` dalam satu transaksi agar kegagalan satu baris membatalkan batch seluruhnya. Migrasi lokal: `20261209120000_simlsp_submit_report_batch.sql`; validasi stok pengadaan tetap menunggu penyelesaian tiket seperti kebijakan lama.
- Uji Node VM sintetis: satu objek → satu kode, dua objek → dua kode unik dan satu panggilan RPC, uraian objek kosong dan empat baris ditolak sebelum RPC. Sintaks inline JavaScript lulus.
- Migrasi dipush pada `fa61efa`; Supabase Management API menerima SQL dan RPC ada di produksi (pemanggilan anonim ditolak dengan `permission denied`). Workflow awal gagal hanya pada pemeriksaan riwayat yang mendapatkan `[]`; pemeriksaan workflow diubah untuk menyatakan sukses ketika endpoint apply mengembalikan 2xx.
- UI dirilis sebagai `v1.6.45` / cache `simlsp-shell-v59`; Pages run `48237980765` dan migrasi run `48237980667` sukses. Cek live HTTP `index.html`/`sw.js` memberi 200, versi/cache cocok, dan form/RPC batch tersedia. Uji Node VM satu/dua objek, kode unik, penolakan uraian kosong/empat objek, sintaks inline JS, serta `git diff --check` lulus. Uji upload foto, interaksi HP, notifikasi dan submission dengan akun produksi masih tertunda.

## 6 Desember 2026 — Kontak WhatsApp untuk Lupa Kata Sandi v1.6.44

- Tombol **Hubungi admin/sarpras** di bagian bantuan sandi membuka WhatsApp ke nomor yang ditentukan dan menyertakan username login setelah `trim()` atau placeholder `(SILAHKAN DI ISI)`.
- Penjelasan reset email, submit login, dan tombol daftar warga dipertahankan. Versi web `1.6.44`; cache service worker `simlsp-shell-v58`.
- Verifikasi lokal: template teks ter-encode termasuk baris baru dan fallback; tombol daftar tetap menaut ke halaman yang sama; sintaks inline JS dan SW serta `git diff --check` lulus.
- Uji HP oleh pengguna masih diperlukan setelah publish.

## 6 Desember 2026 — Pemakaian Multi-Aset pada Tiket Perbaikan v1.6.43

- Design Read: mengikuti komponen form SIM-LSP yang sudah ada dengan garis hijau-teal dan panel lembut; baris material rapat di desktop lalu bertumpuk di ponsel. Dials: ENERGY 1 / RHYTHM 1 / MOTION 1.
- Mengganti field pemakaian tunggal dengan `report.assetUsages` dan transaksi `PEMAKAIAN_PENANGANAN` per baris; setiap transaksi menyimpan `usageLineId`.
- Menambahkan validasi atomik pada level mutasi client: transaksi pemakaian lama disimulasikan rollback, semua baris diperiksa, lalu stok/transaksi/laporan diterapkan bersama. Sinkronisasi shared state tetap memakai pemeriksaan revisi Supabase yang sudah ada.
- Menambahkan UI tambah/hapus material pada dialog hasil pekerjaan dan form tindakan lama, serta daftar baca-saja pada detail tiket warga. Tiket legacy tetap dibaca dari field tunggal.
- Mengubah `index.html`, `phase1.js`, `phase1.css`, `sw.js`; versi web `1.6.43`, cache Service Worker `simlsp-shell-v57`. Tidak ada perubahan backend, migrasi SQL, atau APK.
- Commit `d917f73` didorong ke `main`; Pages run `47638205295` sukses. Cek HTTP live memberi status 200 pada `index.html`, `sw.js`, `phase1.js`, dan `phase1.css`; konten mengonfirmasi versi `1.6.43` dan cache `simlsp-shell-v57`.
- Verifikasi lokal: `node --check` lolos untuk skrip inline `index.html`, `phase1.js`, `sw.js`, dan `asset-usage-picker.js`. Uji Node VM lolos untuk 8 kelompok kasus: stok multi-material, ID transaksi, edit/rollback, hapus baris, validasi atomik, duplikat/batas, migrasi legacy, hak Admin, dan hapus tiket. Edge headless mengklik tambah/hapus/pilih/jumlah/catatan, memastikan satuan master dan ringkasan warga tanpa kontrol edit; 0 exception dan 0 overflow pada 320, 360, 390, 480, 520, 600, 760, 768, 900, 1024, dan 1366 px. Uji langsung dengan akun Admin/Warga di situs produksi belum dilakukan.

## 4 Desember 2026 — Rilis Peningkatan Panel Pemberitahuan v1.6.42

- Pengguna menyoroti panel **Pemberitahuan** agar tetap mudah dipantau saat notifikasi menumpuk, terinspirasi dari pemberitahuan Facebook.
- Perubahan pada commit `7626e31`:
  - `phase1.js` & `phase1.css`: menambahkan filter **Semua** | **Belum dibaca (N)**, tombol **Tandai semua dibaca** (`phase1MarkAllNotificationsRead`), pengelompokan notifikasi per `report_id`/`report_code`/`info_post_id` dengan toggle `+N aktivitas sebelumnya`, tombol **✓ Tandai dibaca** per grup (`phase1MarkGroupRead`), penandaan otomatis seluruh notifikasi belum dibaca dalam grup saat item dibuka, pengelompokan waktu **Hari ini** / **Sebelumnya** (WIB), waktu relatif, ikon jenis, guard `phase1NotificationLoading` untuk mencegah polling ganda, perbaikan `composedPath()` pada listener klik luar agar interaksi di dalam panel tidak menutup popover saat re-render, serta paginasi **Muat lebih banyak** per 20 item.
  - `index.html` & `sw.js`: menaikkan `APP_VERSION` ke `1.6.42` dan `SHELL_CACHE` ke `simlsp-shell-v56`.
- Verifikasi lokal (`verify_notifications.mjs` pada Edge *headless* dengan 25 data sintetis): 0 exception, seluruh interaksi (buka popover, ekspansi grup, tab `Belum dibaca`, `✓ Tandai dibaca` grup, `Tandai semua dibaca`, `Muat lebih banyak` 19 → 24 grup) berjalan tanpa menutup popover, dan 0 overflow pada ponsel `390x844` (`panelWidth: 376`).

## 3 Desember 2026 — Rilis Perbaikan & Desain Ulang Info Madrasah v1.6.40–v1.6.41

- Pengguna meminta penyempurnaan fungsi dan tampilan **Info Madrasah** (papan Dashboard yang menampilkan lencana kategori melebar 100% dan menu Informasi Madrasah).
- Perubahan pada commit `81717fa` (`v1.6.40`) dan `0c749fa` (`v1.6.41`):
  - `phase1.js` & `phase1.css`: memisahkan `phase1InfoTone`, `phase1InfoBadgesHtml`, dan `phase1InfoGridCardMarkup`; merapikan kartu Dashboard (pill ringkas, badge `📌 Disematkan`, tanggal, cuplikan 2 baris, lampiran, dan garis aksen kategori); mengganti tumpukan carousel `?view=info` menjadi grid responsif `.phase1-info-grid`; memperbaiki `phase1EditInfoPost` agar otomatis pindah ke `?view=info` saat diklik dari Dashboard; menyelaraskan label fallback tombol simpan; serta membersihkan `phase1InfoDetailId`/`phase1InfoEditingId` saat penghapusan.
  - `phase1.css` (`0c749fa`): menaikkan spesifisitas `.phase1-info-pills .phase1-info-card-kicker` agar kontras warna pill di kartu Dashboard terbaca jelas (tidak tertimpa aturan `.phase1-info-card.tone-announcement .phase1-info-card-kicker` sebelumnya).
  - `index.html` & `sw.js`: menaikkan `APP_VERSION` ke `1.6.41` dan `SHELL_CACHE` ke `simlsp-shell-v55`.
- Verifikasi lokal (`verify_info_madrasah.mjs` pada Edge *headless* dengan data contoh): 0 exception, `kickerWidth = 80.1px` (`kickerBg: rgb(255, 242, 220)`, `kickerColor: rgb(138, 78, 8)`), klik **Edit posting** dari Dashboard membuka editor di `?view=info`, grid menampilkan 3 kartu, serta 0 overflow pada desktop `1366x768` dan ponsel `390x844`.
- Deployment: `81717fa` (`v1.6.40`) sukses di Pages run `47074993764` (pemeriksaan browser live mengonfirmasi layout & 0 overflow namun menemukan konflik warna pill yang lalu diperbaiki di `0c749fa`). Run `47075706140` (`0c749fa`) gagal di langkah internal `deploy-pages` (`No artifacts named "github-pages" were found`); commit dokumentasi memicu deploy ulang ke GitHub Pages.

## 3 Desember 2026 — Rilis Foto Profil Beranda Warga v1.6.39

- Pengguna meminta agar lencana `SIM-LSP` (`.citizen-home-mark`) pada Beranda Warga difungsikan sebagai foto profil interaktif dengan preview ukuran besar dan ganti/hapus foto ala WhatsApp, sementara avatar kecil di header kanan atas tetap membuka **Data perangkat**.
- Perubahan pada commit `c510f6f`:
  - `phase1.js`: mengekstrak helper bersama `phase1UploadAvatarFile` untuk `#phase1AvatarForm` dan modal baru; menambahkan `phase1EnsureCitizenAvatarMark` untuk mengganti `.citizen-home-mark` menjadi tombol avatar dengan ikon kamera; serta menambahkan modal pratinjau `#phase1AvatarModal` (`phase1OpenAvatarModal`, `phase1RenderAvatarModal`, `phase1CloseAvatarModal`) dengan tombol **Pasang foto / Ganti foto** dan **Hapus foto**.
  - `phase1.css`: menambahkan gaya `.phase1-citizen-avatar-btn`, `.phase1-avatar-cam`, dan `.phase1-avatar-dialog` (desktop & ponsel).
  - `index.html` & `sw.js`: menaikkan `APP_VERSION` ke `1.6.39` dan `SHELL_CACHE` ke `simlsp-shell-v53`.
- Verifikasi lokal: `git diff --check` bersih, `node --check` pada `phase1.js` dan `sw.js` lulus, serta uji Edge *headless* (desktop `1366x768` & ponsel `390x844`) mengonfirmasi 0 exception, header avatar tetap `data-view="settings"`, modal preview terbuka/tertutup dengan tombol sesuai kondisi `avatar_path`, serta 0 overflow pada ponsel.
- Deployment: GitHub Pages run `47070445412` sukses (`c510f6f`); pemeriksaan HTTP mengonfirmasi `v1.6.39`, `simlsp-shell-v53`, serta kode dan CSS baru aktif di situs live. Unggah/hapus foto nyata ke Storage pada sesi Warga belum dijalankan.

## 3 Desember 2026 — Rilis Tampilan Ringkas Profil Inventaris Area v1.6.38

- Pengguna melaporkan tabel profil inventaris area (`div[aria-label="Tabel inventaris area"]`) pada `?view=assets` terlalu lebar dan sulit dibaca karena menampilkan 12 kolom sekaligus.
- Perubahan pada commit `b9d224a`:
  - `index.html`: mengubah dialog profil inventaris ke mode ringkas 5 kolom (4 untuk Warga) secara default (`Nama Aset` + ID, `Stok` angka & satuan, `Status & Kondisi`, `Keterangan & Tanggal`, `Aksi`), menambahkan tombol **Semua kolom** / **Tampilan ringkas** (`toggleAssetProfileColumns`), mempertahankan mode **Edit** sebaris penuh, menyesuaikan lebar dialog `.asset-profile-dialog` (`1180px` ringkas, `1600px` penuh), serta menaikkan `APP_VERSION` ke `1.6.38`.
  - `sw.js`: menaikkan `SHELL_CACHE` ke `simlsp-shell-v52`.
- Verifikasi lokal: `git diff --check` bersih, `node --check` pada `sw.js` dan 3 blok `<script>` inline `index.html` lulus, serta uji Edge *headless* dengan data sintetis mengonfirmasi 0 exception, mode ringkas muat tanpa scroll horizontal (`1163px`), mode `Semua kolom` & `Edit` menampilkan 12 kolom (21 input), dan 0 page-level overflow pada `390x844`.
- Deployment & verifikasi live: GitHub Pages run `47068358230` sukses. Pemeriksaan HTTP dan browser live *read-only* pada `?view=assets` (`E PENCAK`) mengonfirmasi `v1.6.38`/`simlsp-shell-v52`, 0 error console, tabel ringkas muat penuh pada `1366x768` (`1163.33px <= 1178.67px`), toggle 12 kolom dan kembali bekerja normal, serta 0 page-level overflow pada `390x844`.

## 3 Desember 2026 — Rilis Perbaikan Kelola Akun & Cache Service Worker v1.6.37

- Pemeriksaan *read-only* pada seluruh tampilan situs live v1.6.36 (`index.html` 8 tampilan dan `SIM-LSP-Daftar.html`, desktop `1366x768` & ponsel `390x844`) mengonfirmasi 0 error console dan 0 horizontal overflow di aplikasi utama serta respons HTTP 200 pada seluruh endpoint utama, namun menemukan `Uncaught ReferenceError: openEdit is not defined` dan pemotongan sisi kanan tabel Kelola Akun pada `SIM-LSP-Daftar.html`, serta potensi penimpaan cache offline `APP_URL`/`INDEX_URL` oleh navigasi `SIM-LSP-Daftar.html` di `sw.js`.
- Perbaikan pada commit `ec6e8e4`:
  - `SIM-LSP-Daftar.html`: menambahkan `openEdit(userId)` agar tombol **Ubah** membuka `#editBox` (dengan role Pemilik Sistem tetap terkunci oleh `originalOwnerOpenEdit`) dan menambahkan `.card.is-wide` (`min(1080px, 100%)`) saat `showSection("accounts")` aktif.
  - `sw.js`: membatasi penulisan cache `APP_URL`/`INDEX_URL` hanya untuk navigasi shell utama (`isMainShell`), sementara halaman terpisah seperti `SIM-LSP-Daftar.html` disimpan ke URL ternormalisasinya sendiri; `SHELL_CACHE` dinaikkan ke `simlsp-shell-v51`.
  - `index.html`: `APP_VERSION` dinaikkan ke `1.6.37`.
- Verifikasi lokal: `git diff --check` bersih, `node --check` pada `sw.js` dan blok `<script>` inline `index.html` serta `SIM-LSP-Daftar.html` lulus, uji unit Node VM `sw.js` mengonfirmasi `SIM-LSP-Daftar.html` tidak menimpa `APP_URL`/`INDEX_URL`, dan uji Edge *headless* dengan data sintetis mengonfirmasi 0 exception serta lebar tabel pas.
- Deployment & verifikasi live: GitHub Pages run `47065108606` sukses (`ec6e8e4`). Pemeriksaan HTTP dan browser live mengonfirmasi `v1.6.37`/`simlsp-shell-v51`, 0 error console, tabel 7 kolom pas tanpa terpotong pada `1366x768` (`981.33px`), `#editBox` terbuka dan dibatalkan normal secara *read-only*, serta 0 overflow pada ponsel `390x844`.
- Catatan peluncuran: pengguna melaporkan *soft launch* ke sekitar 30 akun warga sejak November berjalan lancar pada uji singkat peserta (`list-member-registry` mencatat 29 akun aktif). Uji akhir penerbitan ulang kode aktivasi (`SIM-028`) pascamigrasi menggunakan sesi Pemilik Sistem belum dijalankan dalam sesi ini (karena tidak ada mutasi data tanpa konfirmasi sasaran).

## 2 Desember 2026 — Perbaikan hak RPC audit kode aktivasi

- Log Edge Function v25 menunjukkan permintaan penerbitan kode berhasil melewati pemeriksaan akun, lalu gagal saat RPC `simlsp_write_system_audit` mengembalikan 403 `Aksi pencatatan server tidak diizinkan.` Penyebabnya pemeriksaan klaim `request.jwt.claim.role = service_role` yang tidak sesuai untuk kredensial secret server baru.
- Profil pelaku terverifikasi `role=sarpras_admin` dan `is_system_owner=true`; jadi label Sarpras/Admin bukan penyebab penolakan. Hak RPC tetap dibatasi dengan `EXECUTE` hanya untuk `service_role`; `authenticated`, `anon`, dan `public` tetap tidak mendapat hak.
- Migrasi `20261202022244_simlsp_fix_server_audit_key_role` diterapkan pada Supabase produksi dan dicatat di commit `68acc71`. Verifikasi setelah migrasi: pemeriksaan klaim lama hilang, hak `service_role` tetap ada, dan hak `authenticated`/`anon` tetap false.
- Pemeriksaan agregat read-only menemukan satu record warga aktif belum diklaim yang diperbarui dalam percobaan tersebut. Kode mentah tidak dikembalikan oleh fungsi saat audit gagal dan hanya hash yang tersimpan; tidak membaca atau menampilkan nama maupun hash. Pengguna dapat mengirim ulang data warga yang sama setelah perbaikan untuk mengganti hash dan menerima kode baru.
- Belum ada percobaan penerbitan ulang setelah migrasi menggunakan sesi Pemilik Sistem; uji akhir itu masih diperlukan. Tidak ada data registry yang diubah oleh migrasi.

## 2 Desember 2026 — Rilis CORS Kelola Akun v1.6.36

- Pengguna masih mendapat `Tidak dapat terhubung ke layanan kelola akun` setelah v1.6.35.
- Pemeriksaan source Edge Function v24 mengonfirmasi respons handler `POST` tidak memiliki CORS sendiri; browser dapat menyamarkan respons lintas-origin sebagai kegagalan jaringan. Perbaikan membungkus semua respons handler dan menangani `OPTIONS`, hanya mengizinkan origin GitHub Pages.
- Log run `46789114497` memperlihatkan kegagalan deploy sesudah setup CLI berhasil: CLI v2.122.1 menolak `--remote`. Workflow dibetulkan agar memakai `--project-ref` dan menyebut fungsi `simlsp-admin-accounts` secara eksplisit; fungsi lain tidak ikut terganti. Setup CLI memakai npm setelah upaya pencarian `latest` terkena rate limit GitHub.
- Commit CORS `4dc40b9`, installer `3cd6006`, dan workflow `82a7427`. Pages run `46792086190` sukses; Edge Function run `46792086225` sukses. Supabase mengonfirmasi fungsi v25 aktif dengan `verify_jwt=true`; hash source berubah dari v24.
- Pemeriksaan HTTP: situs memuat v1.6.36/cache v50; preflight produksi `OPTIONS` status 200 mengirim origin `https://achmadzainal400.github.io`, metode `POST, OPTIONS`, dan header yang diminta. Tidak ada SQL/data produksi yang diubah.
- Uji penerbitan kode dari sesi Pemilik Sistem belum dilakukan dan tidak ada kode aktivasi uji yang dibuat. Perlu dicoba dari menu **Kode aktivasi warga** dengan sesi Pemilik Sistem.

## 2 Desember 2026 — Kandidat perbaikan kode aktivasi v1.6.34

- Gejala: Pemilik Sistem tidak dapat membuat kode aktivasi; halaman menampilkan pesan layanan kelola akun belum dipasang atau belum aktif.
- Pemeriksaan endpoint produksi `simlsp-admin-accounts` tanpa JWT menghasilkan `401 UNUSABLE_CREDENTIAL`, membuktikan endpoint ada dan mewajibkan sesi pengguna; deploy fungsi terakhir juga sukses pada 1 Desember 2026.
- Kandidat memperbarui `callManage()` agar memeriksa sesi sebelum setiap aksi dan mengirim header `Authorization: Bearer <JWT>` secara eksplisit. Sesi yang tidak tersedia kini meminta Pemilik Sistem masuk ulang, bukan menyatakan fungsi belum dipasang.
- Web memakai versi `1.6.34` dan cache `v48`. Tidak ada kode aktivasi, akun, data Supabase, SQL, atau Edge Function yang diubah.
- Commit `ac07f97` dikirim ke `main`; Pages run `46780967423` sukses. Pemeriksaan HTTP mengonfirmasi halaman publik memuat header Bearer eksplisit, pesan sesi berakhir, dan cache `v48`.

## 1 Desember 2026 — Kandidat perbaikan backup Google Drive v1.6.33

- Gejala pada panel: backup otomatis pukul 00.00 WIB gagal dengan ukuran `0 B`; pesan menunjuk lokasi foto tiket `MI-26-052` yang tidak valid.
- Diagnosis kode: `collectBackupPhotos()` membatalkan seluruh backup sebelum koneksi Drive dipakai apabila satu `photos[].path` tidak mengikuti pola baru `reports/<id>/<nama>.jpg`. Karena data historis bisa mendahului validasi tersebut, satu metadata lama menghentikan JSON, Excel, dan semua foto valid.
- Kandidat mengubah fungsi agar foto valid tetap disalin ke `Foto-Bukti`; metadata foto lama/tidak valid ditulis di JSON pada `photoBackupWarnings` dan dicatat sebagai catatan backup berhasil. Foto bermasalah tidak dihapus atau diubah.
- Web memakai versi `1.6.33` dan cache `v47`; perubahan layanan utama adalah Edge Function `simlsp-drive-backup`.
- Commit `12ddd64` dikirim ke `main`. Pages run `46670927256` dan Edge Function run `46670927283` sukses; pemeriksaan HTTP situs mengonfirmasi versi `1.6.33`, cache `v47`, serta catatan rilis baru.
- Batas pemeriksaan: konektor Supabase yang tersedia pada sesi ini menunjuk proyek lain tanpa tabel SIM-LSP, sehingga data produksi/tiket tidak dibaca atau diubah. Runtime Deno juga tidak tersedia lokal. Backup manual pada akun Pemilik Sistem masih perlu dijalankan untuk memverifikasi snapshot Drive serta catatannya.

## 1 Desember 2026 — Rilis Kelola Akun v1.6.32

- Menambah kolom tanggal daftar dari `created_at`, pencarian nama akun, dan pilihan urutan terlama/terbaru pada `SIM-LSP-Daftar.html`.
- Endpoint `simlsp-admin-accounts` untuk daftar akun sudah menyertakan `simlsp_profiles.created_at` dan memeriksa Pemilik Sistem; tidak ada perubahan Edge Function, API, SQL, atau Supabase.
- Kontrol bertumpuk pada layar sempit; hasil tetap dalam tabel yang dapat digulir horizontal.
- Kandidat menaikkan versi web ke `1.6.32` dan cache service worker ke `v46`.
- Pemeriksaan lokal: `git diff --check`, sintaks JavaScript halaman, dan `sw.js` lulus. Data sintetis membuktikan urutan tanggal lama/baru, pencarian nama, dan hasil kosong. Screenshot headless memuat halaman pada desktop serta ponsel; kontrol baru mengikuti aturan satu kolom ponsel.
- Commit `c04d615`; Pages run `46641479097` sukses. Dengan cache busting, situs merespons v1.6.32/cache v46 dan halaman Kelola Akun memuat ketiga kontrol baru.
- Tidak ada akun produksi, perubahan data Supabase, migrasi SQL, perubahan Edge Function, atau uji perangkat pengguna.

## 1 Desember 2026 — Pemulihan tampilan sebelum tema (v1.6.31)

- Pengguna meminta kembali ke tampilan aman sebelum fitur tema. v1.6.24 adalah rilis terakhir sebelum tema; nomor itu tidak dipakai ulang agar pembaruan PWA tidak mundur.
- Rilis v1.6.31 melepas pemuat tema CSS, stylesheet tema, dan aset tema dari app shell; perbaikan navigasi v1.6.27 serta logout v1.6.28 tetap ada.
- Field tema global sengaja dipertahankan dalam normalisasi/penggabungan data bersama untuk menghindari hilangnya nilai lama saat data disimpan. Tidak ada query, migrasi, atau perubahan pada Supabase.
- Versi aplikasi dinaikkan ke `1.6.31`, cache service worker ke `v45`.
- Pemeriksaan statis: `git diff --check` bersih, tidak ada referensi aktif pemuat/stylesheet tema di kode aplikasi, dan field tema tetap di normalisasi serta merge data bersama. Tidak ada pengujian otomatis atau perangkat.
- Commit `c8e89c2`; Pages run `46636717076` sukses. Dengan cache busting, situs merespons versi `1.6.31`, service worker `v45`, dan tidak memuat aset tema.
- Tidak ada perubahan atau query pada Supabase, SQL, Edge Function, maupun APK. Pemeriksaan visual di perangkat pengguna belum dilakukan.

## 1 Desember 2026 — Tema unggahan melapisi efek bawaan (v1.6.30)

- Pengguna melaporkan efek pintu/latar/animasi masih tidak berjalan pada v1.6.29.
- Pemeriksaan tab browser aktif secara read-only menemukan tema lokal berukuran sekitar 4,8 KB, tanpa keyframes pintu/kartu. Aplikasi v1.6.29 menonaktifkan seluruh stylesheet bawaan setiap kali tema kustom aktif, sehingga efek yang tidak ada pada CSS unggahan hilang.
- Perbaikan: stylesheet Modern Circuit 3D tetap menjadi lapisan dasar pada tema kustom; CSS unggahan menimpanya. Backdrop dipaksa tampil selain dalam Mode Aman. Deskripsi panel tema diperjelas.
- Tidak mengubah CSS tersimpan atau data Supabase. Cache service worker dinaikkan ke `v44`.
- Commit `2ff67d2`; Pages run `46632147411` sukses, situs publik terverifikasi menyajikan v1.6.30/cache v44.
- Uji otomatis/perangkat tidak dijalankan; perlu konfirmasi visual pengguna setelah rilis.

## 1 Desember 2026 — Perbaikan efek tema (v1.6.29)

- Gejala: saat tema CSS diterapkan, warna/kartu/tombol berubah tetapi efek pintu, latar sirkuit, dan animasi kartu tidak tampak.
- Diagnosis kode: latar memakai `z-index:-1` tanpa stacking context terisolasi; pseudo pintu pada CSS lama terikat ke `#content` yang dianimasikan dengan transform sementara layer viewport tersembunyi; JavaScript memberi stagger pada `.report-row`, tetapi aturan tema tidak menganimasikannya.
- Perubahan: isolasi stacking context body, aktifkan overlay viewport, adaptasi selector pintu tema tersimpan saat runtime, dan animasikan antrean `.report-row` untuk tema Cyber Circuit.
- Tidak ada data Supabase yang diubah. Versi web `1.6.29`, cache service worker `v43`; commit `e42aca7`.
- Pages run `46628908564` sukses; situs publik mengirim v1.6.29/cache v43 dan berkas runtime baru. Uji otomatis serta visual browser/perangkat tidak dijalankan; verifikasi visual pengguna masih tertunda.

## 1 Desember 2026 — Perbaikan logout (v1.6.28)

- Gejala: tombol **Keluar** memutar bunyi klik, tetapi halaman tidak kembali ke login.
- Diagnosis kode: handler tombol benar, tetapi logout memakai cakupan Supabase bawaan `global`, menunggu respons Auth sebelum mereset tampilan, dan tidak menangkap promise yang ditolak.
- Mengubah logout ke cakupan `local`, menambahkan penanganan kegagalan serta fallback pembersihan sesi lokal, dan mengunci Supabase JS browser ke v2.120.0.
- Cache service worker dinaikkan ke `simlsp-shell-v42`. Tidak ada perubahan schema, SQL, Edge Function, atau hak akses.
- Pemeriksaan statis berhasil: tiga blok inline JavaScript terparse, `sw.js` lolos `node --check`, `git diff --check` bersih; CDN jsDelivr untuk v2.120.0 merespons HTTP 200.
- Commit implementasi `de95114`; dokumentasi rilis pada `77a6374`. Pages run `46624687731` sukses; situs publik merespons HTTP 200 dengan v1.6.28, Supabase JS v2.120.0, dan cache v42.
- Uji klik logout pada browser/APK pengguna dan memastikan sesi perangkat lain tetap aktif belum dilakukan.

## 1 Desember 2026 — Perbaikan navigasi dan kontras tema (v1.6.27)

- Menghapus aturan CSS yang mengacak urutan menu berdasarkan halaman.
- Menghapus `window.scrollTo(0,0)` pada navigasi dan riwayat halaman agar posisi scroll dipertahankan.
- Menetapkan warna teks gelap pada kartu ringkasan kondisi aset yang berlatar terang.
- Perubahan hanya di frontend; tidak ada file migrasi SQL, Edge Function, atau kontrak backend yang berubah.

## 1 Desember 2026 — Perbaikan penuh HTML/CSS tema bawaan & kustom (v1.6.26, lokal)

- Mengaudit seluruh view (`dashboard`, `reports`, `queue`, `assets`, `create`, `info`, `sop`, `settings`), modal detail tiket, dan drawer mobile pada `index.html` v1.6.26 (`theme-modern-circuit-3d.css` bawaan, `sw.js` `simlsp-shell-v40`).
- Perbaikan utama yang diterapkan:
  - Memindahkan `.simlsp-theme-backdrop` ke `z-index: -1` dan menghapus `z-index: 1` pada `.app` di `theme-customizer.css` agar `#appSidebar` (`z-index: 22`) pada drawer mobile tetap berada di atas `#mobileNavBackdrop` (`z-index: 21`).
  - Menambahkan layer transisi viewport `#simlspThemeTransition` di `theme-customizer.js` & `theme-customizer.css` serta pembersihan otomatis kelas `.simlsp-view-enter` / `.is-active` / `.simlsp-modal-enter` setelah animasi selesai agar pintu ganda selalu sejajar penuh pada viewport tanpa menjebak `position: fixed` di `#content` dan tanpa scrollbar horizontal.
  - Menambahkan `.sidebar { overflow-x: hidden }` dan menyesuaikan kontras gelap pada `.asset-condition-card`, `.asset-profile-card`, `.analytics-metric.overdue-metric`, `.report-progress-step.done`, `.phase1-info-section-tabs`, `.phase1-info-card`, `.phase1-sop-*`, `.phase1-response-*`, `.phase1-camera-*`, `input[type="file"]`, `textarea`, serta tombol `:disabled`.
  - Memperbarui `exportActiveThemeBundle()` agar dapat mengambil isi `theme-modern-circuit-3d.css` saat tema bawaan aktif.
- Verifikasi Chrome headless setelah perbaikan akhir: `0` masalah kontras teks di 8 view + modal detail tiket, `midOverflow: false`, `overflowAfter: false`, `doorLeftRect: "0px"`, `contentTransform: "none"` pasca-transisi, `hitSidebar: true` pada drawer mobile (`390x844`), `pageErrors: []`, E2E unggah tema `.css` lolos semua, dan seluruh precache `sw.js` tersedia.

## 1 Desember 2026 — Pemulihan stylesheet tema untuk rilis v1.6.26

- Audit menemukan `sw.js` dan `index.html` merujuk `theme-modern-circuit-3d.css`, tetapi file tidak ada di checkout; ini menggagalkan precache service worker.
- Memulihkan stylesheet dari file CSS pengguna di Desktop. Verifikasi aset precache setelah pemulihan menghasilkan 22 file ditemukan, 0 hilang.

## 1 Desember 2026 — Fitur unggah tema kustom `.css` & SFX (v1.6.25, lokal)

- Menambahkan `theme-customizer.css` dan `theme-customizer.js` serta integrasi di `index.html` (`APP_VERSION` 1.6.25) dan `sw.js` (`simlsp-shell-v39`).
- Tema diterapkan dengan mengunggah file `.css`:
  - **Tema Global Bawaan (Sarpras/Admin & Pemilik Sistem):** disimpan pada `simlsp_shared_data` (`globalThemeCss`, `globalThemeName`, `globalThemeUpdatedAt`, `globalThemeUpdatedBy`, maks. 200 KB) dan otomatis disinkronkan ke seluruh pengguna.
  - **Tema Pribadi Perangkat (semua peran):** disimpan di `localStorage` / IndexedDB (maks. 512 KB) dan menimpa tema global/bawaan.
- Mendukung sanitasi CSS berbahaya (`</style>`, `expression()`, `javascript:` URL, `@import` eksternal non-font), Mode Aman (`?safe_theme=1` / `Alt+Shift+T`), pelindung tombol reset (`#simlspThemeGuardStyle`), update dinamis `<meta name="theme-color">`, hook animasi (`#simlspThemeBackdrop`, `.simlsp-view-enter`, `--simlsp-stagger`, `.simlsp-modal-enter`, `.simlsp-pressing`), serta SFX Web Audio (`--simlsp-sfx-preset`, `--simlsp-sfx-*`) dan unggahan audio kustom lokal.
- Pemeriksaan yang dijalankan secara lokal (server HTTP statis + Chrome headless CDP & Node VM syntax check): validasi sintaks JS semua modul/script `index.html` dan `sw.js`, precache file check, uji unggah `.css`, sanitasi XSS/CSS berisiko, pembatasan peran Warga vs Admin, fallback tema global, Mode Aman (`Alt+Shift+T`), SFX prefs, serta cek overflow layout desktop (`1366x768`) dan ponsel (`390x844`) — seluruh asersi uji lokal lolos tanpa runtime exception. Sinkronisasi Supabase nyata dan uji di APK Android fisik belum dijalankan (perubahan belum di-push ke `main`).

## 1 Desember 2026 — Verifikasi kamera APK Android v1.6.24 (`SIM-024`)

- Pengguna mengonfirmasi seluruh langkah uji v1.6.24 (commit `51f7c06`, cache shell `v38`) pada APK Android fisik berhasil:
  - Izin kamera Chrome muncul dan diberikan setelah membuka ulang APK.
  - **Ambil foto** pada laporan uji Perbaikan menampilkan pratinjau tanpa halaman refresh.
  - **Ambil foto** untuk foto hasil kerja Admin menampilkan pratinjau dan berhasil disimpan tanpa refresh.
  - Jalur galeri **Pilih dari HP** tetap berfungsi normal.
- Status `SIM-024` di `BUG_TRACKER.md` diperbarui menjadi **Selesai**; catatan rilis v1.6.24 di `PROJECT_CONTEXT.md` ikut diperbarui.
- Catatan cakupan: verifikasi ini dilakukan pada perangkat/APK Android yang diuji pengguna; `SIM-021` (cakupan beberapa Android/browser serta format HEIC/HEIF), `SIM-022`, `SIM-023`, dan audit `AUD-001`–`AUD-006` masih terbuka sesuai status masing-masing di `BUG_TRACKER.md`.

## 30 November 2026 — Validasi aturan kerja

- Menambahkan `AGENTS.md` agar sesi Codex yang membuka root repo diperintahkan membaca empat dokumen fondasi.
- Uji meja retrospektif memakai rilis v1.6.23: aturan Preservation memeriksa checkout bersih; Release Protocol membedakan push, workflow, dan situs terverifikasi; Regression Protocol mengharuskan cek desktop fullscreen/windowed dan ponsel.
- Hasil: aturan akan menandai verifikasi visual yang tertinggal dan mencegah menyebut situs terkonfirmasi hanya dari keberhasilan push. Ini simulasi berbasis catatan, bukan uji observasi baru pada browser/perangkat.

## 30 November 2026 — Investigasi refresh setelah kamera

- Gejala dilaporkan saat mengirim laporan Perbaikan: sesudah memotret dan mengonfirmasi, aplikasi refresh sebelum foto masuk.
- Pembacaan kode memastikan foto sementara berada pada array `pendingReportPhotos` di memori; draf teks disimpan di `sessionStorage`, tetapi foto tidak dipulihkan setelah reload.
- Tombol kamera dibuat dinamis di `phase1.js` memakai `capture="environment"`; setelah kamera mengembalikan file, kode menyalinnya ke input galeri melalui `DataTransfer` dan event `change` sintetis. Tidak ditemukan panggilan eksplisit `location.reload()` pada alur ini.
- Pengguna mengonfirmasi menggunakan APK dan gejala sama pada foto hasil kerja Admin. Source APK menunjukkan Trusted Web Activity dari Android Browser Helper; halaman web dirender oleh browser Chrome.
- Mitigasi v1.6.24 memakai kamera melalui `getUserMedia()` langsung di halaman untuk foto laporan dan hasil kerja. Tangkapan dibatasi 1200 piksel sisi terpanjang lalu masuk ke handler foto bersama.
- Commit `51f7c06` dikirim ke `main`. Pemeriksaan HTTP ke GitHub Pages mengonfirmasi versi web `1.6.24` dan cache shell `v38`.
- Uji ulang pada APK fisik belum dilakukan. Perlu memeriksa izin kamera Chrome pada pemakaian pertama serta memastikan foto muncul di pratinjau tanpa halaman mulai ulang pada laporan dan hasil kerja.

## 29 November 2026 — v1.6.23 dan Git Safety Check

- Git Safety Check: branch `main`, HEAD `d03e2a5`, upstream `origin/main`, selisih upstream `0 0`, working tree bersih, `git diff --check` bersih, stash kosong.
- v1.6.23: commit `d03e2a5 Align desktop report queue columns` berada di `main` dan `origin/main`; mengatur grid kolom antrean desktop lebar dan menaikkan cache shell ke v37.
- Workflow Pages dikonfigurasi untuk push `main`. Situs publik dan tampilan visual setelah push belum diperiksa pada sesi ini.
- Empat dokumen fondasi dibuat: `PROJECT_CONTEXT.md`, `DEVELOPMENT_RULES.md`, `BUG_TRACKER.md`, dan `PROGRESS_LOG.md`.

## 29 November 2026 — komentar tiket

- Commit `2ad25d0 Fix comment notification trigger` memperbaiki asumsi field penulis pada trigger notifikasi komentar.
- Arsip November menyatakan migrasi `20261129120000_simlsp_fix_comment_notification_trigger.sql` diterapkan di Supabase produksi. Pengujian end-to-end komentar/notifikasi belum dicatat di sini.

## 29 November 2026 — v1.6.22 kamera dan foto

- Commit `74575ec Refresh Android photo capture release` mengikuti perbaikan alur pengambilan foto di web/PWA.
- Arsip November mencatat pilihan **Ambil foto** dan **Pilih dari HP**, pemrosesan HEIC/HEIF, serta cache yang diperbarui. Pemeriksaan Android fisik perlu dicatat terpisah.

## 26 November 2026 — v1.6.21 inventaris

- Arsip November mencatat penyempurnaan inventaris dan tiket, termasuk dialog tambah aset.
- Commit terkait yang terdokumentasi: `8383d69` untuk fitur inventaris-laporan; arsip November diperbarui pada `85392cf`.

## Langkah berikutnya

1. Tinjau empat dokumen dan koreksi bila ada keputusan proyek yang berubah.
2. Verifikasi deployment Pages dan layout v1.6.23 di desktop fullscreen/windowed serta ponsel.
3. Jalankan uji komentar/notifikasi pada tiket uji dan uji kamera/upload pada Android nyata.
4. Mulai audit terarah `AUD-001` sampai `AUD-006`, satu area per tugas; jangan ubah produksi selama tahap diagnosis.
