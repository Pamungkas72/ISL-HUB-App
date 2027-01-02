# Template rute Distribusi (isian cepat per klaster)

Status: **belum dibangun**. Dibangun bersama quotation Distribusi. **Ingatkan pemilik** saat mulai membangun.

## Permintaan pemilik (2 Jan 2027)
- Tombol "Isi rute dari template" memilih klaster; pick up selalu Jakarta.
- Klaster: Jabodetabek, Jawa Barat, Jawa Tengah, Jawa Timur, Bali. Nama klaster jadi nama template.
- Tiap template berisi tujuan beserta tarif per kelas armada.
- Template diatur di Pengaturan.
- Yang boleh mengubah template: **admin dan master** (jawaban pemilik 2 Jan 2027); akun lain hanya memakai.
- Bila template klaster belum diisi, sistem mengarahkan pengguna untuk mengisinya.

## Belum diputuskan (tanyakan sebelum membangun)

- Daftar tujuan dan tarif asli tiap klaster (diisi lewat aplikasi, **tidak** disimpan di repo).

## Dihapus dari Distribusi saat dibangun (2 Jan 2027)
- Tombol "Isi kolom dari kolom lain ±%".
- "Tampilkan internal" dan kalkulator biaya rute (**hanya Distribusi**, jawaban pemilik 2 Jan 2027; lini lain tetap).
- Tombol "Salin harga ke bawah".

## Ditambahkan ke Distribusi saat dibangun (2 Jan 2027)
- Mode pilih baris: Pilih semua, lalu duplikat atau hapus massal (bisa diurungkan).
- Skema "berpasangan": Asal di atas, Tujuan di bawahnya, dalam satu kotak per baris (bukan di panel samping).
- Kartu "Unit kendaraan" bisa dilipat; di HP bawaan tertutup, judulnya menampilkan kelas terpilih.
- Kolom bawaan: CDE, CDD, Fuso, Tronton (2 Jan 2027). Tarif bawaan asli belum diberikan pemilik.
- Kapasitas Tronton: 12 ton · 55 cbm (jawaban pemilik 2 Jan 2027); ringkasan kapasitas tampil saat terlipat.

- HP: kotak centang tersembunyi; muncul setelah baris ditahan sebentar (Distribusi dan Trailer).
- Tombol "Pratinjau" di kartu Dokumen dihapus di Distribusi dan Trailer (diganti tombol "Lihat PDF").
- Kapasitas armada memuat varian long walau kelasnya belum dipakai; CDE Long 12 cbm, CDD Long 22 cbm (pemilik, 2 Jan 2027). Aplikasi masih 14 cbm untuk CDE Long: samakan saat dibangun.
- PDF dengan 5 kelas atau lebih: tabel dirapatkan (angka satu baris, "Rp" pindah ke kepala blok, kapasitas dua baris); 7 kelas muat di A4.
- PDF: rute berpasangan menampilkan asal di atas tujuan, judul kolom "Rute"; multi drop lebih dari 6 titik masuk lampiran "Rute A"; Express/TKBM/Asuransi di baris sendiri.
- PDF: Express/TKBM/Asuransi/drop/catatan tampil di kolom tujuan (sampai 4 kelas); 5 kelas atau lebih pindah ke daftar bernomor di bawah tabel.
