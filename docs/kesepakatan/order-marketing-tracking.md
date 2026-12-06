# Order Marketing → Tracking + Performa Tim diperluas (DRAF, belum boleh dibangun)

Asal: komentar pemilik di prototipe Beranda (6 Des 2026). Tahap 1 (ringkasan) + tahap 3 (tabel logika) usulan sesi; menunggu koreksi pemilik.

## Ringkasan pemahaman
1. **Tujuan:** order yang dimenangkan Marketing diteruskan ke tim Tracking di aplikasi (bukan WA), lengkap dengan **target rate** (plafon biaya beli). Tracking mengeksekusi dan kinerjanya terukur.
2. **Pengguna:** Marketing/BD (pembuat order), Head Tracking (terima dan bagi tugas), Admin/Ops Tracking (cari armada, eksekusi), Head Marketing (setujui rate di atas target).
3. **Sumber order:** tombol **Kirim ke Tracking** di quotation yang disetujui customer (isian otomatis: customer, rute, unit, jumlah ritase, jadwal muat). Order tanpa quotation (repeat order) boleh dibuat manual dari Daily Job Marketing.
4. **Target rate:** diisi Marketing per ritase. Saran awal = harga jual − margin minimum lini, atau rate vendor termurah di Master Rate. **Harga jual tidak terlihat oleh Tracking** (aturan lama: Daily Job Tracking hanya mencatat cost).
5. **Alur di Tracking:** Order masuk (kotak masuk Head) → **Terima** (jadi job Tracking, isian tahap 1 otomatis) / **Tolak** (alasan wajib) / **Minta rate naik**. Setelah diterima, Ops memilih armada internal (uang jalan) atau vendor.
6. **Vendor dan target:** sistem menampilkan vendor dari Master Rate untuk rute + unit, diurutkan dari rate termurah, dengan tanda ≤ target (hijau) atau di atas target (merah). Rate di atas target perlu **persetujuan Marketing** sebelum vendor dikunci.
7. **Balikan ke Marketing:** status order terlihat langsung di Marketing (diterima, armada didapat, muat, tiba, POD) beserta **selisih terhadap target** (hemat/lebih), tanpa nama vendor dan cost rinci.
8. **Agenda tim:** survei, perpanjang dokumen kendaraan, inspeksi, kunjungan, dan agenda lain dijadwalkan Head/Admin (Tanggal penting) dan dieksekusi Ops. Setiap agenda punya tenggat dan bukti selesai.
9. **Performa Tim tracking** menghitung tiga sumber: pengiriman (yang sudah ada), **agenda** (tepat jadwal), dan **order Marketing** (respons, terlaksana, rate ≤ target).
10. **Tidak termasuk:** harga jual/margin di sisi Tracking, invoice/Finance (ditunda), tawar-menawar vendor otomatis, notifikasi WA (memakai lonceng + email yang ada).

## Tabel logika (usulan)
| Jika … | Maka … |
|---|---|
| Quotation berstatus disetujui customer | Tombol **Kirim ke Tracking** muncul untuk pembuat quotation dan Head Marketing |
| Order dikirim | Masuk kotak **Order masuk** Head Tracking + lonceng; batas respons **2 jam kerja** |
| Head belum merespons lewat batas | Chip "Lewat batas respons" di Perlu langkah; dihitung di skor Head |
| Head menolak | Alasan wajib; Marketing menerima lonceng; order kembali ke Marketing |
| Head menerima | Job Tracking terbentuk (customer, rute, unit, jadwal, target rate terisi); Ops pembina ditentukan Head |
| Rate vendor ≤ target | Vendor boleh langsung dikunci Ops/Admin |
| Rate vendor > target s.d. 5% | Boleh dikunci langsung; tercatat "lewat target ≤5%" |
| Rate vendor > target lebih dari 5% | Tombol **Minta setuju rate** → Marketing pembuat order/Head Marketing setuju/tolak; tanpa setuju vendor tidak bisa dikunci |
| Armada internal | Uang jalan dari Master Rute dibandingkan dengan target (indikator yang sama) |
| Agenda dijadwalkan | Muncul di Tanggal penting dan Tugas hari ini Ops; selesai = foto/nota + lokasi |
| Agenda lewat tenggat tanpa bukti | Status terlambat; mengurangi skor Ops pelaksana dan Admin/Head penjadwal tidak |
| Marketing melihat order | Status dan selisih target (Rp dan %), tanpa vendor dan cost rinci |

## Indikator Performa Tim (usulan tambahan)
| Peran | Indikator baru |
|---|---|
| Head | Order direspons ≤ batas; order diterima yang terlaksana; agenda tim tepat jadwal |
| Admin | Armada didapat ≤ H-1 jadwal muat; rate terkunci ≤ target |
| Ops | Agenda selesai tepat jadwal (survei, inspeksi, perpanjang dokumen, kunjungan); edukasi driver (sudah ada) |
| Driver | Tetap: kepatuhan tautan, foto, lokasi, POD |
| Marketing (di Performa Marketing) | Order dikirim ≥ H-1 sebelum muat; ketepatan target rate (jarang perlu revisi) |

## Keputusan
- 6 Des 2026: target rate **diisi Marketing, sistem memberi saran** (harga jual − margin minimum atau vendor termurah Master Rate); harga jual tidak terlihat Tracking.
- 6 Des 2026: rate di atas target **toleransi 5% otomatis**; lebih dari 5% wajib disetujui Marketing pembuat order/Head Marketing.
- 6 Des 2026: sumber order = **tombol di quotation disetujui + order manual** (repeat order).
- 6 Des 2026: dikerjakan **setelah Beranda + Performa Tracking dibangun**; tahap berikut: gambar alur HP + desktop dan prototipe yang bisa diklik.
