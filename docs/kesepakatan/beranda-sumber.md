# Kesepakatan: Beranda bersumber dan bergerak

Disepakati 3 Des 2026. Pilihan pemilik: **Opsi B (tombol aksi tertulis)**, "Sepakat, bangun".
Gambar: `gambar/beranda-B-hp.png`, `gambar/beranda-B-desktop.png` (pembanding A/C dan versi English A di folder yang sama).

## Ringkasan
1. Setiap angka/butir di Beranda punya sumber; klik membuka sumbernya yang sudah tersaring, atau butirnya sendiri.
2. Tiap kartu KPI punya baris kaki aksi tertulis ("Lihat 4 quotation ›", "Buka 3 terlambat ›", "Lanjutkan 5 draf ›"); tiap butir Perlu tindakan punya label aksi kanan ("Buka kontrak ›", "Buka quotation ›", "Buka tugas ›", dst.).
3. Tombol hero menyebut tujuan: "Buka yang paling mendesak: <judul singkat> ›".
4. Tujuan memakai hash (`app.html#modul/...`), jadi tombol Kembali browser/HP kembali ke Beranda.
5. Animasi: angka/persen berhitung dari 0, bilah tumbuh, sparkline tergambar, kartu muncul berurutan; mati saat `prefers-reduced-motion`; global lewat `animasi-progres.js`.
6. Hak akses: tautan ke modul yang tidak bisa dibuka akun tidak ditampilkan; "Semua (n)" hanya master/admin.
7. Tidak termasuk: mengubah data dari Beranda (aksi eksekusi Opsi C), mengubah isi KPI.

## Kontrak deep link (hash)
| Hash | Membuka |
|---|---|
| `#quotation/status/terkirim` · `/disetujui` · `/draf` · `/aktif` | Daftar quotation tersaring status |
| `#quotation/baru` | Form quotation baru |
| `#laporan` · `#laporan/lini/<nama-lini>` | Halaman Laporan (tersaring lini) |
| `#dailyjob/kelompok/<id>` · `#dailyjob/saring/backlog` · `/terlambat` | Daily Job kelompok/saringan |
| `#dailyjob/catat` | Form catat job |
| `#legal/kontrak/<id>` · `#legal/mom/<id>` | Detail kontrak / MOM di Legal |

## Tabel logika
| Jika diklik | Maka |
|---|---|
| Menunggu respons | Quotation status Terkirim |
| Quotation menang | Quotation status Disetujui |
| Quotation aktif / draf | Quotation status Draf |
| Backlog / Job tepat waktu | Daily Job saring Backlog / Terlambat (kelompok akun untuk anggota) |
| Revenue, "Laporan ›", baris lini | Laporan (baris lini: tersaring lini itu) |
| Kartu kelompok Daily Job | Daily Job kelompok itu |
| Butir kontrak / tugas MOM | Legal, detail kontrak / MOM terbuka |
| Butir quotation / tarif / vendor / lokasi / biaya | Detail butir (mekanisme lama dipertahankan) |
| Buat quotation / Catat Daily Job | Form baru langsung terbuka |
| Nilai 0 / data kosong | Tetap bisa diklik; tujuan menampilkan keadaan kosong |
| Id di hash tidak ditemukan | Buka daftar modul + toast "Data tidak ditemukan" |
| Akun tanpa akses modul tujuan | Tautan tidak ditampilkan |
