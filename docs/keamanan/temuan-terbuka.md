# Temuan keamanan terbuka

Diperbarui tiap review keamanan (aturan `CLAUDE.md` › Review keamanan). Hapus baris saat sudah diperbaiki dan di-merge; temuan baru ditambah urut risiko. Tugas yang hanya bisa dikerjakan pemilik ada di `docs/TUGAS-PEMILIK.md`.

Review terakhir: **17 Des 2026** (audit unggah berkas dan tautan berbagi; checklist: `aturan-unggah-tautan.md`). Sudah diperbaiki 17 Des 2026: Storage menolak SVG/HTML (`gambarAman()`); `dj_tautan` tidak bisa dibaca langsung tanpa login (hanya lewat Cloud Function berbatas laju); `dj_dok_bagi.pdfUrl` hanya PDF Daily Job di bucket sendiri; pembuat/id sumber tautan `dj_bagikan` dan `dj_dok_bagi` tidak bisa diganti, `aktif` wajib boolean; Sentry tidak mengirim token tautan lewat data transaksi; pembersih HTML pratinjau membuang SVG/MathML dan `data:` di tautan; **temuan #16 ditutup**: berkas tautan `/j/` dan `/b/` dibuka lewat Cloud Function `djBagiBerkas` yang mengecek token tiap kali, tautan baru menyimpan path, bukan tautan unduh permanen. Review penuh 4 lapis sebelumnya: **14 Des 2026**. Sudah diperbaiki 14 Des 2026: akses `cu_rute` untuk akun menunggu/nonaktif, PDF quotation per pemilik di Storage, `dj_login` ditutup, SheetJS 0.20.3, MOM Legal untuk akun nonaktif; masa tautan publik maks 367 hari, batas ukuran/nilai profil, penghitung quotation dan dana, pesan galat functions tanpa rincian, `permissions` workflow deploy, CSP skrip ber-hash tanpa `unsafe-inline` (dijaga `tests/asap/uji-csp.js`), Dependabot, dan `npm audit` di CI.

| # | Risiko | Temuan | Lokasi | Usulan perbaikan |
|---|---|---|---|---|
| 5 | Sedang | pdf.js 3.11.174 (CVE-2024-4367). Sudah diredam `isEvalSupported: false` di 4 pemanggil + CSP tanpa `unsafe-eval`; versi tetap lama | `public/vendor/pdf.min.js` | Naik ke pdf.js 4.10 legacy (ESM): ubah 4 pemuat ke `import()`, uji di HP Android lama |
| 6 | Sedang | Tanpa App Check: Firestore/Storage/callable bisa dipanggil skrip | seluruh proyek | App Check reCAPTCHA Enterprise (pantau → wajib) |
| 7 | Sedang | Penanda master = email tertulis di repo publik | rules + `functions/index.js` | Custom claim; 2FA/passkey akun master |
| 8 | Sedang | `email_verified` tidak dicek untuk master | `isMaster()` rules + functions | Tunggu pemilik memastikan email master terverifikasi (tugas pemilik), lalu tambah `email_verified == true`; tanpa itu master terkunci |
| 11 | Sedang | CI deploy memakai kunci JSON service account jangka panjang; firebase-tools 13.35.1 (deploy + emulator) belum dinaikkan | `.github/workflows/*.yml` | Workload Identity Federation (tugas pemilik); naikkan firebase-tools ke 15.x dalam PR terpisah setelah uji emulator |
| 12 | Rendah | `performa` (peringkat sales) masih ditulis klien sales sendiri | `firestore.rules` `performa` | Hitung di Cloud Function dari quotation disetujui |
| 15 | Rendah | Lokasi absensi dari HP (fake GPS); Firebase JS SDK 10.13.0 lama | `absensi-inti.js`, CDN gstatic | Terima risiko absensi; perbarui SDK |
| 16 | Rendah | Endpoint HTTP `/api/absen/*` dan `jadwalDepoTerima`: tanpa batas laju sebelum autentikasi (token palsu tetap memicu verifikasi); batas laju hanya per pegawai setelah token sah | `functions/absen-depo.js` | Pantau kuota/biaya; pertimbangkan App Check (#6) atau batas per IP di hosting |
| 17 | Rendah | Fungsi `absenTokenDaftar` menerima token push dari origin DEPO: bila akun DEPO dibobol, pelaku bisa menambah token perangkatnya dan menerima pengingat absen (isi tanpa data sensitif) | `functions/absen-depo.js` | Batasi jumlah token per pegawai (usulan 5) saat tinjauan keamanan |

## Pemeriksaan rutin (yang dicek tiap review)
1. **Secure coding**: aturan Firestore/Storage baru memeriksa sesi, status `aktif`, peran, kelompok/pemilik; validasi tipe dan ukuran field; callable baru cek `req.auth` + peran + batas laju; HTML memakai escape; URL dari data divalidasi.
2. **Patch**: `npm audit --omit=dev` di `functions/`; versi `public/vendor/*` dan SDK gstatic dibanding rilis terbaru/CVE.
3. **Uji**: uji aturan di `tests/rules` mencakup akun menunggu/nonaktif/peran lain untuk koleksi baru.
4. **Hosting/WAF**: header dan CSP di `firebase.json` dan `public/_headers` tetap sama; domain baru masuk CSP hanya bila perlu.
