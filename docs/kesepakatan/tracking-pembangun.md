# Pedoman pembangun gelombang 2 (Tracking)

Wajib dibaca tiap pembangun UI:
- `CLAUDE.md` (tema gelap/terang, HP + desktop, i18n English di `public/js/i18n-en.js`, galat otomatis, Ke atas, tanpa padding bawah besar, nama bukan email).
- Keputusan `docs/kesepakatan/tracking-lapangan-dana.md` (1)–(54), rencana `tracking-rencana-bangun.md` (termasuk "Catatan dari tinjauan").
- Prototipe `docs/kesepakatan/prototipe/distribusi-alur.html` = acuan tampilan dan alur (buka di Playwright, `S.layar='hp'|'desktop'`). Tiru tampilan/logika, tulis ulang dengan gaya kode app (ES module, Firestore asli lewat pola `daily-job.js`), warna lewat variabel tema (`public/css/tema*.css`).
- Helper siap pakai: `public/js/daily-job-kirim-hitung.js`, `daily-job-iso6346.js`, `daily-job-sla.js` (batasJam, levelSla), functions `djTautan`, `djDriver`, `djPantau`, `djNomor`.
- Data uji: `tests/audit/firebase-tiruan.js`, `tests/audit/data-contoh.js` (tambah data hanya bila tampilan tak tercapai).
- Tulis per jalur (`"rinci.x"`), jangan tulis ulang seluruh `rinci` dari salinan lama.
- Kamus i18n: tambahkan entri di blok bertanda `/* K-<PR> */` milik Anda sendiri.
- Uji fokus saja + tangkapan HP (390) dan desktop (1280), terang dan gelap, ke `docs/kesepakatan/tangkapan/<pr>-*.png`. Uji luas dijalankan QA.
- Commit di worktree (pesan Indonesia, akhiri baris Co-Authored-By/Claude-Session dari orkestrator), jangan push.
