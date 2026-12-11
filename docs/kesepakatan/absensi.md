# Kesepakatan: Absensi karyawan

Status: **disepakati 11 Des 2026** ("Sepakat, bangun"). Pemilik menekankan: struktur, desain, layout, tombol, fungsi rapi dan aman.
Prototipe yang bisa diklik: https://claude.ai/artifact/BGjeDcvEBWiCkgtAEZSGST

## Ringkasan
- Semua karyawan absen masuk dan pulang Senin–Jumat sesuai **template jadwal** di profilnya (bawaan "Kantor 09.00–17.00 · Kantor Pusat"; contoh "Checker 14.00–22.00 · Gudang customer", "Marketing lapangan · semua lokasi"). Toleransi terlambat 15 menit.
- Absen = foto kamera depan + GPS, dicek terhadap zona template (bisa banyak zona, termasuk gudang customer), tampil di peta.
- **Di luar zona = dinas luar** (tidak ada lagi tombol/jenis izin terpisah). Bila belum ada pengajuan untuk hari itu, formulir dinas luar diisi di layar absen dan dikirim bersama absen.
- Formulir dinas luar: tanggal (hari ini s.d. 7 hari ke depan), jenis tujuan (customer/vendor/lainnya), nama customer/vendor, nama kontak + no. HP, alamat + titik peta, tujuan/kebutuhan, alasan, lampiran (foto/dokumen).
- Pengurus absensi: **peran baru HRD + kelompok HRD** (head HRD). HRD dan master menyetujui dinas luar, mengelola zona, template jadwal, dan laporan. Master yang memberi peran HRD.
- **Kehadiran saya** (semua karyawan): performa bulan berjalan, riwayat, daftar dinas luar terjadwal + tombol ajukan (maks. 7 hari ke depan), tarik data milik sendiri (PDF/Excel, periode bebas).
- Pintu masuk: tombol "Absen hari ini" di portal login (A) dan kartu Absen di Beranda (B: Absen masuk + Kehadiran saya).
- Pengingat absen pulang: saat jam selesai template dan +30 menit (Kantor: 17.00 dan 17.30).
- Laporan admin/HRD/master: PDF Rekap/Detail/Matriks dipilih saat unduh (dokumen operasional, aksen saja); Excel 3 sheet.
- **Tidak termasuk**: gaji/potongan, cuti dan sakit, pengenalan wajah otomatis.

## Gambar
`gambar/absensi-a` … `absensi-j` (HP + desktop), `gambar/absensi-laporan-1..3`.

## Tabel logika
| Jika | Maka |
|---|---|
| Absen di dalam zona template karyawan | Diterima; dicatat jam server, foto, koordinat, zona |
| Template "semua lokasi" (mis. marketing lapangan) | Absen di mana pun diterima tanpa pengajuan |
| Di luar zona, ada pengajuan dinas luar tanggal itu (menunggu/disetujui) | Absen diterima sebagai "Dinas luar" |
| Di luar zona, belum ada pengajuan | Formulir dinas luar wajib diisi di layar absen; absen + pengajuan terkirim bersama |
| Pengajuan dibuat | Tanggal hari ini s.d. H+7; HRD dan master dapat notifikasi |
| Pengajuan belum ditanggapi sampai **14.00 hari H** | Otomatis disetujui |
| Ditolak sebelum hari H | Karyawan dapat notifikasi; hari H absen di kantor seperti biasa; bila tidak ke kantor/terlambat dihitung terlambat |
| Ditolak di hari H dalam jam kerja | Absen dinas luar batal; karyawan kembali ke kantor dan absen ulang; **tidak dihitung terlambat** |
| Menolak | Catatan HRD wajib diisi |
| Masuk ≤ jam mulai + 15 menit | Tepat waktu; lewat dari itu terlambat (menit dari jam mulai) |
| Pulang sebelum jam selesai | Boleh dengan konfirmasi, status "Pulang awal" |
| Jam selesai dan +30 menit, belum absen pulang | Notifikasi pengingat (maks. 2) |
| Sampai 23.59 belum absen pulang | "Tidak absen pulang" (shift lewat tengah malam: batas jam selesai + 6 jam) |
| Hari kerja tanpa absen masuk | "Tidak hadir" |
| Sabtu/Minggu | Tombol absen tidak tampil |
| Izin GPS/kamera ditolak perangkat | Absen tidak bisa dikirim; tampil langkah mengaktifkan |
| Akurasi GPS > 100 m | Minta ulang lokasi |
| Absen masuk kedua di hari sama | Ditolak; yang tercatat absen pertama |
| Pengajuan dari akun HRD sendiri | Disetujui master atau HRD lain |
| Ubah zona, template jadwal, penugasan template | HRD dan master |
| Halaman Absensi (hari ini, persetujuan, zona dan jadwal, laporan) | HRD, admin, master |
| Kehadiran saya dan tarik data pribadi | Semua karyawan, hanya data sendiri |
| Unduh PDF | Pilih Rekap / Detail / Matriks; A4, pecah per lembar |
| Unduh Excel | Satu berkas, sheet Rekap, Detail, Matriks |

## Keputusan teknis
- Koleksi `absensi/{uid_tanggal}`, `absensi_dinas/{id}` (pengajuan + lampiran), `absensi_template/{id}`, `absensi_zona/{id}`, pengaturan di `pengaturan/absensi`. Penulisan absen lewat Cloud Function (cek zona, jam server, bukan jam HP).
- Foto disimpan di Storage, dikompres ±200 KB.
- Pengingat: fungsi terjadwal tiap 30 menit, mengirim sesuai jam selesai template (FCM). Setuju otomatis: fungsi terjadwal 14.00 WIB.
- Peran `hrd` baru di profil akun + kelompok HRD; aturan Firestore menyesuaikan.
- UI ID/EN, tema gelap/terang, HP + desktop, galat otomatis, sesuai CLAUDE.md.
