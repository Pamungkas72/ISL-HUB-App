# Serah terima: absen akun DEPO di ISL HUB (20 Des 2026, batas 5 jam tercapai)

Branch: `claude/gallant-ramanujan-4tkh26`. PR: belum dibuat (pemilik belum minta). Tanpa rahasia dan data nyata.

## Tujuan
Absen akun depo selalu tercatat di ISL HUB lewat fungsi bersama; DEPO hanya layar. Acuan: `kontrak-fungsi-absen-depo.md` (disetujui, termasuk "Keputusan pemilik"), `absen-depo.md`, `kontrak-absen-lintas-proyek.md`, prototipe `prototipe/absen-depo.html`.

## Selesai (belum ada PR, CI belum dijalankan)
| Bagian | Isi | Uji |
|---|---|---|
| A fungsi | `functions/absen-depo-inti.js`, `absen-depo.js`, `absensi-bersama.js` (satu jalur tulis), `absensi.js` dirapikan; callable lama `absenMasuk/absenPulang/ajukanDinas` dihapus; `absenTimDepoHub`, `absenPegawaiDepoDaftar/Simpan` | unit lulus (`absen-depo-inti`, `absensi-inti`); belum ada uji emulator untuk HTTP penuh |
| B aturan | `firestore.rules`, `storage.rules`, `firebase.json` (6 rewrite `/api/absen/*`), `_headers`, uji aturan | 364 + 21 lulus, CSP lulus |
| D layar karyawan | `public/js/absen-api.js`, `absensi-karyawan.js` dialihkan ke `absenCatat`/`absenDinasLuarAjukan` | tangkapan HP terang dan desktop gelap EN OK; `uji-i18n.js` tak terbaca |
| CI | `tests/unit/absen-depo-inti.test.js` masuk `tes-asap.yml` | |

## Belum selesai
- **C (halaman HRD) setengah jadi, BELUM DIUJI**: `public/js/absensi-admin-depo.js`, `dailyjob-tim-depo.js`, perubahan di `absensi-admin*.js`, `daily-job.js`, `akun-divisi.js`, CSS `absensi-admin.css`, blok i18n `// absen-depo C`. Pembangun C terhenti saat mengerjakan CSS; `node --check` lulus tetapi fungsi belum diperiksa. Lanjutkan dengan SendMessage ke agen C (id sesi ini) bila masih ada, atau sub-agen baru dengan prompt di bagian bawah.
- Tinjauan keamanan (peninjau Opus + `/security-review`), lalu catat temuan di `docs/keamanan/temuan-terbuka.md`.
- QA Haiku: `uji-i18n.js`, audit tema 4 kombinasi untuk halaman Absensi dan Daily Job Tim DEPO, tangkapan HP+desktop.
- Uji emulator untuk `absenCatat`, `jadwalDepoTerima`, tautan, foto (belum ada).
- Param deploy: `DEPO_SA_EMAIL`, `DEPO_JADWAL_AUDIENCE` (tugas pemilik, masuk `docs/TUGAS-PEMILIK.md`). TTL Firestore untuk `absensi_idklien`, bersihkan `absensi_foto_token` dan `absensi_laju`.
- Konfigurasi messaging ISL HUB (VAPID web push) untuk push akun depo: pemilik menyediakan ke sesi DEPO.
- **Ringkasan kerja DEPO untuk Daily Job**: fitur terpisah, hanya `ringkasan-kerja-depo.md` (rancangan). Lanjut dengan alur "sepakati dulu" setelah sesi DEPO menjawab data apa yang ada.

## Keputusan pemilik (pop-up)
IP+PIN opsional; hanya Kepala Depo lihat tim; tanpa antrean offline; push pengingat dikirim ISL HUB (`absenTokenDaftar`); lampiran dinas ≤ 3 × 1 MB; Daily Job Tim DEPO = absensi + ringkasan kerja dari DEPO (ringkasan kerja menyusul).

## Langkah berikut
1. Lanjutkan C: periksa `absensi-admin-depo.js` (sub-tab Tautan DEPO, Template, Jadwal DEPO), filter Tim DEPO di Hari ini/Persetujuan/Laporan, `dailyjob-tim-depo.js` (baca saja lewat `absenTimDepoHub`), i18n EN, tangkapan.
2. Tinjauan keamanan, QA Haiku, perbaiki temuan.
3. Sampaikan kontrak ke sesi DEPO (prompt sudah diberikan ke pemilik).
4. PR hanya bila pemilik minta.

## Perintah pembuka siap tempel
```
Baca docs/kesepakatan/serah-terima-absen-depo.md di branch claude/gallant-ramanujan-4tkh26, lanjutkan langkah berikut nomor 1-2. Balas Bahasa Indonesia.
```
