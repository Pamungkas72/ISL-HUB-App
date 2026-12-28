# Daftar tugas pemilik (belum dikerjakan)

Diingatkan sesi di akhir setiap revisi yang selesai. Centang/hapus baris bila sudah dikerjakan; sesi menambah baris baru bila ada langkah yang hanya bisa dilakukan pemilik.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Pilih dan pasang **domain kustom pendek** untuk aplikasi (mis. `trk.<domain-ISL>`), lalu hubungkan di Firebase console › Hosting › Add custom domain | Firebase console + pengelola DNS | 5 Des 2026 | Tautan berbagi masih memuat nama project di `system-marketing-bd-isl-2026.web.app/d/…` |
| 2 | Saat domain kustom dipasang: isi env `PASSKEY_DOMAIN=<domain>` untuk Cloud Functions (atau minta sesi menambahkannya) | functions/.env | 11 Des 2026 | Login biometrik ditolak "Domain tidak diizinkan" di domain baru |
| 3 | Absensi: buat zona kantor (titik + radius) dan tetapkan template jadwal khusus (mis. checker) | Aplikasi › Absensi › Zona dan jadwal | 11 Des 2026 | Semua absen dianggap luar zona (dinas luar) sampai zona dibuat |
| 4 | Absensi: beri peran **HRD** ke akun pengurus absensi, dan tambahkan divisi "HRD" bila belum muncul | Pengaturan › Akun | 11 Des 2026 | Persetujuan dinas luar hanya bisa oleh admin/master |
| 5 | Biaya sistem: buat **Budget** bulanan (cakupan project ISL Hub) dan centang "Connect a Pub/Sub topic" → topik `biaya-budget` | Google Cloud Console › Billing › Budgets & alerts | 11 Des 2026 | Biaya, sisa saldo, dan peringatan tidak terisi |
| 6 | Biaya sistem: isi **saldo awal** prabayar (angka dari Console › Billing › Overview) | Aplikasi › Pengaturan › Biaya sistem | 11 Des 2026 | Halaman tetap "Belum diatur", tanpa peringatan saldo |
| 7 | Biaya sistem: aktifkan **Cloud Pub/Sub API**, lalu beri peran **Pub/Sub Admin** ke service account deploy GitHub (akun di secret `FIREBASE_SERVICE_ACCOUNT`); kabari sesi agar deploy diulang. Kerjakan **sebelum #5** | Google Cloud Console › APIs & Services, lalu IAM & Admin › IAM | 11 Des 2026 | Fungsi `biayaBudget` gagal dibuat ("Unexpected error creating Pub/Sub topic"), data Budget tidak masuk |
| 8 | GPS armada (saat fitur dibutuhkan): sewa **VPS** (2 vCPU/4 GB) untuk Traccar, beli alat GPS 4G pilot (3 Concox VL103M + 2 Teltonika), dan jawab pertanyaan terbuka di `RENCANA-GPS.md` | Penyedia VPS + toko/distributor alat | 12 Des 2026 | Fitur GPS armada di Daily Job Tracking belum bisa dibangun |
| 9 | **Tugas keamanan** (rincian dibuka saat diminta) | repo privat `isl-hub-keamanan`, berkas `tugas-pemilik-keamanan.md` | 14 Des 2026 | Lihat rincian |
| 10 | **Cadangan Firestore**: aktifkan PITR + jadwal cadangan harian (7 hari) dan mingguan (8 minggu) | Firebase console › Firestore › Disaster recovery (langkah di `docs/cadangan.md`) | 17 Des 2026 | Data yang terhapus/rusak tidak bisa dipulihkan dari server |
| 11 | **Portal DEPO**: pastikan API key web proyek `depo-isl-1` (Google Cloud › APIs & Services › Credentials) mengizinkan asal portal ISL HUB bila memakai pembatasan HTTP referrer; lalu uji login owner dari chip DEPO ISL (HP dan desktop) dan kabari sesi DEPO untuk mengubah `LOGIN_DI_PORTAL` ke true | Google Cloud Console + aplikasi | 18 Des 2026 | Login DEPO dari portal ditolak (API key referrer) |
| 12 | Absen WiFi: di **WiFi tiap lantai** daftarkan jaringan (nama Lantai 1–3) dan cocokkan alamat yang tampil dengan hasil "what is my IP"; setelah itu nyalakan Absensi | Aplikasi › Absensi › Jaringan dan HP; Pengaturan › Fitur aplikasi | 28 Des 2026 | Hadir otomatis belum berlaku |
| 13 | Absen WiFi: kirim **foto stiker router/access point** lantai 1–3 | Chat sesi | 28 Des 2026 | Bukti sambung/putus dari router (tahap 3) belum bisa dirancang |
