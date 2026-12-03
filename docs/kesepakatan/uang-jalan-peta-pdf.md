# Peta rute di PDF Rincian Uang Jalan

Disepakati 3 Des 2026.

## Ringkasan
1. PDF "Rincian Uang Jalan" (Kalkulator) menampilkan **citra peta** tiap baris rute: garis rute, pin A (asal) dan B (tujuan), keterangan "Peta rute · N km sekali jalan · © Google".
2. **Opsi A**: peta di samping kanan tabel rincian (±70 × 46 mm).
3. Sumber: **Google Static Maps** dari Cloud Function (kunci server `pengaturan_server/google`, tidak ke browser). Path `enc:<polyline>`.
4. Polyline dari Routes API (`hitungRuteUJ`, cache `cache_rute` 30 hari). Baris belum dihitung: rute dipecah dari teks "Asal - Tujuan" lalu dihitung saat cetak.
5. Citra di-cache server agar rute sama tidak meminta ulang.
6. Tidak termasuk: peta di PDF quotation, peta interaktif, pilihan gaya peta.

## Gambar
![HP](gambar/ujpeta-A-hp.png) ![Desktop](gambar/ujpeta-A-desktop.png) ![EN](gambar/ujpeta-A-en.png)

## Tabel logika
| Jika | Maka |
|---|---|
| Baris punya rute hasil hitung | peta tampil |
| Belum dihitung, teks rute bisa dipecah | dihitung otomatis lalu peta tampil |
| Rute gagal / teks rute kosong | kotak abu "Peta tidak tersedia", PDF tetap jadi |
| Static Maps API belum aktif / kunci bermasalah | PDF tanpa peta + toast penjelasan (15 dtk) |
| Bahasa EN | "Route map · N km one way" |

## Tugas pemilik
Aktifkan **Maps Static API** di Google Cloud (proyek kunci yang sama).
