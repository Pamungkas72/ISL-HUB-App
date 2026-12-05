# Kesepakatan: form Catat order Tracking dari Excel DATABASE TRUCKING (5 Des 2026)

Dasar: keputusan (57)–(60) di `tracking-lapangan-dana.md`. Excel PSA BDP = lini Depo, bukan Tracking.

## Ringkasan
1. **Tujuan**: form dan data job Tracking mengikuti kolom Excel Tracking yang dipakai tim, supaya arsip 2024–2026 bisa diimpor utuh dan pencatatan baru seragam.
2. **Pengguna**: Admin Tracking + Head mencatat (53); Ops/driver tidak melihat harga.
3. **Model form = C, langkah bertahap (4 langkah)**: 1 Jenis dan rute · 2 Muatan dan dokumen · 3 Vendor, driver, biaya · 4 Ringkasan + Simpan. Tombol **Kembali kiri, Lanjut kanan**; langkah selesai = centang; lompat ke langkah mana pun lewat indikator (koreksi cepat). Subjudul sesuai langkah (bukan "Ketuk baris").
4. **Jenis**: Distribusi (ON CALL) / Trailer: Impor · Ekspor · **Repo** · Domestik.
5. **Customer dan dokumen**: Customer (pemesan, kode mis. UNIAIR), Pemilik barang (Shipment → `consignee`), Entitas penagih ISL / LIANI, No. B/L, AJU (Impor/Ekspor), F/E (FCL/LCL/MTY), TPS asal, Empty depo; DO pelayaran/Exp D.O di Info tambahan.
6. **Biaya**: Harga beli (rate vendor) + **Biaya tambahan kartu lipat** (LOLO, Repair, B. Bongkar, Gate pass, B. Inap, Tuslah & Kawalan, B. Dokumen, Parkir). **Tanpa harga jual/tagihan** (milik profil customer, Finance ditunda).
7. **Repo**: tahap Order diterima → Ambil kontainer → Jalan → Tiba di tujuan → Selesai + EIR; F/E bawaan MTY; B/L, AJU, TPS tidak tampil.
8. **Impor arsip**: semua sheet 2024–2026, duplikat dibuang, semua masuk Arsip (batal/cancel = Dibatalkan); data terenkripsi di repo (publik), workflow manual `Impor arsip Tracking`, secret `IMPOR_KUNCI`.
9. **Tidak termasuk**: harga jual, invoice ke customer, Finance; perubahan Marketing/BD; halaman driver/pantau (selain label EIR untuk Repo).

Gambar: model C (langkah 1, 3), isi Repo, Customer dan dokumen, Biaya tambahan (dikirim di chat 5 Des; dibuat ulang lewat `scratchpad/u/foto2.js`).

## Tabel logika
| Jika | Maka |
|---|---|
| Jenis = Repo | F/E bawaan MTY; B/L, AJU, TPS, barang disembunyikan; wajib: customer, pick up, tujuan, kontainer |
| Jenis = Impor/Ekspor | B/L wajib (Impor), AJU opsional; F/E bawaan FCL |
| Jenis = Distribusi | Armada: CDE, CDE S/L, CDD S/L/Long, Fuso, Grandmax (+ Chiller/Frozen); tujuan 1–4 = titik drop |
| Lanjut ditekan | Langkah divalidasi; isian wajib kosong ditandai, tidak pindah |
| Indikator langkah diketuk | Pindah langsung (langkah sebelumnya harus valid) |
| Biaya tambahan diisi | Disimpan `rinci.biayaTambahan [{kat, nom}]`; judul lipatan "n biaya · Rp total"; total tidak disimpan |
| Ops / driver membuka job | Rate dan biaya tambahan tidak tampil (sesuai aturan lama) |
| Entitas tidak dipilih | Bawaan ISL |
| Data impor | `impor:{sumber,baris}`, pemicu email/vendor/rate dilewati; status asli Excel disimpan di `rinci.statusAsli`/`sjEir` |

## Data baru (rinci)
`entitas` ("ISL"|"LIANI"), `aju`, `fe` ("FCL"|"LCL"|"MTY"), `biayaTambahan [{kat, nom}]`, `noInvoice` (impor saja, hanya-baca), `catatan`. Kontainer: size 20/40/40 OQ, type DRY/TNK/RF/FLT. Repo: tahap `ambilkt, jalan, grounded, pod` (label EIR); data lama `pickup` dipetakan ke `ambilkt`.

## Keputusan
- 5 Des 2026: model C dipilih pemilik; **disetujui "Sepakat, bangun"**.
- 5 Des 2026: **kategori Biaya tambahan bisa ditambah** kapan saja, terpisah Trailer dan Distribusi: bawaan per subdivisi + chip "+ Kategori lain" (Admin Tracking/Head; tersimpan di `dj_kelompok.kategoriBiaya.{trailer|distribusi}`, muncul di order berikutnya) + kelola di Pengaturan oleh Head.
