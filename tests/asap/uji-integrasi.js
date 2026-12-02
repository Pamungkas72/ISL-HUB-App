// Pengaturan > Integrasi (Firebase tiruan): status kunci tanpa menampilkan kunci, simpan, uji kunci; admin tidak melihat bagian ini. Jalankan: NODE_PATH=<playwright> node tests/asap/uji-integrasi.js [--gambar=<folder>]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const gambar = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
(async () => {
  const b = await chromium.launch();
  for (const [nama, vp, mobile] of [['HP', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]]) for (const gelap of [false, true]) {
    const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, colorScheme: gelap ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
    p.on('pageerror', e => galat.push(e.message.slice(0, 120)));
    await pasang(p, PUBLIK, { email: 'codcodan1@gmail.com', awal: JSON.parse(JSON.stringify({ ...awal, sistem: { modal: { siap: true } } })) });
    await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} globalThis.__FN = { statusKunciGoogle: () => ({ ada: localStorage.getItem('kunci-ada') === '1', diubahOleh: 'Ega Mulya', diubahPada: '2026-12-01T03:00:00.000Z' }), ujiKunciGoogle: () => ({ jarakKm: 58.9, durasiMenit: 80, tolGol1: 92500 }) }; }, gelap ? 'gelap' : 'terang');
    await p.goto('http://isl.test/app.html#pengaturan', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove()));
    const k = `${nama}${gelap ? ' gelap' : ''}`;
    cek(`${k}: bagian Integrasi ada untuk master`, await p.locator('[data-st="bag"][data-v="integrasi"]').count() === 1);
    await p.click('[data-st="bag"][data-v="integrasi"]'); await p.waitForSelector('#in-root #in-kunci'); await p.waitForTimeout(500);
    cek(`${k}: belum diisi, Uji kunci mati`, /Belum diisi/.test(await p.innerText('#in-status')) && await p.locator('[data-in="uji"]').isDisabled());
    await p.fill('#in-kunci', 'AIzaSyUjiKunci-1234567890abcdefghijk'); await p.click('[data-in="simpan"]'); await p.waitForTimeout(1200);
    const dok = await p.evaluate(() => ((window.__FS || {}).pengaturan_server || {}).google || null);
    cek(`${k}: kunci ditulis ke pengaturan_server/google`, dok && dok.apiKey.startsWith('AIza') && !!dok.diubahOleh, JSON.stringify(dok));
    await p.evaluate(() => { localStorage.setItem('kunci-ada', '1'); }); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2000); await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove()));
    await p.click('[data-st="bag"][data-v="integrasi"]'); await p.waitForSelector('#in-kunci'); await p.waitForTimeout(600);
    const st = await p.innerText('#in-status'), html = await p.evaluate(() => document.querySelector('#in-root').innerHTML);
    cek(`${k}: status Tersimpan dengan pengubah, kunci tidak tampil`, /Tersimpan/.test(st) && /Ega Mulya/.test(st) && !/AIzaSy/.test(html) && (await p.inputValue('#in-kunci')) === '');
    await p.click('[data-in="uji"]'); await p.waitForTimeout(800);
    const h = (await p.innerText('#in-hasil')).replace(/\s+/g, ' ');
    cek(`${k}: Uji kunci menampilkan jarak dan tol`, /58,9 km/.test(h) && /1 j 20 m/.test(h) && /Rp92\.500/.test(h), h);
    cek(`${k}: tanpa overflow horizontal`, !await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1));
    if (gambar) await p.screenshot({ path: `${gambar}/rt-integrasi-${mobile ? 'hp' : 'desktop'}-${gelap ? 'gelap' : 'terang'}.png` });
    cek(`${k}: tanpa pageerror`, !galat.length, galat.join('|'));
    await c.close();
  }
  { const c = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await c.newPage();
    await pasang(p, PUBLIK, { email: 'admin@isl.test', awal: JSON.parse(JSON.stringify({ ...awal, pengguna: { 'uid-admin': { email: 'admin@isl.test', nama: 'Admin', peran: 'admin', status: 'aktif' } }, sistem: { modal: { siap: true } } })) });
    await p.goto('http://isl.test/app.html#pengaturan', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    cek('admin tidak melihat bagian Integrasi', await p.locator('[data-st="bag"][data-v="integrasi"]').count() === 0); }
  await b.close(); process.exit(gagal ? 1 : 0);
})();
