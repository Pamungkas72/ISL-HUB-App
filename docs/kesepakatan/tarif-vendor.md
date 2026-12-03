# Kesepakatan: Tarif vendor (aktual) + rekomendasi harga jual gabungan + notifikasi kenaikan

Disepakati 3 Des 2026 ("Sepakat, bangun"). Lanjutan `master-rute.md` dan `saran-harga-sales.md`.
Prototipe: `prototipe/master-rute.html` (v12, https://claude.ai/artifact/VXzaPjr5iiXyMF32uLFKRR). Desain dipilih: **Opsi C per vendor** (`gambar/tv-C-hp.png`, `gambar/tv-C-desktop.png`; A dan B sebagai arsip).

## Ringkasan
1. Sub-tab baru **Tarif vendor** di Master Rute: cost vendor **aktual** dari pengiriman Daily Job Distribusi dan Trailer (berbeda dari Master Rate yang berisi tarif dari quotation vendor).
2. Dicatat **saat job selesai**, otomatis di server (trigger `dj_job`), tanpa input ulang. Diperbarui/dihapus bila job selesai diubah/dihapus.
3. Data per pengiriman: vendor, rute (kab/kota), tipe unit, cost, tanggal, no DO, customer, divisi, Cash/TOP.
4. Kontak PIC, telepon, termin TOP dari master **Vendor** (cocok nama). Kosong → "Lengkapi kontak".
5. Hanya **master dan admin** yang melihat. Sales tidak melihat cost/kontak.
6. Tampilan Opsi C: kartu per vendor (Cash/TOP, jumlah rute dan trip, PIC + WA), tabel rute (cost terakhir, rentang, rata-rata, trip, tanggal, harga jual + margin), "Lihat semua rute & riwayat" (panel/sheet). Filter cari, unit, divisi; Ekspor Excel; keadaan kosong.
7. **Rute belum dikenali**: kota teks bebas dicocokkan otomatis ke kab/kota; yang gagal dipetakan sekali oleh master/admin (pemetaan disimpan, berlaku seterusnya).
8. **Kenaikan tarif**: cost lebih tinggi (berapa pun) dari tarif terkonfirmasi untuk vendor+rute+unit yang sama → langsung dipakai, ditandai "Perlu cek", **push + email** ke master dan admin. Aksi: Konfirmasi kenaikan / Bukan kenaikan (alasan; pengiriman dikecualikan, kembali ke angka sebelumnya).
9. **Rekomendasi harga jual = tertinggi** dari (a) Master Rute (hitungan/harga manual), (b) Master Rate (modal tertinggi × markup / harga standar), (c) Aktual vendor (cost tertinggi 12 bulan × markup). Sama di form quotation, form tambah tarif (halaman Tarif), dan Daftar harga, dengan label sumber dan rincian 3 kandidat. Ikut ditulis ke `mr_harga_jual` untuk sales.
10. Tidak termasuk: job hasil impor Excel, unit internal, divisi lain, perubahan form Daily Job.

## Tabel logika
| Jika | Maka |
|---|---|
| Job Distribusi/Trailer selesai, ada vendor dan cost | Dicatat ke Tarif vendor |
| Job selesai diubah/dihapus | Catatan ikut diperbarui/dihapus |
| Unit internal, hasil impor, tanpa cost | Tidak dicatat |
| Kota tidak cocok kab/kota | "Rute belum dikenali"; pemetaan sekali berlaku seterusnya |
| Pengiriman pertama vendor+rute+unit | Otomatis tarif terkonfirmasi, tanpa notifikasi |
| Cost lebih tinggi dari tarif terkonfirmasi | Dipakai langsung, "Perlu cek", push + email master/admin |
| Cost sama atau lebih rendah | Dicatat tanpa notifikasi |
| Konfirmasi kenaikan | Cost baru = tarif terkonfirmasi |
| Bukan kenaikan + alasan | Pengiriman dikecualikan, rekomendasi kembali |
| Rekomendasi harga jual | Tertinggi dari (a), (b), (c), label sumber pemenang |
| Harga manual di Daftar harga | Ikut dibandingkan; tertinggi tetap menang |
| Sales | Hanya angka rekomendasi (`mr_harga_jual`) |
| Kontak PIC kosong | "Lengkapi kontak" ke data vendor |

## Model data (acuan pembangun)
- `mr_tarif_vendor/{jobId}`: satu dokumen per job selesai. Field: `jobId, vendor, vendorNorm, asalTeks, tujuanTeks, asalKode|null, tujuanKode|null, unit (bv|cde|cdd|fu|tr|te|tt), cost, tgl (YYYY-MM-DD), noDo, customer, divisi (distribusi|trailer), bayar (cash|top), status (ok|perlu-cek|dikecualikan), naik {lama, selisih, persen}|null, alasan, dicekOleh, dicekPada, diperbarui`. Ditulis server (trigger `dj_job`); master/admin hanya boleh mengubah `status, alasan, dicekOleh, dicekPada, asalKode, tujuanKode`.
- `mr_tarif_vendor_ok/{vendorNorm__asalKode__tujuanKode__unit}`: tarif terkonfirmasi `{cost, tgl, jobId}`. Server membuat saat pengiriman pertama; master/admin menulis saat "Konfirmasi kenaikan".
- `mr_peta_kota/{teksNorm}`: `{kode}` pemetaan kota teks bebas → kab/kota; server memakainya saat mencatat; master/admin menulis lewat "Petakan" lalu memperbarui catatan yang belum dikenali.
- Baca semua koleksi di atas: master/admin saja. Sales: hanya `mr_harga_jual`.
- Notifikasi kenaikan: push (token perangkat master/admin) + email (Resend, tanda tangan email yang ada), tautan ke Master Rute › Tarif vendor › Perlu cek.
