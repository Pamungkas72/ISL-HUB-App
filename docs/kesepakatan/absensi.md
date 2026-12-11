# Kesepakatan: Absensi karyawan

Status: **draf, menunggu persetujuan pemilik** (tahap 3/4).
Prototipe yang bisa diklik: https://claude.ai/artifact/BGjeDcvEBWiCkgtAEZSGST

## Ringkasan
- Semua karyawan absen masuk dan pulang, Senin–Jumat, jam kerja 09.00–17.00, toleransi terlambat 15 menit (master bisa mengubah).
- Absen = foto kamera depan (wajah + depan kantor) + GPS, dicek terhadap zona kantor (bisa banyak zona, tiap zona punya titik dan radius), tampil di peta.
- Di luar zona ditolak, kecuali punya izin: **tetap** (mis. manajer marketing) atau **per hari** (dinas luar). Izin disetujui admin/master.
- Pintu masuk: tombol "Absen hari ini" di portal login (A) dan kartu Absen di Beranda (B).
- Pengingat absen pulang lewat notifikasi aplikasi pukul 17.00 dan 17.30 bila belum absen pulang.
- Halaman Absensi (hari ini, persetujuan, zona dan jam, laporan) hanya untuk admin dan master.
- Laporan: PDF tiga bentuk dipilih saat unduh (Rekap, Detail, Matriks), dokumen operasional (tanpa kop, aksen saja); Excel satu berkas berisi 3 sheet (Rekap, Detail, Matriks).
- **Tidak termasuk**: hitung gaji/potongan, cuti dan sakit, shift malam/akhir pekan, pengenalan wajah otomatis.

## Gambar
`gambar/absensi-a` … `absensi-j` (HP + desktop), `gambar/absensi-laporan-1..3`.

## Tabel logika
| Jika | Maka |
|---|---|
| Karyawan absen masuk di dalam radius zona mana pun | Diterima; dicatat jam, foto, koordinat, nama zona |
| Di luar semua zona, tanpa izin | Ditolak; tampil jarak ke zona terdekat + tombol "Ajukan dinas luar" |
| Di luar zona, punya izin tetap aktif atau izin per hari tanggal itu disetujui | Diterima, status "Dinas luar", lokasi dicatat |
| Absen masuk ≤ 09.15 | Tepat waktu |
| Absen masuk > 09.15 | Terlambat (menit keterlambatan dihitung dari 09.00) |
| Absen pulang < 17.00 | Boleh dengan konfirmasi, status "Pulang awal" |
| Pukul 17.00 / 17.30 dan sudah masuk tapi belum pulang | Kirim notifikasi pengingat (2 kali paling banyak) |
| Sampai 23.59 belum absen pulang | Ditandai "Tidak absen pulang" |
| Hari kerja berlalu tanpa absen masuk | Ditandai "Tidak hadir" |
| Sabtu/Minggu | Tombol absen tidak tampil |
| Izin GPS atau kamera ditolak perangkat | Absen tidak bisa dikirim; tampil langkah mengaktifkan |
| Akurasi GPS > 100 m | Minta ulang lokasi; tidak langsung ditolak |
| Satu orang absen masuk dua kali sehari | Ditolak; yang tercatat absen pertama |
| Pengajuan dinas luar dikirim | Admin dan master mendapat notifikasi; status Menunggu |
| Pengajuan diajukan admin sendiri | Butuh persetujuan master atau admin lain |
| Izin tetap | Hanya admin/master yang memberi dan mencabut |
| Ubah jam kerja/toleransi/pengingat | Hanya master |
| Tambah/ubah zona | Admin dan master |
| Buka halaman Absensi dan laporan | Hanya admin dan master; peran lain tidak melihat menunya |
| Karyawan melihat data | Hanya absen miliknya sendiri |
| Unduh PDF | Pilih Rekap / Detail / Matriks; periode + karyawan; A4, pecah per lembar |
| Unduh Excel | Satu berkas, sheet Rekap, Detail, Matriks |

## Keputusan teknis
- Koleksi `absensi/{uid_tanggal}`, `absensi_izin/{id}`, `absensi_zona/{id}`, pengaturan di `pengaturan/absensi`. Penulisan absen lewat Cloud Function (cek zona, jam server, bukan jam HP).
- Foto disimpan di Storage, dikompres ±200 KB.
- Pengingat: fungsi terjadwal 17.00 dan 17.30 WIB (FCM).
- UI ID/EN, tema gelap/terang, HP + desktop, galat otomatis, sesuai CLAUDE.md.
