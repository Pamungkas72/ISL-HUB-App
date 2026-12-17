# Cadangan data ISL HUB

Keputusan pemilik 17 Des 2026: **tahap ringan dulu (Firestore saja)**, naik ke pola 3-2-1-1-0 saat sistem sudah berjalan penuh dan datanya banyak.

## Tahap 1 (sekarang): Firestore terkelola Google
| Lapis | Isi | Simpan |
|---|---|---|
| Cadangan harian | Firestore backup schedule `daily` | 7 hari |
| Cadangan mingguan | Firestore backup schedule `weekly` (Minggu) | 8 minggu |
| PITR | Pemulihan ke menit mana pun | 7 hari terakhir |
| Tetap ada | Cadangan browser (IndexedDB) dan cadangan lengkap manual (Pengaturan › Cadangan) | — |

**Tidak termasuk**: berkas Storage (foto, PDF, nota, absen), salinan di region lain, salinan terkunci, uji restore otomatis. Semuanya masuk tahap 2.

### Langkah pemilik (sekali)
Firebase console › Firestore Database › **Disaster recovery**:
1. **Point-in-time recovery** › Enable.
2. **Backups** › Create schedule: *Daily*, retention **7 days**.
3. **Backups** › Create schedule: *Weekly*, hari **Sunday**, retention **8 weeks**.

Alternatif lewat Cloud Shell (hasilnya sama):
```
gcloud config set project system-marketing-bd-isl-2026
gcloud firestore databases update --database='(default)' --enable-pitr
gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d
gcloud firestore backups schedules create --database='(default)' --recurrence=weekly --day-of-week=SUN --retention=8w
```
Biaya: penyimpanan cadangan dan PITR ditagih per GiB per bulan sesuai ukuran database. Untuk ukuran data saat ini perkiraannya kecil. Pantau di Pengaturan › Biaya sistem.

### Cara memulihkan
- **Satu dokumen/koleksi terhapus atau salah ubah (≤ 7 hari)**: PITR. Baca data per waktu tertentu lalu tulis ulang yang hilang. Minta sesi membuat skripnya.
- **Kerusakan besar**: pulihkan cadangan ke database baru (`gcloud firestore databases restore --source-backup=<nama> --destination-database=pulih-<tanggal>`), periksa, lalu salin balik koleksi yang perlu. Database utama tidak ditimpa langsung.
- Uji pemulihan manual tiap 3 bulan: pulihkan cadangan terbaru ke `pulih-uji`, cocokkan jumlah dokumen beberapa koleksi, lalu hapus database uji.

## Tahap 2 (nanti): 3-2-1-1-0 penuh
Dikerjakan bila data sudah banyak/penting, atau ada pengguna luar dalam jumlah besar.
| Unsur | Rencana |
|---|---|
| 3 salinan | Firestore + cadangan terkelola + ekspor mingguan ke bucket |
| 2 media | Database + bucket Cloud Storage; foto/PDF Storage ikut disalin |
| 1 luar lokasi | Bucket cadangan di region lain (mis. `asia-southeast1`) |
| 1 tidak bisa diubah | Retention lock bucket (mis. 30 hari), tidak bisa dihapus akun mana pun |
| 0 error | Uji restore bulanan otomatis (GitHub Actions) ke database uji + laporan |
