# Kesepakatan: saklar Absensi (Pengaturan › Fitur aplikasi)

Status: **disepakati 12 Des 2026**. Desain **A**: satu saklar Aktif/Nonaktif. Gambar: `gambar/saklar-absensi-{hp,desktop}.png`.

## Alasan
Belum semua kelompok dan karyawan pindah ke ISL Hub; saat ini baru Marketing/BD dan Tracking. Selama pengembangan, Absensi yang aktif mengganggu lewat notifikasi dan tombol.

## Keputusan
- Letak: bagian baru **Pengaturan › Fitur aplikasi** (master dan admin), untuk saklar fitur lain di masa depan.
- **Status awal setelah tayang: nonaktif.** Dokumen atau field yang tidak ada dianggap nonaktif.
- Menu pengurus Absensi **tetap ada** untuk master/admin/HRD, dengan banner "Absensi nonaktif".

## Tabel logika
| Jika … | Maka … |
|---|---|
| Nonaktif | Tombol "Absen hari ini" di halaman login dan topbar Daily Job tersembunyi; kartu Absen di Beranda tersembunyi |
| Nonaktif dan `#absen…` dibuka | Diarahkan ke Beranda (anggota Daily Job: ke Daily Job) + toast "Absensi sedang nonaktif." |
| Nonaktif (server) | `absenMasuk`, `absenPulang`, `ajukanDinas` menolak (`failed-precondition`, "Absensi sedang nonaktif."); jadwal `absenPengingat`, `absenSetujuOtomatis`, `absenTutupHari` langsung selesai tanpa kerja |
| Nonaktif, pengurus | Menu Absensi tetap ada dengan banner info "Absensi nonaktif. Karyawan tidak melihat tombol absen dan tidak menerima pengingat. Aktifkan di Pengaturan › Fitur aplikasi."; `putuskanDinas` dan `absensiKaryawan` tetap jalan |
| Saklar dinyalakan | Dialog konfirmasi "Aktifkan Absensi? Karyawan mulai melihat tombol absen dan menerima pengingat." → simpan |
| Saklar dimatikan | Langsung simpan + toast |
| Pengubah | Hanya master/admin; tersimpan `diubah`, `diubahOleh` (uid), `diubahOlehNama`; tampil "Terakhir diubah <nama> · <waktu>" |
| Data/zona/template | Tidak berubah |

## Teknis
- Dokumen `pengaturan/fitur`: `{ absensi: bool, diubah, diubahOleh, diubahOlehNama }`.
- Rules:
  - **baca publik**, karena halaman login perlu menyembunyikan tombol sebelum masuk (isinya hanya saklar);
  - tulis hanya `isKelola()`, dengan kunci terbatas dan `absensi is bool`.
- Klien membaca sekali per muat halaman. Pengaturan membaca langsung saat bagian dibuka.
- Server memakai helper `absensiAktif(db)` dengan cache singkat. Jadwal memeriksanya di awal.
