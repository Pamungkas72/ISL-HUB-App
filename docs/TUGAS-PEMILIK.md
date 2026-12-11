# Daftar tugas pemilik (belum dikerjakan)

Diingatkan sesi di akhir setiap revisi yang selesai. Centang/hapus baris bila sudah dikerjakan; sesi menambah baris baru bila ada langkah yang hanya bisa dilakukan pemilik.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Pilih dan pasang **domain kustom pendek** untuk aplikasi (mis. `trk.<domain-ISL>`), lalu hubungkan di Firebase console › Hosting › Add custom domain | Firebase console + pengelola DNS | 5 Des 2026 | Tautan berbagi masih memuat nama project di `system-marketing-bd-isl-2026.web.app/d/…` |
| 2 | Saat domain kustom dipasang: isi env `PASSKEY_DOMAIN=<domain>` untuk Cloud Functions (atau minta sesi menambahkannya) | functions/.env | 11 Des 2026 | Login biometrik ditolak "Domain tidak diizinkan" di domain baru |
| 3 | Ajukan kenaikan kuota **Cloud Run CPU** region asia-southeast2 (cadangan; batas instance sudah dipasang di kode) | Google Cloud console › IAM & Admin › Quotas › cari "Total CPU allocation" Cloud Run asia-southeast2 › Edit quotas | 11 Des 2026 | Bila fungsi bertambah, deploy bisa gagal lagi karena kuota |
