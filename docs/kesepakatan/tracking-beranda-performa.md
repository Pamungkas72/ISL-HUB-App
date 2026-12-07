# Kesepakatan: Beranda + Performa + Laporan Tracking (5 Des 2026)

## Ringkasan
1. **Tujuan**: satu layar awal yang menunjukkan kerja hari ini sekaligus kinerja periode; tab Performa Tracking digabung ke Beranda.
2. **Pengguna**: Admin Tracking + Head (HP dan desktop). Ops tetap "Tugas hari ini" (tanpa Performa dan biaya).
3. **Desain A, "Hari ini dulu"**: atas = salam, ring tepat SLA hari ini, Berjalan/Bermasalah/Selesai hari ini/Tunggu setuju, banner lewat SLA, Perlu langkah (HP: 2 kartu + "Lihat n lainnya"; desktop: kolom kiri penuh). Kartu seragam: customer + label jenis (kanan) · nomor · pita "Langkah berikut → aksi" selebar kartu; teks panjang dipotong "…" (tinggi kartu sama). Bawah (HP) / kanan (desktop) = **Performa periode**: chip Hari ini · Minggu ini · Bulan ini · Rentang…, 4 KPI, grafik pengiriman per minggu (Distribusi vs Trailer), per jenis.
4. **⬇ Laporan** (Beranda + menu alat): periode **1 bulan · 3 bulan · 1 tahun · Rentang** (mundur dari hari ini; tanggal tertulis di bawahnya); filter Periode, Status, Subdivisi masing-masing satu baris sejajar (tidak turun baris) di HP dan desktop, status, subdivisi → **Excel 5 sheet** (Ringkasan, Pengiriman, Kontainer, Kendala, Dibatalkan) atau **PDF** infografis + tabel rincian. Pilihan format = tombol ringkas ikon berkas (XLS hijau, PDF merah) + nama, tanpa penjelasan.
5. **PDF = dokumen operasional**: tanpa kop, hanya aksen (garis gradien, aksen diagonal kecil, logo kecil, judul oranye, kaki bergaris oranye) memakai ulang `DOC_CSS`/`renderDok` app-core. Nomor `LAP/TRK/yymm/nnn`.
6. **Data arsip impor** (`dj_arsip`) ikut dihitung bila periode mencakup bulan itu (dimuat per bulan sesuai kebutuhan).
7. **Performa 2 kategori** (komentar prototipe 6 Des): segmen **Data pengiriman** | **Tim tracking**. Tim: chip Admin · Head · Ops · Driver, skor 0–100 = rata-rata indikator (hijau ≥85, oranye 70–84, merah <70), dari jejak sistem.
   - Admin: order lengkap saat dicatat; tautan driver dikirim sebelum berangkat; POD diverifikasi ≤1 hari kerja.
   - Head: pengajuan dana diputus ≤4 jam; masalah ditindaklanjuti ≤24 jam; antrean setuju bersih tiap hari.
   - Ops: langkah dicatat tepat waktu; kendala ditangani ≤2 jam; kepatuhan driver binaan (edukasi tautan).
   - Driver: tautan dibuka sebelum muat; foto muat/bongkar lengkap; lokasi live dibagikan; POD tepat waktu. Skor <70 = banner "perlu edukasi ulang" ke Ops pembina.
8. **Tidak termasuk**: Marketing/BD (tab Performa mereka tetap), Finance/harga jual, laporan per orang di PDF.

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
| Melihat skor Tim tracking | Head: semua orang; Admin/Ops: skor sendiri (Ops + driver binaannya); driver tidak melihat skor |
| Ops pembina driver | Akun Ops kelompok Tracking (trucking) yang menangani job driver itu (tafsir jawaban pemilik "sesuai akun ops kelompok trucking"; koreksi lewat prototipe bila keliru) |
| Tidak ada data periode | KPI 0, grafik kosong dengan teks "Belum ada pengiriman di periode ini" |

## Keputusan
- 5 Des 2026: desain **A** dipilih; dialog Laporan + PDF aksen disetujui. Pemilik minta koreksi lewat prototipe dulu (https://claude.ai/artifact/RJH55SRooJjHSk2o1si19A); **belum boleh dibangun**.
- 6 Des 2026: filter periode = **gaya 2, tombol menu** ("📅 Bulan ini ▾" membuka menu Hari ini · Minggu ini · Bulan ini · Rentang tanggal… bercentang; rentang aktif ditulis di bawah judul Performa). Direvisi pemilik dari gaya 1.
- 6 Des 2026: periode Laporan = 1 bulan, 3 bulan, 1 tahun, Rentang dalam satu baris (komentar prototipe).
- 6 Des 2026: konsep Performa 2 kategori dipakai; hak lihat = Head semua, lainnya skor sendiri; Ops pembina = akun Ops kelompok Tracking.
- 6 Des 2026: angka, cincin, bilah, dan skor bergerak dari 0 saat menu/segmen dibuka (pakai `animasi-progres.js`). Kartu KPI sama tinggi/lebar, label satu baris; HP cincin 80 px, label "Selesai" dan "Menunggu".
- 6 Des 2026: kartu angka Performa memakai susunan dan ukuran yang sama dengan kartu Hari ini: angka, label, lalu perubahan; tinggi dan padding seragam.
- 6 Des 2026: **Sepakat, bangun** (pemilik). Tanggal penting dibangun dari data Armada dulu; jadwal inspeksi/kunjungan menyusul fitur Inspeksi/BAST.
- 7 Des 2026: indikator Tim tracking tanpa data tercatat (kendala selesai, putus dana, tenggat langkah) tampil **"–"** dan tidak dihitung; pencatatan waktu selesai kendala dan waktu putus dana ditambahkan di PR berikut.
