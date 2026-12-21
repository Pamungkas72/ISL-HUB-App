# Kontrak absen lintas proyek (ISL HUB dan DEPO ISL)

Keputusan pemilik, 20 Des 2026. **Salinan identik di repo `ISL-HUB-App` dan `DEPO-ISL-App`**; bila diubah di satu repo, ubah di repo lain pada hari yang sama (sama seperti `login-satu-portal.md`). Tanpa data nyata. Melengkapi `login-sidik-jari-absen-depo.md`.

## Prinsip (tidak boleh bertabrakan)
1. **Satu pintu data: ISL HUB.** Absen akun depo, dari layar ISL HUB maupun layar DEPO, selalu tercatat di proyek ISL HUB. DEPO tidak punya koleksi, Storage, atau fungsi tulis absen sendiri.
2. **Satu mesin aturan: ISL HUB.** Zona, toleransi, jam server, dinas luar, satu-catatan-per-shift, dan persetujuan diperiksa hanya di fungsi ISL HUB. Layar DEPO tidak menduplikasi aturan (hanya menampilkan hasil).
3. **Satu pengatur: HRD**, di ISL HUB. Kepala Depo hanya baca, kecuali menukar shift timnya.
4. **Jadwal shift depo tetap milik DEPO** (Kepala Depo/Owner). DEPO mengirim jadwal satu arah ke ISL HUB; tidak ada arah sebaliknya.
5. **Tidak ada akses Firestore/Storage langsung lintas proyek.** Hanya lewat fungsi HTTPS bertoken.

## Identitas
- Layar DEPO mengirim **ID token akun DEPO** (project `depo-isl-1`). Fungsi ISL HUB memverifikasinya (kunci publik, audience dan issuer proyek DEPO), tanpa berbagi rahasia.
- Layar ISL HUB memakai ID token ISL HUB seperti sekarang.
- HRD menautkan pegawai depo ke uid DEPO (`uidDepo`) di data pegawai ISL HUB. **Satu orang = satu catatan pegawai**, apa pun layar yang dipakai; tidak boleh ada pegawai ganda.
- Tidak tertaut, nonaktif, atau peran salah: ditolak dengan kode galat tetap `AKUN_BELUM_TERTAUT`, `AKUN_NONAKTIF`, `PERAN_DITOLAK`.

## Fungsi ISL HUB (nama dan bentuk final disepakati di sesi ISL HUB, lalu disalin ke kedua repo)
| Fungsi | Dipanggil dari | Isi singkat |
|---|---|---|
| `absenCatat` | ISL HUB dan DEPO | masuk/pulang, selfie, koordinat; jam diambil server. Respons seragam: `{status, jam, zona, terlambat}` atau kode galat |
| `absenRiwayatSaya` | ISL HUB dan DEPO | riwayat dan ringkasan bulan berjalan milik pemanggil saja |
| `absenDinasLuarAjukan` | ISL HUB dan DEPO | tujuan, alasan (tim DEPO: hanya penugasan proyek, jarang); status menunggu HRD. Di layar DEPO tombolnya sekunder dan tidak masuk ringkasan/grafik kehadiran |
| `absenTimDepo` | DEPO (Kepala Depo, Admin Depo) | hari ini dan riwayat tim depo pemanggil; hanya baca; foto lewat tautan bertoken pendek |
| `jadwalDepoTerima` | dari fungsi DEPO | jadwal shift satu arah; bertanda tangan, idempoten, versi naik |

Kode galat dan bentuk respons **sama persis** di dua layar, supaya pesan di layar bisa dipetakan satu-satu. Tiap fungsi: CORS hanya origin kedua aplikasi, batas laju per akun, validasi tipe dan ukuran, selfie ≤ 1 MB (`aturan-upload-berkas.md`).

## Pembagian kerja
| Sisi | Mengerjakan | Tidak boleh |
|---|---|---|
| ISL HUB | fungsi di atas, data pegawai + penautan, halaman Absensi HRD dengan kelompok Tim DEPO, Daily Job Tim DEPO, aturan Firestore/Storage | menyimpan jadwal shift depo sebagai sumber; membaca Firestore DEPO |
| DEPO | layar absen (HP/desktop) memanggil fungsi ISL HUB, tombol `#btn-absen` dan `#btn-bio` di portal, penyusunan dan tukar shift, pengiriman jadwal | menyimpan data absen; memeriksa zona/jam sendiri; membuat koleksi absen |

## Urutan kerja
1. Sesi ISL HUB menyusun kontrak fungsi (nama, isi, kode galat) dan menaruhnya di `docs/kesepakatan/` repo ISL HUB; salinannya masuk ke repo DEPO.
2. Pemilik menyetujui kontrak.
3. Dua sisi dibangun paralel terhadap kontrak yang sama; ISL HUB lebih dulu merilis fungsi (DEPO dapat memakai tiruan/emulator sebelum itu).
4. Perubahan kontrak: ubah dokumen ini dulu, di kedua repo, baru kode.

## Belum diputuskan
**Terjawab 20 Des 2026:** IP depo + PIN opsional; Krani/Admin Depo/Kepala Depo absen sendiri, hanya Kepala Depo melihat tim, Owner dan Admin Pusat tidak absen; tanpa antrean offline; push pengingat dari ISL HUB; bentuk fungsi final di `kontrak-fungsi-absen-depo.md` (acuan). Terbuka: ringkasan kerja Tim DEPO (fitur terpisah).

## Serah terima login ke layar absen (DEPO, 20 Des 2026)
Portal ISL HUB: bila pengguna menekan "Absen hari ini" pada chip DEPO ISL, tujuan serah terima menjadi `/serah-terima#k=<kode>&ke=absen`. Halaman serah-terima DEPO membuka `absen.html` bila `ke=absen`, selain itu `app.html`. Parameter lain diabaikan. Sidik jari (`#btn-bio`) di sisi DEPO tetap tersembunyi; kredensialnya dikelola portal ISL HUB.
