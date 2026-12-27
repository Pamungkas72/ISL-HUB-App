# Serah terima: revisi PDF quotation per lini bisnis (27 Des 2026)

## Perintah pembuka (tempel di sesi baru)

```
Baca docs/kesepakatan/serah-terima-revisi-pdf-quotation.md, lalu lanjutkan revisi PDF quotation Sewa Unit.
```

## Tujuan
Revisi PDF quotation **satu lini per satu** di kanvas Design. Kode aplikasi baru diubah setelah pemilik menyatakan desain final ("terapkan"), lalu PR, CI hijau, merge. Hasil di aplikasi harus sama dengan kanvas.

## Selesai
| Lini | PR |
|---|---|
| Distribusi | 252, 253 |
| Trailer | 254, 257 |
| Customs Clearance | 258 |
| Depo Container | 259 |
| Gudang Cold + Dry | 260, ditambah PR dari branch `claude/peaceful-hamilton-uxk9n3` (penyamaan dengan kanvas) |

Penyamaan Gudang (permintaan "pastikan kondisi aplikasi sesuai prototipe"):
- Form: chip per kartu (Per satuan / Sewa room/blok, periode, satuan, konsep, yang dikunci), saklar "Termasuk handling" dan "Pembayaran cash", satuan handling per baris in/out.
- PDF: alamat gudang tidak lagi jadi butir S&K; Cold memindahkan S&K utuh ke halaman 2; Varian "Cool · Chill · Frozen"; default "Sewa 1 room Frozen", "Floor stack".
- Hanya Gudang yang dicek ulang. Lini lain belum dicek ulang terhadap kanvasnya.
- Sisa beda dengan mock form: daftar satuan Labeling memakai datalist bawaan browser; nama isian "Nama gudang" dan urutan bagian mengikuti aplikasi.

## Sedang berjalan: Sewa Unit (belum ada kode aplikasi yang diubah)
- Kanvas "Revisi PDF Sewa Unit": https://claude.ai/artifact/HqhABqoopZjoJAiZeajhEg
- 3 desain: **A Kartu armada**, **B Perbandingan**, **C Tiket rute**. **Menunggu pemilik memilih.**
- Setelah dipilih: komentar di kanvas → final → usulan form HP + desktop → "terapkan".
- Kode saat ini: `public/js/formulir-lini.js` (`LINI.sewa_unit`, `suSyarat`, `SU_KOL`).

## Kanvas Gudang (acuan, sudah disetujui)
- Dry: https://claude.ai/artifact/G219mc9rhyUvTDYpRLCdnt
- Cold: https://claude.ai/artifact/J7KW7hkXt1J4ktwHBUmZqY

## Belum
- Lini: Gudang PLB dan lini lain yang belum direvisi.
- **Temuan review Depo (menunggu izin pemilik):**
  1. Simpan menulis `picDepo` walau kosong, menimpa PIC master.
  2. Migrasi S&K jalan sebelum `terapkanPribadi`.
  3. `uji-depo` tanpa tes peran sales.
  4. TOP Depo yang dikosongkan jatuh ke 30, seharusnya 14.

## Keputusan pemilik yang berlaku
- Semua kanvas hanya untuk revisi satu lini/halaman quotation.
- Draf Gudang lama tetap TOP 30; draf baru TOP 14.
- Jawaban terakhir untuk Sewa Unit: "3 desain baru".

## Catatan teknis
- Repo publik: jangan commit tangkapan data nyata atau nomor/nama PIC asli (pakai "PT Sinar Makmur Abadi").
- 2 tes unit gagal di lokal sejak sebelum revisi ini: `bagian-pengaturan`, `uang-jalan-peta`.
- Skrip render mock ada di scratchpad sesi lama (tidak ikut). Acuan desain = kanvas.
