# Kesepakatan (draf): MOM baru — editor per agenda + bagian dokumen on/off (7 Des 2026)

Status: **disepakati 7 Des 2026 ("Sepakat, bangun").** Acuan contoh pemilik: MOM NSI 6 Nov 2026 dan MOM ASSA 4 Des 2026 (format tabel oranye).

## Ringkasan
1. **Tujuan**: mencatat MOM langsung saat rapat (on the spot) dengan cepat di HP/desktop, lalu dokumen langsung siap cetak A4 dan dibagikan (WA, email peserta, tautan, PDF).
2. **Pengguna**: akun Legal/Marketing/BD yang sudah memakai menu MOM (hak akses tidak berubah).
3. **Alur 3 langkah**:
   - **Siapkan**: judul/acara, tanggal, tempat, peserta (ISL dan pihak lain), daftar agenda. Bisa salin dari MOM lama.
   - **Rapat**: satu agenda per layar: *Agenda pembahasan*, *Hasil diskusi* (poin, Enter = poin baru, tombol 🎤 dikte), *Keputusan*, *Tugas* (PIC, tenggat, status), foto. "Agenda berikutnya" mencatat jam mulai/selesai otomatis. Peserta diketuk hadir/tidak.
   - **Tinjau dan bagikan**: cek kelengkapan, pratinjau, Finalkan (nomor terbit, entitas ISL/LPCL dipilih di sini), bagikan.
4. **PDF = format pemilik + standar** (gambar `gambar-mom/r4-dok-b.webp`): kop tema-b, info (Tanggal, Waktu, Tempat, Acara), Peserta Rapat (Dari ISL | Dari pihak lain), Hasil Meeting (No, Waktu, Pembahasan, Agenda pembahasan, Hasil diskusi), Tugas Capai Target, TTD Notulen (cap 30% di atas TTD), Dokumentasi foto 2 kolom di halaman akhir. Tabel kepala oranye seperti contoh pemilik.
5. **Bagian standar bisa dinyalakan/dimatikan** (⚙ Bagian: lembar bawah di HP, panel kanan di desktop), per MOM, dengan "Jadikan bawaan saya". **Bawaan MOM baru: semua bagian standar MATI** (format lama pemilik). Bagian opsional:
   pimpinan rapat · jabatan peserta · peserta tidak hadir + alasan · waktu per pembahasan · keputusan per pembahasan · tenggat dan status tugas · tindak lanjut rapat sebelumnya · capaian target · rapat berikutnya · TTD pimpinan dan pihak lain · dokumentasi foto.
   Selalu tercetak: info rapat, peserta, hasil meeting, tugas, TTD notulen.
6. **Tidak termasuk**: rekaman/transkrip otomatis, undangan kalender, kirim email otomatis dari server (bagikan memakai WA/mailto/tautan yang sudah ada), perubahan menu Kontrak Legal.

## Gambar
- Editor HP: `gambar-mom/r4-1-hp.webp`, lembar Bagian: `gambar-mom/r4-1-hp-bagian.webp`, desktop: `gambar-mom/r4-1-dk.webp`.
- PDF semua bagian nyala: `gambar-mom/r4-dok-b.webp`; bawaan (format lama): `gambar-mom/r4-dok-a.webp`.

## Tabel logika
| Jika … | Maka … |
|---|---|
| MOM baru dibuat | semua bagian opsional mati, kecuali akun punya "bawaan saya" |
| Bagian dimatikan | isiannya tetap tersimpan, hanya tidak dicetak dan kolom inputnya disembunyikan/dilipat |
| "Waktu per pembahasan" mati | kolom Waktu hilang dari tabel Hasil Meeting |
| "Keputusan" nyala | baris hijau "Keputusan: …" di bawah Hasil diskusi tiap pembahasan |
| "Tenggat dan status" mati | tabel tugas hanya No, Penanggung jawab, Target (seperti contoh) |
| "Tindak lanjut rapat sebelumnya" nyala | tugas dari MOM final terakhir dengan customer sama muncul; status bisa diperbarui |
| "Peserta tidak hadir" nyala | peserta bertanda Tidak dicetak dicoret + alasan; mati = hanya yang hadir yang dicetak |
| "TTD pimpinan dan pihak lain" mati | hanya TTD Notulen di kanan bawah (seperti contoh) |
| Tombol "Agenda berikutnya" | jam selesai agenda aktif = jam sekarang, jam mulai agenda berikutnya = jam sekarang (bisa diubah) |
| Pembahasan punya grup (mis. "Hasil Visit") | tabel dipecah per grup dengan judul grup (seperti "HASIL MEETING" dan "HASIL VISIT") |
| Finalkan | pilih entitas ISL/LPCL, nomor `<urut>/MOM/<ENTITAS>/<bulan romawi>/<tahun>` terbit (gaya 1, 2 Jan 2027; MOM lama tetap bernomor lama), isi terkunci; perubahan lewat revisi |
| Bahasa dokumen English | semua judul/label tabel English (DOK_EN) |
| Tugas tanpa tenggat saat "tenggat" nyala | peringatan di Tinjau (tidak memblokir finalkan) |

## Keputusan
- 7 Des 2026: editor = **desain 1 (per agenda + ⚙ Bagian)**; PDF = **format pemilik + standar, bagian standar bisa dimatikan**; bawaan = **format lama pemilik (semua standar mati)**.

## Prinsip HP (catatan pemilik, 7 Des 2026): ramah HP dan mudah diisi
- Satu tangan: tombol utama (Agenda berikutnya, + Poin, + Tugas, Selesai) di **bilah bawah tetap**, tinggi sentuh ≥ 44 px, jarak antar tombol ≥ 8 px.
- Tanpa geser samping dan tanpa tabel di HP: tabel PDF tampil sebagai kartu; input selebar layar, label terlihat di atas kolom.
- Ketik minimal: Enter = poin baru; tombol 🎤 dikte (Web Speech API bila didukung, tersembunyi bila tidak); PIC dipilih dari chip peserta; tenggat cepat (Hari ini, Besok, Jumat, Minggu depan, pilih tanggal); status cukup diketuk.
- Keyboard tepat: `inputmode`/`enterkeyhint` sesuai, kolom aktif tidak tertutup keyboard (gulir ke kolom saat fokus), bilah bawah tidak menutupi input.
- Simpan otomatis tiap perubahan (draf lokal + Firestore saat online), aman bila sinyal hilang; indikator "Tersimpan 10.38".
- Foto langsung dari kamera (`capture`), dikompres sebelum unggah, keterangan opsional.
- Peserta diketuk hadir/tidak; nama baru cukup ketik lalu Enter; saran dari MOM sebelumnya.
- Lembar ⚙ Bagian berupa bottom sheet, sakelar besar, bisa ditutup dengan geser/tombol.
- Teks ≥ 16 px di input (hindari zoom otomatis iOS), kontras tema gelap/terang, uji di lebar 360–390 px.
