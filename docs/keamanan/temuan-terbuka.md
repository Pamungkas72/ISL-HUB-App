# Temuan keamanan terbuka

Diperbarui tiap review keamanan (aturan `CLAUDE.md` › Review keamanan). Hapus baris saat sudah diperbaiki dan di-merge; temuan baru ditambah urut risiko. Tugas yang hanya bisa dikerjakan pemilik ada di `docs/TUGAS-PEMILIK.md`.

Review terakhir: **14 Des 2026** (review penuh 4 lapis). Sudah diperbaiki 14 Des 2026: akses `cu_rute` untuk akun menunggu/nonaktif, PDF quotation per pemilik di Storage, `dj_login` ditutup, SheetJS 0.20.3, MOM Legal untuk akun nonaktif.

| # | Risiko | Temuan | Lokasi | Usulan perbaikan |
|---|---|---|---|---|
| 5 | Sedang | pdf.js 3.11.174 (CVE-2024-4367). Sudah diredam `isEvalSupported: false` di 4 pemanggil + CSP tanpa `unsafe-eval`; versi tetap lama | `public/vendor/pdf.min.js` | Naik ke pdf.js 4.10 legacy (ESM): ubah 4 pemuat ke `import()`, uji di HP Android lama |
| 6 | Sedang | Tanpa App Check: Firestore/Storage/callable bisa dipanggil skrip | seluruh proyek | App Check reCAPTCHA Enterprise (pantau → wajib) |
| 7 | Sedang | Penanda master = email tertulis di repo publik | rules + `functions/index.js` | Custom claim; 2FA/passkey akun master |
| 8 | Sedang | `email_verified` tidak dicek | `isMaster()` rules + functions | Tambah `email_verified == true` |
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
