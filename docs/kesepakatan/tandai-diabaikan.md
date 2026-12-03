# Kesepakatan: Tandai quotation diabaikan (pilih banyak)

Disepakati 3 Des 2026. Pilihan pemilik: **Opsi A + geser (B)**, **status tersimpan**, "Sepakat, bangun".
Gambar: `gambar/abaikan-A-*.png` (tombol Pilih + bilah aksi), `abaikan-B-geser-hp.png` (geser kiri satu baris), versi English `abaikan-A-pilih-en-hp.png`.

## Ringkasan
1. Tujuan: menutup quotation terkirim yang tidak ada kabar, banyak sekaligus, agar tidak terus muncul di Perlu tindakan/lonceng.
2. Berlaku untuk quotation sistem status Terkirim dan Riwayat PDF status Terkirim/Diterima/Belum ada respons.
3. Status baru tersimpan `diabaikan` (label "Diabaikan"), dengan log siapa dan kapan (pola log status yang ada).
4. Daftar: tombol **Pilih** di kepala daftar (HP dan desktop) → kotak centang per baris, bilah aksi bawah: "n dipilih", "Pilih semua", "Tandai diabaikan (n)" (desktop juga "Follow up" bila sudah ada aksi itu). "Batal" keluar mode pilih.
5. HP: geser baris ke kiri memunculkan aksi "Follow up" dan "Abaikan" untuk satu baris; tekan lama juga masuk mode pilih.
6. Akibat: keluar dari Perlu tindakan, lonceng, dan pengingat; tetap dihitung "Diabaikan" di grafik/KPI; bisa dikembalikan ke Menunggu (Terkirim) atau diubah ke Disetujui/Ditolak.
7. Tidak termasuk: abaikan otomatis, hapus data.

## Tabel logika
| Jika | Maka |
|---|---|
| Terkirim / Diterima / Belum respons dipilih | Bisa ditandai Diabaikan |
| Draf / Disetujui / Ditolak / Tidak dipakai ikut terpilih | Dilewati, toast "n dilewati" |
| Ditandai | `status: diabaikan` + log; hilang dari Perlu tindakan, lonceng, pengingat |
| Salah tandai | Toast "Urungkan" (10 dtk) mengembalikan status sebelumnya; atau ubah status kapan saja |
| Sales | Hanya quotation miliknya; master/admin semua |
| Akun Lihat saja | Tombol Pilih dan geser tidak tampil |
| Grafik/KPI | Status tersimpan `diabaikan` masuk kategori Diabaikan |
