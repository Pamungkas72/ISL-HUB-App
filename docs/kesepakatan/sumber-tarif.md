# Kesepakatan: Dokumen sumber tarif vendor (Master Rate)

Disepakati 14 Des 2026. Gambar alur: `gambar/sumber-tarif-hp.png`, `gambar/sumber-tarif-desktop.png`; hasil jadi: `gambar/sumber-tarif-hasil-*.png`.

## Ringkasan
1. Kolom **Dokumen sumber tarif** di form Tambah tarif (langkah Harga) dan Edit tarif: foto/screenshot chat, PDF, Excel/CSV.
2. **Opsional** (keputusan pemilik: tidak wajib); tarif lama juga bisa diunggah lewat Edit tarif.
3. Maks. 5 file per tarif, 4 MB per file (foto dikecilkan otomatis); tiap file diberi jenis: Quotation resmi / Riwayat chat / Excel / Lainnya (otomatis dari tipe, bisa diganti).
4. Form Tambah: file ditahan lalu diunggah setelah tarif tersimpan. Form Edit: terunggah langsung saat dipilih.
5. Akses: **master dan admin** melihat dan menambah; **hapus hanya master**; sales dan peran lain tidak punya akses.
6. Tidak termasuk: wajib sumber, OCR/baca isi file, lencana di daftar tarif.

## Tabel logika
| Jika | Maka |
|---|---|
| Tarif vendor/internal baru, tanpa file | Tersimpan normal |
| File .exe/zip, atau >4 MB (PDF/Excel) | Ditolak dengan pesan |
| File ke-6 | Ditolak, "Maksimal 5 file" |
| Unggah sebagian gagal saat tambah tarif | Tarif tetap tersimpan, toast merah, unggah ulang lewat Edit |
| Identitas tarif (kunci) berubah | Daftar sumber ikut pindah ke kunci baru |
| Sales / lihat saja / akun menunggu | Storage dan Firestore menolak baca dan tulis |
| Admin | Lihat, tambah, ganti jenis; tanpa tombol hapus |

## Keamanan (acuan `docs/keamanan/temuan-terbuka.md`)
- Storage `tarif_sumber/{kunci}/{berkas}`: aturan khusus, dikeluarkan dari aturan umum `/{folder}/{allPaths=**}` yang membuka baca ke semua akun aktif (termasuk sales). Create hanya path baru (bukti tidak ditimpa), tipe/ukuran dicek.
- Metadata di koleksi `master_tarif_sumber/{kunci}` (hanya path, nama, jenis; **tanpa URL bertoken**), bukan di `master_tarif` yang dibaca sales. Tautan unduh diminta saat tombol Lihat ditekan.
- Uji: `tests/rules/storage.test.mjs`, `tests/rules/aturan.test.mjs`, `tests/asap/uji-mr-sumber.js`.
