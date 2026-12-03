// Uji Master Rute > Pengaturan biaya (Firebase tiruan, aplikasi asli). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-biaya.js [hp|desktop]
// Alur: sub-tab, tiap bagian tampil, ubah solar + riwayat, komponen, penyeberangan (seed + tambah), tarif tol, banner 3 bulanan hilang setelah Cek, Kalkulator terisi bawaan.
const { chromium } = require('playwright');
const { klikMR } = require('./bantu-mr.js');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const jmlKapal = JSON.parse(fs.readFileSync(PUBLIK + 'data/penyeberangan.json', 'utf8')).length;
const adaTol = fs.existsSync(PUBLIK + 'data/tarif-tol.json') ? (JSON.parse(fs.readFileSync(PUBLIK + 'data/tarif-tol.json', 'utf8')).ruas || []).length : 0;
const lama = new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10);
const data = { ...awal, uj_pengaturan: { umum: { solar: 6800, dicekSolar: lama, dicekKapal: lama, rasio: { cdd: 5.5 }, insentifArmada: { cdd: 200000 } } } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp });
  const p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { awal: data });
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  const w = ms => p.waitForTimeout(ms);
  const klik = s => klikMR(p, s);
  const isi = (s, v) => p.evaluate(({ s, v }) => { const i = document.querySelector(s); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, { s, v });
  const teks = s => p.evaluate(q => (document.querySelector(q) || {}).textContent || '', s);
  const fs_ = k => p.evaluate(k => Object.values((window.__FS || {})[k] || {}), k);
  const umum = () => p.evaluate(() => (window.__FS.uj_pengaturan || {}).umum || {});
  const luap = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const sub = async v => { cek(await klik(`[data-aksi="uj-b-sub"][data-v="${v}"]`), 'menu ' + v + ' tidak ada'); await w(400); };
  const hariIni = await p.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()));

  // 1. tab dan sub-tab
  cek(await klik('[data-aksi="tab"][data-v="uj"]'), 'tab Master Rute tidak ada'); await w(900);
  cek(/Master Rute/.test(await p.evaluate(() => [...document.querySelectorAll('[data-aksi="tab"][data-v="uj"]')].map(e => e.textContent).join())), 'label tab bukan Master Rute');
  if (hp) { await klik('[data-aksi="m-pilih-uj"]'); await w(500); }
  for (const v of ['master', 'kalkulator', 'harga', 'biaya']) cek(!!await p.$(`[data-aksi="uj-sub"][data-v="${v}"]`), 'sub-tab ' + v + ' tidak ada');
  if (hp) { await klik('[data-aksi="m-tutup"]'); await w(400); }
  cek(!!await p.$('[data-mrb-banner]'), 'banner pengingat 3 bulanan tidak tampil (dicek 100 hari lalu)');
  await klik('[data-aksi="uj-sub"][data-v="harga"]'); await w(300); cek(!!await p.$('#mr-daftar-harga'), 'wadah #mr-daftar-harga tidak ada');
  await klik('[data-aksi="uj-sub"][data-v="biaya"]'); await w(1200);
  cek(await p.$$eval('[data-aksi="uj-b-sub"]', l => l.length) === 6, 'menu Pengaturan biaya harus 6 bagian');

  // 2. solar: ubah, tersimpan, riwayat (nama, bukan email)
  cek(!!await p.$('#mrb-solar'), 'bagian Solar tidak tampil'); await isi('#mrb-solar', '7.000'); await klik('[data-aksi="uj-b-solar"]'); await w(800);
  let u = await umum(); cek(u.solar === 7000 && u.dicekSolar === hariIni, 'solar/dicekSolar tidak tersimpan: ' + JSON.stringify(u));
  let riw = await fs_('mr_biaya_riwayat'); cek(riw.length === 1 && /Solar/.test(riw[0].teks) && riw[0].oleh && !/@/.test(riw[0].oleh) && riw[0].waktu, 'riwayat solar salah: ' + JSON.stringify(riw));

  // 3. tipe unit
  await sub('unit');
  cek(await p.$$eval('[data-mrb-rasio]', l => l.length) === 7, 'tipe unit harus 7 baris');
  cek(await p.inputValue('[data-mrb-rasio="cdd"]') === '5,5' && /Gol VI/.test(await teks('#mrb-isi')) && /Gol VIII/.test(await teks('#mrb-isi')), 'rasio CDD 5,5 atau golongan penyeberangan tidak tampil');
  await isi('[data-mrb-ins="fu"]', '250.000'); await klik('[data-aksi="uj-b-unit"]'); await w(800);
  u = await umum(); cek(u.insentifArmada && u.insentifArmada.fu === 250000 && u.insentifArmada.cdd === 200000, 'insentif Fuso tidak tersimpan: ' + JSON.stringify(u.insentifArmada));
  cek(!await luap(), 'overflow horizontal di Tipe unit');

  // 4. komponen tambahan
  await sub('komp'); await klik('[data-aksi="uj-b-komp-tambah"]'); await w(300);
  await isi('[data-mrb-krow="0"] [data-k="nama"]', 'Uang makan'); await isi('[data-mrb-krow="0"] [data-k="satuan"]', 'hari'); await isi('[data-mrb-krow="0"] [data-k="nilai"]', '75.000');
  await klik('[data-aksi="uj-b-komp"]'); await w(800);
  u = await umum(); cek(Array.isArray(u.komponen) && u.komponen.length === 1 && u.komponen[0].nama === 'Uang makan' && u.komponen[0].satuan === 'hari' && u.komponen[0].nilai === 75000, 'komponen tidak tersimpan: ' + JSON.stringify(u.komponen));

  // 5. penyeberangan: seed dari berkas, cari, tambah
  await sub('kapal'); await w(300);
  cek((await fs_('mr_penyeberangan')).length === jmlKapal, 'penyeberangan harus terisi dari berkas JSON (' + jmlKapal + ')');
  await isi('#mrb-cari', 'Merak'); await w(300); cek(await p.$$eval('.mrb-kartu', l => l.length) >= 1 && /Merak/.test(await teks('#mrb-isi')), 'pencarian Merak tidak menemukan lintasan');
  await isi('#mrb-cari', ''); await klik('[data-aksi="uj-b-kapal-baru"]'); await w(400);
  await isi('#mrb-f-asal', 'Tes A'); await isi('#mrb-f-tujuan', 'Tes B'); for (const [g, v] of [['V', '1.000.000'], ['VI', '2.000.000'], ['VII', '3.000.000'], ['VIII', '4.000.000']]) await isi(`[data-mrb-g="${g}"]`, v);
  await klik('#mrb-f-simpan'); await w(900);
  const kb = (await fs_('mr_penyeberangan')).find(k => k.asal === 'Tes A'); cek(kb && kb.tarif.VIII === 4000000 && kb.id === 'tes_a_tes_b', 'penyeberangan baru tidak tersimpan');

  // 6. tarif tol: bagian tampil, catatan, tambah ruas
  await sub('tol'); await w(300);
  cek(/Dipakai bila data Google belum tersedia/.test(await teks('#mrb-isi')) && /Blind Van/.test(await teks('#mrb-isi')) && /Trailer Tronton/.test(await teks('#mrb-isi')), 'catatan atau pemetaan golongan tol tidak tampil');
  cek(adaTol === 0 || (await fs_('mr_tarif_tol')).length === adaTol, 'tarif tol harus terisi dari berkas JSON (' + adaTol + ')');
  await klik('[data-aksi="uj-b-tol-baru"]'); await w(400); await isi('#mrb-f-nama', 'Ruas Uji'); await isi('#mrb-f-kor', 'Trans Jawa');
  for (const [g, v] of [['I', '10.000'], ['II', '15.000'], ['III', '15.000'], ['IV', '20.000'], ['V', '20.000']]) await isi(`[data-mrb-g="${g}"]`, v);
  await klik('#mrb-f-simpan'); await w(900);
  const tb = (await fs_('mr_tarif_tol')).find(t => t.nama === 'Ruas Uji'); cek(tb && tb.koridor === 'Trans Jawa' && tb.tarif.I === 10000 && tb.tarif.V === 20000, 'ruas tol tidak tersimpan: ' + JSON.stringify(tb));
  cek(/Ruas Uji/.test(await teks('#mrb-isi')), 'ruas tol baru tidak tampil di daftar');

  // 7. riwayat memuat semua perubahan
  await sub('riw'); const rt = await teks('#mrb-isi');
  cek(/Solar/.test(rt) && /Komponen baru/.test(rt) && /Penyeberangan baru/.test(rt) && /Ruas tol baru/.test(rt), 'riwayat tidak memuat semua perubahan: ' + rt.slice(0, 200));
  cek(!/@/.test(rt), 'riwayat menampilkan email');

  // 8. banner: solar sudah hari ini, penyeberangan masih lama; "Cek" penyeberangan menghilangkan banner
  cek(!!await p.$('[data-mrb-banner]'), 'banner harus masih ada (penyeberangan belum dicek)');
  await sub('kapal'); await klik('[data-aksi="uj-b-cek"][data-v="kapal"]'); await w(800);
  u = await umum(); cek(u.dicekKapal === hariIni, 'dicekKapal tidak diperbarui');
  cek(!await p.$('[data-mrb-banner]'), 'banner harus hilang setelah Cek');

  // 9. Kalkulator: baris baru terisi insentif, rasio, komponen dari pengaturan
  await klik('[data-aksi="uj-sub"][data-v="kalkulator"]'); await w(500);
  await klik('[data-aksi="uj-k-baris"]'); await w(500);
  const kal = await p.evaluate(() => { const l = s => [...document.querySelectorAll(s)]; const ins = l('[data-kc="insentif"]'), ras = l('[data-kc="rasio"]'), mk = l('[data-kc="x"]'); return { ins: ins.length ? ins[ins.length - 1].value : null, ras: ras.length ? ras[ras.length - 1].placeholder : null, mk: mk.length ? mk[mk.length - 1].value : null }; });
  cek(kal.ins === '200.000' && kal.ras === '5,5' && kal.mk === '75.000', 'baris Kalkulator baru tidak terisi bawaan: ' + JSON.stringify(kal));
  cek(!await luap(), 'overflow horizontal di Kalkulator');
  cek(!err.length, 'galat konsol: ' + err.join(' | ').slice(0, 400));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-biaya [${LAYAR}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
