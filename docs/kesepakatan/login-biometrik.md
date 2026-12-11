# Login biometrik (passkey) — kesepakatan 11 Des 2026

Disetujui pemilik ("Sepakat, bangun", 11 Des 2026). Acuan builder dan pemeriksaan akhir.

## Ringkasan
1. Tujuan: masuk cepat dengan sidik jari / Face ID (HP) dan Windows Hello / Touch ID (desktop), tanpa mengetik sandi.
2. Pengguna: **semua akun** (master, admin, kepala divisi, anggota Daily Job, sales).
3. Teknologi: **passkey (WebAuthn)**. Data biometrik tetap di perangkat; server hanya menyimpan kunci publik.
4. Aktivasi: tawaran sekali setelah login sandi (pop-up "Masuk lebih cepat berikutnya?"), atau Pengaturan › Tampilan dan akun › kartu "Masuk dengan biometrik".
5. Login: **tombol ikon sidik jari tanpa teks, kotak di samping tombol Masuk** (opsi A). Keterangan lewat `title` + `aria-label`.
6. Cadangan: login sandi tetap ada.
7. Kelola: kartu Pengaturan berisi daftar perangkat (nama, didaftarkan, terakhir dipakai, Hapus). Admin/master mencabut semua passkey akun lain di Akun dan akses.
8. Aturan sesi (diam 10 menit / 24 jam) tetap.
9. Tidak termasuk: aplikasi native, ganti sandi lewat biometrik.

## Gambar
`gambar/biometrik-1a-ikon-a-{hp,desktop}.png` (login, terpilih), `biometrik-2-dialog-sistem-*` (dialog bawaan OS), `biometrik-3-gagal-*` (galat), `biometrik-4-tawaran-*` (tawaran aktivasi), `biometrik-5-pengaturan-*` (kelola perangkat). Skrip: `tests/audit/gambar-login-biometrik.js`. Gambar 1/1b/1c = opsi yang tidak dipilih.

## Tabel logika
| Jika … | Maka … |
|---|---|
| Perangkat belum mengaktifkan biometrik | Tombol ikon tidak muncul |
| Login sandi berhasil, perangkat mendukung, belum aktif | Tawaran sekali; "Nanti saja" → ditawarkan lagi setelah 30 hari |
| Perangkat/browser tidak mendukung | Tanpa tawaran; Pengaturan menulis "Perangkat ini belum mendukung" |
| Ikon ditekan, biometrik cocok | Masuk ke Beranda |
| Dibatalkan / tidak dikenali | Galat (hilang sendiri 10 detik), form sandi tetap bisa dipakai |
| Passkey sudah dihapus | "Kunci masuk di perangkat ini sudah dicabut. Masuk dengan kata sandi, lalu aktifkan lagi di Pengaturan." Penanda perangkat dihapus |
| Akun nonaktif/dihapus/disabled | Ditolak server |
| Ganti sandi | Passkey tetap berlaku |
| Satu akun | Maksimal 5 passkey |
| Admin aktif/master | Boleh mencabut semua passkey akun lain |
| Percobaan berulang | Dibatasi per IP (`hitungBatas`) |
| Domain berubah | Passkey lama tidak berlaku; tawaran muncul lagi |

## Keputusan teknis
- Cloud Functions (`functions/passkey.js`, region `asia-southeast2`), pustaka `@simplewebauthn/server`; masuk = `createCustomToken` → `signInWithCustomToken`.
- Koleksi khusus server: `passkey/{credentialId}`, `passkey_tantangan/{id}` (tanpa akses klien di rules).
- rpID = hostname origin yang diizinkan (domain hosting project, localhost, domain kustom lewat env `PASSKEY_DOMAIN`).
- Penanda perangkat: `localStorage islhub-passkey` (uid).
