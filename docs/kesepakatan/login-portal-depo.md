# Kesepakatan: login dan portal DEPO ISL

Disepakati Ega pada 17 Des 2026 (pop-up "Sepakat, bangun tahap 1"). Bila perlu menyimpang saat membangun: berhenti dan tanya.

## Tujuan dan peran
- **Satu link portal** milik ISL HUB (dipakai tim marketing BD). Di halaman itu ada chip **ISL HUB** dan **DEPO ISL**; memilih chip menampilkan form login aplikasi yang dipilih. Desain sama dengan ISL HUB (panel kaca, chip, foto pelabuhan 2,5D, terang/gelap, ID/EN).
- Chip modul lain (**Modul 3, 4, 5**) ditampilkan sebagai "segera hadir" (kosong, hanya keterangan) untuk modul yang dibuat kemudian; chip ini juga ada di portal ISL HUB.
- Satu chip **DEPO ISL** menaungi semua lokasi depo. Saat ini hanya **Lapangan HLC** (absen terpusat di sana); kantor operasi lain mungkin menyusul. Data diberi penanda `depoId` (nilai awal `hlc`); pembatasan akun per lokasi dibangun saat lokasi kedua ada. Tidak ada pilihan lokasi di layar login.
- Pengguna: Pemilik, Admin Pusat, Kepala Depo, Admin Depo, Krani (staf), dan customer. Satu form untuk semua; sesudah login diarahkan sesuai peran.
- Customer boleh **meminta akun** dari halaman login; akun aktif hanya setelah **Admin Pusat atau Kepala Depo** menyetujui dan menautkannya ke data customer/forwarder.

## Cara kerja lintas aplikasi
Aplikasi depo (proyek Firebase `depo-isl-1`) dan ISL HUB dua proyek dan dua alamat web: sesi login tidak terbawa. Serah-terima aman:
1. Portal memeriksa email dan kata sandi ke Firebase depo.
2. Fungsi `buatKodeMasuk` menerbitkan **kode sekali pakai** (acak 256 bit, hanya hash tersimpan, berlaku 60 detik).
3. Pengguna dipindah ke `/serah-terima` pada aplikasi depo (kode di fragmen URL, tidak masuk log server); fungsi `tukarKodeMasuk` menukarnya dengan custom token lalu masuk.
Tahap 1 (repo DEPO): halaman login depo di alamat depo sendiri, penerima serah-terima, kedua fungsi, `mintaAkun`. Tahap 2 (repo ISL HUB, sesi terpisah): chip DEPO ISL di portal. Serah terima: `docs/kesepakatan/serah-terima-isl-hub-chip-depo.md`.

## Tabel logika
| Jika | Maka |
|---|---|
| Email dan kata sandi benar, `users/{uid}.aktif == true` | Masuk, diarahkan sesuai peran |
| Akun nonaktif atau tanpa profil `users` | Ditolak ("Akun belum aktif, hubungi admin"), sesi ditutup |
| Kata sandi salah | Pesan umum; pembatasan oleh Firebase Auth |
| Kode serah-terima kedaluwarsa, sudah dipakai, atau salah | Ditolak, kembali ke login |
| Customer mengirim "Minta akun" | Tersimpan `menunggu` di `permintaanAkun`, tanpa akun; satu permintaan menunggu per email; dibatasi per IP |
| Admin Pusat/Kepala Depo | Satu-satunya yang membaca permintaan akun (persetujuan dibangun setelah penyedia email dipilih, #38) |
| Peran lain atau customer | Tidak membaca permintaan akun |

## Yang tidak termasuk (tahap 1)
Tombol absen, biometrik, dasbor tiap peran, penerimaan krani, persetujuan permintaan akun (butuh pengiriman email), email rekap, App Check.

## Keamanan
- Tanpa kunci rahasia di repo; konfigurasi web diambil dari `/__/firebase/init.json` (Hosting).
- CSP tanpa `unsafe-inline` untuk skrip, tanpa atribut `on*`.
- Kode serah-terima: 256 bit acak, hash SHA-256 di Firestore (hanya server), sekali pakai, 60 detik; akun diperiksa aktif ulang saat penukaran.
- CORS fungsi hanya untuk alamat depo dan alamat portal yang didaftarkan (`ASAL_PORTAL`).
