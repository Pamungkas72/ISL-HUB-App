# Serah terima: quotation Gudang final + lanjut PLB (20 Des 2026)

Baca ini lebih dulu; jangan baca ulang riwayat chat. Konteks umum: `serah-terima-quotation-seragam.md`, `quotation-seragam-progres.md`. Berkas ini juga **dokumen kesepakatan** Gudang (acuan pembangun dan pemeriksaan akhir).

## Status
- **Desain PDF Gudang: final, disetujui pemilik (20 Des 2026).** Prototipe di Artifact `4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c` (https://claude.ai/artifact/AK2NYD2QG4s5j29RqpuVTh), tab Gudang. Branch kerja `claude/nice-hamilton-p9xgpx`, tidak ada PR (hanya prototipe docs).
- **Belum dibangun ke aplikasi**: form Gudang, render dokumen, English (`DOK_EN`/`DOK_EN_POLA`/`FL.TNC_LINI_EN`), i18n UI, uji asap. Ini langkah berikut (lihat bawah).
- **Depo**: tabel diberi desain yang sama dengan Gudang (20 Des); nominal 20 ft dan 40 ft di zona gradasi. Prototipe saja; **aplikasi Depo belum disesuaikan** (PR #232 masih gaya lama).
- Lini berikut: **PLB** (sesi baru), lalu Sewa Container, Open Yard, FF, Quotation Project.

## Ringkasan isi Gudang (satu template, `id: 'gudang'`)
- Satu template untuk **Cold** dan **Dry** (opsi `tipe`). Cold: Chill room (0 – 4 °C, harian), Frozen (−18 s.d. −25 °C, bulanan), Cool room (15 – 20 °C, opsional), sewa 1 room (bulanan, desain A: baris terakhir tabel A). Dry: storage racking / non-racking, tanpa suhu dan tanpa minimum masa.
- **Satu tarif storage per varian**; ditagih dari **nilai aktual tertinggi** di antara jumlah pallet, berat (ton), dan volume (CBM). Kolom Tarif memuat "per pallet / ton / CBM". Tidak ada kotak "dasar penagihan" terpisah; penjelasan di S&K.
- **Handling in & out**: satu tarif gabungan, satuan per pallet atau per revenue ton (tertinggi antara ton dan CBM). Saklar "Pisah in dan out" memecah jadi dua baris.
- **Value added**: labeling per pcs, wrapping per pallet / karton / pcs (pilihan), saklar layanan paket kecil (packaging, pick & pack).
- **Sewa 1 room**: tarif penuh per bulan; ringkasan di tabel ("Luas 80 m² · ±40 pallet"), spesifikasi lengkap (10 × 8 × 4 m, luas, kapasitas ±40 pallet atau ±2 kontainer 20 ft) di S&K.
- **Tiga saklar nonaktif/aktif di UI** (aturan pemilik 20 Des): **Bundling room (include handling)**, **Minimum sewa room**, **Deposit sewa room**. Bila mati, fitur dan deskripsinya hilang dari lembar. Nilai default: bundling aktif, minimum aktif (3/6/12 bulan), deposit mati. Deposit: default = tarif room × minimum masa; bisa 1 bulan, 2 bulan, nominal bebas. Tanpa minimum: aturan dasar bulanan minimal 1 bulan di S&K tetap ada (tanyakan bila kontrak meniadakannya juga).
- Chip tabel: `Min. N bulan` (oranye) dan `Include handling` (hijau) di kolom Minimum sewa; teks "Include handling" (bukan "Termasuk handling…").
- **S&K**: lokasi gudang (alamat), jam operasional (Sen–Jum 08:00–17:00, Sabtu 08:00–12:00), lembur **Rp 350.000/jam**, suhu ruang (Cold saja), storage ditagih dari ukuran aktual tertinggi, sewa 1 room tarif penuh + spesifikasi (hanya bila ada room), minimum masa (dinamis), deposit (hanya bila aktif), DG ("wajib dikonfirmasi sebelum masuk gudang dengan melampirkan MSDS/SDS dan spesifikasi barang"), PPN, pembayaran.
- **Lampiran foto gudang**: 2–6 foto per lembar, judul foto bisa diubah di UI; hanya bila "Dengan foto gudang". Foto 5–6 memakai rasio 3/2.
- Halaman 1 memuat A+B+C lalu 2–3 butir S&K (`skBagi`); sisa S&K + penutup + TTD di halaman 2; lampiran foto halaman berikutnya.

## Desain bersama yang baru (berlaku Gudang dan Depo; lini lain menyusul bila pemilik setuju)
- **Tabel tarif = baris kartu membulat** (opsi B): tiap baris berbingkai 1 px #C5D3E2, sudut 12 px, jarak antar baris 4 px; **blok satuan lalu tarif bergradasi putih → biru muda → biru** (#EEF5FB → #C4E0F4); nominal selalu di zona gradasi. CSS: `.isl-kartu.g-b` (Gudang, via `KB`/`tbG`), `.g-b.g-2` (Depo, dua kolom 20/40 ft) di `seragam.css`.
- **Lebar kolom seragam antar blok**: blok A Gudang `[180, 100, 160, 246]`; B dan C `[280, 160, 246]` (kolom Tarif dan Satuan segaris dengan A). Depo `[280, 203, 203]`.
- **Garis biru kop halaman 1 sampai mentok kanan kertas** (kop lanjutan tidak). Garis judul blok A/B/C tetap memudar.
- **Kalimat penutup seragam** semua lini + Project (redaksi standar: "Penawaran ini berlaku sampai dengan **12 Januari 2027**. Demikian … Besar harapan kami … Atas perhatian dan kepercayaannya, kami ucapkan terima kasih."). Sewa Container masih berbentuk surat ("Dengan hormat…"): perlu keputusan pemilik.
- Header tabel dibiarkan **per lini** (pemilik memilih: Trucking 11 px tengah, Sewa Unit 9 px, lainnya 8,6 px kiri). Selisih kecil chip Distribusi 10,5 px dibiarkan.

## Tabel logika (inti)
| Jika | Maka |
|---|---|
| Tipe Dry | Tanpa suhu, tanpa sewa 1 room, tanpa butir minimum masa; satuan storage tetap per pallet/ton/CBM tertinggi |
| Tipe Cold + Cool room aktif | Baris Cool room (15 – 20 °C, harian) tampil |
| Sewa 1 room ada + bundling aktif | Baris room punya chip `Include handling`; handling in/out room ditulis "Include handling" |
| Bundling mati | Chip dan baris Include handling hilang |
| Minimum sewa mati | Chip jadi "Tanpa minimum"; kalimat minimum room hilang dari S&K |
| Deposit aktif, nilai default | Deposit = tarif room × minimum masa (bila minimum mati dihitung 1 bulan) |
| Foto aktif | Lampiran 2–6 foto di lembar terpisah; selain itu tidak ada lampiran |
| Isi halaman 1 melewati batas | Butir S&K pindah ke halaman 2 (`skBagi`); tidak ada blok terpotong |

## Terbuka (tanya pemilik)
- Kapasitas kontainer cukup 20 ft atau perlu 40 ft; jam tutup Sabtu 12:00 (asumsi).
- Penutup Sewa Container (bentuk surat vs redaksi standar).
- Terapkan gaya baris kartu membulat ke lini lain? Trucking dan Sewa Unit (tabel bergaris kotak) perlu konfirmasi.

## Langkah berikut
1. **Bangun Gudang ke aplikasi** (setelah pemilik memberi "Sepakat, bangun" untuk gambar-gambar di atas): form lini (`formulir-lini.js`), render (`app-core.js`: `DOC_CSS`, `renderDok`), English, i18n, uji asap. Selaraskan juga Depo dengan gaya baru.
2. **Mulai PLB** di sesi baru: tunggu komentar pemilik pada tab PLB; terapkan baris kartu membulat dan lebar kolom seragam (180/100/160/246) bila relevan.

## Cara kerja (hemat token)
- Edit langsung `docs/kesepakatan/prototipe/quotation-seragam/` (`dok-lini-1.js` Depo/CC/Trailer/Distribusi, `dok-lini-2.js` Sewa Unit/Gudang/PLB/…, `seragam.css` tambah di akhir, `kerangka.js`). Jangan baca `font.css`/`logo.js` (base64). Blok Sewa Unit milik revisi lain; jangan diubah tanpa diminta.
- Terbit: `publish_files` mode patch, `base_version` = versi live (`get_artifact`; **jangan** kirim `shared_live`). Bila 409, ambil `live`, sinkronkan, ulangi.
- Uji: Playwright, ukur tinggi isi tiap `.isl-page` (≤ ±1050 px), tangkap area yang berubah saja.
- Komentar Artifact: balas dengan `reply_comment`; resolve hanya untuk perbaikan kecil tuntas.

## Perintah pembuka sesi baru (tempel)
```
Baca docs/kesepakatan/serah-terima-gudang-quotation.md lalu lanjutkan revisi prototipe quotation seragam: lini PLB. Tangani komentar Artifact 4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c yang masuk, ikuti cara kerja di berkas itu.
```

## Pembaruan (20 Des 2026, akhir sesi)
- **Gudang sudah di aplikasi**: PR #238 merged (squash). Berkas: `formulir-lini.js` (`MESIN.gudang`), `app-core.js`, `dok-inti.js` (`.g-b`), `i18n-en.js`, `tests/asap/uji-gudang.js`. Draf Gudang lama direset ke struktur baru.
- **Depo di aplikasi belum** memakai gaya baris kartu membulat (prototipe sudah). Berikutnya bersama lini lain bila pemilik setuju.
- Asumsi belum dikonfirmasi pemilik: kontainer 20 ft di S&K, jam tutup Sabtu 12:00, lembur Rp 350.000/jam (isian form).
- Skenario terberat menyisakan ±170 px kosong di halaman 1 (blok C pindah utuh); opsi `alir:true` bila pemilik mau.
