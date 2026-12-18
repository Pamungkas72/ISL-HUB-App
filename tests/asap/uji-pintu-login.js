// Uji portal login (index.html): chip ISL HUB bawaan tidak berubah; chip DEPO ISL (pengganti Modul 2) hanya mengalihkan ke URL konfigurasi.
// HP 390 dan desktop 1280, terang dan gelap, ID dan English. Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-pintu-login.js [--gambar]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = process.env.AUDIT_OUT || '/tmp/audit/', GAMBAR = process.argv.includes('--gambar'); if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
const DEPO = 'https://depo.example.test/', DEPO_ASLI = 'https://depo-isl-1.web.app/';
const gagal = [], cek = (k, m) => { if (!k) gagal.push(m); };
const LANJUT = { id: 'Lanjut ke aplikasi DEPO', en: 'Continue to the DEPO app' };

async function buka(browser, { hp, tema, bahasa, urlDepo }) {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' });
  const p = await ctx.newPage(), err = [], tujuan = [];
  p.on('pageerror', e => err.push(e.message.slice(0, 120)));
  await pasang(p, PUBLIK, { email: 'uji@isl.test', bahasa });
  await p.addInitScript(() => { window.__USER = null; });
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, tema);
  if (urlDepo !== undefined) await p.route('http://isl.test/js/pintu-depo.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(PUBLIK + 'js/pintu-depo.js', 'utf8').replace(/URL_APLIKASI_DEPO = "[^"]*"/, `URL_APLIKASI_DEPO = "${urlDepo}"`) }));
  await p.route(/https:\/\/(depo\.example\.test|depo-isl-1\.web\.app)\/.*/, r => { tujuan.push(r.request().url()); r.fulfill({ status: 200, contentType: 'text/html', body: '<title>depo</title>' }); });
  await p.goto('http://isl.test/index.html'); await p.waitForTimeout(1200);
  return { p, err, tujuan };
}
const chipDepo = p => p.locator('.mob-chip[data-modul="depo"]'), chipIsl = p => p.locator('.mob-chip[data-modul="isl"]');

(async () => {
  const browser = await chromium.launch();
  for (const hp of [true, false]) for (const tema of ['terang', 'gelap']) for (const bahasa of ['id', 'en']) {
    const k = `${hp ? 'hp' : 'desktop'}/${tema}/${bahasa}`;
    { const { p, err, tujuan } = await buka(browser, { hp, tema, bahasa, urlDepo: DEPO });
      cek(await chipIsl(p).getAttribute('aria-pressed') === 'true', `${k}: ISL HUB harus terpilih bawaan`);
      cek(await p.locator('#login-form').isVisible() && !(await p.locator('#pintu-depo').isVisible()), `${k}: form login terlihat, panel DEPO tersembunyi`);
      cek((await p.locator('.mob-chip').allTextContents()).map(s => s.trim()).join('|') === 'ISL HUB|DEPO ISL|Modul 3|Modul 4|Modul 5', `${k}: urutan chip salah`);
      cek(!(await p.locator('.pintu-chip, .mob-pintu').count()), `${k}: tidak boleh ada baris chip tambahan`);
      if (GAMBAR) await p.screenshot({ path: `${OUT}pintu-${k.replace(/\//g, '-')}-isl.png` });
      await chipDepo(p).click();
      cek(!(await p.locator('#login-form').isVisible()) && await p.locator('#pintu-depo').isVisible(), `${k}: form login harus tersembunyi, panel DEPO tampil`);
      cek(await p.locator('#pintu-lanjut').isEnabled() && (await p.locator('#pintu-lanjut').textContent()).trim() === LANJUT[bahasa], `${k}: tombol lanjut`);
      cek(!(await p.locator('input[type=password]:visible').count()), `${k}: tidak ada isian kata sandi di pintu DEPO`);
      const lebar = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); cek(lebar <= 0, `${k}: luapan horizontal ${lebar}px`);
      if (GAMBAR) await p.screenshot({ path: `${OUT}pintu-${k.replace(/\//g, '-')}-depo.png` });
      await p.locator('#pintu-lanjut').click(); await p.waitForTimeout(500);
      cek(tujuan.length === 1 && tujuan[0] === DEPO, `${k}: harus menuju ${DEPO}, didapat ${tujuan.join(',')}`);
      await p.goto('http://isl.test/index.html'); await p.waitForTimeout(600); await chipDepo(p).click(); await chipIsl(p).click();
      cek(await p.locator('#login-form').isVisible() && !(await p.locator('#pintu-depo').isVisible()), `${k}: kembali ke ISL HUB harus memulihkan form`);
      cek(!err.length, `${k}: pageerror ${err}`); await p.context().close(); }
    // URL DEPO kosong: tombol nonaktif, tanpa navigasi
    if (!hp && tema === 'terang') { const { p, tujuan } = await buka(browser, { hp, tema, bahasa, urlDepo: '' });
      await chipDepo(p).click();
      cek(await p.locator('#pintu-lanjut').isDisabled() && await p.locator('#pintu-info').isVisible(), `${k}: tombol nonaktif dan info tampil bila URL DEPO kosong`);
      cek(p.url().startsWith('http://isl.test/') && !tujuan.length, `${k}: tidak boleh ada navigasi keluar`);
      await p.context().close(); }
  }
  // Konfigurasi asli repo: chip DEPO ISL menuju alamat DEPO
  { const { p, tujuan } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id' });
    await chipDepo(p).click(); await p.locator('#pintu-lanjut').click(); await p.waitForTimeout(500);
    cek(tujuan.length === 1 && tujuan[0] === DEPO_ASLI, 'konfigurasi asli harus menuju ' + DEPO_ASLI + ', didapat ' + tujuan.join(',')); await p.context().close(); }
  // Login bawaan tetap diproses ISL HUB, tidak menyentuh DEPO
  { const { p, tujuan } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', urlDepo: DEPO });
    await p.fill('#email', 'karyawan@isl.test'); await p.fill('#password', 'rahasia-uji'); await p.click('#btn-submit'); await p.waitForTimeout(1500);
    cek(!tujuan.length, 'login bawaan tidak boleh mengarah ke DEPO'); await p.context().close(); }
  // Parameter halaman tidak memengaruhi tujuan
  { const { p, tujuan } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', urlDepo: DEPO });
    await p.goto('http://isl.test/index.html?pintu=depo&url=https://jahat.example/&next=https://jahat.example/'); await p.waitForTimeout(800);
    cek(await p.locator('#login-form').isVisible() && !tujuan.length && p.url().startsWith('http://isl.test/'), 'parameter URL tidak boleh memicu pengalihan atau mengganti chip');
    await chipDepo(p).click(); await p.locator('#pintu-lanjut').click(); await p.waitForTimeout(400);
    cek(tujuan.length === 1 && tujuan[0] === DEPO, 'tujuan harus selalu dari konstanta'); await p.context().close(); }
  await browser.close();
  if (gagal.length) { console.error('GAGAL uji portal login:\n- ' + gagal.join('\n- ')); process.exit(1); }
  console.log('Uji portal login lolos (HP/desktop, terang/gelap, ID/EN).');
})();
