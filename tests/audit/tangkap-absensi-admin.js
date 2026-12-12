// Tangkapan + uji halaman pengurus Absensi (#absensi) pada aplikasi ASLI dengan Firebase tiruan (tests/audit/firebase-tiruan.js).
// Jalankan: NODE_PATH=$(npm root -g) node tests/audit/tangkap-absensi-admin.js [--en] [--adegan=teks]
// Keluaran: gambar di AUDIT_OUT (bawaan /tmp/audit-absensi-admin/) HP 390x844 + desktop 1280x800, terang + gelap; PDF tiap bentuk; daftar LULUS/GAGAL.
// Data absensi ditambahkan di sini saja (data-contoh.js tidak diubah); jam dibekukan ke Senin 14 Des 2026 17.30 WIB.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal: dasar } = require('./data-contoh.js');
const pindai = require('./pindai-tema.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const argv = process.argv.slice(2), EN = argv.includes('--en'), SARING = (argv.find(a => a.startsWith('--adegan=')) || '').slice(9);
const OUT = process.env.AUDIT_OUT || '/tmp/claude-0/s/623565462828/scratchpad/tangkap/'; fs.mkdirSync(OUT, { recursive: true });
const tunggu = (p, ms = 350) => p.waitForTimeout(ms);
const HARI = '2026-12-14', SEKARANG = '2026-12-14T10:30:00Z';

/* ---------- data ---------- */
const awal = JSON.parse(JSON.stringify(dasar));
const orang = [['u-codcodan1', 'Ega Mulya', 'Owner', 'master'], ['u-andi', 'Andi Pratama', 'BD', 'sales'], ['u-siti', 'Siti Rahma', 'Marketing', 'sales'], ['u-rina', 'Rina Wulandari', 'Manajer Marketing', 'sales'], ['u-budi', 'Budi Santoso', 'Tracking', 'lihat'], ['u-dewi', 'Dewi Lestari', 'Checker gudang', 'lihat'], ['u-fajar', 'Fajar Nugroho', 'Marketing', 'sales'], ['u-maya', 'Maya Sari', 'BD', 'sales']];
awal.pengguna = Object.fromEntries(orang.map(([id, nama, jabatan, peran]) => [id, { nama, jabatan, peran, status: 'aktif', email: id.slice(2) + '@isl.test' }]));
awal.absensi_zona = { z1: { nama: 'Kantor Pusat', lat: -6.1214, lng: 106.8833, radius: 100 }, z2: { nama: 'Gudang PT Sentosa', lat: -6.2951, lng: 107.1465, radius: 150 } };
awal.absensi_template = { kantor: { nama: 'Kantor', mulai: '09:00', selesai: '17:00', hari: [1, 2, 3, 4, 5], zonaIds: ['z1'], bebasLokasi: false }, t2: { nama: 'Checker gudang', mulai: '14:00', selesai: '22:00', hari: [1, 2, 3, 4, 5], zonaIds: ['z2'], bebasLokasi: false }, t3: { nama: 'Marketing lapangan', mulai: '09:00', selesai: '17:00', hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: true } };
awal.absensi_penugasan = { 'u-dewi': { templateId: 't2' }, 'u-rina': { templateId: 't3' }, 'u-fajar': { templateId: 't3' } };
awal.pengaturan = { absensi: { toleransi: 15 }, fitur: { absensi: true } };
const ts = (tgl, hm) => { const [h, m] = hm.split(':').map(Number); return new Date(Date.parse(tgl + 'T00:00:00Z') + ((h - 7) * 60 + m) * 6e4).toISOString(); };
const lampiran = (u, id) => [`absensi_dinas/${u}/${id}/undangan.jpg`, `absensi_dinas/${u}/${id}/surat.pdf`];
awal.absensi_dinas = {
  a1: { uid: 'u-fajar', nama: 'Fajar Nugroho', tanggal: '2026-12-14', jenisTujuan: 'customer', namaTujuan: 'PT Maju Jaya', kontakNama: 'Pak Hendra', kontakHp: '0812 3456 7890', alamat: 'Jl. Industri Selatan 5, Cikarang', lat: -6.3070, lng: 107.1720, kebutuhan: 'Survei muatan dan negosiasi rate', alasan: 'Customer minta survei langsung ke gudang sebelum kontrak Januari.', lampiran: lampiran('u-fajar', 'a1'), status: 'menunggu', dibuat: ts('2026-12-10', '10:00') },
  a2: { uid: 'u-maya', nama: 'Maya Sari', tanggal: '2026-12-16', jenisTujuan: 'vendor', namaTujuan: 'CV Armada Prima', kontakNama: 'Bu Lina', kontakHp: '0813 2222 1111', alamat: 'Jl. Raya Bekasi KM 21, Bekasi', lat: -6.2400, lng: 107.0000, kebutuhan: 'Cek unit truk vendor baru', alasan: 'Verifikasi 5 unit CDD sebelum kerja sama.', lampiran: [lampiran('u-maya', 'a2')[0]], status: 'menunggu', dibuat: ts('2026-12-11', '09:00') },
  a3: { uid: 'u-rina', nama: 'Rina Wulandari', tanggal: '2026-12-18', jenisTujuan: 'customer', namaTujuan: 'PT Sentosa Abadi', kontakNama: 'Pak Joko', kontakHp: '0811 9999 0000', alamat: 'Kawasan MM2100 Blok C, Bekasi', lat: -6.3300, lng: 107.1500, kebutuhan: 'Presentasi penawaran tahunan', alasan: 'Undangan rapat dari customer (lampiran undangan).', lampiran: [...lampiran('u-rina', 'a3'), 'absensi_dinas/u-rina/a3/agenda.png'], status: 'menunggu', dibuat: ts('2026-12-12', '15:00') },
  a4: { uid: 'u-rina', nama: 'Rina Wulandari', tanggal: '2026-12-14', jenisTujuan: 'customer', namaTujuan: 'Cikarang', kontakNama: 'Pak Dedi', kontakHp: '0811 1', alamat: 'Cikarang', lat: -6.3, lng: 107.15, kebutuhan: 'Kunjungan', alasan: 'Kunjungan rutin.', lampiran: [], status: 'disetujui', otomatis: true, diputusPada: ts('2026-12-14', '07:00'), dibuat: ts('2026-12-12', '08:00') },
};
awal.absensi = {};
const tulis = (uid, nama, tgl, status, masuk, pulang, extra = {}) => { awal.absensi[uid + '_' + tgl] = { uid, nama, tanggal: tgl, templateId: 'kantor', status, telatMenit: extra.telat || 0, pulangStatus: pulang ? 'normal' : (extra.tp ? 'tidak_absen' : null), dinasId: extra.dinas || null, masuk: masuk && { jam: ts(tgl, masuk), lat: -6.1214, lng: 106.8833, akurasi: 12, zonaId: extra.zona === undefined ? 'z1' : extra.zona, jarak: extra.jarak ?? 34, foto: `absensi/${uid}/${tgl}/masuk.jpg` }, pulang: pulang ? { jam: ts(tgl, pulang), lat: -6.1214, lng: 106.8833, akurasi: 10, zonaId: 'z1', jarak: 20, foto: `absensi/${uid}/${tgl}/pulang.jpg` } : null }; };
const kerja = []; for (let d = 1; d <= 14; d++) { const t = `2026-12-${String(d).padStart(2, '0')}`, w = new Date(t + 'T00:00:00Z').getUTCDay(); if (w >= 1 && w <= 5) kerja.push(t); }
orang.forEach(([uid, nama], i) => kerja.forEach((t, j) => {
  if (t === HARI) return; // hari ini diisi manual di bawah
  const k = (i * 7 + j * 3) % 11;
  if (k === 0) return void (awal.absensi[uid + '_' + t] = { uid, nama, tanggal: t, status: 'tidak_hadir', masuk: null, pulang: null, pulangStatus: null });
  if (k === 1) return tulis(uid, nama, t, 'terlambat', '09:21', '17:02', { telat: 21 });
  if (k === 2) return tulis(uid, nama, t, 'dinas', '08:40', '16:40', { zona: null, jarak: 12400, dinas: 'a4' });
  if (k === 3) return tulis(uid, nama, t, 'tepat', '08:49', null, { tp: true });
  tulis(uid, nama, t, 'tepat', '08:5' + (j % 9), '17:0' + (i % 9));
}));
tulis('u-andi', 'Andi Pratama', HARI, 'tepat', '08:52', '17:03'); tulis('u-siti', 'Siti Rahma', HARI, 'terlambat', '09:21', null, { telat: 21 });
tulis('u-rina', 'Rina Wulandari', HARI, 'dinas', '08:40', null, { zona: null, jarak: 12400, dinas: 'a4' }); tulis('u-codcodan1', 'Ega Mulya', HARI, 'tepat', '08:30', null);

/* ---------- alat ---------- */
const hasil = []; const cek = (n, ok, c = '') => { hasil.push(ok); console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + c); };
const klik = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) { e.click(); return true; } return false; }, sel);
const buka = async (p, tab) => { await p.evaluate(h => { location.hash = h; }, '#absensi/' + tab); await tunggu(p, 900); };
const BELUM = new Set(); // teks yang belum punya terjemahan English (mode --en)
const foto = async (p, nama, ctx) => {
  await p.screenshot({ path: `${OUT}${nama}-${ctx.l}-${ctx.t}${EN ? '-en' : ''}.png` });
  if (EN) (await p.evaluate(() => { const tr = window.ISLBahasa && window.ISLBahasa.terjemah, out = new Set(); for (const r of [document.querySelector('.aa'), document.querySelector('#mr-layer'), document.querySelector('.aa-lb'), document.querySelector('.mr-konfirm'), document.querySelector('#mr-toasts')]) { if (!r) continue; const w = document.createTreeWalker(r, 4); let n; while ((n = w.nextNode())) { const t = n.nodeValue.trim().replace(/\s+/g, ' '); if (t && tr && tr(t) === t && /[a-z]/i.test(t)) out.add(t); } r.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => ['placeholder', 'title', 'aria-label'].forEach(a => { const t = (e.getAttribute(a) || '').trim(); if (t && tr && tr(t) === t && /[a-z]/i.test(t)) out.add(t); })); } return [...out]; })).forEach(t => BELUM.add(t));
};

async function jalankan(layar, tema) {
  const hp = layar === 'hp', ctxInfo = { l: layar, t: tema };
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light', acceptDownloads: true });
  await ctx.clock.setFixedTime(new Date(SEKARANG));
  const p = await ctx.newPage(), galat = [], panggilan = [];
  p.on('pageerror', e => galat.push('PAGE ' + e.message.slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile\.openstreetmap|net::ERR/.test(m.text())) galat.push('KONSOL ' + m.text().slice(0, 160)); });
  await pasang(p, PUBLIK, { awal, bahasa: EN ? 'en' : 'id' });
  await p.route('https://tile.openstreetmap.org/**', r => r.abort());
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} window.__FN = { absensiKaryawan: async () => (window.__FS_AWAL.pengguna ? Object.entries(window.__FS_AWAL.pengguna) : []).filter(([, x]) => x.status === 'aktif' && x.peran).map(([uid, x]) => ({ uid, nama: x.nama, jabatan: x.jabatan, status: x.status, peran: x.peran, dibuat: null })), putuskanDinas: async d => { (window.__PANGGILAN = window.__PANGGILAN || []).push(d); return { ok: true }; } }; }, tema);
  await p.goto('http://isl.test/app.html#absensi/hari'); await tunggu(p, 2500);
  const S = (n) => !SARING || n.includes(SARING);
  const periksaTema = async n => { const t = await p.evaluate(pindai, { tema, ketat: false }); const dalam = t.filter(x => /aa-|absensi|mr-panel|mr-konfirm|aa/.test(x.el || '') || /\.aa/.test(x.el || '')); cek(`[${layar}/${tema}] pindai tema ${n}`, dalam.length === 0, JSON.stringify(dalam.slice(0, 3))); };
  const dasarCek = async n => {
    const r = await p.evaluate(() => { const bad = [...document.querySelectorAll('.aa button, .aa select, .aa input:not([type=checkbox]), .aa a, #mr-layer .aa-form button, #mr-layer .aa-form input:not([type=checkbox]), #mr-layer .aa-detail button')].filter(e => e.offsetParent && !e.disabled).map(e => [e, e.getBoundingClientRect()]).filter(([e, b]) => b.height < 43.5 && b.width > 0).map(([e, b]) => (e.className || e.tagName) + ' ' + Math.round(b.height)); return { lebar: document.documentElement.scrollWidth - document.documentElement.clientWidth, kecil: bad.slice(0, 5), email: /@/.test((document.querySelector('.aa') || {}).innerText || '') }; });
    cek(`[${layar}/${tema}] ${n}: tanpa overflow horizontal`, r.lebar <= 1, r.lebar); cek(`[${layar}/${tema}] ${n}: tombol dan input >= 44px`, !r.kecil.length, r.kecil.join('; ')); cek(`[${layar}/${tema}] ${n}: tanpa email`, !r.email);
  };

  if (S('hari')) {
    await buka(p, 'hari'); await tunggu(p, 800);
    const k = await p.evaluate(() => [...document.querySelectorAll('.aa-kpi')].map(x => x.innerText.replace(/\s+/g, ' ')));
    cek(`[${layar}/${tema}] KPI Hari ini (Hadir 4, Terlambat 1, Dinas 1, Belum 4)`, /^4 Hadir/.test(k[0]) && /^1 Terlambat/.test(k[1]) && /^1 Dinas luar/.test(k[2]) && /^4 Belum absen/.test(k[3]), JSON.stringify(k));
    await foto(p, '1-hari', ctxInfo); await dasarCek('hari'); await periksaTema('hari');
    if (!hp) { await klik(p, '.aa-foto[data-aa="foto"]'); await tunggu(p, 500); cek('pembesar foto terbuka', await p.evaluate(() => !!document.querySelector('.aa-lb img')), ''); await foto(p, '1b-foto', ctxInfo); await p.keyboard.press('Escape'); }
  }
  if (S('setuju')) {
    await buka(p, 'setuju'); await tunggu(p, 900);
    cek(`[${layar}/${tema}] tab Persetujuan menunjukkan (3)`, /\(3\)/.test(await p.evaluate(() => document.querySelector('[data-tab=setuju]').innerText)));
    if (hp) { await foto(p, '2-setuju-daftar', ctxInfo); await klik(p, '.aa-aju'); await tunggu(p, 900); }
    await foto(p, hp ? '2b-setuju-detail' : '2-setuju', ctxInfo); await dasarCek('setuju'); await periksaTema('setuju');
    // Tolak tanpa catatan: tidak boleh memanggil server
    await klik(p, '[data-aa="tolak"]'); await tunggu(p, 300);
    cek(`[${layar}/${tema}] Tolak tanpa catatan ditolak klien`, (await p.evaluate(() => (window.__PANGGILAN || []).length)) === 0 && await p.evaluate(() => { const e = document.querySelector('#aa-err'); return !!e && !e.hidden; }));
    if (tema === 'terang') {
      await foto(p, hp ? '2c-setuju-galat' : '2b-setuju-galat', ctxInfo);
      await p.evaluate(() => { const i = document.querySelector('#aa-cat'); i.value = 'survei bisa diwakili tim gudang'; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await klik(p, '[data-aa="setuju"]'); await tunggu(p, 600);
      const pg = await p.evaluate(() => window.__PANGGILAN || []);
      cek('Setujui memanggil putuskanDinas({id,setuju:true,catatan})', pg.length === 1 && pg[0].setuju === true && !!pg[0].id && typeof pg[0].catatan === 'string', JSON.stringify(pg));
      cek('tab menampilkan (2) setelah satu diputus', /\(2\)/.test(await p.evaluate(() => document.querySelector('[data-tab=setuju]').innerText)));
    }
    if (hp) await p.evaluate(() => document.querySelector('[data-aksi="tutup-layer"]')?.click());
  }
  if (S('zona')) {
    await buka(p, 'zona'); await tunggu(p, 1200);
    await foto(p, '3-zona', ctxInfo); await dasarCek('zona'); await periksaTema('zona');
    await klik(p, '[data-aa="z-tmpl-ubah"][data-id="t2"]'); await tunggu(p, 600); await foto(p, '3b-template-ubah', ctxInfo); await dasarCek('dialog template'); await periksaTema('dialog template');
    await p.evaluate(() => document.querySelector('#mr-layer [data-aksi="tutup-layer"]').click()); await tunggu(p, 200);
    await klik(p, '[data-aa="z-zona-ubah"][data-id="z1"]'); await tunggu(p, 1500); await foto(p, '3c-zona-ubah', ctxInfo); await periksaTema('dialog zona');
    await p.evaluate(() => document.querySelector('#mr-layer [data-aksi="tutup-layer"]').click()); await tunggu(p, 200);
    if (tema === 'terang' && !hp) {
      // tambah template: validasi lalu simpan
      await klik(p, '[data-aa="z-tmpl-baru"]'); await tunggu(p, 400); await klik(p, '[data-aa="z-tmpl-simpan"]'); await tunggu(p, 200);
      cek('template tanpa nama ditolak', await p.evaluate(() => !document.querySelector('#aa-terr').hidden));
      await p.fill('#aa-tn', 'Shift malam'); await p.fill('#aa-tm', '22:00'); await p.fill('#aa-ts', '06:00'); await p.check('#aa-tb'); await klik(p, '[data-aa="z-tmpl-simpan"]'); await tunggu(p, 900);
      const tm = await p.evaluate(() => Object.values(window.__FS.absensi_template).find(t => t.nama === 'Shift malam'));
      cek('template baru tersimpan (bebasLokasi, 22:00-06:00)', !!tm && tm.bebasLokasi === true && tm.mulai === '22:00' && tm.selesai === '06:00', JSON.stringify(tm));
      cek('daftar menampilkan template baru', await p.evaluate(() => document.querySelector('.aa-daftar').innerText.includes('Shift malam')));
      // penugasan
      await p.selectOption('#aa-pt-u-andi', 't3'); await tunggu(p, 500);
      cek('penugasan template tersimpan', await p.evaluate(() => window.__FS.absensi_penugasan['u-andi']?.templateId === 't3'));
      // toleransi
      await p.fill('#aa-tol', '10'); await klik(p, '[data-aa="z-tol"]'); await tunggu(p, 400);
      cek('toleransi tersimpan', await p.evaluate(() => window.__FS.pengaturan.absensi.toleransi === 10));
      // hapus zona yang dipakai ditolak
      await klik(p, '[data-aa="z-zona-ubah"][data-id="z1"]'); await tunggu(p, 800); await klik(p, '[data-aa="z-zona-hapus"]'); await tunggu(p, 400);
      cek('hapus zona yang dipakai template ditolak (zona tetap ada)', await p.evaluate(() => !!window.__FS.absensi_zona.z1 && !document.querySelector('.mr-konfirm')));
      // hapus template butuh konfirmasi nama
      await tunggu(p, 200);
      const id = await p.evaluate(() => Object.keys(window.__FS.absensi_template).find(k => window.__FS.absensi_template[k].nama === 'Shift malam'));
      await klik(p, `[data-aa="z-tmpl-ubah"][data-id="${id}"]`); await tunggu(p, 400); await klik(p, '[data-aa="z-tmpl-hapus"]'); await tunggu(p, 300);
      cek('hapus template meminta ketik nama', await p.evaluate(() => !!document.querySelector('.mr-konfirm [data-x=ketik]') && document.querySelector('.mr-konfirm [data-x=ok]').disabled));
      await foto(p, '3d-hapus-konfirmasi', ctxInfo);
      await p.fill('.mr-konfirm [data-x=ketik]', 'Shift malam'); await klik(p, '.mr-konfirm [data-x=ok]'); await tunggu(p, 700);
      cek('template terhapus setelah nama diketik', await p.evaluate(() => !Object.values(window.__FS.absensi_template).some(t => t.nama === 'Shift malam')));
    }
  }
  if (S('laporan')) {
    await buka(p, 'laporan'); await tunggu(p, 600); await foto(p, '4-laporan', ctxInfo); await dasarCek('laporan'); await periksaTema('laporan');
    await klik(p, '[data-aa="l-bentuk"][data-v="detail"]'); await tunggu(p, 300); await foto(p, '4b-laporan-detail', ctxInfo);
    if (tema === 'terang' && !hp) {
      for (const [btn, ext] of [['l-pdf', 'pdf'], ['l-xls', 'xlsx']]) {
        await p.waitForFunction(() => window.jspdf && window.jspdf.jsPDF.API.autoTable && window.XLSX && window.PdfAksen, null, { timeout: 15000 }).catch(() => {});
        const [unduh] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), klik(p, `[data-aa="${btn}"]`)]);
        cek(`tombol Unduh ${ext} menghasilkan berkas`, !!unduh && unduh.suggestedFilename().endsWith('.' + ext), unduh ? unduh.suggestedFilename() : 'tidak ada unduhan');
        if (unduh) { const f = OUT + 'unduhan.' + ext; await unduh.saveAs(f); cek(`berkas ${ext} tidak kosong`, fs.statSync(f).size > 1500, fs.statSync(f).size); }
      }
    }
  }
  if (!SARING || SARING === 'pdf') if (tema === 'terang' && !hp) await pdf(p);
  cek(`[${layar}/${tema}] tanpa galat halaman/konsol`, !galat.length, galat.slice(0, 3).join(' | '));
  await browser.close();
}

/* satu halaman PDF tiap bentuk (diubah ke gambar lewat pdf.js di halaman) */
async function pdf(p) {
  await buka(p, 'laporan'); await p.waitForFunction(() => window.jspdf && window.jspdf.jsPDF.API.autoTable && window.PdfAksen, null, { timeout: 15000 });
  for (const bentuk of ['rekap', 'detail', 'detail-foto', 'matriks']) {
    const r = await p.evaluate(async ({ bentuk, dari, sampai }) => {
      const M = await import('/js/absensi-admin-laporan.js'), G = await import('/js/gambar.js');
      await window.PdfAksen.siapLogo();
      const data = await M.ambilData({ dari, sampai, uid: '' });
      if (bentuk === 'detail-foto') { const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0)); window.fetch = async () => new Response(new Blob([png], { type: 'image/png' })); } // URL foto tiruan bukan gambar sah: ganti dengan PNG 1 piksel
      const thumbs = bentuk === 'detail-foto' ? await M.muatThumbs(data.rows.map(x => x.masuk && x.masuk.foto).filter(Boolean)) : new Map();
      const d = M.buatPdf({ jsPDF: window.jspdf.jsPDF, data, bentuk: bentuk === 'detail-foto' ? 'detail' : bentuk, pembuat: 'Ega Mulya', thumbs });
      const pdfjs = await G.muatPdfjs(), doc = await pdfjs.getDocument({ data: new Uint8Array(d.output('arraybuffer')) }).promise, gambar = [];
      for (let i = 1; i <= Math.min(doc.numPages, 3); i++) { const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1.4 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; gambar.push(c.toDataURL('image/png')); }
      const h = d.internal.pageSize; return { halaman: doc.numPages, w: h.getWidth(), h: h.getHeight(), gambar, thumbs: thumbs.size, sheet: null };
    }, { bentuk, dari: '2026-12-01', sampai: '2026-12-31' });
    cek(`PDF ${bentuk}: A4 (210x297) dan ${r.halaman} halaman`, Math.round(r.w) === 210 && Math.round(r.h) === 297 && r.halaman >= 1, JSON.stringify([r.w, r.h]));
    if (bentuk === 'detail-foto') cek('thumbnail foto termuat', r.thumbs > 0, r.thumbs);
    r.gambar.forEach((g, i) => fs.writeFileSync(`${OUT}5-pdf-${bentuk}-hal${i + 1}.png`, Buffer.from(g.split(',')[1], 'base64')));
    console.log(`  PDF ${bentuk}: ${r.halaman} halaman -> ${OUT}5-pdf-${bentuk}-hal1.png`);
  }
  const x = await p.evaluate(async () => { const M = await import('/js/absensi-admin-laporan.js'); const d = await M.ambilData({ dari: '2026-12-01', sampai: '2026-12-31', uid: '' }); return M.lembarExcel(d).map(([n, a]) => [n, a.length, a[1].length]); });
  cek('Excel: 3 sheet Rekap, Detail, Matriks', JSON.stringify(x.map(s => s[0])) === '["Rekap","Detail","Matriks"]' && x.every(s => s[1] > 2), JSON.stringify(x));
}

(async () => {
  const kombinasi = [['hp', 'terang'], ['hp', 'gelap'], ['desktop', 'terang'], ['desktop', 'gelap']];
  for (const [l, t] of kombinasi) await jalankan(l, t);
  if (EN) console.log('BELUM TERJEMAH:', JSON.stringify([...BELUM], null, 1));
  console.log(`\nSelesai: ${hasil.filter(Boolean).length}/${hasil.length} lulus. Gambar: ${OUT}`);
  process.exit(hasil.every(Boolean) ? 0 : 1);
})();
