# Serah terima: revisi prototipe quotation seragam (18 Des 2026)

Baca ini lebih dulu; jangan baca ulang riwayat chat. Rincian lama: `quotation-seragam-progres.md`, `quotation-seragam.md`, `serah-terima-tim.md`.

## Tujuan
Pemilik merevisi desain PDF tiap lini lewat **komentar Artifact**. Sesi membalas tiap thread, mengubah prototipe, menguji, menerbitkan ulang, lalu (setelah desain lini final) membangun ke aplikasi.

## Selesai
- **Depo**: final, sudah di aplikasi (PR #232 merged): S&K 10 butir, sapaan Bapak/Ibu per PIC, kepala dan TTD q2.
- **CC, Trailer**: final, sudah di aplikasi sebelumnya.
- **Distribusi**: komentar pemilik selesai (18 Des). Di prototipe: dua blok (satu asal banyak tujuan, rute berpasangan + multi drop vertikal), kolom Long, catatan sub-baris, kolom Rute dengan panah, tabel berkotak + kolom No, kolom Layanan di kanan rute bila jenis unit <=3, judul kolom tebal rata tengah, teks hitam (keterangan hitam lembut), judul blok dan chip besar, S&K 11 butir (`distribusi-sk.md`), 2 lembar A4.
- **Distribusi ke aplikasi**: selesai, PR #233 merged (18 Des): S&K 11 butir (migrasi aman), tabel berkotak + No + Layanan, judul/teks/ukuran sesuai prototipe, English. **Belum didukung data aplikasi**: multi drop (alur vertikal + butir S&K multi drop), blok "rute berpasangan" terpisah, jenis box ganda. Perlu rancangan data/form dulu.

- **Trailer ke aplikasi**: selesai, PR #235 merged (19 Des): tabel A/B/C berkotak, kolom Sasis, S&K 10 butir, label kepala hitam. Multi drop tidak dibangun (keputusan pemilik: cukup).
- **Sewa Unit ke aplikasi**: tabel berkotak, S&K per tipe (area, deposit, asuransi, kerusakan hanya Lepas kunci), blok uang jalan, English. Belum: lampiran foto unit (butuh data/unggahan), pilihan termin Variable Cost 7/14/30 (kini tetap 7 hari).

## Belum
- **Sewa Unit (berikut)**, lalu Gudang, PLB, Sewa Container, Open Yard, FF, Quotation Project: komentar pemilik belum masuk.
- Daftar lengkap UI tertunda: `catatan-ui-tertunda.md` (ingatkan pemilik saat perancangan UI dimulai).
- Rancangan **UI** (kolom "Biaya & ketentuan", pilihan TKBM/asuransi/TOP) ditunda; dirancang bersama UI lain. Aturan sebelum membangun: gambar HP + desktop, tabel logika, "Sepakat, bangun".
- Prototipe 2 (alur pembuatan bertahap), tabel logika, "Sepakat, bangun".
- Versi English dokumen Distribusi di prototipe.
- Terbuka: biaya multi drop per titik (contoh Rp150.000); daftar lokasi depo (master atau per quotation); harga beda per jenis box; kode sapaan "MR/MIS".

## Artifact dan branch
- Artifact `4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c`, https://claude.ai/artifact/AK2NYD2QG4s5j29RqpuVTh. Versi terakhir `1797610335-530c` (cek ulang `get_artifact`). Terbit dengan `publish_files` (mode patch, hanya berkas berubah).
- Branch sesi: `claude/epic-wright-pl8p5v`. Aturan CLAUDE.md: PR otomatis, merge setelah CI hijau.

## Cara kerja (hemat token)
- Edit langsung `docs/kesepakatan/prototipe/quotation-seragam/` (`dok-lini-1.js`, `dok-lini-2.js`, `seragam.css` tambah di akhir, `kerangka.js`). Jangan baca `font.css`/`logo.js` (base64).
- Uji (`NODE_PATH=/opt/node22/lib/node_modules`): `alat/cek-luapan.js <index.html>` harus 0 `"lolos": false`; `alat/cek-revisi.js <index.html abs>` harus 0 GAGAL; `alat/tangkap.js <html> <png> <w> <h> [id]` (`FULL=1`), lihat paling banyak satu potongan gambar.
- Opsi desain besar = 3 opsi gambar HP + desktop (sub-agent Sonnet di scratchpad), kirim gambar lalu pop-up.
- Balas thread dengan `reply_comment` (`continues_reply_id` bila lanjutan); di sesi cukup satu baris. Resolve hanya bila diminta.
- Komponen bersama: kepala q2 (`.q2-kp`), TTD (`.isl-ttd`), tabel Distribusi `dpTab` (kelas `.dp-*`).

## Perintah pembuka sesi baru (tempel)
```
Baca docs/kesepakatan/serah-terima-quotation-seragam.md lalu lanjutkan revisi prototipe quotation seragam. Mulai dari lini Sewa Unit: tangani komentar Artifact 4b667b1d-b0a7-4fe1-85f7-a07bfb77d90c yang masuk, ikuti cara kerja di berkas itu. Balas dalam Bahasa Indonesia.
```

## Audit prototipe vs aplikasi, semua lini (21 Des 2026, PR #241)
- Alat baru: `prototipe/alat/render-app.js` (render lini di aplikasi per lembar A4), uji regresi `tests/asap/uji-trailer-dok.js`.
- **Diperbaiki**: crash render (rekursi `pecahBag`) pada baris ber-keterangan di batas halaman; Depo (kolom D "Rute", kalimat pembuka dinamis); CC (label "kg", urutan COO/Karantina, perihal "Penawaran Tarif", chip port dipotong); Distribusi/Trailer (catatan kaki "Titik drop di luar paket", chip info tidak tebal, titik drop panjang dipotong); chip info sesudah kalimat pembuka (Sewa Unit); judul blok 13,5 px; English (satuan+keterangan, suhu "to", "in the name of"); FF (TOTAL ikut tabel terakhir); **catatan "Mohon kembalikan lembar ini" dihapus** (keputusan pemilik).
- **Keputusan pemilik**: S&K CC tetap 10 butir aplikasi (prototipe CC perlu disamakan); Sewa Container, Open Yard, FF, Format bebas, Quotation Project: **revisi prototipe dulu**, baru dibangun; logika FF (Jumlah tidak mengalikan Qty, label "USD" untuk angka Rupiah) **ditunda sampai FF dibangun**.
- **Terbuka**: baris yatim PLB (aturan "min 2 baris" bertabrakan dengan uji "tanpa gap"; butuh keputusan); multi drop Distribusi sebenarnya sudah jalan di aplikasi (catatan "belum didukung" di atas usang), tinggal S&K multi drop dipindah ke butir 5 sesuai `distribusi-sk.md`; header kolom zona Sewa Unit panjang terpotong; blok B Uang jalan Sewa Unit berkotak vs kartu prototipe; kop default (telepon, ", DKI Jakarta") beda dari prototipe (cek Pengaturan kop produksi).

## Audit ulang prototipe vs aplikasi (22 Des 2026)
- Cakupan: Depo, CC, Trailer, Distribusi, Sewa Unit (3 tipe), Gudang (cold, penuh, dry), PLB; ID dan EN. Dibandingkan per lembar dengan prototipe Artifact.
- **Diperbaiki**: jarak judul blok ke tabel (PLB 5→4 lembar, Distribusi 3→2); gradasi kolom Tarif Gudang/PLB; Distribusi (titik alur multi drop, kolom Long hanya di blok yang memakai, kepala 6 kolom, asal pendek dari "(Gudang ...)", kalimat pembuka, S&K multi drop sesudah butir pembatalan); Trailer (perihal, catatan titik di luar paket); CC (tepi kanan terpotong 2 px, "per kg", kalimat pembuka); Sewa Unit (rata kanan uang jalan, jarak sel, warna harga); EN (perihal bawaan, nama layanan CC, satuan Depo).
- **Belum di aplikasi**: opsi Gudang "Handling container 20/40 ft" (baru ada di prototipe). Artifact dan salinan repo saling tertinggal: Distribusi lebih baru di repo, Gudang dan FF lebih baru di Artifact.

## Baris tambahan di semua lini (22 Des 2026, permintaan pemilik)
- Semua lini kini bisa menambah baris layanan di tiap blok. Yang sebelumnya belum bisa: Gudang (Storage, Handling, Value added) dan Gudang PLB (8 blok). Disimpan di `st.x[<blok>]`; varian Cold dan Dry terpisah.
- Baris bertarif tanpa nama menahan penerbitan; baris bernama tanpa tarif diberi peringatan dan tidak dicetak.

## Kolom Catatan, TOP, dan handling container (22 Des 2026, keputusan pemilik)
- **Kolom Catatan (desain B)**: keterangan di bawah nama layanan pindah ke kolom sendiri di sebelah nama. Berlaku di **Gudang, Gudang PLB, dan Sewa Container Empty**; lini lain menunggu perintah pemilik. Kode: `kolCatatan` (`formulir-lini.js`), kelas `g-ct` (`dok-inti.js`), `Q2.catat` (prototipe). Tabel tanpa catatan tidak memakai kolom itu.
- **PDF Sewa Container** kini kartu seragam sesuai prototipe (nama + ukuran, Catatan dari isian Keterangan, harian, mingguan, bulanan). S&K tidak diubah.
- **Baris bawaan Gudang dan PLB**: catatan dan satuan bisa diubah (`st.nt`, `st.un`); nama tetap baku. Catatan yang dikosongkan tidak tampil. Satuan yang dikosongkan kembali ke teks baku.
- **Isian TOP layanan** di Trailer (awal 14 hari kerja), Sewa Unit (30), Gudang (30): parameter `{topLini}` di S&K, nilai di `formLini.s.top`; draf lama tidak berubah angkanya.
- **Handling container 20/40 ft Gudang**: saklar `st.kont` (mati saat baru), tarif `h20`/`h40`, butir S&K ikut otomatis.
- **Tahapan**: pemilik merevisi PDF semua lini dulu; UI formulir dipercayakan ke sesi dan direvisi pemilik sesudahnya.

## Huruf seragam, isian Rp, periode, dan layanan bawaan (22 Des 2026, permintaan pemilik)
- **PDF**: nominal 11 px di semua lini, satu ukuran per dokumen (`muatNominal`, `dok-inti.js`); hanya mengecil bila angka tidak muat kolom (Distribusi 6 sampai 7 tipe: 10,5 px). Alat ukur: `prototipe/alat/audit-huruf.js`.
- **Formulir**: semua isian uang berpenanda `data-rp` ("Rp" samar di kiri, CSS `tambahan.css`) dan berpemisah ribuan saat diketik (`ribuan.js`). Yang bukan uang (luas, hari, jumlah, batas) tanpa Rp: `BUKAN_UANG`. Item FF bermata uang asing tanpa Rp.
- **Periode storage Gudang** per varian: Harian, Mingguan, Bulanan (`st.per`); label, PDF, chip Min. 1 bulan, dan S&K mengikuti.
- **Layanan bawaan bisa diganti nama dan dihapus** di semua lini (menggantikan keputusan "nama tetap baku"). Gudang/PLB: `st.nm`, `st.hps`; Depo: ikon pensil dan ×, terhapus di `st.buang`; CC: `st.nmCC` (satu nama untuk pasangan Green/Red dan 20/40 ft), `st.hps`; Open Yard: baris `utama`, `st.tanpaSewa`. Yang terhapus muncul sebagai chip "Layanan dihapus" dan bisa dikembalikan. Trailer, Distribusi, Sewa Unit, Sewa Container, FF sudah bisa sejak awal. Uji: `tests/asap/uji-layanan-bawaan.js`.
