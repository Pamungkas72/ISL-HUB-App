# Revisi PDF quotation lewat prototipe cermin (25 Des 2026)

Baca ini lebih dulu. Menggantikan prototipe tulis tangan (`prototipe/quotation-seragam/`) sebagai tempat pemilik berkomentar.

- **Artifact:** slug `05884274-3804-4b04-b26d-c29003d230ca`, https://claude.ai/artifact/1gd7HTetvKQgyaPbhT1fdj (akses: owner).
- **Isinya sama dengan aplikasi** karena dirender oleh kode aplikasi (`renderDok`), dengan data contoh dan pengaturan bawaan (kop, S&K).
- **Alur:** pemilik komentar per lini → ubah **kode aplikasi** (bukan HTML prototipe) → uji → PR → merge → bangkitkan ulang dan terbitkan.
- **Bangkitkan ulang** (setelah `git fetch origin main`):
  `NODE_PATH=/opt/node22/lib/node_modules node docs/kesepakatan/prototipe/alat/buat-cermin.js <folder> <YYYY-MM-DD>`
  lalu `publish_files` (mode patch) `index.html`, `dok.css`, `img/*`.
- **Jangan komit hasil bangkitan**; cukup alatnya.

## Terlihat saat dibuat (belum diperbaiki, menunggu komentar pemilik)
- Sewa Unit: "Rp" turun ke baris sendiri di kolom tarif.
- Freight Forwarding (belum diseragamkan): tarif Rupiah berlabel "USD", Jumlah tidak mengalikan Qty.
- Distribusi: chip layanan "EXPRESS" terpotong dua baris.

## Aturan 25 Des 2026
- Usulan S&K Distribusi nomor 2 (baru di kanvas, belum di aplikasi): "Barang wajib diasuransikan. Bila lewat kami, sertakan dokumen nilai barang; premi mengikuti asuransi." Kolom: Origin / Destinasi (EN: Destination).
- Kop rapat (disetujui, diterapkan): padding atas lembar 18 px, kotak kop 72 px, pita kanan atas berakhir di y=99; berlaku semua quotation.
- Cermin = gambar tiap lembar dari jalur PDF aplikasi; hanya yang sesuai aplikasi. Perbarui: `publish_files` (index.html + img/*).
- Permintaan desain ulang: 3 opsi di **kanvas** (Design), jangan di cermin. Distribusi: opsi B + kepala B1 (biru gradasi) dipilih; tabel dirombak, Zebra + kepala Varian 2 (judul polos, kolom biru) dipilih; 6 pola disetujui (kanvas 1e310536-1c0e-4e68-b2ee-1d29f65c4680) dan diterapkan 25 Des 2026.

### Ketentuan bawaan Distribusi mengikuti isi penawaran (usulan 25 Des 2026, belum di aplikasi)
| Butir | Muncul/berubah jika |
|---|---|
| Multi drop (biaya per titik) | hanya bila ada rute lebih dari 1 titik (aplikasi sudah begini); catatan kaki di bawah tabel dihapus |
| Pembatalan, inap, waktu tunggu | hanya menyebut jenis unit yang dikutip; kelompok tanpa unit hilang beserta nominalnya |
| "kecuali yang ditandai di tabel" (TKBM) | hanya bila ada baris bertanda TKBM |

Keputusan owner 25 Des 2026: CDD Long masuk kelompok tarif CDE/CDD (bersama Blind Van).

### Catatan per rute Distribusi (pilihan owner 25 Des 2026, diterapkan)
- Sampai 3 jenis unit: catatan di samping nama rute.
- Lebih dari 3 jenis unit: nomor kecil di rute, isi catatan bernomor di bawah tabel (opsi A).
- Express tetap lencana di samping tujuan. Kolom "Catatan" terpisah ditolak.
- **Express tidak berlaku untuk rute multi drop** (aturan owner 25 Des 2026): hanya rute berpasangan atau satu kota destinasi. Saat diterapkan, form aplikasi juga harus mencegahnya.
- **Pembatalan hari H** (owner 25 Des 2026): CDE/CDD Rp500.000, Fuso/Tronton **Rp1.000.000** (dulu Rp1.500.000). Ubah juga teks bawaan ID dan EN di `app-core.js` saat diterapkan.
- **Biaya inap** (owner 25 Des 2026): CDE/CDD Rp1.000.000, Fuso/Tronton Rp1.500.000 per 24 jam. 
- **Waktu tunggu bongkar** (owner 25 Des 2026): CDE/CDD **Rp500.000** (dulu Rp700.000), Fuso/Tronton Rp1.000.000.
- **Pembatalan, inap, waktu tunggu hanya menyebut jenis unit yang dikutip** (owner 25 Des 2026, menggantikan "selalu lengkap"); semua jenis dikutip = semua disebut.

## Diterapkan ke aplikasi (25 Des 2026)
- Tabel Distribusi (`formulir-lini.js` dok, CSS `.dz` di `dok-inti.js`), saringan S&K per unit (`saringSk`), S&K bawaan versi 6, kop rapat semua quotation tema-b, Express mati untuk multi drop.
- CDE Long ikut kelompok CDE/CDD. Butir multi drop Distribusi tidak lagi menyebut "(tujuan)" karena tujuan yang ditampilkan = titik terakhir.
- Word (.docx) belum ikut kop rapat (tata letak sendiri).

- Aturan pemilik (25 Des 2026): satu kanvas dipakai ulang untuk revisi tiap halaman/quotation; isi lama diganti. Distribusi dan Trailer sudah diterapkan (26 Des 2026).
