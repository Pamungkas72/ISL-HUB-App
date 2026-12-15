# Kesepakatan (draf): Tally umum + profil tally per customer (12 Des 2026)

Status: **tahap 1–2 disetujui** (ringkasan, gambar + prototipe, 12 Des 2026). Tahap 3: tabel logika menunggu persetujuan. Belum boleh dibangun.
Prototipe: https://claude.ai/artifact/WjFKqRUXsD1WpTqD6ArKpE · Gambar: `gambar/tally-profil/` (HP + desktop tiap langkah).
Acuan lama yang tetap berlaku: `tally-puma-dsr.md` (tally umum H2, impor SPM, pindai, DSR desain C).

## Ringkasan (disetujui)
1. Halaman Tally berisi **Tally umum** (desain H2, bawaan, tidak bisa dihapus) dan **profil tally per customer** (alur khusus sampai DSR).
2. **Puma = profil pertama**. Impor SPM, Bagi mobil, Pindai, DSR berada di halaman profil Puma.
3. Halaman Tally: kartu Tally umum, kartu tiap profil, tombol **+ Buat profil**. Profil dibuka → tab sesuai isi profil.
4. Peran: **Admin dan Master** membuat/ubah/duplikat profil; **Ops** memakai (impor, bagi mobil, cetak); **Checker** mengisi/memindai.
5. **Buat profil** = 6 langkah pilihan dengan pratinjau A4 langsung: Customer · Data & hitung · Isi lembar · Pemeriksaan · Laporan · Tinjau.
6. Tab profil mengikuti pilihan (tanpa impor → tanpa tab Impor, dst.).
7. **Profil berversi**: perubahan hanya untuk tally baru; dokumen terbit tetap memakai versinya.
8. Dokumen tetap A4, operasional (tanpa kop, aksen), entitas ISL/LPCL.
9. Tidak termasuk: editor desain bebas, regex/rumus manual, integrasi API/EDI customer, penagihan, stok gudang.

## Keputusan tambahan
- Hak akses profil: **Admin dan Master** (12 Des 2026).
- Profil dibuka dari **halaman Tally dan tautan di Master › Customer** (12 Des 2026).
- Profil **bisa dihapus bila belum pernah dipakai**; yang sudah punya tally hanya bisa **dinonaktifkan** (riwayat tetap terbuka) (12 Des 2026).
- Kolom kustom jenis **Pilihan**: daftar pilihan diisi di langkah 3 saat menambah kolom, dipisah koma (12 Des 2026).
- Impor perintah muat: sheet dipilih otomatis dari judul kolom; setiap file diarsipkan (lihat `tally-puma-dsr.md`).
- Tally umum mode "Terisi dari job": kartu "Isian dari job" bisa diubah, pratinjau ikut berubah, tombol "Ambil ulang dari job" (12 Des 2026).
- Judul kolom ringkas dan tidak turun baris: No., Deskripsi barang, Kemasan, Jumlah isi, Kondisi, Keterangan, Palet ke-, Jumlah karton, No. batch, Kedaluwarsa, Berat (kg), Kode barang, No. DN/PO (12 Des 2026).
- Profil bisa **dikunci ke satu entitas** ("Hanya entitas ini" di langkah 1); **Puma hanya ISL**, tanpa pilihan LPCL saat cetak (12 Des 2026).
- **Lembar tally Puma = verifikasi muat per palet**: tabel Palet ke- | Jumlah karton | Keterangan, total palet dan karton, jumlah handling palet per mobil. Tanpa No. DN/PO, kode barang, dan baris satuan (12 Des 2026). Terbuka: Pindai per karton tetap atau diganti input jumlah per palet.
- Lembar Puma: tabel palet **2 blok = 48 palet per lembar**, TTD Checker/Admin gudang/Driver di lembar yang sama dan lebih lega (tinggi 144 px); lebih dari 48 lanjut lembar berikut dengan nomor tally sama (12 Des 2026).
- Kotak tanda tangan lembar tally hanya **TTD** (tanpa cap) (12 Des 2026).
- **Tab Bagi mobil dihapus**: satu mobil = satu lembar tally (Tally 001 · Mobil 1 · nopol, dst.); lembar punya kolom "Mobil ke-"; DN tercatat ke mobil saat karton pertamanya dipindai; DSR merangkum per mobil (12 Des 2026). Terbuka: aturan satu DN tidak dipecah ke dua mobil.
- **Pindai digabung ke DSR** (tab "Pindai & DSR"): pilih mobil → pindai (scanner USB/Bluetooth/Wi-Fi ke kolom Case ID, kamera HP dengan bingkai fokus Case ID, impor Excel hasil scan) → ringkasan DSR (12 Des 2026).
- Arsip SPM: **Opsi C per tanggal** dipilih; status teks (bukan tombol); aksi "Unduh Excel" = file SPM asli (12 Des 2026).
- Profil berentitas tetap (Puma = ISL): bagian "Atas nama perusahaan" **disembunyikan** (12 Des 2026).
- **Lembar muat dan bongkar dipisah**: cetak Muat + bongkar (bawaan) / Muat saja / Bongkar saja; nomor …-M / …-B; header Lokasi/Jam muat vs bongkar; kolom Customer dihapus dari lembar Puma (12 Des 2026).
- Pindai fase **Muat · scan in** dan **Bongkar · scan out** (cocok dengan data muat mobil yang sama); foto muat/bongkar per mobil (12 Des 2026).
- PDF DSR: info lokasi + checker muat/bongkar, ringkasan Case ID (SPM, scan in, scan out, belum ditemukan), resume dan rekap per mobil (scan in/out), pengecualian, foto muat/bongkar, lampiran Case ID per mobil per DN (penanda B = cocok bongkar) (12 Des 2026). Terbuka: Case ID lengkap atau 7 digit; foto di PDF atau tautan galeri.
- **DSR terbit**: daftar per tanggal (gaya arsip SPM), Bagikan = tautan pendek `<domain>/r/<token>`, WhatsApp, Email, Unduh PDF; halaman Pindai & DSR punya bilah langkah lengket (12 Des 2026). Terbuka: masa berlaku tautan.
- **Impor SPM digabung ke Pindai & DSR** (tab Impor SPM dihapus): langkah 1 SPM (kartu SPM aktif + Rincian & validasi) → 2 Mobil → 3 Pindai → 4 DSR → DSR terbit → Arsip SPM, satu halaman (13 Des 2026). Gambar 33–35.
- Bon muat dan bon bongkar = **dokumen terpisah, masing-masing 1 lembar "Hal 1/1"** dengan TTD di lembar yang sama (48 palet muat) (13 Des 2026).
- Kaki lembar tally memuat **hanya kontak Head tracking**, **satu baris di garis kaki** (tanpa nama PT) di antara nomor dokumen dan Hal; kotak TTD tanpa "Jam" (diisi Admin per profil; nomor asli dari pemilik) (13 Des 2026). Gambar kontak-a.
- Bon muat/bongkar Puma **selalu 1 lembar** dengan TTD, tanpa lembar lanjutan hanya untuk tanda tangan; sisa ruang kosong A4 otomatis dibagi ke baris tabel palet (prioritas tabel isian, lebih lega), TTD tetap 144 px (13 Des 2026). Gambar lembar-penuh.
- **Lampiran PDF DSR = desain B, log per karton** (13 Des 2026): halaman 1 resume + rekap; halaman 2 dst. per mobil, 4 angka (scan in, scan out, tidak ditemukan, Case ID di SPM) lalu tabel No. | Case ID lengkap | DN | jam scan in | jam scan out | status (Cocok in + out / Belum scan out / Tidak ditemukan); judul tabel diulang tiap halaman. Gambar dsr-b.
- **Tab Pindai & DSR = desain B "Pusat kerja"** (13 Des 2026), menggantikan halaman langkah bergulir:
  - Belum ada SPM: kartu "Mulai sesi pindai" + Impor SPM + 3 langkah.
  - SPM aktif: kartu "Sesi hari ini" (validasi, 4 KPI, progres per mobil scan in/out, + Mobil) dengan tombol Lanjut pindai dan Lihat & terbitkan DSR.
  - Layar pindai dan layar DSR terpisah dan fokus, masing-masing dengan tombol Kembali ke sesi.
  - DSR terbit dan Arsip SPM selalu di bawah pusat (2 kolom desktop, bertumpuk di HP).
  - Gambar pd-b-*.
- **DSR dari file scan Excel** (13 Des 2026), untuk checker yang memindai ke Excel di luar aplikasi. SPM tetap diimpor dulu sebagai pembanding. Layar "Buat DSR dari file scan Excel":
  1. Info sesi: tanggal, lokasi muat/bongkar dipilih dari riwayat (+ lokasi baru), checker dengan saran nama; terisi dari sesi terakhir dan draf tersimpan otomatis.
  2. File scan muat dan bongkar per mobil: hanya kolom Case ID yang dibaca, sheet dipilih otomatis; hasil langsung menampilkan jumlah cocok dan yang tidak ada di SPM.
  3. Ringkasan lalu Buat DSR (pratinjau dan terbit seperti biasa); nama checker dan lokasi masuk ke PDF.
  - Terbuka: Case ID yang tertukar mobil dipindah otomatis atau cukup ditandai. Gambar x1/x2.
- **Data scan dari file dilaporkan apa adanya** (15 Des 2026): template Excel (Case ID wajib, Jam scan dan Pemindai opsional); sumber file dipilih per mobil per fase; jam per karton hanya dari aplikasi atau file, selain itu "—" dan DSR menulis sumber + periode muat/bongkar. Tidak ada jam scan tiruan. Gambar x4-lampiran-m2.

## Isi langkah Buat profil
| Langkah | Pilihan |
|---|---|
| 1 Customer | customer (dari Master customer), nama profil, mulai dari Tally umum / salin profil lain, entitas bawaan |
| 2 Data & hitung | sumber: tanpa impor / impor Excel perintah muat; cara hitung: tulis tangan / input jumlah di aplikasi / pindai barcode (pola dari contoh kode); satuan handling dan isi |
| 3 Isi lembar | kolom header (katalog 12), kolom tabel (katalog 11, urutan naik/turun), kolom kustom (teks/angka/pilihan), baris per lembar 5–30, pihak TTD 2–4 |
| 4 Pemeriksaan | jumlah ≠ perintah muat, dobel, tidak di daftar, sudah terkirim, salah mobil; bagi mobil aktif/tidak |
| 5 Laporan | tanpa / DSR; blok resume per mobil, rekap, pengecualian, lampiran pindai; format PDF dan/atau Excel |
| 6 Tinjau | ringkasan semua pilihan, simpan sebagai v1 (atau v+1 saat ubah) |

## Tabel logika (tahap 3, draf)
| Jika | Maka |
|---|---|
| Peran Ops/Checker membuka halaman Tally | tombol Buat profil, Ubah, Duplikat tidak aktif; profil tetap bisa dipakai |
| Checker di profil Puma | hanya pindai dan lihat DSR; impor dan bagi mobil khusus Ops/Admin/Master |
| Sumber data = tanpa impor | tab Impor dan Bagi mobil tidak muncul; cek jumlah/tidak di daftar/terkirim/salah mobil tidak bisa dipilih |
| Cara hitung = pindai | wajib contoh kode; pola dibuat otomatis (mis. `IDB2B + 12 angka + -R`); tab Pindai muncul; cek dobel bisa dipilih |
| Cara hitung ≠ pindai | cek dobel dan blok Lampiran hasil pindai tidak bisa dipilih |
| Bagi mobil tidak aktif | cek salah mobil tidak bisa dipilih |
| Laporan = DSR | tab Laporan (DSR) muncul; minimal satu format kirim |
| Kolom tabel < 2 atau TTD di luar 2–4 | tidak bisa lanjut; pesan galat (toast) |
| Profil diubah | versi naik (v3 → v4), riwayat mencatat tanggal, nama, ringkasan; tally/DSR lama tetap versi lama |
| Profil diduplikat | salinan v1 dengan nama "(salinan)", lalu customer/isi diubah |
| Satu customer butuh dua format | boleh lebih dari satu profil per customer (nama profil berbeda) |
| Tally umum | tidak bisa diubah atau dihapus dari halaman ini |
| Profil belum pernah dipakai (0 tally) | Admin/Master bisa Hapus, dengan konfirmasi menyebut nama profil |
| Profil sudah punya tally | hanya Nonaktifkan: hilang dari daftar dan pilihan Ops; tally/DSR lama tetap bisa dibuka; bisa diaktifkan lagi |
| Kolom kustom jenis Pilihan | wajib isi minimal 2 pilihan (dipisah koma); di lembar cetak tampil sebagai kotak centang tiap pilihan |
