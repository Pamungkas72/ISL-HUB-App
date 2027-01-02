# Quotation Gudang PLB (kesepakatan desain PDF, 20 Des 2026)

Status: **prototipe PDF disetujui pemilik ("sudah cukup", 20 Des)**. Prototipe disimpan di `docs/kesepakatan/prototipe/quotation-seragam/dok-lini-2.js` (blok `3. PLB`; buka `index.html#plb`). **Dibangun ke aplikasi (20 Des 2026)**: mesin `plb` di `public/js/formulir-lini.js` (`MESIN.plb`, `PLB_BLOK`, `plbSk`); data lama (mesin `pilih`) bermigrasi otomatis lewat `pastikanP`. Uji: `tests/asap/uji-plb.js`.

## Blok (huruf mengikuti blok yang terbit)
| Blok | Isi | Wajib? |
|---|---|---|
| A PLB administrasi service | Pemasukan (BC 1.6/2.7/4.0/4.1), Pengeluaran (BC 2.8/3.3/P3BET) per dokumen, E-Seal per container | ya |
| B Customs clearance handling | 20 ft / 40 ft (pertama, berikutnya), LCL (2 ton/CBM pertama, tambahan) | saklar |
| C Handling | container 20/40 ft (satu kegiatan, in atau out, tarif sama), handling in/out per revenue ton | ya |
| D Lift on/lift off dan moving | LoLo 20/40 ft, moving/shifting, per revenue ton | saklar |
| E Storage | indoor/outdoor, curah indoor/outdoor, kolom Harian dan Bulanan (per revenue ton) | saklar |
| F Trucking | pelabuhan ↔ gudang PLB, 20/40 ft per trip | saklar |
| G Lainnya | Lartas, Surveyor, Inspection, Inventory management (inbound dan outbound, satu layanan), pemeriksaan fisik, laporan mutasi | saklar |
| H Overtime | tarif hari kerja dan hari libur per jam (diisi di aplikasi) | saklar |
| L Lampiran foto | 2/4/6 foto gudang, judul dan keterangan diisi di form, alamat lokasi di bawah judul | saklar |
Angka di prototipe adalah **contoh**.

## Aturan tampilan
- Gaya tabel = Gudang Dry/Cold (kartu bulat per baris, kolom tarif bergradien).
- **Blok mengalir otomatis tanpa gap**: tinggi blok diukur, diisi berurutan ke halaman A4; tabel yang tidak muat dipecah per baris (min. 2 baris, kepala kolom diulang); butir S&K mengalir per butir; TTD ikut kalimat penutup; lampiran foto lembar sendiri. Di aplikasi: pengemasan ini harus ikut aturan A4 `CLAUDE.md` (tidak ada baris/blok terpotong, judul blok ikut isinya).
- Kata kunci di pembuka, S&K, dan penutup **tebal**.

## S&K (9 butir bila semua aktif, nomor otomatis)
1 Lokasi, jam operasional (Sabtu opsional), overtime di luar/melewati jam akhir · 2 Dasar hitung handling dan storage · 3 Minimum storage 1 bulan; tarif bulanan hanya sewa dedicated (min. luas dan masa sewa), ditagih penuh satu bulan, di luar itu harian · 4 Deposit sewa dedicated · 5 Kepabeanan dan barang berbahaya (DG) · 6 Trucking · 7 Biaya pihak ketiga dan reimbursement + TOP · 8 PPN/pajak, perubahan harga, biaya tambahan · 9 Pembayaran jasa + TOP.

## Isian dan saklar di form (nanti)
Saklar blok B, D, E, F, G, H, lampiran foto; saklar butir S&K: overtime, minimum 1 bulan, dedicated, deposit, DG, jam Sabtu. Isian: min. luas sewa (m²), min. masa sewa (bulan), besaran deposit (nominal atau bulan), **TOP biaya pihak ketiga/reimbursement (7 atau 14 hari)**, **TOP jasa (bawaan 30 hari, bisa diubah)**, jumlah foto + judul/keterangan tiap foto, nama dan alamat lokasi PLB.

## Tabel logika
| Jika | Maka |
|---|---|
| Storage dimatikan | blok E, butir 3-4 (storage) hilang; handling tidak menyebut storage |
| Overtime dimatikan | butir overtime di S&K ikut hilang |
| Trucking dimatikan | butir trucking hilang; huruf blok bergeser |
| Min. masa sewa isi satu angka | S&K menulis "min. N bulan"; kosong = "3, 6, hingga 12" |
| Deposit kosong | "sebesar nilai minimum masa sewa" |
| TOP reimburse kosong | 7 hari; TOP jasa kosong | 30 hari |

## Terbuka
- Thread Artifact: susunan dokumen BC pemasukan/pengeluaran (menunggu tim customs); desain storage.
- Penerapan ke aplikasi: PLB di aplikasi memakai mesin `pilih` (katalog layanan generik); template tetap A–H ini perlu keputusan arsitektur (mesin baru seperti Gudang atau menyesuaikan `pilih`), plus terjemahan EN (`DOK_EN`) dan uji `uji-asap`.

## Revisi 2 Jan 2027 (template PLB versi 4)
Quotation PLB baru memakai versi 4; quotation lama tetap versi 3. Acuan: `prototipe/form-blok-layanan/`.

| Jika | Maka |
|---|---|
| Form PLB baru dibuka | Semua blok menyala, tarif terisi dari tarif bawaan di database (samar; pekat bila diubah) |
| Master menekan "Jadikan tarif ini bawaan PLB" | Tarif terisi disimpan di pengaturan dokumen; angka tidak masuk repo |
| Tarif kosong atau nol | Barisnya tidak tercetak |
| Judul blok, keterangan, atau judul kolom diketik | Dipakai di form dan PDF |
| Blok digeser, ditambah, atau blok buatan dihapus | Huruf di PDF mengikuti urutan |
| Storage bulanan | Per m², sewa dedicated dengan luas area dikunci; tanpa itu tarif harian per revenue ton |
| Layanan diberi catatan | Tercetak di kolom Catatan; satuan tetap di kolom satuan |

Blok dan baris: Trucking LCL (2 CBM pertama, per CBM berikutnya) menjadi blok sendiri; Handling gudang memuat container 20 ft, 40 ft, LCL in, LCL out; Breakbulk masuk Customs clearance; Trucking berisi Repo dan Import Gudang PLB. Syarat minimum luas dan masa sewa dihapus.
Belum termasuk: tambah kolom di PLB.
