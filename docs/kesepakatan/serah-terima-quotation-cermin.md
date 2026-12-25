# Revisi PDF quotation lewat prototipe cermin (25 Des 2026)

Baca ini lebih dulu. Menggantikan prototipe tulis tangan (`prototipe/quotation-seragam/`) sebagai tempat pemilik berkomentar.

- **Artifact:** slug `05884274-3804-4b04-b26d-c29003d230ca`, https://claude.ai/artifact/1gd7HTetvKQgyaPbhT1fdj (akses: owner).
- **Isinya sama dengan aplikasi** karena dirender oleh kode aplikasi (`renderDok`), dengan data contoh dan pengaturan bawaan (kop, S&K).
- **Alur:** pemilik komentar per lini → ubah **kode aplikasi** (bukan HTML prototipe) → uji → PR → merge → bangkitkan ulang dan terbitkan.
- **Bangkitkan ulang** (setelah `git fetch origin main`):
  `NODE_PATH=/opt/node22/lib/node_modules node docs/kesepakatan/prototipe/alat/buat-cermin.js <folder> <YYYY-MM-DD>`
  lalu `publish_files` (mode patch) `index.html`, `dok.css`, `img/*`.
- **Jangan komit hasil bangkitan**; cukup alatnya.

## Terlihat saat dibuat (belum diperbaiki, menunggu komentar pemilik)
- Sewa Unit: "Rp" turun ke baris sendiri di kolom tarif.
- Freight Forwarding (belum diseragamkan): tarif Rupiah berlabel "USD", Jumlah tidak mengalikan Qty.
- Distribusi: chip layanan "EXPRESS" terpotong dua baris.
