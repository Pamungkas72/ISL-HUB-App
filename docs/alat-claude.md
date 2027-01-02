# Alat bantu Claude Code

Aturan pemakaian ada di `CLAUDE.md` bagian "Alat bantu". Diperiksa 25 Des 2026. Susunan sama dengan DEPO ISL.

| Alat | Versi terkunci | Cara pasang | Lisensi |
|---|---|---|---|
| [Ponytail](https://github.com/DietrichGebert/ponytail) | v5.4.0 (`4b36f09`) | hook `SessionStart` → `.claude/hooks/pasang-plugin.sh` | MIT |
| [EGM](https://github.com/google/elephant-goldfish-model) | v0.2.0 (`95a088f`) | hook yang sama | Apache-2.0 |
| [unslop](https://github.com/heydamir/unslop) | commit `7b01aa9` | disalin ke `.claude/skills/unslop/` | CC BY 4.0 (`ATRIBUSI.md`) |

## Batasan
- Hook hanya jalan di sesi cloud **satu repo**. Sesi multi-repo dan thread cloud di Project tidak membaca hook repo; di sana Ponytail dan EGM tidak terpasang (unslop bisa ikut terlewat).
- Butuh akses ke github.com saat sesi mulai. Bila gagal, sesi diberi tahu.
- `settings.json` saja (`extraKnownMarketplaces`) tidak cukup: sesi cloud tidak membacanya.

## Catatan pemeriksaan
- **Ponytail** menjalankan hook Node saat sesi mulai, tiap prompt, dan tiap sub-agent, serta modul panel yang mencatat nama tugas, token, dan biaya ke berkas lokal container. Modul itu bisa mengirim ke webhook bila diisi pemiliknya; bawaan **kosong, jangan diisi** untuk repo ini. Ia juga menyisipkan peta ringkas nama fungsi (menambah token).
- `/ponytail-task-to-pr` membuat branch, PR, dan menyelesaikan komentar; hanya jalan bila dipanggil, dan memakai GraphQL yang ditolak di sesi cloud. Jangan dipakai; ikuti alur PR `CLAUDE.md`.
- **unslop**: skrip `snapshot.mjs` (menyimpan halaman dari URL) dan `story.mjs` (video, server lokal) hanya jalan bila diminta. Jangan arahkan ke halaman berisi data customer. Pembuatan gambar berbayar: tanya pemilik dulu.
- **EGM**: tanpa hook dan MCP; semua skill hanya bila dipanggil. Reviewer "goldfish" hanya baca dan tidak menerima `CLAUDE.md`. `egm-bootstrap` bisa menulis banyak `README.md`.

## Menaikkan versi
Baca diff hook, skrip, dan skill dulu, ganti SHA di `pasang-plugin.sh` (atau salin ulang unslop dan perbarui `ATRIBUSI.md`), lalu PR.

## Plugin akun (disetujui pemilik 2 Jan 2027, dipasang pemilik lewat claude.ai)
- **Claude Security** (Anthropic): boros kuota dan berhak tinggi; dipakai hanya untuk hal penting atau saat ada temuan keamanan tingkat tinggi.
- **Modern Web Guidance** (Google Chrome): referensi praktik web; aturan repo tetap menang.
