# Kesepakatan: Saran harga Master Rute untuk sales

Disepakati 3 Des 2026 (pilihan pemilik: "Tambah tanda usang"). Lanjutan `master-rute.md`.

## Ringkasan
1. Saran harga trucking (Distribusi, Trailer) di form quotation juga muncul untuk sales.
2. Koleksi baru `mr_harga_jual/{asalId}`: harga jual per kab/kota per tipe unit saja (tanpa modal, solar, tol, uang jalan), plus waktu hitung per baris.
3. Ditulis master/admin: saat Daftar harga selesai menghitung, dan saat Pengaturan biaya atau harga manual diubah. Hanya baris yang berubah.
4. Dibaca semua akun aktif (sales, admin, master). Tulis hanya master/admin.
5. Tampilan sama dengan master: angka samar (placeholder) di kolom harga. Gambar: `gambar/saran-harga-sales-hp.png`, `gambar/saran-harga-sales-desktop.png`.
6. **Tanda usang**: bila harga tidak diperbarui dalam 1 tahun sejak ditambahkan atau terakhir berubah, saran tetap dipakai dan diberi tanda kecil "perlu diperbarui" (title/tooltip berisi tanggal terakhir diperbarui). Waktu `t` hanya berubah bila nilai harga berubah atau baru ditambahkan; hitung ulang dengan hasil sama tidak memperbaruinya (koreksi pemilik 3 Des 2026).
7. Tidak termasuk: sales membuka tab Master Rute, sales memicu hitung jarak. Tujuan yang belum dihitung atau "Jarak tidak tersedia" tetap tanpa saran ("—").

## Tabel logika
| Jika | Maka |
|---|---|
| Sales buka form, tujuan sudah dihitung | Saran = harga manual (`mr_harga`) bila ada, selain itu harga hitungan |
| Tujuan belum dihitung / tanpa lintasan | Tanpa saran |
| Harga tidak berubah > 1 tahun sejak ditambahkan/diperbarui | Saran tampil + tanda "perlu diperbarui" |
| Master ubah biaya/markup/harga manual | Dokumen asal terkait diperbarui saat Daftar harga dibuka berikutnya |
| Sales baca `mr_harga`, `uj_pengaturan`, `mr_jarak`, `mr_penyeberangan` | Ditolak rules |
| Isi `mr_harga_jual` memuat field selain harga/waktu | Ditolak rules |
