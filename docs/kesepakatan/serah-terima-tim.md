# Serah terima ke tim: titik temu pekerjaan ISL Hub (18 Des 2026)

**Baca berkas ini lebih dulu.** Isinya titik terakhir pemilik bekerja dan titik awal tim. Tidak perlu membaca riwayat chat atau kode besar: tiap baris menunjuk dokumen kesepakatan yang menjadi acuan. Bila berkas ini berbeda dengan kode, **kode di `main` yang benar untuk "sudah dibangun"**, dan **dokumen kesepakatan yang benar untuk "harus seperti apa"**. Bila keduanya bertentangan, berhenti dan tanya pemilik.

Diperbarui terakhir: 18 Des 2026 (sampai PR #228 merged). Berkas progres lama tetap ada sebagai rincian: `tracking-progres.md` (10 Des), `quotation-seragam-progres.md` (15 Des).

---

## 1. Arah besar (jangan menyimpang)

| Urutan | Bagian | Status arah |
|---|---|---|
| 1 | **Master Rate / Master Rute** (sumber tarif, cost, harga jual) | Fondasi; sudah dibangun, tinggal data dan perbaikan |
| 2 | **Quotation** (penawaran ke customer, PDF seragam semua lini) | Sedang diseragamkan per lini |
| 3 | **Daily Job Tracking** (eksekusi pengiriman: Distribusi + Trailer) | Inti sudah dibangun; sisa gelombang 3 |
| 4 | **Daily Job Marketing dan BD** (agenda, pengajuan dana) | Jalan; menunggu sambungan Order Marketing → Tracking |
| 5 | Dokumen operasional (BAST, BA, SJ/DO, Tally/DSR) | BAST/BA/SJ jadi; Tally/DSR masih rancangan |
| 6 | **Finance (O2C)** | **Sengaja ditunda** sampai semua lini rampung |

Alur bisnis yang menjadi benang merah:
```
Master Rate/Rute (cost + harga jual saran)
   → Quotation (harga jual ke customer, disetujui customer)
      → [belum] Kirim ke Tracking (order + target rate)
         → Daily Job Tracking (job TRK-…, cost vendor, SJ/POD, BAST, BA)
            → Tarif vendor aktual balik ke Master Rute (sudah otomatis)
            → [ditunda] Finance O2C: nomor job = kunci invoice dan pembayaran
```

Prinsip tetap (rincian di `CLAUDE.md`, wajib dibaca tim):
- **Fokus pengembangan: BD Marketing dan Trucking.** Divisi lain dan Finance menunggu.
- **Sepakati dulu, baru bangun**: fitur/menu/logika baru = ringkasan → gambar alur HP + desktop (prototipe klik untuk fitur besar) → tabel logika → "Sepakat, bangun" → dokumen `docs/kesepakatan/<fitur>.md`. Kode tidak ditulis sebelum langkah 4.
- Daily Job **tidak memuat harga jual/tagihan**; hanya cost. Harga jual milik Quotation/profil customer.
- Tampilan: HP + desktop, tema gelap + terang, i18n ID/EN, galat hilang otomatis, kartu seragam, PDF tema-b A4, entitas ISL/LPCL.
- Repo **publik**: data customer/harga asli hanya boleh terenkripsi; jangan commit Excel/JSON mentah atau tangkapan berdata asli.

---

## 2. Status per bagian

### 2.1 Master Rate / Master Rute
**Selesai (merged + deploy):**
| PR | Isi | Acuan |
|---|---|---|
| #147 | Harga jual standar per layanan (standar + cadangan modal tertinggi × markup, bulat Rp1.000) | `harga-jual-standar.md` |
| #149, #151 | Master Rute: uang jalan (matriks), Kalkulator, Daftar harga, Pengaturan biaya; tata letak Opsi C | `master-rute.md`, `master-rute-tata-letak.md`, `data-master-rute.md` |
| #150 | Tarif vendor aktual dari job selesai, rekomendasi harga = tertinggi (Master Rute, Master Rate, aktual), saran harga untuk sales (`mr_harga_jual`, tanda usang 1 tahun), pengaman pencilan | `tarif-vendor.md`, `saran-harga-sales.md` |
| #152 | Lokasi: pilih banyak, hapus massal (master saja) | `lokasi-hapus-massal.md` |
| #153 | Peta rute di PDF Rincian Uang Jalan (Google Static Maps lewat server) | `uang-jalan-peta-pdf.md` |
| #213 | Dokumen sumber tarif vendor (foto/PDF/Excel, maks 5 × 4 MB, master/admin; hapus master) | `sumber-tarif.md` |

**Belum / terbuka:**
1. Data tol: ruas yang belum masuk (Semarang–Solo, Surabaya–Gempol, Cisumdawu, sebagian Trans Sumatera, JORR E, dll.) dan 4 tarif perkiraan; tanya pemilik: cari sumber BPJT lain atau isi manual (`data-tarif-tol.md` › Keputusan terbuka 2–3). Pemetaan golongan sudah diputuskan di `master-rute.md`.
2. Tarif penyeberangan: 14 lintasan masih "perkiraan"; cek tarif resmi sebelum dipakai di harga final (`data-master-rute.md`).
3. Tahap 2 Master Rute (belum dirancang): isi balik Excel RFQ customer (menunggu contoh file), pemesanan vendor.
4. Pastikan **Maps Static API** aktif di Google Cloud (syarat peta PDF uang jalan); bila belum, tambahkan ke `docs/TUGAS-PEMILIK.md`.

### 2.2 Quotation: template PDF seragam
Konsep: semua lini memakai satu bahasa visual "Kartu ringan v2" + kop B, kepala surat q2 (Perihal + NPWP, Kepada Yth. + UP satu baris, Alamat), kaki berkontak marketing (chip WA/email), TTD customer kotak formulir, PPN hanya di S&K. Dokumen terbit lama dibekukan (`q2:true` hanya dokumen baru). Keputusan lengkap: `quotation-seragam.md` (tabel "Keputusan pemilik").

**Selesai (merged):**
| PR | Isi |
|---|---|
| #214 | Bagian bersama (kop, kepala, kaki, TTD) + tabel CC (matriks Green/Red, `jenis:'mx'`) dan Depo |
| #216 | NPWP customer selalu tampil di baris Perihal |
| #217, #218 | Trailer (`jenis:'rt'`, saklar Head Tronton, chip sasis Flatbed/Lowbed/Dolly), form Depo dan CC senada PDF, sisa aturan lama dibersihkan |
| #220 | S&K bawaan Trucking Trailer sesuai teks pemilik 15 Des |
| #221 | Teks tebal sebagian di S&K (`**kata**`, tombol B), ID/EN/PDF/Word (`teks-tebal-snk.md`) |
| #222 | Blok tambahan manual senada blok template (semua lini) |
| #224 | Tagline kop ISL dikunci di kode |

**Belum (urut kerja):**
1. **Trucking Distribusi** gaya seragam: tanyakan struktur harga (kolom CDE/CDD/Fuso/Tronton, per asal pick up, Reguler/Express) → **3 opsi tabel** gambar HP + desktop → pop-up → revisi di Artifact → terapkan ke app (dok + form, pola saklar/chip seperti Trailer). Acuan kode: Trailer `taruhRt`, CC `taruhMx` di `app-core.js`/`formulir-lini.js`; acuan prototipe `dok-lini-1.js` bagian "4. TRUCKING DISTRIBUSI".
2. Lini lain berurutan dengan cara yang sama: Sewa Unit, Gudang, PLB, Sewa Container, Open Yard, Freight Forwarding (`dok-lini-2.js`).
3. **Quotation Project** (≥ 2 lini dalam satu penawaran): susunan Kop → pembuka → Alur layanan → Ringkasan estimasi → Bagian per lini → S&K Umum + Khusus per lini; tabel CC di Project masih gaya lama. "Format bebas" dihapus dari daftar template, digantikan Project.
4. **Prototipe 2** (setelah semua desain PDF final): alur pembuatan bertahap Customer → Pilih layanan → Harga → Dokumen → Terbitkan; 1 lini = quotation lini, ≥ 2 lini = Project; hal internal dilipat; pratinjau langsung di desktop. 3 opsi gambar dulu, lalu tabel logika + "Sepakat, bangun".
5. Word (docx) gaya baru; BAST/MOM/PDF rate masih gaya lama (keputusan kop B untuk dokumen itu menunggu pemilik).
6. Data: angka asli Red line LCL, Udara, minimum LCL (CC) belum diberikan pemilik (kini angka contoh).

Prototipe dan alat: `docs/kesepakatan/prototipe/quotation-seragam/` (index.html; `font.css` dan `logo.js` base64, jangan dibaca utuh); Artifact https://claude.ai/artifact/EFZWBQhPzaHrxbqehQLP4q (slug `6b4f3f00-a047-4762-a40d-b447dfefcb9e`; ambil versi terbaru dengan `get_artifact`). Alat uji: `prototipe/alat/cek-luapan.js`, `cek-revisi.js`, `tangkap.js` (jalankan dengan `NODE_PATH=/opt/node22/lib/node_modules`). Cara revisi hemat token: `quotation-seragam-progres.md` › "Cara kerja revisi".

### 2.3 Daily Job Tracking
Konsep (DISEPAKATI 5 Des 2026): satu pengiriman Distribusi/Trailer tercatat dari order sampai selesai; peran Admin Tracking (`dj_kelompok.adminKel`), Head, Ops, Driver (tautan tanpa login), Customer (email/pantau). Cash/TOP dari profil vendor; rate Cash di atas Master Rate menunggu Head. Keputusan (1)–(60): `tracking-lapangan-dana.md`; model data dan gelombang: `tracking-rencana-bangun.md`; form: `tracking-form-excel.md`; pedoman pembangun: `tracking-pembangun.md`.

**Selesai (merged + deploy):**
| PR | Isi |
|---|---|
| #156 | Fondasi: modul, helper (hitung, ISO 6346, SLA), rules/storage, functions tautan/nomor |
| #158 | Catat order, beranda/daftar/detail/arsip, halaman driver dan pantau, tautan pendek `/d/ /p/ /j/` |
| #159 | Pengajuan dana **semua kelompok** (Permintaan dana / Reimburse, persetujuan kepala, diskusi tanya-jawab maks 2) |
| #160 | Tautan driver lengkap (lokasi, dokumentasi muat/bongkar, POD Hybrid, SLA 23.59, pantau sampai Terkirim), Biaya tambahan |
| #161 | Form Catat order model C (4 langkah), Trailer Repo, biaya tambahan kartu lipat, arsip `dj_arsip` (7.613 job impor DATABASE TRUCKING 2024–2026) |
| #162, #163 | Kartu Perlu langkah seragam; kartu angka seragam di semua halaman |
| #164 | Beranda + Performa (Data pengiriman, Tim tracking) + Laporan Excel 5 sheet / PDF aksen |
| #178 | BAST & inspeksi kendaraan (PDF 2 hal, ISL/LPCL, sinkron Armada, bagikan `/b/`) |
| #180 | Surat Jalan / Delivery Order (nomor sistem/fisik, karbon/HVS dibagi 2) |
| #181 | Berita Acara kejadian (4 jenis + template `dj_ba_jenis`) |
| #182 | Pengaturan Tracking + hak akses (`dj_atur/{kelompok}`) |
| #183 | Beranda Tracking desain A |
| #185 | Akun tim per kelompok (buat akun, rolling jabatan) |
| #225, #226 | Keamanan unggah dan tautan publik; berkas `/j/` dan `/b/` lewat server (`djBagiBerkas`) |

**Belum (urut kerja yang disarankan):**
1. **Pengaturan Tracking dibaca modul**: isian Pengingat, Jenis unit, SLA, Batas dana di `dj_atur` sudah tersimpan tetapi **belum dipakai** (SLA zona masih tetap di `daily-job-sla.js` dan salinannya `functions/dailyjob-sla-inti.js`; ubah keduanya bersama).
2. **PR8 SLA dan POD fisik**: eskalasi 3 tingkat (L1 sisa ≤ 4 jam pop-up + notif; L2 lewat SLA email Head; L3 lewat +1 hari kerja email Master/Admin), "Terkirim (otomatis)" bila lewat SLA zona + 1 hari kerja tanpa kendala terbuka, pengingat POD fisik tiap 3 hari, "POD fisik diterima" / "Izinkan bayar lebih awal" (keputusan 15, 27). Yang sudah ada: email customer "Order diterima" dan "Terkirim" (`functions/dailyjob-email-customer.js`), field `podFisik` di UI.
3. **PR10 Pemberitahuan dan pengaturan Tracking** (keputusan 50): 4 kelompok sakelar (ke customer, ke vendor/driver, ke tim, aturan); Master penuh, Head hanya yang tidak kritis. Halaman umum Pengaturan › Notifikasi sudah ada (`pengaturan-notif.js`); versi khusus Tracking belum.
4. **Skor Tim tracking lengkap**: indikator yang jejaknya belum tercatat masih "–" (`daily-job-kirim-tim.js`). Waktu selesai kendala (`selesaiW`) sudah tercatat; sisa: waktu putus dana, tenggat langkah, kirim `dana` dari tab Dana ke ctx Tim.
5. **Jadwal inspeksi/kunjungan** (dibuat Head/Admin, dikerjakan Ops, terlambat masuk Perlu tindakan + skor): belum dibangun; aturannya di `tracking-inspeksi-bast.md` dan `akun-tim-kelompok.md`.
6. **PDF BAST English**.
7. **PR12 foto per tahap Trailer** (stepper Trailer yang ada).
8. Catatan teknis wajib dari tinjauan (masih berlaku): tulis per jalur `"rinci.x"`, jangan menulis ulang seluruh `rinci`; jangan tulis `noDo: ""` bila job lama tak punya `noDo` (`tracking-rencana-bangun.md` › Catatan tinjauan).

**Rancangan yang belum disepakati (jangan dibangun dulu):**
- **Order Marketing → Tracking + Performa Tim diperluas** (`order-marketing-tracking.md`, DRAF): logika 6 Des disetujui (target rate diisi Marketing dengan saran sistem; toleransi 5%; tombol Kirim ke Tracking di quotation disetujui + order manual). Langkah berikut: gambar alur HP + desktop + prototipe klik → tabel logika final → "Sepakat, bangun".
- **GPS armada kelola sendiri** (`RENCANA-GPS.md`): ditunda; menunggu VPS + alat pilot + jawaban pertanyaan terbuka (tugas pemilik #8).

Prototipe: alur Tracking https://claude.ai/artifact/1Q1jXTxaRVa1NSysjMyPLh (`prototipe/distribusi-alur.html` v44); Beranda/Performa https://claude.ai/artifact/RJH55SRooJjHSk2o1si19A; BAST/BA/SJ `prototipe/bast-ba-sj.html`.

### 2.4 Daily Job Marketing dan BD
- Sudah: kerangka Daily Job (daftar, Performa filter Q2, Pengaturan), Pengajuan dana (#159), akun tim (#185). Acuan: `RENCANA-DAILY-JOB-DIVISI.md`.
- Belum: indikator Performa Marketing dari order (order dikirim ≥ H-1, ketepatan target rate) menunggu fitur Order Marketing → Tracking.
- Divisi lain (Gudang, Depo, CC, dll.): **belum dimulai**. Saat pemilik membuka divisi lain, **ingatkan connector Google Sheets** dan minta tautan spreadsheet divisi itu (aturan `CLAUDE.md`). Prinsip: kerangka sama, isi (form, daftar, Performa, laporan, impor) per divisi; jangan ditebak.

### 2.5 Dokumen operasional di luar Tracking inti
- **Tally sheet + DSR Puma** (`tally-puma-dsr.md`): tahap 1 disetujui, desain DSR C dan Tally H2 diputuskan 7 Des; **belum boleh dibangun**. Langkah berikut: gambar alur HP + desktop + prototipe klik (pindai barcode karton, impor Excel scanner, validasi). Menunggu dari pemilik: format DSR yang biasa diterima Puma.
- Aturan dokumen seragam (kop vs aksen, A4, TTD/cap, entitas): `CLAUDE.md` › Desain PDF seragam, `docs/aturan-dokumen.md`, `docs/entitas-penerbit.md`.

### 2.6 Bagian lain (sudah jalan, tanpa pekerjaan terbuka besar)
| Bagian | Status | Acuan |
|---|---|---|
| Legal (kontrak + pengingat) dan MOM editor baru (#175, #176) | Jalan. Belum: template kontrak (menunggu contoh), push tugas MOM ke akun PIC | `RENCANA-LEGAL.md`, `mom-editor.md` |
| Absensi (#195) + saklar (#200, bawaan nonaktif) | Jalan; menunggu zona/HRD dari pemilik (tugas #3, #4) | `absensi.md`, `absensi-teknis.md`, `saklar-absensi.md` |
| Biaya sistem (#198, #199) | Jalan; menunggu Budget/Pub-Sub/saldo awal (tugas #5–#7) | `biaya-sistem.md` |
| Login: kecepatan A/D/B (#179, #184, #192), biometrik (#187–#202), cari pengaturan (#196) | Selesai | `kecepatan-login.md`, `login-biometrik.md`, `cari-pengaturan.md` |
| Beranda bersumber, tandai diabaikan, username daftar akun | Selesai | `beranda-sumber.md`, `tandai-diabaikan.md`, `username-daftar-akun.md` |
| Finance | **Ditunda sengaja**; dirancang menyeluruh setelah semua lini rampung. Nomor job TRK-… = kunci O2C | `RENCANA-FINANCE.md` |

---

## 3. PR dan branch terbuka (per 18 Des 2026)
| PR | Branch | Isi | Status | Tindakan |
|---|---|---|---|---|
| [#219](https://github.com/Pamungkas72/ISL-HUB-App/pull/219) | `claude/dazzling-cray-k2rwlw` | S&K bawaan Trailer **10 butir disederhanakan** (migrasi `syaratTrailerVer=2`) | CI hijau, belum merge | **Bertentangan dengan #220** (teks pemilik 15 Des sudah merged). Tanya pemilik: pakai teks #220 (tutup #219) atau ganti ke 10 butir #219 |
| [#229](https://github.com/Pamungkas72/ISL-HUB-App/pull/229) | `claude/relaxed-volta-mkxik4` | Portal login: chip DEPO ISL langsung mengalihkan | CI berjalan (sesi lain) | Biarkan sesi pemiliknya menyelesaikan; merge otomatis bila hijau |
| #208, #211 | dependabot | Naik versi `firebase` dan `@firebase/rules-unit-testing` di `tests/rules` (versi mayor) | Terbuka | Uji `tests/rules` dulu; jangan merge bila uji aturan gagal |

---

## 4. Keputusan yang menunggu pemilik
1. S&K Trailer: #220 (sudah tayang) atau #219 (10 butir)?
2. Quotation Distribusi: struktur harga (kolom unit, asal pick up, Reguler/Express) sebelum 3 opsi tabel.
3. Angka asli CC: Red line LCL, Udara, minimum LCL.
4. Kop B untuk BAST/MOM/PDF rate: ikut gaya quotation baru atau tetap?
5. Thread komentar Artifact quotation `4bd75a68-…` ("masih terpotong" sel Rp 5.000): menunggu perangkat/bahasa/bagian dari pemilik.
6. Data tol: ruas yang belum masuk dan tarif perkiraan (cari sumber atau isi manual).
7. Order Marketing → Tracking: koreksi ringkasan dan tabel logika DRAF sebelum gambar alur.
8. Tally/DSR Puma: format DSR yang biasa diterima Puma.
9. Legal: contoh template kontrak (pasal baku).
10. GPS: jawaban pertanyaan terbuka `RENCANA-GPS.md`.

---

## 5. Urutan kerja tim yang disarankan (searah dengan rancangan awal)
Langkah bernomor; yang bertanda ∥ boleh paralel oleh pembangun berbeda (satu pembangun = satu kelompok berkas).

1. Tutup PR terbuka: putuskan #219 vs #220; biarkan #229 selesai.
2. ∥ **Quotation Distribusi** (sepakati struktur → 3 opsi → Artifact → bangun). Berkas: `formulir-lini.js`, `app-core.js`, `dok-inti.js`, `i18n-en.js` (`DOK_EN`), prototipe `dok-lini-1.js`.
3. ∥ **Tracking: Pengaturan dibaca modul + PR8 SLA/POD fisik** (keputusan 15, 27, 55). Berkas: `daily-job-sla.js` + `functions/dailyjob-sla-inti.js`, `daily-job-kirim-*.js`, functions baru penjadwal SLA.
4. Tracking PR10 Pemberitahuan (setelah langkah 3, memakai `notif_pengaturan`).
5. Skor Tim tracking lengkap + jadwal inspeksi/kunjungan (gambar alur dulu untuk jadwal inspeksi bila ada pilihan UX).
6. Quotation lini lain satu per satu → Quotation Project → Prototipe 2 (alur pembuatan) → "Sepakat, bangun".
7. Order Marketing → Tracking (alur "Sepakati dulu" penuh, prototipe klik). Ini jembatan Quotation ↔ Tracking; dibangun setelah Beranda/Performa (sudah) dan sebaiknya setelah Quotation Project jelas.
8. Tally sheet + DSR Puma (prototipe klik dulu).
9. PDF BAST English, foto per tahap Trailer, Word gaya baru.
10. Baru setelah semua lini rampung: rancang Finance (O2C) menyeluruh. GPS saat mendesak.

Tiap langkah: uji fokus + tangkapan HP/desktop gelap/terang; review keamanan 4 lapis sebelum PR; PR → CI hijau → merge otomatis (aturan `CLAUDE.md`). Audit tema/i18n lengkap hanya di akhir sesi atas permintaan pemilik.

---

## 6. Tugas pemilik dan keamanan (pengingat, tanpa rincian)
- `docs/TUGAS-PEMILIK.md`: 10 tugas terbuka (#1 domain kustom, #2 `PASSKEY_DOMAIN`, #3–#4 Absensi, #5–#7 Biaya sistem, #8 GPS, #9 Tugas keamanan, #10 Cadangan Firestore).
- Temuan keamanan terbuka (`docs/keamanan/temuan-terbuka.md`, review 17 Des): **0 Kritis, 0 Tinggi, 5 Sedang, 2 Rendah**.

---

## 7. Perintah pembuka sesi baru (siap tempel)
```
Baca docs/kesepakatan/serah-terima-tim.md lebih dulu, lalu dokumen acuan untuk bagian yang saya pilih. Jangan membaca riwayat chat. Lanjutkan dari langkah <nomor> di bagian 5 ("Urutan kerja tim"). Ikuti CLAUDE.md, termasuk "Sepakati dulu, baru bangun" untuk fitur baru dan pop-up pilihan berbahasa Indonesia.
```
Untuk satu bagian saja, ganti kalimat terakhir, misalnya: "Kerjakan Quotation Distribusi (bagian 2.2 butir 1)" atau "Kerjakan Tracking PR8 SLA dan POD fisik (bagian 2.3 butir 2)".

## 8. Cara memperbarui berkas ini
Setiap sesi yang menyelesaikan atau memulai pekerjaan di daftar ini memperbarui baris terkait (pindahkan ke "Selesai" dengan nomor PR, tambah keputusan baru di bagian 4, perbarui tanggal di atas). Rincian teknis tetap di dokumen kesepakatan masing-masing; berkas ini hanya peta dan titik temu.
