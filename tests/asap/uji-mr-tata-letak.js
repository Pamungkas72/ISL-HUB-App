// Uji tata letak Master Rute Opsi C (docs/kesepakatan/master-rute-tata-letak.md). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-tata-letak.js [hp|desktop] [gelap] [--gambar=<folder>]
// Cakupan: menu kelompok (desktop) / lembar bawah (HP), mode bawaan per layar, satu toggle, ingat pilihan, hash tarif-vendor, sales, tanpa meluber.
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp', GELAP = process.argv.includes('gelap');
const gambar = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const hr = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const dasar = { vendor: 'Cakrawala Trans', vendorNorm: 'cakrawalatrans', asalTeks: 'Cikarang', asalKode: '32.16', tujuanTeks: 'Bandung', tujuanKode: '32.73', unit: 'cdd', cost: 2150000, tgl: hr(-5), noDo: 'DO-1', customer: 'PT Maju', divisi: 'distribusi', bayar: 'top', status: 'ok', naik: null };
const tv = { j1: { ...dasar, jobId: 'j1' }, j3: { ...dasar, jobId: 'j3', tujuanTeks: 'Semarang', tujuanKode: '33.74', cost: 4300000, status: 'perlu-cek', naik: { lama: 4150000, selisih: 150000, persen: 3.6 } } };
const uj = (id, o) => [id, { id, pickup: 'Depo Cikarang', tujuan: 'Kota Semarang', rute: 'Depo Cikarang → Kota Semarang', armada: 'cdd', armadaNama: 'CDD Standar', grup: 'Mobil kecil', kodeProject: '', jenis: 'murni', digaji: true, jarak: 850, rasio: 5, solar: 6800, tol: 100000, mel: 50000, total: 1306000, sumber: 'hitung', ...o }];
const data = { ...awal, mr_tarif_vendor: tv, mr_tarif_vendor_ok: {}, mr_peta_kota: {},
  profil_fasilitas: { pf1: { nama: 'Depo Cikarang', jenis: 'depo', status: 'tersedia', koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, fotos: [], lampiran: [], fasilitas: {} } },
  uj_master: Object.fromEntries([uj('a'), uj('b', { armada: 'fu', armadaNama: 'Fuso', total: 2100000, rute: 'Depo Cikarang → Bandung', tujuan: 'Bandung' })]),
  uj_pengaturan: { umum: { solar: 6800, rasio: {}, insentifArmada: {}, komponen: [], dicekSolar: hr(0), dicekKapal: hr(0) } } };

const baru = async (browser, email, d, pra) => {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1366, height: 900 }, isMobile: hp, hasTouch: hp, colorScheme: GELAP ? 'dark' : 'light' }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { email, awal: d });
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, GELAP ? 'gelap' : 'terang');
  if (pra) await p.addInitScript(pra);
  return { p, err };
};
(async () => {
  const browser = await chromium.launch();
  const { p, err } = await baru(browser, 'codcodan1@gmail.com', data), w = ms => p.waitForTimeout(ms);
  const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  const n = s => p.evaluate(q => document.querySelectorAll(q).length, s);
  const luap = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const aktif = () => p.evaluate(() => (document.querySelector('.mrl-pil b') || document.querySelector('.mrl__m.is-aktif span') || {}).textContent);
  const foto = async nama => { if (gambar) await p.screenshot({ path: `${gambar}/hasil-${nama}-${LAYAR}-${GELAP ? 'gelap' : 'terang'}.png`, fullPage: false }); };
  const pilih = async v => { if (hp) { cek(await klik('[data-aksi="m-pilih-uj"]'), 'tombol pilihan HP tidak ada'); await w(500); } cek(await klik(`[data-aksi="uj-sub"][data-v="${v}"]`), 'item menu ' + v + ' tidak ada'); await w(hp ? 700 : 1200); };
  await p.goto('http://isl.test/app.html#master-rate'); await w(2500);
  cek(await klik('[data-aksi="tab"][data-v="uj"]'), 'tab Master Rute tidak ada'); await w(2000);

  // 1. struktur menu dan mode bawaan
  cek(await n('[data-aksi="uj-h-mx"]') === (hp ? 0 : 2), 'toggle Matriks/Daftar harus ' + (hp ? 'tidak ada di HP' : 'satu (2 tombol) di desktop') + ', ada ' + await n('[data-aksi="uj-h-mx"]'));
  if (hp) {
    cek(await n('.mrl-pil') === 1 && /Uang jalan/.test(await p.evaluate(() => document.querySelector('.mrl-pil').textContent)), 'tombol pilihan HP "Uang jalan" tidak ada');
    cek(await n('.ujm-kt') >= 1 && !await n('.ujm-mtx'), 'HP harus Daftar (kartu), bukan matriks');
    cek(await p.evaluate(() => { const t = document.querySelector('.mr-m-tabs'), b = document.querySelector('.mrl-hp'), c = document.querySelector('.mr-m-cari'); return t && b && c && t.compareDocumentPosition(b) & 4 && b.compareDocumentPosition(c) & 4; }), 'urutan HP harus tab > pilihan > cari');
    cek(!await n('.ujm-solar, .ujm-pil'), 'chip solar harus pindah ke menu ⋯ di HP');
    await klik('[data-aksi="m-pilih-uj"]'); await w(600); await foto('pilih-lembar');
    const L = await p.evaluate(() => document.querySelector('#mr-sheet') ? document.querySelector('#mr-sheet').textContent : '');
    cek(/Sering dipakai/.test(L) && /Lainnya/.test(L) && /Uang jalan/.test(L) && /Tarif vendor/.test(L) && /Daftar harga/.test(L) && /Kalkulator/.test(L) && /Pengaturan biaya/.test(L), 'lembar bawah HP tidak berisi dua kelompok lengkap');
    cek(/1 perlu cek/.test(L) && /2 rute/.test(L), 'jumlah rute / perlu cek tidak tampil di lembar: ' + L.replace(/\s+/g, ' ').slice(0, 200));
    await klik('[data-aksi="m-tutup"]'); await w(400);
    await klik('[data-aksi="m-menu"]'); await w(500);
    const M = await p.evaluate(() => document.querySelector('#mr-sheet').textContent);
    cek(/Impor Excel/.test(M) && /Unduh template/.test(M) && /Ekspor data/.test(M) && /Pengaturan solar/.test(M), 'menu ⋯ HP kurang Impor/Templat/Ekspor/Solar'); await klik('[data-aksi="m-tutup"]'); await w(400);
    cek(await n('.mr-fab--m[data-aksi="uj-sub"][data-v="kalkulator"]') === 1, 'FAB HP harus membuka Kalkulator');
  } else {
    cek(await n('.mrl__menu .mrl__m') === 5 && await n('.mrl__menu h4') === 2, 'menu kiri desktop harus 5 item dalam 2 kelompok');
    cek(/Sering dipakai/.test(await p.evaluate(() => document.querySelector('.mrl__menu h4').textContent)), 'kelompok "Sering dipakai" tidak ada');
    cek(/2/.test(await p.evaluate(() => document.querySelector('.mrl__m[data-v="master"] em').textContent)) && /1 cek/.test(await p.evaluate(() => (document.querySelector('.mrl__m[data-v="vendor"] em') || {}).textContent || '')), 'angka rute / "1 cek" di menu tidak tampil');
    cek(await n('.ujm-mtx') === 1, 'desktop harus Matriks bawaan');
    cek(await n('.mr-fab') === 0, 'desktop tidak boleh punya FAB');
    cek(await n('.mrh-bar [data-aksi="uj-sub"][data-v="kalkulator"]') === 1 && await n('.mrh-bar .mr-alat--menu') === 1, 'toolbar matriks harus punya tombol Hitung dan ⋯');
    await foto('matriks'); await klik('[data-aksi="uj-h-mx"][data-v="daftar"]'); await w(500);
    cek(await n('[data-aksi="uj-h-mx"]') === 2 && await n('.mr-toolbar [data-aksi="uj-sub"][data-v="kalkulator"]') === 1, 'Daftar desktop: satu toggle + tombol Hitung di toolbar'); await foto('daftar');
    await klik('[data-aksi="uj-h-mx"][data-v="matriks"]'); await w(300);
  }
  cek(!await luap(), 'halaman meluber horizontal di Uang jalan');

  // 2. tiap sub-halaman: tanpa meluber, tangkapan
  for (const v of ['vendor', 'harga', 'kalkulator', 'biaya', 'master']) {
    await pilih(v); await w(600);
    cek(!await luap(), 'meluber horizontal di ' + v);
    if (v === 'biaya') cek(!await p.evaluate((hp) => { const a = document.querySelector('.mrl__menu'), b = document.querySelector('.mrb__menu'); return !hp && a && b && Math.abs(a.getBoundingClientRect().left - b.getBoundingClientRect().left) < 30 && b.getBoundingClientRect().height > 120; }, hp), 'Pengaturan biaya: seksi tidak boleh jadi kolom menu kedua');
    await foto(v);
  }
  // 3. ingat pilihan setelah muat ulang
  await pilih('harga'); await p.reload(); await w(2500); await klik('[data-aksi="tab"][data-v="uj"]'); await w(1800);
  cek(await aktif() === 'Daftar harga', 'pilihan Daftar harga tidak diingat setelah muat ulang');
  // tombol Hitung tidak mengubah pilihan tersimpan
  await pilih('master'); await klik('[data-aksi="uj-sub"][data-v="kalkulator"]:not([data-ingat])'); await w(500);
  await p.reload(); await w(2500); await klik('[data-aksi="tab"][data-v="uj"]'); await w(1800);
  cek(await aktif() === 'Uang jalan', 'tombol Hitung/FAB tidak boleh mengubah pilihan tersimpan');
  cek(!err.length, 'galat konsol: ' + err.join('|').slice(0, 300));
  await p.context().close();

  // 4. hash tarif-vendor langsung ke Tarif vendor (walau tersimpan pilihan lain)
  const H = await baru(browser, 'codcodan1@gmail.com', data, () => { try { localStorage.setItem('isl-mr-sub', 'harga'); } catch (e) {} });
  await H.p.goto('http://isl.test/app.html#master-rate/tarif-vendor'); await H.p.waitForTimeout(3000);
  cek(await H.p.evaluate(() => !!document.querySelector('.tv-chip.is-aktif[data-aksi="uj-v-cekchip"]')), 'hash #master-rate/tarif-vendor tidak membuka Tarif vendor > Perlu cek');
  await H.p.context().close();

  // 5. sales tidak melihat Master Rute (Pengaturan biaya, Hitung, Impor ikut tersembunyi)
  const S = await baru(browser, 'sales@isl.test', { ...data, pengguna: { ...awal.pengguna, 'u-sales': { email: 'sales@isl.test', nama: 'Sales', peran: 'sales', status: 'aktif' } } });
  await S.p.goto('http://isl.test/app.html#master-rate'); await S.p.waitForTimeout(2500);
  cek(await S.p.evaluate(() => !document.querySelector('[data-aksi="tab"][data-v="uj"]') && !document.querySelector('[data-v="biaya"]') && !document.querySelector('[data-aksi="uj-impor"]')), 'sales tidak boleh melihat Master Rute / Pengaturan biaya / Impor');
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-tata-letak [${LAYAR}${GELAP ? ' gelap' : ''}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
