// Uji Beranda Opsi B (Firebase tiruan): tautan KPI/lini/hero/pintasan, "Semua" hanya untuk kelola, angka animasi berakhir di nilai benar, English.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-beranda.js
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const { tambahan, RINGKAS } = require('./beranda-data.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };

// Buka Beranda dan kembalikan tautan + teks penting; uji = true menyalakan animasi (mati bawaan di tes otomatis).
async function ambil(b, { email = 'codcodan1@gmail.com', data = { ...awal, ...tambahan }, uji = false, bahasa = 'id', hp = true } = {}) {
  const c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 } }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 120)));
  if (uji) await p.addInitScript(() => { window.__animasiUji = true; });
  await pasang(p, PUBLIK, { email, awal: data, bahasa });
  await p.goto('http://isl.test/app.html#beranda', { waitUntil: 'load' });
  await p.waitForSelector('.bd-top', { timeout: 8000 }); await p.waitForTimeout(uji ? 2200 : 2000);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()));
  if (email.startsWith('codcodan1')) { await p.evaluate(RINGKAS); await p.waitForTimeout(uji ? 1500 : 600); } // revenue tiruan (master)
  const r = await p.evaluate(() => ({
    kpi: [...document.querySelectorAll('.bd-kpi')].map((x) => ({ l: x.querySelector('small').textContent, h: x.getAttribute('href'), a: (x.querySelector('.bd-kpi__aksi') || {}).textContent })),
    lini: [...document.querySelectorAll('.bd-lap')].map((x) => x.getAttribute('href')),
    hero: (document.querySelector('.bd-hero__b') || {}).textContent || '',
    pin: [...document.querySelectorAll('.bd-pin a')].map((x) => x.getAttribute('href')),
    semua: [...document.querySelectorAll('.bd-kartu h3 a')].some((a) => /Semua \(|All \(/.test(a.textContent)),
    aksi: [...document.querySelectorAll('.bd-tugas__aksi')].map((x) => x.textContent),
    angka: [...document.querySelectorAll('[data-animasi-angka]')].map((x) => x.textContent),
    laporan: [...document.querySelectorAll('a[href="app.html#laporan"]')].length,
    dj: [...document.querySelectorAll('a.bd-djk')].map((x) => x.getAttribute('href')),
    lebar: document.documentElement.scrollWidth <= innerWidth + 1,
  }));
  await c.close(); return { ...r, galat };
}

(async () => {
  const b = await chromium.launch();
  const m = await ambil(b);
  cek('tanpa galat halaman', !m.galat.length, m.galat.join('|'));
  const hrefs = m.kpi.map((k) => k.h || '-').join(' ');
  cek('semua kartu KPI berupa tautan dengan aksi tertulis', m.kpi.length >= 3 && m.kpi.every((k) => /^app\.html#/.test(k.h || '') && / ›$/.test(k.a || '')), JSON.stringify(m.kpi));
  cek('KPI menuju hash kesepakatan', /#quotation\/status\/(terkirim|disetujui|draf)|#laporan|#dailyjob/.test(hrefs) && m.kpi.some((k) => /#quotation\/status\/disetujui$/.test(k.h)) && /#laporan/.test(hrefs) && /#dailyjob\/saring\/terlambat/.test(hrefs), hrefs);
  cek('angka revenue berformat asli', m.angka.some((x) => /^Rp 2,65 M/.test(x)), m.angka.join('|'));
  cek('baris lini menaut ke laporan lini (terenkode)', m.lini.length > 0 && m.lini.every((h) => /^app\.html#laporan\/lini\/[^\s/]+$/.test(h)), m.lini.join(' '));
  cek('hero memakai teks tujuan', /^Buka yang paling mendesak: .{1,200} ›$/.test(m.hero.trim()), m.hero);
  cek('pintasan langsung ke form baru', m.pin.includes('app.html#quotation/baru'), m.pin.join(' '));
  cek('Semua (n) tampil untuk master', m.semua);
  cek('butir Perlu tindakan punya label aksi', m.aksi.length > 0 && m.aksi.every((a) => / ›$/.test(a)), m.aksi.join('|'));
  cek('tanpa meluber horizontal di HP', m.lebar);
  cek('kartu DJ menaut ke kelompok (bila ada)', m.dj.every((h) => /^app\.html#dailyjob\/kelompok\/.+/.test(h)), m.dj.join(' '));

  // Animasi: teks akhir sama persis dengan tanpa animasi.
  const a = await ambil(b, { uji: true });
  cek('angka animasi berakhir di nilai asli', a.angka.length > 0 && JSON.stringify(a.angka) === JSON.stringify(m.angka), JSON.stringify([a.angka, m.angka]));

  // Sales: tanpa Semua (bukan kelola), tanpa tautan modul yang tidak dimiliki.
  const dataSales = JSON.parse(JSON.stringify({ ...awal, ...tambahan, sistem: { modal: { siap: true } }, pengguna: { 'u-sales': { email: 'sales@isl.test', nama: 'Sari', peran: 'sales', status: 'aktif', kodeSales: 'SLS-01' } } }));
  const s = await ambil(b, { email: 'sales@isl.test', data: dataSales });
  cek('Semua (n) tidak tampil untuk sales', !s.semua);
  // Tanpa akses quotation dan daily job: KPI jadi kartu biasa tanpa tautan.
  const dataTanpa = JSON.parse(JSON.stringify({ ...awal, pengguna: { 'u-x': { email: 'x@isl.test', nama: 'Xena', peran: 'sales', status: 'aktif', akses: { mr: 0, qt: 0, cu: 0, dj: 0, lg: 0 } } } }));
  const t = await ambil(b, { email: 'x@isl.test', data: dataTanpa }).catch((e) => ({ kpi: [], galat: [String(e.message).slice(0, 80)], pin: [] }));
  cek('akun tanpa akses: tidak ada tautan ke modul', !t.kpi.some((k) => /#(quotation|dailyjob)/.test(k.h || '')) && !t.pin.length, JSON.stringify(t.kpi));

  // English
  const e = await ambil(b, { bahasa: 'en' });
  cek('English: aksi KPI dan hero diterjemahkan', e.kpi.every((k) => !/\b(Lihat|Buka|Lanjutkan)\b/.test(k.a || '')) && /^Open the most urgent: /.test(e.hero.trim()), JSON.stringify([e.kpi.map((k) => k.a), e.hero]));
  cek('English: label aksi Perlu tindakan', e.aksi.length === 0 || e.aksi.every((x) => !/\b(Lihat|Lanjutkan)\b/.test(x)), e.aksi.join('|'));

  // Desktop
  const d = await ambil(b, { hp: false });
  cek('desktop: tanpa meluber horizontal', d.lebar);
  await b.close();
  console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
