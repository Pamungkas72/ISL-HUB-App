// Deep link hash Beranda (docs/kesepakatan/beranda-sumber.md) + satu halaman tampil saat membuka quotation dari Beranda (HP dan desktop).
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-deeplink.js
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const { tambahan, RINGKAS } = require('./beranda-data.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const KONTAINER = ['cu-root', 'qt-root', 'lp-root', 'lr-root', 'pf-root', 'bd-root', 'mr-kontainer', 'nf-halaman', 'dj-root', 'lg-root', 'st-root'];
const tampil = (p) => p.evaluate((k) => k.filter((id) => { const el = document.getElementById(id); return el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none'; }), KONTAINER);
const hr = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// Data Daily Job minimal (data contoh belum punya): satu kelompok dan satu job terlambat
const data = () => JSON.parse(JSON.stringify({ ...awal, dj_kelompok: { k1: { nama: 'Marketing BD', profil: 'marketing', kepala: [] } },
  dj_job: { j1: { kelompokId: 'k1', judul: 'Job terlambat', status: 'baru', prioritas: 'sedang', bobot: 2, tglMasuk: hr(-10), tglTarget: hr(-3), pic: 'Ega', kategori: 'Lain-lain' } } }));

async function buka(b, lebar, hash) {
  const c = await b.newContext({ viewport: { width: lebar, height: lebar < 700 ? 844 : 900 }, isMobile: lebar < 700, hasTouch: lebar < 700 }), p = await c.newPage(); p.galat = [];
  p.on('pageerror', (e) => p.galat.push(e.message.slice(0, 120)));
  await pasang(p, PUBLIK, { awal: data() });
  await p.goto('http://isl.test/app.html' + hash, { waitUntil: 'load' }); await p.waitForTimeout(2200);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()));
  return { c, p };
}
// Data Beranda tiruan (uji-beranda.js): akun master dengan kelompok/job Daily Job dan revenue tiruan
async function bukaBeranda(b, lebar) {
  const c = await b.newContext({ viewport: { width: lebar, height: lebar < 700 ? 844 : 900 }, isMobile: lebar < 700, hasTouch: lebar < 700 }), p = await c.newPage(); p.galat = [];
  p.on('pageerror', (e) => p.galat.push(e.message.slice(0, 120)));
  await pasang(p, PUBLIK, { email: 'codcodan1@gmail.com', awal: { ...awal, ...tambahan } });
  await p.goto('http://isl.test/app.html#beranda', { waitUntil: 'load' }); await p.waitForSelector('.bd-top', { timeout: 8000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()));
  await p.evaluate(RINGKAS); await p.waitForTimeout(600);
  return { c, p };
}
const ke = async (p, hash) => { await p.evaluate(() => document.querySelectorAll('.toast,.mr-toast,[role=alert],[role=status]').forEach((x) => x.remove())); await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForTimeout(1300); };

(async () => {
  const b = await chromium.launch();
  for (const [nama, lebar] of [['HP 390', 390], ['desktop 1280', 1280]]) {
    const { c, p } = await buka(b, lebar, '#beranda'), T = (s) => `[${nama}] ${s}`;
    // Quotation: status dan baru
    for (const [h, st] of [['terkirim', 'terkirim'], ['disetujui', 'disetujui'], ['draf', 'draf'], ['aktif', 'draf']]) {
      await ke(p, '#beranda'); await ke(p, '#quotation/status/' + h);
      const r = await p.evaluate(() => ({ st: window.__qt._Q.fStatus, hash: location.hash }));
      cek(T(`#quotation/status/${h} menerapkan saringan ${st}`), r.st === st && (await tampil(p)).join() === 'qt-root', JSON.stringify(r) + (await tampil(p)));
    }
    await ke(p, '#beranda'); await ke(p, '#quotation/baru');
    cek(T('#quotation/baru membuka pemilih format'), await p.evaluate(() => !!document.querySelector('.fl-pilihformat')));
    // Laporan
    await ke(p, '#beranda'); await ke(p, '#laporan');
    cek(T('#laporan membuka Laporan (bukan Customer)'), (await tampil(p)).join() === 'lp-root', String(await tampil(p)));
    await ke(p, '#laporan/lini/tidak-ada');
    cek(T('#laporan/lini/<tak dikenal>: Laporan terbuka + toast'), (await tampil(p)).join() === 'lp-root' && await p.evaluate(() => /Data tidak ditemukan/.test(document.body.innerText)));
    // Daily Job
    await ke(p, '#dailyjob/kelompok/k1');
    cek(T('#dailyjob/kelompok/k1 membuka Daily Job'), (await tampil(p)).join() === 'dj-root' && await p.evaluate(() => /Job terlambat/.test(document.getElementById('dj-root').innerText)));
    await ke(p, '#dailyjob/saring/terlambat');
    cek(T('#dailyjob/saring/terlambat memasang saringan telat'), await p.evaluate(() => !!document.querySelector('[data-dj="masalah-hapus"]')));
    await ke(p, '#dailyjob/saring/backlog');
    cek(T('#dailyjob/saring/backlog tanpa saringan masalah'), await p.evaluate(() => !document.querySelector('[data-dj="masalah-hapus"]') && /Job terlambat/.test(document.getElementById('dj-root').innerText)));
    await ke(p, '#dailyjob/kelompok/zzz');
    cek(T('#dailyjob/kelompok/<tak dikenal>: toast'), await p.evaluate(() => /Data tidak ditemukan/.test(document.body.innerText)));
    await ke(p, '#beranda'); await ke(p, '#dailyjob/catat');
    cek(T('#dailyjob/catat membuka form catat'), await p.evaluate(() => /Catat job baru/.test(document.body.innerText)));
    // Legal
    await ke(p, '#beranda'); await ke(p, '#legal/kontrak/k1');
    cek(T('#legal/kontrak/k1 membuka detail kontrak'), await p.evaluate(() => /KTR-2026-014/.test(document.body.innerText) && !!document.querySelector('.mr-panel, #lg-panel, .mr-layer, [role=dialog]')) || await p.evaluate(() => /KTR-2026-014/.test(document.body.innerText)));
    await p.evaluate(() => { document.querySelectorAll('.mr-panel__tutup,[data-tutup]').forEach((x) => x.click()); }); await ke(p, '#beranda'); await ke(p, '#legal/mom/m1');
    cek(T('#legal/mom/m1 membuka MOM'), await p.evaluate(() => /Meeting NSI, Edukasi/.test(document.body.innerText)));
    await ke(p, '#beranda'); await ke(p, '#legal/kontrak/tidak-ada');
    cek(T('#legal/kontrak/<tak dikenal>: toast'), await p.evaluate(() => /Data tidak ditemukan/.test(document.body.innerText)));
    // Satu halaman saja saat membuka quotation dari Beranda (regresi: Beranda dan Quotation bergabung)
    await ke(p, '#beranda');
    await p.evaluate(() => window.__islBuka({ jenis: 'riwayat' })); await p.waitForTimeout(1200);
    const kon = await tampil(p), hs = await p.evaluate(() => location.hash);
    cek(T('__islBuka dari Beranda: hash #quotation, hanya satu halaman tampil'), hs === '#quotation' && kon.join() === 'qt-root', hs + ' ' + kon);
    await p.goBack(); await p.waitForTimeout(1000);
    cek(T('Kembali ke Beranda: hanya Beranda tampil'), (await tampil(p)).join() === 'bd-root', String(await tampil(p)));
    cek(T('tanpa galat halaman'), !p.galat.length, p.galat.join('|'));
    // Beranda: hero dan butir Perlu tindakan pindah ke tujuannya; satu kontainer tampil, bd-root tersembunyi
    { const { c: cb, p: pb } = await bukaBeranda(b, lebar), TB = (s) => `[${nama}] Beranda ${s}`;
      cek(TB('punya tombol hero'), (await pb.locator('.bd-hero__b').count()) === 1);
      await pb.click('.bd-hero__b'); await pb.waitForTimeout(1300);
      const hh = await pb.evaluate(() => location.hash), kh = await tampil(pb);
      cek(TB('klik hero: pindah halaman, satu kontainer tampil, bd-root tersembunyi'), hh !== '#beranda' && kh.length === 1 && kh[0] !== 'bd-root', hh + ' ' + kh);
      // butir Perlu tindakan: pilih yang menuju quotation bila ada, selain itu butir apa pun
      const n = Math.min(await pb.locator('[data-bd-buka]').count(), 5); let quot = false, hb = '', kb = [];
      cek(TB('ada butir Perlu tindakan'), n > 0);
      for (let i = 0; i < n && !quot; i++) {
        await pb.keyboard.press('Escape'); await ke(pb, '#beranda'); await pb.locator('[data-bd-buka]').nth(i).click(); await pb.waitForTimeout(1000);
        hb = await pb.evaluate(() => location.hash); kb = await tampil(pb); quot = /^#quotation/.test(hb);
      }
      cek(TB(quot ? 'butir Perlu tindakan ke quotation: hanya qt-root tampil' : 'butir Perlu tindakan: hash berubah, bd-root tersembunyi'),
        quot ? kb.join() === 'qt-root' : hb !== '#beranda' && kb.length === 1 && kb[0] !== 'bd-root', hb + ' ' + kb);
      cek(TB('tanpa galat halaman'), !pb.galat.length, pb.galat.join('|'));
      await cb.close(); }
    await c.close();
  }
  await b.close();
  console.log(gagal ? `${gagal} gagal` : 'semua lulus'); process.exit(gagal ? 1 : 0);
})();
