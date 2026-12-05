# Titik lanjut Daily Job Tracking (dibaca sesi berikut LEBIH DULU, tanpa membuka riwayat chat)

Diperbarui: 5 Des 2026, saat batas pemakaian 5 jam tercapai (reset 10.00 UTC).

## Selesai
- **#156 merged + deploy**: G0+G1 (modul `daily-job-tr-ui.js`, helper `daily-job-kirim-hitung.js`, rules/storage, functions `djTautan/djDriver/djPantau/djNomor` + pemicu).
- **#158 merged**: PR4 Catat order, PR5 beranda/daftar/detail/arsip, PR6 halaman driver/pantau, tautan pendek `/d/ /p/ /j/`, Sentry menyamarkan token.

## Belum selesai (terhenti karena batas)
| PR | Status | Simpanan |
|---|---|---|
| PR5 beranda/daftar/detail/arsip | selesai, masuk PR #158 | - |
| PR7 pengajuan dana | selesai + perbaikan tinjauan; PR baru ke main | - |

Lanjutkan: `git apply docs/kesepakatan/wip/prN.patch` di worktree baru dari branch ini, lalu beri pembangun Sonnet prompt dari `tracking-pembangun.md` + baris "lanjutkan dari patch; sisa: …" (tabel di atas). Bila sub-agent lama masih bisa di-SendMessage, lanjutkan itu saja.

## Langkah berikut
1. Selesaikan PR5 dan PR7 → tinjau (peninjau Opus, keamanan) → QA Haiku (uji-i18n, audit tema 4 kombinasi, asap Daily Job).
2. Buka PR ke main (judul "Daily Job Tracking gelombang 2"), CI hijau → merge → cek deploy.
3. G3: PR8 SLA/email/POD fisik, PR9 dokumen (SJ aksen, BA kop, laporan rentang), PR10 Pemberitahuan. G4: PR11 impor Excel arsip (tunggu file pemilik), PR12 foto per tahap Trailer. Lanjutan PR6 (lihat `tracking-rencana-bangun.md`).

## Catatan penting
- PR4 menyimpang (diterima orkestrator): banner rate netral tanpa tarif; No. DO diambil saat Simpan; `jalurUbah()` disiapkan untuk PR5.
- Force-push ke branch ditolak izin sesi: sinkron main dengan `git merge origin/main`.

## PR11: impor SEKALI Excel Trailer lama (PSA BDP, 5 Des 2026)
Sumber: sheet BDPI, 644 baris kontainer. **644 job = 608 arsip (ada TGL OUT) + 36 aktif** (tanpa TGL OUT; tahap "Kembali empty" berikutnya).
- Berkas: `scripts/impor-arsip/psa-bdp-2026-12-04.json.enc` (terenkripsi AES-256, kunci = secret `IMPOR_KUNCI`; repo publik), `impor.js`, workflow `.github/workflows/impor-arsip-tracking.yml`; uji `tests/unit/impor-arsip.test.mjs`, `tests/asap/uji-impor-arsip-ui.js`.
- Pemetaan: satu job per kontainer, kategori `Trailer Impor`, ID `imp-psa-<kontainer>-<yyyymmdd masuk>`, `noDo` = `bl` = No. B/L, customer dirapikan, kontainer `{no,size,tipe,dg}` (BB=Y), `tps`, `forwarder`, `plat` = nopol masuk, `platKeluar` = nopol keluar, ISL = `Internal`, VENDOR/VENODR/VEDNOR = `Vendor` (TOP, tanpa rate), `tahap` dari TGL/JAM IN dan OUT, penanda `impor:{sumber,baris,party,pada}` + `diimpor:true`, `emailCust:false`.
- Pemicu functions melewati dokumen `impor` (email customer, tautan/rate, vendor draf, tarif vendor). **Deploy functions harus selesai sebelum menjalankan impor.**
- **Langkah jalan** (hanya setelah merge + deploy): GitHub › Actions › "Impor arsip Tracking" › Run workflow (branch main) › mode `uji` (hitung saja; harus: 644 = 608 arsip + 36 aktif, dilewati 0) › ulangi dengan mode `tulis`. Aman diulang (dokumen yang sudah ada dilewati). Kelompok Tracking dicari otomatis; gagal bila tidak ada atau lebih dari satu.
