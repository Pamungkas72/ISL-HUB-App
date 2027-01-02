# Selisih aplikasi dan prototipe isian blok/layanan (2 Jan 2027)

Sumber: `public/js/formulir-lini.js`, `public/js/app-core.js`. "Belum" wajib dilengkapi sebelum prototipe menggantikan aplikasi.

## Editor bersama (semua lini)

| Fitur aplikasi | Prototipe |
|---|---|
| Customer, perihal, berlaku, alamat, NPWP, PIC | Sudah |
| Terbitkan, kirim email/WA | Contoh |
| Tambah blok, geser, ganti nama, sembunyikan | Sudah |
| Blok tambahan manual: Qty, Modal, Harga jual, Satuan, Keterangan | Belum (hanya blok dengan kolom harga) |
| Katalog layanan tersimpan (centang, simpan item, pakai referensi) | Belum |
| Simpan draf, template saya, template lini, dari rate customer, cari Master Rate | Belum |
| Bahasa dokumen ID/EN, unduh Word, pratinjau terpisah, penanda tangan/TTD dan cap, entitas penerbit | Belum |
| Harga per layanan / total project, bentuk tabel, subtotal, biaya tambahan, catatan internal, fasilitas gudang | Belum |
| Edit S&K per quotation | Belum (varian bawaan saja) |
| Riwayat status, sembunyikan/hapus draf | Belum |

## Per lini

| Lini | Fitur aplikasi | Prototipe |
|---|---|---|
| Trailer | Port berlaku; ukuran 20/40/45 ft; Head Tronton; sasis Flatbed/Lowbed/Dolly per baris; "+ Sasis lain"; multi drop Domestik dan tarifnya; S&K sasis dan multi drop; kalimat pembuka per blok | Sudah |
| Trailer | Harga referensi (tampil samar, ikut PDF, konfirmasi saat terbit), "Isi semua tujuan gudang" | Sudah (tujuan dan angka contoh) |
| Trailer | Tarif minimum per sel, atur manual/otomatis, kalkulator biaya rute | Sudah (versi ringkas: tanpa pilihan vendor, tanpa batas peran master) |
| Trailer | REPO dan Domestik tersembunyi saat awal | Belum: tampil, supaya data contoh terlihat |
| Trailer | Saran harga dari Master Rate dan tanda "usang" | Belum |
| Trailer | Tata PDF aplikasi (kolom No, port di kepala) | Beda: memakai PDF prototipe yang sudah disetujui |
| Distribusi | Tipe body per blok, skema pick up, pick up, kelas unit dan kapasitas | Sudah |
| Distribusi | Reguler/Express, TKBM, asuransi, titik drop dan tarif, asal (rute berpasangan) | Sudah |
| Distribusi | Isi rute dari template, salin harga ke bawah | Sudah (tanpa harga dari template/Master Rate) |
| Distribusi | Terapkan pembulatan/markup, hapus baris kosong, tambah tipe body baru ke katalog, S&K tipe body, tarif minimum, kalkulator, kalimat pembuka per body | Belum |
| Customs Clearance | Template Impor/Ekspor, pelabuhan, bandara, bagian Pelabuhan/Bandara, S&K per arah | Sudah |
| Customs Clearance | Batas PIB/LCL/KG, tarif LCL, fumigasi, karantina, COO dan layanan lain bawaan, kelompok dari template lini, at cost, modal, harga referensi | Belum |
| Sewa Unit | Tipe sewa, masa, asuransi, area, booking fee, S&K per tipe, Nopol/Tahun/Box/Kubikasi/Tonase/Jumlah driver, uang jalan per rute | Sudah (zona = tambah kolom) |
| Sewa Unit | Lampiran foto unit (1-6), peringatan deposit < 2x, tarif minimum | Belum |
| Gudang (Cold/Dry) | Tipe gudang (Cold/Dry, suhu), konsep sewa, satuan dan periode storage, handling dan value added bersaklar, pembayaran/deposit, lampiran foto, profil fasilitas, S&K dinamis | Belum (hanya tabel tarif) |
| Gudang PLB | Nama/kota/alamat, blok satu/dua harga, minimum, storage harian/bulanan, overtime | Sudah |
| Gudang PLB | Min luas dan masa dedicated, deposit, termin pembayaran, S&K dinamis, jadikan tarif bawaan, lampiran foto | Belum |
| Sewa Container Empty | Tipe container, harian/mingguan/bulanan, S&K LOLO | Sudah |
| Sewa Container Empty | Modal vendor, pilihan tipe/ukuran, peringatan periode | Belum |
| Open Yard | Luas disewa dan minimum, masa, pembayaran, deposit, spesifikasi lahan, Google Maps, fasilitas, galeri, citra satelit, denah, profil fasilitas | Belum (hanya tabel tarif) |
| Freight Forwarding | Internasional/Domestik, cakupan dan rute, moda, incoterm, muatan dan kemasan, kurs dan mata uang, Qty, At cost, total/subtotal, S&K FF, PDF Inggris penuh | Belum (hanya tabel tarif) |
| Depo | (tab tersembunyi, sudah disetujui) | Tidak diperiksa |
