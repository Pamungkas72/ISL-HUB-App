# Ringkasan kerja Tim DEPO di Daily Job ISL HUB (RANCANGAN, belum disetujui, belum dibangun)

Jawaban pemilik 20 Des 2026 (pop-up): Daily Job kelompok Tim DEPO menampilkan absensi **dan ringkasan kerja dari DEPO**. Kode tidak ditulis sebelum langkah "sepakati dulu" selesai (ringkasan, gambar HP+desktop, prototipe, tabel logika, persetujuan, lalu kontrak di dua repo).

## Ringkasan pemahaman (untuk dikoreksi pemilik)
1. DEPO mengirim **satu arah** ringkasan harian per akun ke ISL HUB (fungsi `ringkasanDepoTerima`, bertanda tangan OIDC seperti `jadwalDepoTerima`, idempoten, versi naik). ISL HUB tidak membaca Firestore/Storage DEPO.
2. **Krani** (per shift): jumlah pencatatan + dokumentasi selesai, jumlah tertunda, kecepatan kerja.
3. **Admin Depo**: jumlah data kontainer in dan out hari itu dan akumulasi bulan berjalan; kecepatan kerja.
4. **Kepala Depo**: kontainer yang ditindaklanjuti atas pekerjaan krani/admin yang belum selesai; kasus tersisa belum ditanggapi; kontainer direncanakan masuk vs terealisasi; jumlah BA terbit beserta ringkasan dan dokumennya; galeri/laporan kunjungan customer.
5. Tampil hanya baca di Daily Job › Tim DEPO, di samping absensi tim.
6. **Belum jelas, perlu ditanyakan**: rumus "kecepatan kerja"; dokumen BA dan galeri kunjungan (berkas dari DEPO ke Storage ISL HUB, batas ukuran, siapa boleh lihat, tautan bertoken); privasi (nomor kontainer/nama customer boleh tampil?); masa simpan; DEPO yang menyusun angka atau ISL HUB; kapan dikirim (tiap akhir shift atau terjadwal).
7. **Tidak termasuk**: akses langsung ke data DEPO, edit data DEPO dari ISL HUB.

## Usulan dari sisi DEPO (21 Des 2026, bahan kesepakatan, belum disetujui)
- DEPO baru punya struktur data (containers, photos, revisions, permintaanKeluar, stempel oleh/waktu/shift); layar krani/admin belum ada, jadi angka per akun belum bisa dihitung.
- Kecepatan kerja = median menit antar status per kontainer per akun dan shift.
- Ringkasan dikirim satu paket per akun per shift sekitar 30 menit setelah shift berakhir.
- Berkas BA/galeri kunjungan sebagai tautan bertoken pendek, bukan berkas mentah.
- Pertanyaan pemilik yang tersisa: nomor kontainer/nama customer boleh tampil; masa simpan; siapa melihat di Daily Job (kelompok Tim DEPO saja?).
