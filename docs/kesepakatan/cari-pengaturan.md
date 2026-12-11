# Cari pengaturan

Disepakati pemilik 11 Des 2026: **Opsi A**, lalu "Sepakat, bangun".

## Ringkasan
- Tujuan: menemukan pengaturan apa pun (mis. biometrik) dengan mengetik, tanpa membuka bagian satu per satu.
- Kolom cari ada di atas daftar bagian Pengaturan (desktop: kolom kiri; HP: atas daftar). Saat mengetik, daftar bagian diganti dengan hasil.
- Indeks: `public/js/cari-pengaturan.js` (`INDEKS`: bagian, id kartu, judul/ket ID+EN, kata kunci sinonim). Pengaturan baru **wajib ditambahkan ke INDEKS**.
- Hanya bagian yang terlihat oleh akun itu yang dicari (ikut hak akses).
- Tidak termasuk: isi data (nama akun, riwayat), pengaturan dokumen quotation.

## Gambar
Opsi: `gambar/cari-pengaturan-{a,b,c}-{desktop,hp}.png`, English `gambar/cari-pengaturan-a-en-desktop.png`, sesudah memilih `gambar/cari-pengaturan-sorot-{desktop,hp}.png` (skrip `tests/audit/gambar-cari-pengaturan.js`).

## Tabel logika
| Jika … | Maka … |
|---|---|
| Kolom kosong | Daftar bagian seperti biasa |
| Mengetik | Hasil + "n hasil"; semua kata harus cocok; judul cocok di urutan atas; kata cocok ditandai |
| "sidik jari" / "face id" / "fingerprint" | Biometrik |
| Sales cari "integrasi" / "cadangan" | Kosong (bagian tak terlihat) |
| Tidak cocok | "Tidak ada pengaturan untuk 'x'" + saran |
| Klik hasil / Enter | Bagian dibuka, gulir ke kartu, sorot ±2 detik, kolom dikosongkan |
| ✕ / Esc | Kosongkan, daftar bagian kembali |
| English | Judul, keterangan, dan kata kunci English |
