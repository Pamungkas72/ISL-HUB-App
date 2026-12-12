# Rencana GPS armada kelola sendiri (dicatat 12 Des 2026, belum dikerjakan)

Hasil diskusi pemilik 12 Des 2026. **Ditunda**: dibangun bila fitur ini mendesak untuk kelompok Tracking. Sebelum membangun, ikuti alur "Sepakati dulu, baru bangun" di `CLAUDE.md` dan jawab pertanyaan terbuka di bawah.

## Tujuan
- Lepas dari platform vendor GPS (kontrak vendor A, B, C, D diputus bertahap). Data GPS 100% milik ISL.
- Pantau armada dari ISL Hub (Daily Job kelompok Tracking): posisi langsung, riwayat trip, geofence, odometer.
- **Full spec sensor sejak awal**: suhu box pendingin, pintu, BBM. Software siap walau sensor dipasang bertahap oleh teknisi.

## Keputusan arah
- **Opsi 3: koneksi langsung alat → server sendiri.** Alat GPS 4G diarahkan (perintah SMS/konfigurator) ke server ISL. Bukan lewat API vendor, bukan retranslasi.
- **Server GPS: Traccar** (open source, gratis) di **VPS**. Firebase/Cloud Functions tidak bisa menerima TCP mentah dari alat.
- **Hosting cPanel yang ada tidak bisa** menjalankan Traccar (dicek 12 Des 2026 dari tangkapan cPanel DomaiNesia, shared CloudLinux): tidak ada Java, tidak bisa buka port TCP (5023 Concox, 5027 Teltonika), tanpa root, proses dimatikan otomatis. cPanel tetap dipakai untuk **DNS** (subdomain mis. `gps.<domain-ISL>` → IP VPS, supaya alat tidak terikat IP), **SSL**, dan **email** pengirim notifikasi.

## Arsitektur
```
Alat GPS 4G ──TCP──► VPS: Traccar + PostgreSQL (riwayat lengkap, semua titik + sensor)
                          │ event/position forwarding (HTTPS + kunci rahasia)
                          ▼
                Cloud Function HTTP baru (asia-southeast2)
                          ▼
   Firestore: posisi terakhir per kendaraan (tiap 1–2 menit) + kejadian penting
                          ▼
   ISL Hub: peta Armada (Leaflet), dj_job/{id}/posisi, halaman pantau customer
```
- **Jangan tulis setiap titik ke Firestore** (alat lapor tiap 20–30 dtk → jutaan tulis/bulan). Riwayat lengkap tetap di Traccar; playback diambil lewat API Traccar saat dibuka (callable).
- Kejadian ke Firestore: masuk/keluar geofence, pintu buka, suhu di luar batas, BBM turun mendadak, mesin on/off.

## Yang sudah ada di repo (dipetakan 12 Des 2026)
| Bagian | Lokasi | Pemakaian untuk GPS |
|---|---|---|
| Posisi per job dari HP sopir (tiap 5 menit) | `functions/dailyjob-tautan.js` aksi `posisi`; `dj_job/{id}.rinci.posisi` + subkoleksi `dj_job/{id}/posisi` | Data alat GPS masuk ke jalur yang sama → pantau customer otomatis ikut |
| Halaman pantau customer | `public/pantau.html`, `public/js/pantau-publik.js` (kini hanya tombol Google Maps) | Bisa diberi peta Leaflet |
| Data kendaraan | `dj_armada` (plat, jenisArmada, `servis.odo`, kelompokId; rules `firestore.rules` ±804) | Tambah data alat (IMEI, model) + daftar sensor; odometer alat mengisi `servis.odo` |
| Subdivisi Tracking | `public/js/daily-job-tracking-hitung.js` (`SUBDIVISI`) | Tab Armada di Daily Job Tracking (`daily-job.js` ±534) |
| Peta | `public/vendor/leaflet` (dipakai Absensi), ubin OSM sudah di CSP | Peta armada tanpa pustaka baru |
| Endpoint HTTP dari luar | **Belum ada** (semua callable/terjadwal/pemicu Firestore) | Perlu fungsi HTTP baru + kunci rahasia |

## Sensor: dirancang tidak terikat merek
- Per kendaraan ada daftar sensor yang **dipetakan di aplikasi**, bukan di kode. Contoh: `{ jenis: "suhu", nama: "Suhu box", sumber: "io72", skala: 0.1, satuan: "°C", min: -5, maks: 4 }`.
- BBM: tabel kalibrasi liter per tangki.
- Peringatan: suhu di luar rentang; pintu terbuka saat jalan atau di luar geofence bongkar; BBM turun mendadak.
- **Log suhu per pengiriman** dilampirkan di PDF/POD customer (cold chain).
- **Halaman "Pasang Alat" untuk teknisi**: isi IMEI → lihat data posisi dan sensor masuk langsung, sebelum teknisi meninggalkan kendaraan.

## Alat (riset 12 Des 2026, harga perlu dikonfirmasi saat beli)
| Armada | Alat | Harga | Catatan |
|---|---|---|---|
| Mobil kecil tanpa sensor | Concox/Jimi **VL103M** 4G (protokol GT06) | Rp455–495 rb (Tokopedia) | Posisi, ACC, matikan mesin. Tanpa input sensor |
| **Mobil pendingin** | **Teltonika FMC130** | ±€55 luar negeri; lokal belum ada | 3 input digital, 2 analog, 1-Wire, BLE |
| Truk besar / head trailer (BBM) | **Teltonika FMC650** | belum ada | CAN J1939, RS232/RS485 (sensor BBM digital), 4 input |
| Pembanding umum | Teltonika FMC920 | ±Rp1,3 jt (Tokopedia) | Ringkas, sensor terbatas |

- **Untuk sensor pilih Teltonika**: Concox VL802 menurut manual hanya 1 input digital, harga lokal ±Rp6,8 jt (kemungkinan paket); dekoder Traccar untuk Teltonika lebih lengkap.
- **Suhu beku**: sensor BLE Teltonika EYE (±US$37) hanya sampai **-20 °C**. Untuk beku (≤ -18 °C sampai -25 °C) pakai **probe 1-Wire DS18B20** (-55 s/d +125 °C) ke FMC130. EYE tetap bisa untuk pintu (deteksi magnet).
- Sensor BBM kapasitif: mis. Escort TD-150 (RS485/analog), harga belum ditemukan.
- **Syarat beli**: alat tidak dikunci ke server penjual (Tracksolid dll. tidak perlu dibeli); **IMEI terdaftar resmi**; varian **LTE Cat 1 dengan band Indonesia** (B1/B3/B8/B40). Distributor resmi Teltonika/Jimi di Indonesia belum ditemukan; hubungi vendor langsung.
- **Cek alat terpasang sekarang**: bila merek Concox/Teltonika dan kontrak vendor membolehkan beli putus, cukup ganti server lewat SMS (hemat biaya alat dan pasang).

## Biaya berjalan (perkiraan)
| Pos | Biaya |
|---|---|
| VPS 2 vCPU / 4 GB | Dapur Hosting KVM4G Rp300 rb/bln (halaman harga 2020, konfirmasi root + port); Biznet Gio Rp209 rb; Dewaweb Rp270 rb; IDCloudHost Rp360 rb. VPS DomaiNesia belum dicek |
| SIM M2M Telkomsel per alat | 50 MB Rp35–40 rb/bln (cukup untuk lapor 20–30 dtk; diukur saat pilot) |
| Traccar | Gratis |

## Tahapan
1. **Fase 1**: VPS + Traccar + DNS, Cloud Function penerima, peta Armada di Daily Job Tracking, posisi terakhir, riwayat trip. **Pilot 5 unit** (3 VL103M mobil kecil, 2 Teltonika truk/pendingin), jalan berdampingan dengan vendor 1–2 bulan. Struktur data sensor sudah dibuat di fase ini.
2. **Fase 2**: geofence → status job otomatis (tiba muat/bongkar), odometer → `servis.odo`, data alat ke halaman pantau customer.
3. **Fase 3**: sensor suhu/pintu/BBM, peringatan, halaman Pasang Alat, log suhu di PDF.
4. Pindahkan armada per vendor saat kontraknya habis.

## Konsekuensi kelola sendiri
Server 24/7 + backup, pemasangan dan perawatan alat, perpanjangan SIM, alat rusak/dicabut sopir: semua jadi tanggung jawab ISL.

## Pertanyaan terbuka (jawab sebelum membangun)
1. Jumlah armada per jenis (mobil kecil, pendingin, truk/trailer)?
2. Pendingin membawa barang dingin (0–8 °C), beku (≤ -18 °C), atau keduanya?
3. VPS di mana (Dapur Hosting, DomaiNesia, atau Biznet Gio)?
4. Tagihan vendor GPS per unit saat ini (untuk hitung penghematan)?
5. Merek/tipe alat yang terpasang sekarang dan isi kontrak vendor (bisa beli putus?).
