# Daftar tugas pemilik (belum dikerjakan)

Diingatkan sesi di akhir setiap revisi yang selesai. Centang/hapus baris bila sudah dikerjakan; sesi menambah baris baru bila ada langkah yang hanya bisa dilakukan pemilik.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Beri service account deploy GitHub Actions peran **Cloud Datastore Index Admin** (`roles/datastore.indexAdmin`); TTL lalu terpasang otomatis di deploy berikutnya untuk `mr_jarak`, `cache_peta`, `cache_rute`, `cache_geocode`, `batas_login` | Google Cloud Console › IAM & Admin › IAM | 3 Des 2026 | Deploy TTL ditolak (403); cache lama tidak terhapus otomatis (biaya penyimpanan kecil) |
| 2 | Kirim contoh file RFQ customer (Excel) | Chat sesi | 3 Des 2026 | RFQ tahap 2 (isi balik file customer) belum bisa dibangun |
| 3 | Putuskan klausul suhu Chiller dan margin per varian Gudang | Pop-up sesi berikutnya | 28 Nov 2026 | Template Gudang memakai S&K cold storage bawaan |
| 4 | Putuskan Tipe bak Trailer | Pop-up sesi berikutnya | 24 Nov 2026 | Isian tipe bak Trailer belum ada |
| 5 | Impor data Trailer lama: (a) tambah secret **IMPOR_KUNCI** di GitHub (Settings › Secrets and variables › Actions › New repository secret; nilainya dari sesi Claude 5 Des), (b) setelah PR ini merge dan functions ter-deploy, jalankan GitHub Actions **Impor arsip Tracking** (Actions › Run workflow, mode `uji` dulu, cek jumlah, lalu `tulis`). Rekap **Distribusi** lama (Excel) masih perlu dikirim | GitHub Actions + chat sesi | 5 Des 2026 | Data Trailer lama (644 kontainer) belum masuk Daily Job Tracking |
| 6 | Pilih dan pasang **domain kustom pendek** untuk aplikasi (mis. `trk.<domain-ISL>`), lalu hubungkan di Firebase console › Hosting › Add custom domain | Firebase console + pengelola DNS | 5 Des 2026 | Tautan berbagi masih memuat nama project di `system-marketing-bd-isl-2026.web.app/d/…` |
