// Uji Lokasi: pilih banyak + hapus massal (hanya master), lokasi terpakai dilewati, detail Opsi A (Firebase tiruan).
// Jalankan: NODE_PATH=<playwright> node tests/asap/uji-lokasi-massal.js [hp|desktop] [--gambar=folder]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const GAMBAR = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
const LAYAR = process.argv.includes('hp') ? [['hp', { width: 390, height: 844 }, true]] : process.argv.includes('desktop') ? [['desktop', { width: 1280, height: 900 }, false]] : [['hp', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]];
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const pf = (nama, ekstra = {}) => ({ nama, jenis: 'depo', status: 'tersedia', kawasan: 'Cikarang', alamat: 'Jl. Uji 1', luasLahanM2: 4200, koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, maps: 'https://maps.google.com/?q=-6.3,107.1', fotos: [], lampiran: [], fasilitas: {}, pic: { nama: 'Bpk. Dani', jabatan: 'PIC', telp: '0812-3456-7890', email: '' }, ...ekstra });
const data = () => {
  const a = JSON.parse(JSON.stringify(awal));
  a.profil_fasilitas = { pf1: pf('Lokasi A'), pf2: pf('Lokasi B'), pf3: pf('Lokasi C'), pf_pakai: pf('Lokasi Terpakai') };
  a.open_yard_lokasi = { oy1: { nama: 'Open Yard Lawas', alamat: 'Jl. Lama 2', luasTotalM2: 1000 } };
  a.master_tarif.t1.lokasiId = 'pf_pakai';
  a.pengguna = { 'u-admin': { email: 'admin@isl.test', nama: 'Admin', peran: 'admin', status: 'aktif' } };
  return a;
};

async function buka(b, vp, mobile, email) {
  const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile }), p = await c.newPage(); p.galat = [];
  p.on('pageerror', e => p.galat.push(e.message.slice(0, 160)));
  await p.addInitScript(() => { try { localStorage.setItem('isl-tema', 'gelap'); } catch (e) {} });
  await pasang(p, PUBLIK, { email, awal: data() });
  await p.goto('http://isl.test/app.html#master-rate', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove()));
  await p.evaluate(() => document.querySelector('[data-aksi="tab"][data-v="lokasi"]').click()); await p.waitForTimeout(600);
  return p;
}

async function jalan(nama, vp, mobile, b) {
  const pre = nama;
  const p = await buka(b, vp, mobile, 'codcodan1@gmail.com');
  const gb = async n => { if (GAMBAR) { fs.mkdirSync(GAMBAR, { recursive: true }); await p.screenshot({ path: path.join(GAMBAR, `${n}-${nama}.png`) }); } };
  const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  const w = ms => p.waitForTimeout(ms);
  const fsIds = k => p.evaluate(k => Object.keys((window.__FS || {})[k] || {}), k);
  const kartu = id => `.mr-gal[data-id="${id}"] .mr-gal__foto`;
  const tinggi = s => p.evaluate(q => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : 0; }, s);
  const hapusKonfirmasi = async () => { await p.waitForSelector('.mr-konfirm', { timeout: 3000 }); await p.fill('.mr-konfirm [data-x="ketik"]', 'HAPUS'); await p.click('.mr-konfirm [data-x="ok"]'); await w(900); };

  // 1. tombol Pilih terlihat (>= 44px) di Galeri dan Peta
  cek(`${pre}: tombol Pilih ada, tinggi >= 44`, await tinggi('[data-aksi="m-pilih-mode"]') >= 44, String(await tinggi('[data-aksi="m-pilih-mode"]')));
  await klik('[data-aksi="pf-mode"][data-v="peta"]'); await w(900);
  cek(`${pre}: tombol Pilih ada di mode Peta`, await p.$('[data-aksi="m-pilih-mode"]') !== null);
  await klik('[data-aksi="m-pilih-mode"]'); await w(300);
  cek(`${pre}: Peta mode pilih: item punya kotak centang`, await p.$('.mr-pt__item .mr-gal__cek') !== null);
  await klik('.mr-pt__item[data-pt="pf3"]'); await w(300);
  cek(`${pre}: Peta: 1 dipilih`, /^1/.test(await p.$eval('.mr-lokbar__a', e => e.innerText).catch(() => '')));
  await gb('peta-pilih');
  await klik('[data-aksi="pf-mode"][data-v="galeri"]'); await w(500);
  cek(`${pre}: ganti mode mengosongkan pilihan dan keluar mode pilih`, await p.$('.mr-lokbar') === null && await p.$('.mr-pilihbtn.is-aktif') === null);

  // 2. mode pilih Galeri
  await klik('[data-aksi="m-pilih-mode"]'); await w(300);
  cek(`${pre}: tombol berganti Batal`, /Batal/.test(await p.$eval('.mr-pilihbtn', e => e.innerText)));
  cek(`${pre}: bilah aksi tampil dengan 0 dipilih, Hapus nonaktif`, await p.$('.mr-lokbar') !== null && await p.$eval('[data-aksi="tab-hapus"]', e => e.disabled));
  await klik(kartu('pf1')); await w(250); await klik(kartu('pf2')); await w(250);
  const txt = await p.$eval('.mr-lokbar', e => e.innerText.replace(/\s+/g, ' '));
  cek(`${pre}: "2 dipilih", Pilih semua (5), Hapus (2)`, /2 dipilih/.test(txt) && /Pilih semua \(5\)/.test(txt) && /Hapus \(2\)/.test(txt) && /Nonaktifkan/.test(txt), txt);
  cek(`${pre}: kartu terpilih disorot`, await p.evaluate(() => document.querySelectorAll('.mr-gal.is-dipilih').length) === 2);
  const o = await p.evaluate(() => { const r = document.querySelector('.mr-lokbar').getBoundingClientRect(), n = document.querySelector('.app-nav'); return { bawah: r.bottom, nav: n ? n.getBoundingClientRect().top : 9999, kanan: r.right, w: window.innerWidth, lebar: document.documentElement.scrollWidth <= window.innerWidth + 1 }; });
  cek(`${pre}: bilah di dalam layar, tidak meluber`, o.kanan <= o.w && o.lebar, JSON.stringify(o));
  if (mobile) cek(`${pre}: bilah tidak tertutup menu bawah`, o.bawah <= o.nav + 1, JSON.stringify(o));
  await gb('pilih');
  await klik('[data-aksi="tab-hapus"]'); await hapusKonfirmasi();
  const sisa = await fsIds('profil_fasilitas');
  cek(`${pre}: master hapus 2 lokasi, hilang dari data`, !sisa.includes('pf1') && !sisa.includes('pf2') && sisa.includes('pf3'), sisa.join());
  cek(`${pre}: hilang dari tampilan`, await p.$(`.mr-gal[data-id="pf1"]`) === null);

  // 3. terpakai dilewati (massal), lokasi lawas ikut terpilih dan terhapus
  await klik('[data-aksi="m-pilih-mode"]'); await w(300);
  await klik('[data-aksi="tab-semua"]'); await w(300);
  cek(`${pre}: Pilih semua mencakup lokasi lawas (3 dipilih: pf3, terpakai, lawas)`, /3 dipilih/.test(await p.$eval('.mr-lokbar', e => e.innerText)), await p.$eval('.mr-lokbar', e => e.innerText));
  await klik('[data-aksi="tab-hapus"]'); await hapusKonfirmasi();
  const sisa2 = await fsIds('profil_fasilitas'), oy = await fsIds('open_yard_lokasi');
  cek(`${pre}: yang terpakai dilewati, sisanya terhapus (lawas dari open_yard_lokasi)`, sisa2.join() === 'pf_pakai' && oy.length === 0, sisa2.join() + '|' + oy.join());
  const tx = await p.evaluate(() => [...document.querySelectorAll('.mr-toast')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
  cek(`${pre}: toast "1 dilewati karena masih dipakai"`, /1 dilewati karena masih dipakai/.test(tx), tx);

  // 4. detail Opsi A
  await klik('[data-aksi="m-aksi-lok"][data-k="pf_pakai"], [data-aksi="pf-detail"][data-k="pf_pakai"]'); await w(500);
  if (mobile) { await klik('[data-aksi="pf-detail"][data-k="pf_pakai"]'); await w(500); }
  cek(`${pre}: footer detail tampil (Edit, PDF, ⋯)`, await p.$('.mr-pf-kaki [data-pf-edit]') !== null && await p.$('.mr-pf-kaki [data-pf-kartu]') !== null && await p.$('.mr-pf-kaki [data-pf-lain]') !== null);
  const tb = await p.evaluate(() => [...document.querySelectorAll('.mr-pf-kaki .mr-btn, .mr-pf-kepala .mr-ikonbtn, .mr-pf-kontak .mr-btn')].map(e => [e.className.slice(0, 20), Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().width)]));
  cek(`${pre}: tombol footer, tutup, kontak >= 44px`, tb.length >= 6 && tb.every(([, h, wd]) => h >= 44 && wd >= 44), JSON.stringify(tb));
  const ft = await p.evaluate(() => { const k = document.querySelector('.mr-pf-kaki').getBoundingClientRect(), i = document.querySelector('.mr-pf-detail').getBoundingClientRect(); return { kakiAtas: k.top, isiBawah: i.bottom, tinggi: window.innerHeight, kakiBawah: k.bottom }; });
  cek(`${pre}: footer menempel bawah, isi tidak tertutup`, ft.isiBawah <= ft.kakiAtas + 1 && ft.kakiBawah <= ft.tinggi + 1, JSON.stringify(ft));
  await gb('detail');
  await klik('[data-pf-lain]'); await w(300);
  const menu = await p.$eval('.mr-pf-menu', e => e.innerText.replace(/\s+/g, ' '));
  cek(`${pre}: menu ⋯ master: Nonaktifkan + Hapus lokasi`, /Nonaktifkan/.test(menu) && /Hapus lokasi/.test(menu), menu);
  await gb('menu');
  // lokasi terpakai: Hapus dari menu dilewati
  await klik('[data-pf-hapus]'); await w(500);
  cek(`${pre}: hapus satuan lokasi terpakai dilewati`, (await fsIds('profil_fasilitas')).includes('pf_pakai') && await p.$('.mr-konfirm') === null);
  await klik('[data-aksi="tutup-layer"]'); await w(300);
  cek(`${pre}: tanpa galat halaman (master)`, p.galat.length === 0, p.galat.join('|'));
  await p.context().close();

  // 5. admin: Pilih + Nonaktifkan ada, Hapus tidak
  const a = await buka(b, vp, mobile, 'admin@isl.test');
  const ak = s => a.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  cek(`${pre}: admin melihat tombol Pilih`, await a.$('[data-aksi="m-pilih-mode"]') !== null);
  await ak('[data-aksi="m-pilih-mode"]'); await a.waitForTimeout(300);
  await ak('.mr-gal[data-id="pf3"] .mr-gal__foto'); await a.waitForTimeout(300);
  cek(`${pre}: admin: Nonaktifkan ada, Hapus tidak ada`, await a.$('[data-aksi="tab-nonaktif"]') !== null && await a.$('[data-aksi="tab-hapus"]') === null);
  await ak('[data-aksi="m-pilih-mode"]'); await a.waitForTimeout(300);
  await ak('[data-aksi="pf-detail"][data-k="pf3"]'); await a.waitForTimeout(300);
  if (mobile) { await ak('[data-aksi="m-aksi-lok"][data-k="pf3"]'); await a.waitForTimeout(400); cek(`${pre}: admin: sheet HP tanpa Hapus lokasi`, await a.$('[data-aksi="m-hapus"]') === null); await ak('[data-aksi="pf-detail"][data-k="pf3"]'); await a.waitForTimeout(500); }
  await ak('[data-pf-lain]'); await a.waitForTimeout(300);
  const menuA = await a.$eval('.mr-pf-menu', e => e.innerText.replace(/\s+/g, ' '));
  cek(`${pre}: admin: menu ⋯ hanya Nonaktifkan`, /Nonaktifkan/.test(menuA) && !/Hapus lokasi/.test(menuA), menuA);
  cek(`${pre}: admin: tombol Edit ada`, await a.$('[data-pf-edit]') !== null);
  await a.context().close();
}

(async () => {
  const b = await chromium.launch();
  for (const [n, vp, m] of LAYAR) await jalan(n, vp, m, b);
  await b.close();
  console.log(gagal ? `\n${gagal} GAGAL` : '\nSEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
