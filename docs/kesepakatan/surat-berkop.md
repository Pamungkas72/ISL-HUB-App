# Surat berkop dan Word MOM (Legal)

Status: **menunggu persetujuan pemilik** (31 Des 2026). Belum dibangun. Prototipe: `prototipe/surat-berkop.html`.

## Ringkasan
1. Tujuan: unduh Word dan PDF berkop sebagai dasar surat manual (PDF ditambahkan 1 Jan 2027, permintaan pemilik). Tampilan A, kop gaya MOM.
2. Pengguna: **master dan admin**.
3. Tab baru **Surat** di Legal; isi surat **diketik di Word**, aplikasi hanya mencatat data surat.
4. Isian: entitas (ISL/LPCL), kepada, perihal, tanggal, bahasa (ID/EN), nomor resmi atau tanpa nomor.
5. Nomor: `001/SRT/ISL/XII/2026`; urutan per tahun, LPCL terpisah (`001/SRT/LPCL/...`).
6. MOM mendapat tombol **Unduh Word** di samping PDF.
7. Kop, bingkai, kaki terkunci sama dengan PDF; isi bisa diedit.
8. **Tidak termasuk:** tulis isi di aplikasi, unggah surat final, persetujuan berjenjang, TTD/cap otomatis, tabel per lini quotation (menyusul).

## Tabel logika
| Jika | Maka |
|---|---|
| Nomor resmi, simpan berhasil | Nomor diambil berurutan, surat masuk daftar, file diunduh |
| Tanpa nomor | Baris nomor kosong, urutan tidak terpakai, tidak masuk daftar |
| Simpan gagal | Nomor tidak terpakai (satu transaksi), pesan galat + Coba lagi |
| Kepada atau Perihal kosong, nomor resmi | Ditolak, minta diisi |
| Unduh ulang dari daftar | Nomor dan data sama, tanpa nomor baru |
| Tahun tanggal surat berganti | Urutan mulai 001 (menurut tanggal surat) |
| Akun selain master/admin | Tab Surat tidak tampil; aturan Firestore menolak |
| Word MOM, MOM draf | Nomor tertulis "Draf" |
| Edit di Word | Tidak mengubah data di aplikasi |
