# Lokasi: pilih banyak, hapus massal, tombol Detail HP

Disepakati 3 Des 2026.

## Ringkasan
1. Tombol **☑ Pilih** terlihat di toolbar Lokasi (Galeri dan Peta). Tekan lama kartu di HP juga masuk mode pilih.
2. Mode pilih: kotak centang di kartu, bilah aksi bawah: "n dipilih · Pilih semua (N)", Nonaktifkan, **Hapus (n)**.
3. Panel Detail (Opsi A): footer sticky, Edit (lebar) + PDF + ⋯ (Nonaktifkan / Hapus lokasi). Tombol tutup dan kontak 44 px; kontak Telepon/WhatsApp/Maps grid 3 kolom.
4. **Hanya master** yang boleh menghapus (satuan, massal, maupun dari form Edit). Admin kelola MR tetap bisa nonaktifkan.
5. Tidak termasuk: hapus berkas Storage, undo setelah hapus.

## Gambar
![HP pilih](gambar/lokasi-pilih-hp.png) ![Desktop pilih](gambar/lokasi-pilih-desktop.png) ![EN](gambar/lokasi-pilih-en-hp.png)
![Detail A HP](gambar/lokasi-detail-A-hp.png) ![Menu ⋯](gambar/lokasi-detail-A-menu-hp.png) ![Detail A desktop](gambar/lokasi-detail-A-desktop.png)

## Tabel logika
| Jika | Maka |
|---|---|
| Lokasi masih dipakai di tarif/quotation | dilewati (satuan dan massal), toast "n dilewati karena masih dipakai" |
| Hapus dikonfirmasi | ketik **HAPUS**; permanen |
| Lokasi lawas (`p.lama`) | bisa dipilih dan dihapus dari `open_yard_lokasi` |
| Pindah tab/filter/mode atau Batal | pilihan dikosongkan |
| Bukan master | tombol Hapus tidak tampil (Nonaktifkan tetap untuk pengelola) |
| Tanpa hak kelola | tombol Pilih tidak tampil |
