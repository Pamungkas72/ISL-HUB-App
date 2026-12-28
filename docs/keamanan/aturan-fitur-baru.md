# Checklist keamanan fitur baru

Ditetapkan 28 Des 2026 untuk menahan serangan yang dibantu AI: pemindaian aturan dan kode publik, panggilan API langsung tanpa aplikasi, penghabisan kuota, dan penyisipan perintah ke agen AI. Anggap penyerang membaca seluruh repo ini dan memanggil Firestore, Storage, dan Cloud Function langsung. Tombol yang disembunyikan di klien bukan pengaman.

| # | Bila fitur… | Wajib | Uji |
|---|---|---|---|
| 1 | menambah koleksi Firestore | `match` sendiri: sesi, status `aktif`, peran, kelompok/pemilik; field dibatasi (`hasOnly`), tipe dan panjang dicek; pemilik tidak bisa diganti | `tests/rules/aturan.test.mjs`: tanpa login, menunggu, nonaktif, peran lain, pemilik lain |
| 2 | menulis angka yang menilai orang atau uang (peringkat, saldo, persetujuan) | tidak ditulis akun yang diuntungkan; staf atau Cloud Function saja | sda. |
| 3 | menambah folder Storage | `match` sendiri; `get` dan `list` dipisah, `list` hanya staf; ukuran + daftar putih tipe | `tests/rules/storage.test.mjs` |
| 4 | menambah callable | `wajibSesi` / `adalahMaster` (`functions/sesi.js`), lalu status `aktif` + peran; validasi masukan; `hitungBatas` per akun; galat tanpa rincian | `tests/unit/*` |
| 5 | bisa dipanggil tanpa login | batas laju per IP **dan** harian semua pemanggil, jawaban sama untuk ada/tidak ada, `maxInstances` | sda. |
| 6 | memakai API berbayar (Google Maps, Resend, model AI) | kunci hanya di server; batas per akun **dan** plafon harian semua akun; hasil di-cache | plafon habis = API tidak dipanggil |
| 7 | menampilkan isian pengguna | escape; URL `https?`; tanpa `innerHTML` mentah; tanpa `on*` | uji asap |
| 8 | mengirim isian pengguna ke model AI | isian dipisah dari perintah dan dianggap tidak tepercaya; keluaran model divalidasi; model tidak punya hak tulis, hapus, atau kirim tanpa persetujuan orang; data modal dan pribadi tidak dikirim | uji isian berisi perintah palsu |
| 9 | menambah workflow | action ber-SHA, `permissions` minimal, `npm ci --ignore-scripts`, tanpa `pull_request_target`, tanpa artifact/ringkasan, nilai `github.event.*` tidak ditulis langsung di `run` | `tests/unit/penjaga-keamanan.test.mjs` |
| 10 | menambah paket, plugin, atau hook | izin pemilik, lockfile, `npm audit` | sda. |

Sebelum PR: jalankan uji baris terkait, tinjauan `peninjau`, dan catat temuan yang tersisa di repo privat (bukan di sini).
