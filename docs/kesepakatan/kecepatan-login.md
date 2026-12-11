# Kesepakatan: kecepatan login (opsi A, B, D)
Status: **disetujui pemilik 10 Des 2026 ("Sepakat, bangun")**. Bangun A → D → B, satu PR per opsi.

## Ringkasan pemahaman
1. **Tujuan**: login → Beranda terasa instan; buka ulang aplikasi tidak mengunduh ulang data yang tidak berubah.
2. **Pengguna**: semua akun (master, admin, sales, Daily Job). Paling terasa di HP dengan sinyal lemah.
3. **A – Beranda tidak menunggu**: setelah login, Beranda langsung tampil (pemberitahuan, Daily Job, pintasan). Kartu omzet/order/quotation aktif tampil kerangka (skeleton) lalu terisi saat data Quotation tiba. Data Master Rate + Quotation tetap dimuat **di latar** segera setelah Beranda tampil, bukan menunggu menu dibuka.
4. **A – buka menu sebelum data siap**: Quotation, Customer, Master Rate, Performa, Laporan menampilkan kerangka + "Memuat data…" sampai siap; simpan tetap diblokir sampai data server tiba (aturan `__islSegar` yang ada).
5. **B – cache persisten Firestore**: salinan data disimpan di perangkat (IndexedDB SDK Firestore). Buka berikutnya hanya mengunduh dokumen yang `diperbaruiPada`/`diubahPada` > waktu sinkron terakhir. Dokumen terhapus dideteksi lewat penanda hapus (tombstone) atau cek jumlah.
6. **B – syarat data**: semua koleksi login wajib punya waktu ubah dari server di setiap tulis. Kini `cu_customers` belum punya field waktu ubah → perlu ditambah + isi awal (migrasi).
7. **D – diubah dari usulan awal**: semua quotation < 12 bulan, jadi batas 12 bulan belum berdampak. Beban nyata ada di **isi** quotation (±19 KB/dok: `dokumenModel`, `baris`, `tncCc`). Usulan: daftar memuat **ringkasan** quotation saja; isi lengkap dimuat saat quotation dibuka/dicetak. Batas 12 bulan tetap dipasang untuk masa depan.
8. **Keamanan**: cache di perangkat mengikuti hak akses akun; keluar akun = cache dihapus (modal tarif hanya tersimpan di perangkat master).
9. **Tidak termasuk**: opsi C (bundle/minify), perubahan tampilan Beranda selain kerangka pemuatan, Daily Job/Legal (sudah dimuat sesuai kebutuhan), sesi tetap login setelah jendela ditutup (`browserSessionPersistence`) — keputusan terpisah.
10. **Urutan bangun usulan**: A → D → B (B paling besar, butuh migrasi).


## Keputusan (10 Des 2026)
- Ringkasan tahap 1 **sesuai**.
- D = **ringkasan quotation di daftar + isi lengkap saat dibuka/dicetak + batas 12 bulan** untuk masa depan.
- Urutan bangun **A → D → B**.
- Tahap 4: gambar alur + tabel logika **disetujui** ("Sepakat, bangun").

## Gambar alur (tahap 2)
`gambar/login-<n>-*-{hp,desktop}.png` (+ `-hp-en.png` untuk teks baru): 1 Beranda memuat · 2 Beranda siap · 3 Quotation memuat · 4 Quotation gagal · 5 buka quotation (isi memuat) · 6 quotation > 12 bulan · 7 banner sinkron.

## Tabel logika (tahap 3)
| Jika … | Maka … |
|---|---|
| Login berhasil | Beranda langsung tampil; pemberitahuan + Daily Job dari datanya sendiri; kartu omzet/order/quotation = kerangka |
| Data Quotation tiba | Kartu Beranda terisi (angka berhitung dari 0, `animasi-progres.js`) |
| Menu Quotation/Customer/Master Rate/Performa/Laporan dibuka sebelum data siap | Kerangka + "Memuat data…"; FAB nonaktif; simpan diblokir (`__islSegar`) |
| Data gagal dimuat (timeout 20 dtk / jaringan) | Pesan galat `role="alert"` + "Coba lagi" (hilang 30 dtk, `galat-otomatis.js`); halaman lain tetap jalan |
| Akun sales/lihat | Sama; kartu margin tetap tersembunyi (aturan yang ada); `master_modal` tidak dibaca/disimpan |
| Daftar quotation | Hanya dokumen ringkasan (`qt_ringkas`: id, nomor, judul, customer, status, total, tanggal, log status) |
| Quotation dibuka / dicetak / diduplikat / direvisi | Isi lengkap (`qt_quotations`) dibaca saat itu, sekali per sesi per quotation |
| Quotation dibuat/diubah | Isi lengkap + ringkasan ditulis dalam satu batch (ringkasan selalu sinkron) |
| Quotation `tanggalTerbit`/`dibuat` > 12 bulan | Tidak dimuat saat login; tombol "Tampilkan quotation lebih dari 12 bulan" atau pencarian memuatnya |
| Beranda/Performa/Laporan menghitung omzet | Dari ringkasan (baris ringkas: lini, nilai, margin) + `qt_orders`; tanpa isi lengkap |
| Buka ulang aplikasi (B) | Data dari cache perangkat; server hanya mengirim dokumen dengan waktu ubah > sinkron terakhir |
| Dokumen dihapus di server (B) | ~~Penanda hapus~~ → **cek jumlah per koleksi** (keputusan pemilik 11 Des 2026): jumlah di perangkat ≠ server → koleksi itu dibaca ulang penuh |
| Keluar akun | Cache perangkat dihapus |
| Dokumen lama tanpa penanda waktu (B) | Tanpa migrasi: sudah ada di salinan dari baca penuh; tulis berikutnya mengisi penanda |

Catatan teknis D: SDK Firestore web tidak bisa membaca sebagian field, jadi ringkasan perlu **koleksi terpisah `qt_ringkas`** (aturan akses sama dengan `qt_quotations`; diisi sekali dari 25 quotation yang ada). Perkiraan muatan login turun ±473 KB → ±40 KB untuk quotation.

## Rancangan teknis D (11 Des 2026, setelah pemetaan kode)
- **Bentuk `qt_ringkas/{id}`** = dokumen `qt_quotations` tanpa `dokumenModel`, `tncCc`, `tncDiperiksa`, `formLini`, `_dok`, `_dokFinal`; `baris` diganti baris ramping (urutan/indeks sama: `liniKey, liniNama, item, jual, qty, satuan, jenis`); tambahan `adaDokumenModel`, `jumlahBaris`, `urutTgl` (tanggalTerbit‖dikirim‖dibuat, ISO). Modal tidak pernah ada (sudah dipisah ke `qt_quotations_modal`; master menyuntik modal ke ringkas lewat jalur indeks yang sama).
- **Penulisan**: (1) klien menulis ringkas di batch yang sama dengan quotation (`hitungPerubahan`), hapus ikut hapus; (2) **Cloud Function `cerminRingkasQt`** (onDocumentWritten `qt_quotations`) sebagai cadangan untuk penulis di luar `tulis()` (`pembersihan-qt.js`) dan tab lama yang terbuka saat deploy. Fungsi turunan satu sumber: `functions/qt-ringkas.js` + salinan klien `public/js/qt-ringkas.js`, dijaga uji kesamaan.
- **Pengaman data**: quotation di memori bertanda `_ringkas` **tidak boleh ditulis** (`tulis()` menolak); setiap aksi ubah/buka/cetak/duplikat/revisi memanggil `Repo.muatLengkap(id)` dulu, lalu baseline `terakhir` diganti dokumen lengkap supaya diff hanya menulis perubahan nyata.
- **Cadangan bila ringkas belum siap**: baca `qt_ringkas` ditolak/gagal, atau jumlahnya ≠ hitungan `qt_quotations` (`getCountFromServer`, murah) → baca penuh `qt_quotations` seperti sekarang.
- **12 bulan**: login memuat ringkas `urutTgl >= 12 bulan lalu` (sales + `pemilikUid` → indeks komposit di `firestore.indexes.json`; indeks belum ada → tanpa saringan tanggal). Tombol "Tampilkan quotation lebih dari 12 bulan" dan pencarian memuat sisanya.
- **Lonceng** (`notifikasi.js`, `muatSemua hanyaBaca`) ikut membaca ringkas.
- **Aturan**: `qt_ringkas` baca = aturan baca `qt_quotations`; tulis klien hanya bila `getAfter(qt_quotations/id)` sah untuk akun itu; uji di `tests/rules/aturan.test.mjs`. Cadangan (`cadangan.js`) tidak menyimpan ringkas (turunan).
- **Isi awal**: `scripts/isi-qt-ringkas.js` (admin SDK) dijalankan sesi sebelum merge dan sekali lagi setelah deploy.

## Progres (11 Des 2026)
- **A** selesai (#179). **D** selesai (#184) + isi awal lewat fungsi `isiRingkasQt` (dipanggil otomatis klien master/admin bila jumlah ringkas ≠ quotation; kunci service account sesi hanya bisa baca).
- Catatan peninjau (tidak memblokir): batch sales > ±19 quotation sekaligus bisa kena batas akses dokumen aturan; quotation lama bisa hilang dari daftar (bukan dari server) setelah simpan gagal sampai muat ulang; cadangan lokal master kini hanya memuat quotation yang sudah dibuka (cadangan server tetap lengkap).
- Berikutnya: **B** (cache persisten + sinkron dokumen berubah).

## Rancangan teknis B (11 Des 2026; keputusan pemilik: cek jumlah, umur salinan 7 hari)
- **Penanda**: field seragam `diubahServer = serverTimestamp()` di SEMUA jalur tulis koleksi login: app-store `terapkanKeServer` (semua Fase 2 + `*_modal` + `qt_ringkas`), db-firebase (`cap()`, `simpanMarkupLini`, `pisahkanModal`, `simpanHargaStandar`, master_modal), `pembersihan-qt.js`, pemulihan `cadangan.js`, functions (vendor trigger, qt_ringkas). Aturan: `harga_standar` dan `cu_customers` (cabang sales) mengizinkan `diubahServer`.
- **verifikasiServer** mengabaikan `diubahServer`; baseline `terakhir` tidak menganggapnya perubahan.
- **Buka ulang**: tampil dari salinan → per koleksi kueri `diubahServer > terakhirSinkron` (Timestamp server tertinggi yang pernah dilihat, disimpan terpisah dari salinan) + `getCountFromServer` paralel → gabung → jumlah beda → baca penuh koleksi itu. Sales memakai saringan pemilik yang sama.
- **Salinan** > 7 hari, versi format beda, atau gagal delta → baca penuh seperti sekarang. Satu kunci salinan (`app:`) dipakai juga Master Rate. Keluar akun = salinan dihapus (sudah).
- Koleksi tanpa penanda di kode (`depo_lokasi`, `warehouse_fasilitas` hanya-baca; `trucking_trailer_zona`, `distribusi_kecil_lokasi` hanya-buat): ikut cek jumlah; buat baru menyertakan penanda.

- **B** selesai dan ter-deploy (PR #192, 11 Des 2026): sinkron delta `diubahServer` + cek jumlah per koleksi, salinan 7 hari, masa transisi baca penuh s/d 14 Des 2026, nilai penanda dikunci `request.time` di aturan. qt_ringkas produksi masih 0: terisi saat master/admin login berikutnya.
