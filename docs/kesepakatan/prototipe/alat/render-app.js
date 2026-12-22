// Render quotation satu lini di aplikasi (harness uji-semua-lini, alur sama dengan pratinjau: renderDok + tungguGambar) lalu simpan tiap lembar A4 sebagai PNG.
// Pakai: NODE_PATH=/opt/node22/lib/node_modules node render-app.js <liniKey> <isi.js> <awalanKeluaran> [en]
// <isi.js> berisi badan fungsi (e, s) => { ... } yang mengisi quotation `e`; `s` = e.formLini.s (state form lini). Contoh trailer: s.rows[0] = [{g:'g1', rute:'Karawang', h20:2400000, h40:2900000, bnt:'', hd:'tronton', ket:''}].
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const R = path.join(__dirname, '..', '..', '..', '..', 'public') + path.sep;
(async () => {
  const [, , lini, isi, out, en] = process.argv; const fn = fs.readFileSync(isi, 'utf8');
  const browser = await chromium.launch(); const p = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  const err = []; p.on('pageerror', e => err.push(e.message));
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${[...fs.readFileSync(R + 'app.html', 'utf8').matchAll(/href="css\/([\w-]+)\.css/g)].map(x => x[1]).map(f => fs.readFileSync(R + 'css/' + f + '.css', 'utf8')).join('')}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
  await p.evaluate(() => {
    const profil = { uid: 'u', email: 'm@isl.test', peran: 'master', status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => {};
    window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: 'master', hariIni: () => '2026-12-12', tulis: async (k, v) => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {} };
    window.__islMR = { tarif: [], vendor: [], lini: [], satuan: [], ref: {}, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Sinar Makmur Abadi', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jl. Raya Cakung Cilincing No. 12, Jakarta Utara' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
  });
  await p.addScriptTag({ content: fs.readFileSync(R + 'vendor/docx.iife.js', 'utf8') });
  for (const f of ['js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(500);
  const n = await p.evaluate(async ([lini, fn, en]) => {
    window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, lini);
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi Santoso'; e.berlakuSampai = '2026-12-31'; if (en) e.bahasa = 'en';
    new Function('e', 's', fn)(e, e.formLini.s); window.ISLFL.sinkron(e);
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]);
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 });
    h.host.style.cssText = 'position:absolute;left:0;top:0;z-index:99999;background:#fff'; await window.ISLDokInti.tungguGambar(h.host); return h.pages.length;
  }, [lini, fn, !!en]);
  const pgs = await p.$$('.isl-page'); for (let i = 0; i < pgs.length; i++) await pgs[i].screenshot({ path: `${out}-${i + 1}.png` });
  console.log('halaman', n, err.join('|') || 'tanpa galat JS'); await browser.close();
})();
