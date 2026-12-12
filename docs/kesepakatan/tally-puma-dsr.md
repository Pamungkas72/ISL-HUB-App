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

## Struktur file SPM Puma (contoh diterima 7 Des 2026, data asli tidak disimpan di repo)
- **Raw Data**: kepala SPM (No. kendaraan, driver, jenis truk, transporter, telepon) dan tabel per DN: No, Type, DN Number, ShiptoCompany, ShiptoCity, Address, Qty Pcs, Qty Karton, Qty Palet, Qty CBM, PLD (tanggal muat), PLT (jam muat), No SPM, RDD (tanggal kirim diminta), Remark.
- **List Case ID**: per DN (OrderRefNo) daftar Case ID/DropID karton (format `IDB2B…-R`) dan qty pcs. **Case ID = barcode karton yang dipindai.**
- Sheet lain (Summary DN, Master_Orca, Lembar1, Sheet3/ZLM) tidak dipakai sebagai sumber; kode ZLM diabaikan.
- **Pilih sheet otomatis** (komentar prototipe, 12 Des 2026): file berisi banyak sheet tetap bisa diimpor. Sistem memilih Raw Data dan List Case ID dari **judul kolom** (DN Number/Qty Karton/PLD; OrderRefNo/Case ID), bukan nama atau urutan sheet; sheet lain ditampilkan "Diabaikan". Bila kolom wajib tidak ditemukan, Ops memilih sheet sendiri.
- **Arsip file SPM** (komentar prototipe, 12 Des 2026): setiap file SPM yang diimpor disimpan utuh (file asli, SPM, jumlah DN/karton, waktu, pengimpor), termasuk versi yang diganti (status Aktif/Diganti/Selesai), untuk pengumpulan data dan bukti. File asli bisa diunduh ulang.

## Pemeriksaan otomatis (permintaan pemilik)
Masalah lapangan: Raw Data kadang sudah diperbarui sementara List Case ID masih versi lama, sehingga harus meminta ulang atau konfirmasi. Sistem wajib mendeteksi:
- **Saat impor**: jumlah Case ID per DN ≠ Qty Karton di Raw Data; DN di Raw Data tanpa Case ID; Case ID untuk DN yang tidak ada di Raw Data (tanda list lama); Case ID dobel di dalam list; Case ID yang **sudah pernah dikirim** (ada di SPM/tally sebelumnya).
- **Saat pindai**: Case ID tidak ada di SPM hari itu (salah jadwal/tidak sesuai), sudah dipindai (dobel), sudah dimuat ke mobil lain, atau sudah terkirim di pengiriman sebelumnya.
- **Akhir muat**: Case ID di SPM yang tidak ditemukan di lapangan (kurang) masuk DSR.

## Label karton Puma (foto diterima 7 Des 2026)
- Satu label memuat beberapa barcode: barcode artikel/SKU per baris barang, dan **barcode Case ID** (`Case ID: IDB2B…-R`) di bagian bawah, disertai urutan karton dalam DN (mis. `17/22`).
- Pemindaian **hanya menerima pola Case ID** (`IDB2B` + angka + `-R`). Barcode lain ditolak dengan pesan "Bukan Case ID, pindai barcode di bawah tulisan Case ID".
- Urutan `x/y` dipakai sebagai cek silang jumlah karton per DN (y = Qty Karton).

## Satu SPM, beberapa mobil
- Kapasitas bawaan (karton): **Tronton 420, Fuso 320, CDD 100, CDE 50**; dapat diatur.
- Tiap mobil punya tally dan SJ sendiri; DSR merekap semua mobil per SPM beserta sisa yang belum dimuat.

## Menunggu dari pemilik
- Format DSR yang biasa diterima Puma, bila ada.

## Keputusan DSR (7 Des 2026)
- **Desain C**:
  - Hal 1: info SPM, **resume per mobil** (kartu: nopol, jenis·driver, karton dimuat/SPM, DN, jam muat, selisih), tabel rekap per mobil + total, pengecualian, TTD Checker · Admin gudang · Ops ISL.
  - Hal berikutnya: **Lampiran hasil pindai** per mobil, dikelompokkan per DN; tiap kotak = 1 karton (7 digit akhir Case ID + **nomor urut pindai**, tanpa jam); karton kurang ditandai merah. Lampiran menjadi bukti kerja lapangan.
- **Input hasil pindai**: **impor Excel** dari scanner lapangan **dan** pindai langsung di aplikasi HP. Keduanya divalidasi dengan aturan yang sama. Kepala lampiran mencatat sumber data (impor Excel: tanggal, jam, dan pengimpor; atau aplikasi HP).
- Dikirim ke Puma sebagai PDF; Excel data mentah hasil pindai bila diminta.

## Tally sheet umum default (7 Des 2026)
Desain H2 dipilih pemilik setelah A–F dan dua tafsir tabel ditolak. Pola mengikuti form tally stuffing/unloading gudang.
- **Header (selalu tampil, trailer maupun distribusi):** Tanggal, Customer, Lokasi muat, No. mobil, Jenis unit, Driver, Checker, No. kontainer, No. seal, Jam muat (mulai – selesai). Ref. job tidak di header (cukup di QR).
- **Satuan ditulis sekali di atas tabel:** Satuan handling (palet / drum / …) dan Satuan isi (karton / pcs / …), diisi checker sesuai barang di lapangan.
- **Tabel:** Urutan · Deskripsi / kode barang · Kemasan · Jumlah isi · Kondisi B/R · Ket. Satu baris = satu kemasan handling (palet/drum) yang naik; sel diisi angka. Baris Total: "__ kemasan" + total isi. 24 baris per lembar.
- Palet = satuan handling (pergerakan muat/bongkar), bukan satuan isi. Kolom isi ctn/palet, ctn lepas, dan coret per 5 tidak dipakai.
- **TTD:** Checker · Driver · Security · SPV gudang.
- Entitas ISL/LPCL mengganti kop/kaki; dokumen operasional (tanpa kop penuh, hanya aksen). Nomor `ENTITAS/TS/YYMM/urut`.
- **Tata letak (revisi 7 Des 2026):** isian header "Label : ……" bertitik dua kolom (Jam muat "…… s/d ……"); judul kolom dan Urutan rata tengah; lebar kolom Urutan 7%, Deskripsi 28%, Kemasan 12%, Jumlah isi 11%, Kondisi 12%, Ket. 30%; 4 kotak TTD sama besar berisi area TTD & cap, "(……)" nama jelas, dan Jam.
