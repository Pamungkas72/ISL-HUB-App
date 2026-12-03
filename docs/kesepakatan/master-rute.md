# Kesepakatan: Master Rute (dulu Uang Jalan) + Daftar harga trucking (3 Des 2026)

Disepakati pemilik ("Sepakat") setelah prototipe v11: `prototipe/master-rute.html` (juga https://claude.ai/artifact/VXzaPjr5iiXyMF32uLFKRR).

## Ringkasan
- Tab **Uang Jalan** di Master Rate berganti nama **Master Rute**, berisi sub-tab: **Uang jalan**, **Kalkulator**, **Daftar harga**, **Pengaturan biaya**.
- Akses: **master dan admin** (cost/margin rahasia).
- **Uang jalan**: satu baris per rute (asal → kab/kota), kolom per tipe unit (CDE, CDD, Fuso, Tronton, Trailer 20', Trailer 40') berisi nilai uang jalan tersimpan; klik nilai = rincian komponen; sel kosong "— hitung" membuka Kalkulator.
- **Daftar harga** (desktop desain B, HP desain C):
  - Desktop: panel kiri zona tujuan (jumlah kota), asal muat, pilihan kolom tipe unit; kanan tabel rute × tipe unit, harga bisa disesuaikan per sel.
  - HP: strip ringkasan (jumlah rute, margin rata-rata, jumlah estimasi), chip zona geser, kartu per rute (harga 2 kolom), tombol Buat quotation melayang.
  - Zona cepat: Jabodetabek, Jawa Barat, Banten, Jawa Tengah & DIY, Jawa Timur, Bali & Nusa Tenggara, Sumatera, Kalimantan, dst. (seluruh Indonesia).
  - Centang rute → **Buat quotation** (Trucking Trailer dan/atau Distribusi sesuai tipe unit) mengikuti template quotation.
  - Unduh **Excel** dan **PDF A4 landscape** dengan kop quotation (`gambar/pdf-B-landscape.png`).
  - **Sumber harga jual saran quotation Trailer/Distribusi** (tarif lini trucking tidak perlu isian harga jual).
- **Pengaturan biaya** (desain B: menu kiri desktop / segmen HP, `gambar/pb-B-submenu.png`): Solar · Tipe unit (rasio km/liter, insentif per trip, golongan penyeberangan) · Komponen tambahan (nama, per rit/per hari, nilai) · Penyeberangan (lintasan se-Indonesia, tarif per golongan V–VIII, bisa tambah) · Riwayat perubahan (siapa, kapan, dampak ke harga). Nilai ini otomatis terisi di Kalkulator dan tetap bisa diubah per perhitungan.
- **Pengingat 3 bulanan** ke master/admin: cek harga solar dan tarif penyeberangan (bukan tol). Banner ringkas satu baris, hilang otomatis 30 detik, + lonceng.
- **Tidak termasuk (tahap ini)**: isi balik file Excel RFQ customer (tahap 2, menunggu contoh file), pemesanan vendor.

## Tabel logika
| Jika | Maka |
|---|---|
| Wilayah tujuan | Semua kab/kota Indonesia (±514) dengan koordinat, data statis di sistem |
| Asal muat | Lokasi di Master Rate (bisa ditambah) |
| Jarak | **Hanya darat**: Google Routes; rute antar pulau = asal → pelabuhan muat + pelabuhan bongkar → tujuan; jarak laut tidak dihitung; disimpan 30 hari |
| Tol | Dari Google Routes (golongan sesuai tipe unit); tidak ada tol cadangan manual |
| Penyeberangan | Tarif pp lintasan yang dilewati × golongan tipe unit (CDE V, CDD/Fuso VI, Tronton VII, Trailer VIII) |
| Cost (uang jalan) | Solar (jarak darat pp ÷ rasio km/liter × harga solar) + tol + penyeberangan + insentif per trip + komponen tambahan |
| Harga jual saran | Cost × (1 + markup lini Trailer/Distribusi), dibulatkan ke atas **Rp1.000**; bisa diubah per sel |
| Margin % | Hanya bila rute + tipe unit punya **uang jalan tersimpan**: (harga jual − uang jalan) ÷ harga jual. Tanpa uang jalan: label "estimasi", tanpa % |
| Ubah solar/insentif/penyeberangan/rasio | Tercatat di Riwayat (oleh nama akun, dari → ke, dampak rata-rata %) |
| Pengingat | Tiap 3 bulan sejak cek terakhir solar/penyeberangan |
| Banner | Ringkas, hilang otomatis 30 detik (aturan galat otomatis) |
