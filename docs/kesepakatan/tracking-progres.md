# Titik lanjut Daily Job Tracking (dibaca sesi berikut LEBIH DULU, tanpa membuka riwayat chat)

Diperbarui: 5 Des 2026 malam.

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

## PR11: impor SEKALI Excel DATABASE TRUCKING 2024-2026 (5 Des 2026)
**Koreksi (5 Des 2026 malam): data impor ditulis ke koleksi terpisah `dj_arsip`, BUKAN `dj_job`** (agar Daily Job tidak membaca ±7,6 ribu dokumen tiap dibuka). Bentuk dokumen sama dengan dj_job + field `bulan` "YYYY-MM". Rules: baca seperti dj_job kelompoknya, tulis ditolak klien (Admin SDK saja). UI memuat sesuai kebutuhan: chip Arsip = kueri `kelompokId` + `bulan` (dua kesamaan, tanpa indeks komposit; bulan bawaan dicari mundur dari bulan ini), pencarian teks lewat tombol "Cari di semua arsip" (muat seluruh dj_arsip kelompok sekali per sesi). Daftar aktif, dashboard, dan notifikasi tidak membaca dj_arsip. Di bawah, "dj_job" untuk hasil impor dibaca sebagai dj_arsip.
Keputusan (57)-(60): semua sheet data (2024, 2025, bulanan, 2026), HARGA JUAL diabaikan, **semua masuk Arsip**. Data terenkripsi `scripts/impor-arsip/database-trucking.json.enc`; JSON mentah di-.gitignore (jangan commit).
- **Hasil konversi**: 11.396 baris data dari 34 sheet, 3.783 duplikat antar sheet dibuang, 9 baris tanpa tanggal dilewati = **7.613 job** (Distribusi 1.843, Trailer Repo 5.095, Impor 393, Ekspor 194, Domestik 88), **35 batal** (Dibatalkan), sisanya Selesai; semua `arsip:true`.
- Pemetaan: TYPE JOB ON CALL/DAILY RENT/LTL = Distribusi (armada dari TYPE/SIZE), REPOAN/REPO = Trailer Repo, IMPORT/EXPORT/DOMESTIK = Trailer; customer/consignee/entitas (LPCL dan LIANI = LIANI, selain itu ISL)/B/L/AJU/F/E/depo/titik pick up + tujuan 1-4/vendor (ISL = Internal, lainnya TOP)/nopol/driver/rate = HARGA BELI/biaya tambahan (termasuk Tol, Asuransi)/`noInvoice`/`catatan`/`statusAsli`/`sjEir`; ID `imp-trk-<hash 10 hex kunci duplikat>`; penanda `impor:{sumber,sheet,baris}` + `diimpor:true` + `emailCust:false`.
- Duplikat: kunci (tgl kegiatan, kontainer atau nopol, customer, pick up, tujuan 1); baris kembar dalam satu sheet tetap disimpan (18).
- Berkas: `konversi.py` (xlsx ke JSON), `impor.js`, workflow `.github/workflows/impor-arsip-tracking.yml`, uji `tests/unit/impor-arsip.test.mjs` dan `tests/asap/uji-impor-arsip-ui.js` (dilewati bila JSON tidak ada).
- Ulang konversi: `python3 -I scripts/impor-arsip/konversi.py <xlsx> /tmp/x.json`, lalu enkripsi dengan `openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in /tmp/x.json -out scripts/impor-arsip/database-trucking.json.enc -pass file:<kunci>`.
- **Langkah jalan** (hanya setelah merge + deploy functions): tambah secret `IMPOR_KUNCI`, GitHub › Actions › "Impor arsip Tracking" › Run workflow (branch main) › mode `uji` (harus: 7.613 job, dilewati 0) › mode `tulis`. Aman diulang (dokumen yang ada dilewati). Kelompok Tracking dicari otomatis; gagal bila tidak ada atau lebih dari satu.

## Berikutnya (setelah dasar data beres)
- Rancangan Beranda + Performa + laporan PDF/Excel (3 opsi gambar HP+desktop, lalu persetujuan).
- G3: PR8 SLA/email/POD fisik, PR9 dokumen (SJ aksen, BA kop, laporan), PR10 Pemberitahuan + pengaturan Admin Tracking. PR12 foto per tahap Trailer.

## Catatan
- Force-push ditolak izin sesi: sinkron main dengan `git merge origin/main`.
- Repo **publik**: data customer/harga hanya boleh masuk repo terenkripsi; jangan commit JSON/Excel mentah atau tangkapan berisi data asli.
