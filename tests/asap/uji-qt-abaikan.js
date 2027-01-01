// Uji tandai quotation Diabaikan (status tersimpan, pilih banyak, geser HP, urungkan) di HP dan desktop, tema terang dan gelap (Firebase tiruan).
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-qt-abaikan.js [hp|desktop] [--gambar=folder]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const GAMBAR = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
const H = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const geser = n => { const d = new Date(H + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const rw = (nomor, kirim, status, pemilik = 'u-codcodan1') => ({ nomor, customerNama: 'PT Sinar Makmur Abadi', tanggalKirim: kirim, berlakuSampai: geser(60), status, statusPada: kirim, perihal: 'Uji abaikan', pemilikUid: pemilik, pemilikNama: 'Uji' });
const data = (pengguna = {}) => {
  const a = JSON.parse(JSON.stringify({ ...awal, pengguna })); Object.values(a.master_tarif).forEach(t => { delete t.modal; t.hargaMin = t.hargaMin ?? 1; });
  a.qt_riwayat = { rw1: rw('RW-A', geser(-20), 'terkirim'), rw2: rw('RW-B', geser(-10), 'belum_respons'), rw3: rw('RW-C', geser(-5), 'diterima'), rw4: rw('RW-OK', geser(-3), 'disetujui'), rw5: rw('RW-LAIN', geser(-20), 'terkirim', 'u-orang-lain') };
  return a;
};
const LAYAR = process.argv.includes('hp') ? [['HP', { width: 390, height: 844 }, true]] : process.argv.includes('desktop') ? [['desktop', { width: 1280, height: 900 }, false]] : [['HP', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]];

async function buka(b, vp, mobile, email, aw, tema) {
  const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile }), p = await c.newPage(); p.galat = []; p.on('pageerror', e => p.galat.push(e.message.slice(0, 160)));
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, tema);
  await pasang(p, PUBLIK, { email, awal: aw });
  await p.goto('http://isl.test/app.html#quotation', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove()));
  return p;
}
const buatSistem = (p, off) => p.evaluate(async off => { // quotation sistem terkirim, dibuat di hari lampau
  const Q = window.__qt._Q, Repo = window.__qt._Repo, asli = window.__ISL.hariIni, h0 = asli(), tambah = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  window.__ISL.hariIni = () => tambah(h0, off);
  window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo'); e.formLini.s.rows[0][0].h20 = 45000; e.formLini.s.rows[0][0].h40 = 60000;
  Object.assign(e, { customerNama: 'PT Sinar Makmur Abadi', customerId: 'c1', picNama: 'Budi', judul: 'Uji abaikan', berlakuSampai: tambah(h0, off + 90) }); window.ISLFL.sinkron(e);
  await Repo.simpanDraf(e); const x = await Repo.kirim(Repo.baca(e.id)); window.__ISL.hariIni = asli; Q.edit = null; Q.kotor = false; return x.id;
}, off);

async function jalan(nama, vp, mobile, b, tema) {
  const pre = `${nama}/${tema}`, p = await buka(b, vp, mobile, 'codcodan1@gmail.com', data(), tema);
  const idS = await buatSistem(p, -20), idS2 = await buatSistem(p, -1);
  const gb = async n => { if (GAMBAR) { fs.mkdirSync(GAMBAR, { recursive: true }); await p.screenshot({ path: path.join(GAMBAR, `hasil-${nama}-${tema}-${n}.png`) }); } };
  const lihat = async () => { await p.evaluate(() => { window.__qt._Q.view = 'list'; window.__qt.gambar(); }); await p.waitForTimeout(300); };
  const klik = (sel) => p.evaluate(s => document.querySelector(s).click(), sel);
  const st = id => p.evaluate(i => { const q = window.__qt._Repo.baca(i); if (q) return q.status; return null; }, id);
  const pilihSatu = i => p.evaluate(i => { const e = document.querySelector(`[data-qt-pilih="${i}"],.qt-m-isi[data-id="${i}"]`); e && e.click(); }, i);
  const stRw = id => p.evaluate(i => (window.__qt._riwayatQ().find(r => r.id === i) || {}).statusRw, id);
  await lihat();
  // 1. tombol Pilih
  cek(`${pre}: tombol Pilih ada`, await p.$('[data-qt="qt-pilih-mulai"]') !== null);
  await klik('[data-qt="qt-pilih-mulai"]'); await p.waitForTimeout(300);
  cek(`${pre}: mode pilih menampilkan bilah aksi`, await p.$('.mr-pilihbar--qt') !== null);
  cek(`${pre}: Tandai diabaikan nonaktif saat 0 dipilih`, await p.$eval('[data-qt="qt-abaikan-pilih"]', e => e.disabled));
  const pilih = ids => p.evaluate(ids => ids.forEach(i => { const e = document.querySelector(`[data-qt-pilih="${i}"],.qt-m-isi[data-id="${i}"]`); e && e.click(); }), ids);
  // klik satu per satu: tiap klik merender ulang daftar
  for (const i of [idS, 'rw1', 'rw2', 'rw3', 'rw4']) { await pilih([i]); await p.waitForTimeout(150); }
  cek(`${pre}: 5 dipilih`, (await p.$eval('.mr-pilihbar__jml', e => e.innerText)).startsWith('5'), await p.$eval('.mr-pilihbar__jml', e => e.innerText));
  await gb('pilih');
  const o = await p.evaluate(() => ({ lebar: document.documentElement.scrollWidth <= window.innerWidth + 1, bar: (() => { const r = document.querySelector('.mr-pilihbar--qt').getBoundingClientRect(), n = document.querySelector('.app-nav'); return { atas: r.top, bawah: r.bottom, nav: n ? n.getBoundingClientRect().top : 9999, kanan: r.right, w: window.innerWidth }; })() }));
  cek(`${pre}: tidak meluber ke samping`, o.lebar && o.bar.kanan <= o.bar.w);
  if (mobile) cek(`${pre}: bilah tidak tertutup menu bawah`, o.bar.bawah <= o.bar.nav + 1, JSON.stringify(o.bar));
  // 2. tandai
  await klik('[data-qt="qt-abaikan-pilih"]'); await p.waitForTimeout(600);
  cek(`${pre}: sistem tersimpan status diabaikan + log`, await st(idS) === 'diabaikan' && await p.evaluate(i => { const q = window.__qt._Repo.baca(i), l = (q.log || []).slice(-1)[0] || {}; return l.ke === 'diabaikan' && !!l.oleh && !!l.waktu; }, idS));
  cek(`${pre}: riwayat terkirim/belum respons/diterima jadi diabaikan, disetujui dilewati`, (await Promise.all(['rw1', 'rw2', 'rw3'].map(stRw))).every(s => s === 'diabaikan') && await stRw('rw4') === 'disetujui');
  const tx = await p.$eval('.mr-toast', e => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
  cek(`${pre}: toast jumlah, dilewati, Urungkan`, /4 quotation ditandai diabaikan/.test(tx) && /1 dilewati/.test(tx) && /Urungkan/.test(tx), tx);
  cek(`${pre}: mode pilih tertutup setelah tandai`, await p.$('.mr-pilihbar--qt') === null);
  // 3. kategori Diabaikan, notifikasi
  const kat = await p.evaluate(async () => { const m = await import('/js/pengingat.js'); const rwDoc = window.__qt._riwayatQ().map(r => ({ id: r.id, status: r.statusRw, statusPada: '2020-01-01', tanggalKirim: '2020-01-01' }));
    return { rw: m.riwayatPerluTindak(rwDoc).map(x => x.x.id), gantung: m.quotationGantung(window.__qt._Repo.semua().filter(q => q.status === 'diabaikan')).length }; });
  cek(`${pre}: riwayat diabaikan tidak muncul di pengingat/notifikasi`, !kat.rw.some(i => ['rw1', 'rw2', 'rw3'].includes(i)) && kat.rw.includes('rw5') && kat.gantung === 0, JSON.stringify(kat));
  await lihat();
  const tab = await p.$eval('[data-qt="m-tab"][data-v="diabaikan"] em', e => e.textContent.trim());
  cek(`${pre}: tab Diabaikan menghitung status tersimpan (4 + RW-LAIN turunan 20 hari = 5)`, tab === '5', tab);
  await gb('setelah');
  // 4. urungkan
  await klik('.mr-toast__aksi'); await p.waitForTimeout(600);
  cek(`${pre}: Urungkan mengembalikan status`, await st(idS) === 'terkirim' && await stRw('rw1') === 'terkirim' && await stRw('rw2') === 'belum_respons' && await stRw('rw3') === 'diterima');
  // 5. aksi tunggal
  await lihat();
  if (mobile) {
    const adaAbaikan = await p.evaluate(i => !![...document.querySelectorAll(`.qt-m-baris[data-mid="${i}"] .qt-m-act .qt-m-ab span`)].find(s => s.textContent === 'Abaikan'), idS);
    cek(`${pre}: geser baris tanpa kabar memuat Abaikan`, adaAbaikan);
    // tekan lama masuk mode pilih
    await p.evaluate(i => { const el = document.querySelector(`.qt-m-baris[data-mid="${i}"] .qt-m-isi`), t = new Touch({ identifier: 1, target: el, clientX: 100, clientY: 300 });
      el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true })); window.__tahan = { el, t }; }, idS2);
    await p.waitForTimeout(800);
    await p.evaluate(() => { const { el, t } = window.__tahan; el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true })); }); await p.waitForTimeout(500);
    cek(`${pre}: tekan lama masuk mode pilih dengan 1 terpilih`, (await p.$eval('.mr-pilihbar__jml', e => e.innerText).catch(() => '')).startsWith('1'));
    await klik('.mr-pilihbar [data-qt="qt-pilih-batal"]'); await p.waitForTimeout(300);
  }
  await p.evaluate(i => { const b = document.createElement('button'); b.dataset.qt = 'abaikan-cepat'; b.dataset.id = i; document.body.appendChild(b); b.click(); b.remove(); }, idS2); await p.waitForTimeout(500);
  cek(`${pre}: abaikan satu quotation`, await st(idS2) === 'diabaikan');
  // 6. dialog status riwayat: pilihan Diabaikan dan kembali ke Terkirim
  await p.evaluate(() => document.querySelector('.mr-toast__x') && document.querySelector('.mr-toast__x').click());
  await p.evaluate(() => window.__qt.gambar()); await p.evaluate(() => { const e = document.createElement('button'); e.dataset.qt = 'rw-status'; e.dataset.id = 'rw5'; document.body.appendChild(e); e.click(); e.remove(); }); await p.waitForTimeout(400);
  const opsi = await p.$$eval('[data-qt="rw-set"]', e => e.map(x => x.dataset.st));
  cek(`${pre}: dialog status riwayat punya Diabaikan dan Terkirim`, opsi.includes('diabaikan') && opsi.includes('terkirim'), opsi.join());
  await klik('[data-qt="rw-set"][data-st="diabaikan"]'); await p.waitForTimeout(500);
  cek(`${pre}: riwayat diabaikan lewat dialog`, await stRw('rw5') === 'diabaikan');
  await p.evaluate(() => { const e = document.createElement('button'); e.dataset.qt = 'rw-status'; e.dataset.id = 'rw5'; document.body.appendChild(e); e.click(); e.remove(); }); await p.waitForTimeout(400);
  await klik('[data-qt="rw-set"][data-st="terkirim"]'); await p.waitForTimeout(500);
  cek(`${pre}: riwayat kembali ke Terkirim`, await stRw('rw5') === 'terkirim');
  // revisi dari quotation diabaikan menandai induk digantikan
  await p.evaluate(() => document.querySelectorAll('.mr-toast').forEach(t => t.remove()));
  await p.evaluate(i => window.__qt._Repo.abaikan([{ x: window.__qt._Repo.baca(i), rw: false }]), idS);
  const rev = await p.evaluate(async i => { const Repo = window.__qt._Repo; try { const d = Repo.semua().find(x => x.indukId === i) || await (async () => { window.__qt._Q.id = i; return null; })(); return !!d; } catch (e) { return e.message; } }, idS);
  const induk = await p.evaluate(async i => { const Repo = window.__qt._Repo, ADA = Repo.baca(i); const b = document.createElement('button'); b.dataset.qt = 'revisi-cepat'; b.dataset.id = i; document.body.appendChild(b); b.click(); b.remove(); await new Promise(r => setTimeout(r, 600));
    const d = Repo.semua().find(x => x.indukId === i && x.status === 'draf'); if (!d) return 'tanpa draf revisi'; d.berlakuSampai = window.__ISL.hariIni().replace(/^\d{4}/, y => +y + 1); try { await Repo.simpanDraf(d); await Repo.kirim(Repo.baca(d.id)); } catch (e) { return e.message; } return Repo.baca(i).digantikanOleh ? 'ok' : 'induk belum ditandai'; }, idS);
  cek(`${pre}: revisi dari quotation diabaikan menandai induk digantikan`, induk === 'ok', induk + ' ' + rev);
  // Laporan Performa penawaran: segmen Diabaikan, jumlah segmen = total
  await p.evaluate(() => { location.hash = '#laporan'; }); await p.waitForTimeout(1200);
  const lap = await p.evaluate(() => { const t = document.querySelector('[data-lp="tab"][data-tab="penawaran"]'); if (t) t.click(); return null; }); await p.waitForTimeout(600);
  // data contoh bertanggal tetap: filter bawaan (tahun berjalan) membuangnya setelah ganti tahun
  await p.selectOption('#lp-per', 'semua'); await p.waitForTimeout(600);
  const seg = await p.evaluate(() => { const f = [...document.querySelectorAll('.lp-funnel__s')].map(e => [e.querySelector('small').textContent, +e.querySelector('b').textContent]); const k = document.querySelector('.lp-stat .mr-stat__kartu b'); return { f, total: k ? +k.textContent : -1 }; });
  cek(`${pre}: Laporan penawaran punya segmen Diabaikan dan jumlah segmen = total`, seg.f.some(x => x[0] === 'Diabaikan') && seg.f.reduce((a, x) => a + x[1], 0) === seg.total, JSON.stringify(seg));
  await p.evaluate(() => { location.hash = '#quotation'; }); await p.waitForTimeout(1000);
  // pilihan hilang saat tab berubah dan dipangkas ke baris tampil
  await lihat(); await klik('[data-qt="qt-pilih-mulai"]'); await p.waitForTimeout(200); await pilihSatu('rw1'); await p.waitForTimeout(200);
  cek(`${pre}: 1 dipilih sebelum ganti tab`, (await p.$eval('.mr-pilihbar__jml', e => e.innerText)).startsWith('1'));
  await p.evaluate(() => document.querySelector('[data-qt="m-tab"][data-v="disetujui"]').click()); await p.waitForTimeout(400);
  cek(`${pre}: ganti tab mengosongkan pilihan dan keluar mode pilih`, await p.$('.mr-pilihbar--qt') === null && !await p.$('[data-qt-pilih]'));
  await klik('[data-qt="m-tab"][data-v=""]').catch(() => {});
  cek(`${pre}: tanpa galat halaman`, p.galat.length === 0, p.galat.join(' | '));
  await p.context().close();
}

async function peran(nama, vp, mobile, b) {
  // sales: hanya miliknya; lihat saja: tanpa tombol Pilih
  const pg = { 'u-sari': { email: 'sari@isl.test', nama: 'Sari', peran: 'sales', status: 'aktif', kodeSales: 'SLS-01' } };
  const ds = data(pg); ds.qt_riwayat.rw1.pemilikUid = 'u-sari';
  let p = await buka(b, vp, mobile, 'sari@isl.test', ds, 'terang');
  await p.evaluate(() => { window.__qt._Q.view = 'list'; window.__qt.gambar(); }); await p.waitForTimeout(300);
  cek(`${nama}: sales melihat tombol Pilih`, await p.$('[data-qt="qt-pilih-mulai"]') !== null);
  await p.evaluate(() => document.querySelector('[data-qt="qt-pilih-mulai"]').click()); await p.waitForTimeout(300);
  cek(`${nama}: sales tidak punya Hapus permanen`, await p.$('[data-qt="qt-hapus-pilih"]') === null);
  const sel = id => `[data-qt-pilih="${id}"],.qt-m-isi[data-id="${id}"]`;
  for (const i of ['rw5', 'rw1']) { await p.evaluate(s => { const e = document.querySelector(s); e && e.click(); }, sel(i)); await p.waitForTimeout(150); }
  await p.evaluate(() => document.querySelector('[data-qt="qt-abaikan-pilih"]').click()); await p.waitForTimeout(600);
  const hasil = await p.evaluate(() => Object.fromEntries(window.__qt._riwayatQ().map(r => [r.id, r.statusRw])));
  cek(`${nama}: sales hanya mengabaikan miliknya`, hasil.rw1 === 'diabaikan' && hasil.rw5 !== 'diabaikan', JSON.stringify(hasil));
  await p.context().close();
  const pl = { 'u-lihat': { email: 'lihat@isl.test', nama: 'Lia', peran: 'lihat', status: 'aktif', akses: { mr: 0, qt: 1, cu: 1, dj: 0, lg: 0 } } };
  p = await buka(b, vp, mobile, 'lihat@isl.test', data(pl), 'terang');
  await p.evaluate(() => { window.__qt._Q.view = 'list'; window.__qt.gambar(); }); await p.waitForTimeout(300);
  cek(`${nama}: Lihat saja tanpa tombol Pilih`, await p.$('[data-qt="qt-pilih-mulai"]') === null);
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  for (const [nama, vp, mobile] of LAYAR) { for (const tema of ['terang', 'gelap']) await jalan(nama, vp, mobile, b, tema); await peran(nama, vp, mobile, b); }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
