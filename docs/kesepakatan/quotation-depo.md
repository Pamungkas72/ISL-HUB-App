# Quotation Depo Container (versi prototipe)

Disetujui pemilik 2 Jan 2027 lewat `prototipe/form-blok-layanan/` (tab Depo), perintah "bangun khusus Depo".

## Sudah dibangun (PDF dan pratinjau aplikasi)
| Jika | Maka |
|---|---|
| Semua dokumen berkop (semua lini) | garis kop dan garis kaki biru penuh (keputusan 2 Jan 2027) |
| Baris layanan | satuan abu-abu di kanan nama, nama lebih besar, judul kolom "Nama layanan" |
| Layanan punya catatan | dicetak bernomor di bawah tabel bloknya, tidak digabung dengan satuan |
| Syarat dan Ketentuan | judul lebih besar, panel biru dua kolom, nomor rata tengah, teks rata kiri-kanan |
| S&K tidak muat di sisa lembar | seluruhnya pindah ke lembar berikutnya; dipecah hanya bila lebih tinggi dari satu lembar (pilihan pemilik 2 Jan 2027, berlaku semua lini) |
| Telepon, email, dan jabatan PIC diisi | tidak dicetak di PDF, semua lini (2 Jan 2027) |
| Dokumen yang sudah terbit | tidak berubah (memakai model tersimpan) |

Kotak Perihal, isi S&K, Fee administrasi (per invoice, satu tarif di kanan), dan tarif bawaan mengikuti aplikasi yang sudah ada.

## Sudah dibangun (form)
| Jika | Maka |
|---|---|
| Judul kolom diketik | ikut tercetak; kosong = judul bawaan |
| "+ Tambah kolom" (maks 3 per blok; blok tambahan maks 2) | angka diberi pemisah ribuan, boleh teks; tidak dihitung sebagai harga; kolom tanpa isi tidak tercetak |
| Blok atau layanan digeser (pegangan atau panah atas/bawah) | urutan dan huruf blok di PDF ikut |

## Belum dibangun
- Blok tambahan ("+ Tambah blok") digeser di antara sesamanya saja, belum bisa disisipkan di antara blok bawaan.
- Ekspor Word: disamakan setelah isian form selesai (termasuk judul dan kolom buatan).
- Tombol kirim email/WhatsApp (`kirim-quotation.md`): dibangun setelah semua lini.
- Geser di layar sentuh asli belum dicoba.

## Ingatkan saat membangun lini lain
- Masa berlaku bawaan 31 Desember tahun berjalan: sudah berlaku di aplikasi; Freight Forwarding masih memakai hitungan hari (pengaturan FF).
