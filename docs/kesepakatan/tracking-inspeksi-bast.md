# Kesepakatan (draf): Tanggal penting, jadwal inspeksi/kunjungan, BAST + checklist truk (6 Des 2026)

Status: **ringkasan, belum boleh dibangun.** Menunggu contoh BAST/checklist pemilik, prototipe alur, tabel logika final, dan "Sepakat, bangun".

## Ringkasan
1. **Beranda › Tanggal penting** (disetujui): 30 hari ke depan + yang lewat tempo; sumber Armada (KIR, STNK, pajak, servis) + jadwal inspeksi/kunjungan. HP 3 baris, desktop 5. Tiap item 2 baris tetap: jenis + status (kanan) | nopol (kotak kecil) + keterangan, teks panjang dipotong "…", tanpa emoji. Gambar: `tangkapan/beranda-agenda-hp.png`, `beranda-agenda-desktop.png`.
2. **Jadwal inspeksi/kunjungan lapangan**: dibuat **Head atau Admin Tracking**, ditugaskan ke Ops (tanggal, unit/lokasi/customer, jenis: harian, berkala, kunjungan). Ops melaksanakan dan mengisi hasil; terlambat = masuk Perlu tindakan dan skor Ops.
3. **Dokumen = desain B, 2 halaman** (keputusan pemilik 7 Des 2026, menggantikan desain A satu lembar). Hal 1: kop penuh + judul, kartu nopol/unit/odo/BBM + jumlah Baik/Rusak/Tidak ada + rata-rata ban, keterangan penerima, tabel temuan (kolom Foto = "Hal 2"), checklist lengkap 3 kolom dengan bulatan B/R/T berwarna (– belum diisi), denah ban + kotak catatan bergaris, TTD 2 kotak (TTD + cap perusahaan, TTD penerima). Hal 2 "Lampiran foto": kop ringkas (logo kecil, judul, nomor, nopol), tiap temuan satu kartu (foto bertanda T-n + jenis, lokasi, keterangan, waktu, kolom tindak lanjut), lalu foto 4 sisi 2×2 dengan cap waktu + koordinat. Kaki Hal 1/2 dan 2/2. BAST = dokumen formal → kop penuh + bingkai tema-b; entitas LPCL memakai aksen marun–merah.
4. **Item bisa diatur**: area dan item checklist dapat ditambah/dihapus/diurutkan (UX Pengaturan) dan cetakan PDF mengikuti item yang aktif. Daftar item awal disesuaikan setelah contoh dokumen pemilik dikirim.
5. Dipakai untuk: serah unit ke driver, terima kembali dari driver, dan inspeksi terjadwal; khusus truk (tractor/trailer, CDE/CDD/Fuso), bukan kendaraan penumpang.
6. Performa Tim tracking ikut membaca: inspeksi selesai tepat waktu (Ops), BAST lengkap saat serah/terima.

## Keputusan
- 6 Des 2026: kartu Tanggal penting sesuai; penjadwal = Head dan Admin; dokumen desain A dengan item yang bisa diatur; konsep dikunci sekarang, item menyusul contoh pemilik.
- 7 Des 2026: **Formulir input BAST & inspeksi = opsi A** (satu halaman, area dilipat; denah ban + foto 4 sisi + TTD di samping desktop / di bawah HP). Saat mengisi tiap item punya menu ⋯: Ubah nama, Tidak berlaku (tidak dicetak), Catatan + foto, Hapus dari dokumen ini; "+ Tambah item" per area dan "+ Tambah area". Perubahan berlaku untuk dokumen itu saja; daftar bawaan diatur di Pengaturan.
- 7 Des 2026: **Berita Acara kejadian = desain 2, template per jenis** (Kecelakaan: LP polisi, pihak lain, korban, kondisi unit; Kargo rusak: barang, qty, jenis rusak, segel; Kehilangan; Klaim asuransi). Formal → kop penuh + bingkai tema-b. Bagian bisa disembunyikan/ditambah saat mengisi.
- 7 Des 2026: **Surat Jalan Distribusi** = turunan format DO Trailer (tanpa kontainer/seal, multi titik bongkar, baris barang kosong, waktu otomatis dari langkah driver), dokumen operasional tanpa kop. Surat Jalan Trailer (format DELIVERY ORDER, kesepakatan 5 Des) **belum dibangun** (PR9).
- 7 Des 2026: pemilik minta **prototipe yang bisa diklik** untuk BAST/inspeksi, BA, dan SJ sebelum kode dibangun. Prototipe: https://claude.ai/artifact/QLhYkAtzQzwhVmucshrBMk (sumber: scratchpad sesi, tidak awet).
- 7 Des 2026 (komentar prototipe): unit Blind Van, CDE, CDD, Fuso, Tronton, Head Trailer; ban per tipe (Van/CDE 1 penggerak ban tunggal, CDD/Fuso 1 penggerak dobel, Tronton/Head 2 penggerak dobel) diisi **persen sisa tapak**; penerima umum (Driver, pengurus, manajemen penyewa, customer); item/area bisa ditambah/kurang di semua kelompok; foto temuan (rusak/kurang) dengan keterangan; nopol diketik manual dan tersinkron ke Armada (internal/vendor, masuk pemeliharaan).
- 7 Des 2026: **TTD BAST hanya 2**: wakil perusahaan (TTD + cap otomatis dari profil akun, tombol Pakai TTD/Pakai cap seperti quotation) dan penerima. Sebelum pratinjau/terbit muncul pilihan **entitas penerbit ISL/LPCL** yang hanya mengganti kop, cap, dan kaki PDF. Lihat `docs/entitas-penerbit.md`.
- 7 Des 2026: **Surat Jalan Trailer = desain D (panel samping)**: panel kiri QR, nopol besar, driver, chasis, tare, Ref. order, Booking/BL, PO, Invoice, Exp. DO; kanan rute bertahap + kotak jam, tabel kontainer, tabel barang; TTD driver, penerima, cap POD. Dokumen operasional tanpa kop. Rute mengikuti **jenis order** (lencana di judul):
  - Impor: Ambil kontainer (CY) → Bongkar (gudang penerima) → Kembalikan kontainer kosong (depo).
  - Ekspor: Ambil kontainer kosong (depo) → Muat (gudang pengirim) → Antar ke CY.
  - Repo: Ambil kontainer (CY/gudang/depo) → Antar kontainer (gudang/depo/CY); tanpa tabel barang, penerima = petugas lokasi.
  - Domestik: Ambil kontainer kosong (depo, hanya bila trailer belum membawa kontainer) → Muat → Bongkar → Kembalikan kontainer kosong (depo).
  - **Ref. order = nomor job Tracking** (otomatis dari Daily Job); nomor SJ dibuat sistem per entitas (lihat `docs/entitas-penerbit.md`).
  - SJ Distribusi (truk box) memakai gaya yang sama dengan isian lebih ringkas (tanpa kontainer/seal).
- 7 Des 2026 (cetak SJ): surat jalan dipegang asli bercap oleh **pemilik barang, pengirim, dan transporter**. Pilihan saat cetak:
  - **jumlah rangkap/salinan 2–5 dipilih user** (revisi 7 Des 2026); label tiap rangkap/salinan bisa diubah, bawaan: Pemilik barang, Pengirim, Transporter, Penerima, Arsip;
  - kertas karbon: ukuran A4, continuous form 9,5" × 11", atau kustom (cm); strip warna rangkap (Putih, Merah, Kuning, Hijau, Biru) + label di kaki;
  - HVS A4 **dibagi 2**: SJ seukuran setengah A4 (A5), satu A4 mendatar memuat 2 salinan dengan garis potong, label "Salinan n · <label>" di kaki; jumlah lembar = salinan ÷ 2 dibulatkan ke atas.
- 7 Des 2026 (TTD SJ Distribusi, revisi): urutan **Transporter** (akun yang mencetak) · **Driver (TTD saja, tanpa cap)** · **Gudang pengirim** · **Gudang penerima**. Sudah di prototipe.
- 7 Des 2026 (ruang TTD SJ): tiap pihak satu kotak sama besar (±150 px di A4) berisi area **TTD & cap**, "(nama jelas)" bertitik, dan Tgl/Jam. Trailer: Driver · Penerima (Petugas penerima untuk Repo) · Transporter; kotak cap POD terpisah dihapus (cap masuk kotak penerima). Kotak Nama/TTD/Cap per drop (multi drop) dibuat lebih tinggi dan sama lebar.
- 7 Des 2026 (TTD SJ Trailer, revisi): urutan **Transporter · Driver (TTD saja, tanpa cap) · Penerima**, sama untuk Impor, Ekspor, dan Repo. Opsi cetak (karbon/HVS A4 dibagi 2, rangkap/salinan 2–5, label) berlaku sama untuk Trailer dan Distribusi.
