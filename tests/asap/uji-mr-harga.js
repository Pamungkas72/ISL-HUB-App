// Uji Master Rute > matriks Uang jalan dan Daftar harga (Firebase tiruan, aplikasi asli, jarak lewat stub __FN). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-harga.js [hp|desktop]
// Alur: matriks (nilai tersimpan, "— hitung", rincian, Kalkulator terisi, daftar lama), Daftar harga (zona, hitungan, margin hanya bila ada uang jalan, edit harga, Excel, PDF), Buat quotation (Trailer + Distribusi).
const { chromium } = require('playwright');
const { klikMR } = require('./bantu-mr.js');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const wil = JSON.parse(require('fs').readFileSync(PUBLIK + 'data/wilayah-kabkota.json', 'utf8'));
const KODE = wil.find(w => w.nama === 'Kota Semarang').kode;
const uj = { id: 'x', pickup: 'Depo Cikarang', tujuan: 'Kota Semarang', rute: 'Depo Cikarang → Kota Semarang', armada: 'cdd', armadaNama: 'CDD Standar', grup: 'Mobil kecil', kodeProject: '', jenis: 'murni', digaji: true, jarak: 850, rasio: 5, solar: 6800, tol: 100000, mel: 50000, total: 1306000, sumber: 'hitung' };
const data = { ...awal,
  profil_fasilitas: { pf1: { nama: 'Depo Cikarang', jenis: 'depo', status: 'tersedia', koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, fotos: [], lampiran: [], fasilitas: {} } },
  uj_master: { depo_cikarang__kota_semarang__cdd: uj },
  uj_pengaturan: { umum: { solar: 6800, rasio: {}, insentifArmada: { cdd: 200000 }, komponen: [{ nama: 'Mel', satuan: 'rit', nilai: 100000 }, { nama: 'Makan', satuan: 'hari', nilai: 75000 }], dicekSolar: new Date().toISOString().slice(0, 10), dicekKapal: new Date().toISOString().slice(0, 10) } } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp, acceptDownloads: true });
  const p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { awal: data });
  await p.addInitScript(() => { window.__panggil = []; window.__FN = { hitungJarakMR: d => { window.__panggil.push(d.tujuan.length); return { hasil: d.tujuan.map(t => ({ kode: t.kode, jarakKm: 425, tolPerGol: { I: 100000 }, tolPerArmada: { bv: 100000, cde: 100000, cdd: 150000, fu: 150000, tr: 200000, te: 250000, tt: 250000 }, sumberTol: 'tabel', tolPerkiraan: false, penyeberangan: [], sumber: 'google' })) }; } }; });
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  const w = ms => p.waitForTimeout(ms);
  const klik = s => klikMR(p, s);
  const teks = s => p.evaluate(q => (document.querySelector(q) || {}).textContent || '', s);
  const fs_ = k => p.evaluate(k => Object.values((window.__FS || {})[k] || {}), k);
  const luap = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const isiH = (kode, k, v) => p.evaluate(({ kode, k, v }) => { const i = document.querySelector(`input[data-mrh-h="${kode}|${k}"]`); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); }, { kode, k, v });
  const nilaiH = (kode, k) => p.evaluate(({ kode, k }) => { const i = document.querySelector(`input[data-mrh-h="${kode}|${k}"]`); if (!i) return null; const n = i.nextElementSibling; return { v: i.value, m: n ? n.textContent : '' }; }, { kode, k });
  const centang = (sel, on = true) => p.evaluate(({ sel, on }) => { const i = document.querySelector(sel); if (i && i.checked !== on) i.click(); return !!i; }, { sel, on });

  // 1. matriks Uang jalan (bawaan)
  cek(await klik('[data-aksi="tab"][data-v="uj"]'), 'tab Master Rute tidak ada'); await w(1800);
  // HP selalu Daftar (tanpa toggle, spesifikasi tata letak Opsi C); matriks hanya desktop
  if (hp) cek(!await p.$('[data-aksi="uj-h-mx"]') && !!await p.$('.ujm-kl'), 'HP harus Daftar tanpa toggle');
  else {
  cek(!!await p.$('[data-aksi="uj-h-mx"][data-v="matriks"].is-aktif'), 'matriks bukan tampilan bawaan');
    const mx = await teks('#mr-isi');
    cek(/Depo Cikarang → Kota Semarang/.test(mx) && /Rp1\.306\.000/.test(mx), 'matriks tidak menampilkan rute dan uang jalan tersimpan');
    cek(await p.$$eval('.mrh-hitung', l => l.length) === 6, 'sel kosong "— hitung" harus 6 (7 tipe unit, 1 terisi)');
    cek(await p.$$eval('.mrh-hitung', l => l.every(b => /hitung/.test(b.textContent))), 'label sel kosong bukan "— hitung"');
    cek(!await luap(), 'overflow horizontal di matriks');
    await klik('.ujm-sel'); await w(500); cek(/Rincian uang jalan/.test(await teks('.mr-panel, [role="dialog"]') + await teks('body')) && /1\.156\.000|BBM/.test(await teks('body')), 'klik nilai tidak membuka rincian komponen');
    await klik('[data-aksi="tutup-layer"]'); await w(300);
    await klik('.mrh-hitung'); await w(700);
    cek(/Kalkulator/.test(await p.evaluate(() => (document.querySelector('.mrl-pil b') || document.querySelector('.mrl__m.is-aktif span') || {}).textContent)) && /Depo Cikarang → Kota Semarang/.test(await p.evaluate(() => [...document.querySelectorAll('input')].map(i => i.value).join('|'))), 'sel kosong tidak membuka Kalkulator terisi rute');
    await klik('[data-aksi="uj-sub"][data-v="master"]'); await w(500);
    await klik('[data-aksi="uj-h-mx"][data-v="daftar"]'); await w(500);
    cek(!!await p.$('.ujm-mtx, .ujm-kl'), 'tampilan daftar lama hilang');
    await klik('[data-aksi="uj-h-mx"][data-v="matriks"]'); await w(300);
  }

  // 2. Daftar harga
  await klik('[data-aksi="uj-sub"][data-v="harga"]'); await w(1500);
  cek(!!await p.$('#mr-daftar-harga select[data-mrh="asal"]'), 'pilihan asal muat tidak ada');
  cek(/Depo Cikarang/.test(await p.evaluate(() => document.querySelector('select[data-mrh="asal"]').selectedOptions[0].textContent)), 'asal muat bukan Lokasi dari Master Rate');
  cek(await centang('input[data-mrh="zona"][data-v="Jawa Tengah & DIY"]'), 'zona Jawa Tengah & DIY tidak ada'); await w(1500);
  const jml = await p.$$eval(hp ? '.mrh-kartu' : '.mrh-tbl tbody tr', l => l.length);
  cek(jml === 30, 'zona dipilih: harus 30 rute terlihat (lazy), ada ' + jml);
  const pg = await p.evaluate(() => window.__panggil);
  cek(pg.length === 2 && pg.every(n => n === 30), 'jarak hanya untuk baris terlihat: 30 awal + 30 zona, tiap panggilan maksimal 50: ' + JSON.stringify(pg));
  const cnt = await teks('.mrh-chip.is-on em'); cek(cnt === '40', 'jumlah kota zona harus 40, ada ' + cnt);
  await p.fill('input[data-mrh="cari"]', 'Kota Semarang'); await w(1200);
  cek(await p.$$eval(hp ? '.mrh-kartu' : '.mrh-tbl tbody tr', l => l.length) === 1, 'pencarian harus menyisakan 1 rute');
  // cost CDD: solar 425x2/5x6800=1.156.000 + tol 2x150.000 + insentif 200.000 + mel 100.000 + makan 75.000 (1 hari) = 1.831.000; markup distribusi 10% => 2.015.000
  let c = await nilaiH(KODE, 'cdd'); cek(c && c.v === '2.015.000', 'harga saran CDD harus 2.015.000: ' + JSON.stringify(c));
  cek(c && /35%/.test(c.m), 'margin CDD harus 35% (ada uang jalan tersimpan): ' + JSON.stringify(c));
  c = await nilaiH(KODE, 'fu'); cek(c && /estimasi/.test(c.m) && !/%/.test(c.m), 'tanpa uang jalan harus berlabel estimasi tanpa persen: ' + JSON.stringify(c));
  cek(!await luap(), 'overflow horizontal di Daftar harga');
  // kolom
  await centang('input[data-mrh="kol"][data-v="bv"]', false); await w(300); cek(!await p.$(`input[data-mrh-h="${KODE}|bv"]`), 'kolom Blind Van harusnya tersembunyi');
  await centang('input[data-mrh="kol"][data-v="bv"]', true); await w(300);
  // edit harga
  await isiH(KODE, 'cdd', '2.100.000'); await w(900);
  const ov = await fs_('mr_harga'); cek(ov.length === 1 && ov[0].harga === 2100000 && ov[0].armada === 'cdd' && ov[0].diubahOleh && !/@/.test(ov[0].diubahOleh) && ov[0].diubahPada, 'override tidak tersimpan: ' + JSON.stringify(ov));
  c = await nilaiH(KODE, 'cdd'); cek(c && c.v === '2.100.000' && /38%/.test(c.m), 'harga manual/margin tidak diperbarui: ' + JSON.stringify(c));
  cek(await p.evaluate(() => window.ISLMasterRute.hargaSaran('Depo Cikarang', 'Kota Semarang', 'cdd')) === 2100000, 'hargaSaran quotation harus memakai override');
  // Excel dan PDF
  await p.waitForFunction(() => window.XLSX && window.jspdf, null, { timeout: 15000 }).catch(() => {});
  for (const [aksi, ekst] of [['uj-h-xls', /\.xlsx$/], ['uj-h-pdf', /\.pdf$/]]) {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), klik(`[data-aksi="${aksi}"]`)]);
    cek(dl && ekst.test(dl.suggestedFilename()), aksi + ' tidak mengunduh berkas: ' + (dl && dl.suggestedFilename()));
  }

  // 3. Buat quotation: Trailer (te, tt) + Distribusi
  await centang(`input[data-mrh="pilih"][data-v="${KODE}"]`); await w(400);
  cek(await klik('[data-aksi="uj-h-qt"]'), 'tombol Buat quotation tidak ada'); await w(500);
  cek(/Trucking Trailer/.test(await teks('body')) && /Trucking Distribusi/.test(await teks('body')), 'modal tidak membagi per lini');
  await p.selectOption('#mrh-cust', 'c1'); await klik('#mrh-lanjut'); await w(3500);
  const qs = await p.evaluate(() => window.__qt._f.DB.list.map(q => ({ lini: q.formLini && q.formLini.lini, status: q.status, cust: q.customerId, s: q.formLini && q.formLini.s })));
  cek(qs.length === 2 && qs.every(q => q.status === 'draf' && q.cust === 'c1'), 'harus ada 2 draf quotation untuk customer: ' + JSON.stringify(qs.map(q => [q.lini, q.status])));
  const d = qs.find(q => q.lini === 'distribusi_kecil'), t = qs.find(q => q.lini === 'trucking_trailer');
  const rd = d && d.s.bodies.boxdry.rows[0], rt = t && t.s.rows['2'][0];
  cek(rd && rd.tujuan === 'Kota Semarang' && rd.asal === 'Depo Cikarang' && rd.h.CDD === 2100000 && rd.h.FUSO > 0 && rd.h['Blind Van'] > 0 && rd.h.Tronton > 0, 'draf Distribusi salah: ' + JSON.stringify(rd));
  cek(rt && /Kota Semarang/.test(rt.rute) && rt.h20 > 0 && rt.h40 > 0 && t.s.off && t.s.off['2'] === undefined, 'draf Trailer salah: ' + JSON.stringify(rt));
  cek(!err.length, 'galat konsol: ' + err.join(' | ').slice(0, 400));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-harga [${LAYAR}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
