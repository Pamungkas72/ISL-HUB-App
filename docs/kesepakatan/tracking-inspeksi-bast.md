# Kesepakatan (draf): Tanggal penting, jadwal inspeksi/kunjungan, BAST + checklist truk (6 Des 2026)

Status: **"Sepakat, bangun" (pemilik 10 Des 2026)** untuk BAST/inspeksi dan Surat Jalan; BA, Pengaturan Tracking, dan Beranda A mengikuti prototipe yang sama. Prototipe final: `docs/kesepakatan/prototipe/bast-ba-sj.html` (salinan artifact versi 1796911958-a237). Item checklist = daftar prototipe (pemilik 7 Des 2026).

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

## Keputusan dari komentar prototipe Berita Acara (7 Des 2026)
- Jenis BA: Kecelakaan, Kargo rusak, Kehilangan, Klaim asuransi, **+ jenis/template baru** (dibuat Head kelompok, Master, Admin) dari formulir universal terlengkap; bagian bisa disembunyikan/ditambah. Koreksi berlaku ke semua jenis.
- Pilihan "Lainnya" di daftar pilih → kolom ketik manual. No. laporan polisi **tidak wajib**. Lokasi: ketik manual atau pilih titik di peta.
- Pihak terlibat: **nama, jenis kendaraan, nopol, kontak**; bisa lebih dari satu (tanpa asuransi).
- Kondisi unit/muatan: tiap bagian rusak bisa diberi foto. Foto lampiran: galeri kejadian + foto kondisi, **maks 12**, di PDF disusun rapi seragam (dipotong ke bingkai sama, `object-fit: cover`).
- TTD BA hanya **pembuat dokumen (TTD + cap profil akun)** dan **driver**.
- Distribusi: segel bisa **Seal (nomor)** atau **Gembok (tanpa nomor)**.

## Keputusan dari komentar prototipe (8–10 Des 2026)
- **Alamat serah terima** BAST: ketik manual, "Pilih di peta", atau "Lokasi saya"; koordinat ikut tercetak.
- **Panel info PDF BAST (desain B1)**: kotak nopol + Jenis, Tanggal, Diterima oleh, Odometer·BBM, Lokasi + peta mini; strip Baik/Rusak/Tidak ada/Belum diisi/rata-rata ban/jumlah item; keterangan B/R/T/– satu baris rapi di atas checklist.
- **Kop ISL dan LPCL sama** (tagline + alamat), sumber `PENG.kop` quotation; alamat kantor JGC diisi pemilik di Quotation › Pengaturan dokumen › Kop surat. Tagline rekomendasi satu baris: "Forwarding · Customs · Transportation · Warehousing · Container Yard · Inter-Island".
- **Bagikan & cetak semua dokumen terbit**: lembar bagikan langsung terbuka setelah terbit (HP lembar bawah, desktop dialog): tautan pendek `/b/<token>` + Salin, WhatsApp, Bagikan file PDF (HP, Web Share file), Email (desktop), Unduh PDF, Cetak. Desktop WhatsApp hanya tautan.
- **Nomor SJ/DO**: "Nomor sistem" atau "Sudah ada di dokumen fisik" (ketik nomor + foto dokumen fisik); nomor ganda diperingatkan.
- **Kontak di SJ/DO**: kotak kontak admin (nama, WA, email) + kalimat promosi, diatur di Pengaturan Tracking.
- **Pengaturan Tracking satu halaman**: checklist, jenis BA, pengingat, kontak dokumen (Head); jenis unit, SLA, batas dana, nomor dokumen, tautan bagikan (Admin, kritikal); hak akses (Master). Ops hanya melihat; hapus hanya Master. Dibangun (PR4): data di `dj_atur/{kelompok}` (cek, kontak, ingat, unit, sla, dana, nomor, bagi); dibaca BAST (checklist), SJ/DO (kontak), dan tautan bagikan (masa berlaku). Ingat, unit, SLA, dan dana baru disimpan; belum dibaca modul terkait.
- **Ops boleh membuat dan menerbitkan BAST, Inspeksi, BA, SJ/DO** on the spot di lapangan, sama dengan Head/Admin/Master (pemilik 10 Des 2026).
- **Beranda Trucking = desain A** satu layar ringkasan (6 KPI, chart tren/status/SLA/per jenis/top customer/utilisasi/kendala, Perlu langkah, Tanggal penting, Tarik laporan & data, Skor tim, Dokumen terbit, Pengajuan dana) + arsip dokumen.
- **Kualitas UX saat bangun** (pemilik 10 Des 2026): Beranda, Detail pengiriman, BAST, BA, SJ di HP dan desktop wajib proporsional, modern, bersih: target sentuh ≥ 44 px di HP, jarak 4/8 px, skala huruf konsisten, label tombol kata kerja, satu tombol utama per layar. Dicek dengan skill `vectorlab-ux-skills:ux-audit` sebelum merge.

## Daftar item checklist bawaan BAST/inspeksi (dipakai dari prototipe, keputusan pemilik 7 Des 2026)
| Area | Item |
|---|---|
| Eksterior | Lampu depan kiri/kanan, Lampu sein & rem, Kaca spion, Bumper depan, Wiper & kaca depan, (Head Trailer: Fifth wheel, Selang angin & kabel trailer) |
| Kabin & dokumen | STNK asli, Buku KIR berlaku, Klakson & lampu indikator, Sabuk pengaman, APAR, Segitiga pengaman, Kunci kontak & cadangan |
| Mesin & cairan | Oli mesin, Air radiator, Minyak rem, Aki & terminal, Level solar, Kebocoran oli/solar, (Head/Tronton: Tekanan angin air brake) |
| Ban & roda | Kondisi tapak ban (persen per ban di denah), Tekanan ban, Baut & mur roda, Velg, Ban serep |
| Perlengkapan | Dongkrak, Kunci roda, Ganjal roda, Terpal & tali pengikat, Kotak P3K, Alat servis dasar |
Item dan area bisa ditambah/dihapus/diurutkan di Pengaturan (bawaan) dan per dokumen (menu ⋯).

## Tabel logika (final, untuk "Sepakat, bangun")
| Jika … | Maka … |
|---|---|
| Ops/Head/Admin/Master Tracking membuka BAST & inspeksi | semua bisa buat dan terbitkan (Ops di lapangan); BAST serah, terima kembali, atau inspeksi terjadwal; Head/Admin bisa menjadwalkan inspeksi ke Ops |
| Nopol diketik dan belum ada di Armada | kendaraan baru dibuat di Armada (pilih internal/vendor, tipe unit) dan ikut pemeliharaan, dokumen, jadwal servis |
| Tipe unit dipilih | denah ban menyesuaikan: Blind Van/CDE 1 penggerak tunggal, CDD/Fuso 1 penggerak dobel, Tronton/Head 2 penggerak dobel; tiap ban diisi persen sisa tapak |
| Item diberi R (rusak) atau T (tidak ada) | wajib foto temuan + keterangan; masuk tabel Temuan di PDF dan halaman 2 foto |
| Ban < 30% | ditandai merah di denah dan masuk Temuan |
| Foto 4 sisi belum lengkap | tidak bisa Terbitkan (pesan galat otomatis) |
| Terbitkan BAST | pilih entitas ISL/LPCL → nomor `ENT/BAST/YYMM/urut`; TTD + cap wakil perusahaan otomatis dari profil akun; penerima TTD di layar atau basah |
| Inspeksi terjadwal lewat tanggal belum selesai | masuk Perlu tindakan dan skor Ops; tampil di Beranda › Tanggal penting |
| BA dibuat | pilih jenis/template; nomor `ENT/BA/YYMM/urut` saat terbit; TTD pembuat (TTD + cap) + driver (TTD saja) |
| Template BA baru | hanya Head kelompok, Master, Admin; disimpan per kelompok dan muncul di daftar jenis |
| SJ Distribusi dicetak | TTD Transporter (akun pencetak, TTD + cap), Driver (TTD saja), Gudang pengirim, Gudang penerima; waktu tiap titik terisi otomatis dari langkah driver |
| SJ Trailer dicetak | rute mengikuti jenis order (Impor/Ekspor/Repo/Domestik); TTD Transporter, Driver (TTD saja), Penerima; Ref. order = nomor job |
| Cetak SJ | pilih karbon 2–5 rangkap (ukuran A4/continuous/kustom, strip warna + label) atau A4 dibagi 2 dengan label salinan |
| Dokumen atas nama LPCL | logo, nama, cap, kaki, aksen marun; nomor urut terpisah per entitas |
| Dokumen English | semua teks statis English |
