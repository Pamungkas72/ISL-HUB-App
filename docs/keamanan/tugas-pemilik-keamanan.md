# Tugas keamanan pemilik (rincian tugas #9)

Dicatat sesi dari review keamanan; ditambah setiap ada kode/fitur baru yang butuh tindakan pemilik atau pengguna. Di laporan akhir sesi hanya disebut sebagai tugas #9; rincian ini dibuka saat pemilik meminta. Hapus baris yang sudah dikonfirmasi selesai.

| # | Tugas | Di mana | Sejak | Akibat bila belum |
|---|---|---|---|---|
| 1 | Aktifkan **App Check** (reCAPTCHA Enterprise) untuk Firestore, Storage, Functions; mulai mode pantau, kabari sesi untuk pemasangan di kode | Firebase console › App Check | 14 Des 2026 | Data dan fungsi bisa dipanggil skrip langsung dengan apiKey publik |
| 2 | Firebase Auth › Settings: aktifkan **email enumeration protection**, kebijakan sandi kuat, dan MFA/passkey untuk akun master; matikan "sign-up" bila pendaftaran mandiri tidak dipakai | Firebase console › Authentication › Settings | 14 Des 2026 | Akun asing bisa mendaftar; email akun bisa ditebak |
| 3 | Batasi **apiKey web** (HTTP referrer domain aplikasi + daftar API yang dipakai) | Google Cloud Console › APIs & Services › Credentials | 14 Des 2026 | apiKey bisa dipakai dari situs lain |
| 4 | Ganti secret `FIREBASE_SERVICE_ACCOUNT` (kunci JSON) ke **Workload Identity Federation**, lalu hapus kuncinya | Google Cloud IAM + GitHub Secrets | 14 Des 2026 | Kunci bocor = akses deploy penuh tanpa batas waktu |
| 5 | Aktifkan **CodeQL default setup** dan pertimbangkan repo **privat** (email master dan struktur aturan terlihat publik) | GitHub › Settings › Code security | 14 Des 2026 | Celah kode tidak terdeteksi otomatis |
| 6 | Pastikan **email akun master terverifikasi** (Firebase console › Authentication › Users, atau klik tautan verifikasi), lalu kabari sesi agar `email_verified` diwajibkan | Firebase console | 14 Des 2026 | Pengecekan email terverifikasi belum bisa dipasang tanpa risiko master terkunci |
| 7 | Putuskan perbaikan kode sisa temuan Sedang/Rendah di `docs/keamanan/temuan-terbuka.md` | Chat sesi | 14 Des 2026 | Celah Sedang tetap terbuka |
