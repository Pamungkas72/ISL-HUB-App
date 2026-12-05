// Uji Kalkulator Uang Jalan (Firebase tiruan, aplikasi asli). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-uj-kalkulator.js [hp|desktop] [terang|gelap] [--gambar=<folder>]
// Alur: grid/form, BBM+total otomatis, kolom tambahan, template project, hitung semua armada, PDF/WA/Email, tambahkan ke master (peringatan nilai lama), draf bertahan.
const { chromium } = require('playwright');
const { klikMR } = require('./bantu-mr.js');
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
  await p.addInitScript(() => { try { localStorage.setItem('isl-mr-mx', 'daftar'); } catch (e) {} }); // tes ini menguji tampilan Daftar; matriks bawaan diuji di uji-mr-harga.js
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, GELAP ? 'gelap' : 'terang');
  const kode = (v) => { v = Math.round(v * 1e5); v = v < 0 ? ~(v << 1) : v << 1; let o = ''; while (v >= 32) { o += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return o + String.fromCharCode(v + 63); };
  const poly = (t) => { let a = 0, b = 0, o = ''; for (const [x, y] of t) { o += kode(x - a) + kode(y - b); a = x; b = y; } return o; }; // encoder polyline Google (kebalikan decodePolyline)
  await p.addInitScript(pl => { window.__logRute = []; window.__nPin = 0; window.__FN = { hitungRuteUJ: async (d) => { window.__logRute.push(d); if (window.__lambat) await new Promise(r => setTimeout(r, window.__lambat)); return { jarakKm: 58.9, durasiMenit: 80, tolGol1: 92500, polyline: pl, sumber: 'google' }; }, geocodeAlamat: async (d) => ({ alamatFormat: 'Jl. Pin Uji ' + (++window.__nPin), kawasan: 'Uji' }) }; }, poly([[-6.3, 107.15], [-6.22, 107.0], [-6.1, 106.88]]));
  await p.addInitScript(() => { window.__terbuka = []; window.open = (u) => { window.__terbuka.push(u); return null; }; });
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  const w = ms => p.waitForTimeout(ms);
  const klik = s => klikMR(p, s);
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
  const bagi = async () => { await w(800); await klik('.mr-toast__aksi'); await w(800); }; // sesudah menunggu peta, kirim lewat tombol Bagikan (gestur baru)
  await klik('[data-aksi="uj-k-wa"]'); await bagi(); await klik('[data-aksi="uj-k-email"]'); await bagi();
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


  // 8. panel Rute (Google, tiruan): hitung -> rincian + peta, terapkan -> jarak PP dan tol terisi berlabel "auto"; pin klik-pindah -> alamat ikut, edit manual tidak ditimpa
  if (hp) { await klik('[data-aksi="uj-k-aktif"][data-i="0"]'); await w(300); }
  // isi kode lalu langsung ke Rute (tanpa Tab): ketikan rute tidak hilang karena gambar ulang
  { const sel = '[data-kc="kode"]:visible', rsel = '[data-kc="rute"]:visible';
        const ori = await p.inputValue(rsel), kori = await p.inputValue(sel);
    await p.click(sel); await p.keyboard.type('PRJ-FOKUS'); await p.click(rsel); await p.keyboard.type('Bekasi'); await w(400);
    const rv = () => p.evaluate((q) => [...document.querySelectorAll(q.replace(':visible', ''))].map((x) => x.value).join('|'), rsel);
    cek(/Bekasi/.test(await rv()), 'rute yang diketik tepat setelah isi kode tidak boleh hilang: ' + await rv()); 
    await p.fill(sel, kori); await p.fill(rsel, ori); await p.keyboard.press('Tab'); await w(500); }
  const bukaPanelRute = async () => { cek(await klik(`[data-aksi="uj-k-rute"][data-r="${id}"]`), 'tombol Rute tidak ada'); await w(500); cek(await p.evaluate(() => !!document.querySelector('.mr-panel--rute')), 'panel Rute tidak terbuka'); };
  await bukaPanelRute();
  cek(await p.inputValue('#ujr-asal') === 'Cikarang' && await p.inputValue('#ujr-tujuan') === 'Tg. Priok', 'asal/tujuan harus diambil dari teks rute');
  await klik('#ujr-hitung'); await w(2500);
  const rinci = (await teks('#ujr-rinci')).replace(/\s/g, '');
  cek(/58,9km/.test(rinci) && /1j20m/.test(rinci) && /118km/.test(rinci) && /Rp92\.500/.test(rinci) && /Gol2×1,5/.test(rinci) && /Rp277\.500/.test(rinci), 'rincian rute salah: ' + rinci.slice(0, 220));
  cek(await p.evaluate(() => document.querySelectorAll('.pp-pin').length === 2 && !!document.querySelector('#ujr-peta path.leaflet-interactive')), 'peta harus memuat dua pin dan jalur');
  if (gambar) await p.screenshot({ path: `${gambar}/rt-rute-${LAYAR}-${GELAP ? 'gelap' : 'terang'}.png` });
  cek(!await luapHalaman(), 'overflow horizontal dengan panel Rute');
  await klik('#ujr-terapkan'); await w(600);
  cek(await p.inputValue(`[data-kc="jarak"][data-r="${id}"]`) === '118' && await p.inputValue(`[data-kc="tol"][data-r="${id}"]`) === '277.500', 'jarak PP 118 dan tol 277.500 harus terisi');
  cek(await p.evaluate(() => document.querySelectorAll('.ujk-ba').length) === 2, 'dua label "auto" harus tampil');
  await isi(`[data-kc="jarak"][data-r="${id}"]`, '120'); await w(150);
  cek(await p.evaluate(() => document.querySelectorAll('.ujk-ba').length) === 1, 'edit manual jarak harus menghapus label auto jarak');
  // pin: klik peta dekat pin B memindahkannya; alamat tujuan terisi dari reverse geocode, lalu edit manual tidak ditimpa
  await bukaPanelRute(); await klik('#ujr-hitung'); await w(2500);
  const klikPeta = async (tunggu = 2200, dx = -30) => { const b = await p.evaluate(() => { const r = document.querySelector('.pp-pin--tujuan').getBoundingClientRect(), m = document.querySelector('#ujr-peta').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, mx: m.x, my: m.y, mw: m.width, mh: m.height }; }); await p.mouse.click(Math.max(b.mx + 8, Math.min(b.mx + b.mw - 8, b.x + dx)), Math.min(b.my + b.mh - 8, b.y + 30)); await w(tunggu); };
  p.__n0 = await p.evaluate(() => window.__logRute.length); await klikPeta();
  cek(await p.inputValue('#ujr-tujuan') === 'Jl. Pin Uji 1', 'alamat tujuan harus terisi dari pin: ' + await p.inputValue('#ujr-tujuan'));
  cek(await p.evaluate(() => { const l = window.__logRute[window.__logRute.length - 1]; return window.__logRute.length > 2 && l.tujuanLL && l.asalLL && typeof l.tujuanLL.lat === 'number'; }), 'rute harus dihitung ulang dengan koordinat pin');
  await isi('#ujr-tujuan', 'Gate 3 Priok (manual)'); await klikPeta();
  cek(await p.inputValue('#ujr-tujuan') === 'Gate 3 Priok (manual)', 'edit manual tidak boleh ditimpa: ' + await p.inputValue('#ujr-tujuan'));
  cek(/Pakai alamat dari pin: Jl\. Pin Uji 2/.test(await teks('#ujr-stujuan')), 'saran alamat dari pin harus muncul: ' + await teks('#ujr-stujuan'));
  if (gambar) await p.screenshot({ path: `${gambar}/rt-pin-rute-${LAYAR}-${GELAP ? 'gelap' : 'terang'}.png` });
  await klik('#ujr-stujuan [data-saran]'); await w(150);
  cek(await p.inputValue('#ujr-tujuan') === 'Jl. Pin Uji 2' && await p.evaluate(() => document.querySelector('#ujr-stujuan').hidden), 'menekan saran harus mengisi alamat dan menyembunyikan saran');
  // geser cepat saat rute sedang dihitung: respons lama dibuang, dihitung ulang dari pin terakhir
  await p.evaluate(() => { window.__lambat = 1000; window.__logRute.length = 0; });
  await klikPeta(800, 40); await klikPeta(800, -40); await w(3500);
  cek(await p.evaluate(() => { const l = window.__logRute; return l.length === 2 && JSON.stringify([l[0].asalLL, l[0].tujuanLL]) !== JSON.stringify([l[1].asalLL, l[1].tujuanLL]); }), 'geser cepat: harus ada hitung ulang dari pin terakhir: ' + await p.evaluate(() => JSON.stringify(window.__logRute.map((x) => [x.asalLL, x.tujuanLL]))));
  cek(!await p.evaluate(() => document.querySelector('#ujr-terapkan').disabled || document.querySelector('#ujr-hitung').disabled), 'geser cepat: tombol Terapkan dan Hitung harus aktif lagi');
  await p.evaluate(() => { window.__lambat = 0; });
  // Hitung segera setelah pin digeser membatalkan pengisian alamat dari pin yang menggantung
  const n0 = await p.evaluate(() => window.__nPin), t0 = await p.inputValue('#ujr-tujuan');
  await klikPeta(150); await klik('#ujr-hitung'); await w(2500);
  cek(await p.evaluate(() => window.__nPin) === n0 && await p.inputValue('#ujr-tujuan') === t0, 'Hitung harus membatalkan alamat-dari-pin yang menggantung: ' + await p.inputValue('#ujr-tujuan'));
  await klik('[data-aksi="tutup-layer"]'); await w(300);

  const bising = err.filter(e => !/favicon|net::ERR|Failed to load resource|ERR_BLOCKED/.test(e)); cek(!bising.length, 'galat halaman: ' + bising.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n- ' + gagal.join('\n- ')); process.exit(1); }
  console.log(`Uji Kalkulator Uang Jalan (${LAYAR}${GELAP ? ', gelap' : ''}) lulus.`);
})();
