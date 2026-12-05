# Daily Job Tracking: pencatatan lapangan dan pengajuan dana (draf 4 Des 2026)

Prototipe: `prototipe/distribusi-alur.html` (v15, pemilih kelompok Tracking / Marketing dan BD, https://claude.ai/artifact/1Q1jXTxaRVa1NSysjMyPLh). Status: **menunggu "Sepakat, bangun"**.

## Ringkasan
1. **Tujuan:** satu pengiriman (Distribusi dan Trailer) tercatat dari order diterima sampai selesai, mudah di HP dan desktop; permintaan bayar di grup WA diganti **Pengajuan dana** yang terdata, disetujui, dan bisa direkap Finance.
2. **Peran:** Admin Tracking (catat order, rate), Head Tracking (setujui, pantau), Operasional (update lapangan, ajukan biaya), Driver (tautan tanpa login), Customer (email).
3. **Lapangan:** per titik pick up/drop: Tiba → Mulai muat/bongkar → Selesai (wajib ≥1 foto, cap waktu + lokasi), lalu POD (foto). Lapor kendala → Head. Ops: tampilan "Tugas hari ini" dengan satu tombol Langkah berikut.
4. **Driver:** semua driver (internal dan vendor) lewat **tautan per pengiriman** dikirim via WA, tanpa akun; berlaku sampai POD, bisa dicabut; rate/biaya tidak tampil.
5. **Cash/TOP:** bawaan dari profil vendor Master Rate (perorangan/truck owner = Cash, PT = TOP), bisa diganti per pengiriman. **TOP:** tanpa input rate, tarif Master Rate, tanpa pengajuan. **Cash:** rate + skema bayar (bawaan vendor: Cash di awal, Cash setelah POD, Hybrid DP 70/30 · 50/50 · 20/80 atau bebas; bisa diubah per pengiriman).
6. **Pengajuan dana:** semua anggota Tracking boleh mengajukan. Kategori pengiriman (TKBM, tol, parkir, inap, lift on/off) dan operasional armada (solar, ban, storing/bengkel, driver pengganti, lainnya); tertaut pengiriman atau plat; nominal, dibayar ke, rekening, **foto nota wajib**.
7. **Persetujuan:** semua rate cash dan pengajuan dana menunggu **Head Tracking**; yang dibuat Head langsung disetujui.
8. **Finance:** halaman/menu sendiri di luar Daily Job; **isinya belum dibangun** (dirancang setelah semua lini rampung, `RENCANA-FINANCE.md`). Tampilan Antrean bayar dan Rekap di prototipe hanya bahan ide. **Selama itu Finance ditunda sepenuhnya:** pengajuan berhenti di status *Disetujui Head*; pembayaran dikabarkan manual. Tim Tracking tetap mencatat tanggal transfer + bukti bayar rate vendor cash di detail pengiriman (fitur yang sudah ada).
11. **Seragam lintas lini:** pengajuan dana adalah konsep bersama semua Daily Job (aturan CLAUDE.md); berlaku juga untuk **Marketing dan BD** (entertain customer, transport, kebutuhan lain; tertaut job atau customer) dan kelompok mendatang.
9. **Email customer:** otomatis per tahap (berangkat, tiba/bongkar, POD), diatur per customer; berisi tautan halaman pelacakan berfoto.
10. **Tidak termasuk:** tagihan ke customer, job ledger/profit, approval berjenjang per nominal, impor Excel, pertanggungjawaban sisa dana.

## Tabel logika
| Jika | Maka |
|---|---|
| Unit internal | Uang jalan dari Master Rate; tanpa pengajuan rate |
| Vendor TOP (bawaan atau dipilih) | Tarif Master Rate, tanpa input rate, tanpa pengajuan |
| Vendor Cash, dibuat selain Head | Rate ditahan sampai Head setuju; Head diberi tahu |
| Vendor Cash, dibuat Head | Langsung disetujui |
| Skema Cash di awal / Hybrid DP x% / Cash setelah POD | Termin: 100% di awal / x% di awal + sisa setelah POD (2 permintaan transfer) / 100% setelah POD; tampil sebagai pengingat bayar di Daily Job |
| Pengajuan dana oleh Admin/Ops | Tunggu Head → Disetujui (akhir alur untuk saat ini); dikembalikan → pengaju diberi tahu |
| Termin rate vendor cash dibayar | Tim Tracking mencatat tanggal transfer + bukti bayar di detail pengiriman |
| Pembayaran pengiriman, tanggal sebelum hari ini | Wajib alasan input mundur; tanggal depan ditolak |
| Pembayaran pengiriman dari DO tercatat | Data unit, driver, rute, vendor, rekening terisi otomatis, bisa diubah |
| Kategori diketik tidak ada di daftar | Jadi usulan kategori baru, kepala kelompok menyetujui |
| Catat order | No. DO otomatis ISL-DIS/TRL-yymm-urut; boleh diganti manual |
| Admin/Head ubah No. DO | Kapan saja; riwayat lama → baru, oleh, waktu tercatat |
| Cetak surat jalan, barang kosong | Baris barang kosong untuk diisi tangan |
| Selesai muat / bongkar | Wajib foto surat jalan (bongkar: tertanda penerima) + jumlah + kemasan; foto lain opsional |
| POD | Wajib ≥1 foto |
| Head tanya pengajuan | Status Ditanya Head; pengaju jawab → otomatis tunggu persetujuan lagi; maks. 2 putaran, lalu Setujui/Tolak final |
| Pengiriman sisa SLA ≤ 4 jam / lewat / lewat +1 hari kerja | L1 pop-up + notif Tracking / L2 email Head / L3 email Master + Admin |
| Ops tidak aktif | Admin/Head mencatat langkah dari Tugas hari ini, tercatat mewakili Ops |
| Driver buka tautan tanpa izin lokasi | Langkah dan foto tidak bisa disimpan |
| Semua pick up / semua drop / POD | Email berangkat / tiba / POD bila aktif untuk customer itu |
| POD kembali + semua termin dibayar | Pengiriman Selesai |
| Driver buka tautan | Hanya pengiriman itu, tanpa biaya; kedaluwarsa setelah POD |

## Usulan urutan bangun
1. **Fase A:** lapangan Distribusi (titik Tiba/Mulai/Selesai + foto, Tugas hari ini, tautan driver, Lapor kendala).
2. **Fase B:** Pengajuan dana sebagai komponen umum Daily Job, **aktif sekaligus di semua kelompok** (Marketing dan BD, Tracking): tab Pengajuan dana + persetujuan kepala kelompok. Kategori: bawaan per kelompok (Marketing: Entertain customer, Transport/perjalanan, Akomodasi, Hadiah/souvenir, Event/pameran, Lainnya; Tracking: TKBM, tol, parkir, inap, lift on/off, solar, ban, storing, driver pengganti, lainnya), bisa ditambah/diubah master/admin di Pengaturan. Khusus Tracking: Cash/TOP per pengiriman, rate vendor cash + termin. Tanpa Finance.
3. **Fase C:** email customer + halaman pelacakan publik.
4. Trailer: foto per tahap memakai stepper Trailer yang ada; menyusul setelah Fase A.

## Keputusan pemilik
- 5 Des 2026 (18): **Bagikan tautan driver** dari akun Admin, Head, dan Operasional: tombol 💬 di kartu Tugas hari ini dan detail pengiriman membuka lembar berisi no. WA driver (dari Catat order, bisa diubah) + pesan siap kirim (sapaan, DO, plat, rute, petunjuk, tautan). **Kirim via WhatsApp** membuka WhatsApp milik pengguna (wa.me) dengan pesan terisi, tinggal tekan Kirim; ada juga **Salin tautan** dan **Bagikan lainnya** (menu bagikan HP). Status "Terkirim jam · dibuka" tampil di detail; tombol berubah jadi *Kirim ulang tautan*. Catat order punya kolom **No. WA driver**.
- 5 Des 2026 (19): **Tautan driver ke 2 nomor**: lembar Bagikan punya baris **Driver** dan **Pengurus driver (opsional)**, masing-masing tombol 💬 Kirim ke WhatsApp pengguna; pengurus dipakai bila driver gaptek dan membantu melengkapi data. Catat order punya kolom **No. WA pengurus (opsional)**. Detail menampilkan "Terkirim jam · + pengurus · dibuka". Lembar hanya berisi 2 nomor, "Lihat pesan" (dilipat), Salin tautan, Selesai. **Halaman tautan driver disederhanakan**: langkah pertama nyalakan lokasi, lalu **satu tombol besar per tahap** (Saya sudah tiba → Mulai muat/bongkar → Selesai → Foto POD); bagikan lokasi live Google Maps opsional. Form dokumentasi: cukup foto surat jalan, jumlah, kemasan; foto lain dan no. segel dilipat di "Foto tambahan (opsional)".
- 5 Des 2026 (20): **Lokasi live opsi A**: setelah lokasi menyala, halaman driver menampilkan kartu oranye **"Langkah 2: bagikan lokasi live"** di atas tombol tahap (tidak mengunci; hilang setelah dibagikan, diganti tanda ✓). GPS aplikasi tetap wajib: koordinat terkirim **tiap tombol ditekan dan tiap 5 menit selama halaman terbuka**. Live Google Maps tidak bisa dinyalakan otomatis oleh aplikasi (dibagikan driver sendiri). Detail Ops menampilkan "belum dikirim driver" bila belum.
- 5 Des 2026 (14): **Diskusi persetujuan pengajuan dana**: Head/kepala tidak bisa mengembalikan tanpa komentar; tombol *Tanya / kembalikan* maks. **2 kali**; pengaju *Jawab* (boleh lampiran) → **otomatis diajukan ulang**; setelah jawaban ke-2 Head wajib **Setujui atau Tolak final** (alasan wajib; pengaju bisa membuat pengajuan baru). Riwayat tanya-jawab tampil di baris pengajuan.
- 5 Des 2026 (15): **SLA pengiriman** diatur Head di tab *Pengaturan SLA*: target hari kerja per wilayah tujuan (bawaan Jabodetabek 1, Jawa Barat 1, Jawa Tengah 2, Jawa Timur 3, Bali 4, Sumatera 5; bisa tambah wilayah), hari kerja **Senin–Sabtu** (Minggu dan libur nasional tidak dihitung), mulai **saat pick up terakhir selesai muat**, wilayah dari drop terakhir. **Peringatan 3 tingkat**: L1 sisa ≤ 4 jam = pop-up + notifikasi app semua akun Tracking; L2 lewat SLA = email Head Tracking; L3 lewat SLA + 1 hari kerja = email Master dan Admin ISL Hub. Berhenti saat POD kembali. Chip SLA di kartu dan detail; banner lewat SLA di Tugas hari ini.
- 5 Des 2026 (16): **Tugas hari ini berikon** (Desain A: 6 ikon berderet): Order diterima → Pick up → Perjalanan → Bongkar (multi drop "x/y titik") → POD kembali → Selesai; dipakai juga di detail dan tautan driver. Tab Tugas hari ini juga ada di **Admin dan Head sebagai cadangan** bila Ops tidak aktif; langkahnya tercatat atas nama mereka "mewakili Ops".
- 5 Des 2026 (17): **Tautan driver** (tanpa aplikasi/login): sapaan + tahap berikon; **lokasi wajib** (izin browser; tiap langkah dan foto berlokasi; posisi terkirim tiap 5 menit selama halaman terbuka; tim melihat "terakhir terlihat"), plus **Share Live Google Maps** (driver membuka Maps lalu menempel tautan; dibuka manual oleh tim). Catatan: browser tidak bisa memaksa lokasi di latar belakang. **Dokumentasi selesai muat**: slot foto surat jalan (**wajib**), box kosong, barang sebelum ditutup, seal, dokumen lain (opsional), nomor seal, **jumlah + kemasan** (Karton, Dus, Koli, Palet, Sak, Drum, Lainnya). **Selesai bongkar**: surat jalan tertanda penerima (**wajib**), foto bongkar dan kondisi (opsional), jumlah diterima + kemasan.
- 4 Des 2026 (13): **No. DO/surat jalan otomatis** saat Catat order (sebaiknya sebelum pengiriman), format **ISL-DIS-2612-0021** (Trailer: ISL-TRL-…; urut per bulan per subdivisi). Bisa diganti manual saat catat (order yang dicatat setelah kirim mengikuti nomor di surat jalan/dokumen), dan sesudahnya **Admin/Head boleh mengubah kapan saja** dengan riwayat perubahan; nomor otomatis yang diganti tidak dipakai ulang. Detail pengiriman punya **Cetak surat jalan** (Cetak/PDF): nomor, tanggal, customer, muat, tujuan, armada, plat, driver, daftar barang, tanda tangan pengirim/driver/penerima. **Barang diisi opsional di Catat order** (nama, qty, satuan); bila kosong, surat jalan dicetak dengan baris kosong untuk diisi tangan.
- 4 Des 2026 (12): UX form pengajuan memakai **Desain 1: satu halaman berbagian** (judul bernomor: Pengiriman · Truck owner dan driver · Biaya dan pembayaran; Operasional: Jenis dan kategori · Keperluan · Pembayaran; Marketing dan BD: Jenis dan kategori · Kegiatan · Nota). Form **Operasional** terpisah dari data pengiriman: kolom **Untuk diketik bebas** (armada, kantor, gudang, DO), tanpa Plat/pilih pengiriman. Setiap pengajuan **tercatat dengan nama dan username akun** pengaju (tampil di form dan daftar). Label "Nama pemilik unit" menjadi **Truck owner**; "Dibayar ke" menjadi **Nama rekening**. **Skema bayar** (form pengajuan pengiriman dan Catat order): **Cash di awal**, **Cash setelah POD**, **Hybrid DP** (DP di awal, pelunasan setelah POD; pilihan cepat 70/30, 50/50, 20/80, atau DP bebas 5–95%); Hybrid = satu pengajuan dengan **dua permintaan transfer** (DP dan pelunasan).
- 4 Des 2026 (11): di HP pilihan 2 kolom (Jenis, Pembayaran pengiriman/Operasional, Pemilik unit) tampil tanpa keterangan kecil; desktop tetap dengan keterangan.
- 4 Des 2026 (10): pengajuan Tracking dipisah **Pembayaran pengiriman** dan **Operasional** lewat pilihan 2 kolom di atas form (satu tombol + Ajukan dana). Pembayaran pengiriman: pilih pengiriman tercatat (unit, driver, rute, tanggal, vendor, rekening terisi otomatis, bisa diubah) atau isi manual bila belum tercatat; field: tanggal pengiriman, tipe kendaraan, plat, rute, pemilik unit (perorangan/perusahaan; perusahaan + nama perusahaan dan PIC), driver + no. HP, rate, skema bayar, dibayar ke + rekening (wajib). Tanggal bawaan hari ini; tanggal lalu wajib **alasan input mundur** (dilihat Head); tanggal depan tidak bisa. Vendor TOP tidak lewat pengajuan. Operasional: form yang ada (Jenis, kategori, untuk pengiriman/armada, nominal, nota).
- 4 Des 2026 (9): kategori bisa **diketik**; daftar kategori tersaring dan disarankan saat mengetik; bila tidak ada yang cocok muncul **+ Usulkan "…"** (kepala kelompok menyetujui).
- 4 Des 2026 (8): istilah "Uang muka" diganti **Permintaan dana** (EN: Fund request); pilihan Jenis tampil 2 kolom berdampingan di HP dan desktop.
- 4 Des 2026 (7): kategori di form pengajuan satu baris yang bisa digeser (tombol ‹ › dan geser jari), tidak menumpuk; kategori yang belum ada bisa **diusulkan** di form, kepala kelompok menyetujui (tambah ke daftar kelompok) atau menjadikannya Lainnya; usulan kepala langsung masuk daftar.
- 4 Des 2026 (6): jenis **Permintaan dana** (dulu "Uang muka"; nota menyusul) dan **Reimburse** (nota wajib) berlaku di **semua kelompok** (Tracking, Marketing dan BD, lini lain).
- 4 Des 2026 (5): prototipe Marketing dan BD: pengajuan tertaut job Marketing (atau tanpa job), jenis Permintaan dana (nota menyusul) atau Reimburse (nota wajib), customer, tanggal kegiatan, peserta untuk entertain.
- 4 Des 2026 (4): Marketing dan BD ikut pengajuan dana; kategori bawaan + diatur di Pengaturan; dibangun untuk semua kelompok sekaligus.
- 4 Des 2026 (3): Finance ditunda sepenuhnya; pengajuan berakhir di Disetujui Head.
- 4 Des 2026 (2): pengajuan dana seragam di semua lini; Finance halaman utuh sendiri, isinya belum dibangun.
- 4 Des 2026: lapangan oleh semua akun Tracking (utama Ops dan driver); driver lewat tautan; termin per kesepakatan vendor (bawaan profil, bisa diubah); persetujuan Head untuk semua (Head otomatis); email otomatis per tahap; Cash/TOP hibrid; rekap per pengaju, periode, vendor per rute, ranking vendor; Finance di modul baru (versi awal).
