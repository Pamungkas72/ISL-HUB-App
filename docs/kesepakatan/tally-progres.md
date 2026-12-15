# Serah terima: Tally Sheet & DSR Puma (prototipe)

Berkas progres untuk sesi berikutnya. **Baca ini lebih dulu**, jangan membaca ulang riwayat chat.

## Status
- Tahap: **"Sepakati dulu" tahap 2 (prototipe)**. **Kode aplikasi belum dibangun**; menunggu pemilik menyetujui "Sepakat, bangun".
- Prototipe (Artifact): https://claude.ai/artifact/WjFKqRUXsD1WpTqD6ArKpE
  - slug `f0bf1660-bf51-4f1a-b303-6d15d3dc1193`, versi terakhir `1797294308-6a5e` (15 Des 2026, sudah memuat keputusan 1-6).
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

## Keputusan pemilik 15 Des 2026 (pertanyaan terbuka 1-6 terjawab)
| # | Keputusan | Dampak pada prototipe (sudah diterapkan 15 Des) |
|---|---|---|
| 1 | File scan: **satu file gabungan + kolom "No. Mobil"** | Ganti impor per mobil jadi satu unggahan; template Excel tambah kolom Mobil |
| 2 | Tally di aplikasi: **ringkas** (jumlah palet + total karton + foto) | Form tally per mobil tanpa rincian per palet |
| 3 | Impor file scan: **Checker + Ops** | Tombol impor tampil untuk kedua peran |
| 4 | Case ID di mobil lain: **cukup ditandai "salah mobil"**, tidak dipindah | Masuk daftar pengecualian DSR |
| 5 | Kontak Head tracking: **dipasang di kaki PDF DSR** | Kaki DSR: "... | Info Head tracking 0812-xxxx-1102 | Hal i/n" |
| 6a | Tautan DSR `/r/<token>` berlaku **7 hari** | Tampilkan masa berlaku di dialog bagikan |
| 6b | Foto: **PDF memuat foto kecil + tautan galeri penuh** | Blok foto PDF + tautan |
| 6c | **1 DN boleh terbagi ke beberapa mobil** (tujuan sama), bukan masalah. Yang wajib jelas: **daftar Case ID berada di mobil/nopol mana** | Hapus aturan "DN tidak dipecah"; log per karton dan rekap menampilkan Case ID per nopol |

## Pertanyaan terbuka
Tidak ada. Prototipe sudah diperbarui; berikutnya tahap 3-4.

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

## Keputusan kamera (15 Des 2026)
- Kamera pindai **hanya di HP**; desktop memakai scanner USB/Bluetooth atau impor Excel.
- Kamera **standby terus** setelah terbaca; tombol Jeda/Lanjut dan Hentikan. Mobil selesai: banner + Ganti mobil/Jeda, tidak pindah otomatis.
- Autofokus terkunci; hanya barcode **berpola Case ID dan ada di SPM sesi** diterima, barcode lain diabaikan tanpa dicatat salah.

## Pindai tanpa SPM + lokasi (15 Des 2026)
- Sesi bisa dimulai tanpa SPM: form Identitas kegiatan (tanggal, **Batch ke-**, lokasi muat/bongkar, checker). Cek yang butuh SPM tampil "menunggu SPM"; pola Case ID `^IDB2B\d{12}-R$` dan dobel tetap dicek.
- Pengingat SPM persisten; DSR "SEMENTARA · menunggu SPM", lalu terbit ulang final (versi lama = Revisi).
- Unggah SPM belakangan: dialog pencocokan lewat Case ID; kartu hasil "Ada n hal perlu dicek" atau "Semua sesuai"; blok hasil di DSR final.
- Lokasi kegiatan di Profil: muat utama **Pergudangan WSK** (Medan Satria, Bekasi), bongkar utama **Gudang MAP** (Pasir Angin, Cileungsi, Bogor); bisa diubah/ditambah.
- Terbuka: judul "Ada n hal perlu dicek" menjumlah Case ID (mis. 102); usul ganti jadi jumlah jenis masalah.

## Desain layar Pindai: Kokpit (15 Des 2026)
- Pemilik menolak 6 opsi KPI awal; memilih **Kokpit**: cincin ganda scan in/out, kartu scan di bawahnya, kartu info ringkas (mobil, Perlu dicek, SPM, DSR terbit, Arsip) dengan rincian di lembar bawah (HP) / panel (desktop). Artifact versi `1797311002-c17b`.
- Terbuka: judul "Perlu dicek" menghitung item (bukan jenis); definisi "salah mobil / DN berbeda"; angka KPI belum berhitung dari 0.
