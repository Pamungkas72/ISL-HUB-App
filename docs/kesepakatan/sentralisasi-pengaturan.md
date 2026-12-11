# Sentralisasi pengaturan

Status: tahap 1 disepakati pemilik (11 Des 2026). Berikut: tahap 2 (gambar alur HP + desktop, 3 opsi menu, prototipe klik).

## Ringkasan (disepakati)
- Pengaturan yang berlaku umum atau pribadi per akun dipindah ke halaman Pengaturan; yang melekat pada satu dokumen/record, langkah kerja halaman, atau keadaan tampilan per perangkat tetap di tempat.
- Halaman Pengaturan terbuka untuk semua akun; bagian tampil sesuai peran/hak akses.
- Halaman asal tetap punya tombol ⚙ kecil yang membuka Pengaturan langsung ke bagian terkait.
- Kolom cari mengindeks semua pengaturan baru (`public/js/cari-pengaturan.js`), tersaring per peran.
- Tidak termasuk: data master (rute, driver, armada, customer, tarif), Finance.

## Bagian baru
| Bagian | Isi | Yang melihat |
|---|---|---|
| Quotation dan dokumen | kop, penomoran, PPN/bahasa bawaan, penandatangan + TTD/cap, kalimat standar, S&K, template/tabel per lini, satuan tampil, lini ditawarkan, tarif minimum, markup per lini, pengingat tindak lanjut, target omzet | master/admin penuh; sales versi pribadi (penandatangan, TTD, kalimat, pengingat) |
| Uang jalan | harga solar, pembulatan, rasio BBM, golongan tol, insentif, pengingat cek solar | master, admin |
| Daily Job (pilih kelompok) | checklist BAST, jenis BA, unit/ban, pengingat armada, SLA/target, SLA zona, batas dana, kontak SJ/DO, format nomor, masa tautan, kategori job/dana/biaya, hak akses DJ | master semua; Head/kepala kelompoknya |
| Absensi | toleransi terlambat, zona, template jadwal, penugasan | admin, HRD |
| Notifikasi saya | pengingat absen pulang, tunda notifikasi | semua akun |
| Satuan baku (dari Master Rate) | satuan baku dan daftar standar | master |

## Tetap di tempat
Opsi dokumen per quotation, Template saya, markup cepat, Kategori lain saat catat biaya, persetujuan ajuan kategori, perpanjangan per kontrak, lini bisnis/kategori layanan/lokasi (Master Rate), keadaan KPI/sidebar/draf/kelompok terakhir.

## Keputusan
- Master Rate: hanya satuan baku yang pindah.
- Bertahap, satu PR per bagian: Quotation → Daily Job → Uang jalan → Absensi → Notifikasi saya (+ satuan baku).
- Tahap 2: susunan menu **Opsi A** (satu daftar berkelompok Pribadi / Modul / Organisasi dan sistem). Gambar `gambar/sentral-*.png`.
- Tombol ⚙ di halaman asal **tetap**, membuka Pengaturan langsung ke bagiannya + "‹ Kembali ke <halaman>".
- Berikut: prototipe klik + tabel logika, lalu persetujuan.
- Prototipe klik: `prototipe-sentralisasi-pengaturan.html` (Artifact "Prototipe pengaturan terpusat").

## Tabel logika (usulan tahap 3)
| Jika … | Maka … |
|---|---|
| Akun mana pun buka Pengaturan | Bagian Pribadi selalu tampil; bagian lain sesuai peran |
| Sales | Tampilan dan akun, Notifikasi saya, Profil sales, Quotation dan dokumen (versi pribadi), Pengajuan hapus |
| Admin | Semua kecuali Integrasi, Satuan baku, Lini ditawarkan, Target omzet, Hak akses DJ, Pulihkan, Cek Firebase |
| Head/kepala kelompok | Bagian Daily Job hanya untuk kelompoknya + Tim divisi saya |
| HRD | Pribadi + Absensi |
| Anggota Daily Job | Pribadi saja |
| Klik ⚙ di halaman asal | Pengaturan terbuka di bagian itu + "‹ Kembali ke <halaman>" |
| Akun tanpa hak atur modul | Tombol ⚙ di halaman itu tidak muncul |
| Simpan | Disimpan ke tempat yang sama seperti sekarang (qt_pengaturan, dj_atur, uj_pengaturan, pengaturan/absensi, dst.); tidak ada migrasi data |
| Bagian dipindah | Panel lama di halaman asal dihapus; isi form tidak berubah |
| Cari | Semua butir pengaturan baru ikut terindeks, tersaring peran |
