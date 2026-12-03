# Data statis Master Rute

Disusun 3 Des 2026. Berkas: `public/data/wilayah-kabkota.json`, `public/data/penyeberangan.json`.

## wilayah-kabkota.json (514 kab/kota, 38 provinsi)
- Daftar dan kode: paket npm `idn-area-data` 4.0.1 (data Kemendagri, struktur 38 provinsi).
- Koordinat: paket `geografis` 1.3.2 (MIT, titik tengah desa/kelurahan). Titik = median koordinat desa di kecamatan ibu kota kabupaten/kota (nama ibu kota dari paket `indonesia-cities-regencies` + daftar manual); koordinat Papua pemekaran dicocokkan lewat nama (kode lama di sumber).
- Koordinat 5 kabupaten diisi manual dari pengetahuan (Bungo, Bangka Barat, Sukabumi, Pinrang, Mamberamo Tengah).
- Kota (Kota ...) memakai median desa kota, bukan titik pusat resmi: akurasi cukup untuk jarak antarkota, bukan navigasi.
- **Perkiraan (`"perkiraan": true`): 1 entri**, Kab. Mamberamo Tengah (95.05). Lainnya dianggap cukup andal (kecamatan ibu kota), tetap perkiraan ±beberapa km.
- Zona: Jabodetabek 14, Banten 5, Jawa Barat 22, Jawa Tengah & DIY 40, Jawa Timur 38, Bali & Nusa Tenggara 41, Sumatera 154, Kalimantan 56, Sulawesi 81, Maluku & Papua 63.
- Divalidasi: 514 kode unik, tanpa nama ganda, semua lat -11..6 dan lng 95..141.

## penyeberangan.json (18 lintasan)
- Golongan memakai aturan tarif resmi: V = truk ≤7 m (Vb, CDE/CDD), VI = truk ≤10 m (VIb, Fuso), VII = ≤12 m (tronton), VIII = ≤16 m (trailer). Beda dengan rumusan awal tugas (V ≤5 m); mengikuti tabel ASDP.
- Kenaikan tarif KM 131/2024 ditunda Kemenhub (1 Nov 2024), jadi tarif berlaku = KM 61/2023 (3 Agu 2023).
- **Dari sumber (4 lintasan)**: Merak–Bakauheni (asdp.id), Ketapang–Gilimanuk (tiket reguler, detik.com), Padangbai–Lembar (Bisnis.com, tarif ASDP Lembar 1 Nov 2024; belum dicek ulang), Kayangan–Pototano (ASDP 28 Sep 2025).
- **Perkiraan (14 lintasan, `"sumber":"perkiraan"`)**: Sape–Labuan Bajo, Bajoe–Kolaka, Siwa–Lasusua, Tanjung Kalian–Tanjung Api-Api, Balikpapan–Taipa, Balikpapan–Mamuju, Bitung–Ternate (tarif angkutan KM 61/2023 × 1,05–1,06 untuk jasa pelabuhan); Telaga Punggur–Tanjung Uban, Hunimua–Waipirit, Torobulu–Tampo (skala dari lintasan serupa); Kendal–Kumai, Tanjung Perak–Banjarmasin, Tanjung Perak–Makassar, Tanjung Priok–Pontianak (model tarif per mil laut, lintas kargo roro swasta/Pelni, bervariasi per operator).
- Semua koordinat pelabuhan perkiraan (`koordinatPerkiraan: true`); paling meragukan: Kayangan, Pototano, Hunimua, Waipirit, Siwa, Lasusua, Torobulu, Tampo.
- Tindak lanjut: cek tarif tiket resmi (ferizy.com / ASDP) untuk lintasan perkiraan sebelum dipakai di harga final; pengingat 3 bulanan lewat Pengaturan biaya › Penyeberangan.
