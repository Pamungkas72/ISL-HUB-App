# Kesepakatan: kecepatan login (opsi A, B, D)
Status: **tahap 1 – ringkasan pemahaman** (menunggu koreksi pemilik). Data acuan: `docs/audit-kecepatan.md` (1.689 dok / 1,16 MB tiap login).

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

## Belum: gambar alur (tahap 2), tabel logika (tahap 3), persetujuan (tahap 4).
