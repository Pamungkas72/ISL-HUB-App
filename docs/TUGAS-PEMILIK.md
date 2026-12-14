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
| 10 | Keamanan: aktifkan **App Check** (reCAPTCHA Enterprise) untuk Firestore, Storage, Functions; mulai mode pantau, kabari sesi untuk pemasangan di kode | Firebase console › App Check | 14 Des 2026 | Data dan fungsi bisa dipanggil skrip langsung dengan apiKey publik |
| 11 | Keamanan: Firebase Auth › Settings: aktifkan **email enumeration protection**, kebijakan sandi kuat, dan MFA/passkey untuk akun master; matikan "sign-up" bila pendaftaran mandiri tidak dipakai | Firebase console › Authentication › Settings | 14 Des 2026 | Akun asing bisa mendaftar; email akun bisa ditebak |
| 12 | Keamanan: batasi **apiKey web** (HTTP referrer domain aplikasi + daftar API yang dipakai) | Google Cloud Console › APIs & Services › Credentials | 14 Des 2026 | apiKey bisa dipakai dari situs lain |
| 13 | Keamanan: ganti secret `FIREBASE_SERVICE_ACCOUNT` (kunci JSON) ke **Workload Identity Federation**, lalu hapus kuncinya | Google Cloud IAM + GitHub Secrets | 14 Des 2026 | Kunci bocor = akses deploy penuh tanpa batas waktu |
| 14 | Keamanan: aktifkan **CodeQL default setup** dan pertimbangkan repo **privat** (email master dan struktur aturan terlihat publik) | GitHub › Settings › Code security | 14 Des 2026 | Celah kode tidak terdeteksi otomatis |
| 15 | Keamanan: pastikan **email akun master terverifikasi** (Firebase console › Authentication › Users, atau klik tautan verifikasi), lalu kabari sesi agar `email_verified` diwajibkan | Firebase console | 14 Des 2026 | Pengecekan email terverifikasi belum bisa dipasang tanpa risiko master terkunci |
| 16 | Keamanan: putuskan perbaikan kode sisa temuan Sedang/Rendah di `docs/keamanan/temuan-terbuka.md` | Chat sesi | 14 Des 2026 | Celah Sedang tetap terbuka |
