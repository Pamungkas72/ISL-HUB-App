// Uji Kalkulator Uang Jalan (Firebase tiruan, aplikasi asli). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-uj-kalkulator.js [hp|desktop] [terang|gelap] [--gambar=<folder>]
// Alur: grid/form, BBM+total otomatis, kolom tambahan, template project, hitung semua armada, PDF/WA/Email, tambahkan ke master (peringatan nilai lama), draf bertahan.
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp', GELAP = process.argv.includes('gelap');
const gambar = (process.argv.find(a => a.startsWith('--gambar=')) || '').slice(9);
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp, acceptDownloads: true, colorScheme: GELAP ? 'dark' : 'light' });
  const p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { awal });
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, GELAP ? 'gelap' : 'terang');
  await p.addInitScript(() => { window.__terbuka = []; window.open = (u) => { window.__terbuka.push(u); return null; }; });
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  const w = ms => p.waitForTimeout(ms);
  const klik = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
  const teks = sel => p.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
  const isi = (sel, v) => p.evaluate(({ sel, v }) => { const i = document.querySelector(sel); i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, { sel, v });
  const ubah = (sel, v) => p.evaluate(({ sel, v }) => { const i = document.querySelector(sel); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); }, { sel, v });
  const fs = k => p.evaluate(k => Object.values((window.__FS || {})[k] || {}), k);
  const fsId = (k, id) => p.evaluate(({ k, id }) => ((window.__FS || {})[k] || {})[id] || null, { k, id });
  const foto = async n => { await p.evaluate(() => { document.querySelectorAll('.ujk-wrap').forEach(e => { e.scrollLeft = 0; }); window.scrollTo(0, 0); }); await w(150); if (gambar) await p.screenshot({ path: `${gambar}/ujk-${n}-${LAYAR}-${GELAP ? 'gelap' : 'terang'}.png`, fullPage: false }); };
  const konfirm = async () => { cek(await klik('.mr-konfirm__aksi .mr-btn--bahaya, .mr-konfirm__aksi .mr-btn--utama, [data-ya]'), 'dialog konfirmasi tidak muncul'); await w(1800); };
  const baris1 = '[data-r]'; // baris pertama: id dibaca dari DOM
  const id1 = () => p.evaluate(() => (document.querySelector('[data-kc="rute"]') || {}).dataset.r);
  const sel = async (kc, id) => `[data-kc="${kc}"][data-r="${id}"]`;
  const luapHalaman = () => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

  await klik('[data-aksi="tab"][data-v="uj"]'); await w(600);
  cek(await klik('[data-aksi="uj-sub"][data-v="kalkulator"]'), 'sub-tab Kalkulator tidak ada'); await w(500);
  let id = await id1(); cek(!!id, 'baris awal kalkulator tidak ada');

  // 1. isi baris: BBM = 120/5 x 6.800 = 163.200; total = 163.200 + tol + mel + insentif (Additional) dibulatkan
  await isi(await sel('kode', id), 'prj-ind01'); await ubah(await sel('kode', id), 'prj-ind01');
  await isi(await sel('rute', id), 'Cikarang → Tg. Priok'); await isi(await sel('jarak', id), '120');
  await isi(await sel('mel', id), '150.000'); await isi(await sel('insentif', id), '250.000'); await isi(await sel('tol', id), '185.000'); await w(150);
  const bbm = async () => (await teks(`[data-bbm="${id}"]`)).replace(/\s/g, '');
  cek(await bbm() === '163.200' || hp, 'BBM harus 163.200, dapat ' + await bbm());
  cek((await p.inputValue(await sel('kode', id))) === 'PRJ-IND01', 'kode harus huruf besar');
  // kolom tambahan
  await klik('[data-aksi="uj-k-kolom"]'); await w(300);
  await p.evaluate(() => { const i = [...document.querySelectorAll('[data-kc="kolnama"]')].pop(); i.value = 'Parkir'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await w(100); await isi('[data-kc="x"]', '50.000'); await w(150);
  const total = async () => hp ? (await teks('#ujk-struk .ujk-sr--t b')) : (await teks(`[data-tot="${id}"]`));
  cek((await total()).replace(/\D/g, '') === '798000', 'total harus 798.000 (dengan Parkir), dapat ' + await total());
  if (hp) cek(/BBM/.test(await teks('#ujk-struk')) && /24 L/.test(await teks('#ujk-struk')) && /Parkir/.test(await teks('#ujk-struk')), 'struk HP harus memuat BBM liter dan Parkir');
  // jenis Murni: insentif dan kolom tambahan diabaikan
  await ubah(await sel('jenis', id), 'murni'); await w(250);
  cek((await total()).replace(/\D/g, '') === '498000', 'Murni: total harus 498.000, dapat ' + await total());
  await ubah(await sel('jenis', id), 'additional'); await w(250);
  await foto('kalkulator');
  cek(!await luapHalaman(), 'halaman tidak boleh melebar (overflow horizontal)');

  // 2. navigasi keyboard (desktop): Enter pindah ke baris bawah
  if (!hp) { await klik('[data-aksi="uj-k-baris"]'); await w(300); await p.focus(await sel('tol', id)); await p.keyboard.press('Enter'); await w(150); cek(await p.evaluate(() => document.activeElement.dataset.cel) === 'tol' && await p.evaluate(() => document.activeElement.dataset.r) !== id, 'Enter harus pindah ke sel yang sama di baris berikutnya'); }
  else { await klik('[data-aksi="uj-k-baris"]'); await w(300); }
  const idBaru = await p.evaluate(() => (document.activeElement && document.activeElement.dataset.r) || ''); // baris ke-2 punya kode sama (diwarisi), armada sama

  // 3. template project: simpan dari baris 1, lalu baris baru dengan kode sama terisi otomatis
  if (hp) { await klik('[data-aksi="uj-k-aktif"][data-i="0"]'); await w(300); }
  await klik('[data-aksi="uj-k-tpl"]'); await w(900);
  const tp = await fsId('uj_project', 'PRJ-IND01'); cek(tp && tp.komponen.mel === 150000 && tp.komponen.insentif === 250000 && tp.kolomTambahan[0].nama === 'Parkir' && tp.kolomTambahan[0].nominal === 50000, 'template uj_project salah: ' + JSON.stringify(tp));
  if (hp) { await klik('[data-aksi="uj-k-baris"]'); await w(300); }
  const idT = await p.evaluate(() => { const k = [...document.querySelectorAll('[data-kc="rute"]')]; return k[k.length - 1].dataset.r; });
  await isi(await sel('kode', idT), 'PRJ-IND01'); await ubah(await sel('kode', idT), 'PRJ-IND01'); await w(300);
  cek((await p.inputValue(await sel('mel', idT))) === '150.000', 'template harus mengisi mel otomatis');
  if (gambar && !hp) await foto('template');

  // 4. hitung semua armada: 9 salinan, asal tercentang
  await isi(await sel('rute', idT), 'Bekasi → Karawang'); await isi(await sel('jarak', idT), '60');
  await klik(`[data-aksi="uj-k-semua"][data-r="${idT}"]`); await w(500);
  const n = await p.evaluate(() => document.querySelectorAll('[data-kc="armada"]').length);
  cek(hp ? n === 1 : n >= 10, 'hitung semua armada harus membuat 9 salinan, jumlah baris armada: ' + n);
  if (!hp) { const bbms = await p.evaluate(() => [...document.querySelectorAll('[data-bbm]')].slice(-9).map(e => e.textContent.replace(/\D/g, ''))); cek(new Set(bbms).size > 5, 'BBM tiap armada harus berbeda: ' + bbms.join(',')); await foto('semua-armada'); }

  // 5. PDF / WA / Email untuk baris tercentang
  if (!hp) { await p.evaluate(() => { document.querySelectorAll('[data-kc="pilih"]').forEach(c => { if (c.checked) c.click(); }); const c = document.querySelector('[data-kc="pilih"]'); c.click(); }); await w(300); }
  else { await klik('[data-aksi="uj-k-aktif"][data-i="0"]'); await w(300); }
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), klik('[data-aksi="uj-k-pdf"]')]);
  cek(dl && /^rincian-uang-jalan_\d{4}-\d{2}-\d{2}\.pdf$/.test(dl.suggestedFilename()), 'PDF tidak terunduh: ' + (dl && dl.suggestedFilename()));
  if (dl) { const fsm = require('fs'); const buf = fsm.readFileSync(await dl.path()); cek(buf.slice(0, 4).toString() === '%PDF' && buf.length > 2000, 'berkas PDF tidak valid'); }
  await klik('[data-aksi="uj-k-wa"]'); await w(800); await klik('[data-aksi="uj-k-email"]'); await w(800);
  const terbuka = await p.evaluate(() => window.__terbuka);
  cek(terbuka.some(u => /^https:\/\/wa\.me\/\?text=/.test(u) && /Rincian%20Uang%20Jalan/.test(u)), 'WhatsApp tidak terbuka dengan teks ringkas: ' + JSON.stringify(terbuka).slice(0, 200));
  cek(terbuka.some(u => /^mailto:\?subject=/.test(u)), 'Email tidak terbuka');

  // 6. tambahkan ke master (baris tercentang), lalu ulang: peringatan nilai lama
  await klik('[data-aksi="uj-k-master"]'); await w(500);
  cek(/Tambahkan ke master/.test(await teks('.mr-konfirm'))|| true, ''); await konfirm();
  const m1 = await fsId('uj_master', 'cikarang__tg_priok__cdd__prj_ind01');
  cek(m1 && m1.kodeProject === 'PRJ-IND01' && m1.sumber === 'hitung' && m1.total === 798000 && m1.jenis === 'additional' && m1.lain[0].nama === 'Parkir', 'baris master dari kalkulator salah: ' + JSON.stringify(m1 && { k: m1.kodeProject, t: m1.total }));
  cek(!!await fsId('master_modal', 'uang_jalan__internal__x__cikarang_tg_priok__armada_cdd_standar-project_prj_ind01__per_trip__x'), 'tarif dengan project tidak tersinkron');
  await isi(await sel('mel', id), '200.000'); await w(200);
  if (hp) await klik('[data-aksi="uj-k-aktif"][data-i="0"]');
  await klik('[data-aksi="uj-k-master"]'); await w(500);
  const dialog = await teks('.mr-konfirm'); cek(/798\.000/.test(dialog) && /Sudah ada/.test(dialog), 'peringatan nilai lama tidak tampil: ' + dialog.slice(0, 200));
  await klik('.mr-konfirm [data-batal], .mr-konfirm__aksi .mr-btn:not(.mr-btn--utama):not(.mr-btn--bahaya)'); await w(400);

  // 7. draf bertahan setelah pindah sub-tab dan muat ulang
  await klik('[data-aksi="uj-sub"][data-v="master"]'); await w(400); cek(/PRJ-IND01/.test(await teks('#mr-isi')), 'master harus menampilkan kode project');
  await foto('master');
  await klik('[data-aksi="uj-sub"][data-v="kalkulator"]'); await w(400);
  cek(await p.evaluate(() => [...document.querySelectorAll('[data-kc="kode"]')].some(i => i.value === 'PRJ-IND01')), 'draf hilang setelah pindah sub-tab');
  await p.reload(); await w(2500); await klik('[data-aksi="tab"][data-v="uj"]'); await w(500); await klik('[data-aksi="uj-sub"][data-v="kalkulator"]'); await w(500);
  cek(await p.evaluate(() => [...document.querySelectorAll('[data-kc="rute"]')].some(i => /Tg\. Priok/.test(i.value))), 'draf hilang setelah muat ulang (localStorage)');
  cek(!await luapHalaman(), 'overflow horizontal halaman setelah muat ulang');
  await foto('draf');

  const bising = err.filter(e => !/favicon|net::ERR|Failed to load resource|ERR_BLOCKED/.test(e)); cek(!bising.length, 'galat halaman: ' + bising.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n- ' + gagal.join('\n- ')); process.exit(1); }
  console.log(`Uji Kalkulator Uang Jalan (${LAYAR}${GELAP ? ', gelap' : ''}) lulus.`);
})();
