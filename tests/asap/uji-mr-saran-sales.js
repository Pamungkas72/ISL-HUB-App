// Uji saran harga Master Rute untuk sales: master menghitung Daftar harga -> mr_harga_jual ditulis; sales membuka quotation Distribusi dan melihat saran dari mr_harga_jual. Stale = lebih dari 365 hari.
// Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-saran-sales.js [hp|desktop]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const wil = JSON.parse(require('fs').readFileSync(PUBLIK + 'data/wilayah-kabkota.json', 'utf8'));
const KODE = wil.find(w => w.nama === 'Kota Semarang').kode, KODE2 = wil.find(w => w.nama === 'Kota Surakarta').kode, kk = k => k.replace(/\./g, '_');
const data = { ...awal,
  profil_fasilitas: { pf1: { nama: 'Depo Cikarang', jenis: 'depo', status: 'tersedia', koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, fotos: [], lampiran: [], fasilitas: {} } },
  uj_pengaturan: { umum: { solar: 6800, rasio: {}, insentifArmada: { cdd: 200000 }, komponen: [{ nama: 'Mel', satuan: 'rit', nilai: 100000 }, { nama: 'Makan', satuan: 'hari', nilai: 75000 }], dicekSolar: new Date().toISOString().slice(0, 10), dicekKapal: new Date().toISOString().slice(0, 10) } } };
const BIAYA = ['solar', 'tol', 'modal', 'cost', 'mel', 'uangJalan'];
const baru = async (browser, email, awalData) => {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message));
  await pasang(p, PUBLIK, { email, awal: awalData });
  await p.addInitScript(() => { window.__FN = { hitungJarakMR: d => ({ hasil: d.tujuan.map(t => ({ kode: t.kode, jarakKm: 425, tolPerGol: { I: 100000 }, tolPerArmada: { bv: 100000, cde: 100000, cdd: 150000, fu: 150000, tr: 200000, te: 250000, tt: 250000 }, sumberTol: 'tabel', tolPerkiraan: false, penyeberangan: [], sumber: 'google' })) }) }; });
  return { p, err };
};
(async () => {
  const browser = await chromium.launch();
  // 1. master menghitung Daftar harga
  const M = await baru(browser, 'codcodan1@gmail.com', data), p = M.p, w = ms => p.waitForTimeout(ms);
  const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  await p.goto('http://isl.test/app.html#master-rate'); await w(2500);
  await klik('[data-aksi="tab"][data-v="uj"]'); await w(1500); await klik('[data-aksi="uj-sub"][data-v="harga"]'); await w(1500);
  await p.evaluate(() => { const i = document.querySelector('input[data-mrh="zona"][data-v="Jawa Tengah & DIY"]'); if (i && !i.checked) i.click(); }); await w(2500);
  await p.fill('input[data-mrh="cari"]', 'Kota Semarang'); await w(2500);
  const doc1 = await p.evaluate(() => Object.values((window.__FS || {}).mr_harga_jual || {})[0]);
  const e1 = doc1 && doc1.h && doc1.h[kk(KODE)];
  cek(doc1 && doc1.n && doc1.n[0] === 'Depo Cikarang', 'mr_harga_jual belum ditulis master: ' + JSON.stringify(doc1).slice(0, 200));
  cek(e1 && e1.cdd === 2015000 && e1.t > 0, 'entri Kota Semarang CDD harus 2.015.000: ' + JSON.stringify(e1));
  cek(e1 && Object.keys(e1).every(k => /^(bv|cde|cdd|fu|tr|te|tt|t)$/.test(k)) && !BIAYA.some(b => JSON.stringify(doc1).includes(`"${b}"`)), 'dokumen harga jual memuat data biaya');
  const t1 = e1 && e1.t;
  await p.evaluate(({ kode }) => { const i = document.querySelector(`input[data-mrh-h="${kode}|cdd"]`); i.value = '2.100.000'; i.dispatchEvent(new Event('change', { bubbles: true })); }, { kode: KODE }); await w(1500);
  const e2 = await p.evaluate(k => ((Object.values((window.__FS || {}).mr_harga_jual || {})[0] || {}).h || {})[k], kk(KODE));
  cek(e2 && e2.cdd === 2100000 && e2.t >= t1, 'harga manual harus ikut tertulis ke mr_harga_jual: ' + JSON.stringify(e2));
  const e3 = e2 && e2.fu, tAwal = e2 && e2.t;
  cek(!M.err.length, 'galat master: ' + M.err.join('|').slice(0, 300));
  const doc = await p.evaluate(() => JSON.parse(JSON.stringify(Object.values(window.__FS.mr_harga_jual)[0])));
  await M.p.context().close();

  // 2. sales membuka quotation Distribusi: data hanya mr_harga_jual (tanpa mr_harga, uj_pengaturan, mr_penyeberangan)
  const hari = 864e5, now = Date.now(), v = e => ({ ...e });
  const jual = { depo_cikarang: { n: doc.n, h: { [kk(KODE)]: { ...doc.h[kk(KODE)], t: now - 60 * hari }, [kk(KODE2)]: { ...doc.h[kk(KODE)], cdd: 1777000, t: now - 400 * hari } } } };
  const dataSales = { ...awal, profil_fasilitas: data.profil_fasilitas, mr_harga_jual: jual, pengguna: { ...awal.pengguna, 'u-sales': { email: 'sales@isl.test', nama: 'Sales', peran: 'sales', status: 'aktif' } } };
  const S = await baru(browser, 'sales@isl.test', dataSales), q = S.p;
  await q.goto('http://isl.test/app.html#quotation'); await q.waitForTimeout(2500);
  await q.evaluate(() => { window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); e.customerNama = 'PT Uji'; e.customerId = 'c1'; e.judul = 'Uji'; window.__qt.gambar(); });
  await q.waitForTimeout(500);
  const isi = (tujuan) => q.evaluate(t => { const i = document.querySelector('[data-fl$=".tujuan"]'); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); }, tujuan);
  const baris = async (tujuan) => { const st = await q.evaluate(() => window.__qt._Q.edit.formLini.s); const r = st.bodies.boxdry.rows[0]; await q.evaluate(({ t }) => { const e = window.__qt._Q.edit.formLini.s.bodies.boxdry.rows[0]; e.asal = 'Depo Cikarang'; e.tujuan = t; window.__qt.gambar(); }, { t: tujuan }); await q.waitForTimeout(1200); return q.evaluate(() => ({ ph: [...document.querySelectorAll('.fl-dsb__r.sel .fl-dsb__c input.fl-n, .fl-dsb__r .fl-dsb__c input.fl-n')].map(i => i.placeholder), tag: [...document.querySelectorAll('.fl-usang')].map(x => ({ t: x.textContent, ttl: x.title })), luap: document.documentElement.scrollWidth > innerWidth + 1 })); };
  let a = await baris('Kota Semarang');
  cek(a.ph.includes('2.100.000'), 'sales tidak melihat saran Kota Semarang CDD 2.100.000 (harga manual): ' + JSON.stringify(a.ph));
  cek(!a.tag.length, 'harga 60 hari tidak boleh bertanda usang: ' + JSON.stringify(a.tag));
  a = await baris('Kota Surakarta');
  cek(a.ph.includes('1.777.000'), 'saran Kota Surakarta tidak tampil: ' + JSON.stringify(a.ph));
  cek(a.tag.length > 0 && a.tag.every(x => x.t === 'perlu diperbarui' && /^Harga dihitung \d{4}-\d\d-\d\d$/.test(x.ttl)), 'tanda usang (>365 hari) salah: ' + JSON.stringify(a.tag));
  cek(!a.luap, 'overflow horizontal di form sales');
  const bocor = await q.evaluate(() => Object.keys(window.ISLMasterRute || {}).concat(Object.keys(window.__FS || {})).filter(k => /^mr_harga$|^uj_pengaturan$/.test(k)));
  cek(!bocor.length, 'sales tidak boleh memuat data biaya ke memori: ' + bocor);
  cek(!S.err.length, 'galat sales: ' + S.err.join('|').slice(0, 300));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-saran-sales [${LAYAR}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
