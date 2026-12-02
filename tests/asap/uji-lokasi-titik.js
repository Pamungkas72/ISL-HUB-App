// Uji titik peta otomatis di Lokasi (Firebase tiruan, geocodeAlamat tiruan). Jalankan: NODE_PATH=<playwright> node tests/asap/uji-lokasi-titik.js [hp|desktop] [gelap] [--gambar=<folder>]
// Alur: cari titik dari alamat, pin klik-pindah + alamat ikut pin (edit manual tidak ditimpa), simpan, geocode otomatis saat simpan (gagal = tetap tersimpan), "Isi titik semua fasilitas".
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
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp, colorScheme: GELAP ? 'dark' : 'light' });
  const p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { awal });
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, GELAP ? 'gelap' : 'terang');
  await p.addInitScript(() => { window.__nPin = 0; window.__galatGeo = false; window.__FN = { geocodeAlamat: async (d) => { if (window.__galatGeo) { const e = new Error('Google tidak menemukan titik untuk alamat ini.'); e.code = 'functions/not-found'; throw e; } return d.lat !== undefined ? { alamatFormat: 'Jl. Pin Uji ' + (++window.__nPin) } : { lat: -6.1043, lng: 106.9572, alamatFormat: 'Jl. Marunda Makmur 8, Jakarta Utara' }; } }; });
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  const w = ms => p.waitForTimeout(ms);
  const klik = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
  const teks = sel => p.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
  const isi = (sel, v) => p.evaluate(({ sel, v }) => { const i = document.querySelector(sel); i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, { sel, v });
  const fs = () => p.evaluate(() => Object.values((window.__FS || {}).profil_fasilitas || {}));
  const foto = async n => { if (gambar) await p.screenshot({ path: `${gambar}/rt-${n}-${LAYAR}-${GELAP ? 'gelap' : 'terang'}.png` }); };
  const luap = () => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  const bukaForm = async () => { await klik('[data-aksi="lokasi-tambah"]'); await w(600); await klik('[data-ptahap="lokasi"]'); await w(500); };
  const klikPeta = async () => { const b = await p.evaluate(() => { const m = document.querySelector('#p-peta-mini').getBoundingClientRect(), r = document.querySelector('#p-peta-mini .pp-pin'); const q = r ? r.getBoundingClientRect() : null; return { mx: m.x, my: m.y, mw: m.width, mh: m.height, px: q ? q.x + q.width / 2 : m.x + m.width / 2, py: q ? q.y + q.height / 2 : m.y + m.height / 2 }; }); await p.mouse.click(Math.min(b.mx + b.mw - 10, b.px + 40), Math.min(b.my + b.mh - 10, b.py + 30)); await w(1800); };

  await klik('[data-aksi="tab"][data-v="lokasi"]'); await w(600);
  // 1. cari titik dari alamat -> lencana + pin
  await bukaForm(); await isi('#p-nama', 'Depo Uji Marunda'); await isi('#p-alamat', 'Jl. Marunda Makmur 8, Jakarta Utara');
  cek(/Belum ada titik/.test(await teks('#p-titik-lencana')), 'lencana awal harus "Belum ada titik"');
  await klik('#p-cari-titik'); await w(2200);
  cek(/Titik ditemukan/.test(await teks('#p-titik-lencana')) && /-6\.10430, 106\.95720/.test(await teks('#p-titik-info')), 'titik tidak ditemukan: ' + await teks('#p-titik-info'));
  cek(await p.evaluate(() => document.querySelectorAll('#p-peta-mini .pp-pin').length) === 1, 'peta mini harus punya satu pin');
  await foto('lokasi'); cek(!await luap(), 'overflow horizontal di form Lokasi');
  // 2. klik peta memindahkan pin; alamat sudah diketik manual -> tidak ditimpa, saran muncul
  await isi('#p-alamat', 'Jl. Marunda Makmur 8 (gerbang belakang)'); await klikPeta();
  cek(await p.inputValue('#p-alamat') === 'Jl. Marunda Makmur 8 (gerbang belakang)', 'alamat manual tidak boleh ditimpa');
  cek(/Pakai alamat dari pin: Jl\. Pin Uji 1/.test(await teks('#p-saran-alamat')), 'saran alamat pin harus muncul: ' + await teks('#p-saran-alamat'));
  cek(!/-6\.10430, 106\.95720/.test(await teks('#p-titik-info')), 'koordinat harus berubah mengikuti pin');
  await foto('pin-lokasi');
  await klik('#p-saran-alamat [data-saran]'); await w(150);
  cek(await p.inputValue('#p-alamat') === 'Jl. Pin Uji 1', 'menekan saran harus mengisi alamat');
  await klikPeta(); cek(await p.inputValue('#p-alamat') === 'Jl. Pin Uji 2', 'alamat belum diedit manual harus mengikuti pin: ' + await p.inputValue('#p-alamat'));
  // 3. simpan: koordinat tersimpan
  await klik('#p-simpan'); await w(2000);
  let d = (await fs()).find(x => x.nama === 'Depo Uji Marunda'); cek(d && d.koordinat && typeof d.koordinat.lat === 'number' && d.koordinat.lat !== -6.1043, 'koordinat pin harus tersimpan: ' + JSON.stringify(d && d.koordinat));
  // 3b. link Maps menggantikan titik; mengganti link memindahkan pin; koordinat tertulis dari link
  await bukaForm(); await isi('#p-nama', 'Depo Link'); await isi('#p-maps', '-6.2, 106.9'); await w(500);
  cek(/Titik ditemukan/.test(await teks('#p-titik-lencana')) && await p.evaluate(() => !!document.querySelector('#p-peta-mini .pp-pin')), 'link Maps harus mengisi titik dan pin');
  await isi('#p-maps', '-6.3, 107.2'); await w(400);
  cek(/-6\.30000, 107\.20000/.test(await teks('#p-titik-info')), 'ganti link Maps harus memindahkan titik: ' + await teks('#p-titik-info'));
  await klik('#p-simpan'); await w(2000);
  d = (await fs()).find(x => x.nama === 'Depo Link'); cek(d && d.koordinat && d.koordinat.lat === -6.3 && d.koordinat.lng === 107.2, 'koordinat dari link harus tersimpan: ' + JSON.stringify(d && d.koordinat));
  // 3c. alamat yang sudah ada dianggap manual: pin digeser -> tidak ditimpa, saran muncul (tombol ubah hanya di desktop)
  if (!hp) {
    cek(await p.evaluate(() => { const b = [...document.querySelectorAll('[data-aksi="lokasi-edit"]')].find((x) => /Depo Uji Marunda/.test(x.getAttribute('aria-label'))); if (b) b.click(); return !!b; }), 'tombol ubah Depo Uji Marunda tidak ada'); await w(600); await klik('[data-ptahap="lokasi"]'); await w(500);
    const a0 = await p.inputValue('#p-alamat'); await klikPeta();
    cek(a0 && await p.inputValue('#p-alamat') === a0 && /Pakai alamat dari pin/.test(await teks('#p-saran-alamat')), 'alamat awal tidak boleh ditimpa dan saran muncul: ' + await p.inputValue('#p-alamat'));
    await klik('[data-aksi="tutup-layer"]'); await w(300);
  }
  // 4. simpan tanpa titik + alamat terisi -> geocode otomatis; saat gagal tetap tersimpan
  await bukaForm(); await isi('#p-nama', 'Depo Auto'); await isi('#p-alamat', 'Jl. Raya Cikarang 1'); await klik('#p-simpan'); await w(2000);
  d = (await fs()).find(x => x.nama === 'Depo Auto'); cek(d && d.koordinat && d.koordinat.lat === -6.1043, 'geocode otomatis saat Simpan gagal: ' + JSON.stringify(d && d.koordinat));
  await p.evaluate(() => { window.__galatGeo = true; });
  await bukaForm(); await isi('#p-nama', 'Depo Tanpa Titik'); await isi('#p-alamat', 'Alamat tidak dikenal'); await klik('#p-simpan'); await w(2000);
  d = (await fs()).find(x => x.nama === 'Depo Tanpa Titik'); cek(d && !d.koordinat, 'geocode gagal: fasilitas tetap tersimpan tanpa titik');
  // 5. isi titik semua fasilitas
  await p.evaluate(() => { window.__galatGeo = false; }); await w(300);
  cek(/Isi titik semua fasilitas \(1\)/.test(await teks('[data-aksi="pf-isi-titik"]')), 'tombol "Isi titik semua" harus menyebut 1 fasilitas: ' + await teks('[data-aksi="pf-isi-titik"]'));
  await foto('lokasi-isi-semua');
  await klik('[data-aksi="pf-isi-titik"]'); await w(2500);
  d = (await fs()).find(x => x.nama === 'Depo Tanpa Titik'); cek(d && d.koordinat && d.koordinat.lat === -6.1043, 'isi titik semua harus mengisi koordinat');
  cek(!await p.evaluate(() => !!document.querySelector('[data-aksi="pf-isi-titik"]')), 'tombol harus hilang setelah semua punya titik');
  cek(!await luap(), 'overflow horizontal di daftar Lokasi');
  const bising = err.filter(e => !/favicon|net::ERR|Failed to load resource|ERR_BLOCKED/.test(e)); cek(!bising.length, 'galat halaman: ' + bising.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n- ' + gagal.join('\n- ')); process.exit(1); }
  console.log(`Uji titik Lokasi (${LAYAR}${GELAP ? ', gelap' : ''}) lulus.`);
})();
