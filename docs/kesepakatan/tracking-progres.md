# Titik lanjut Daily Job Tracking (dibaca sesi berikut LEBIH DULU, tanpa membuka riwayat chat)

Diperbarui: 5 Des 2026 sore (15.10 UTC).

## Selesai (merged + deploy)
- **#156**: G0+G1 (modul, helper, rules/storage, functions tautan/nomor + pemicu).
- **#158**: Catat order, beranda/daftar/detail/arsip, halaman driver/pantau, tautan pendek `/d/ /p/ /j/`.
- **#159**: Pengajuan dana (tab Dana, `notifDanaDJ`).
- **#160**: PR6B tautan driver lengkap (live Maps, dokumentasi muat/bongkar, POD Hybrid, SLA 23.59, pantau sampai Terkirim), perapian tampilan vs prototipe (audit), kartu Biaya tambahan + Ajukan biaya, pemicu functions melewati dokumen `impor` (field dikunci rules).

## PENTING: dasar data berubah (5 Des 2026 sore)
- Excel pertama (`DAILY_REPORT_..._PSA_BDP.xlsx`) ternyata **laporan lini Depo kontainer**, bukan Tracking. Prototipe/form Trailer sebagian dibangun dari situ (kesepakatan 23).
- Data Tracking yang benar: **`DATABASE_TRUCKING_.xlsx`** (upload sesi 5 Des). TYPE JOB `ON CALL/ONCALL` = **Distribusi**; lainnya (REPOAN, IMPORT, EXPORT, DOMESTIK) = **Trailer**.
- Struktur kolom (sheet 2024–2026, ±8.800 baris): No, ISL/LIANI, CUSTOMER, SHIPMENT, TYPE JOB, NO. CONTAINER, NO. B/L, AJU, TYPE, SIZE, F/E, EMPTY DEPO, PICK UP, TUJUAN 1–4, VENDOR, TGL KEGIATAN, NO POL, TGL/JAM IN GUDANG, TGL/JAM OUT GUDANG, SUPIR, STATUS (SUDAH/BELUM BONGKAR, BATAL MUAT/BONGKAR, CANCEL), SJ/EIR, HARGA BELI, HARGA JUAL, biaya tambahan (LOLO, REPAIR, B. BONGKAR, GATE PASS, B. INAP, TUSLAH & KAWALAN, B. DOKUMEN, PARKIR), CATATAN, No. Invoice. Sheet tersembunyi `HARGA JUAL ALL TRUCKING` = daftar harga jual per customer/kegiatan/mobil/rute.
- Langkah: analisa selisih form Catat order + model data vs struktur ini → sepakati dengan pemilik (alur "Sepakati dulu") → revisi form/backend → impor arsip (terenkripsi, workflow manual, secret `IMPOR_KUNCI`).

## Berikutnya (setelah dasar data beres)
- Rancangan Beranda + Performa + laporan PDF/Excel (3 opsi gambar HP+desktop, lalu persetujuan).
- G3: PR8 SLA/email/POD fisik, PR9 dokumen (SJ aksen, BA kop, laporan), PR10 Pemberitahuan + pengaturan Admin Tracking. PR12 foto per tahap Trailer.

## Catatan
- Force-push ditolak izin sesi: sinkron main dengan `git merge origin/main`.
- Repo **publik**: data customer/harga hanya boleh masuk repo terenkripsi; jangan commit JSON/Excel mentah atau tangkapan berisi data asli.
