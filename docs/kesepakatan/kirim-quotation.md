# Kirim quotation lewat email dan WhatsApp

Status: **belum dibangun**. Dibangun bersama quotation versi prototipe `prototipe/form-blok-layanan/`.
**Ingatkan pemilik** saat quotation Depo atau lini lain mulai dibangun.

## Disepakati (2 Jan 2027)
- Quotation yang sudah terbit dan punya email atau nomor WA PIC menampilkan tombol kirim.
- Email dikirim oleh email sistem (antrean Resend yang sudah ada), PDF terlampir.
- **CC wajib** ke satu daftar email manajemen yang diatur admin di Pengaturan; pengirim tidak bisa menghapus atau menambahnya.
- WhatsApp: membuka WhatsApp dengan pesan siap kirim; pengguna menekan Kirim sendiri.

## Belum diputuskan (tanyakan sebelum membangun)
- Isi subjek dan pesan (ID/EN), serta alamat balasan.
- Tautan PDF untuk WhatsApp: tautan publik baru wajib ikut aturan tautan berbagi di `CLAUDE.md`.
- Siapa yang boleh mengirim ulang, dan riwayat kirim.

## Catatan bangun
Kirim hanya lewat Cloud Function: CC diambil di server (bukan dari klien), dengan cek sesi, batas laju per akun, dan plafon harian.
