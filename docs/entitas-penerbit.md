# Entitas penerbit dokumen (catatan pemilik, 7 Des 2026)

Grup punya dua entitas. Dokumen bisa terbit atas nama salah satunya.

| Kode | Nama resmi | Singkatan | Logo | Dipakai untuk |
|---|---|---|---|---|
| `isl` | PT Indo Sukses Logistik | ISL | gambar **cap perusahaan** di profil akun (`PENG.aset.cap`); cadangan `public/js/logo.js` bila belum diunggah | bawaan semua dokumen |
| `lpc` | PT Liani Prima Cahaya Logistik | LPCL | `public/img/logo-lpcl.jpg` (latar marun) | biasanya sewa-menyewa kendaraan |

Aturan:
- LPCL adalah anak perusahaan ISL. **Alamat, telepon, email, dan tagline LPCL sama dengan ISL**; yang berbeda hanya nama, singkatan, logo, dan tulisan cap.
- Entitas dipilih **tepat sebelum cetak/terbit** (jendela "Cetak atas nama perusahaan"). Pilihan hanya mengganti template PDF: kop, cap, nama perusahaan di kolom TTD, dan kaki. Isi dokumen tidak berubah.
- Bingkai tema-b dan susunan kop tetap sama untuk kedua entitas (aturan Desain PDF seragam di `CLAUDE.md`).
- Berlaku untuk BAST/inspeksi kendaraan (prototipe: `docs/kesepakatan/tracking-inspeksi-bast.md`) dan **nanti untuk fitur Legal**: kontrak sewa-menyewa kendaraan sering terbit atas nama LPCL. Rancang fitur Legal dengan pilihan entitas yang sama.
- **Logo ISL di kop** (keputusan pemilik, 7 Des 2026): diambil dari gambar cap perusahaan yang diunggah di profil akun (sumber sama dengan cap di kolom TTD quotation). Berlaku untuk kop surat dan dokumen lain yang butuh logo entitas. Bila cap belum diunggah, pakai logo bawaan `logo.js`.
- Pilihan entitas juga berlaku untuk **Berita Acara dan Surat Jalan** (7 Des 2026).
- **Ukuran logo di dokumen** (keputusan pemilik, 7 Des 2026): logo asli (ISL `logo.js`, LPCL `img/logo-lpcl.jpg`), bukan kotak inisial. Dokumen formal (BAST, inspeksi, Berita Acara) di kop: ISL tinggi 72 px (sama dengan kop quotation), LPCL 50 px. Dokumen operasional (Surat Jalan/DO, Tally sheet) di samping judul: ISL 46 px, LPCL 32 px. LPCL lebih pendek karena logonya melebar.
- **Aksen dokumen LPCL** (keputusan pemilik, 7 Des 2026): dokumen atas nama LPCL memakai warna logo Liani menggantikan biru–oranye ISL: marun `#74013C` (pengganti biru tua), `#A3123F` (pengganti biru), merah `#D8012D` (pengganti oranye). Berlaku untuk strip/bingkai, pita diagonal, garis kop, judul blok, kata beraksen, lencana, dan garis kaki. Diterapkan lewat kelas `.lpc` pada lembar dokumen.
- **Nomor dokumen dibedakan per entitas** di semua dokumen (keputusan pemilik, 7 Des 2026): format `ENTITAS/JENIS/YYMM/urut`, contoh `ISL/DO/2612/027` dan `LPCL/DO/2612/014`. Pola sama dengan nomor quotation (`R.nomorResmi`). Urutan terpisah per entitas dan per jenis (DO, BA, BAST, nanti kontrak), mulai ulang tiap bulan. Nomor dibuat sistem saat terbit, setelah entitas dipilih.
- **Quotation dan MOM** (keputusan pemilik, 7 Des 2026): ikut punya pilihan entitas, **bawaan ISL**. Entitas dipilih **saat terbit** (nomor dibuat saat itu dengan kode entitas, urutan terpisah per entitas); cetak ulang selalu memakai entitas yang tersimpan. Quotation versi Word memakai kop tema-b yang sama dengan PDF.
- **Batas LPCL dan teks dokumen** (keputusan pemilik, 8 Des 2026): pilihan LPCL di quotation hanya untuk lini Sewa unit dan Trucking (Trailer dan Distribusi: `sewa_unit`, `trucking_trailer`, `distribusi_kecil`); lini lain selalu ISL tanpa dialog. Untuk LPCL, semua sebutan "PT Indo Sukses Logistik" di teks dokumen (pembuka, S&K, catatan) diganti nama LPCL saat render (PDF, pratinjau, Word; id dan en), dan baris rekening S&K memakai "Rekening LPCL" dari Pengaturan dokumen > Kop surat (`PENG.kop.lpcBank/lpcNo/lpcAtas`); bawaan dari pemilik: Bank Mandiri, No. 1200012500695, a.n. PT Liani Prima Cahaya Logistik (isian Pengaturan menimpa; peringatan di dialog entitas hanya muncul bila rekening tak terbaca). Di dokumen selalu nama lengkap perusahaan; "LPCL" hanya untuk nomor dokumen dan label singkat UI.
