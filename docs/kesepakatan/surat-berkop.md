# Surat berkop dan Word MOM (Legal)

Status: **menunggu persetujuan pemilik** (31 Des 2026). Belum dibangun. Prototipe: `prototipe/surat-berkop.html`.

## Ringkasan
1. Tujuan: unduh Word dan PDF berkop sebagai dasar surat manual (PDF ditambahkan 1 Jan 2027). Tampilan A. **Kop sama dengan quotation, tanpa deretan layanan** (diputuskan 2 Jan 2027).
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

## Usulan perluasan: register dokumen (komentar prototipe 2 Jan 2027, belum disepakati)
- Tab **Dokumen** (menggantikan "Surat"): surat keluar, surat kuasa, pernyataan, tugas, berita acara, perjanjian, addendum, MOU, MOM.
- **Diputuskan (2 Jan 2027):** nomor otomatis gaya 1, `001/<JENIS>/<ISL|LPCL>/<romawi>/<tahun>`.
- Cari cepat: kata kunci (nomor, perihal, pihak) + saring entitas dan jenis.
- Unggah berkas final (PDF/foto, maks. 4 MB, versi lama tidak ditimpa), cetak, dan bagikan.
- Tautan bagikan: token acak, berlaku terbatas, bisa dicabut; aturan di `docs/keamanan/aturan-unggah-tautan.md`.
- Nomor MOM baru memakai gaya 1 (diputuskan 2 Jan 2027, sudah di aplikasi).
- Terbuka: daftar jenis final, nasib nomor MOM/BAST/quotation yang sudah ada.

## Usulan: pengingat Legal (permintaan pemilik 2 Jan 2027, belum disepakati)
- Tab **Pengingat** di Legal dan bagian Legal di lonceng.
- Akun Legal hanya menerima pemberitahuan Legal; admin dan master menerima semua.
- Sumber: kontrak (60/30 hari, berakhir), dokumen perusahaan, tugas MOM, berkas final belum diunggah.
- **Diputuskan (2 Jan 2027):** akun Legal boleh melihat dan mengelola kontrak, dokumen perusahaan, dan dokumen (penuh). Keempat sumber pengingat dipakai; berkas final diingatkan setelah 7 hari.

## Usulan: editor dokumen di aplikasi (komentar prototipe 2 Jan 2027, belum disepakati)
- Mengubah keputusan awal "Ditulis di Word": isi bisa ditulis di aplikasi; unduh Word tetap ada.
- **Diputuskan (2 Jan 2027):** editor hanya di desktop, selengkap mungkin: gaya, huruf, ukuran, warna, stabilo, perataan, daftar, indentasi, spasi, tabel (tambah/hapus baris dan kolom), gambar, garis, halaman baru, tanda tangan, simbol, margin, perbesaran, cari-ganti, hitung kata, simpan draf, unduh PDF/Word.
- Kop, kaki, nomor, dan tujuan terkunci.
- Tidak setara MS Word (tanpa komentar, lacak perubahan, atur margin, gambar bebas). Pustaka editor pihak ketiga butuh izin pemilik.
- Isi tersimpan wajib dibersihkan (`bersihkanHtml`) sebelum ditampilkan.

## Usulan: notulen rapat (permintaan pemilik 2 Jan 2027, belum disepakati)
- PDF MOM, 3 opsi di kanvas "Opsi PDF Notulen Rapat (MOM)": A tabel formal, B keputusan di atas, C narasi per agenda.
- Wajib ada: kop, nomor, tanggal/waktu/tempat/acara, pimpinan, notulen, peserta hadir dan tidak hadir, pembahasan, keputusan, tugas (penanggung jawab, tenggat, status), rapat berikutnya, TTD, kaki halaman. Opsional: tindak lanjut sebelumnya, mengetahui pihak luar, foto.
- Layar Rapat: catat cepat per agenda (Catatan, Keputusan, Tugas), HP dan desktop.
- Dengarkan rapat: dikte peramban (gratis, audio diproses Google/Apple, tanpa pembeda pembicara); ringkasan otomatis butuh layanan berbayar dan izin pemilik.
- Dikte: tingkat 1 disetujui (2 Jan 2027); header `Permissions-Policy` diubah ke `microphone=(self)` agar tombol dikte MOM bisa dipakai.
- Opsi modern D (blok keputusan), E (lini masa), F (per penanggung jawab) di kanvas yang sama: pemilik menyatakan belum cocok (2 Jan 2027); menunggu contoh atau arahan.
