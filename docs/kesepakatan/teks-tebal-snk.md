# Teks tebal sebagian di S&K (15 Des 2026)

Permintaan pemilik: kata tertentu dalam satu butir S&K bisa ditebalkan; tampil tebal di pratinjau, PDF, Word, termasuk English; berlaku untuk S&K semua lini (termasuk bawaan Trucking Trailer, PR #220).

## Cara kerja
- Penanda `**kata**` di teks butir (disimpan apa adanya di Pengaturan dokumen, template lini, Master Rate S&K tipe, dan quotation `tncCc`).
- Tombol **B** (atau Ctrl+B / Cmd+B) di isian S&K membungkus pilihan dengan `**`; tanpa pilihan = kata di bawah kursor; tekan lagi melepas.
- Dokumen/pratinjau/PDF: `**x**` jadi `<b>` (`tebalHtml`). Word: run tebal per bagian (`tebalBagian`).
- English: teks English yang sudah bertanda `**` dipakai apa adanya. Bila belum, penanda dipindah otomatis ke terjemahan (`tebalPetakan`: apa adanya, kamus, satuan hari/bulan, H-1→D-1, kata per kata). Bila tak ketemu padanan, form quotation menampilkan peringatan; kolom English per butir bisa disunting dan diberi B.

## Tidak termasuk
- Miring, garis bawah, warna, daftar; hanya tebal.
- Kalimat pembuka/penutup dan sel tabel (hanya S&K).

## Tabel logika
| Kasus | Hasil |
|---|---|
| `Bayar **30 hari**` bahasa Indonesia | "30 hari" tebal di pratinjau, PDF, Word |
| Butir baku Trailer + `**100% tarif**`, dokumen English | "**100% of the rate**" tebal |
| Padanan tak ketemu | peringatan di form; sunting kolom English, pilih kata, tekan B |
| Tanda `**` tak berpasangan | tampil apa adanya |
