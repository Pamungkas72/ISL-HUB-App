# Rencana bangun Daily Job Tracking (5 Des 2026)

Acuan: `tracking-lapangan-dana.md` keputusan (1)–(54) dan prototipe `prototipe/distribusi-alur.html` (v44). Marketing dan BD **belum final**: jangan ubah perilakunya.

## Model data (field baru opsional; data lama tetap terbaca)
- `dj_job.rinci`: `armada:{jenis,box}`, `sasis`, `waDriver`, `pengurus:{nama,wa}`, `noDoOto`, `noDoRiwayat[]`, `kontainerList:[{no,size,tipe,dg,seal}]` (string `kontainer` lama = 1 baris), `bl,tps,consignee,doPelayaran,expDo,depo,info{}`, `titik[i].langkah{tiba,mulai,selesai}`, `titik[i].dok{}`, `posisi{lat,lng,w}`, `sla{mulai,batas,level,otomatis}`, `podFoto[]`, `podFisik{}`, `rate`, `skema{jenis,dp}`, `termin[]`, `rateStatus`, `batal{alasan,oleh,w}`, `tautanDriver{}`, `pantau{token}`.
- `dj_job.arsip:true` = data impor / arsip (51).
- Tahap Trailer baru `ambilkt`, `empty`, `ambilempty`; lama: `mtreturn`→`empty`, `ambilmt`→`ambilempty`.
- Koleksi baru: `dj_dana`, `dj_tautan/{token}` (snapshot server), `dj_nomor/{kel_DIS_yymm}`, subkoleksi `dj_job/{id}/kendala`, `/ba`, `/posisi`.
- `dj_kelompok.adminKel[]` (53), `kategoriDana[]`, `sla.wilayah[]`. `notif_pengaturan/{kel}.sakelar`.

## Gelombang
| G | PR | Isi |
|---|---|---|
| 0 | PR0 | Pecah Tracking dari `daily-job.js` jadi modul berhook, tanpa ubah perilaku |
| 1 ∥ | PR1 | Hitung murni: tahap 6 ikon, status turunan, termin, cari luas, nomor DO, arsip >30 hari, SLA jam |
| 1 ∥ | PR2 | `firestore.rules`, `storage.rules` + uji rules |
| 1 ∥ | PR3 | Functions: `djTautan`, `djDriver`, `djPantau`, `djNomor`, trigger dj_job |
| 2 ∥ | PR4 | Catat order baris ketuk (47) |
| 2 ∥ | PR5 | Beranda/daftar/detail (39-43,48), chip Arsip (51) |
| 2 ∥ | PR6 | Halaman publik driver + pantau (peta = tautan Google Maps, 54) |
| 2 ∥ | PR7 | Pengajuan dana desain B (49), `dj_dana` |
| 3 ∥ | PR8 | SLA eskalasi, email tahap, POD fisik |
| 3 ∥ | PR9 | Dokumen: SJ aksen, BA kop penuh, laporan rentang tanggal |
| 3 ∥ | PR10 | Pemberitahuan dan pengaturan (50) |
| 4 | PR11 | Impor Excel lama ke arsip (menunggu file pemilik) |
| 4 | PR12 | Foto per tahap Trailer |

Aturan bersama: kamus `i18n-en.js` per PR diberi blok bertanda; uji luas oleh QA di akhir gelombang; tiap PR CI hijau → merge.

## Catatan dari tinjauan PR #156 (wajib di PR4/PR5 sebelum halaman driver terbit)
- Form Tracking menulis ulang seluruh `rinci` dari salinan lama (`rinciDariForm`, batal langkah). Ganti jadi tulis per jalur (`"rinci.x"`) atau baca ulang/transaksi sebelum simpan, agar data driver (posisi, langkah, foto, POD) dan field server (`rateTarifMR`) tidak tertimpa/ditolak.
- Jangan tulis `noDo: ""` bila job lama tidak punya `noDo` (rules menganggap berubah; Ops ditolak setelah `adminKel` diisi).
- PR6 lanjutan (perluas kontrak `djDriver`/`djPantau`): nomor WA admin di pantau, foto/POD terkirim di snapshot driver (ganti localStorage), jumlah+kemasan di dokumentasi, "Minta pelunasan" Hybrid di POD, kartu lokasi live (20).
- djDriver langkah: server menyaring titik seperti klien (`titikAktif`, hanya P/D) sebelum memakai indeks, atau klien kirim indeks asli (tinjauan #158).
- PR10 wajib memuat pengaturan **Admin Tracking** per kelompok (master menulis `dj_kelompok.adminKel`); sebelum itu ada, semua anggota dianggap Admin (transisi).
