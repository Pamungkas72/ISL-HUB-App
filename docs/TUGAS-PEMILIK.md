# Daftar tugas pemilik (belum dikerjakan)

Diingatkan sesi di akhir setiap revisi yang selesai. Centang/hapus baris bila sudah dikerjakan; sesi menambah baris baru bila ada langkah yang hanya bisa dilakukan pemilik.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Pilih dan pasang **domain kustom pendek** untuk aplikasi (mis. `trk.<domain-ISL>`), lalu hubungkan di Firebase console › Hosting › Add custom domain | Firebase console + pengelola DNS | 5 Des 2026 | Tautan berbagi masih memuat nama project di `system-marketing-bd-isl-2026.web.app/d/…` |
| 2 | Isi **alamat kantor baru di JGC** (dan telepon/email bila berubah) di Quotation › Pengaturan dokumen › Kop surat (akun master/admin). Berlaku untuk kop ISL dan LPCL di semua dokumen | Aplikasi › Quotation › Pengaturan dokumen | 10 Des 2026 | Kop dokumen masih memakai alamat lama Tanjung Priok |
| 3 | **Login MCP Firebase** dari Claude Code di komputer sendiri (`firebase login`), lalu minta sesi menghitung jumlah dokumen per koleksi untuk audit kecepatan login (`docs/audit-kecepatan.md`). Login dari sesi cloud ditolak Google ("Unable to verify client") | Claude Code lokal | 10 Des 2026 | Rancangan opsi A, B, D memakai perkiraan, bukan volume data asli |
| 4 | Setelah deploy Cloud Function `cerminKopDokumen`, **simpan sekali** Quotation › Pengaturan dokumen (master/admin) agar kop dan cap tercermin ke `dok_kop/umum`; sebelum itu akun Daily Job mencetak BAST dengan kop bawaan tanpa cap | Aplikasi (akun master/admin) | 10 Des 2026 | BAST akun Ops berkop bawaan dan tanpa cap |
| 5 | Kirim **nomor Admin tracking dan Head tracking** untuk baris kontak di kaki tally sheet (prototipe masih nomor contoh) | chat sesi / profil tally | 13 Des 2026 | kaki tally tampil nomor contoh |
