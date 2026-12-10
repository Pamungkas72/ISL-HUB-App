# Audit kecepatan (10 Des 2026)

## Sudah diperbaiki
| Masalah | Penyebab | Perbaikan | Hasil (2.000 tarif) |
|---|---|---|---|
| Ketik angka quotation Depo delay | Tiap ketukan: setiap sel dicocokkan ke **seluruh** tarif Master Rate, nama dinormalisasi ulang (`normT`/`kataNama`) dan daftar lokasi digabung ulang per tarif | `formulir-lini.js`: label tarif ternormalisasi di-cache per tarif, peta lokasi sekali per data, hasil pencocokan disimpan selama satu ketukan | HP (CPU ×4): ±2.000 → ±35 ms; desktop: ±360 → ±8 ms |
| Login: skrip besar diunduh belakangan | 5 skrip (app-core 1,1 MB, formulir-lini, logo, sales, pembuat-format) baru diunduh **setelah** semua data selesai, satu per satu | `app-boot.js`: pramuat sejak awal, berjalan bersamaan dengan data | jeda unduh skrip hilang dari jalur tunggu |

## Penyebab login berat yang tersisa (perlu keputusan)
1. **Semua data dibaca penuh tiap login**: ±25 koleksi (semua tarif, vendor, customer, quotation, order, riwayat quotation, referensi lokasi) lewat `getDocs` tanpa batas. Beranda pun menunggu semua ini.
2. **Sesi hilang saat jendela ditutup** (`browserSessionPersistence`): tiap buka = login + unduh ulang semua.
3. **Firestore tanpa cache persisten**: salinan IndexedDB 12 jam ada, tetapi setelah tampil tetap mengunduh ulang semuanya.
4. **Skrip besar tanpa minify/bundle**: app-core 1,1 MB (349 KB gzip); JS `no-cache` → ±60 modul divalidasi ulang berantai tiap buka.

## Opsi (urut dampak)
| Opsi | Isi | Dampak | Usaha |
|---|---|---|---|
| A | Beranda tidak menunggu data Quotation/Master Rate; dimuat saat menu dibuka | login → Beranda jauh lebih cepat | sedang |
| B | Cache persisten Firestore (`persistentLocalCache`) + sinkron hanya dokumen berubah (`diperbaruiPada >` waktu sinkron terakhir) | unduh ulang ±0 bila data tidak berubah; biaya baca turun | besar |
| C | Build `esbuild` (bundle + minify) + nama berkas ber-hash + cache `immutable` | unduhan skrip ±1/3, tanpa validasi berantai | sedang |
| D | Batasi riwayat/quotation lama (mis. 12 bulan terakhir, sisanya saat dicari) | data login lebih kecil seiring waktu | kecil–sedang |

## Volume data asli (dihitung 10 Des 2026, kunci service account)
Dibaca penuh tiap login: **1.689 dokumen, ±1,16 MB JSON** (sebelum gzip).

| Kelompok (dimuat saat login) | Dokumen | Ukuran | Terbesar |
|---|---|---|---|
| Master Rate | 1.271 | 490 KB | `master_tarif` 625 dok / 391 KB, `master_modal` 554 / 72 KB |
| Quotation/Customer | 196 | 661 KB | `qt_quotations` **25 dok / 473 KB** (`dokumenModel` 214 KB, `baris` 103 KB, `tncCc` 48 KB), `qt_pengaturan` 1 dok / 116 KB (`aset` 81 KB: logo/TTD/cap) |
| Referensi lokasi | 222 | 36 KB | `distribusi_kecil_lokasi` 123, `trucking_trailer_zona` 79 |

Tidak dimuat saat login (sudah sesuai kebutuhan): `dj_arsip` 7.613, `master_tarif_riwayat` 1.585, `dj_job` 154, `cache_rute`, `uj_*`, `lg_*`.

Temuan:
- **Beranda butuh data Quotation** (`__islBeranda.ringkas`: omzet, order, quotation aktif dari `qt_quotations`/`qt_orders`). Opsi A = Beranda tampil dulu, kartu omzet menyusul.
- **Opsi D seperti ditulis (12 bulan) belum berdampak**: semua 25 quotation dibuat < 12 bulan. Beban ada di **isi per dokumen** (±19 KB/quotation, model dokumen ikut tersimpan), bukan jumlahnya.
- Jumlah dokumen didominasi Master Rate (75%), ukuran didominasi Quotation (57%).
