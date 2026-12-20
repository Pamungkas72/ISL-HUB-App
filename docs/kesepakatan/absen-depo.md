# Kesepakatan: absen akun DEPO di ISL HUB (DISETUJUI pemilik 20 Des 2026; jawaban di `kontrak-fungsi-absen-depo.md` › Keputusan pemilik)

Sisi ISL HUB dari `kontrak-absen-lintas-proyek.md`. Kontrak fungsi: `kontrak-fungsi-absen-depo.md`. Acuan DEPO: `login-sidik-jari-absen-depo.md`, `login-satu-portal.md`. Prototipe: `prototipe/absen-depo.html`. Tanpa data nyata.

## Ringkasan pemahaman
1. Absen akun DEPO (Krani, Admin Depo, Kepala Depo), dari layar ISL HUB maupun DEPO, **selalu** tercatat di proyek ISL HUB lewat fungsi yang sama. DEPO hanya layar.
2. Aturan (zona, jam server, toleransi, dinas luar, satu catatan per shift) hanya diperiksa di fungsi ISL HUB. HRD satu-satunya pengatur.
3. Identitas: ID token akun DEPO diverifikasi lewat kunci publik. HRD menautkan tiap orang ke uid DEPO-nya; satu orang = satu catatan pegawai.
4. Halaman Absensi HRD memperlakukan **Tim DEPO** sebagai kelompok biasa: hari ini, riwayat, laporan, persetujuan dinas luar, zona, aturan.
5. Daily Job kelompok **Tim DEPO**: hanya baca (tampilan absensi tim).
6. Jadwal shift tetap milik DEPO; dikirim satu arah lewat `jadwalDepoTerima`. ISL HUB tidak punya penyusun jadwal depo. Jam shift (09–21, 21–09) dan zona diatur HRD sebagai template `depo-shift-1/2`.
7. Kepala Depo melihat timnya (hanya baca) lewat `absenTimDepo`; foto lewat tautan bertoken 5 menit.
8. **Tidak termasuk**: baca Firestore/Storage DEPO, data absen di DEPO, antrean offline, penyusun jadwal depo, gaji/cuti, ubah desain `#btn-bio` dan `#btn-absen`.

8b. Push pengingat ke akun depo: **termasuk** (`absenTokenDaftar`). Ringkasan kerja DEPO ke Daily Job: fitur terpisah, belum dibangun.

## Gambar dan prototipe
`gambar/absen-depo-*.png` (HP + desktop) dan prototipe klik `prototipe/absen-depo.html`.

## Tabel logika
| Jika | Maka |
|---|---|
| Akun DEPO memanggil fungsi, uid belum ditautkan HRD | `AKUN_BELUM_TERTAUT` (403) |
| Tautan nonaktif | `AKUN_NONAKTIF` |
| Owner / Admin Pusat DEPO memanggil `absenCatat` | `PERAN_DITOLAK` (bukan wajib absen); boleh dilihat HRD |
| Krani absen masuk dalam zona, hari terjadwal | `status tepat/terlambat`; terlambat bila lewat mulai + toleransi (jam server) |
| Absen masuk kedua pada shift sama | `SUDAH_MASUK` |
| Hari itu tidak ada shift di jadwal DEPO | `TIDAK_TERJADWAL` |
| Shift 2 (21:00–09:00), absen 01:00 | tercatat ke tanggal mulai shift (kemarin) |
| Di luar zona, tanpa dinas | `DI_LUAR_ZONA` + jarak; layar menawarkan dinas luar |
| Di luar zona, dinas disetujui/menunggu | `status dinas` |
| Pulang sebelum jam selesai | `PULANG_AWAL`; ulang dengan `awal:true` |
| Percobaan ulang `idKlien` sama dalam 10 menit | hasil pertama, tidak tercatat ganda |
| Layar ISL HUB sendiri absen | memanggil `absenCatat` yang sama, tanpa jalur tulis kedua |
| HRD ubah zona/toleransi/template | langsung berlaku di dua layar |
| HRD tautkan uid DEPO ke orang yang sudah punya akun ISL HUB | pakai `uid` ISL HUB; tidak ada catatan ganda |
| uid DEPO kedua ditautkan ke pegawai yang sama | ditolak di halaman HRD |
| Kepala Depo memanggil `absenTimDepo` | hanya anggota depo-nya, hanya baca |
| Admin Depo memanggil `absenTimDepo` | `PERAN_DITOLAK` (hanya Kepala Depo) |
| Krani memanggil `absenTimDepo` | `PERAN_DITOLAK` |
| `jadwalDepoTerima` versi ≤ tersimpan, isi beda | `VERSI_LAMA`; isi sama = idempoten |
| Saklar Absensi nonaktif | semua fungsi pegawai `ABSENSI_NONAKTIF` |
| Lebih dari batas laju | `TERLALU_SERING` |
| ISL HUB tidak terjangkau | layar DEPO menampilkan galat dan tombol coba lagi |
| Customer / peran lain | tidak ada akses |
