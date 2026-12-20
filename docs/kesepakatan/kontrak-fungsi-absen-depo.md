# Kontrak fungsi absen ISL HUB untuk akun DEPO (DISETUJUI pemilik 20 Des 2026; jawaban pertanyaan terbuka di bagian "Keputusan pemilik")

Menjabarkan `kontrak-absen-lintas-proyek.md` (prinsip) menjadi bentuk fungsi final. **Salinan identik di repo `ISL-HUB-App` dan `DEPO-ISL-App`**; ubah dokumen ini dulu di kedua repo pada hari yang sama, baru kode. Tanpa data nyata.

## Umum (semua fungsi)
- **Jenis**: HTTPS `onRequest`, region `asia-southeast2`, `POST` JSON (kecuali `absenFoto`: `GET`). Dipilih karena penelepon bisa dari dua proyek Firebase; `onCall` hanya menerima token proyek ISL HUB.
- **Alamat**: `https://asia-southeast2-system-marketing-bd-isl-2026.cloudfunctions.net/<nama>`; di balik rewrite hosting `/api/absen/<nama>` supaya origin sama untuk layar ISL HUB.
- **Identitas penelepon**: header `Authorization: Bearer <ID token Firebase Auth>`. Server membaca `iss`/`aud`:
  - `system-marketing-bd-isl-2026` → akun ISL HUB (pegawai = `uid` itu; master tanpa dokumen tetap sah).
  - `depo-isl-1` → akun DEPO (pegawai = dokumen penautan `absensi_tautan_depo/{uid}`).
  - Proyek lain, tanda tangan/`exp`/`iat` salah: `TOKEN_TIDAK_VALID`. Verifikasi memakai kunci publik Google (tanpa rahasia bersama).
- **Satu jalur tulis**: layar ISL HUB dan layar DEPO memanggil fungsi yang sama; `absenMasuk`/`absenPulang` lama diganti `absenCatat` (layar ISL HUB dialihkan, panggilan lama dihapus setelah satu rilis).
- **CORS**: hanya `https://system-marketing-bd-isl-2026.web.app`, `https://depo-isl-1.web.app` (+ `localhost` di emulator saja). Origin lain: 403 `ASAL_DITOLAK`.
- **Batas laju** per pegawai (bukan per IP): 20 permintaan/menit/fungsi; `absenCatat` 6/menit. Lewat batas: 429 `TERLALU_SERING` + `rinci.tungguDetik`.
- **Saklar**: `pengaturan/fitur.absensi` nonaktif → semua fungsi pegawai menolak `ABSENSI_NONAKTIF` (kecuali `absenTimDepo` baca).
- **Waktu**: jam dan tanggal selalu dari server (WIB, `Asia/Jakarta`); klien tidak mengirim jam.
- **Selfie/lampiran**: dikirim di badan JSON sebagai base64 (tanpa unggah Storage langsung dari DEPO). Server memeriksa tanda berkas (JPEG `FF D8 FF`; lampiran juga PNG/WebP/PDF), ukuran setelah decode, lalu menyimpannya di Storage ISL HUB (`absensi/{pegawaiId}/{tanggal}/…`), tidak pernah publik.

## Bentuk respons (sama di semua fungsi)
```json
// sukses  (HTTP 200)
{ "ok": true, "data": { ... } }
// galat   (HTTP sesuai tabel)
{ "ok": false, "kode": "DI_LUAR_ZONA", "pesan": "teks ID singkat", "rinci": { ... } }
```
Layar memetakan `kode` ke teks ID/EN sendiri; `pesan` hanya cadangan.

## Kode galat tetap
| Kode | HTTP | Arti | `rinci` |
|---|---|---|---|
| `TOKEN_TIDAK_VALID` | 401 | token hilang/rusak/proyek asing | |
| `TOKEN_KEDALUWARSA` | 401 | token lewat masa; layar menyegarkan token lalu mengulang sekali | |
| `AKUN_BELUM_TERTAUT` | 403 | uid DEPO belum ditautkan HRD | |
| `AKUN_NONAKTIF` | 403 | tautan atau akun nonaktif | |
| `PERAN_DITOLAK` | 403 | peran tidak boleh memakai fungsi ini | `peran` |
| `ASAL_DITOLAK` | 403 | origin tidak terdaftar | |
| `ABSENSI_NONAKTIF` | 409 | saklar absensi mati | |
| `DATA_TIDAK_VALID` | 400 | isian salah tipe/rentang | `bidang` |
| `FOTO_TIDAK_VALID` | 400 | bukan JPEG sah / >1 MB / kosong | |
| `AKURASI_BURUK` | 422 | akurasi GPS >100 m | `akurasi` |
| `TIDAK_TERJADWAL` | 422 | tidak ada shift/hari kerja pada hari itu | |
| `SUDAH_MASUK` | 409 | satu catatan per shift | `tanggal` |
| `BELUM_MASUK` | 409 | pulang tanpa masuk | |
| `SUDAH_PULANG` | 409 | | |
| `BATAS_PULANG_LEWAT` | 409 | lewat batas absen pulang | |
| `PULANG_AWAL` | 409 | sebelum jam selesai; ulang dengan `awal:true` | `selesai` |
| `DI_LUAR_ZONA` | 422 | di luar zona dan tanpa dinas luar | `jarak`, `zona` (terdekat) |
| `DINAS_DITOLAK` | 409 | dinas hari itu ditolak HRD | |
| `DINAS_SUDAH_ADA` | 409 | satu dinas aktif per tanggal | |
| `PENGAJUAN_TIDAK_DITEMUKAN` | 404 | | |
| `VERSI_LAMA` | 409 | jadwal: versi ≤ yang tersimpan dan isi beda | `versi` |
| `TERLALU_SERING` | 429 | batas laju | `tungguDetik` |
| `GALAT_SERVER` | 500 | tak terduga (dicatat Sentry; pesan umum) | |

## Fungsi
### 1. `absenCatat` (ISL HUB dan DEPO)
Masuk atau pulang. Peran: semua yang wajib absen (ISL HUB: akun aktif; DEPO: Krani, Admin Depo, Kepala Depo).

| Masuk | Isi |
|---|---|
| Permintaan | `{ idKlien: "uuid", jenis: "masuk"\|"pulang", lat, lng, akurasi, foto: "<base64 JPEG ≤ 1 MB>", awal?: true, dinas?: { jenisTujuan, namaTujuan, kontakNama, kontakHp, alamat, lat, lng, kebutuhan, alasan } }` |
| Respons | `{ status: "tepat"\|"terlambat"\|"dinas", jam: "ISO", jamWib: "HH:mm", zona: "nama"\|null, terlambat: bool, telatMenit, jarak, tanggal, shift?: 1\|2, dinasId?, pulangStatus?: "normal"\|"awal" }` |

- `idKlien` membuat percobaan ulang aman: id sama dalam 10 menit mengembalikan hasil pertama, tidak mencatat dua kali.
- Aturan (sama dengan ISL HUB sekarang, `absensi-teknis.md`): zona template pegawai, toleransi `pengaturan/absensi`, satu catatan per shift (shift malam: tanggal = tanggal mulai), di luar zona hanya sah dengan dinas (`dinas` ikut dikirim atau sudah ada), pulang awal perlu `awal:true`.
- Pegawai DEPO: template hari itu = shift dari jadwal DEPO (`jadwalDepoTerima`) dipetakan ke template ISL HUB `depo-shift-1` (09:00–21:00) dan `depo-shift-2` (21:00–09:00) yang diatur HRD. Tanpa shift hari itu: `TIDAK_TERJADWAL`.

### 2. `absenRiwayatSaya`
Milik pemanggil saja. Permintaan `{ bulan?: "YYYY-MM" }` (bawaan bulan berjalan). Respons:
`{ hariIni: { tanggal, status, masuk: {jamWib, zona}, pulang: {jamWib}|null, shift? }|null, jadwal: { shift, mulai, selesai }|null, bisaAbsen: bool, ringkasan: { hadir, terlambat, dinas, tidakHadir, pulangAwal }, riwayat: [{ tanggal, shift?, status, telatMenit, masuk: {jamWib, zona}|null, pulang: {jamWib, status}|null }], dinas: [{ id, tanggal, namaTujuan, status, catatanHrd }] }`. Tanpa foto.

### 3. `absenDinasLuarAjukan`
`{ idKlien, tanggal, jenisTujuan: "customer"\|"vendor"\|"lainnya", namaTujuan, kontakNama, kontakHp, alamat, lat, lng, kebutuhan, alasan, lampiran?: [{ nama, base64 }] ≤ 3 × 1 MB (JPEG/PNG/WebP/PDF) }` → `{ id, status: "menunggu"\|"disetujui", otomatis: bool }`. Tanggal hari ini s.d. H+7; satu dinas aktif per tanggal (`DINAS_SUDAH_ADA`); hari H setelah 14.00 WIB langsung disetujui. Keputusan HRD hanya di halaman ISL HUB.

### 4. `absenTimDepo` (DEPO: hanya Kepala Depo; hanya baca)
`{ tanggal?: "YYYY-MM-DD", bulan?: "YYYY-MM" }` → `{ depoId, tanggal, anggota: [{ pegawaiId, nama, peran, shift, status: "tepat"\|"terlambat"\|"dinas"\|"belum"\|"tidak_hadir", telatMenit, masuk: {jamWib, zona, foto}|null, pulang: {jamWib, status, foto}|null }], ringkasan }`. Hanya anggota depo pemanggil (`depoId` dari tautannya). `foto` = `{ t: "<token>" , kedaluwarsaDetik: 300 }` dan hanya ada pada permintaan `tanggal` tunggal; dibuka lewat `GET absenFoto?t=<token>` (token acak 128 bit, satu berkas, dipakai ≤ 3 kali, 5 menit, terikat pemanggil). Mode `bulan` = riwayat tanpa foto.

### 5. `jadwalDepoTerima` (hanya dari fungsi DEPO)
Identitas: token OIDC Google dari akun layanan fungsi DEPO (audience = alamat fungsi ini); server memeriksa penerbit, audience, dan email akun layanan terdaftar. Tanpa rahasia bersama.
`{ depoId, versi: int, dari, sampai, entri: [{ uidDepo, tanggal, shift: 1\|2\|null }] }` → `{ diterima: n, versi, duplikat: bool }`.
- Mengganti jadwal rentang `dari`–`sampai` untuk depo itu; `versi` harus naik. Isi sama + versi sama = idempoten (`duplikat:true`); versi ≤ tersimpan dan isi beda = `VERSI_LAMA`.
- `shift:null` = libur. Maks 120 entri/permintaan, rentang ≤ 62 hari, uid yang belum tertaut tetap disimpan (berlaku saat ditautkan).
- Hanya jadwal; jam shift dan zona milik HRD ISL HUB.

### 6. `absenTokenDaftar` (push pengingat ke akun depo; keputusan pemilik 20 Des)
`{ token, agen?, hapus?: true }` → `{ ok: true }`. Token FCM hanya sah untuk proyek pengirimnya, jadi **layar DEPO mendaftarkan token lewat konfigurasi pesan (messaging) proyek ISL HUB** (aplikasi Firebase kedua khusus pesan + service worker di origin DEPO), lalu mengirimnya ke fungsi ini. Disimpan di `absensi_token` atas `pegawaiId`. ISL HUB mengirim: pengingat absen pulang, keputusan dinas luar. `hapus:true` saat keluar.

### Pembantu
- `absenFoto` (`GET ?t=`): menyalurkan satu berkas Storage bila token sah; `Cache-Control: no-store`, `noindex`.
- Internal ISL HUB (callable, akun ISL HUB, HRD/master saja; bukan bagian kontrak DEPO): `absenPegawaiDepoDaftar`, `absenPegawaiDepoSimpan` (tautkan, ubah, nonaktifkan).

## Data baru di ISL HUB (hanya ditulis fungsi)
- `absensi_tautan_depo/{uidDepo}`: `{ pegawaiId, nama, peran, depoId, status, dibuatOleh, diubah }`. `pegawaiId` = `uid` ISL HUB bila orang itu sudah punya akun; bila tidak, `depo_<uidDepo>`. **Satu orang = satu `pegawaiId`**; satu `pegawaiId` hanya boleh ditautkan ke satu `uidDepo`.
- `absensi_jadwal_depo/{depoId}_{tanggal}`: `{ depoId, tanggal, shifts: { <uidDepo>: 1\|2 }, versi }`.
- `absensi/{pegawaiId}_{tanggal}` dan `absensi_dinas` memakai bentuk yang sudah ada (+ `sumber: "hub"\|"depo"`, `depoId`).
- `absensi_laju/{pegawaiId}`, `absensi_foto_token/{hash}`: dibaca/ditulis hanya server.

## Keputusan pemilik (20 Des 2026, pop-up)
| Hal | Keputusan |
|---|---|
| IP depo + PIN | **Opsional**; absen cukup selfie + GPS di zona. ISL HUB tidak memeriksa IP/PIN |
| Hak peran | Krani, Admin Depo, Kepala Depo absen; **hanya Kepala Depo** melihat tim (`absenTimDepo`); Owner dan Admin Pusat tidak absen |
| Antrean offline | Tidak ada di tahap 1 |
| Push pengingat | **Ya, ISL HUB mengirim** (fungsi `absenTokenDaftar`) |
| Lampiran dinas luar | Opsional, maks 3 × 1 MB |
| Daily Job Tim DEPO | Absensi tim (hanya baca) **ditambah ringkasan kerja dari DEPO**; ringkasan kerja = fitur terpisah, kontraknya belum ada (lihat `ringkasan-kerja-depo.md`), tidak dibangun di tahap ini |
