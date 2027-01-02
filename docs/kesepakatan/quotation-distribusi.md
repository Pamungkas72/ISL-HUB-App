# Quotation Trucking Distribusi

**Disetujui dan dikunci pemilik 2 Jan 2027** (UI dan PDF). Acuan tampilan: prototipe `prototipe/form-blok-layanan/` tab Distribusi (tab disembunyikan; hapus atribut `hidden` untuk melihat). Rincian tambahan: `template-rute.md`.

## Formulir
- Tiga langkah (Customer, Tarif, Cek & kirim) dan tombol "Lihat PDF" tetap.
- Kartu Unit kendaraan bisa dilipat (HP bawaan tertutup); kisi tombol kelas; kapasitas dilipat, ringkasannya tetap tampil, varian long selalu tercatat (CDE Long 2,5 ton · 12 cbm; CDD Long 5 ton · 22 cbm; Tronton 12 ton · 55 cbm).
- Kolom bawaan CDE, CDD, Fuso, Tronton; "+ Kolom" di baris judul.
- Skema pick up (tombol di desktop, pilihan di HP) sejajar dengan lokasi pick up. Berpasangan: Asal di atas Tujuan.
- Desktop: tabel tipis, kotak centang kiri + pilih semua (duplikat, hapus, urungkan), aksi baris di ⋯ (Layanan, Titik drop, Hapus).
- HP: daftar tipis harga dua kolom; kotak centang muncul setelah baris ditahan.
- Per blok hanya "Tambah layanan" yang terlihat; aksi lain di ⋯.
- Isi rute dari template per klaster (Jabodetabek, Jawa Barat, Jawa Tengah, Jawa Timur, Bali), pick up Jakarta; diatur admin dan master di Pengaturan; klaster kosong mengarahkan pengisian (akun lain: minta admin).
- Dihapus (Distribusi saja): Tampilkan internal, tarif minimum, kalkulator, isi kolom ±%, salin harga ke bawah, tombol Pratinjau.
- Bawaan saat dibuka: 1 baris rute kosong (jawaban pemilik). Harga tidak dikarang.

## Skenario PDF (wajib lolos uji)
| Jika | Maka |
|---|---|
| Satu pick up | pick up di kepala blok, kolom "Destinasi" |
| Berpasangan | kolom "Rute", asal di atas tujuan |
| Tanpa pick up | kolom "Destinasi" saja |
| ≤ 4 kelas | Express/TKBM/Asuransi/drop/catatan di bawah nama; "Rp" per sel; kapasitas satu baris |
| ≥ 5 kelas (sampai 7) | tabel rapat, angka satu baris, "Tarif dalam Rupiah", keterangan jadi daftar bernomor di bawah tabel |
| Multi drop > 6 titik | "N titik (rute A)" + lampiran di bawah tabel |
| Multi drop | tidak ada Express |
| Banyak baris | pecah halaman per baris, kop lanjutan (aturan A4) |
| Bahasa English | semua label dan keterangan English |
Dokumen yang sudah terbit tidak berubah.
