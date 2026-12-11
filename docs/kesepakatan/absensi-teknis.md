# Kontrak teknis absensi (acuan pembangun)

Sumber keputusan: `absensi.md` + prototipe. Jangan menyimpang tanpa bertanya.

## Peran
- `pengurus` = master (`isMaster`) atau admin aktif atau `pengguna.peran == 'hrd'` (aktif).
- Peran baru `hrd` (label "HRD"): hanya membuka halaman Absensi (+ Beranda, Pengaturan pribadi). Master yang memberi.
- Kelompok HRD = entri divisi non-Daily Job "HRD" (`DIVISI_AWAL` di `public/js/divisi-umum.js`).
- Semua akun aktif boleh absen dan membuka Kehadiran saya.

## Data (Firestore; absen dan dinas ditulis hanya lewat Cloud Function)
- `absensi/{uid}_{YYYY-MM-DD}`: `uid, nama, tanggal, templateId, masuk{jam(ts), lat, lng, akurasi, zonaId|null, jarak, foto}`, `pulang{...}|null`, `status: tepat|terlambat|dinas|tidak_hadir`, `telatMenit`, `pulangStatus: normal|awal|tidak_absen|null`, `dinasId|null`, `bebasTelat(bool)`, `dibatalkan(bool)`. Baca: pemilik atau pengurus.
- `absensi_dinas/{id}`: `uid, nama, tanggal, jenisTujuan(customer|vendor|lainnya), namaTujuan, kontakNama, kontakHp, alamat, lat, lng, kebutuhan, alasan, lampiran[path], status(menunggu|disetujui|ditolak), otomatis, catatanHrd, diputusOleh, diputusPada, dibuat`. Baca: pemilik atau pengurus.
- `absensi_zona/{id}`: `nama, lat, lng, radius(m)`. Baca: aktif; tulis: pengurus.
- `absensi_template/{id}`: `nama, mulai "HH:MM", selesai "HH:MM", hari[1..7] (bawaan 1–5), zonaIds[], bebasLokasi(bool)`. Template bawaan id `kantor` (09:00–17:00). Baca: aktif; tulis: pengurus.
- `absensi_penugasan/{uid}`: `templateId`. Tidak ada = `kantor`. Baca: pemilik/pengurus; tulis: pengurus.
- `pengaturan/absensi`: `toleransi(15)`. Tulis: pengurus.
- `absensi_token/{uid}_{sha256(token)}`: `uid, token, agen, diubah` (pola `dj_token`), create/update oleh pemilik aktif.
- Storage: `absensi/{uid}/{tanggal dokumen}/{masuk|pulang}-{epochMs}.jpg` (nama unik per percobaan, create-only pemilik, gambar ≤1 MB; server mewajibkan tanggal = tanggal dokumen, objek ada, dibuat ≤15 menit lalu); `absensi_dinas/{uid}/{id}/{nama}` (create pemilik, gambar/PDF ≤5 MB). Baca: pemilik atau pengurus.

## Cloud Functions (`functions/absensi.js`, region asia-southeast2, waktu server Asia/Jakarta)
- `absenMasuk({lat,lng,akurasi,foto,dinas?})`: akurasi >100 → `failed-precondition` "akurasi". Hari tidak di template → `failed-precondition` "libur". Sudah masuk → `already-exists`. Di zona template / bebasLokasi → status tepat/terlambat (telat bila > mulai+toleransi; `telatMenit` dari mulai; `bebasTelat` true → tepat). Di luar zona: ada dinas tanggal itu (menunggu/disetujui) → status `dinas`; tidak ada dan `dinas` dikirim → buat dinas + absen `dinas`; tidak ada → `failed-precondition` "perlu-dinas" + jarak ke zona terdekat.
- `absenMasuk`: shift lewat tengah malam (selesai < mulai): masuk setelah 00:00 sebelum jam selesai = dokumen tanggal kemarin (telat dihitung terhadap mulai kemarin). Dinas baru untuk tanggal itu ditolak bila sudah ada dinas `ditolak` (`failed-precondition` "dinas-ditolak").
- `absenPulang({lat,lng,akurasi,foto,awal})`: dokumen hari ini atau kemarin yang sudah masuk; lewat batas (akhir hari, atau selesai+6 jam untuk shift malam) atau `pulangStatus: tidak_absen` → galat; belum masuk → galat; sebelum `selesai` dan `awal` tidak true → `failed-precondition` "pulang-awal".
- `ajukanDinas(data)`: tanggal hari ini s.d. H+7, field wajib (namaTujuan, kontakNama, kontakHp, alamat, lat, lng, kebutuhan, alasan); satu dinas aktif per tanggal per orang.
- `putuskanDinas({id,setuju,catatan})`: hanya pengurus; menolak wajib catatan; pengurus tidak memutus pengajuannya sendiri. Dinas hari H yang diajukan setelah 14.00 WIB langsung disetujui (`otomatis:true`). Ditolak saat absen dinas ada, belum pulang, dan masih jam kerja → absen `dibatalkan:true`; selain itu hanya status dinas berubah. Ditolak di hari H saat absen dinas sudah ada → absen `dibatalkan:true` + penanda di dokumen absen agar absen ulang hari itu diizinkan dengan `bebasTelat:true`.
- Terjadwal: `absenSetujuOtomatis` 14:00 tiap hari (menunggu untuk hari ini → disetujui, `otomatis:true`); `absenPengingat` tiap 30 menit (yang sudah masuk, belum pulang, sekarang = selesai atau selesai+30 menit → FCM "Jangan lupa absen pulang"); `absenTutupHari` 06:00 (hari kemarin: tidak absen pulang; hari kerja tanpa masuk → dokumen `tidak_hadir`; shift lewat tengah malam: batas selesai+6 jam). `maxInstances` kecil (kuota CPU).
- `absensiKaryawan()`: hanya pengurus; daftar akun aktif `[{uid,nama,jabatan,status,peran,dibuat}]` tanpa email. HRD tidak membaca koleksi `pengguna`.
- `absenTutupHari` juga mengubah dokumen `dibatalkan` tanpa absen ulang menjadi `tidak_hadir`. Rekap/Matriks tidak menghitung tidak hadir sebelum 2026-12-14 atau sebelum akun dibuat.
- Notifikasi FCM ke pengurus saat dinas diajukan; ke pemilik saat diputus.

## Klien
- Rute `app.html#absen` (karyawan: layar absen + Kehadiran saya) dan `#absensi` (pengurus: Hari ini, Persetujuan, Zona dan jadwal, Laporan).
- Kamera: **getUserMedia `facingMode: 'user'` (kamera depan/selfie) bawaan**, tombol ganti ke kamera belakang, pratinjau langsung, tombol ambil. Tanpa unggah dari galeri. Fallback bila getUserMedia gagal: `<input type="file" accept="image/*" capture="user">`. Foto dikompres (`public/js/gambar.js`).
- Peta: Leaflet lewat `public/js/peta-pin.js` (zona = lingkaran, titik karyawan, pilih titik dinas).
- Beranda: kartu Absen hari ini (`dashboard.js`); portal login: tombol "Absen hari ini" → setelah masuk ke `#absen`.
- Laporan PDF (Rekap/Detail/Matriks) = dokumen operasional (aksen saja, A4, `__islDok`/acuan `daily-job-pdf.js`); Excel 1 berkas 3 sheet via `excel.js`.
- Semua teks punya terjemahan EN; galat lewat toast/penanda galat otomatis; tema gelap/terang; kartu/KPI seragam.
