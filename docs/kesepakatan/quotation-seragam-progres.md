# Serah terima: Quotation seragam + Project (titik lanjut, 14 Des 2026)

> **Status terbaru semua bagian (18 Des 2026): `serah-terima-tim.md`.** Berkas ini rincian quotation sampai 15 Des.

Baca berkas ini lebih dulu; tidak perlu membaca riwayat chat. Keputusan lengkap ada di `quotation-seragam.md` (tabel "Keputusan pemilik").

## Status
- (Ringkasan awal; lihat "Serah terima sesi 15 Des" di bawah untuk status terbaru) Tahap: **prototipe 1 (desain PDF), masih revisi lewat komentar Artifact**. Pemilik memilih "Masih revisi PDF" (14 Des); prototipe 2 belum dimulai.
- **Kode aplikasi belum diubah sama sekali.** Belum ada PR (prototipe saja). Branch: `claude/jolly-brahmagupta-bph7vf`.
- Artifact: slug `6b4f3f00-a047-4762-a40d-b447dfefcb9e`, https://claude.ai/artifact/EFZWBQhPzaHrxbqehQLP4q, versi terakhir `1797223161-888f` (akses: owner). Terbitkan ulang dengan `publish_files` (mode patch, `base_version` = versi terakhir; ambil dulu dengan `get_artifact` bila ragu).
- Semua komentar sudah dibalas. Thread terbuka (diskusi): kepala surat, kop layanan, "tertumpuk", kontak marketing, TTD customer, pita bertumpuk (14 Des). Thread selesai di-resolve.

## Revisi yang sudah diterapkan (semua 13 dokumen, ID + EN)
1. Kop opsi B: alamat ringkas 2 baris + pita 7 layanan ISL (anti tumpuk: `text-size-adjust:100%`, item `flex:none` + `gap:7px`, huruf dikecilkan otomatis di `Q2.pas`).
2. Kepala opsi C: Perihal/Kepada Yth./Alamat/UP baris berlabel, kotak tetap 118 px, teks panjang mengecil lalu "…".
3. Kaki opsi C: kiri "Surat Penawaran No. … · Hal i/n", kanan chip WA + email marketing akun penerbit (tanpa nama, nama sudah di TTD).
4. PPN hanya di S&K, tidak ada catatan PPN di bawah tabel.
5. TTD customer opsi B: kotak formulir; petunjuk "Tanda tangan & cap perusahaan" dan label Nama/Jabatan/Tanggal memakai huruf latin sambung (Dancing Script, OFL, di `font.css` sebagai `ISLScript`), pudar, tidak kapital.

## Berkas
- Prototipe: `docs/kesepakatan/prototipe/quotation-seragam/`: `index.html` (penampil, ID/EN, HP/desktop), `kerangka.js` (`Q2`: kop, kop2, halaman/kaki, ttd, sk, pas; `PENERBIT` contoh), `seragam.css` (komponen v2 + semua revisi, ditimpa berurutan di akhir), `dok-project.js`, `dok-lini-1.js` (depo, cc, trailer, distribusi), `dok-lini-2.js` (sewa unit, gudang, plb, sewa container, open yard, ff, bebas, bebas-project), `doc.css` (salinan DOC_CSS), `font.css` (base64, besar: jangan dibaca utuh), `logo.js` (base64).
- Alat uji (pakai ulang): `docs/kesepakatan/prototipe/alat/`
  - `cek-luapan.js <index.html>`: semua dokumen HP 390 + desktop, galat JS/luapan. Harus 0 `"lolos": false`.
  - `cek-revisi.js <index.html absolut>`: pita, kepala, kop, chip kaki tiap halaman, TTD kotak formulir. Harus 0 `GAGAL` (26 OK).
  - `tangkap.js <html> <png> <w> <h> [hash]`.
  - Jalankan dengan `NODE_PATH=/opt/node22/lib/node_modules node …`.

## Cara kerja revisi (hemat token, CLAUDE.md "Revisi hemat token")
1. Komentar Artifact masuk → cari baris dengan `grep`, edit langsung `seragam.css`/`kerangka.js`/`dok-*.js` (tambahkan aturan CSS baru di akhir).
2. Jalankan `cek-luapan.js` dan `cek-revisi.js`; lihat paling banyak satu tangkapan potongan area yang berubah.
3. Catat keputusan di `quotation-seragam.md`, commit + push, `publish_files` berkas yang berubah, balas thread (`reply_comment`; `continues_reply_id` bila melanjutkan balasan sendiri), resolve bila perbaikan kecil selesai.
4. Permintaan desain baru = 3 opsi (satu sub-agent membuat salinan di scratchpad + gambar gabungan HP/desktop), kirim gambar lalu pop-up, rekomendasi di urutan pertama.

## Serah terima sesi 14 Des (akhir sesi Customs Clearance)
**Selesai: template Customs Clearance (CC) dan Depo Container dinyatakan cukup oleh pemilik (Depo ditegaskan 14 Des, tanpa perubahan lagi).** Keputusan lengkap di `quotation-seragam.md` (baris 14 Des). Ringkas:
- Tabel harga: satu matriks Green/Red; pita Laut FCL, Laut LCL, Udara, Kepabeanan PIB/PEB (satu tarif tanpa Green/Red, ada baris Tambahan item per item di atas 15 item); halaman 1 sampai PIB, halaman 2 hanya "Dokumen & layanan lain" (satu harga, tanpa header Green/Red).
- Gaya: font nominal Jakarta (`.rp` kecil biru superskrip), nominal rata kanan; pita bagian putih bersih dengan ikon bulat berwarna (b1..b5); sel pojok chip Tj. Priok (kapal) dan CGK (pesawat).
- **Berlaku semua quotation (sudah di `kerangka.js`/`seragam.css`)**: kop lanjutan opsi B (logo 44 px + nama perusahaan), kepala surat opsi A (Kepada Yth. dan UP satu baris, kotak 96 px).
- Versi Artifact terakhir: `1797231630-3f66`. Branch sesi: `claude/funny-noether-2gtee4` (sudah di-push; tidak ada PR).

**Terbuka**
- Thread komentar `4bd75a68-c18a-424c-9c5f-eaa231dd4070` ("masih terpotong" di sel Rp 5.000): tidak bisa direproduksi, sudah ditanya perangkat/bahasa/bagian; menunggu jawaban pemilik.
- Angka asli Red line LCL, Udara, minimum LCL belum diberikan (kini angka contoh).
- Lini lain **belum** memakai gaya baru: Distribusi, dan lainnya (`dok-lini-1.js`/`dok-lini-2.js`), plus tabel CC di dokumen Quotation Project (masih gaya lama).

**Trailer selesai diterapkan (opsi C, 14 Des), menunggu revisi komentar Artifact. Langkah sesi berikut: seragamkan lini lain (Distribusi dst.)** (pemilik memilih Trailer berikutnya, 14 Des; minta digambar dulu 3 opsi HP + desktop sebelum memilih. Struktur tabel Trailer: A Import/Export per lokasi gudang 20/40 ft + Flatbed/Lowbed Cibitung, B REPO, C Domestik)
1. Baca berkas ini + `quotation-seragam.md`, lihat bagian CC di `dok-lini-1.js` (helper `mn, mc, mx1, mx2, mxg, bd, ik, ccHead, ccT`) dan komponen `.q2-mx` di `seragam.css` sebagai acuan.
2. Per lini: tanyakan struktur harga lini itu (jalur/kolom apa, apa ada satuan tambahan), buat 3 opsi tabel (gambar HP + desktop, pop-up), baru terapkan; kop/badan/S&K tidak diubah kecuali diminta.
3. Pelajaran: setelah mengedit `dok-lini-*.js` selalu jalankan `tangkap.js` (hanya ini yang menangkap galat JS, mis. deklarasi ganda) + `cek-luapan` + `cek-revisi`; skrip mockup scratchpad memuat CSS lewat `file://` (path literal). Font hanya ISLInt, ISLPJS, ISLScript (ISLPop italic, jangan dipakai).
4. Prototipe 2 (alur pembuatan bertahap) tetap menunggu desain PDF semua lini final.

## Langkah berikut
1. Tunggu komentar revisi PDF lain dari pemilik.
2. Setelah pemilik menyatakan desain PDF final: **prototipe 2** = alur pembuatan bertahap (Customer → Pilih layanan → Harga → Dokumen → Terbitkan; 1 lini = quotation lini, ≥ 2 lini = Project; hal internal dilipat; pratinjau langsung di desktop), 3 opsi gambar HP + desktop dulu.
3. Lengkapi tabel logika, minta persetujuan "Sepakat, bangun" (pop-up), baru bangun di aplikasi (`public/js/dok-inti.js` DOC_CSS, `app-core.js` renderDok/kopSuratHtml, `formulir-lini.js`). Catatan bangun: kontak kaki dari profil akun penerbit (fallback telepon/email kantor), terjemahan EN di `DOK_EN`, uji asap `tests/asap/uji-semua-lini.js` + `uji-asap.js`.

## Serah terima sesi 15 Des (rilis Depo, CC, Trailer ke aplikasi; berikutnya Distribusi)
**Status: Depo, Customs Clearance (CC), dan Trailer dinyatakan cukup oleh pemilik (PDF + form) dan sudah dibangun ke aplikasi.** Prototipe Artifact (slug `6b4f3f00-a047-4762-a40d-b447dfefcb9e`) memuat desain final ketiganya; Trailer tinggal satu template ("Trucking Trailer") dengan bilah pilihan simulasi Head/Sasis.

**Di aplikasi (PR #214 bagian bersama + CC/Depo; PR #216 NPWP; PR sesi ini Trailer + form):**
- Bersama semua lini baru: kop B, kepala q2 (Perihal + NPWP satu baris, UP, Alamat; warna navy), kaki berkontak, TTD kotak, PPN hanya di S&K (pemilih PPN dihapus). Dokumen terbit lama dibekukan (flag `q2:true` hanya dokumen baru).
- Depo: `q2:true`. CC: blok matriks `jenis:'mx'` (Green/Red). **Trailer: blok baru `jenis:'rt'` + `q2:true`** (`taruhRt` di `app-core.js`, CSS `.tq/.tc/.rc/.cp/.q2-l/.q2-hd` di `dok-inti.js`): pita A/B/C berikon, kolom 20/40 ft 130 px (biru/oranye pekat), label "Head Tronton" (Engkel = default, tidak tampil), lencana sasis oranye pipih (Flatbed/Lowbed/Dolly; Skeleton default tanpa lencana), paragraf pembuka mengikuti blok terbit (`FL.rincianDok`).
- Form (HP + desktop): Trailer per baris harga ada saklar **Head Tronton** (`hd:'tronton'`) dan chip **Flatbed | Lowbed | Dolly** (field `bnt` lama dipakai; tanpa pilihan = Skeleton; "+ Sasis lain" untuk rute dengan beberapa sasis). CC: pita berikon senama PDF dan matriks Green/Red berdampingan (kartu dua kolom di HP). Depo: label kolom dirapikan, aksi sekunder diredam.
- Teks baru punya terjemahan EN (`i18n-en.js`, `DOK_EN`).

**Belum / tidak diubah:** BAST/MOM/PDF rate tetap gaya lama (keputusan kop B menunggu pemilik); Word (docx) belum; tabel CC di dokumen Quotation Project masih gaya lama; angka asli Red line LCL/Udara/minimum LCL belum ada (angka contoh); thread komentar "terpotong" sel Rp 5.000 (`4bd75a68-…`) menunggu jawaban; blok pilihan "Kelompok di tabel" CC disembunyikan dari form baru (layanan "Lainnya" bisa dipindah masuk tapi tidak keluar) dan ganti nama blok Green/Red/Airport dihilangkan.

**Langkah sesi berikut: seragamkan Trucking Distribusi (dan lini lain) gaya sama.**
1. Baca berkas ini + `quotation-seragam.md`; acuan implementasi: Trailer (`LINI.trucking_trailer` `dok()`, `taruhRt`) dan CC (`taruhMx`) di `formulir-lini.js` / `app-core.js`; acuan prototipe: `dok-lini-1.js` (Distribusi di bagian "4. TRUCKING DISTRIBUSI", `dist`, `dH`, `dr`) dan `seragam.css`.
2. Tanyakan struktur harga Distribusi (kolom CDE/CDD/FUSO/TRONTON, per asal pick up, Reguler/Express), buat **3 opsi tabel** (gambar HP + desktop, pop-up), revisi lewat komentar Artifact; baru PDF final.
3. Setelah PDF cukup: terapkan ke app (dok + form seperti sesi ini). Form: gambar opsi dulu bila ada pilihan UX; pakai pola saklar/chip ringkas seperti Trailer.
4. Setelah semua lini diseragamkan: prototipe 2 (alur pembuatan bertahap Customer → Layanan → Harga → Dokumen → Terbitkan) dan tabel CC di Quotation Project.
5. Pelajaran: prototipe jangan didorong ke branch tiap perubahan kecil saat PR berjalan (CI mengulang; hook Stop memaksa push); simpan beberapa perubahan lalu push sekali. Nama kelas CSS baru jangan bentrok (`.pn` sudah dipakai ikon oranye; dipakai `.pnp`).

## Distribusi: revisi lewat komentar (22 Des 2026)
- Judul blok "Satu asal"/"Rute berpasangan"/"Tarif rute" dihapus; alamat pick up jadi chip sebaris dengan Jenis box dan Satuan; nominal rata tengah. Berlaku di prototipe dan aplikasi (PR #247, bersama perbaikan garis dan pita kop).
- Terbuka: pilihan periode storage Gudang (harian/mingguan/bulanan) belum ada di aplikasi.
