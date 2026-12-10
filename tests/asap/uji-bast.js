// Uji fokus BAST & inspeksi Tracking (PR1) di Firebase tiruan: daftar, formulir penuh, pratinjau 2 halaman, terbit, lembar Bagikan; HP 390 dan desktop 1280, terang dan gelap.
// Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-bast.js [--gambar=<folder>]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const GB = (process.argv.find((a) => a.startsWith('--gambar=')) || '').slice(9); if (GB) fs.mkdirSync(GB, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const hari = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const DATA = () => ({ ...JSON.parse(JSON.stringify(awal)), dj_armada: { a1: { kelompokId: 'k1', plat: 'B 9104 XY', jenisArmada: 'CDD', bak: 'Box', milik: 'Internal', aktif: true, kir: hari(100), stnk: hari(400), pajak: hari(100), servis: { odo: 9580 } } }, dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: [], adminKel: ['u-adm'] } }, dj_job: {} });
// akun Daily Job saja (peran dj, Ops Tracking): tanpa app-core, kop dari dok_kop/umum
const DATA_DJ = () => { const d = DATA(); d.pengguna = { ...d.pengguna, 'u-ops': { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu', username: 'ops', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' } }; d.dok_kop = { umum: { kop: { tagline: 'Kop Uji dok_kop', alamat: 'Jl. Uji No. 1', telp: '(021) 000', email: 'uji@isl.test', web: '', npwp: '' }, cap: null, logo: null } }; return d; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const tunggu = (p, ms = 300) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const luapan = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function buka(b, { tema, layar, dj }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light', permissions: ['geolocation'], geolocation: { latitude: -6.2, longitude: 106.8 } }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 200))); p.on('dialog', (d) => d.accept());
  await pasang(p, PUBLIK, dj ? { awal: DATA_DJ(), email: 'ops@dj.isl-hub.app', nama: 'Ops Satu' } : { awal: DATA(), email: 'codcodan1@gmail.com' });
  await p.addInitScript((t) => { try { localStorage.setItem('isl-tema', t); } catch (e) {} window.__FN = { djNomor: (d) => ({ nomor: 'ISL-' + d.jenis + '-2612-0001' }) }; window.open = () => null; }, tema === 'gelap' ? 'dark' : 'light');
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-hp, #dj-root .dk-tugas', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 800);
  return { c, p, galat };
}
const pilihFile = async (p, selektor) => { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), klik(p, selektor)]); await fc.setFiles({ name: 'f.png', mimeType: 'image/png', buffer: PNG }); await tunggu(p, 900); };

(async () => {
  const b = await chromium.launch();
  const kombinasi = [...['terang', 'gelap'].flatMap((tema) => ['hp', 'desktop'].map((layar) => ({ tema, layar }))), { tema: 'terang', layar: 'hp', dj: true }, { tema: 'terang', layar: 'desktop', dj: true }];
  for (const { tema, layar, dj } of kombinasi) {
    const id = `${dj ? 'dj-' : ''}${layar}-${tema}`, hp = layar === 'hp', { c, p, galat } = await buka(b, { tema, layar, dj }), ss = async (n, penuh = false) => { if (GB) await p.screenshot({ path: `${GB}/bast-${id}-${n}.png`, fullPage: penuh }); };
    try {
      cek(`${id}: pintu masuk BAST di Beranda`, await klik(p, '[data-dk="hook"][data-v="bast"]'));
      await p.waitForSelector('#bs-layar .bs-pad', { timeout: 5000 }); await tunggu(p, 500);
      cek(`${id}: daftar kosong tampil, shell tersembunyi`, /Belum ada dokumen/.test(await p.innerText('#bs-layar')) && !(await p.isVisible('.app-shell')));
      cek(`${id}: daftar tanpa luapan horizontal`, (await luapan(p)) <= 0, await luapan(p)); await ss('1-daftar');
      await klik(p, '[data-bs="baru"]'); await p.waitForSelector('.bs-np'); await tunggu(p, 300);
      await p.fill('.bs-np', 'B 9104 XY'); await p.dispatchEvent('.bs-np', 'change'); await tunggu(p, 300);
      cek(`${id}: nopol terdaftar dikenali Armada`, /Terdaftar di Armada/.test(await p.innerText('.bs-knd')));
      await p.fill('[data-b="pihak.nama"]', 'Pak Andi'); await p.fill('[data-b="odo"]', '9600'); await p.fill('[data-b="lok"]', 'Jl. Raya Cikarang No. 1');
      await p.selectOption('[data-b="bbm"]', { index: 3 });
      cek(`${id}: formulir tanpa luapan horizontal`, (await luapan(p)) <= 0, await luapan(p)); await ss('2-form-awal');
      for (let n = 0; n < 12 && (await klik(p, '[data-bs="area"][aria-expanded="false"]')); n++) await tunggu(p, 80);
      for (let n = 0; n < 12 && (await klik(p, '[data-bs="allb"]')); n++) await tunggu(p, 60);
      // satu item dirusak: wajib catatan dan foto
      await klik(p, '[data-bs="sel"][data-x$=",r"]'); await tunggu(p, 200);
      await ss('3-item-rusak');
      await p.fill('.bs-nb textarea', 'Penyok pintu kiri'); await pilihFile(p, '[data-bs="itfoto"]');
      const nBan = await p.evaluate(() => document.querySelectorAll('[data-bs="ban"]').length);
      for (let i = 0; i < nBan; i++) { await klik(p, `[data-bs="ban"][data-x="${i}"]`); await tunggu(p, 60); await klik(p, i === 1 ? '[data-bs="banv"][data-v="25"]' : '[data-bs="banv"][data-v="75"]'); await tunggu(p, 60); }
      await klik(p, '[data-bs="banok"]'); await tunggu(p, 100);
      for (const k of ['depan', 'kanan', 'belakang', 'kiri']) await pilihFile(p, `[data-bs="foto"][data-x="${k}"]`);
      if (await p.$('[data-bs="ttdw"]')) { // tanpa TTD profil: wakil perusahaan menandatangani di kanvas
        cek(`${id}: kotak TTD wakil bisa diketuk (tanpa TTD profil)`, true);
        await klik(p, '[data-bs="ttdw"]'); await p.waitForSelector('#bs-cv'); const bw = await p.locator('#bs-cv').boundingBox();
        await p.mouse.move(bw.x + 40, bw.y + 80); await p.mouse.down(); await p.mouse.move(bw.x + 110, bw.y + 30, { steps: 6 }); await p.mouse.move(bw.x + 190, bw.y + 130, { steps: 6 }); await p.mouse.up();
        await klik(p, '[data-bs="ttds"]'); await tunggu(p, 1000);
        cek(`${id}: TTD wakil tersimpan di draf`, await p.evaluate(() => !!document.querySelector('[data-bs="ttdw"] img')));
      }
      await klik(p, '[data-bs="ttdp"]'); await p.waitForSelector('#bs-cv'); const bb = await p.locator('#bs-cv').boundingBox();
      await p.mouse.move(bb.x + 30, bb.y + 90); await p.mouse.down(); await p.mouse.move(bb.x + 120, bb.y + 40, { steps: 6 }); await p.mouse.move(bb.x + 200, bb.y + 120, { steps: 6 }); await p.mouse.up(); await ss('4-ttd');
      await klik(p, '[data-bs="ttds"]'); await tunggu(p, 1200);
      await p.evaluate(() => window.scrollTo(0, 0)); await tunggu(p, 200); await ss('5-form-penuh', true);
      cek(`${id}: formulir terisi tanpa luapan`, (await luapan(p)) <= 0, await luapan(p));
      // pratinjau
      await klik(p, hp ? '.bs-bar [data-bs="pv"]' : '.bs-aksi-dt [data-bs="pv"]'); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 5000 }).catch(() => {}); await klik(p, '.mr-konfirm [data-x="ok"]');
      await p.waitForSelector('#bs-pv .bs-pvp', { timeout: 20000 }).catch(() => {}); await tunggu(p, 600);
      const halaman = await p.evaluate(() => document.querySelectorAll('#bs-pv .bs-pvp').length); cek(`${id}: pratinjau 2 halaman A4`, halaman === 2, halaman); await ss('6-pratinjau');
      if (dj) {
        const inf = await p.evaluate(() => ({ core: !!document.querySelector('script[src*="app-core"]'), inti: !!window.ISLDokInti, dok: !!window.__islDok, kop: (document.querySelector('#bs-pv .isl-kopA .tg') || {}).textContent || '' }));
        if (dj) cek(`${id}: pratinjau memuat TTD wakil kanvas`, await p.evaluate(() => !!document.querySelector('#bs-pv .bsd-tt > div:first-child img.ttd')));
        cek(`${id}: akun dj memakai dok-inti tanpa app-core, kop dari dok_kop`, !inf.core && inf.inti && inf.dok && inf.kop === 'Kop Uji dok_kop', JSON.stringify(inf));
      }
      await p.evaluate(() => { const c = document.getElementById('bs-pvc'); if (c) c.scrollTop = c.scrollHeight; }); await tunggu(p, 300); await ss('7-pratinjau-hal2');
      await klik(p, '[data-bs="pvx"]');
      // terbit
      await klik(p, hp ? '.bs-bar [data-bs="terbit"]' : '.bs-aksi-dt [data-bs="terbit"]'); await tunggu(p, 600);
      const msg = await p.evaluate(() => [...document.querySelectorAll('.mr-toast')].map((x) => x.innerText).join(' | '));
      if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
      await p.waitForSelector('#bagi-lapis', { timeout: 15000 }).catch(() => {}); await tunggu(p, 500);
      cek(`${id}: terbit -> lembar Bagikan muncul`, !!(await p.$('#bagi-lapis')), msg + ' || ' + await p.evaluate(() => [...document.querySelectorAll('.mr-toast')].map((x) => x.innerText).join(' | ')));
      const rek = await p.evaluate(() => Object.values(window.__FS.dj_dok || {})[0]); const bagi = await p.evaluate(() => Object.keys(window.__FS.dj_dok_bagi || {}));
      cek(`${id}: dj_dok terbit bernomor + pdf + token; dj_dok_bagi dibuat`, !!rek && rek.status === 'terbit' && /^ISL-BAST-/.test(rek.no) && !!rek.pdf && !!rek.token && bagi.includes(rek.token) && rek.token.length >= 20 && rek.token.length <= 40, JSON.stringify(rek && { s: rek.status, no: rek.no, pdf: rek.pdf, t: rek.token }));
      cek(`${id}: kendaraan terdaftar tidak ditambah ganda`, (await p.evaluate(() => Object.keys(window.__FS.dj_armada).length)) === 1);
      await ss('8-bagikan'); cek(`${id}: tautan pendek /b/<token>`, /\/b\/[\w-]{20,40}$/.test(await p.evaluate(() => (document.querySelector('.bagi-url code') || {}).textContent || '')));
      await klik(p, '[data-bg="x"]'); await tunggu(p, 200); await ss('9-setelah-terbit');
      cek(`${id}: bilah aksi setelah terbit`, /BAST baru/.test(await p.innerText(hp ? '.bs-bar' : '.bs-aksi-dt')) && /Bagikan/.test(await p.innerText(hp ? '.bs-bar' : '.bs-aksi-dt')));
      await klik(p, '[data-bs="kembali"]'); await tunggu(p, 500);
      cek(`${id}: daftar memuat dokumen terbit`, /Bagikan & cetak/.test(await p.innerText('#bs-layar')) && (await p.$$('.bs-kd')).length === 1); await ss('10-daftar-isi');
      cek(`${id}: daftar tanpa luapan`, (await luapan(p)) <= 0);
      await klik(p, '[data-bs="kembali"]'); await tunggu(p, 300);
      cek(`${id}: kembali ke Tracking`, !(await p.$('#bs-layar')) && (await p.isVisible('.app-shell')));
    } catch (err) { cek(`${id}: alur`, false, String(err.message).slice(0, 300)); }
    cek(`${id}: tanpa galat halaman`, galat.length === 0, galat.join(' ; ')); await c.close();
  }
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
