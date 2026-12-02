# Kesepakatan: Harga jual standar per layanan (2 Des 2026)

Disepakati pemilik lewat pop-up: metode **C** (standar + cadangan otomatis), tempat isi **B** (tab Lini Bisnis).

## Ringkasan
- Masalah: satu layanan punya banyak vendor; harga jual saran diisi per tarif vendor sehingga sales melihat angka berbeda-beda.
- Solusi: **satu harga jual standar per layanan** (kunci: lini + kategori/nama layanan + ukuran + satuan), diisi master atau admin di **Master Rate › Lini Bisnis › (lini) › Harga jual standar**.
- Bila standar kosong: saran = **modal vendor tertinggi** (IDR, aktif, berlaku) × (1 + markup lini), dibulatkan ke atas **Rp1.000**.
- Isian "Harga jual rekomendasi" per tarif vendor **dihapus** dari form tarif; diganti info baca-saja "Harga jual standar layanan: Rp… / otomatis Rp…".
- Data `hargaJualSaran` lama **diabaikan** (tidak dipakai lagi).

## Gambar
- Metode: `gambar/hj-C-standar-cadangan.png` (HP + desktop)
- Tempat isi: `gambar/hs-B-lini.png` (HP + desktop): daftar layanan per lini, kolom Ukuran, Satuan, Batas bawah, Harga standar (kosong = "otomatis Rp…").

## Tabel logika
| Jika | Maka |
|---|---|
| Layanan punya harga standar | Saran quotation = standar |
| Standar kosong | Saran = modal tertinggi × (1 + markup lini), ceil Rp1.000 |
| Markup lini kosong | Bawaan satu sumber: Depo 20%, lini lain 15% (dipakai saran DAN batas bawah) |
| Harga jual quotation < batas bawah (modal tertinggi + markup lini, ceil Rp1.000) | Peringatan "di bawah harga minimum" seperti sekarang (tidak memblokir; sales dicatat ke lonceng) |
| Standar < batas bawah saat disimpan | Peringatan, tetap boleh simpan |
| Siapa mengisi standar | Master dan admin; sales hanya melihat standar/saran (tanpa modal) |
| Pembulatan | Semua Rp1.000 (sebelumnya saran Rp500) |
| Tidak termasuk | Harga per customer, diskon, harga valas (tetap manual) |
