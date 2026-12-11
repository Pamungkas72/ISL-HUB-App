// Tangkapan + uji Pengaturan > Biaya sistem pada aplikasi ASLI dengan Firebase tiruan (tests/audit/firebase-tiruan.js).
// Jalankan: NODE_PATH=$(npm root -g) node tests/audit/tangkap-biaya-sistem.js [--en] [--keadaan=waspada]
// Keluaran: AUDIT_OUT (bawaan /tmp/claude-0/s/623565462828/scratchpad/tangkap-biaya/): HP 390x844 + desktop 1280x800, terang + gelap, keadaan aman/waspada/bahaya/kosong/telat.
// Data biaya ditambahkan di sini saja (data-contoh.js tidak diubah); jam dibekukan ke 11 Des 2026 08.30 WIB.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal: dasar } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const argv = process.argv.slice(2), EN = argv.includes('--en'), SARING = (argv.find(a => a.startsWith('--keadaan=')) || '').slice(10);
const OUT = process.env.AUDIT_OUT || path.join(require('os').tmpdir(), 'tangkap-biaya') + path.sep; fs.mkdirSync(OUT, { recursive: true });
const tunggu = (p, ms = 400) => p.waitForTimeout(ms);
const SEKARANG = '2026-12-11T01:30:00Z', NOW = Date.parse(SEKARANG);

/* ---------- data ---------- */
const tambah = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const KEAD = { aman: { sisa: 412300, hari: 43 }, waspada: { sisa: 112300, hari: 11 }, bahaya: { sisa: 38900, hari: 4 }, telat: { sisa: 112300, hari: 11 }, kosong: {} };
function ringkas(k) {
  const d = KEAD[k], dasarR = { biayaBulan: 187700, bulan: '2026-12', mataUang: 'IDR', budgetDiterima: k === 'telat' ? Date.parse('2026-12-09T01:00:00Z') : NOW - 3600e3, pemakaianDiperbarui: NOW - 7200e3,
    pemakaian: { firestore: { baca: 4200000, tulis: 310000, hapus: 42000 }, fungsi: { panggilan: 182000 }, storage: { gb: 6.8 }, hosting: { gb: 9.1 } }, porsi: { firestore: 61200, fungsi: 48900, storage: 21400, hosting: 14800, lainnya: 41400 } };
  if (k === 'kosong') return { ...dasarR, saldoAwal: null, status: 'kosong', grafik: [], topupTerakhir: [] };
  const rata = 9400, turun = rata, pts = []; let s = d.sisa + turun * 41 - 350000;
  for (let i = 0; i < 42; i++) { const t = tambah('2026-10-31', i); if (i) s -= turun; if (t === '2026-11-15') s += 150000; if (t === '2026-12-01') s += 200000; pts.push({ tgl: t, saldo: Math.round(s) }); }
  pts[41].saldo = d.sisa;
  return { ...dasarR, saldoAwal: 250000, saldoAwalTgl: '2026-10-31', saldoAwalOleh: 'u-codcodan1', totalTopup: 350000, sisa: d.sisa, rataHarian: rata, hariHabis: d.hari, tglHabis: tambah('2026-12-11', d.hari), acuan: 200000,
    status: k === 'telat' ? 'waspada' : k, grafik: pts, topupTerakhir: [{ tgl: '2026-12-01', nominal: 200000 }, { tgl: '2026-11-15', nominal: 150000 }], statusTerkirim: k === 'aman' ? 'aman' : k === 'bahaya' ? 'bahaya' : 'waspada', statusTerkirimPada: NOW - 3600e3 };
}
function dataAwal(k) {
  const a = JSON.parse(JSON.stringify(dasar));
  a.pengguna = { 'u-codcodan1': { nama: 'Ega Mulya', peran: 'master', status: 'aktif', email: 'codcodan1@gmail.com' }, 'u-budi': { nama: 'Budi Santoso', peran: 'lihat', status: 'aktif', email: 'budi@isl.test', akses: { mr: 1, qt: 1, cu: 1, dj: 1, lg: 0 } } };
  a.biaya_sistem = { ringkas: ringkas(k) };
  a.biaya_topup = k === 'kosong' ? {} : { t1: { tgl: '2026-12-01', nominal: 200000, olehNama: 'Ega Mulya', bukti: 'biaya_topup/u-codcodan1/1.jpg', dibuat: NOW - 864e5 * 10 }, t2: { tgl: '2026-11-15', nominal: 150000, olehNama: 'Ega Mulya', bukti: null, dibuat: NOW - 864e5 * 26 } };
  return a;
}

/* ---------- alat ---------- */
const hasil = []; const cek = (n, ok, c = '') => { hasil.push(ok); console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + c); };
const klik = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) { e.click(); return true; } return false; }, sel);
const BELUM = new Set();
async function foto(p, nama, c) {
  await p.screenshot({ path: `${OUT}${nama}-${c.l}-${c.t}${EN ? '-en' : ''}.png` });
  if (EN) (await p.evaluate(() => { const tr = window.ISLBahasa && window.ISLBahasa.terjemah, out = new Set(); for (const r of [document.querySelector('#bx-root'), document.querySelector('#mr-layer'), document.querySelector('#app-nav'), document.querySelector('#nf-panel')]) { if (!r) continue; const w = document.createTreeWalker(r, 4); let n; while ((n = w.nextNode())) { const t = n.nodeValue.trim().replace(/\s+/g, ' '); if (t && tr && tr(t) === t && /[a-z]/i.test(t) && !/^(Rp [\d.]+|\d[\d. ]*(rb|jt)?|ISL HUB|.)$/.test(t)) out.add(t); } r.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => ['placeholder', 'title', 'aria-label'].forEach(a => { const t = (e.getAttribute(a) || '').trim(); if (t && tr && tr(t) === t && /[a-z]/i.test(t)) out.add(t); })); } return [...out]; })).forEach(t => BELUM.add(t));
}
const jalur = (p, b) => p.evaluate(h => { location.hash = h; }, '#pengaturan' + (b ? '/' + b : ''));

async function periksa(p, n, c) {
  const r = await p.evaluate(() => {
    const sel = '#bx-root button, #bx-root input:not(.bx-sr), #mr-layer .bx-form input:not(.bx-sr), #mr-layer .bx-form .bx-foto, #mr-layer .mr-panel--bs button:not(.tg-btn)';
    const kecil = [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)).map(e => (e.className || e.id || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height));
    const gfk = document.querySelector('#bx-gfk'), tt = gfk ? [...gfk.querySelectorAll('text')].map(t => t.getBoundingClientRect()).filter(b => b.width) : [];
    let tabrak = 0; for (let i = 0; i < tt.length; i++) for (let j = i + 1; j < tt.length; j++) { const a = tt[i], b = tt[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) tabrak++; }
    const luar = gfk ? tt.filter(b => b.left < gfk.getBoundingClientRect().left - 1 || b.right > gfk.getBoundingClientRect().right + 1).length : 0;
    const kpiH = [...document.querySelectorAll('.bx-kpi')].map(e => Math.round(e.getBoundingClientRect().height)), kpiB = [...document.querySelectorAll('.bx-kpi b')].map(e => e.scrollHeight <= e.clientHeight + 2);
    return { lebar: document.documentElement.scrollWidth - innerWidth, kecil, tabrak, luar, kpiH: [...new Set(kpiH)], kpiSatuBaris: kpiB.every(Boolean), email: /@/.test((document.querySelector('#bx-root') || { innerText: '' }).innerText) };
  });
  cek(`[${c.l}/${c.t}] ${n}: tanpa overflow horizontal`, r.lebar <= 1, r.lebar);
  cek(`[${c.l}/${c.t}] ${n}: tombol dan input >= 44px`, !r.kecil.length, r.kecil.join('; '));
  cek(`[${c.l}/${c.t}] ${n}: label grafik tidak bertabrakan / keluar kotak`, !r.tabrak && !r.luar, `${r.tabrak} / ${r.luar}`);
  cek(`[${c.l}/${c.t}] ${n}: kartu angka satu tinggi dan satu baris`, r.kpiH.length <= 1 && r.kpiSatuBaris, JSON.stringify(r.kpiH));
  cek(`[${c.l}/${c.t}] ${n}: tanpa email`, !r.email);
}

async function jalankan(browser, layar, tema, k) {
  const hp = layar === 'hp', c = { l: layar, t: tema };
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 1000 }, deviceScaleFactor: 1, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' });
  await ctx.clock.setFixedTime(new Date(SEKARANG));
  const p = await ctx.newPage(), galat = [];
  p.on('pageerror', e => galat.push('PAGE ' + e.message.slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) galat.push('KONSOL ' + m.text().slice(0, 160)); });
  await pasang(p, PUBLIK, { awal: dataAwal(k), bahasa: EN ? 'en' : 'id' });
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} const rec = n => async d => { (window.__PANGGILAN = window.__PANGGILAN || []).push({ n, ...d }); return { ok: true }; }; window.__FN = { biayaCatatTopup: rec('topup'), biayaAturSaldo: rec('saldo') }; }, tema);
  await p.goto('http://isl.test/app.html#pengaturan/biaya'); await tunggu(p, 2500);
  const buka = await p.evaluate(() => !!document.querySelector('#bx-root') && !document.querySelector('#bx-root').closest('.hidden'));
  cek(`[${layar}/${tema}/${k}] #pengaturan/biaya membuka bagian Biaya sistem`, buka);
  const teks = await p.evaluate(() => (document.querySelector('#bx-root') || { innerText: '' }).innerText);
  if (!SARING || SARING === k) {
    await foto(p, `1-${k}`, c); await periksa(p, k, c);
    const kpi = await p.evaluate(() => [...document.querySelectorAll('.bx-kpi')].map(e => e.innerText.replace(/\s+/g, ' ')));
    if (!EN) {
      if (k === 'kosong') cek(`[${layar}/${tema}] kosong: "Isi saldo awal" tampil, tanpa KPI`, /Saldo belum diatur/.test(teks) && /Isi saldo awal/.test(teks) && !kpi.length, teks.slice(0, 80));
      else { const s = KEAD[k].sisa.toLocaleString('id-ID'); cek(`[${layar}/${tema}/${k}] KPI benar (sisa Rp ${s}, ${KEAD[k].hari} hari, bulan Rp 187.700, rata Rp 9.400)`, kpi.length === 4 && kpi[0].includes('Rp ' + s) && kpi[1].startsWith(KEAD[k].hari + ' hari') && kpi[2].includes('Rp 187.700') && kpi[3].includes('Rp 9.400'), JSON.stringify(kpi)); }
      const ban = await p.evaluate(() => [...document.querySelectorAll('.bx-ban')].map(e => e.className));
      const harap = { aman: 'bx-ban--ok', waspada: 'bx-ban--warn', bahaya: 'bx-ban--bahaya', telat: 'bx-ban--warn' }[k];
      cek(`[${layar}/${tema}/${k}] banner sesuai keadaan`, k === 'kosong' ? !ban.length : ban.length === 1 && ban[0].includes(harap), JSON.stringify(ban));
      if (k === 'telat') cek('banner terlambat menyebut "lebih dari 48 jam"', /lebih dari 48 jam/.test(teks));
      if (k !== 'kosong') { cek(`[${layar}/${tema}/${k}] tabel pemakaian + "perkiraan", riwayat top up`, /Biaya \(perkiraan\)/.test(teks) && /Rp 61\.200/.test(teks) && /Rp 200\.000/.test(teks) && /Ega Mulya/.test(teks) && /Rp 187\.700/.test(teks)); }
      // lencana nav dan lonceng
      const lenc = await p.evaluate(() => { const l = document.querySelector('#app-nav .bx-lencana'); return l ? l.className : ''; });
      const hrs = k === 'waspada' || k === 'bahaya' || k === 'telat';
      cek(`[${layar}/${tema}/${k}] lencana "!" di menu Pengaturan ${hrs ? 'ada' : 'tidak ada'}`, hrs ? lenc.includes(k === 'bahaya' ? 'bahaya' : 'waspada') : !lenc, lenc);
      await p.evaluate(() => document.querySelector('#btn-lonceng').click()); await tunggu(p, 1200);
      const lon = await p.evaluate(() => { const b = document.querySelector('[data-nf-buka^="biayasistem:"]'); return b ? b.closest('.nf-i').className + ' | ' + b.innerText.replace(/\s+/g, ' ') : ''; });
      cek(`[${layar}/${tema}/${k}] item lonceng ${hrs ? 'ada' : 'tidak ada'}`, hrs ? /Saldo Google Cloud: (Waspada|Bahaya)/.test(lon) && lon.includes(k === 'bahaya' ? 'nf-i--bahaya' : 'nf-i--warn') : (k === 'aman' ? /kembali aman/.test(lon) && lon.includes('nf-i--info') : !lon), lon);
      if (hrs && tema === 'terang') {
        await foto(p, `2-lonceng-${k}`, c);
        await p.evaluate(() => document.querySelector('[data-nf-buka^="biayasistem:"]').click()); await tunggu(p, 1500);
        cek(`[${layar}/${k}] ketuk item lonceng membuka Biaya sistem`, await p.evaluate(() => !!document.querySelector('#bx-root .bx-kpis')));
      } else await p.evaluate(() => document.querySelector('#btn-lonceng').click());
    }
  }
  if (k === 'waspada' && !SARING) {
    // dialog Catat top up: galat di bawah kolom, lalu simpan dengan bukti
    await klik(p, '[data-bx="topup"]'); await tunggu(p, 500);
    await foto(p, '3-topup', c); await periksa(p, 'dialog top up', c);
    await klik(p, '[data-bx="simpan-topup"]'); await tunggu(p, 300);
    const g1 = await p.evaluate(() => { const g = document.querySelector('#bx-err'); return g && !g.hidden ? g.textContent : ''; });
    cek(`[${layar}/${tema}] nominal kosong: galat di bawah kolom, tanpa panggilan server`, /minimal Rp 10\.000/.test(g1) || EN && /10\.000/.test(g1), g1);
    cek(`[${layar}/${tema}] galat tepat di bawah kolom nominal`, await p.evaluate(() => { const g = document.querySelector('#bx-err'), i = document.querySelector('#bx-nom'); return !!g && g.getBoundingClientRect().top >= i.getBoundingClientRect().bottom - 1; }));
    cek(`[${layar}/${tema}] tanpa panggilan callable`, (await p.evaluate(() => (window.__PANGGILAN || []).length)) === 0);
    await foto(p, '3b-topup-galat', c);
    await p.fill('#bx-nom', 'IDR 1,234,567.00'); cek(`[${layar}/${tema}] pratinjau nominal "= Rp 1.234.567" (desimal dibuang)`, /Rp 1\.234\.567$/.test(await p.evaluate(() => document.querySelector('#bx-prev').textContent)));
    await p.fill('#bx-nom', '9000'); await klik(p, '[data-bx="simpan-topup"]'); await tunggu(p, 200);
    cek(`[${layar}/${tema}] nominal < 10.000 ditolak`, await p.evaluate(() => !document.querySelector('#bx-err').hidden) && (await p.evaluate(() => (window.__PANGGILAN || []).length)) === 0);
    if (tema === 'terang') {
      await p.fill('#bx-nom', '200000'); await p.setInputFiles('#bx-bukti', { name: 'bukti.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64') });
      await klik(p, '[data-bx="simpan-topup"]'); await tunggu(p, 700);
      const pg = await p.evaluate(() => window.__PANGGILAN || []);
      cek('Simpan top up memanggil biayaCatatTopup({tgl,nominal,bukti})', pg.length === 1 && pg[0].n === 'topup' && /^\d{4}-\d{2}-\d{2}$/.test(pg[0].tgl) && pg[0].nominal === 200000 && /^biaya_topup\/u-codcodan1\/\d+\.jpg$/.test(pg[0].bukti || ''), JSON.stringify(pg));
      cek('dialog tertutup setelah simpan', await p.evaluate(() => !document.querySelector('#mr-layer.is-open')));
    }
    // dialog Saldo awal
    await klik(p, '[data-bx="saldo"]'); await tunggu(p, 500); await foto(p, '4-saldo', c); await periksa(p, 'dialog saldo awal', c);
    if (tema === 'terang') {
      await p.fill('#bx-nom', '300000'); await klik(p, '[data-bx="simpan-saldo"]'); await tunggu(p, 600);
      const pg = await p.evaluate(() => (window.__PANGGILAN || []).filter(x => x.n === 'saldo'));
      cek('Simpan saldo memanggil biayaAturSaldo({nominal,tgl})', pg.length === 1 && pg[0].nominal === 300000 && /^\d{4}-\d{2}-\d{2}$/.test(pg[0].tgl), JSON.stringify(pg));
    } else await p.evaluate(() => document.querySelector('#mr-layer [data-aksi="tutup-layer"]')?.click());
    // menu: baris Biaya sistem ada dengan lencana "!" (HP: kembali ke daftar)
    if (hp) { await p.evaluate(() => document.querySelector('[data-st="bag-kembali"]')?.click()); await tunggu(p, 400); }
    const m = await p.evaluate(() => { const b = document.querySelector('[data-st="bag"][data-v="biaya"]'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
    cek(`[${layar}/${tema}] baris menu "Biaya sistem" dengan ket "Sisa ..." dan lencana !`, /Biaya sistem|System costs/.test(m) && /!/.test(m) && (/Sisa Rp 112\.300|Balance Rp 112\.300/.test(m) || !hp), m);
    await foto(p, '5-menu', c);
  }
  cek(`[${layar}/${tema}/${k}] tanpa galat halaman/konsol`, !galat.length, galat.slice(0, 3).join(' | '));
  await ctx.close();
}

async function peranLain(browser) {
  for (const layar of ['hp', 'desktop']) {
    const ctx = await browser.newContext({ viewport: layar === 'hp' ? { width: 390, height: 844 } : { width: 1280, height: 1000 }, isMobile: layar === 'hp', hasTouch: layar === 'hp' });
    await ctx.clock.setFixedTime(new Date(SEKARANG));
    const p = await ctx.newPage(); await pasang(p, PUBLIK, { email: 'budi@isl.test', awal: dataAwal('bahaya'), nama: 'Budi', bahasa: EN ? 'en' : 'id' });
    await p.goto('http://isl.test/app.html#pengaturan/biaya'); await tunggu(p, 2500);
    const r = await p.evaluate(() => ({ menu: !!document.querySelector('[data-st="bag"][data-v="biaya"]'), root: !!document.querySelector('#bx-root'), lenc: !!document.querySelector('.bx-lencana'), hash: location.hash }));
    cek(`[${layar}] peran lain: tanpa menu/bagian/lencana Biaya sistem`, !r.menu && !r.root && !r.lenc, JSON.stringify(r));
    await p.evaluate(() => document.querySelector('#btn-lonceng').click()); await tunggu(p, 1200);
    cek(`[${layar}] peran lain: tanpa item lonceng biaya`, await p.evaluate(() => !document.querySelector('[data-nf-buka^="biayasistem:"]')));
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  for (const [l, t] of [['hp', 'terang'], ['hp', 'gelap'], ['desktop', 'terang'], ['desktop', 'gelap']]) for (const k of ['aman', 'waspada', 'bahaya', 'kosong', 'telat']) { if (SARING && SARING !== k) continue; await jalankan(browser, l, t, k); }
  if (!SARING) await peranLain(browser);
  await browser.close();
  if (EN) { // teks yang sudah English juga lolos saringan terjemah; yang dilaporkan hanya yang masih memuat kata Indonesia
    const ID = /\b(dan|yang|tidak|atau|untuk|dari|ini|saldo|habis|isi|pilih|simpan|catat|ubah|riwayat|pemakaian|perkiraan|layanan|biaya|sisa|tanggal|batal|bukti|foto|lebih|sejak|belum|sudah|hari|bahaya|waspada|aman|diperbarui|jeda|tiap|bulan|ketuk|buka|segera|agar|bila|mulai)\b/i, sisa = [...BELUM].filter(t => ID.test(t));
    cek('mode English: tanpa teks Indonesia tersisa', !sisa.length, JSON.stringify(sisa)); }
  console.log(`\nSelesai: ${hasil.filter(Boolean).length}/${hasil.length} lulus. Gambar: ${OUT}`);
  process.exit(hasil.every(Boolean) ? 0 : 1);
})();
