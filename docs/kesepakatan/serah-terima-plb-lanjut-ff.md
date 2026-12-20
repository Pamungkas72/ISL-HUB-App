# Serah terima: PLB selesai (prototipe), lanjut Freight Forwarding (20 Des 2026)

Baca berkas ini lebih dulu di sesi baru; tidak perlu membaca riwayat chat.

## Selesai
- **Prototipe PDF Gudang PLB dinyatakan cukup** oleh pemilik. Rincian keputusan, blok, S&K, saklar/isian, tabel logika: `docs/kesepakatan/quotation-plb.md`.
- Prototipe tersimpan di repo: `docs/kesepakatan/prototipe/quotation-seragam/` (`dok-lini-2.js`, blok `3. PLB`; buka `index.html#plb`). Branch `claude/festive-bardeen-j1an3r`, PR https://github.com/Pamungkas72/ISL-HUB-App/pull/239 (CI belum dicek, tidak ada perubahan kode aplikasi).
- Artifact prototipe (hanya owner): slug `4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c`, https://claude.ai/artifact/AK2NYD2QG4s5j29RqpuVTh, versi terakhir `1797763059-c056`. Artifact bisa lebih baru dari repo; ambil dulu dengan `read_file`, jangan menimpa Artifact dari repo.

## Belum
- **Penerapan PLB ke aplikasi**: PLB di aplikasi masih mesin `pilih` (`LINI.gudang_plb`, `public/js/formulir-lini.js` ±baris 1185), katalog generik. Perlu keputusan arsitektur (mesin baru seperti Gudang, atau sesuaikan `pilih`), pengemasan halaman otomatis di renderDok, terjemahan EN (`DOK_EN`), uji (`uji-asap`). Pemilik menjawab "Bangun ke aplikasi", tetapi sesuai `CLAUDE.md` perlu persetujuan "Sepakat, bangun" setelah tabel logika; belum dikerjakan.
- Thread Artifact terbuka: susunan dokumen BC pemasukan/pengeluaran `1f15cf4c-71f1-487d-a8c2-5ba8e6ec94c8` (menunggu tim customs), desain storage `eb451100-...`.
- Angka tarif PLB di prototipe adalah contoh.

## Tugas sesi baru: revisi template Freight Forwarding (FF)
- Dokumen prototipe: `Q2.daftar({ id: 'ff', ... })` di `dok-lini-2.js` (blok `6. Freight Forwarding`, data `ff`). Masih gaya lama (tabel biru tebal), contoh Air freight import EXW.
- Pelajaran dari PLB yang berlaku untuk FF:
  - Pakai gaya tabel Gudang/Depo (`kartu(...).replace('isl-kartu"','isl-kartu g-b"')`, `g-2` untuk dua kolom tarif); lencana huruf lewat `sec`.
  - Bila pemilik minta layanan bisa terbit/tidak: pakai `opsi` + `buat(o)` dan pengemas otomatis `pakPLB`/`muat`/`potong` (ukur tinggi di DOM, tabel dipecah per baris, S&K per butir, TTD ikut penutup) agar tak ada gap.
  - S&K ringkas (gabungkan butir), kata kunci tebal, saklar per butir, isian (TOP, dll.), butir lokasi/alamat bila relevan; lampiran foto bila perlu.
  - Revisi chat atau komentar Artifact: terapkan, uji, `publish_files` (mode patch, `base_version` dari `get_artifact`), balas thread (`reply_comment`), pesan chat tidak punya thread.
- Alat uji (pakai ulang, `NODE_PATH=/opt/node22/lib/node_modules`): `docs/kesepakatan/prototipe/alat/tangkap.js <html> <png> <w> <h> [hash]` (`FULL=1` halaman penuh; "ok" = tanpa galat JS), `cek-luapan.js`, `cek-revisi.js`. Cek sintaks `node --check dok-lini-2.js`. Catatan: `cek-luapan` menandai `gudang` gagal sejak sebelum perubahan PLB (bukan dari PLB).
- Salinan kerja Artifact yang dipakai sesi ini ada di scratchpad sesi lama dan **tidak boleh diandalkan**; ambil ulang dari Artifact.

## Perintah pembuka siap tempel
> Baca `docs/kesepakatan/serah-terima-plb-lanjut-ff.md`, lalu kita revisi prototipe PDF quotation template Freight Forwarding (Artifact slug 4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c, dokumen `ff`). Ikuti aturan CLAUDE.md. Tampilkan prototipenya dan saya revisi lewat komentar Artifact.
