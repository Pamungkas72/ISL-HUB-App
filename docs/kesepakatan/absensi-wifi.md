# Kesepakatan: absen lewat WiFi kantor dan lembur

Status: **disepakati 28 Des 2026** ("Sepakat, bangun"), desain **C · Satu tombol** (HP + desktop). Tahap 1 sedang dibangun. Prototipe: `prototipe/absensi-wifi.html`.

## Keputusan pemilik (28 Des 2026)
- Aplikasi ISL HUB wajib dipasang karyawan; router mengirim data sambung/putus.
- Pengaman: WiFi kantor + GPS zona + satu HP terdaftar (HP pribadi).
- Lembur disetujui HRD; berlaku di hari kerja dan libur.
- **Android dulu** (APK, tanpa biaya). iPhone sementara lewat browser.
- Merek router belum diketahui (menunggu foto stiker).

## Tahap bangun
1. Web + server: daftar jaringan kantor, HP terdaftar, hadir otomatis saat aplikasi dibuka, lembur, halaman HRD.
2. Aplikasi Android (membungkus ISL HUB): hadir otomatis tanpa membuka aplikasi.
3. Router: kejadian sambung/putus sebagai bukti, setelah tipe router diketahui.

## Tabel logika
| Jika | Maka |
|---|---|
| HP terdaftar, IP = jaringan kantor, GPS di zona, hari kerja, belum masuk | Hadir tercatat tanpa selfie; jam server |
| Lebih dari 2 jam sebelum jam masuk (Kantor: sebelum 07.00) | Absen masuk ditolak, lewat WiFi maupun selfie + GPS |
| Data seluler / WiFi lain | Tidak tercatat; tawarkan selfie + GPS atau dinas luar (aturan lama) |
| IP cocok tetapi GPS di luar zona | Tidak tercatat lewat WiFi |
| HP bukan yang terdaftar (termasuk laptop) | Tidak tercatat lewat WiFi; ganti HP disetujui HRD |
| IP kantor berubah | Jatuh ke cara lama; HRD diminta daftar ulang |
| Jam selesai, belum pulang | Pengingat: pulang atau lembur (+30 menit sekali lagi) |
| Pilih lembur | Wajib pekerjaan dan "Ditugaskan oleh": pilihan "Inisiatif sendiri" atau nama atasan/rekan, tetap bisa diketik bebas; lampiran opsional (maks. 5) |
| Pulang lembur | Jam server saat tombol ditekan; catat status jaringan dan GPS |
| Lupa menekan pulang saat lembur | Isi susulan (jam + alasan) paling lambat 7 hari; HRD memeriksa |
| Sabtu/Minggu di kantor | Tidak otomatis hadir; karyawan memulai lembur sendiri |
| Lembur lewat tengah malam | Batas pulang = jam selesai + 12 jam  |
| HRD menolak lembur | Catatan wajib; jam pulang tetap tercatat, lembur tidak dihitung |
| HRD mengajukan lembur sendiri | Diputus HRD lain atau master |
| Absensi nonaktif | Semua di atas mati (saklar lama) |

## Tidak termasuk
Upah lembur, karyawan DEPO ISL, pelacakan lokasi sepanjang hari, iPhone versi aplikasi.

## Keamanan
IP jaringan kantor dan id HP hanya dibaca server/pengurus; tidak di repo. Data router diterima lewat fungsi bertoken dengan batas laju.

## Progres tahap 1
- Selesai: `functions/absensi-wifi.js` (callable `absenKantor`, `absensiWifiAdmin`), aturan Firestore/Storage + uji, layar karyawan `public/js/absensi-wifi.js`, tab Lembur dan Jaringan dan HP, `tests/asap/uji-absen-wifi.js`.
- Belum: lembur di laporan PDF/Excel; aplikasi Android (tahap 2); router (tahap 3).
- Fitur WiFi baru berlaku setelah satu jaringan didaftarkan dan Absensi dinyalakan.
