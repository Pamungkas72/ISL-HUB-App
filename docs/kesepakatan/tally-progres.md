# Serah terima: Tally Sheet & DSR Puma (prototipe)

Berkas progres untuk sesi berikutnya. **Baca ini lebih dulu**, jangan membaca ulang riwayat chat.

## Status
- Tahap: **"Sepakati dulu" tahap 2 (prototipe)**. **Kode aplikasi belum dibangun**; menunggu pemilik menyetujui "Sepakat, bangun".
- Prototipe (Artifact): https://claude.ai/artifact/WjFKqRUXsD1WpTqD6ArKpE
  - slug `f0bf1660-bf51-4f1a-b303-6d15d3dc1193`, versi terakhir `1797293462-84f2` (15 Des 2026).
- Salinan sumber prototipe: `docs/kesepakatan/prototipe/tally-puma-dsr.html`. Sama dengan versi Artifact terakhir.
- Acuan keputusan lengkap: `docs/kesepakatan/tally-profil-customer.md` (bagian "Keputusan tambahan") dan `docs/kesepakatan/tally-puma-dsr.md`. Gambar ada di `docs/kesepakatan/gambar/tally-profil/`.

## Cara melanjutkan revisi prototipe
1. Salin `docs/kesepakatan/prototipe/tally-puma-dsr.html` ke scratchpad. Bila Artifact sudah diubah sesudah 15 Des, ambil versi live (`read_file`).
2. Edit lewat skrip Python replace (cek count==1), uji dengan Playwright HP 390 dan desktop 1280, lalu `list_files` + `publish_files` dengan base_version terbaru.
3. Balas komentar di thread (`reply_comment`). Resolve hanya perbaikan cepat yang tuntas.
4. Salin hasil ke `docs/kesepakatan/prototipe/tally-puma-dsr.html`, perbarui berkas ini dan `tally-profil-customer.md`, lalu commit + push.

Pola uji Playwright: klik `[data-a][data-x]`; mulai `c('prof','puma')`, lalu `c('ptab','cetak'|'dsr'|'atur')`; impor SPM `c('impor')`; layar Pindai & DSR `c('pm','pindai'|'dsr'|'xls')`.

## Isi prototipe saat ini (ringkas)
- **Halaman Tally**: Tally umum dan profil customer. Profil dibuat oleh Admin/Master lewat wizard 6 langkah.
- **Profil Puma**: tab Cetak tally | Pindai & DSR | Profil. Entitas dikunci ISL. Tab Impor SPM, Bagi mobil, dan Pindai terpisah sudah dihapus.
- **Cetak tally Puma**:
  - Lembar muat dan lembar bongkar dipisah; pilihan cetak Muat + bongkar / Muat saja / Bongkar saja. Tiap lembar **1 halaman A4 (Hal 1/1)**.
  - Tabel 2 blok × 24 = 48 palet (Palet ke- | Jumlah karton | Keterangan). Sisa ruang otomatis dibagi ke baris tabel.
  - TTD Checker / Admin gudang / Driver: hanya "TTD" dan "Nama jelas", tanpa jam dan tanpa cap.
  - Kaki satu baris: "Tally Sheet Muat No. … | Info Head tracking 0812-xxxx-1102 | Hal 1/1", tanpa nama PT.
- **Pindai & DSR (desain B "Pusat kerja")**:
  - Belum ada SPM: kartu "Mulai sesi pindai", tombol Impor SPM, dan 3 langkah.
  - SPM aktif: kartu "Sesi hari ini" berisi validasi, 4 KPI, progres scan in/out per mobil dengan chip sumber, tombol + Mobil, serta tombol Lanjut pindai dan Lihat & terbitkan DSR.
  - Layar Pindai: scanner USB/Bluetooth/Wi-Fi, kamera berbingkai fokus, impor Excel hasil scan, fase Muat · scan in / Bongkar · scan out, foto muat/bongkar.
  - Layar DSR: pratinjau PDF, lalu Terbitkan. DSR terbit bisa dibagikan lewat WA, Email, Unduh PDF, dan tautan pendek `/r/<token>`.
  - DSR terbit dan Arsip SPM (Opsi C per tanggal, Unduh Excel) selalu tampil di bawah.
- **Buat DSR dari file scan Excel** (untuk checker yang hanya mencatat tally, sementara scan dikerjakan gudang atau pihak ketiga):
  - Info sesi terisi dari sesi terakhir: lokasi dari riwayat, saran nama checker, draf tersimpan otomatis.
  - Ada tombol unduh template Excel (Case ID wajib; Jam scan dan Pemindai opsional).
  - Per mobil: file muat dan file bongkar, sumber file (Scan ISL / gudang pengirim / gudang penerima / pihak ketiga), dan periode muat/bongkar.
  - **Aturan jujur (keputusan pemilik 15 Des)**: jam per karton hanya ditulis bila tercatat aplikasi atau ada di file. Selain itu tampil "—", dan DSR menulis sumber file serta periode dari tally. **Jangan pernah membuat jam scan tiruan.**
- **PDF DSR**:
  - Halaman 1: resume, rekap per mobil, pengecualian, foto, sumber data per mobil.
  - Lampiran: **desain B, log per karton** (Case ID lengkap, DN, scan in, scan out, status), per mobil, dengan blok "Sumber data".

## Pertanyaan terbuka (tanyakan pemilik lewat pop-up)
1. File Excel dari gudang: satu file per mobil, satu file gabungan, atau gabungan dengan kolom mobil? Pemilik sempat ingin menjelaskan ulang kasusnya; jawaban terakhirnya adalah aturan jujur + periode di atas.
2. Data tally yang diinput ke aplikasi untuk dicocokkan di DSR: ringkas (jumlah palet + total karton + foto) atau per palet.
3. Siapa yang boleh mengimpor file scan: Checker + Ops, atau Ops saja.
4. Case ID yang tertukar mobil di file scan: dipindah otomatis atau cukup ditandai "salah mobil".
5. Baris kontak Head tracking ikut dipasang di PDF DSR atau tidak.
6. Lain-lain yang masih terbuka: masa berlaku tautan DSR, foto di PDF atau tautan galeri, aturan 1 DN tidak dipecah ke dua mobil.

## Catatan teknis prototipe
- Hitungan "Hal i/n" DSR memakai pemecah halaman `A4P` (grup 'x'); lembar tally bertanda `.sendiri` dihitung per lembar.
- Data contoh punya Case ID dobel (mis. 004005) untuk menguji cek "dobel"; ini disengaja.
- Komentar prototipe yang belum selesai ada di thread "DSR dari file scan" (pertanyaan Case ID tertukar mobil). Thread lain sudah dibalas dan ditandai selesai.

## Langkah berikut
1. Jawab pertanyaan terbuka 1–5 bersama pemilik, lalu perbarui prototipe.
2. Tahap 3: lengkapi tabel logika di `tally-profil-customer.md` (scan aplikasi vs file, status mobil paralel, tally vs scan).
3. Tahap 4: minta persetujuan "Sepakat, bangun". Setelah itu bangun sesuai CLAUDE.md (orkestrator Opus, pembangun Sonnet, QA Haiku), buat PR, dan merge setelah CI hijau.

## Kalimat pembuka sesi berikutnya
> Lanjutkan prototipe Tally Sheet & DSR Puma. Baca dulu `docs/kesepakatan/tally-progres.md` di branch `claude/practical-mayer-7x2kix`, lalu lanjutkan dari "Pertanyaan terbuka".
