# Entitas penerbit dokumen (catatan pemilik, 7 Des 2026)

Grup punya dua entitas. Dokumen bisa terbit atas nama salah satunya.

| Kode | Nama resmi | Singkatan | Logo | Dipakai untuk |
|---|---|---|---|---|
| `isl` | PT Indo Sukses Logistik | ISL | gambar **cap perusahaan** di profil akun (`PENG.aset.cap`); cadangan `public/js/logo.js` bila belum diunggah | bawaan semua dokumen |
| `lpc` | PT Liani Prima Cahaya Logistik | LPCL | `public/img/logo-lpcl.jpg` (latar marun) | biasanya sewa-menyewa kendaraan |

Aturan:
- LPCL adalah anak perusahaan ISL. **Alamat, telepon, email, dan tagline LPCL sama dengan ISL**; yang berbeda hanya nama, singkatan, logo, dan tulisan cap.
- Entitas dipilih **tepat sebelum cetak/terbit** (jendela "Cetak atas nama perusahaan"). Pilihan hanya mengganti template PDF: kop, cap, nama perusahaan di kolom TTD, dan kaki. Isi dokumen tidak berubah.
- Bingkai tema-b dan susunan kop tetap sama untuk kedua entitas (aturan Desain PDF seragam di `CLAUDE.md`).
- Berlaku untuk BAST/inspeksi kendaraan (prototipe: `docs/kesepakatan/tracking-inspeksi-bast.md`) dan **nanti untuk fitur Legal**: kontrak sewa-menyewa kendaraan sering terbit atas nama LPCL. Rancang fitur Legal dengan pilihan entitas yang sama.
- **Logo ISL di kop** (keputusan pemilik, 7 Des 2026): diambil dari gambar cap perusahaan yang diunggah di profil akun (sumber sama dengan cap di kolom TTD quotation). Berlaku untuk kop surat dan dokumen lain yang butuh logo entitas. Bila cap belum diunggah, pakai logo bawaan `logo.js`.
