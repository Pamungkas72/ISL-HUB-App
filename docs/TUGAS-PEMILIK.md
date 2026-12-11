# Daftar tugas pemilik (belum dikerjakan)

Diingatkan sesi di akhir setiap revisi yang selesai. Centang/hapus baris bila sudah dikerjakan; sesi menambah baris baru bila ada langkah yang hanya bisa dilakukan pemilik.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Pilih dan pasang **domain kustom pendek** untuk aplikasi (mis. `trk.<domain-ISL>`), lalu hubungkan di Firebase console › Hosting › Add custom domain | Firebase console + pengelola DNS | 5 Des 2026 | Tautan berbagi masih memuat nama project di `system-marketing-bd-isl-2026.web.app/d/…` |
| 2 | Beri peran **Service Account Token Creator** ke service account Cloud Functions (default compute SA `<nomor-project>-compute@developer.gserviceaccount.com`) pada dirinya sendiri | Google Cloud console › IAM › Service accounts › compute SA › Permissions › Grant access | 11 Des 2026 | Login biometrik gagal saat membuat token masuk (galat IAM signBlob) |
| 3 | Saat domain kustom dipasang: isi env `PASSKEY_DOMAIN=<domain>` untuk Cloud Functions (atau minta sesi menambahkannya) | functions/.env | 11 Des 2026 | Login biometrik ditolak "Domain tidak diizinkan" di domain baru |
