# Aturan Pengembangan SIM-LSP

Aturan ini berlaku untuk perubahan berikutnya. Tujuannya menjaga data, membatasi ruang lingkup, dan membuat keputusan serta rilis mudah ditelusuri.

## Lima protokol

### 1. Preservation Protocol

- Sebelum bekerja, periksa branch, commit, upstream, status, untracked files, stash, dan diff.
- Jangan reset, checkout, clean, stash, atau menimpa perubahan lokal tanpa memahami isi dan meminta persetujuan bila pekerjaan pengguna berisiko hilang.
- Jangan jalankan operasi yang dapat mengganti/menghapus data produksi tanpa otorisasi yang jelas dan prosedur pemulihan.
- Jangan mencatat atau menampilkan secret. Gunakan secret store yang sudah ditentukan.

### 2. Diagnostic Protocol

- Catat gejala, langkah pemicu, peran/perangkat/browser, versi, dan pesan error yang tersedia.
- Telusuri akar masalah di lapisan yang relevan: UI, browser/cache, API, Edge Function, SQL/RLS, atau layanan eksternal.
- Pisahkan fakta yang dibuktikan dari dugaan. Untuk `verify_jwt = false`, periksa validasi dan otorisasi di handler sebelum menyimpulkan ada celah.
- Buat entri Bug Tracker sebelum perubahan bug yang membutuhkan tindak lanjut.

### 3. Implementation Protocol

- Tuliskan hasil yang diharapkan dan batas file/lapisan sebelum mengedit.
- Pilih perubahan terkecil yang menyelesaikan penyebab. Jangan refactor atau mengubah kontrak data yang tidak terkait.
- Pertahankan peran, privasi, sinkronisasi Supabase, katalog resmi, alur tiket-aset/pengadaan, dan dukungan ponsel.
- Perubahan SQL, Edge Function, web, dan APK adalah komponen rilis berbeda; jangan menganggap satu deploy menerbitkan semuanya.

### 4. Regression Protocol

- Tentukan skenario regresi yang berkaitan dengan perubahan sebelum menyatakan selesai.
- Ikuti `CHECKLIST-REGRESI-SIM-LSP.md` untuk rilis atau perubahan yang berdampak luas. Untuk perubahan kecil, catat pemeriksaan terarah yang relevan.
- Uji peran dan ukuran layar yang terpengaruh. Untuk alur data, gunakan akun/tiket uji dan jangan memakai data nyata untuk percobaan gagal.
- Laporkan tepat apa yang dijalankan dan hasilnya. Jangan menyebut sudah diuji jika hanya membaca kode atau melakukan pemeriksaan statis.

### 5. Release Protocol

- Naikkan versi web dan cache service worker bila perubahan memerlukannya; catat ringkasan di changelog bulanan dan indeks.
- Catat commit dan tanggal sesuai bukti Git. Jangan membuat tanggal atau nomor versi berdasarkan perkiraan.
- Sebelum publish, pastikan diff yang akan dikirim hanya berisi ruang lingkup yang disetujui; push ke `main` menjalankan workflow GitHub Pages.
- Migrasi SQL harus dicatat dan diverifikasi terpisah. Edge Functions mengikuti workflow Supabase Functions. APK memerlukan source/build/signing yang dapat diverifikasi.
- Setelah publish, bedakan status “commit sudah di-push”, “workflow sukses”, dan “situs sudah diperiksa”.

## Aturan produk dan keamanan

- Ikuti batas peran Warga, Sarpras/Admin, dan Pemilik Sistem. Ahmad Zainal Arifin adalah Pemilik Sistem.
- Supabase merupakan sumber data bersama. Tangani kegagalan sinkronisasi tanpa membiarkan cache lama menimpa perubahan baru.
- Terapkan prinsip akses minimum, RLS dan validasi otorisasi di server untuk operasi sensitif.
- Jangan membuat aset dari tiket perbaikan/pengadaan secara otomatis. Ikuti aturan pengaitan aset dan penyelesaian tiket di `PROJECT_CONTEXT.md`.
- Jangan mengirim pesan kepada pihak lain atau mengubah layanan eksternal tanpa instruksi yang sesuai.

## Cara bekerja hemat limit Codex

1. Mulai dari status Git dan dokumen yang relevan; hindari membaca ulang seluruh repo tanpa kebutuhan.
2. Rumuskan diagnosis dan rencana ringkas sebelum perubahan multi-lapisan.
3. Baca hanya file yang terkait, lalu lakukan patch kecil dalam satu kelompok perubahan.
4. Jalankan pemeriksaan yang tepat sasaran; hindari menjalankan ulang pemeriksaan yang hasilnya tidak berubah.
5. Simpan keputusan stabil di dokumen ini dan fakta/kemajuan berurutan di `PROGRESS_LOG.md`; jangan mengulang konteks panjang di setiap tugas.
6. Jika terhenti, catat keadaan, commit terakhir, file yang berubah, pemeriksaan yang sudah/belum dilakukan, serta langkah berikutnya.
