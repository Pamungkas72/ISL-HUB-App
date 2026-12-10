# Aturan dokumen cetak (ringkasan keputusan pemilik)

Satu daftar untuk semua dokumen yang dicetak/diunduh sistem. Sumber: CLAUDE.md (Desain PDF seragam, Bahasa dokumen), `docs/entitas-penerbit.md`, `docs/kesepakatan/tracking-inspeksi-bast.md`, `docs/kesepakatan/tally-puma-dsr.md`, dan prototipe BAST/BA/SJ/Tally (7 Des 2026). Fungsi acuan: `DOC_CSS`, `kopSuratHtml`, `renderDok` (app-core.js), logo `js/logo.js`.

| # | Aturan | Rincian |
|---|---|---|
| 1 | **Kertas A4** | Tiap halaman lembar A4 terpisah: 794 × 1123 px (210 × 297 mm), `.isl-page`; PDF jsPDF `format: 'a4'`; cetak `@page { size: A4; margin: 0 }`. Laporan tabel lebar boleh A4 mendatar. |
| 2 | **Pemecahan halaman** | Isi panjang dipecah per blok/baris tabel ke halaman berikutnya; tidak ada blok, baris, kotak TTD, atau foto yang terpotong. Judul blok ikut pindah bersama isinya; tabel yang terpecah mengulang baris judul. Halaman lanjutan memakai kop ringkas "(lanjutan)". Hindari halaman setengah kosong bila isi masih muat. |
| 3 | **Bingkai tema-b** | Strip gradien kiri, pita diagonal kanan atas, aksen bawah. Dipakai semua dokumen. |
| 4 | **Kop vs aksen** | Formal (quotation, BAST/inspeksi, berita acara, invoice, kontrak, surat) = kop penuh: logo + garis pemisah + nama PT, tagline, alamat, garis gradien. Operasional (SJ/DO, tally, laporan, rekap, daftar, tanda terima, label) = tanpa kop: logo kecil, judul beraksen oranye, garis gradien. Ragu → tanya pemilik. |
| 5 | **Kaki halaman** | "PT … · <judul> No. <nomor> · Hal x/n" di setiap halaman, garis atas tipis (oranye untuk operasional). |
| 6 | **Entitas penerbit** | ISL atau PT Liani Prima Cahaya Logistik (LPCL), dipilih saat cetak; hanya mengganti logo, nama, cap, kaki, nomor. Nomor `ENTITAS/JENIS/YYMM/urut`. |
| 7 | **Logo asli** | ISL dari cap/logo profil akun (cadangan `logo.js`), LPCL `img/logo-lpcl.jpg`; bukan kotak inisial. Tinggi: kop formal ISL 72 px / LPCL 50 px; operasional ISL 46 px / LPCL 32 px; kop lanjutan ±30 px. |
| 8 | **Aksen LPCL** | Dokumen atas nama LPCL: biru tua → marun `#74013C`, biru → `#A3123F`, oranye → merah `#D8012D` (bingkai, garis, judul blok, lencana, kaki, cap). |
| 9 | **TTD dan cap** | Kotak TTD sama besar per dokumen (±130–150 px di A4): label peran, area TTD, "(nama jelas)" bertitik, jabatan/Tgl-Jam. TTD + cap **di tengah**, saling menumpuk; **TTD 100% di bawah, cap opasitas 30% di atas**. Pihak tanpa kewenangan cap (mis. driver) hanya "TTD". |
| 10 | **Isian manual** | Kolom yang diisi tangan diberi titik-titik "……" dengan ruang cukup; dokumen bisa dicetak kosong atau terisi dari data. |
| 11 | **Bahasa dokumen** | Bila dokumen English, seluruh teks statis English (judul, label, satuan, S&K, kaki); isian bebas user tetap. |
| 12 | **Salinan (SJ/DO)** | Kertas karbon 2–5 rangkap (A4, continuous form 9,5" × 11", kustom) dengan strip warna + label rangkap di kaki, atau HVS A4 dibagi 2 (A5) dengan label "Salinan n · <label>" dan garis potong. Label bisa diubah. |
| 13 | **Foto** | Lampiran foto di halaman tersendiri (BAST hal 2): foto bertanda (T-n / sisi), cap waktu + koordinat, keterangan. |
| 14 | **Tabel** | Judul kolom rata tengah; kolom nomor sempit, kolom keterangan lebar; baris tetap satu tinggi. |
| 15 | **Bagikan & cetak** | Setiap dokumen terbit langsung siap dibagikan dan dicetak di HP/desktop: tautan pendek (`tautanBagi()`, mis. `/b/<token>`), Salin, WhatsApp, Bagikan file PDF (HP lewat Web Share file), Email (desktop), Unduh PDF, Cetak. Desktop WhatsApp hanya tautan; file lewat Unduh PDF. |

## Hasil audit aplikasi (7 Des 2026)

| Dokumen | Berkas | Status |
|---|---|---|
| Quotation (PDF/pratinjau) | `app-core.js` | Sesuai; TTD 100% di bawah, cap 30% di atas (PR 173) |
| Quotation (Word) | `app-core.js` `buatDocx` | Diperbaiki: cap 30% di atas TTD; kop tema-b (logo entitas, garis pemisah, garis gradien, kaki) dengan aksen LPCL bila entitas LPCL |
| Rate disetujui | `app-core.js` `unduhRatePdf` | Diperbaiki: kop penuh, pemecahan halaman ukur DOM (`alirHalaman`), kaki seragam |
| Laporan performa (HTML) | `app-core.js` `pdfLaporan` | Diperbaiki: logo kecil, pemecahan halaman ukur DOM, kaki "PT …" |
| Ringkasan quotation (ekspor) | `app-core.js` `rgEkspor` | Diperbaiki: logo, garis gradien, bingkai, kaki Hal i/n |
| Profil fasilitas | `profil-fasilitas.js` | Diperbaiki: tanpa skala, dipecah per bagian, logo, kaki Hal i/n |
| Laporan Daily Job (3 lini) | `daily-job-pdf*.js` | Diperbaiki: logo asli (bukan teks "ISL HUB"), bingkai, kaki seragam |
| Laporan master/uang jalan | `laporan-pdf.js`, `uang-jalan-pdf.js` | Diperbaiki: logo, bingkai, kaki seragam |
| Ekspor sales, master rute | `sales.js`, `master-rute-harga.js` | Diperbaiki: aksen + kaki seragam lewat `PdfAksen` |
| BAST, SJ/DO, BA | `daily-job-bast*.js`, `daily-job-sj*.js`, `daily-job-ba*.js` | Dibangun 10 Des 2026 (PR 178, 180, BA); dokumen English menyusul |
| Tally | prototipe | Belum dibangun |

Bantuan bersama: `public/js/pdf-aksen.js` (`PdfAksen.logo/gradien/selesai`) untuk PDF jsPDF; `alirHalaman` (app-core.js) untuk PDF HTML.

**Selesai (7 Des 2026):** pilihan entitas ISL/LPCL untuk quotation dan MOM (dialog "Cetak atas nama perusahaan", nomor `LPCL/...` dan `MOM/LPCL/...` dengan urutan terpisah); kop Word quotation tema-b.

**Menunggu keputusan pemilik:** `uang-jalan.js` lama (A5, tidak dipakai) dihapus atau tidak.
