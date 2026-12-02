// Uji animasi indikator persen (js/animasi-progres.js): nilai awal di bawah akhir, nilai akhir persis sama dengan tanpa animasi, di HP dan desktop.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-animasi-progres.js
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };

// Nilai indikator: lebar inline, --p, dan teks pembungkusnya.
const BACA = `(sel) => { const e = [...document.querySelectorAll(sel)].find(x => x.getBoundingClientRect().width > 0); if (!e) return null; return { w: e.style.width, p: e.style.getPropertyValue('--p'), t: (e.closest('.mr-m-vr__b,.mr-pf-skor,.cu-mini') || e).textContent.trim() }; }`;

// Buka halaman/tab lalu rekam nilai ~100 ms setelah indikator muncul dan setelah 1200 ms.
async function rekam(p, hash, klik, ind) {
  await p.goto('http://isl.test/app.html#beranda'); await p.waitForTimeout(2000);
  if (hash) { await p.evaluate(h => { location.hash = '#' + h; }, hash); await p.waitForTimeout(1200); }
  return p.evaluate(async ({ klik, ind, BACA }) => {
    const baca = eval(BACA), tunggu = ms => new Promise(r => setTimeout(r, ms));
    if (klik && klik[0] === '[') document.querySelector(klik).click(); else if (klik) location.hash = klik;
    for (let i = 0; i < 200 && !baca(ind); i++) await tunggu(10);
    await tunggu(100); const awal = baca(ind); await tunggu(1200); return { awal, akhir: baca(ind) };
  }, { klik, ind, BACA });
}

(async () => {
  const b = await chromium.launch();
  for (const [layar, vp, hp] of [['HP', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
    const ADEGAN = [
      ['Master Rate › Vendor', 'master-rate', '[data-aksi="tab"][data-v="vendor"]', hp ? '.mr-m-bar > i' : '.mr-pf-skor__bar > i, .mr-m-bar > i'],
      ['Customer (kelengkapan)', null, '#customer', '.cu-mini, .mr-pf-skor__bar > i'],
    ];
    for (const [nama, hash, klik, ind] of ADEGAN) {
      const hasil = {};
      for (const uji of [true, false]) {
        const ctx = await b.newContext({ viewport: vp, isMobile: hp, hasTouch: hp }), p = await ctx.newPage();
        await pasang(p, PUBLIK, { awal });
        await p.addInitScript(u => { window.__animasiUji = u; }, uji);
        hasil[uji] = await rekam(p, hash, klik, ind).catch(e => ({ galat: e.message })); await ctx.close();
      }
      const A = hasil[true], K = hasil[false], tag = `${layar} ${nama}`;
      if (!A.akhir || !K.akhir) { cek(`${tag}: indikator ditemukan`, false, JSON.stringify({ A, K }).slice(0, 200)); continue; }
      const nilai = x => parseFloat(x.w || x.p) || 0;
      cek(`${tag}: nilai awal < akhir (${A.awal.w || A.awal.p} → ${A.akhir.w || A.akhir.p})`, nilai(A.awal) < nilai(A.akhir) || nilai(A.akhir) === 0);
      cek(`${tag}: nilai akhir persis sama tanpa animasi`, A.akhir.w === K.akhir.w && A.akhir.p === K.akhir.p && A.akhir.t === K.akhir.t, JSON.stringify({ A: A.akhir, K: K.akhir }));
      cek(`${tag}: tanpa animasi nilai langsung penuh`, K.awal.w === K.akhir.w && K.awal.p === K.akhir.p);
    }
  }
  await b.close();
  console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus'); process.exit(gagal ? 1 : 0);
})();
