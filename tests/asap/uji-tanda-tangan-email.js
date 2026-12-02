// Pengaturan > Tanda tangan email (Firebase tiruan): master melihat, admin tidak; pratinjau ikut isian; simpan menulis dokumen. Jalankan: NODE_PATH=<playwright> node tests/asap/uji-tanda-tangan-email.js [--gambar=<folder>]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const gambar = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const buka = async (p) => { await p.goto('http://isl.test/app.html#pengaturan', { waitUntil: 'load' }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove())); };
(async () => {
  const b = await chromium.launch();
  for (const [nama, vp, mobile] of [['HP', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]]) for (const gelap of [false, true]) {
    const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, colorScheme: gelap ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
    p.on('pageerror', e => galat.push(e.message.slice(0, 120)));
    await pasang(p, PUBLIK, { email: 'codcodan1@gmail.com', awal: JSON.parse(JSON.stringify({ ...awal, sistem: { modal: { siap: true } } })) });
    await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, gelap ? 'gelap' : 'terang');
    await buka(p); const k = `${nama}${gelap ? ' gelap' : ''}`;
    cek(`${k}: bagian ada untuk master`, await p.locator('[data-st="bag"][data-v="ttd"]').count() === 1);
    await p.click('[data-st="bag"][data-v="ttd"]'); await p.waitForSelector('#ttd-root [data-ttd-f="nama"]'); await p.waitForTimeout(400);
    cek(`${k}: isian bawaan dan pratinjau memuat nama, telepon, 10 layanan`, await p.inputValue('[data-ttd-f="nama"]') === 'Ega Mulya Pamungkas' && /\(021\) 2249 5947/.test(await p.innerText('#ttd-pv')) && await p.locator('#ttd-pv span').count() === 10);
    cek(`${k}: WA kosong, tombol WhatsApp tersembunyi`, await p.locator('#ttd-pv a[href*="wa.me"]').count() === 0);
    await p.fill('[data-ttd-f="nama"]', 'Budi <b>Uji</b>'); await p.fill('[data-ttd-f="wa"]', '0812 3456 7890');
    const pv = await p.innerText('#ttd-pv');
    cek(`${k}: pratinjau ikut berubah, HTML disaring`, /Budi <b>Uji<\/b>/.test(pv) && await p.locator('#ttd-pv a[href*="wa.me/6281234567890"]').count() === 1 && await p.locator('#ttd-pv b').count() === 0);
    await p.click('[data-ttd="layanan"][data-v="depo"]');
    cek(`${k}: matikan layanan, chip berkurang`, await p.locator('#ttd-pv span').count() === 9);
    await p.click('[data-ttd="bhs"][data-v="en"]');
    cek(`${k}: pratinjau English`, /Request a quote via WhatsApp/.test(await p.innerText('#ttd-pv')));
    cek(`${k}: pratinjau data-no-i18n`, await p.locator('#ttd-pv[data-no-i18n]').count() === 1);
    await p.fill('[data-ttd-f="email"]', 'salah'); await p.click('[data-ttd="simpan"]'); await p.waitForTimeout(500);
    cek(`${k}: email tidak valid tidak disimpan`, await p.evaluate(() => !((window.__FS || {}).pengaturan_umum || {}).tanda_tangan_email));
    await p.fill('[data-ttd-f="email"]', 'budi@isl.test'); await p.click('[data-ttd="simpan"]'); await p.waitForTimeout(800);
    const dok = await p.evaluate(() => ((window.__FS || {}).pengaturan_umum || {}).tanda_tangan_email || null);
    cek(`${k}: simpan menulis pengaturan_umum/tanda_tangan_email`, dok && dok.nama === 'Budi <b>Uji</b>' && dok.wa === '0812 3456 7890' && dok.email === 'budi@isl.test' && !dok.layanan.includes('depo') && dok.layanan.length === 9, JSON.stringify(dok));
    cek(`${k}: tanpa overflow horizontal`, !await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1));
    if (gambar) await p.screenshot({ path: `${gambar}/ttd-pengaturan-${mobile ? 'hp' : 'desktop'}-${gelap ? 'gelap' : 'terang'}.png`, fullPage: true });
    cek(`${k}: tanpa pageerror`, !galat.length, galat.join('|'));
    await c.close();
  }
  { const c = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await c.newPage();
    await pasang(p, PUBLIK, { email: 'admin@isl.test', awal: JSON.parse(JSON.stringify({ ...awal, pengguna: { 'uid-admin': { email: 'admin@isl.test', nama: 'Admin', peran: 'admin', status: 'aktif' } }, sistem: { modal: { siap: true } } })) });
    await buka(p); cek('admin tidak melihat bagian Tanda tangan email', await p.locator('[data-st="bag"][data-v="ttd"]').count() === 0); }
  await b.close(); process.exit(gagal ? 1 : 0);
})();
