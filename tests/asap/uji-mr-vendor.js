// Uji Master Rute > Tarif vendor (Firebase tiruan, aplikasi asli). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-vendor.js [hp|desktop]
// Data mr_tarif_vendor disuntik di sini (bukan data-contoh). Alur: tab hanya master, kartu vendor + WA + Lengkapi kontak, Perlu cek (bukan kenaikan, konfirmasi), Petakan, riwayat, filter, tanpa overflow.
const { chromium } = require('playwright');
const { klikMR } = require('./bantu-mr.js');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const hr = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const BKS = '32.16', BDG = '32.73', SMG = '33.74';
const dasar = { vendor: 'Cakrawala Trans', vendorNorm: 'cakrawalatrans', asalTeks: 'Cikarang', asalKode: BKS, tujuanTeks: 'Bandung', tujuanKode: BDG, unit: 'cdd', cost: 2150000, tgl: hr(-5), noDo: 'DO-1', customer: 'PT Maju', divisi: 'distribusi', bayar: 'top', status: 'ok', naik: null };
const rec = (id, o) => [id, { ...dasar, jobId: id, ...o }];
const tv = Object.fromEntries([
  rec('j1', {}), rec('j2', { cost: 2250000, tgl: hr(-2) }),
  rec('j3', { tujuanTeks: 'Semarang', tujuanKode: SMG, cost: 4300000, status: 'perlu-cek', naik: { lama: 4150000, selisih: 150000, persen: 3.6 } }),
  rec('j7', { unit: 'fu', cost: 3500000, tgl: hr(-1), noDo: 'DO-7', status: 'perlu-cek', naik: { lama: 3300000, selisih: 200000, persen: 6.1 } }),
  rec('j6', { cost: 9999999, status: 'dikecualikan', alasan: 'Salah input' }),
  rec('j4', { vendor: 'Lancar Putra', vendorNorm: 'lancarputra', cost: 2300000, bayar: 'cash' }),
  rec('j5', { vendor: 'Lancar Putra', vendorNorm: 'lancarputra', tujuanTeks: 'Smrg', tujuanKode: null, unit: 'tr', cost: 8700000, bayar: 'cash' }),
]);
const vendor = { ...awal.vendor, v2: { ...awal.vendor.v2, pic: [{ nama: 'Budi Santoso', telepon: '0812-3456-7801' }], topPerLini: { trucking_trailer: 30 } }, v3: { nama: 'Lancar Putra', namaLengkap: 'CV Lancar Putra', aktif: true, liniBisnis: ['trucking_trailer'], pic: [] } };
const data = { ...awal, vendor, mr_tarif_vendor: tv, mr_tarif_vendor_ok: {}, mr_peta_kota: {} };

const baru = async (browser, email, d) => {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { email, awal: d }); return { p, err };
};
(async () => {
  const browser = await chromium.launch();
  const { p, err } = await baru(browser, 'codcodan1@gmail.com', data), w = ms => p.waitForTimeout(ms);
  const klik = s => klikMR(p, s);
  const isi = (s, v) => p.evaluate(({ s, v }) => { const i = document.querySelector(s); if (!i) throw new Error('tidak ada ' + s); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, { s, v });
  const n = s => p.evaluate(q => document.querySelectorAll(q).length, s);
  const teks = s => p.evaluate(q => (document.querySelector(q) || {}).textContent || '', s);
  const FS = k => p.evaluate(k => (window.__FS || {})[k] || {}, k);
  const luap = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await p.goto('http://isl.test/app.html#master-rate'); await w(2500);
  cek(await klik('[data-aksi="tab"][data-v="uj"]'), 'tab Master Rute tidak ada untuk master'); await w(900);
  if (hp) { await klik('[data-aksi="m-pilih-uj"]'); await w(500); }
  cek(await n('[data-aksi="uj-sub"][data-v="vendor"]') === 1, 'sub-tab Tarif vendor tidak ada'); await klik('[data-aksi="uj-sub"][data-v="vendor"]'); await w(1500);

  // kartu: 2 vendor, dikecualikan tidak dihitung, WA dan Lengkapi kontak
  cek(await n('.tv-kartu') === 2, 'harus ada 2 kartu vendor: ' + await n('.tv-kartu'));
  const ct = await p.evaluate(() => { const k = [...document.querySelectorAll('.tv-kartu')].find(e => /Cakrawala/.test(e.textContent)); return k ? { t: k.textContent, wa: (k.querySelector('.tv-wa') || {}).href } : null; });
  cek(ct && ct.wa === 'https://wa.me/6281234567801', 'link WA salah: ' + (ct && ct.wa)); cek(ct && /TOP 30 hari/.test(ct.t), 'badge TOP 30 hari tidak ada'); cek(ct && !/9\.999\.999|9,99 jt/.test(ct.t), 'pengiriman dikecualikan ikut dihitung');
  cek(await p.evaluate(() => { const k = [...document.querySelectorAll('.tv-kartu')].find(e => /Lancar/.test(e.textContent)); return !!k && /Kontak kosong/.test(k.textContent) && !!k.querySelector('[data-aksi="vendor-edit"][data-k="v3"]'); }), 'Lengkapi kontak untuk Lancar Putra tidak ada');
  cek(await n('[data-tv-cek-id]') === 2, 'panel Perlu cek harus 2 item'); cek(await n('[data-tv-belum] [data-aksi="uj-v-petakan"]') === 1, 'Rute belum dikenali harus 1');
  cek(!await luap(), 'overflow horizontal di Tarif vendor');

  // filter
  await klik('[data-aksi="uj-v-cekchip"]'); await w(300); cek(await n('.tv-kartu') === 1, 'chip Perlu cek harus menyisakan 1 vendor'); await klik('[data-aksi="uj-v-cekchip"]'); await w(300);
  await isi('#tv-cari', 'lancar'); await w(400); cek(await n('.tv-kartu') === 1, 'cari lancar harus 1 kartu'); await isi('#tv-cari', 'zzz'); await w(400); cek(await n('.tv-kartu') === 0 && /Tidak ada tarif yang cocok/.test(await teks('.tv')), 'keadaan kosong hasil cari tidak tampil');
  await klik('[data-aksi="uj-v-reset"]'); await w(400); cek(await n('.tv-kartu') === 2, 'reset filter gagal');

  // riwayat
  await klik('[data-aksi="uj-v-detail"][data-k="v2"]'); await w(500);
  cek(await n('.mr-panel--tv .tv-det') === 3, 'panel riwayat Cakrawala harus 3 rute: ' + await n('.mr-panel--tv .tv-det')); cek(await n('.mr-panel--tv .tv-h.is-kecuali') === 1, 'riwayat harus menandai 1 pengiriman dikecualikan');
  cek(!await luap(), 'overflow di panel riwayat'); await klik('[data-aksi="tutup-layer"]'); await w(300);

  // bukan kenaikan (j7) lalu konfirmasi (j3)
  await klik('[data-aksi="uj-v-tolak"][data-k="j7"]'); await w(400); await p.selectOption('#tv-alasan', 'Biaya tambahan sekali'); await isi('#tv-catatan', 'inap driver'); await klik('#tv-tolak-simpan'); await w(800);
  let t = await FS('mr_tarif_vendor'); cek(t.j7.status === 'dikecualikan' && t.j7.alasan === 'Biaya tambahan sekali: inap driver' && t.j7.dicekPada && t.j7.dicekOleh && !/@/.test(t.j7.dicekOleh), 'bukan kenaikan salah: ' + JSON.stringify(t.j7));
  cek(await n('[data-tv-cek-id]') === 1, 'Perlu cek harus tinggal 1');
  await klik('[data-aksi="uj-v-konfirmasi"][data-k="j3"]'); await w(800);
  t = await FS('mr_tarif_vendor'); const ok = await FS('mr_tarif_vendor_ok');
  cek(t.j3.status === 'ok' && t.j3.dicekOleh && !/@/.test(t.j3.dicekOleh), 'konfirmasi: status/dicekOleh salah'); const o = ok[`cakrawalatrans__${BKS}__${SMG}__cdd`];
  cek(o && o.cost === 4300000 && o.jobId === 'j3' && o.tgl, 'tarif terkonfirmasi salah: ' + JSON.stringify(ok));
  cek(await n('[data-tv-cek]') === 0, 'panel Perlu cek harus hilang setelah semua diperiksa');

  // petakan
  await klik('[data-aksi="uj-v-petakan"]'); await w(400); await isi('#tv-pt-cari', 'Kota Semarang'); await w(300); cek(!(await p.evaluate(() => document.querySelector('#tv-pt-simpan').disabled === false)), 'Simpan harus nonaktif sebelum memilih');
  await klik(`.tv-pt__o[data-kode="${SMG}"]`); await w(200); await klik('#tv-pt-simpan'); await w(800);
  const peta = await FS('mr_peta_kota'); t = await FS('mr_tarif_vendor'); cek(peta.smrg && peta.smrg && peta.smrg.kode === SMG && t.j5.tujuanKode === SMG, 'pemetaan salah: ' + JSON.stringify(peta));
  { const o5 = (await FS('mr_tarif_vendor_ok'))[`lancarputra__${BKS}__${SMG}__tr`]; cek(o5 && o5.cost === 8700000 && o5.jobId === 'j5', 'Petakan harus mengisi tarif terkonfirmasi awal dari catatan terbaru: ' + JSON.stringify(o5)); }
  cek(await n('[data-tv-belum]') === 0, 'Rute belum dikenali harus hilang'); cek(!await luap(), 'overflow setelah aksi');
  cek(!err.length, 'galat konsol: ' + err.join(' | ').slice(0, 400));
  await p.context().close();

  // pengaman salah ketik: pencilan (Konfirmasi membuat tarif terkonfirmasi) + Kecualikan/Pakai lagi di riwayat (dasar tarif dihitung ulang)
  { const KOK = `cakrawalatrans__${BKS}__${BDG}__cdd`, data2 = { ...data, mr_tarif_vendor: { ...tv, ...Object.fromEntries([rec('j8', { unit: 'cde', cost: 9000000, noDo: 'DO-8', status: 'perlu-cek', pencilan: { median: 3000000, rasio: 3 } })]) }, mr_tarif_vendor_ok: { [KOK]: { cost: 2250000, tgl: hr(-2), jobId: 'j2', rute: `${BKS}__${BDG}__cdd` } } };
    const Q = await baru(browser, 'codcodan1@gmail.com', data2), q = Q.p, wq = ms => q.waitForTimeout(ms), kq = s => q.evaluate(x => { const e = document.querySelector(x); if (e) e.click(); return !!e; }, s), nq = s => q.evaluate(x => document.querySelectorAll(x).length, s), fq = k => q.evaluate(k => (window.__FS || {})[k] || {}, k);
    await q.goto('http://isl.test/app.html#master-rate/tarif-vendor'); await wq(3000);
    cek(await q.evaluate(() => { const e = document.querySelector('[data-tv-cek-id="j8"]'); return !!e && /jauh di atas median vendor lain \(Rp\s?3\.000\.000\)/.test(e.textContent) && /Konfirmasi tarif/.test(e.textContent); }), 'item pencilan j8 tidak tampil dengan teks median');
    await kq('[data-aksi="uj-v-konfirmasi"][data-k="j8"]'); await wq(800); let ok = await fq('mr_tarif_vendor_ok'), tt = await fq('mr_tarif_vendor');
    cek(tt.j8.status === 'ok' && ok[`cakrawalatrans__${BKS}__${BDG}__cde`] && ok[`cakrawalatrans__${BKS}__${BDG}__cde`].cost === 9000000 && ok[`cakrawalatrans__${BKS}__${BDG}__cde`].rute === `${BKS}__${BDG}__cde`, 'Konfirmasi pencilan harus membuat tarif terkonfirmasi dengan rute: ' + JSON.stringify(ok));
    await kq('[data-aksi="uj-v-detail"][data-k="v2"]'); await wq(500);
    cek(await nq('.mr-panel--tv [data-aksi="uj-v-kecuali"]') >= 3 && await nq('.mr-panel--tv [data-aksi="uj-v-pakai"]') === 1, 'riwayat: tombol Kecualikan/Pakai lagi tidak sesuai');
    cek(await q.evaluate(() => { const e = document.querySelector('.tv-h.is-kecuali'); return !!e && /Salah input/.test(e.textContent); }), 'baris dikecualikan harus menampilkan alasan');
    const kecuali = async (id, alasan) => { await kq(`.mr-panel--tv [data-aksi="uj-v-kecuali"][data-k="${id}"]`); await wq(400); await q.selectOption('#tv-alasan', alasan); await kq('#tv-tolak-simpan'); await wq(800); };
    await kecuali('j2', 'Salah input'); tt = await fq('mr_tarif_vendor'); ok = await fq('mr_tarif_vendor_ok');
    cek(tt.j2.status === 'dikecualikan' && tt.j2.alasan === 'Salah input' && tt.j2.dicekOleh && tt.j2.dicekPada, 'Kecualikan: status/alasan salah: ' + JSON.stringify(tt.j2));
    cek(ok[KOK].jobId === 'j1' && ok[KOK].cost === 2150000, 'dasar tarif harus dihitung ulang ke j1: ' + JSON.stringify(ok[KOK]));
    cek(await nq('.mr-panel--tv .tv-det') >= 3 && await nq('.mr-panel--tv') === 1, 'panel riwayat harus kembali setelah Kecualikan');
    await kq('.mr-panel--tv [data-aksi="uj-v-pakai"][data-k="j2"]'); await wq(800); tt = await fq('mr_tarif_vendor'); ok = await fq('mr_tarif_vendor_ok');
    cek(tt.j2.status === 'ok' && !tt.j2.alasan && ok[KOK].jobId === 'j1', 'Pakai lagi: status ok dan dasar tidak berubah: ' + JSON.stringify(tt.j2));
    await kecuali('j2', 'Lainnya'); await kecuali('j1', 'Salah input'); ok = await fq('mr_tarif_vendor_ok');
    cek(ok[KOK].jobId === 'j1' && ok[KOK].cost === 2150000, 'tanpa pengiriman sah lain, dasar dibiarkan: ' + JSON.stringify(ok[KOK]));
    cek(!await q.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'overflow di riwayat setelah Kecualikan'); cek(!Q.err.length, 'galat konsol pengaman: ' + Q.err.join(' | ').slice(0, 300)); await q.context().close(); }
  // tautan notifikasi langsung ke Tarif vendor > Perlu cek
  const H = await baru(browser, 'codcodan1@gmail.com', data); await H.p.goto('http://isl.test/app.html#master-rate/tarif-vendor'); await H.p.waitForTimeout(3000);
  cek(await H.p.evaluate(() => !!document.querySelector('.tv-chip.is-aktif[data-aksi="uj-v-cekchip"]') && document.querySelectorAll('.tv-kartu').length === 1), 'hash #master-rate/tarif-vendor tidak membuka Perlu cek'); cek(!H.err.length, 'galat hash: ' + H.err.join('|').slice(0, 300));
  await H.p.context().close();
  // sales tidak melihat Master Rute
  const S = await baru(browser, 'sales@isl.test', { ...data, pengguna: { ...awal.pengguna, 'u-sales': { email: 'sales@isl.test', nama: 'Sales', peran: 'sales', status: 'aktif' } } });
  await S.p.goto('http://isl.test/app.html#master-rate'); await S.p.waitForTimeout(2500);
  cek(await S.p.evaluate(() => !document.querySelector('[data-aksi="tab"][data-v="uj"]') && !document.querySelector('[data-aksi="uj-sub"][data-v="vendor"]')), 'sales tidak boleh melihat tab Master Rute/Tarif vendor');
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-vendor [${LAYAR}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
