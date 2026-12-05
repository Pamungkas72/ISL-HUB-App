# Kesepakatan: Beranda + Performa + Laporan Tracking (5 Des 2026)

## Ringkasan
1. **Tujuan**: satu layar awal yang menunjukkan kerja hari ini sekaligus kinerja periode; tab Performa Tracking digabung ke Beranda.
2. **Pengguna**: Admin Tracking + Head (HP dan desktop). Ops tetap "Tugas hari ini" (tanpa Performa dan biaya).
3. **Desain A, "Hari ini dulu"**: atas = salam, ring tepat SLA hari ini, Berjalan/Bermasalah/Selesai hari ini/Tunggu setuju, banner lewat SLA, Perlu langkah (HP: 2 kartu + "Lihat n lainnya"; desktop: kolom kiri penuh). Bawah (HP) / kanan (desktop) = **Performa periode**: chip Hari ini · Minggu ini · Bulan ini · Rentang…, 4 KPI, grafik pengiriman per minggu (Distribusi vs Trailer), per jenis.
4. **⬇ Laporan** (Beranda + menu alat): periode, status, subdivisi → **Excel 5 sheet** (Ringkasan, Pengiriman, Kontainer, Kendala, Dibatalkan) atau **PDF** infografis + tabel rincian.
5. **PDF = dokumen operasional**: tanpa kop, hanya aksen (garis gradien, aksen diagonal kecil, logo kecil, judul oranye, kaki bergaris oranye) memakai ulang `DOC_CSS`/`renderDok` app-core. Nomor `LAP/TRK/yymm/nnn`.
6. **Data arsip impor** (`dj_arsip`) ikut dihitung bila periode mencakup bulan itu (dimuat per bulan sesuai kebutuhan).
7. **Tidak termasuk**: Marketing/BD (tab Performa mereka tetap), Finance/harga jual, laporan per orang di PDF.

Gambar: `tangkapan/beranda-a-hp.png`, `beranda-a-desktop.png`, `laporan-dialog-hp.png`, `laporan-dialog-desktop.png`, `laporan-pdf.png` (data rekaan).

## Tabel logika
| Jika | Maka |
|---|---|
| Admin/Head membuka Tracking (HP atau desktop) | Tab awal Beranda; tab Performa Tracking tidak ada lagi |
| Ops membuka | Tab "Tugas hari ini"; tanpa Performa, tanpa biaya |
| KPI Pengiriman | Job dengan tgl kirim dalam periode, tanpa Dibatalkan; ▲/▼ dibanding periode sebelumnya yang sama panjang |
| KPI Tepat SLA | Selesai tepat SLA ÷ selesai dalam periode |
| KPI Bermasalah | Kendala dilaporkan, lewat SLA, atau POD terlambat (keputusan 35) |
| KPI Biaya (cost) | Σ rate vendor + biaya tambahan job dalam periode; hanya Admin/Head; tanpa harga jual |
| Periode mencakup bulan arsip impor | `dj_arsip` bulan itu dimuat (kueri kelompokId + bulan), sekali per sesi |
| Laporan Excel | 5 sheet sesuai filter; biaya hanya untuk Admin/Head |
| Laporan PDF | Tanpa wajib memilih subdivisi (Semua = Distribusi + Trailer); kop tidak dipakai, aksen saja; A4, kaki "PT Indo Sukses Logistik · Laporan Pengiriman Tracking No. … · Hal x/n" |
| Tidak ada data periode | KPI 0, grafik kosong dengan teks "Belum ada pengiriman di periode ini" |

## Keputusan
- 5 Des 2026: desain **A** dipilih; dialog Laporan + PDF aksen disetujui. Pemilik minta koreksi lewat prototipe dulu (https://claude.ai/artifact/RJH55SRooJjHSk2o1si19A); **belum boleh dibangun**.
