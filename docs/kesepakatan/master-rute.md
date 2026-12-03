# Kesepakatan: Master Rute (dulu Uang Jalan) + Daftar harga trucking (3 Des 2026)

Disepakati pemilik ("Sepakat") setelah prototipe v11: `prototipe/master-rute.html` (juga https://claude.ai/artifact/VXzaPjr5iiXyMF32uLFKRR).

## Ringkasan
- Tab **Uang Jalan** di Master Rate berganti nama **Master Rute**, berisi sub-tab: **Uang jalan**, **Kalkulator**, **Daftar harga**, **Pengaturan biaya**.
- Akses: **master dan admin** (cost/margin rahasia).
- **Uang jalan**: satu baris per rute (asal → kab/kota), kolom per tipe unit berisi nilai uang jalan tersimpan; klik nilai = rincian komponen; sel kosong "— hitung" membuka Kalkulator.
- **Daftar harga** (desktop desain B, HP desain C):
  - Desktop: panel kiri zona tujuan (jumlah kota), asal muat, pilihan kolom tipe unit; kanan tabel rute × tipe unit, harga bisa disesuaikan per sel.
  - HP: strip ringkasan (jumlah rute, margin rata-rata, jumlah estimasi), chip zona geser, kartu per rute (harga 2 kolom), tombol Buat quotation melayang.
  - Zona cepat: Jabodetabek, Jawa Barat, Banten, Jawa Tengah & DIY, Jawa Timur, Bali & Nusa Tenggara, Sumatera, Kalimantan, dst. (seluruh Indonesia).
  - Centang rute → **Buat quotation** (Trucking Trailer dan/atau Distribusi sesuai tipe unit) mengikuti template quotation.
  - Unduh **Excel** dan **PDF A4 landscape** dengan kop quotation (`gambar/pdf-B-landscape.png`).
  - **Sumber harga jual saran quotation Trailer/Distribusi** (tarif lini trucking tidak perlu isian harga jual).
- **Pengaturan biaya** (desain B: menu kiri desktop / segmen HP, `gambar/pb-B-submenu.png`): Solar · Tipe unit (rasio km/liter, insentif per trip, golongan penyeberangan) · Komponen tambahan (nama, per rit/per hari, nilai) · Penyeberangan (lintasan se-Indonesia, tarif per golongan V–VIII, bisa tambah) · **Tarif tol** (tambahan 3 Des 2026: daftar ruas tol per koridor dengan tarif golongan I–V, hasil riset internet, bisa diedit; dipakai bila data Google belum tersedia, dan diperbarui otomatis dari Google setelah kunci API aktif) · Riwayat perubahan (siapa, kapan, dampak ke harga). Nilai ini otomatis terisi di Kalkulator dan tetap bisa diubah per perhitungan.
- **Pengingat 3 bulanan** ke master/admin: cek harga solar dan tarif penyeberangan (bukan tol). Banner ringkas satu baris, hilang otomatis 30 detik, + lonceng.
- **Tidak termasuk (tahap ini)**: isi balik file Excel RFQ customer (tahap 2, menunggu contoh file), pemesanan vendor.

## Tipe unit (keputusan 3 Des 2026)
7 kolom, sama dengan armada Master Uang Jalan (`uang-jalan-hitung.js` ARMADA): **Blind Van (bv), CDE (cde), CDD (cdd), Fuso (fu), Tronton (tr), Trailer Engkel (te), Trailer Tronton (tt)**. Varian CDE Long/CDD Long dan data lama Trailer 20'/40' tetap terbaca tetapi bukan kolom. Golongan penyeberangan: bv, cde = V; cdd, fu = VI; tr = VII; te, tt = VIII. Golongan tol: GOL_AWAL yang ada.

## Tabel logika
| Jika | Maka |
|---|---|
| Wilayah tujuan | Semua kab/kota Indonesia (±514) dengan koordinat, data statis di sistem |
| Asal muat | Lokasi di Master Rate (bisa ditambah) |
| Jarak | **Hanya darat**: Google Routes; rute antar pulau = asal → pelabuhan muat + pelabuhan bongkar → tujuan; jarak laut tidak dihitung; disimpan 30 hari |
| Tol | Dari Google Routes bila kunci aktif (golongan sesuai tipe unit). Bila belum: dari **daftar tarif ruas tol** di Pengaturan biaya (hasil riset, bisa diedit), dijumlahkan sepanjang koridor yang dilewati rute |
| Penyeberangan | Tarif pp lintasan yang dilewati × golongan tipe unit (lihat Tipe unit) |
| Cost (uang jalan) | Solar (jarak darat pp ÷ rasio km/liter × harga solar) + tol + penyeberangan + insentif per trip + komponen tambahan |
| Harga jual saran | Cost × (1 + markup lini Trailer/Distribusi), dibulatkan ke atas **Rp1.000**; bisa diubah per sel |
| Margin % | Hanya bila rute + tipe unit punya **uang jalan tersimpan**: (harga jual − uang jalan) ÷ harga jual. Tanpa uang jalan: label "estimasi", tanpa % |
| Ubah solar/insentif/penyeberangan/rasio | Tercatat di Riwayat (oleh nama akun, dari → ke, dampak rata-rata %) |
| Pengingat | Tiap 3 bulan sejak cek terakhir solar/penyeberangan |
| Banner | Ringkas, hilang otomatis 30 detik (aturan galat otomatis) |

## Keputusan tarif tol (3 Des 2026)
- Golongan tol: Blind Van/CDE = I, CDD/Fuso = II, Tronton = III, Trailer Engkel = IV, Trailer Tronton = V.
- Ruas tanpa tarif per golongan: diestimasi dari **tarif per km rata-rata koridor** (golongan sama) × panjang ruas, berlabel "perkiraan", sampai diisi manual atau Google aktif.
- Tarif perkiraan (ruas tol dan penyeberangan) **dipakai** dengan label "perkiraan" dan bisa dikoreksi di Pengaturan biaya.
- Rasio golongan dari tol Google golongan I: II/III = 1,5×, IV/V = 2×.

## Keputusan Buat quotation (3 Des 2026)
- Quotation Trailer: Trailer Engkel → kolom 20 ft, Trailer Tronton → kolom 40 ft.
- Tronton biasa, Blind Van, CDE, CDD, Fuso → quotation Distribusi (markup Tronton tetap markup Trailer).
- Penyeberangan dihitung ×2 (pulang-pergi); data tarif adalah sekali jalan.
