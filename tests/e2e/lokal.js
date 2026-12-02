// Mode lokal (LOKAL=1): app di public/ + Firebase tiruan, akun admin (bukan master) seperti akun uji produksi. Tanpa LOKAL: produksi + login.
const path = require('path');
const LOKAL = !!process.env.LOKAL;
const BASE = LOKAL ? 'http://isl.test' : 'https://system-marketing-bd-isl-2026.web.app';
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const EMAIL_LOKAL = 'uji.admin@isl.test';

async function halaman(browser, opsi = {}, sebar = null) { // sebar(awal): tambah dokumen awal (data tiruan tidak dimuat ulang saat pindah rute)
  const ctx = await browser.newContext(opsi);
  await ctx.addInitScript(() => { try { localStorage.setItem('isl-bahasa', 'id'); } catch (e) {} }); // Chromium berlocale en-US: uji memakai bahasa id
  const p = await ctx.newPage();
  if (LOKAL) {
    const { pasang } = require('../audit/firebase-tiruan.js');
    const awal = JSON.parse(JSON.stringify(require('../audit/data-contoh.js').awal));
    awal.pengguna['u-uji.admin'] = { email: EMAIL_LOKAL, nama: 'Uji Admin', peran: 'admin', status: 'aktif' };
    if (sebar) sebar(awal);
    await pasang(p, PUBLIK, { email: EMAIL_LOKAL, nama: 'Uji Admin', awal });
  }
  return p;
}
async function masuk(p, email, pass) {
  if (LOKAL) { await p.goto(BASE + '/app.html#beranda', { waitUntil: 'load' }); await p.waitForTimeout(2500); return; }
  await p.goto(BASE + '/index.html', { waitUntil: 'load' });
  if (await p.isVisible('#portal-masuk')) await p.click('#portal-masuk');
  await p.fill('#email', email);
  await p.fill('#password', pass);
  await p.click('#btn-submit');
  await p.waitForURL(/app\.html/, { timeout: 45000 });
}
module.exports = { LOKAL, BASE, halaman, masuk };
