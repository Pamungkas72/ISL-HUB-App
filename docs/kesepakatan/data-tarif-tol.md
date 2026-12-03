# Data tarif tol (referensi estimasi biaya tol truk)

Diperiksa: 3 Des 2026. Berkas data: `public/data/tarif-tol.json` (52 ruas (36 terverifikasi, 16 perkiraan; 12 bertarif null diestimasi dari rata-rata koridor)).

## Ringkasan

- Tujuan: tabel tarif tol per ruas untuk golongan I-V, dipakai untuk estimasi biaya tol truk saat data Google Maps tidak tersedia.
- Tarif per ruas dicatat **gerbang-ke-gerbang** (ujung ke ujung ruas), bukan per km.
- Sumber utama: tabel BPJT (`Tarif-Tol-Jabodetabek.pdf`, `Tarif-Tol-TransJawa.pdf`, `Tarif-Tol-TransSumatera.pdf`, `Tarif-Tol-Non-Trans.pdf`).
- Tarif BPJT memuat SK 2022-2025. Kenaikan 2026 (mis. SK 7427/2026 Trans Sumatera per 21 Agus 2026) belum semua masuk.

## Pemetaan golongan

| Golongan | Kendaraan (BPJT) |
|---|---|
| I | Sedan, jip, pick-up, truk kecil, bus |
| II | Truk 2 gandar |
| III | Truk 3 gandar |
| IV | Truk 4 gandar |
| V | Truk 5 gandar atau lebih |

Usulan pemetaan tipe truk ISL (perlu persetujuan pemilik):

| Tipe truk ISL | Golongan |
|---|---|
| Blind Van / CDE | I |
| CDD / Fuso | II |
| Tronton | III |
| Trailer Engkel | IV |
| Trailer Tronton | V |

## Cakupan

| Koridor | Ruas | Keterangan |
|---|---|---|
| Jabodetabek | 13 | JORR S, Non-S, W1, W2 Utara; Jakarta–Cikampek; Jagorawi; Jakarta–Tangerang; Becakayu; Cibitung–Cilincing Seksi 4; Dalam Kota Seksi A; Soedijatmo; Cipularang; Padaleunyi |
| Trans Jawa | 14 | Cipali; Palimanan–Kanci; Kanci–Pejagan; Pejagan–Pemalang; Pemalang–Batang; Batang–Semarang; Semarang Seksi A-B-C; Solo–Ngawi; Ngawi–Kertosono; Kertosono–Mojokerto; Gempol–Pandaan; Gempol–Pasuruan; Probolinggo–Banyuwangi (segmen Gending–Paiton); Tangerang–Merak |
| Trans Sumatera | 6 | Bakauheni–Terbanggi Besar; Terbanggi Besar–Kayu Agung; Palembang–Indralaya; Pekanbaru–Dumai; Medan–Binjai; Binjai–Tanjung Pura |
| Kalimantan | 1 | Balikpapan–Samarinda |
| Bali | 1 | Bali Mandara (perkiraan) |
| Sulawesi | 1 | Manado–Bitung (perkiraan) |

Status: **32 terverifikasi** (sumber BPJT atau berita yang mengutip SK), **4 perkiraan**.

Belum masuk (tidak ditemukan tabel tarif per golongan yang bisa dipakai):
- Trans Jawa: Semarang–Solo, Surabaya–Gempol, Surabaya–Mojokerto, Pasuruan–Probolinggo, Pandaan–Malang, Cisumdawu (Seksi 1-3), Cisumdawu sisanya.
- Trans Sumatera: Indrapura–Kisaran, Sigli–Banda Aceh, Bengkulu–Taba Penanjung, Medan–Kualanamu–Tebing Tinggi, Kayuagung–Palembang–Betung.
- Kalimantan/Sulawesi: Makassar (Ujung Pandang / Seksi IV).
- Jabodetabek: JORR E, Akses Tanjung Priok, Bogor Ring Road, Serpong–Balaraja, Cengkareng–Batu Ceper–Kunciran, Kunciran–Serpong, Depok–Antasari.

## Catatan data

- **Bakauheni–Terbanggi Besar**: tabel BPJT lama (SK 455/2023) Golongan I Rp189.500 sudah diganti. Golongan I Rp254.000 sejak 27 Nov 2025 (berita). Golongan II-V diskala 1,5x dan 2x (perkiraan).
- **Probolinggo–Banyuwangi**: hanya segmen Gending–Paiton dari Wikipedia (Kepmen PU 7683/2026). Belum diverifikasi ke BPJT.
- **Ngawi–Kertosono**: pasangan Klitik–Kertosono. Pasangan Ngawi (gerbang utama) tidak ada di tabel.
- **Kertosono–Mojokerto**: pasangan Batas Barat–Mojokerto.
- **Semarang Seksi A-B-C**: sistem terbuka (satu tarif). Dibayar dua kali bila melintas penuh.
- **Batang–Semarang**: Rp111.500 (BPJT). Berita 2026 menyebut Rp144.500 untuk pasangan gerbang lain; cek ulang.
- **Soedijatmo**: tarif IV-V hanya Rp1.000 di atas II-III. Sesuai tabel BPJT, tetapi perlu dicek.
- **Becakayu**: nama gerbang ujung terpotong di PDF.
- **Balikpapan–Samarinda**: tarif dari berita yang mengutip SK 398/2023.
- **Koordinat**: perkiraan kota atau gerbang, bukan hasil geocoding. Belum diverifikasi di peta.
- **Panjang km**: hanya diisi bila ada sumber luar (Cipali, Cipularang, Padaleunyi, Tangerang–Merak, Balsam). Lainnya `null`.
- **berlakuSejak**: hanya diisi bila ada tanggal jelas. Sisanya `null` (tanggal SK belum diambil dari PDF).

## Sumber

- BPJT Jabodetabek: https://bpjt.pu.go.id/wp-content/uploads/Tarif-Tol-Jabodetabek.pdf
- BPJT Trans Jawa: https://bpjt.pu.go.id/wp-content/uploads/Tarif-Tol-TransJawa.pdf
- BPJT Trans Sumatera: https://bpjt.pu.go.id/wp-content/uploads/Tarif-Tol-TransSumatera.pdf
- BPJT Non-Trans: https://bpjt.pu.go.id/wp-content/uploads/Tarif-Tol-Non-Trans.pdf
- Balikpapan–Samarinda (CNBC Indonesia, 26 Apr 2023): https://www.cnbcindonesia.com/news/20230426150816-4-432467/tarif-tol-balikpapan-samarinda-resmi-naik-catat-rinciannya
- Pembanding (tidak dijadikan sumber utama): Katadata (Trans Sumatera 2026), Liputan6 (Trans Jawa Mudik 2026), Wikipedia id (Probolinggo–Banyuwangi), baktertol.com (Bakauheni).

## Keputusan terbuka

1. Setujui pemetaan tipe truk ISL ke golongan di atas.
2. Ruas yang belum masuk: cari sumber BPJT lain, atau isi secara manual?
3. Tarif perkiraan (Bakauheni II-V, Bali Mandara, Manado–Bitung): dipakai dulu, atau tunggu verifikasi?
