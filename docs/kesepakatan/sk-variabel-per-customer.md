# S&K: nilai variabel per customer lewat UI (catatan pemilik, 19 Des 2026)

**Kebutuhan:** nilai yang bisa berbeda tiap customer (denda keterlambatan, TOP, termin pihak ketiga, biaya batal, biaya inap, biaya waktu tunggu, biaya per titik multi drop, dan angka serupa di semua lini) harus bisa diatur lewat UI per quotation. Template bawaan tetap siap cetak; revisi customer cukup mengubah angka, tanpa mengetik ulang kalimat S&K.

**Kondisi aplikasi sekarang:** TOP dan denda sudah berupa parameter per quotation (`{topLayanan}`, `{topPihak}`, `{dendaBulan}`, `app-core.js`). Nominal biaya (batal, inap, tunggu, per titik) masih teks biasa di dalam kalimat S&K, hanya bisa diubah dengan mengedit kalimat.

**Arah (belum dibangun, dirancang bersama UI lain):**
- Semua angka variabel jadi parameter bernama; bawaan dari Pengaturan S&K per lini; bisa ditimpa per quotation.
- Satu bagian "Biaya & ketentuan" di form quotation (kolom angka, TOP berupa pilihan Cash/7/14/30 hari); kalimat S&K ikut berubah otomatis; kalimat tetap bisa diedit manual.
- Berlaku semua lini, ID dan English, dan tampil benar di PDF.
- Aturan sebelum membangun: gambar alur HP + desktop, tabel logika "jika ... maka ...", persetujuan "Sepakat, bangun".

**Daftar nilai variabel per lini (awal, lengkapi saat merancang):**
| Lini | Nilai |
|---|---|
| Distribusi | batal (kecil/besar), tunggu minimum (kecil/besar), inap (kecil/besar), per titik multi drop, TOP, denda %/bulan |
| Trailer | persen batal (100%/50%), persen inap, denda %/bulan (pihak ketiga), TOP jasa dan pihak ketiga, batas hari bayar |
| Depo | overtime per shift, jam operasional, denda %/bulan, TOP |
| CC | TOP, denda %/bulan |
| Lini lain | ditentukan saat templatenya final |
