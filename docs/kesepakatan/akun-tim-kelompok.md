# Kesepakatan: Akun tim per kelompok Daily Job (11 Des 2026)

Disepakati pemilik ("Sepakat bangun", Opsi C + rolling jabatan + koreksi hak).

## Ringkasan
1. Jalan pintas membuat akun langsung masuk satu kelompok Daily Job, dari **Daily Job › Pengaturan › Akun tim** (Tracking: menu Pengaturan; kelompok lain: tab Pengaturan).
2. **Hanya master dan admin aplikasi** yang membuat akun dan mengubah jabatan. Kepala/anggota hanya melihat daftar.
3. Isian: Nama lengkap, Email, WhatsApp (opsional), Jabatan. Aturan sama dengan Pengaturan › Akun dan akses: email unik, sandi sementara 10 karakter tampil sekali (Salin / Kirim WA), WA dinormalisasi 62…, akun langsung aktif, tercatat di riwayat akun, kode unit kelompok otomatis.
4. Jabatan Tracking: **Ops / Admin Tracking / Head / Lihat saja**. Kelompok lain: **Anggota / Kepala divisi / Lihat saja**. Admin aplikasi tetap dibuat di Akun dan akses.
5. **Rolling**: ketuk akun di Akun tim → pilih jabatan baru → Simpan. Memilih Head = konfirmasi, Head lama menjadi Ops/Anggota. Berlaku saat masuk berikutnya; tercatat "Ops → Admin Tracking".
6. Admin Tracking = `dj_kelompok.adminKel` (sudah ada, keputusan 53). adminKel kosong = masa transisi (semua anggota berhak Admin Tracking untuk order/batal); daftar Akun tim memberi catatan bila belum ada yang ditandai.
7. **Tidak termasuk**: akun username lama, membuat Admin/Sales dari sini, impor massal, kepala membuat akun, alur persetujuan jadwal inspeksi (fitur jadwal inspeksi belum dibangun; aturannya dicatat di bawah untuk saat dibangun).

## Gambar
`gambar/akun-tim-alur-hp.png`, `gambar/akun-tim-alur-desktop.png`, `gambar/akun-tim-jabatan-opsi.png` (Opsi C dipilih), `gambar/akun-tim-rolling-jabatan.png`.

## Hak per jabatan (final)
| Hal | Ops | Admin Tracking | Head | Admin aplikasi / Master |
|---|---|---|---|---|
| Catat job, BAST, Inspeksi, BA, SJ/DO | ✔ | ✔ | ✔ | ✔ |
| Pengaturan operasional (checklist, kontak, jenis BA, pengingat) | lihat | ✔ | ✔ | ✔ |
| Pengaturan kritikal (jenis unit, SLA, batas dana, nomor dokumen, tautan) | lihat | ✔ | ✔ | ✔ |
| Mengajukan dana / jadwal inspeksi | ✔ | ✔ | ✔ (langsung disetujui) | ✔ |
| Menyetujui dana / jadwal inspeksi (sebelum Finance) | — | — | ✔ | ✔ |
| **Menilai hasil kerja, menetapkan target** | — | — | — | ✔ (**semua kelompok**) |
| Membuat akun, ubah jabatan | — | — | — | ✔ |
| Hak akses Pengaturan Tracking; hapus | — | — | — | Master |

## Tabel logika
| Jika | Maka |
|---|---|
| Master/admin membuka Akun tim | Daftar anggota + tombol Buat akun; ketuk akun = ubah jabatan |
| Kepala/anggota membuka Akun tim | Hanya daftar |
| Email sudah ada | Galat di bawah isian email, tidak dibuat |
| Jabatan Ops/Anggota | peran `dj`, akses.dj 2 |
| Jabatan Lihat saja | peran `dj`, akses.dj 1 |
| Jabatan Admin Tracking | Ops + uid masuk `adminKel` |
| Jabatan Head/Kepala | uid jadi `kepala` (satu per kelompok); kepala lama turun ke Ops/Anggota |
| Rolling keluar dari Head/Admin Tracking | uid dilepas dari `kepala`/`adminKel` |
| Kelompok diarsipkan | Tombol Buat akun disembunyikan |
| Penilaian (Setujui/Perlu revisi) dan tingkat target | hanya admin aplikasi (3) dan master (4); kepala = tingkat anggota (1) di semua kelompok |

## Keputusan
- 11 Des 2026: Opsi C (Admin Tracking jabatan di kelompok); Head ikut mengatur hal kritikal; penilaian/target hanya admin aplikasi + master di **semua kelompok**; penyetuju dana/jadwal = Head, admin aplikasi, master (Admin Tracking hanya mengajukan).
