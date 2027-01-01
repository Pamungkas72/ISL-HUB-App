# Penawaran Freight Forwarding: internasional dan domestik

Status: **disetujui dan dibangun** (31 Des 2026); pemilik sudah mencoba dan menyatakan OK (1 Jan 2027). Prototipe klik dihapus, lihat riwayat Git. Gambar: kanvas claude.ai "PDF penawaran freight forwarding, 3 opsi".

## Keputusan pemilik
- PDF: kepala, kalimat pembuka dan penutup, tanda tangan sama dengan lini lain. Hanya isi yang berubah.
- Blok info: **alur titik** (pickup, pelabuhan asal, pelabuhan tujuan, delivery); titik yang tidak ditangani **redup** dengan "Tidak termasuk", tanpa nama lokasi.
- Blok info (komentar prototipe, 31 Des 2026): satu kartu; rute di atas, Layanan, Komoditas, Berat/volume, Kontainer di bawah, sejajar 4 kolom.
- Tabel biaya: **satu tabel**, blok sebagai baris pemisah.
- Total: bisa dimatikan per penawaran, awalnya tampil; saat mati, total dan subtotal hilang.
- Isian: **form adalah rute** (HP menurun, desktop mendatar). Titik otomatis dari term, bisa diubah per titik.
- Term domestik: Door to Door, Door to Port, Port to Door, Port to Port, Pickup saja, Delivery saja.

## Keputusan saat membangun (pemilik, 31 Des 2026)
- Baris judul kolom di PDF **sama dengan bilah total** (warna #0E5A82, sudut 5px, tinggi, lebar, tanpa garis pemisah).
- Mata uang asing: kurs **wajib tercetak** di bawah total; saklar "Kurs tampil di PDF" dihapus.
- Form ringkas (opsi B): jenis, arah, moda, muatan, cakupan berupa tarik-turun; simpan/hapus baris dan blok lewat menu ⋯; keterangan muncul bila diisi.
- Baris **at cost** (menu ⋯): nama tampil di PDF dengan "At cost", tanpa nominal, tidak masuk total; S&K menambah butir penjelasannya.
- Tarif bisa diisi, diubah, ditambah, dan dihapus; bawaan = harga layanan yang sudah disetujui customer bila ada.

## Tipe muatan (komentar prototipe, 31 Des 2026; menunggu konfirmasi)
| Jika | Isian muatan | Basis tarif dan qty |
|---|---|---|
| Laut FCL | kontainer | per kontainer |
| Laut LCL | jumlah koli, berat, volume | per CBM; qty = terbesar antara CBM dan ton |
| Udara | jumlah koli, berat, volume | per KG; qty = terbesar antara KG dan CBM × 167 |
| Darat FTL (domestik) | jenis dan jumlah truk | per trip |
| Darat LTL (domestik) | jumlah koli, berat, volume | per KG; qty = terbesar antara KG dan CBM × 250 |

Darat: hanya lokasi muat dan lokasi bongkar (Door to Door).

Jenis kemasan: diketik langsung atau dipilih dari pop-up (Palet, Karton, Curah, Pcs, Koli); curah tanpa jumlah; ketikan disimpan dan muncul di pilihan berikutnya (di aplikasi: database, dipakai bersama tim).

## Tabel logika
| Jika | Maka titik ditangani (pickup, asal, tujuan, delivery) | Blok biaya |
|---|---|---|
| EXW impor; DDU/DDP impor atau ekspor | semua | A B C |
| FOB impor | asal, tujuan, delivery | A C |
| CIF impor | tujuan, delivery | C |
| EXW ekspor; CIF ekspor | pickup, asal, tujuan | A B |
| FOB ekspor | pickup, asal | B |
| Term lain yang diketik sendiri | semua | A B C |
| Door to Door | semua | A B C |
| Door to Port | pickup, asal, tujuan | A B C |
| Port to Door | asal, tujuan, delivery | A B C |
| Port to Port | asal, tujuan | A B C |
| Pickup saja / Delivery saja | pickup / delivery | B / C |

- Titik diubah manual: blok mengikuti titik. A = asal dan tujuan aktif. B = pickup aktif (ekspor dan domestik: atau asal aktif). C = delivery aktif (impor dan domestik: atau tujuan aktif).
- Blok tanpa baris bertarif tidak tampil (seperti sekarang).
- Internasional: bahasa dokumen awal English. Domestik: Indonesia. Keduanya tetap bisa diganti.
- Domestik: tanpa incoterm, kurs tetap tersedia bila ada item valas, S&K domestik sendiri (draf: tanpa bea masuk dan pajak impor), bisa diubah di template.
- Kolom tarif: tarif dari harga layanan yang disetujui customer berupa rupiah, ditulis "Rp", tidak lagi berlabel USD.
- Quotation English: tidak ada teks Indonesia (nama blok, item bawaan, S&K).
- Penawaran yang sudah terbit tidak berubah.

## Tidak termasuk
Langkah Biaya (selain yang disebut), sumber tarif, hak akses, lini lain.

## Syarat dan ketentuan bawaan (komentar prototipe, 31 Des 2026; menunggu persetujuan)
Teks lengkap ID/EN ada di fungsi `syarat()` prototipe: satu daftar berurutan (10 butir domestik, 11 internasional; urutan: tarif, cakupan, kewajiban, tanggung jawab, klaim, lalu TOP dan rekening paling bawah), termasuk reimbursement biaya pihak ketiga (THC, pelabuhan, co-loader, dan lainnya), lalu kalimat penutup baku.

Butir umum untuk **semua lini** (belum diterapkan ke template lain): PPN, TOP 30 hari, rekening Mandiri, denda 2% per bulan, reimbursement 7 hari kerja, tanpa potong tagihan, perubahan tarif, pembatalan, kerugian tidak langsung, batas waktu klaim, persetujuan.

Perlu dikonfirmasi pemilik: tarif PPN 1,1% (akuntan); batas ganti rugi mengikuti STC ALFI/ILFA 2016 (Rp10.000 per kg; Rp50 juta untuk klaim lain); batas klaim 7 hari lebih ketat dari STC; tinjauan ahli hukum sebelum dipakai.

Sumber: [STC ALFI/ILFA 2016](https://hartrodt.com/dl/AH_ID_Standard-Trading-Condition-ALFI-ILFA.pdf), [PPN freight forwarding, PMK 11/2025](https://ortax.org/PMK-11-2025-jasa-kirim-paket-dan-freight-forwarding-pakai-tarif-ppn-1-koma-1-persen), [syarat penawaran ocean freight DHL](https://www.dhl.com/content/dam/dhl/local/us/dhl-global-forwarding/documents/pdf/ocean_freight_quote_disclaimer_2013.pdf).

## Isian biaya (fleksibel, seperti quotation lain)
- Blok dan baris bawaan terisi otomatis; semuanya bisa diedit, ditambah, dan dihapus (judul blok, nama layanan, tarif, satuan, qty, keterangan). "Kembalikan bawaan" mengulang dari awal.
- Qty kosong = otomatis (berat/volume tertagih untuk Per CBM/KG, selain itu 1).
- Blok dan baris bawaan mengikuti cakupan titik; blok dan baris tambahan selalu tampil.
- Isi yang melewati halaman pindah ke lembar berikutnya; total ikut blok terakhir.
- Mata uang (internasional saja): IDR, USD, EUR, SGD, CNY, JPY, AUD, GBP, HKD per baris untuk freight dan sisi luar negeri (impor: asal; ekspor: tujuan). Sisi lokal Indonesia selalu rupiah.
- Kartu Kurs (rupiah per 1 satuan) hanya muncul bila cakupan term memakai mata uang asing (mis. impor CIF: tidak muncul).
- PDF menampilkan tarif asli (mis. USD 650), jumlah dalam rupiah, dan baris kurs (bisa dimatikan).
