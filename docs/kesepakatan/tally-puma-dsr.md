# Kesepakatan (draf): Tally sheet + DSR Puma (7 Des 2026)

Status: **tahap 1 disetujui (ringkasan)**. Berikutnya: gambar alur HP + desktop dan prototipe klik. Belum boleh dibangun.

## Ringkasan
1. Tujuan: checker mencatat barang yang naik ke mobil saat muat sebagai bukti jumlah sesuai perintah muat.
2. **Tally sheet umum** (Trailer dan Distribusi): template kosong yang dicetak dan diisi tangan di lapangan. Entitas ISL/LPCL dipilih saat cetak. Data job terisi bila dicetak dari detail pengiriman.
3. Pengguna: checker di lapangan; Ops/Admin Tracking mencetak dan memasukkan hasil.
4. **Proyek Puma**:
   - H-1 Puma mengirim **SPM** (surat perintah muat) berupa **Excel/CSV** berisi **DN** (nomor delivery ke customer) dan **daftar kode karton** per DN. Tiap karton sepatu punya kode dan barcode sendiri (revisi pemilik, 7 Des 2026).
   - Admin mengimpor SPM (kolom dipetakan sekali, disimpan), lalu sistem membuat tally Puma.
   - Saat muat, checker memindai **barcode karton** saja (DN diketahui dari SPM); sistem mencocokkan per karton dan merekap per DN (**kamera HP dan scanner barcode**, ketik manual tetap bisa). Status: cocok, belum dipindai (kurang), tidak ada di SPM, dan dobel.
   - Hasilnya menjadi **DSR (Daily Shipment Report)** yang dikirim ke Puma dalam bentuk **PDF**. **Excel** berisi data mentah hasil pindai tersedia bila Puma memintanya. Semua disimpan di arsip job.
5. Dokumen tally dan DSR bersifat operasional: tanpa kop, memakai aksen.
6. Tidak termasuk: pemeriksaan isi atau ukuran sepatu, stok gudang, dan penagihan.

## Menunggu dari pemilik
- Contoh file SPM Puma (kolom DN dan kode karton) dan foto label karton (format barcode).
- Format DSR yang biasa diterima Puma, bila ada.
