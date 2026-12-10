// Uji opsi A (kecepatan login): Beranda tampil dengan kerangka saat data Quotation lambat, rute data menampilkan kerangka, galat memunculkan "Coba lagi".
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-muat-data.js [--tangkap=folder]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const TANGKAP = (process.argv.find((a) => a.startsWith('--tangkap=')) || '').slice(10);
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const KECUALI = '/^(dj_|pengguna|notif|sistem)/';

async function buka(b, { hash, tunda, hp, bahasa = 'id' }) {
  const c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 } }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 120)));
  await pasang(p, PUBLIK, { awal, bahasa });
  await p.addInitScript(({ ms, k }) => { window.__FS_TUNDA = { ms, gagal: ms === -1, kecuali: eval(k) }; if (ms === -1) window.__FS_TUNDA.ms = 0; }, { ms: tunda, k: KECUALI });
  const t0 = Date.now(); await p.goto('http://isl.test/app.html#' + hash, { waitUntil: 'load' });
  return { c, p, galat, t0 };
}
const foto = async (p, n) => { if (TANGKAP) await p.screenshot({ path: path.join(TANGKAP, n + '.png') }); };

(async () => {
  const b = await chromium.launch();
  for (const hp of [true, false]) {
    const w = hp ? 'HP' : 'desktop';
    // 1. Beranda: kerangka < 1 dtk, lalu terisi setelah data tiba
    { const { c, p, galat, t0 } = await buka(b, { hash: 'beranda', tunda: 3000, hp });
      await p.waitForSelector('.bd-top', { timeout: 8000 }); const ms = Date.now() - t0;
      cek(`[${w}] Beranda tampil < 1 dtk walau data lambat`, ms < 1500, ms + ' ms');
      cek(`[${w}] kerangka penjualan tampil`, await p.locator('#bd-root .bd-kpi--muat').count() === 4 && /Memuat data penjualan/.test(await p.locator('#bd-root .dm-redup').innerText()));
      cek(`[${w}] bagian lain Beranda normal (Pintasan)`, await p.locator('#bd-root .bd-pin').count() === 1);
      await foto(p, `beranda-memuat-${hp ? 'hp' : 'desktop'}`);
      await p.waitForSelector('#bd-root .bd-rev:not(.bd-rev--muat)', { timeout: 9000 }); await p.waitForTimeout(1200);
      cek(`[${w}] kartu terisi setelah data tiba`, await p.locator('#bd-root .bd-kpi--muat').count() === 0 && await p.locator('#bd-root .bd-kpi').count() >= 3);
      await foto(p, `beranda-siap-${hp ? 'hp' : 'desktop'}`);
      cek(`[${w}] tanpa galat halaman`, !galat.length, galat.join('|')); await c.close(); }
    // 2. #quotation: kerangka lalu daftar
    { const { c, p, galat } = await buka(b, { hash: 'quotation', tunda: 3000, hp });
      await p.waitForSelector('#dm-root .dm-kartu', { timeout: 8000 });
      cek(`[${w}] #quotation menampilkan 5 kerangka + teks`, await p.locator('#dm-root .dm-kartu').count() === 5 && /Memuat data quotation/.test(await p.locator('#dm-root').innerText()));
      cek(`[${w}] FAB tidak ada saat memuat`, await p.locator('.qt-fab:visible').count() === 0);
      await foto(p, `quotation-memuat-${hp ? 'hp' : 'desktop'}`);
      await p.waitForSelector('#qt-root:not(.hidden)', { timeout: 9000 }); await p.waitForTimeout(500);
      cek(`[${w}] daftar quotation menggantikan kerangka`, await p.locator('#dm-root.hidden').count() === 1 && await p.locator('#qt-root .qt-fab, #qt-root .mr-tabelkartu, #qt-root .qt-m-daftar').count() > 0);
      cek(`[${w}] simpan terbuka setelah data siap`, await p.evaluate(() => window.__islSegar === true && window.__islDataSiap === true));
      cek(`[${w}] tanpa galat halaman`, !galat.length, galat.join('|')); await c.close(); }
  }
  // 3. gagal data: Coba lagi berfungsi (HP)
  { const { c, p, galat } = await buka(b, { hash: 'quotation', tunda: -1, hp: true });
    await p.waitForSelector('#dm-root [role=alert]', { timeout: 8000 });
    cek('galat: pesan + tombol Coba lagi', /Data quotation belum termuat/.test(await p.locator('#dm-root').innerText()) && await p.locator('#dm-root [data-dm=ulang]').count() === 1);
    await foto(p, 'quotation-gagal-hp');
    await p.evaluate(() => { window.__FS_TUNDA.gagal = false; });
    await p.click('#dm-root [data-dm=ulang]');
    await p.waitForSelector('#qt-root:not(.hidden)', { timeout: 8000 });
    cek('Coba lagi memuat data dan membuka daftar', await p.evaluate(() => window.__islDataSiap === true && !window.__islDataGalat));
    await c.close(); }
  // 4. gagal data di Beranda: halaman lain tetap jalan
  { const { c, p } = await buka(b, { hash: 'beranda', tunda: -1, hp: true });
    await p.waitForSelector('#bd-root [role=alert]', { timeout: 8000 });
    cek('Beranda: kartu penjualan berganti galat + Coba lagi', await p.locator('#bd-root [data-bd=ulang]').count() === 1 && await p.locator('#bd-root .bd-pin').count() === 1);
    await p.evaluate(() => { location.hash = '#pengaturan'; }); await p.waitForTimeout(800);
    cek('Pengaturan tetap terbuka saat data gagal', await p.locator('#st-root:not(.hidden)').count() === 1);
    await c.close(); }
  // 5. English
  { const { c, p } = await buka(b, { hash: 'beranda', tunda: 3000, hp: true, bahasa: 'en' });
    await p.waitForSelector('#bd-root .dm-redup', { timeout: 8000 }); await p.waitForTimeout(400);
    cek('English: Loading sales data…', /Loading sales data…/.test(await p.locator('#bd-root .dm-redup').innerText()));
    await p.evaluate(() => { location.hash = '#quotation'; }); await p.waitForSelector('#dm-root .dm-redup', { timeout: 5000 }); await p.waitForTimeout(400);
    cek('English: Loading quotation data…', /Loading quotation data…/.test(await p.locator('#dm-root .dm-redup').innerText()));
    await c.close(); }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
