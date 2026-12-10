# Kesepakatan: kecepatan login (opsi A, B, D)
Status: **tahap 2–3** (ringkasan disetujui 10 Des 2026; gambar + tabel logika menunggu persetujuan). Data acuan: `docs/audit-kecepatan.md` (1.689 dok / 1,16 MB tiap login).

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
| Dokumen dihapus di server (B) | Penanda hapus (`dihapus: true` + waktu) → dibuang dari cache; dokumen fisik dihapus setelah 30 hari |
| Keluar akun | Cache perangkat dihapus |
| `cu_customers` tanpa waktu ubah | Migrasi sekali: isi `diubahPada` = sekarang; semua tulis berikutnya wajib mengisi |

Catatan teknis D: SDK Firestore web tidak bisa membaca sebagian field, jadi ringkasan perlu **koleksi terpisah `qt_ringkas`** (aturan akses sama dengan `qt_quotations`; diisi sekali dari 25 quotation yang ada). Perkiraan muatan login turun ±473 KB → ±40 KB untuk quotation.
