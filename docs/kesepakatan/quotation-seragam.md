# Quotation seragam + Quotation Project (draf kesepakatan, 12 Des 2026)

Diperbarui 15 Des 2026: Depo, CC, Trailer mengikuti prototipe seragam; lihat quotation-seragam.md


Status: **tahap prototipe 1** (desain dokumen). Belum disetujui untuk dibangun.
Serah terima/titik lanjut: `quotation-seragam-progres.md`. Prototipe: `docs/kesepakatan/prototipe/quotation-seragam/` (index.html); Artifact: https://claude.ai/artifact/EFZWBQhPzaHrxbqehQLP4q

## Masalah awal (analisis 12 Des 2026)
- Formulir terlalu panjang dan ramai: CC desktop ±8.500 px, HP ±10.000 px; Depo ±3.700 px. Hal internal (kelompok tabel per layanan, markup, peringatan modal) tampil di depan sales baru; S&K dan kalimat pembuka sebagai kotak teks besar di alur utama; tidak ada urutan langkah.
- PDF punya 3 bahasa visual: kartu ringan (Depo, CC, Trailer, Distribusi, Open Yard), tabel biru tebal + bilah total navy (Format bebas, FF), kunci-nilai tanpa tabel (Sewa Unit, Gudang, Sewa Container, PLB).
- Satu customer butuh 2–3 lini dalam satu penawaran; tabel lini berbeda saling berbenturan.

## Rencana bertahap
1. **Prototipe 1 (sekarang)**: komponen tabel PDF seragam "Kartu ringan v2" untuk semua lini + template **Quotation Project**.
2. **Prototipe 2**: alur pembuatan bertahap (Customer → Pilih layanan → Harga → Dokumen → Terbitkan); pilih 1 lini = quotation lini, ≥ 2 lini = Project; hal internal dilipat; pratinjau langsung di desktop. 3 opsi desain bergambar HP + desktop.
3. Kesepakatan final → bangun.

## Keputusan pemilik
| Tanggal | Keputusan |
|---|---|
| 12 Des 2026 | Mulai dari desain PDF + Quotation Project; alur pembuatan menyusul. |
| 12 Des 2026 | Harga Project: **rincian per lini + ringkasan estimasi total** per skenario (mis. per kontainer 20/40 ft). |
| 13 Des 2026 | **Kepala surat tetap (opsi C)** untuk semua quotation terbit: baris berlabel Perihal, Kepada Yth., Alamat, UP; kotak tinggi 96 px (diubah 14 Des 2026); kolom label selebar label terpanjang (tidak menumpuk) dan lebar tetap; Perihal/nama/UP maks 1 baris, alamat maks 2 baris; teks panjang mengecil otomatis sampai 8,6 px lalu dipotong "…". Komponen `.q2-kp` + `Q2.pas`. |
| 13 Des 2026 | **Kop layanan (opsi B)** untuk semua dokumen: tagline "Integrated Logistics Services", alamat ringkas 2 baris (teks kop maks 290 px, bebas dari pita diagonal), pita 7 layanan (Customs Clearance, Depo Container, Gudang & PLB, Open Yard, Trucking, Sewa Unit & Container, Freight Forwarding) di bawah garis gradien. Jarak kop dirapatkan agar tinggi dokumen tetap. Komponen `.q2-ad`, `.q2-pl`. |
| 13 Des 2026 | **Kontak marketing penerbit** di kaki setiap halaman semua quotation terbit, desain **C (chip)**: kiri "Surat Penawaran No. … · Hal i/n", kanan chip bulat "☏ <WA> | ✉ <email>" dari profil akun penerbit (sales/admin/master; nama tidak diulang karena sudah ada di TTD); email panjang dipotong "…" dengan title. EN: "Quotation Letter No. … · Page i/n". Akun tanpa WA/email: telepon/email kantor dari kop. |
| 13 Des 2026 | **PPN/pajak hanya di S&K umum** semua quotation: tidak ada catatan "belum termasuk PPN" di bawah tabel atau di label total. |
| 13 Des 2026 | **Kolom TTD customer = kotak formulir (opsi B)** semua quotation: kotak tipis berisi area tanda tangan + cap, di bawahnya isian berlabel NAMA (selebar penuh), JABATAN dan TANGGAL berdampingan (label huruf latin sambung sangat pudar di atas garis, bisa ditimpa tulisan tangan; petunjuk "Tanda tangan & cap perusahaan" huruf latin sambung (Dancing Script, lisensi OFL) pudar di tengah area TTD). EN: Name, Position/Title, Date. Kolom ISL sejajar bawah. |
| 14 Des 2026 | **Anti teks bertumpuk** (pita layanan, kepala): halaman dokumen memakai `text-size-adjust:100%` agar browser HP tidak memperbesar teks; item pita layanan tidak menyusut (`flex:none`, jarak minimal 7px) dan huruf pita dikecilkan otomatis bila tetap tidak muat satu baris. |
| 14 Des 2026 | **Tabel harga Customs Clearance = opsi A "matriks jalur"**: satu tabel, kolom Green line (hijau) dan Red line (merah) berdampingan dengan 20/40 ft sejajar; LCL selebar dua kolom hijau, Red "—"; Airport handling + dokumen satu tabel layanan satu harga di hal. 2. Hanya tabel; kop, badan, S&K tidak berubah. Komponen `.q2-mx`. Lini lain belum diubah. |
| 14 Des 2026 | **Font nominal tabel harga CC = opsi C**: Plus Jakarta Sans 700 tabular 13 px; "Rp" kecil biru superskrip di kiri angka. Berlaku di tabel `.q2-mx`; lini lain belum. |
| 14 Des 2026 | **Airport handling digabung ke matriks CC** (punya jalur hijau/merah): baris sub-judul "Udara (airport)" dengan satuan **per kg** dan **per CBM** (udara), sedangkan laut **per kontainer**. Layanan satu harga mulai dari PIB/PEB. Harga merah udara = contoh, menunggu angka asli. |
| 14 Des 2026 | **Laut + Udara satu matriks CC (opsi A)**: header Green/Red sekali; pita navy sejajar "Tarif laut · per kontainer" dan "Tarif udara · handling utama + tambahan per kg" (ikon kapal/pesawat). Udara: Airport handling 50 kg pertama di atas, Tambahan handling per kg di bawah. Menggantikan baris sub-judul per kg/CBM. |
| 14 Des 2026 | **LCL = pita sendiri** "Tarif laut LCL · per ton atau CBM, mana yang lebih tinggi" (LCL handling minimum di atas, Tambahan LCL per ton/CBM kelebihan di bawah; angka contoh, Red "—"). Urutan pita CC: Laut FCL, Laut LCL, Udara. |
| 14 Des 2026 | **Sel pojok header = blok navy Port Tanjung Priok** (label "Port" + nama); chip "Port/Jalur" di atas tabel dihapus (teks jalur dibuang). |
| 14 Des 2026 | **Warna tabel CC = opsi C "putih bersih"** (menggantikan pita navy): pita bagian putih dengan ikon bulat berwarna dan garis warna di bawah judul (Laut FCL biru, Laut LCL teal, Udara oranye); sel Port putih beraksen oranye; header Green/Red tetap hijau/merah. |
| 14 Des 2026 | **LCL dan Udara punya Green dan Red line**; nominal **rata kanan** (rata tengah dicoba lalu dikembalikan atas permintaan pemilik). Red LCL (Rp 1.100.000 / 700.000) angka contoh. |
| 14 Des 2026 | **Sel pojok header = dua chip** "Tj. Priok" (ikon kapal, biru) dan "CGK" (ikon pesawat, oranye); teks disingkat karena versi dua baris terlalu meluap. Menunjukkan tarif laut di Tanjung Priok dan tarif udara di bandara Soekarno-Hatta. |
| 14 Des 2026 | **Kop lanjutan (hal. 2 dst.) = opsi B** untuk semua quotation: logo 44 px (dari 28 px) + garis pemisah + "PT INDO SUKSES LOGISTIK / Integrated Logistics Services" di kiri, nomor dan customer di kanan; tinggi kop 62 px (dari 46 px). Perlu diterapkan di `DOC_CSS`/`kopSuratHtml` (kop2) saat bangun. |
| 14 Des 2026 | **PIB/PEB masuk matriks CC (opsi C)**: pita ungu "Kepabeanan PIB / PEB" (PIB/PEB kurang dari 15 item + Tambahan item per item, Green/Red; Red = angka contoh) setelah Udara di hal. 1; hal. 2 melanjutkan matriks dengan pita abu "Dokumen & layanan lain" (COO, Karantina, Fee admin) satu harga selebar penuh. Urutan pita: Laut FCL, Laut LCL, Udara, PIB/PEB, Dokumen. |
| 14 Des 2026 | **"Dokumen & layanan lain" (COO, Karantina, Fee admin) bukan jalur**: tabelnya di hal. 2 tanpa header Green/Red dan tanpa chip lokasi, hanya pita abu + satu harga, agar tidak terbaca punya jalur hijau/merah. Green/Red hanya untuk tarif laut FCL, LCL, udara, dan PIB/PEB. |
| 12 Des 2026 | S&K Project: **Umum sekali di atas, lalu Khusus per lini**; butir ganda digabung; nomor berlanjut 1…N. |

## Komponen "Kartu ringan v2" (`seragam.css`)
- `.q2-sec`: judul bagian lini (lencana huruf oranye, nama, keterangan, meta kanan).
- `.q2-pita` (+ `--hijau/--merah/--oranye`): sub-kelompok di atas kartu (jalur CC, asal pick up, jenis pengiriman).
- `.q2-info`: chip kunci-nilai (port, tipe/masa sewa, rute, basis) menggantikan baris info lama.
- `table.isl-t.isl-kartu`: kartu tabel (kolom harga berarsir, `Rp` kecil); total di `tfoot` (bukan bilah navy).
- `.q2-l`: lencana kecil (buntut, service). `.q2-catat`: catatan miring. `.q2-polos`: kartu spesifikasi tanpa arsir.
- Project: `.q2-alur` (tahap bernomor, garis gradien biru→oranye), `.q2-ring` (ringkasan estimasi), `.q2-skg` (kelompok S&K Umum/Khusus).
- Kop, bingkai tema-b, A4, kaki, TTD tetap dari `DOC_CSS` asli.

## Susunan Quotation Project
Kop → pembuka → Alur layanan → Ringkasan estimasi (per tahap + total, catatan asumsi) → Bagian A, B, C (tabel khas lini masing-masing) → S&K Umum + Khusus per lini → penutup → TTD. Versi English penuh.

## Tabel logika (draf, dilengkapi di prototipe 2)
| Jika | Maka |
|---|---|
| Sales memilih 1 lini | Quotation lini biasa (tabel khas lini, gaya v2) |
| Sales memilih ≥ 2 lini | Quotation Project: alur + ringkasan estimasi + bagian per lini |
| Baris ringkasan estimasi | Jumlah tarif terpilih tiap lini untuk skenario (asumsi tertulis di catatan) |
| Butir S&K sama di 2 lini | Tampil sekali di Umum |
| Bahasa English | Semua teks statis English, isian bebas tetap |

## Tidak termasuk prototipe 1
Alur/formulir pembuatan, Word/docx, data Firebase, perubahan kode aplikasi.
| 14 Des | Kepala surat (semua quotation) | Opsi A: Kepada Yth. dan UP satu baris (UP di kanan, garis pemisah); kotak 118 → 96 px |
| 14 Des | PIB/PEB | Opsi A: satu tarif tanpa Green/Red, dua baris selebar penuh (PIB/PEB Rp 250.000 kurang dari 15 item; Tambahan item Rp 5.000 per item di atas 15 item); angka merah contoh dibuang |
| 14 Des 2026 | **Format bebas dan Format bebas, total project dihapus dari daftar template** (digantikan Quotation Project). Berkas: `dok-lini-2.js`. | Komentar Artifact |
| 14 Des 2026 | **Tabel Trailer = Opsi C (rute berpita)**: chip asal → tujuan, kolom 20 ft biru dan 40 ft oranye, zebra tipis, Flatbed/Lowbed sub-baris Cibitung. Berkas: `dok-lini-1.js`, `seragam.css`. | Pilihan pemilik (pop-up) |
| 14 Des 2026 | **Trailer: head dan sasis pilihan user, tata letak Opsi A**. Head **Engkel** atau Tronton hanya tampil bila dipilih (default tidak tampil). Sasis default Skeleton tanpa emblem; Flatbed (oranye), Lowbed (hijau), Dolly (ungu) beremblem lencana pipih senada `.q2-l` (bukan emblem timbul). Rute berulang satu baris per sasis. Prototipe: 3 entri (`trailer`, `trailer-sasis`, `trailer-head`). | Pilihan pemilik (pop-up) + komentar Artifact |
| 14 Des 2026 | **Pilihan PPN disembunyikan** dari editor, pengaturan, detail, dan ringkasan; PPN hanya di S&K ("belum termasuk PPN"). | Pilihan pemilik (pop-up) |
| 14 Des 2026 | **NPWP customer selalu tampil** di semua template: kolom tersendiri di ujung kanan baris Perihal (posisi final di prototipe), label NPWP / Tax ID (NPWP), "—" bila kosong; tinggi kotak kepala tetap 96 px. Posisi menunggu koreksi pemilik di prototipe. | Permintaan pemilik |
| 14 Des | Tabel Trailer: kolom 20/40 ft dipersempit (130 px) dan warna kepala tetap biru/oranye pekat (tint dibatalkan pemilik), supaya blok A tidak mengintimidasi | Revisi komentar pemilik |
| 14 Des | Template contoh Trailer: sasis berat, head + sasis, dan hanya Import/Export dihapus dari daftar prototipe; tersisa satu "Trucking Trailer" (logika head/sasis/blok tetap di kode) | Komentar pemilik |
| 14 Des | Emblem sasis Flatbed/Lowbed/Dolly: satu warna oranye, tanpa ikon | Komentar pemilik |

## Keputusan 18 Des 2026 (revisi prototipe, belum dibangun ke aplikasi)
- **Distribusi**: dua blok dalam satu dokumen, "Satu asal, banyak tujuan" (tabel lama) dan "Rute berpasangan" (tabel datar Asal | Tujuan | Layanan | 4 unit). Multi drop (3 atau 4 titik) ditampilkan sebagai alur vertikal titik tersambung garis, satu harga paket per rute; biaya per titik di luar paket masih contoh (Rp 150.000), menunggu angka dan jumlah titik dalam paket dari pemilik.
- **Depo**: tanpa blok baru. Info lokasi masuk kalimat pembuka, S&K (alamat + dekat pelabuhan + CCTV 24 jam; gerbang 24/7), dan kalimat penutup (hubungi PIC depo: nama + telepon). Butir "ring 1 / HSE" dihapus. **Alamat default quotation Depo: Jl. Raya Sulawesi No. 01, Tj. Priok, Jakarta; bisa diubah per quotation seperti S&K bawaan lini** (teks S&K bawaan yang dapat diedit). Form: isian alamat depo (default terisi), PIC nama + telepon, jam gerbang, keunggulan; hasilnya menjadi kalimat/butir. Terbuka: master lokasi depo atau isian per quotation; S&K bila >1 lokasi.
- **Sapaan UP (18 Des 2026)**: tidak lagi "Bapak/Ibu". Form UP/PIC customer wajib punya pilihan **Bapak / Ibu** (kode Mr / Ms untuk English); semua quotation (semua lini dan Project), kalimat pembuka dan penutup memakai satu sapaan sesuai pilihan itu. Dokumen lama tidak berubah (dibekukan). Penutup umum, tanpa nama/telepon PIC. Menunggu konfirmasi: kode "MR dan MIS" dimaksud Mr/Ms (atau Mrs)?

## Keputusan 19 Des 2026: Sewa Unit (prototipe, belum dibangun ke aplikasi)
- **Satu template Sewa Unit, 3 tipe sewa** (Lepas kunci / Dengan driver / Driver + operasional); kolom dan S&K mengikuti tipe. Tarif per hari dihapus.
- **Tabel hanya: No | Tipe | Tahun | Harga sewa minimum per bulan | Keterangan** (spek box/kubikasi/tonase di Keterangan). Tipe driver menambah kolom "Driver / orang / bulan" (jumlah driver di Keterangan). Blok B uang jalan per rute (Fix Cost) tetap untuk tipe operasional.
- **Deposit, asuransi, area pemakaian, denda kerusakan per panel, kehilangan, dan lainnya pindah ke S&K** (bukan kolom, bukan chip). Chip info atas tinggal Tipe sewa + Masa sewa.
- **Lembar "Lampiran: Foto Unit"** terpisah setelah TTD, terbit hanya bila user mengunggah foto; **tata letak otomatis (Opsi C)**: 1 foto besar, 2 bertumpuk, 3-4 grid 2x2, 5-6 grid 2x3, keterangan nama unit + tahun.
- **Kolom Ton (batas berat muatan) dan CBM (kubikasi) per unit** setelah Tahun; S&K ditambah butir batas muatan dan tanggung jawab overload. Tabel senada Distribusi (zebra, kolom harga bertint, kepala seragam; garis tebal dan kepala biru ditolak pemilik).
- Berkas: `dok-lini-2.js` (bagian 1), `su.css`. Catatan: `cek-revisi.js` melaporkan TTD "gagal" di halaman terakhir karena halaman terakhir kini lampiran (sengaja).
- Terbuka: tahun pada data contoh Pick up/Wing box ditambahkan; form aplikasi perlu kolom Tahun wajib, Harga minimum (dari tarif minimum Master Rate), unggah foto per unit, dan isian S&K (deposit, area, asuransi) sebelum dibangun.
- **Fix Cost / Variable Cost (19 Des, tipe Driver + operasional)**: blok A (tarif sewa unit, flat) berlabel teks polos **Fix Cost** biru (tanpa gelembung, 19 Des); blok B (uang jalan per rute, dapat berubah bila ada penyesuaian tarif) berlabel teks polos **Variable Cost** oranye, sejajar di samping judul blok.
- **Distribusi (19 Des)**: lencana layanan **Reguler tidak ditampilkan** (default); hanya **Express** tampil, sebagai teks polos tebal tanpa gelembung (kolom Layanan hanya muncul bila ada rute Express). Kolom harga dan layanan dibuat setinggi dua baris pada rute bercatatan (rowspan), sehingga garis tabel tidak terputus oleh baris keterangan.
- **Gaya nominal harga seragam (19 Des, pilihan pemilik opsi B)**: semua `td.r` di semua template: "Rp" kecil biru superskrip + angka ISLPJS 800 tabular rata kanan (13 px; menyempit di kolom padat: Distribusi 11,5/10,5 px). Aturan global di akhir `seragam.css`. Catatan sub-baris Distribusi kini membungkus ke baris berikut dalam kolom yang sama.
- **Nominal tidak boleh keluar kolom/garis (19 Des)**: ukuran angka diperkecil otomatis (langkah 0,5 px, minimum 7,5 px) sampai muat; **satu ukuran per tabel** (yang terkecil dibutuhkan sel mana pun) agar angka sekolom seragam. Prototipe: `fit-nominal.js`. **Saat dibangun ke aplikasi**: jalankan logika yang sama setelah render dokumen dan sebelum cetak PDF (`renderDok`).
- **Kaki halaman (19 Des)**: "Surat Penawaran No. … · Hal i/n" dan chip kontak sama-sama gelembung timbul (emboss: gradasi putih, tepi halus, bayangan tipis), tinggi sama 19 px, sejajar horizontal; berlaku di semua template.
- **S&K Sewa Unit (19 Des, keputusan pemilik)**: daftar bernomor seri, **tanpa pengelompokan**. Ada satu set **butir dasar (10)** untuk semua tipe, lalu **tiap tipe menambah butirnya sendiri di belakang** (Lepas kunci +2, Dengan driver +3, Driver + operasional +4; isi masih draf, akan direvisi pemilik). Template yang dipilih menampilkan S&K sesuai tipenya. Di aplikasi: butir dasar = S&K bawaan lini, butir tambahan per tipe = `skTipeMaster('sewa_unit')[tipe]`.
- **Judul kolom harga Sewa Unit (19 Des)**: "Tarif sewa / bulan" (bukan "Harga sewa minimum"); butir S&K pertama ikut "Tarif sewa ... tarif minimum per unit per bulan".
- **Area pemakaian (19 Des, Sewa Unit)**: chip info "Area pemakaian" di bawah pembuka (isian per quotation); butir 4 S&K mengikuti isian itu (satu sumber `AREA`). Di aplikasi sudah ada isian `opsi.area` (Batas wilayah).

- **Garis kop bergradasi** (30 Des 2026, permintaan pemilik; mencabut keputusan 19 Des): garis di bawah kop dan pembatas logo-teks bergradasi biru `#1E8FC0` ke oranye `#F89000`, sama dengan bingkai. Aksen quotation hanya memakai dua warna bingkai itu (bukan `#2B7BBF`/`#F2994A`).

## Status naik ke aplikasi (20 Des 2026)
- Sudah di aplikasi: Depo (#232), Distribusi (#233), Trailer (#235), dan sesi ini: gaya global (garis kop biru, nominal opsi B + fit-nominal, kaki gelembung), Distribusi (Express teks polos, garis tidak terputus), Sewa Unit penuh (tabel Ton/CBM, chip Area, Fix/Variable Cost, S&K seri + termin Variable Cost 7/14/30), tombol tebal di editor S&K.
- Belum: lampiran "Foto Unit" setelah TTD (butuh foto per unit + rancangan Storage), multi drop dan rute berpasangan Distribusi (lihat `catatan-ui-tertunda.md`), migrasi data quotation Sewa Unit lama (kolom deposit/tipe box tidak tampil lagi).

## Keputusan 20 Des 2026 (sesi PLB dan keseragaman aplikasi)
- **Multi drop (Trailer Domestik dan Distribusi)**: harga rute mencakup titik pertama (tujuan); biaya multi drop dihitung **mulai titik ke-2**, tarif per titik tambahan = isian per quotation.
- **S&K Sewa Unit tetap per tipe** (Area, Asuransi, Kerusakan minor hanya Lepas kunci, keputusan #236); prototipe menyusul disesuaikan.
- **Jenis box ganda Distribusi** ("Box, Bak, Triway") ditunda ke sesi terpisah: rancang model data dengan gambar dulu.
- PLB dibangun ke aplikasi (lihat `quotation-plb.md`); Depo, Sewa Unit (lampiran foto), pembuka "sebagai berikut", dan multi drop sudah disamakan. Belum: Sewa Container, Open Yard, Freight Forwarding.
