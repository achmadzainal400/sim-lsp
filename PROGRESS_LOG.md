# Log Kemajuan SIM-LSP

Catatan ini berisi tonggak dan status kerja yang bisa ditelusuri. Tambahkan entri terbaru di atas; sertakan commit jika tersedia.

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
