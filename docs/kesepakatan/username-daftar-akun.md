# Kesepakatan: Username saat daftar akun (2 Des 2026)

Disepakati pemilik lewat pop-up: opsi **A** (isian Username opsional dengan contoh otomatis).

## Ringkasan
- Form Daftar akun: Nama lengkap, Email, **Username (opsional)**, Nomor WhatsApp (wajib), Kata sandi.
- Username kosong → dibuat otomatis dari bagian email sebelum "@" (dirapikan), bila terpakai ditambah angka (budi.santoso2).
- Username bisa diubah sendiri di Pengaturan › Tampilan dan akun (master/admin tetap bisa lewat Akun & akses).
- Nomor WA wajib, disimpan format 62… untuk notifikasi WhatsApp kelak.
- Tidak termasuk: pengiriman notifikasi WhatsApp.

## Gambar
`gambar/daftar-A-isian.png` (HP + desktop).

## Tabel logika
| Jika | Maka |
|---|---|
| Username diisi | Validasi 3–30 karakter huruf kecil/angka/titik/garis bawah, unik; pesan saat keluar dari isian bila terpakai/tidak valid |
| Username kosong | Otomatis dari email (sebelum @), dirapikan; terpakai → tambah angka |
| Login | Email, username, atau nomor WA (seperti sekarang) |
| Ubah username | Pemilik akun di Pengaturan; master/admin di Akun & akses |
| Nomor WA | Wajib, dinormalisasi 62… |
