# Kesepakatan: Tata letak Master Rute (Opsi C)

Disepakati 3 Des 2026. Pilihan pemilik: **Opsi C (menu samping desktop / lembar bawah HP)**, mode Uang jalan **HP Daftar, desktop Matriks**, "Sepakat, bangun".
Gambar: `gambar/mrute-C-*.png` (HP pilih, HP vendor, desktop matriks, desktop vendor, versi English); sebelum: `gambar/mrute-sebelum-hp.png`; pembanding A/B.

## Ringkasan
1. Desktop: menu kiri dua kelompok. **Sering dipakai**: Uang jalan (jumlah rute), Tarif vendor (jumlah perlu cek). **Lainnya**: Daftar harga, Kalkulator, Pengaturan biaya.
2. HP: satu tombol pilihan "Uang jalan · N ▾" membuka lembar bawah dengan kelompok yang sama; menu ⋯ di sebelahnya.
3. Tiap halaman: cari + filter, chip saringan, lalu data. Tidak ada baris kontrol lain di atas data.
4. Uang jalan: HP Daftar, desktop Matriks (bawaan); tombol Matriks/Daftar hanya desktop; toggle ganda dihapus.
5. Menu ⋯: Impor, Templat, Ekspor, Pengaturan solar/rasio (chip solar pindah ke ⋯ di HP).
6. Desktop: tombol "+ Hitung uang jalan" di toolbar. HP: FAB + membuka Kalkulator.
7. Banner data standar dan kartu Pengingat tidak menutupi isi; Kalkulator HP punya ruang bawah agar kolom terakhir tidak tertutup menu.
8. Tidak termasuk: isi dan hitungan sub-halaman.

## Tabel logika
| Jika | Maka |
|---|---|
| Tab Master Rute dibuka | Uang jalan (HP Daftar, desktop Matriks), kecuali pilihan terakhir tersimpan di perangkat |
| Ada tarif vendor perlu cek | Angka oranye di menu dan tombol pilihan |
| Pilih di menu/lembar | Ganti halaman; diingat di localStorage |
| `#master-rate/tarif-vendor` | Langsung Tarif vendor |
| Sales / tanpa hak kelola | Pengaturan biaya, tombol Hitung, Impor tidak tampil |
| Data kosong | Keadaan kosong + tombol aksi |
