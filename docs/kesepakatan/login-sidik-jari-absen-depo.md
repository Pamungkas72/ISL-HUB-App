# Kesepakatan: sidik jari dan absen di login DEPO ISL (20 Des 2026, direvisi 20 Des)

> **Revisi 20 Des 2026 (pemilik): data absen disimpan di proyek ISL HUB, bukan DEPO.** DEPO hanya layar absen. Bagian lama yang bertentangan (data di `depo-isl-1`, sinkron real time DEPO→ISL HUB) dinyatakan gugur dan sudah diganti di bawah.

Keputusan pemilik lewat pop-up 20 Des 2026. Melengkapi `login-satu-portal.md` (kontrak form tunggal). Belum dibangun; bangun setelah prototipe layar absen DEPO dikomentari pemilik. Bila perlu menyimpang, berhenti dan tanya. Tanpa data nyata di berkas ini.

## Tujuan
1. Login DEPO punya **sidik jari** (passkey) dan tombol **"Absen hari ini"** persis seperti login ISL HUB, di posisi dan desain yang sama pada kartu yang sama.
2. Layar absen DEPO sama dengan ISL HUB: kamera depan (selfie), GPS, peta zona, formulir dinas luar, Kehadiran saya. Acuan: `docs/kesepakatan/absensi.md` dan `absensi-teknis.md` di repo ISL HUB.
3. **Pengaturan absensi hanya HRD**, dikelola di ISL HUB (zona, aturan absen, persetujuan dinas luar, laporan); jadwal shift krani tetap disusun Kepala Depo/Owner.
4. ISL HUB (Daily Job) punya kelompok **Tim DEPO**, hanya baca: hasil kerja tim depo dan absensinya.
5. **Kepala Depo** melihat absensi timnya, tanpa mengubah pengaturan, kecuali memegang izin tukar shift (hanya menukar shift timnya).

## Keputusan
| Hal | Keputusan |
|---|---|
| Letak data absen | **Seluruhnya di proyek ISL HUB** (absen, selfie, zona, aturan, persetujuan dinas luar). DEPO tidak menyimpan data absen. Layar absen DEPO memanggil satu fungsi ISL HUB (CORS ketat, batas laju); tidak ada akses Firestore/Storage langsung lintas proyek |
| Identitas pegawai depo | **Token akun DEPO**: fungsi ISL HUB memverifikasi ID token DEPO (kunci publik, tanpa berbagi rahasia). HRD menautkan tiap pegawai depo ke uid DEPO-nya di data pegawai ISL HUB; akun belum ditautkan tidak bisa absen. Status aktif dan peran diperiksa di kedua sisi |
| Jadwal shift | **Tetap di DEPO** (Kepala Depo/Owner). DEPO mengirim jadwal satu arah ke ISL HUB tiap berubah (ISL HUB perlu tahu siapa terjadwal); tidak ada arah sebaliknya |
| Aturan verifikasi | **Desain ISL HUB**: selfie, GPS, zona. Lokasi depo = zona yang diatur HRD. **IP depo + PIN opsional (20 Des):** absen cukup selfie + GPS; PIN tetap untuk buka kunci layar dan tanda tangan checklist |
| Hak peran | Krani, Admin Depo, Kepala Depo absen sendiri. **Hanya Kepala Depo** melihat absensi tim (`absenTimDepo`; Admin Depo = `PERAN_DITOLAK`). Owner dan Admin Pusat tidak punya tombol absen |
| Offline | Tanpa antrean offline di tahap 1: gagal = pesan jelas + tombol coba lagi (`idKlien` sama saat mengulang) |
| Push pengingat | Dikirim ISL HUB. Layar DEPO membuat aplikasi Firebase kedua khusus messaging (konfigurasi proyek ISL HUB), service worker di origin DEPO, `getToken`, lalu `absenTokenDaftar`; saat keluar `hapus:true`. Izin notifikasi baru diminta setelah pengguna menyalakannya |
| Dinas luar | Lampiran opsional, maks 3 × 1 MB. Fungsi dan kode galat di `kontrak-fungsi-absen-depo.md` (acuan utama) |
| Siapa mengatur apa | **Jadwal shift krani tetap disusun Kepala Depo/Owner** (`jadwal-shift-krani.md`, tidak berubah). **HRD mengatur zona lokasi depo dan aturan absen** (toleransi, dinas luar) di ISL HUB; DEPO tidak menyimpan salinan; ISL HUB yang memeriksa. Krani dan Kepala Depo tidak mengubah zona/aturan. Menandai mana yang menggantikan kesepakatan 17 Des: lihat "Belum diputuskan" |
| Pembagian pekerjaan | DEPO dikerjakan di repo ini; ISL HUB di repo ISL HUB lewat sesi terpisah dengan prompt `prompt-isl-hub-absen-depo.md`. Sesi ini tidak menulis ke repo ISL HUB |

## Tabel logika
| Jika | Maka |
|---|---|
| Perangkat mendukung dan sudah mendaftarkan sidik jari | Ikon sidik jari tampil di samping Masuk; sidik jari masuk seperti Masuk biasa. Jika tidak, tersembunyi |
| Sidik jari didaftarkan di portal | Terikat ke alamat portal; kredensial modul tetap diperiksa server modul (DEPO tidak dilonggarkan) |
| Akun krani terjadwal, absensi aktif | Tombol "Absen hari ini" tampil; setelah Masuk membuka layar absen |
| Akun tanpa shift terjadwal pada hari itu | Tombol absen tidak tampil. Wajib absen: Krani, Admin Depo, Kepala Depo (`rancangan-peran-dan-dokumen-penerimaan.md`). Depo jalan bergantian shift, jadi tidak ada aturan Sabtu/Minggu ala kantor |
| Absen di dalam zona depo pada shift terjadwal | Diterima, dicatat jam server, foto, koordinat, zona |
| Di luar zona | Absen ditolak. Tim DEPO **tidak memakai dinas luar sehari-hari**; pengajuan tetap tersedia tetapi jarang, hanya untuk penugasan proyek, dan perlu persetujuan HRD. Tombolnya sekunder, tidak menonjol |
| Absen masuk kedua pada shift yang sama | Ditolak (satu catatan = satu shift; Shift 2 bisa lewat tengah malam) |
| HRD mengubah zona/aturan absen di ISL HUB | Langsung berlaku; ISL HUB yang memeriksa saat absen |
| ISL HUB tidak terjangkau | Absen gagal dengan pesan jelas dan bisa dicoba lagi; tanpa antrean offline di tahap pertama |
| HRD membuka absensi tim DEPO | Hanya lewat ISL HUB; melihat dan menyetujui sesuai aturan ISL HUB |
| Kepala Depo membuka absensi tim | Hanya baca |
| Kepala Depo punya izin tukar shift | Boleh menukar shift anggota timnya; tidak boleh mengubah zona, aturan absen, atau data absen |
| Peran lain di Tim DEPO (Daily Job ISL HUB) | Hanya lihat |
| Customer | Tidak ada tombol absen; data absen tidak pernah terlihat |

## Keamanan
- Absen ditulis hanya lewat Cloud Function ISL HUB (verifikasi token DEPO, cek zona, jam server). CORS dan peran ketat, batas laju. Kepala Depo hanya mendapat data timnya, hanya baca; foto lewat tautan bertoken pendek.
- Foto selfie mengikuti `docs/aturan-upload-berkas.md` (≤ 1 MB, tidak pernah publik). Aturan Firestore/Storage baru wajib diuji (akun nonaktif, peran lain, customer).
- Tombol kembali dan keluar mengikuti `login-satu-portal.md`.

## Tambahan keputusan (20 Des 2026, jawaban pemilik)
- **Izin tukar shift dipegang Kepala Depo.** Ia yang mengizinkan/melakukan pertukaran shift anggota timnya sendiri; tidak ada pemberian izin oleh HRD atau Owner. Ia tetap tidak boleh mengubah zona, template, atau data absen.
- **Data absen tim DEPO tampil real time di ISL HUB** (otomatis, karena memang tersimpan di sana). Kolom dan periode sama dengan absensi karyawan ISL HUB (hari ini, riwayat, laporan, persetujuan dinas luar), tanpa batas periode khusus. Untuk akun HRD, **tim DEPO diperlakukan sama dengan karyawan ISL HUB**: bisa dilihat dan dikelola lewat halaman Absensi yang sama, dengan tim DEPO sebagai kelompok.
- **Prototipe layar absen DEPO** diakses oleh Owner, Admin Pusat, Admin Depo, dan Kepala Depo (hak tiap peran: Kepala Depo tukar shift timnya; peran lain sesuai kesepakatan di atas). Belum dibuat; dibangun di sesi baru, dikomentari pemilik dulu.

## Belum diputuskan (tanya sebelum dibangun)
- ~~Pertentangan dengan `jadwal-shift-krani.md` (IP+PIN)~~ **Terjawab 20 Des:** IP+PIN opsional; jadwal 30 hari tetap disusun Kepala Depo/Owner di DEPO (template HRD hanya jam shift dan zona).
- ~~Kontrak fungsi~~ **Terjawab:** `kontrak-fungsi-absen-depo.md` (disetujui 20 Des). Terbuka: ringkasan kerja Tim DEPO untuk Daily Job (lihat `ringkasan-kerja-depo.md` di repo ISL HUB; jawaban sisi DEPO di laporan sesi).
- Prototipe layar absen DEPO HP dan desktop (belum ada).

## Tidak termasuk
Gaji/potongan, cuti dan sakit, pengenalan wajah, perubahan aturan login ISL HUB di luar kontrak.
