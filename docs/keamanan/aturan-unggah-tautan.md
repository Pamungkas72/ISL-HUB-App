# Aturan keamanan unggah berkas dan tautan berbagi

Ditetapkan pemilik 17 Des 2026 setelah audit unggah foto/berkas dan tautan pendek (`/d/` driver, `/p/` pantau, `/j/` job, `/b/` dokumen). Ringkasannya ada di `CLAUDE.md`; berkas ini menjadi checklist saat membangun atau meninjau fitur.

## Checklist unggah (Storage)
| # | Wajib | Contoh di repo |
|---|---|---|
| 1 | `match` per folder, bukan aturan umum | `storage.rules` `dailyjob/…`, `absensi/…`, `tarif_sumber/…` |
| 2 | Sesi berlaku + profil `aktif` + peran/kelompok/`uid` pemilik | `anggotaDJ()`, `request.auth.uid == uid` |
| 3 | Batas ukuran (umum 4 MB, nota 5 MB, foto absen 1 MB) | `fileBolehDiunggah(4 * 1024 * 1024)` |
| 4 | Tipe daftar putih; gambar hanya `gambarAman()` | SVG/HTML ditolak (bisa membawa skrip) |
| 5 | Bukti tidak bisa ditimpa: `create` + `resource == null`, hapus hanya master | `dana/`, `absensi/`, `biaya_topup/` |
| 6 | Nama berkas dibersihkan / dibuat sistem | `replace(/[^\w.\-]+/g, "_")`, `Date.now()` |
| 7 | Unggah tanpa login hanya lewat Cloud Function: cek token, batas laju, magic bytes, ukuran | `periksaFoto()` di `dailyjob-tautan-inti.js` |

## Checklist tautan berbagi
| # | Wajib | Contoh di repo |
|---|---|---|
| 1 | Token ≥ 128 bit acak kriptografis | `tokenBaru()` (16 byte base64url) |
| 2 | Bentuk `<domain>/<huruf>/<token>` lewat `tautanBagi()` | `tautan-pendek.js` |
| 3 | Dokumen token: `get` saja, `list: false` | `dj_bagikan`, `dj_dok_bagi` |
| 4 | `aktif` boolean, `berlakuSampai` ≤ 367 hari, bisa dicabut | `masaBagiOk()`, `bagiSah()` |
| 5 | Pembuat, kelompok, id sumber tidak bisa diganti | `affectedKeys().hasAny(['dibuatOleh', …])` |
| 6 | Isi = snapshot terpilih tanpa tarif/rate/modal/vendor/komentar | `snapshotPantau()`, `snapshotJob()` |
| 7 | URL berkas hanya dari bucket + folder sendiri | `pdfBagiOk()`, `urlAman()` di `dokumen-publik.js` |
| 8 | Aksi tulis dari tautan lewat Cloud Function (batas laju IP + token) | `djDriver` |
| 9 | Token tidak bocor: Sentry disamarkan (galat dan transaksi), `noindex`, `Referrer-Policy`, `Cache-Control: no-store` | `sentry.js`, `firebase.json` |
| 10 | Uji aturan: tanpa login, kedaluwarsa, dicabut, kelompok lain, URL luar | `tests/rules/aturan.test.mjs` |

## Berkas di tautan publik
- Berkas `/j/` dan `/b/` dibuka lewat Cloud Function `djBagiBerkas` (`functions/bagi-berkas.js`): token dicek tiap kali dibuka, path dibatasi ke `dailyjob/<kelompok pembuat>/` (tanpa nota dana). Dokumen tautan menyimpan **path**, bukan tautan unduh `getDownloadURL` (tautan itu berlaku selamanya walau tautan berbagi dicabut).
- Tautan publik baru yang menampilkan berkas wajib memakai pola yang sama (`public/js/bagi-berkas.js`).
- Sisa lama: tautan yang dibuat sebelum 17 Des 2026 masih menyimpan tautan unduh di dokumennya sampai dibuat/diterbitkan ulang; setelah dicabut atau kedaluwarsa dokumennya tidak bisa dibaca lagi.
