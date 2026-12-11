# Kesepakatan: Pengaturan › Biaya sistem (pantau saldo Firebase / Google Cloud)

Status: **disepakati 11 Des 2026** ("Sepakat, bangun"). Desain **B, Grafik tren**.
Prototipe: `prototipe/biaya-sistem.html` (artifact https://claude.ai/artifact/DLXXbmxSd1QT8tn92qnSPB).
Gambar: `gambar/biaya-sistem-{hp,desktop}.png`, `gambar/biaya-sistem-{hp,dt}-{kosong,bahaya,topup-galat}.png`.

## Ringkasan
1. Tujuan: memantau biaya backend bulan berjalan dan **sisa saldo prabayar** (akun penagihan prabayar, mata uang **IDR**), lalu memberi peringatan sebelum saldo habis.
2. Akses: **master dan admin** saja (lihat, catat top up, ubah saldo awal). Peran lain tidak melihat menu, lencana, atau notifikasi; data ditolak aturan database.
3. Letak: **Pengaturan › Biaya sistem**. **Tidak tampil di Beranda** (keputusan pemilik).
4. Biaya: dari notifikasi Budget Google Cloud ke Pub/Sub, lalu ke fungsi server. Diperbarui beberapa kali sehari dengan jeda hingga ±24 jam.
5. Pemakaian per layanan: diambil dari Cloud Monitoring tiap 6 jam. Rupiah per layanan adalah **porsi perkiraan** dari total resmi Google, ditandai "perkiraan".
6. Saldo: Google tidak punya API saldo prabayar, jadi saldo dicatat di aplikasi:
   - admin mengisi **saldo awal** sekali dan mencatat **tiap top up** (tanggal, nominal, bukti opsional);
   - sisa = saldo awal + top up − biaya sejak saldo awal.
7. Peringatan dikirim lewat **lonceng**, **push HP**, **email**, dan **lencana "!"** di menu Pengaturan dan baris Biaya sistem.
8. Tidak termasuk:
   - pembayaran/top up dari aplikasi (tetap di Console);
   - membaca saldo langsung dari Google;
   - mengubah paket atau batas;
   - project lain;
   - kartu atau banner di Beranda.

## Tampilan (desain B)
- Halaman berisi, berurutan:
  1. kartu judul;
  2. banner status (Aman hijau / Waspada oranye / Bahaya merah);
  3. 4 kartu angka: Sisa saldo, Perkiraan habis (hari), Biaya bulan ini, Rata-rata/hari (7 hari);
  4. grafik saldo 6 minggu dengan garis putus-putus proyeksi ke titik habis, penanda top up, dan tombol **+ Catat top up**;
  5. tabel Pemakaian per layanan (Firestore, Cloud Functions, Storage, Hosting, Lainnya, Total);
  6. Riwayat top up (berdampingan dengan tabel di desktop) dengan tombol **Ubah saldo awal**;
  7. baris waktu pembaruan data.
- HP: kartu angka 2×2. Kolom Pemakaian pindah ke bawah nama layanan. Dialog muncul sebagai lembar bawah.
- Keadaan khusus:
  - **Belum diatur**: kosong + tombol "Isi saldo awal"; pemakaian tetap tampil.
  - **Data Google terlambat** (>48 jam): banner oranye, angka tetap tampil.
- Dialog **Catat top up**: tanggal, nominal (Rp, min 10.000), foto/PDF bukti (opsional). **Saldo awal**: nominal dan tanggal.
- Kartu angka mengikuti aturan seragam dan animasi angka (`data-animasi-angka`). Galat memakai penanda `galat-otomatis`. Teks punya terjemahan EN. Tema gelap/terang memakai variabel tema.

## Tabel logika
| Jika … | Maka … |
|---|---|
| Master atau admin | Menu Biaya sistem tampil; boleh catat top up dan ubah saldo awal |
| Peran lain | Menu tidak ada, tanpa notifikasi; `#pengaturan/biaya` kembali ke bagian pertama; rules menolak baca |
| Saldo awal belum diisi | Keadaan kosong + "Isi saldo awal"; tidak ada status/peringatan saldo |
| Sisa saldo | saldo awal + Σ top up − biaya sejak saldo awal disimpan |
| Biaya harian | Selisih biaya kumulatif bulan berjalan dari Budget; ganti bulan → mulai 0 |
| Perkiraan habis (hari) | sisa ÷ rata-rata biaya harian 7 hari terakhir (bila rata-rata 0 → "> 90 hari") |
| ≥ 14 hari dan sisa ≥ 10% acuan | **Aman** |
| < 14 hari | **Waspada** |
| < 7 hari atau sisa < 10% acuan (acuan = top up terakhir, atau saldo awal bila belum ada top up) | **Bahaya** |
| Status naik | Lonceng + push + email ke semua master dan admin, sekali per perubahan |
| Selama Bahaya | Diulang tiap hari pukul 08.00 WIB |
| Kembali Aman setelah top up | Satu notifikasi "Saldo kembali aman"; lencana hilang |
| Nominal top up kosong/< Rp 10.000 | Galat di bawah kolom, tidak tersimpan |
| Data Budget tidak masuk > 48 jam | Banner "Data Google terlambat" + tanggal pembaruan terakhir |
| Ubah saldo awal | Sisa dihitung ulang dari titik itu; tercatat siapa dan kapan |

## Rancangan teknis (acuan pembangun)
**Data (Firestore)**: semua ditulis server. Baca hanya master/admin, tulis klien ditolak.
- `biaya_sistem/ringkas`: `{ saldoAwal, saldoAwalTgl, saldoAwalOleh, totalTopup, biayaSejakAwal, sisa, rataHarian, hariHabis, tglHabis, status: 'kosong'|'aman'|'waspada'|'bahaya', acuan, biayaBulan, bulan, mataUang, budgetDiterima, pemakaian: {firestore:{baca,tulis,hapus}, fungsi:{panggilan}, storage:{gb}, hosting:{gb}}, porsi: {firestore,fungsi,storage,hosting,lainnya}, pemakaianDiperbarui, statusTerkirim, statusTerkirimPada }`
- `biaya_sistem/kumulatif`: `{ bulan, biayaBulanTerakhir, total }`. `total` adalah penghitung biaya global yang tidak pernah di-reset; dipakai untuk delta.
- `biaya_harian/{YYYY-MM-DD}`: `{ total }` (nilai `total` di akhir hari). Rata 7 hari = (total hari ini − total 7 hari lalu) / 7. Saldo per hari untuk grafik dihitung dari koleksi ini + top up.
- `biaya_topup/{id}`: `{ tgl, nominal, bukti?, oleh, olehNama, dibuat }`. Riwayat ubah saldo awal ada di `biaya_log/{id}`.

**Fungsi** (`functions/biaya.js` + logika murni `functions/biaya-inti.js`; region asia-southeast2, `maxInstances` kecil):
- `biayaBudget`: `onMessagePublished` topik **`biaya-budget`**. Payload Budget: `costAmount`, `costIntervalStart`, `currencyCode`.
  - Delta = costAmount − biayaBulanTerakhir (bulan sama; delta < 0 dianggap 0), atau costAmount bila bulan baru.
  - Tambah ke `total` dan `biayaSejakAwal`, tulis `biaya_harian/{hari WIB}`, hitung ulang status, beri tahu bila status naik.
- `biayaPemakaian`: `onSchedule` tiap 6 jam. Membaca Cloud Monitoring REST (token dari kredensial admin) untuk bulan berjalan:
  - Firestore `document/{read,write,delete}_count`;
  - Cloud Run `request_count` (fungsi v2);
  - Storage `storage/total_bytes`;
  - transfer Hosting bila metriknya tersedia; bila galat, dilewati tanpa gagal total.

  Porsi rupiah = total biaya bulan × bobot harga perkiraan per layanan.
- `biayaCekHarian`: `onSchedule` 08.00 WIB. Hitung ulang status dan kirim ulang selama Bahaya.
- Callable (wajib master/admin, dicek di server):
  - `biayaAturSaldo({nominal, tgl})`: set saldo awal, `biayaSejakAwal = 0`, `totalTopup = 0`; top up sebelum tanggal itu tidak dihitung.
  - `biayaCatatTopup({tgl, nominal, bukti?})`: validasi nominal ≥ 10.000; bukti harus path `biaya_topup/{uid}/...` milik pemanggil.
- Penerima: master (`EMAIL_MASTER`) + `pengguna` dengan `peran=='admin'` dan `status=='aktif'`.
- **Lonceng** dihitung di klien (`public/js/notifikasi.js` `kumpulkan()`), jadi server tidak menulis item. Klien master/admin membaca `biaya_sistem/ringkas` lalu menambah item `{id:'biaya', level: bahaya|warn, judul, ket, tujuan}` bila status waspada/bahaya, atau info "kembali aman" selama 24 jam setelah status turun.
- **Push** lewat `sendEachForMulticast` ke token penerima di `absensi_token` dan `dj_token` (gabung, buang duplikat; token mati dihapus seperti pola `absensi.js`).
- **Email** langsung lewat Resend memakai secret `RESEND_API_KEY` yang sudah ada (bukan antrean `dj_email`, yang khusus customer). Subjek `[ISL Hub] Saldo Google Cloud: <status>`, isi teks ringkas + tautan aplikasi.
- Status terakhir yang sudah diberitahukan disimpan di `statusTerkirim` dan `statusTerkirimPada` supaya tidak dobel.

**Klien**: `public/js/biaya-sistem.js` (+ css di `tambahan.css` atau `biaya-sistem.css`):
- bagian `biaya` di BAG `pengaturan.js` (hanya `S.kelola`);
- entri cari pengaturan (#196);
- lencana "!" di menu Pengaturan (nav) untuk master/admin saat status waspada/bahaya;
- grafik SVG mengikuti lebar (ResizeObserver).

**Storage rules**: `biaya_topup/{uid}/{file}`. Tulis oleh master/admin pemilik uid; jpg/png/webp/pdf ≤ 5 MB; tidak boleh ditimpa.

## Tugas pemilik (setelah deploy)
1. Console › Billing › Budgets & alerts › Create budget:
   - cakupan project ISL Hub, jumlah = perkiraan biaya bulanan;
   - centang "Connect a Pub/Sub topic to this budget" → pilih topik `biaya-budget` (dibuat otomatis saat deploy).
2. Isi saldo awal di Pengaturan › Biaya sistem.
