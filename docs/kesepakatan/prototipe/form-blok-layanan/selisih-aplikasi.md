# Selisih aplikasi dan prototipe isian blok/layanan (2 Jan 2027)

Sumber: `public/js/formulir-lini.js`, `public/js/app-core.js`. "Belum" wajib dilengkapi sebelum prototipe menggantikan aplikasi.
Teks S&K, layanan CC, dan kamus English disalin dari aplikasi dengan `../alat/salin-app-form.py` (jalankan ulang bila aplikasi berubah). Semua harga dan nama di prototipe contoh.

## Editor bersama (semua lini)

| Fitur aplikasi | Prototipe |
|---|---|
| Customer, perihal, berlaku, alamat, NPWP, PIC | Sudah |
| Terbitkan, kirim email/WA, simpan draf, template, unduh Word, pratinjau | Contoh (tombol dan alur) |
| Tambah/geser/ganti nama/sembunyikan blok dan layanan, blok manual Qty dan harga jual | Sudah (blok manual tanpa Modal) |
| Edit S&K per quotation, penanda tangan, entitas, TTD dan cap | Sudah (TTD/cap gambar contoh; entitas hanya mengganti nama di tanda tangan, kop dan kaki tetap ISL) |
| Bahasa dokumen ID/EN | Sebagian: judul, perihal, pembuka, penutup, label, S&K PLB/FF. Belum: S&K bawaan lini lain, sebagian nama layanan, judul blok, dan isian khusus lini |
| Katalog layanan | Sederhana (simpan per blok, tambah dari daftar) |
| Dari rate customer, cari Master Rate, template lini bisnis dari Pengaturan | Belum |
| Harga total project, bentuk tabel, subtotal, biaya tambahan, catatan internal | Belum (total/subtotal hanya FF) |
| Riwayat status, sembunyikan/hapus draf, peran/hak akses | Belum |

## Per lini

| Lini | Sudah | Belum / beda |
|---|---|---|
| Trailer | Port, ukuran, Head Tronton, sasis, multi drop, REPO/Domestik tersembunyi saat awal, harga referensi, tarif minimum, saran Master Rate, kalkulator, S&K | Tarif minimum tanpa pilihan vendor dan batas peran; saran memakai angka contoh; tata PDF versi prototipe yang disetujui |
| Distribusi | Tipe body (+ baru), skema pick up, kelas dan kapasitas, layanan per baris, titik drop, template rute, salin ke bawah, isi ±%, hapus baris kosong, tarif minimum, kalkulator, S&K body (contoh), pembuka | Harga template/Master Rate; kelas per tipe body |
| Customs Clearance | Arah, pelabuhan, bandara, bagian, batas PIB/LCL/KG, seluruh layanan bawaan, at cost, biaya operasional internal, S&K per arah | Harga referensi; kelompok dari template lini; tata PDF aplikasi |
| Gudang | Cold/Dry, cool room, room, konsep, masa, satuan, periode, minimum, deposit, handling, paket kecil, pembayaran, foto, S&K dinamis | Profil fasilitas; chip satuan/periode (diisi ketik); tata PDF aplikasi |
| Gudang PLB | Blok dan harga, opsi S&K, deposit, termin, tarif bawaan, foto, S&K dinamis ID/EN | Minimum per baris mengikuti prototipe lama |
| Sewa Unit | Tipe, masa, asuransi, area, booking, spek unit, uang jalan, peringatan deposit, tarif minimum, foto | Tata PDF aplikasi; nama zona = judul kolom tambahan |
| Sewa Container Empty | Tipe/ukuran, tiga periode, modal internal, S&K LOLO | Modal vendor otomatis; peringatan periode tidak berlaku (periode = kolom) |
| Open Yard | Luas, minimum, masa, pembayaran, deposit, spesifikasi, fasilitas, foto, citra, denah | Profil fasilitas; modal dan margin internal |
| Freight Forwarding | Internasional/domestik, cakupan, rute, moda, muatan, kurs, Qty, At cost, total, S&K, English | Tarif otomatis dari harga disetujui; S&K master FF; tata PDF aplikasi |
| Depo | (tab tersembunyi, sudah disetujui) | Tidak diperiksa |
