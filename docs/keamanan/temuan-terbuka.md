# Temuan keamanan terbuka

Diperbarui tiap review keamanan (aturan `CLAUDE.md` › Review keamanan). Hapus baris saat sudah diperbaiki dan di-merge; temuan baru ditambah urut risiko. Tugas yang hanya bisa dikerjakan pemilik ada di `docs/TUGAS-PEMILIK.md`.

Review terakhir: **14 Des 2026** (review penuh 4 lapis, belum ada perbaikan).

| # | Risiko | Temuan | Lokasi | Usulan perbaikan |
|---|---|---|---|---|
| 1 | Kritis | Akun daftar sendiri (status `menunggu`) atau `nonaktif` bisa membaca dan menambah `cu_rute`: `lvl()` bernilai 2 bila `akses` kosong dan aturan tidak memeriksa status | `firestore.rules` `lvl()`, `cu_rute` | Syarat `aktifDJ()` + anggota/`isStaf()`; `lvl()` menolak status bukan aktif; uji aturan akun menunggu/nonaktif |
| 2 | Tinggi | Storage `quotation_pdf/`, `quotation_riwayat/`, `dokumen/` bisa dilihat daftarnya dan diunduh semua akun aktif; sales bisa menimpa PDF sales lain | `storage.rules` blok `/{folder}/**` | Path per pemilik atau cek `pemilikUid` lewat `firestore.get`; PDF terbit hanya dibuat sekali |
| 3 | Tinggi | `dj_login` `allow get: if true`: username/telepon → email login terbuka, batas laju `cariLogin` terlewati | `firestore.rules` `dj_login`, `public/js/auth.js` | Hapus jalur cadangan klien, aturan `read: if false` |
| 4 | Tinggi | SheetJS `xlsx` 0.18.5 (CVE-2023-30533, CVE-2024-22363) | `public/vendor/xlsx.full.min.js` | Naik ke 0.20.3 (cdn.sheetjs.com) |
| 5 | Tinggi | pdf.js 3.11.174 (CVE-2024-4367, JS dari PDF jahat) | `public/vendor/pdf.min.js`, 4 pemanggil `getDocument` | Naik ke ≥ 4.2.67; sementara `isEvalSupported: false` |
| 6 | Sedang | Tanpa App Check: Firestore/Storage/callable bisa dipanggil skrip | seluruh proyek | App Check reCAPTCHA Enterprise (pantau → wajib) |
| 7 | Sedang | Penanda master = email tertulis di repo publik | rules + `functions/index.js` | Custom claim; 2FA/passkey akun master |
| 8 | Sedang | `email_verified` tidak dicek | `isMaster()` rules + functions | Tambah `email_verified == true` |
| 9 | Sedang | Akun nonaktif dengan `akses.lg` masih bisa menulis MOM | `firestore.rules` `lg_mom`, `lg_counters`, `lg_peserta` | Syarat status aktif |
| 10 | Sedang | `dj_bagikan`/`dj_dok_bagi`: `berlakuSampai` tanpa batas, `snapshot` bebas dari klien | `firestore.rules` | Batas maks (mis. 90 hari) atau buat lewat Cloud Function |
| 11 | Sedang | CI deploy: kunci JSON SA jangka panjang, tanpa `permissions:`, firebase-tools 13.35.1 | `.github/workflows/deploy-firebase.yml` | Workload Identity Federation, `permissions: contents: read`, perbarui |
| 12 | Rendah | Validasi longgar: `pengguna.ttd`, `performa` ditulis sales, `qt_counters` dibuat sales, `dj_dana.nominal` | `firestore.rules` | Batas tipe/ukuran; `performa` ditulis server |
| 13 | Rendah | `onCallJelas` mengirim pesan galat internal ke klien | `functions/index.js` | Pesan umum ke klien, rinci di log |
| 14 | Rendah | CSP `script-src 'unsafe-inline'` | `firebase.json`, `public/_headers` | Pindahkan skrip inline; hash/nonce |
| 15 | Rendah | Lokasi absensi dari HP (fake GPS); Firebase JS SDK 10.13.0 lama | `absensi-inti.js`, CDN gstatic | Terima risiko absensi; perbarui SDK |

## Pemeriksaan rutin (yang dicek tiap review)
1. **Secure coding**: aturan Firestore/Storage baru memeriksa sesi, status `aktif`, peran, kelompok/pemilik; validasi tipe dan ukuran field; callable baru cek `req.auth` + peran + batas laju; HTML memakai escape; URL dari data divalidasi.
2. **Patch**: `npm audit --omit=dev` di `functions/`; versi `public/vendor/*` dan SDK gstatic dibanding rilis terbaru/CVE.
3. **Uji**: uji aturan di `tests/rules` mencakup akun menunggu/nonaktif/peran lain untuk koleksi baru.
4. **Hosting/WAF**: header dan CSP di `firebase.json` dan `public/_headers` tetap sama; domain baru masuk CSP hanya bila perlu.
