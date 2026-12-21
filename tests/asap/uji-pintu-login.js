// Uji portal login terpadu (index.html): chip menukar form DI TEMPAT; Masuk DEPO = login Firebase depo → buatKodeMasuk → /serah-terima#k=<kode>.
// HP 390 dan desktop 1280, terang dan gelap, ID dan English. Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-pintu-login.js [--gambar]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = process.env.AUDIT_OUT || '/tmp/audit/', GAMBAR = process.argv.includes('--gambar'); if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
const DEPO = 'https://depo-isl-1.web.app/', KODE = 'K'.repeat(43);
const gagal = [], cek = (k, m) => { if (!k) gagal.push(m); };

async function buka(browser, { hp, tema, bahasa, hash = '', simpan = '', kode = KODE }) {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' });
  const p = await ctx.newPage(), err = [], depo = [];
  p.on('pageerror', e => err.push(e.message.slice(0, 120)));
  await pasang(p, PUBLIK, { email: 'uji@isl.test', bahasa });
  await p.addInitScript(() => { window.__USER = null; });
  await p.addInitScript(([t, s, k]) => { try { localStorage.setItem('isl-tema', t); if (s) localStorage.setItem('islhub-chip', s); } catch (e) {} window.__FN = { buatKodeMasuk: () => ({ kode: k }) }; }, [tema, simpan, kode]);
  await p.route(/https:\/\/depo-isl-1\.web\.app\/.*/, r => { const u = r.request().url(); depo.push(u); r.fulfill(u.includes('init.json') ? { status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"projectId":"depo-isl-1","apiKey":"x"}' } : { status: 200, contentType: 'text/html', body: '<title>depo</title>' }); });
  await p.goto('http://isl.test/index.html' + hash); await p.waitForTimeout(1200);
  return { p, err, depo };
}
const chip = (p, m) => p.locator(`.mob-chip[data-modul="${m}"]`);
const kartu = p => p.evaluate(() => { const r = document.querySelector('.login-dock').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
const bentuk = p => p.evaluate(() => [...document.querySelectorAll('.login-form-wrap :is(h2,.login-sub,label,.btn-primary,.login-hint)')].filter(e => e.offsetParent).map(e => e.textContent.trim().replace(/\s+/g, ' ')).join('|'));

(async () => {
  const browser = await chromium.launch();
  for (const hp of [true, false]) for (const tema of ['terang', 'gelap']) for (const bahasa of ['id', 'en']) {
    const k = `${hp ? 'hp' : 'desktop'}/${tema}/${bahasa}`;
    const { p, err, depo } = await buka(browser, { hp, tema, bahasa });
    cek((await p.locator('.mob-chip').allTextContents()).map(s => s.trim()).join('|') === 'ISL HUB|DEPO ISL|Modul 3|Modul 4|Modul 5', `${k}: urutan chip salah`);
    cek(await chip(p, 'isl').getAttribute('aria-pressed') === 'true' && await p.locator('#login-form').isVisible(), `${k}: ISL HUB harus terpilih bawaan`);
    const kIsl = await kartu(p), bIsl = await bentuk(p); if (GAMBAR) await p.screenshot({ path: `${OUT}pintu-${k.replace(/\//g, '-')}-isl.png` });
    await chip(p, 'depo').click(); await p.waitForTimeout(400);
    cek(p.url().startsWith('http://isl.test/index.html') && p.url().endsWith('#depo') && !depo.length, `${k}: klik chip tidak boleh navigasi atau memanggil DEPO (${p.url()})`);
    cek(await p.locator('#dp-form').isVisible() && !(await p.locator('#login-form').isVisible()), `${k}: form DEPO tampil di tempat`);
    cek(!(await p.locator('#pintu-depo .bio-ik, #pintu-depo #btn-bio').count()) && await p.locator('#pintu-depo #dp-absen.hidden').count() === 1, `${k}: di DEPO sidik jari tidak ada dan Absen hari ini ada tetapi tersembunyi (saklar mati)`);
    cek(!(await p.getByText(/lanjut ke aplikasi/i).count()), `${k}: tombol "lanjut ke aplikasi DEPO" harus hilang`);
    const kDepo = await kartu(p); cek(kIsl[0] === kDepo[0] && Math.abs(kIsl[1] - kDepo[1]) <= 2, `${k}: kartu berubah ukuran ${kIsl} -> ${kDepo}`);
    cek(bIsl === await bentuk(p), `${k}: judul/label/tombol/tautan DEPO harus sama dengan ISL HUB`);
    if (GAMBAR) await p.screenshot({ path: `${OUT}pintu-${k.replace(/\//g, '-')}-depo.png` });
    await p.fill('#dp-email', 'owner@depo.test'); await p.fill('#dp-password', 'rahasia-uji'); await p.click('#dp-submit'); await p.waitForTimeout(1200);
    cek(p.url() === `${DEPO}serah-terima#k=${KODE}`, `${k}: Masuk harus langsung ke serah-terima, didapat ${p.url()}`);
    cek(!depo.some(u => /[?&]k=/.test(u)), `${k}: kode tidak boleh di query`);
    await p.goto('http://isl.test/index.html#depo'); await p.waitForTimeout(600); // Absen hari ini (saklar dinyalakan di uji): serah terima membawa &ke=absen
    await p.evaluate(() => document.getElementById('dp-absen').classList.remove('hidden')); await p.fill('#dp-email', 'krani@depo.test'); await p.fill('#dp-password', 'rahasia-uji'); await p.click('#dp-absen'); await p.waitForTimeout(1200);
    cek(p.url() === `${DEPO}serah-terima#k=${KODE}&ke=absen`, `${k}: Absen hari ini harus ke serah-terima dengan &ke=absen, didapat ${p.url()}`);
    await p.goto('http://isl.test/index.html'); await p.waitForTimeout(600);
    cek(await chip(p, 'depo').getAttribute('aria-pressed') === 'true', `${k}: chip terakhir harus diingat`);
    await chip(p, 'isl').click(); await p.waitForTimeout(300);
    cek(await p.locator('#login-form').isVisible() && !(await p.locator('#dp-form').isVisible()), `${k}: kembali ke ISL HUB memulihkan form`);
    cek(!err.length, `${k}: pageerror ${err}`); await p.context().close();
  }
  // #depo membuka chip DEPO; #isl menimpa ingatan; parameter query tidak memengaruhi
  { const { p } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', hash: '#depo' }); cek(await p.locator('#dp-form').isVisible(), '#depo harus membuka chip DEPO ISL'); await p.context().close(); }
  { const { p } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', hash: '#isl', simpan: 'depo' }); cek(await p.locator('#login-form').isVisible(), '#isl harus menimpa pilihan tersimpan'); await p.context().close(); }
  { const { p } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', hash: '?pintu=depo&url=https://jahat.example/' }); cek(await p.locator('#login-form').isVisible() && p.url().startsWith('http://isl.test/'), 'parameter query tidak boleh mengganti chip atau mengalihkan'); await p.context().close(); }
  // kode salah bentuk dari server: tidak ada pengalihan; login ISL HUB tidak menyentuh DEPO
  { const { p, depo } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id', hash: '#depo', kode: 'pendek' });
    await p.fill('#dp-email', 'a@b.test'); await p.fill('#dp-password', 'x'); await p.click('#dp-submit'); await p.waitForTimeout(800);
    cek(p.url().startsWith('http://isl.test/') && await p.locator('#dp-error').isVisible(), 'kode tidak sah: tetap di portal dengan pesan galat'); await p.context().close(); }
  { const { p, depo } = await buka(browser, { hp: false, tema: 'terang', bahasa: 'id' });
    await p.fill('#email', 'karyawan@isl.test'); await p.fill('#password', 'rahasia-uji'); await p.click('#btn-submit'); await p.waitForTimeout(1200);
    cek(!depo.length, 'login ISL HUB tidak boleh menyentuh DEPO'); await p.context().close(); }
  await browser.close();
  if (gagal.length) { console.error('GAGAL uji portal login:\n- ' + gagal.join('\n- ')); process.exit(1); }
  console.log('Uji portal login lolos (HP/desktop, terang/gelap, ID/EN).');
})();
