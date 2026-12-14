# Serah terima: Quotation seragam + Project (titik lanjut, 14 Des 2026)

Baca berkas ini lebih dulu; tidak perlu membaca riwayat chat. Keputusan lengkap ada di `quotation-seragam.md` (tabel "Keputusan pemilik").

## Status
- Tahap: **prototipe 1 (desain PDF), masih revisi lewat komentar Artifact**. Pemilik memilih "Masih revisi PDF" (14 Des); prototipe 2 belum dimulai.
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

## Langkah berikut
1. Tunggu komentar revisi PDF lain dari pemilik.
2. Setelah pemilik menyatakan desain PDF final: **prototipe 2** = alur pembuatan bertahap (Customer → Pilih layanan → Harga → Dokumen → Terbitkan; 1 lini = quotation lini, ≥ 2 lini = Project; hal internal dilipat; pratinjau langsung di desktop), 3 opsi gambar HP + desktop dulu.
3. Lengkapi tabel logika, minta persetujuan "Sepakat, bangun" (pop-up), baru bangun di aplikasi (`public/js/dok-inti.js` DOC_CSS, `app-core.js` renderDok/kopSuratHtml, `formulir-lini.js`). Catatan bangun: kontak kaki dari profil akun penerbit (fallback telepon/email kantor), terjemahan EN di `DOK_EN`, uji asap `tests/asap/uji-semua-lini.js` + `uji-asap.js`.
