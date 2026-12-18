# Serah terima: chip DEPO ISL di portal ISL HUB (tahap 2)

Untuk sesi di repo `Pamungkas72/ISL-HUB-App`. Baca `docs/kesepakatan/login-portal.md` di repo DEPO-ISL-App lebih dulu. Tanpa data nyata di berkas ini.

## Tujuan
Di portal login ISL HUB (`public/index.html`, `js/login-portal.js`), ganti chip placeholder "Modul 2" dengan chip **DEPO ISL** (aktif); chip Modul 3 sampai 5 tetap "segera hadir" (urutan dan warna sama dengan portal depo). Memilih chip DEPO ISL menampilkan form login depo di panel yang sama; chip ISL HUB tetap seperti sekarang.

## Alur login DEPO dari portal
1. Muat modul `login-depo.js` dari repo DEPO (disalin ke ISL HUB atau diimpor dari alamat aplikasi depo; CSP ISL HUB perlu mengizinkan host depo pada `script-src` dan `connect-src`).
2. Masuk ke Firebase depo (proyek `depo-isl-1`) dengan email dan kata sandi lewat aplikasi Firebase kedua (nama aplikasi `depo`), konfigurasi dari `https://<alamat-depo>/__/firebase/init.json`.
3. Panggil fungsi callable `buatKodeMasuk` (region `asia-southeast2`) memakai sesi itu; hasilnya `{ kode }`.
4. Pindah ke `https://<alamat-depo>/serah-terima#k=<kode>`. Jangan menaruh kode di query string.
5. Keluarkan sesi aplikasi depo di portal (`signOut`) agar tidak tertinggal di origin ISL HUB.

## Syarat
- Daftarkan alamat portal ISL HUB pada parameter `ASAL_PORTAL` fungsi depo (CORS).
- Keadaan galat: akun nonaktif, kode gagal, jaringan. Teks ID dan English di kamus.
- Aturan ISL HUB berlaku (ID/EN, HP dan desktop, tema).

## Tambahan (18 Des 2026): perpindahan chip tanpa perubahan terlihat
Keputusan pemilik: saat pindah antara chip ISL HUB dan DEPO ISL, kartu login **tidak boleh terlihat berubah**; hanya chip yang menyala berpindah.
- Sisi DEPO sudah disamakan dengan ISL HUB: judul, subjudul, label ("Email, username, atau nomor telepon", "Password"), tombol, tautan ("Belum punya akun? Daftar akun", "Lupa kata sandi?"), ikon mata, teks portal ("Pilih modul…"), EN mengikuti kamus ISL HUB, dan tanpa sakelar bahasa di halaman login. Ukuran dan posisi kartu terukur sama di HP dan desktop.
- Sisi ISL HUB: baris chip harus **ISL HUB, DEPO ISL, Modul 3, Modul 4, Modul 5** (urutan dan warna sama dengan DEPO: biru, oranye, hijau, merah, kuning). Jangan mengubah tata letak kartu, label, atau teks di atas; bila ISL HUB mengubahnya, ubah DEPO ISL juga di repo ini.
- Beda yang tetap: tulisan merek pojok kiri atas ("ISL HUB" vs "DEPO ISL"), sesuai pilihan pemilik.

## Satu halaman, tanpa pindah aplikasi saat ganti chip (keputusan pemilik, 18 Des 2026)
Pemilik ingin pindah chip **tidak terasa seperti pindah aplikasi**: satu klik chip, kartu langsung berganti, tanpa muat halaman baru dan tanpa klik dua kali.
- **Portal ISL HUB adalah satu-satunya pintu masuk.** Kedua form (ISL HUB dan DEPO ISL) hidup di halaman itu; chip hanya menukar form di tempat (tanpa navigasi, tanpa muat ulang). Alur DEPO di atas (login ke Firebase depo, `buatKodeMasuk`, pindah ke `/serah-terima#k=`) baru berjalan **setelah** Masuk ditekan, bukan saat chip diklik.
- **Chip aktif bisa dipilih lewat alamat:** `…/index.html#depo` membuka portal dengan chip DEPO ISL menyala (dan `#isl` untuk ISL HUB). Dipakai saat keluar dari DEPO atau sesi habis.
- **Pilihan chip diingat** di perangkat itu (localStorage), jadi pembukaan berikutnya langsung di chip terakhir.
- **Sisi DEPO** (repo ini) sudah siap: `LOGIN_DI_PORTAL` di `public/js/konfigurasi.js`. Bila `true`, halaman login DEPO langsung mengalihkan ke portal (`#depo`), dan tombol Keluar mengarah ke sana. Nilainya `false` sampai chip DEPO ISL di ISL HUB berjalan; ubah lewat PR kecil.
- Tidak ada lagi baris "pindah ke aplikasi lain" saat ganti chip: chip ISL HUB di sisi DEPO tidak muncul karena halaman login DEPO tidak ditampilkan lagi.
- Batas teknis: pindah ke aplikasi DEPO setelah login tetap memuat halaman baru (beda alamat); itu terjadi sekali, setelah Masuk, seperti login biasa.
