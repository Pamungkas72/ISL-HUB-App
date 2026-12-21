# Kontrak: satu portal, satu form login (ISL HUB dan DEPO ISL)

Keputusan pemilik, 18 Des 2026. **Berlaku untuk repo `ISL-HUB-App` dan `DEPO-ISL-App`, dan untuk setiap chip modul berikutnya.** Wajib dibaca sesi mana pun yang menyentuh login, portal, atau chip modul. Salinan identik ada di kedua repo; bila diubah di satu repo, ubah di repo lain pada hari yang sama. Melengkapi `login-portal.md` dan `serah-terima-isl-hub-chip-depo.md`.

## Prinsip
1. **Satu portal, satu form, satu set isian.** Semua modul memakai form login yang sama persis: bidang, urutan, label, tombol, tautan, ukuran, dan perilaku. Chip hanya menukar modul tujuan; kartu tidak terlihat berubah.
2. **Tanpa transisi.** Tidak ada tombol "lanjut ke aplikasi ...", halaman perantara, atau klik kedua. Satu kali **Masuk**, lalu pengguna langsung sampai di aplikasi modul yang chip-nya menyala.
3. **Pintu tunggal.** Form hidup di portal ISL HUB. Halaman login di aplikasi modul hanya mengalihkan ke portal (`#<modul>`), tidak punya tampilan sendiri.
4. **Modul baru mengikuti.** Chip Modul 3, 4, 5 dan seterusnya memakai form ini tanpa pengecualian. Mengubah form = mengubah kontrak ini dulu (persetujuan pemilik), lalu semua repo.
5. Beda yang sah hanya: tulisan merek pojok kiri atas, warna chip, dan tujuan setelah Masuk.

## Isian form (urutan tetap)
| No | Bidang | Keterangan |
|---|---|---|
| 1 | Masuk dengan sidik jari | Ikon (`id="btn-bio"`) di samping tombol Masuk, tersembunyi bawaan; tampil hanya bila perangkat mendukung dan sudah didaftarkan. **Sudah jalan di ISL HUB; di DEPO dibangun** sesuai `login-sidik-jari-absen-depo.md` |
| 2 | Email, username, atau nomor telepon | satu kolom teks (`id="email"`) |
| 3 | Password | dengan ikon mata (tampil/sembunyi) |
| 4 | Tombol **Masuk** | satu tombol utama, status "Memeriksa…" |
| 5 | Tautan "Belum punya akun? Daftar akun" | membuka form minta akun di kartu yang sama |
| 6 | Tautan "Lupa kata sandi?" | |
| 7 | Tombol "Absen hari ini" | `id="btn-absen"` di bawah isian, tersembunyi bawaan; muncul hanya bila absensi aktif untuk modul itu. Setelah Masuk membuka layar absen, bukan beranda. **Sudah jalan di ISL HUB; di DEPO dibangun** sesuai `login-sidik-jari-absen-depo.md` |
Bidang baru (mis. kode verifikasi) hanya boleh ditambah lewat perubahan kontrak ini.

## Alur setelah Masuk
1. Portal memeriksa akun ke Firebase modul yang dipilih.
2. Berhasil: langsung berpindah ke aplikasi modul (untuk DEPO: `buatKodeMasuk`, lalu `/serah-terima#k=<kode>`, otomatis). Tanpa tombol tambahan.
3. Gagal: pesan galat di kartu yang sama (pesan umum untuk kredensial; "Akun belum aktif, hubungi admin" untuk akun nonaktif).
4. Keluar dari modul atau sesi habis: kembali ke portal dengan chip modul itu menyala (`#depo`, `#isl`, dst.); chip terakhir diingat di perangkat.

## Tombol kembali dan keluar (berlaku di kedua sisi)
- Keluar memakai `location.replace` ke portal: halaman terlindung hilang dari riwayat, jadi tombol kembali (browser, HP, gestur) tidak membukanya lagi.
- Halaman terlindung `Cache-Control: no-store`; bila dipulihkan dari cache tombol kembali (`pageshow` + `persisted`), dimuat ulang dan diperiksa sesinya, tanpa sesi = kembali ke portal.
- Sesi habis atau keluar di tab lain: tab ini ikut kembali ke portal.
- Portal: setelah Masuk dan kembali ke portal lewat tombol kembali, kolom password kosong dan form tidak menampilkan data akun sebelumnya.

## Tabel logika
| Jika | Maka |
|---|---|
| Pengguna menekan chip | Kartu langsung berganti di tempat, tanpa muat halaman dan tanpa klik kedua |
| Pengguna menekan Masuk dengan akun benar | Langsung masuk ke aplikasi modul aktif, tanpa tombol lanjut |
| Alamat dibuka dengan `#depo` / `#isl` | Chip itu menyala |
| Halaman login aplikasi modul dibuka langsung | Dialihkan ke portal dengan chip modulnya (setelah sakelar `LOGIN_DI_PORTAL` true) |
| Chip modul belum rilis | Hanya keterangan "segera hadir"; form tidak berubah |
| Perangkat tidak mendukung sidik jari | Tombol sidik jari tidak tampil; sisanya sama |
| Bahasa ID/EN atau terang/gelap diganti | Semua isian di atas berganti bersama, di kedua sisi |

## Daftar periksa tiap perubahan login
- HP dan desktop, terang dan gelap, ID dan EN.
- Ukuran dan posisi kartu sama di semua chip (ukur, jangan perkirakan).
- Uji otomatis kontrak di repo masing-masing lulus (`tests/tampilan/kontrak-login.test.mjs` di repo DEPO; repo ISL HUB menyalin uji yang sama).

## Kontrak mesin (dibaca uji otomatis, jangan diubah tanpa mengubah dokumen ini)
```json kontrak-login
{
  "bidangUrut": ["email", "password"],
  "tombolMasuk": "btn-submit",
  "aksiTambahan": ["btn-bio", "btn-absen"],
  "chipUrut": ["chip-isl", "chip-depo", "m3", "m4", "m5"],
  "kamusTetap": {
    "masuk.email": ["Email, username, atau nomor telepon", "Email, username, or phone number"],
    "masuk.sandi": ["Password", "Password"],
    "masuk.tombol": ["Masuk", "Sign in"],
    "masuk.minta_tautan": ["Belum punya akun? Daftar akun", "No account yet? Register an account"],
    "masuk.lupa_tautan": ["Lupa kata sandi?", "Forgot password?"]
  }
}
```

## Status penerapan
| Sisi | Keadaan (18 Des 2026) |
|---|---|
| DEPO ISL (repo ini) | Form identik; uji kontrak ada; `LOGIN_DI_PORTAL` **true** (login DEPO hanya di portal) |
| ISL HUB | Selesai (PR #231): chip menukar form di tempat, login DEPO otomatis ke serah-terima. Periksa bahwa uji kontrak sudah disalin ke repo itu |
| Sidik jari dan Absen | ISL HUB sudah punya; DEPO: kesepakatan `login-sidik-jari-absen-depo.md` (20 Des 2026), belum dibangun |
