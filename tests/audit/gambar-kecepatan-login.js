// Gambar usulan desain "kecepatan login" (docs/kesepakatan/kecepatan-login.md): aplikasi ASLI + Firebase tiruan, DOM diubah untuk meniru keadaan baru (kode aplikasi tidak diubah).
// Jalankan: NODE_PATH=<folder node_modules berisi playwright> node tests/audit/gambar-kecepatan-login.js [--adegan=teks]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep; fs.mkdirSync(OUT, { recursive: true });
const SARING = (process.argv.find(a => a.startsWith('--adegan=')) || '').slice(9);
const tunggu = (p, ms = 350) => p.waitForTimeout(ms);
const pindah = async (p, id) => { await p.evaluate(i => { location.hash = '#' + i; }, id); await tunggu(p, 800); };

/* teks per bahasa */
const T = {
  id: { jual: 'Memuat data penjualan…', qt: 'Memuat data quotation…', gagal: 'Data quotation belum termuat. Periksa koneksi lalu coba lagi.', ulang: 'Coba lagi', isi: 'Memuat isi quotation…', lama: 'Tampilkan quotation lebih dari 12 bulan', cariLama: 'Pencarian juga mencari quotation lama', sinkron: 'Data terbaru · 3 dokumen berubah sejak kunjungan terakhir' },
  en: { jual: 'Loading sales data…', qt: 'Loading quotation data…', gagal: 'Quotation data not loaded. Check your connection and try again.', ulang: 'Try again', isi: 'Loading quotation details…', lama: 'Show quotations older than 12 months', cariLama: 'Search also covers older quotations', sinkron: 'Up to date · 3 documents changed since your last visit' },
};

/* gaya tiruan: hanya variabel tema yang ada (--border, --surface, --muted, --mr-*) */
const CSS = `.sk{background:color-mix(in srgb,var(--border) 75%,var(--surface));border-radius:8px;display:block}
.sk-kartu{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg,12px);padding:14px;display:flex;flex-direction:column;gap:10px}
.sk-redup{color:var(--muted);font-size:12.5px;margin:6px 2px 8px}
.sk-lebar{display:flex;width:100%;justify-content:center;margin-top:12px}
.sk-cari{color:var(--muted);font-size:12px;margin:6px 4px 10px}`;

const skelKartuQt = n => Array.from({ length: n }, () => `<div class="sk-kartu" style="height:84px;box-sizing:border-box;margin-bottom:10px"><span class="sk" style="height:14px;width:55%"></span><span class="sk" style="height:12px;width:80%"></span><span class="sk" style="height:12px;width:35%"></span></div>`).join('');

/* kerangka dengan ukuran sama: isi dikosongkan, tinggi dikunci, balok abu di dalamnya */
const kerangkai = (sel, blok) => `(() => { document.querySelectorAll(${JSON.stringify(sel)}).forEach(e => { const h = e.getBoundingClientRect().height; e.style.minHeight = h + 'px'; e.style.height = h + 'px'; e.style.boxSizing = 'border-box'; e.innerHTML = ${JSON.stringify(blok)}; }); })()`;
const BLOK_KPI = '<span class="sk" style="height:26px;width:55%;margin-bottom:10px"></span><span class="sk" style="height:12px;width:80%;margin-bottom:8px"></span><span class="sk" style="height:11px;width:45%"></span>';
const BLOK_KECIL = '<span class="sk" style="height:14px;width:30%;margin-bottom:10px"></span><span class="sk" style="height:12px;width:80%"></span>';
const BLOK_LEBAR = '<span class="sk" style="height:14px;width:30%;margin-bottom:12px"></span><span class="sk" style="height:12px;width:90%;margin-bottom:8px"></span><span class="sk" style="height:12px;width:70%"></span>';

const buatTerkirim = (p, judul) => p.evaluate(async j => {
  const Q = window.__qt._Q, Repo = window.__qt._Repo; window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo');
  e.formLini.s.rows[0][0].h20 = 45000; e.formLini.s.rows[0][0].h40 = 60000; e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = j; e.berlakuSampai = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10); window.ISLFL.sinkron(e);
  await Repo.simpanDraf(e); const x = await Repo.kirim(Repo.baca(e.id)); Q.edit = null; Q.kotor = false; return x.id;
}, judul);
const keDaftar = async p => { await pindah(p, 'quotation'); await p.evaluate(() => { const q = window.__qt._Q; q.edit = null; q.kotor = false; q.view = 'list'; window.__qt.gambar(); }); await tunggu(p, 400); };
const daftarSel = '.qt-m-daftar, .qt-daftar, .qt-halaman .qt-list';
/* pengingat 17.00 milik aplikasi menutupi tajuk; disembunyikan agar gambar bersih */
const bersih = p => p.evaluate(() => document.querySelectorAll('.dj-ingat, .dj-alert, .nf-banner').forEach(e => { e.style.setProperty('display', 'none', 'important'); }));
const sorot = async (p, x) => { await p.evaluate(c => { const s = document.getElementById('sk-css') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'sk-css' })); s.textContent = c; }, CSS); await bersih(p); await tunggu(p, 250); return x; };

const ADEGAN = [
  ['1', 'beranda-memuat', true, async (p, t) => {
    await pindah(p, 'beranda'); await sorot(p);
    await p.evaluate(kerangkai('#bd-root .bd-kpi', BLOK_KPI)); await p.evaluate(kerangkai('#bd-root .bd-rev', BLOK_LEBAR)); await p.evaluate(kerangkai('#bd-root .bd-kpis ~ .bd-kartu:not(.bd-rev)', BLOK_KECIL));
    await p.evaluate(x => { const k = document.querySelector('#bd-root .bd-kpis'); const d = document.createElement('div'); d.className = 'sk-redup'; d.textContent = x; k.parentNode.insertBefore(d, k); }, t.jual);
  }],
  ['2', 'beranda-siap', false, async p => { await pindah(p, 'beranda'); await sorot(p); }],
  ['3', 'quotation-memuat', true, async (p, t) => {
    await keDaftar(p); await sorot(p);
    await p.evaluate(({ h, x }) => { const dk = document.querySelector('.mr-tabelkartu'), d = document.querySelector('.qt-m-daftar') || dk; d.insertAdjacentHTML('beforebegin', `<div class="sk-redup" style="margin:2px 2px 8px">${x}</div>`); d.innerHTML = (dk ? h.replace(/sk-kartu" style="/g, 'sk-kartu" style="border:0;border-top:1px solid var(--border);border-radius:0;') : h); const f = document.querySelector('.qt-fab'); if (f) { f.style.opacity = '.4'; f.style.pointerEvents = 'none'; } }, { h: skelKartuQt(5), x: t.qt });
  }],
  ['4', 'quotation-gagal', true, async (p, t) => {
    await keDaftar(p); await sorot(p);
    await p.evaluate(({ g, u }) => { const dk = document.querySelector('.mr-tabelkartu'), d = document.querySelector('.qt-m-daftar') || dk; d.innerHTML = `<div class="mr-galat" role="alert" style="margin:${dk ? '14px' : '4px 0 0'}">${g}</div><div class="sk-lebar" style="justify-content:flex-start;${dk ? 'margin:0 14px 14px' : ''}"><button type="button" class="mr-btn mr-btn--utama">${u}</button></div>`; }, { g: t.gagal, u: t.ulang });
  }],
  ['5', 'quotation-buka', true, async (p, t) => {
    await keDaftar(p); const id = await buatTerkirim(p, 'Penawaran Tarif Depo');
    await p.evaluate(i => { window.__qt._Q.view = 'list'; window.__qt.gambar(); window.__qt.buka(i); }, id); await tunggu(p, 800); await sorot(p);
    await p.evaluate(x => {
      const k = [...document.querySelectorAll('#qt-root section.mr-kartu')]; // kartu 1 (info, dari ringkasan) tetap; tarif/dokumen/ringkasan/riwayat jadi kerangka
      const blok = '<span class="sk" style="height:16px;width:40%;margin-bottom:12px"></span><span class="sk" style="height:12px;width:90%;margin-bottom:8px"></span><span class="sk" style="height:12px;width:75%;margin-bottom:8px"></span><span class="sk" style="height:12px;width:55%"></span>';
      k.slice(1, 3).forEach(e => { e.innerHTML = blok; }); k.slice(3).forEach(e => e.remove());
      k[0].insertAdjacentHTML('afterend', `<div class="sk-redup" style="margin:2px 2px 10px">${x}</div>`);
    }, t.isi);
  }],
  ['6', 'quotation-lama', true, async (p, t) => {
    await keDaftar(p); for (const j of ['Penawaran Depo A', 'Penawaran Depo B', 'Penawaran Depo C']) await buatTerkirim(p, j);
    await p.evaluate(() => { const q = window.__qt._Q; q.edit = null; q.kotor = false; q.view = 'list'; window.__qt.gambar(); }); await tunggu(p, 1800); await sorot(p);
    await p.evaluate(({ l, c }) => {
      const dk = document.querySelector('.mr-tabelkartu'), d = document.querySelector('.qt-m-daftar') || dk;
      (dk || d).insertAdjacentHTML(dk ? 'afterend' : 'beforeend', `<div class="sk-lebar"><button type="button" class="mr-btn" style="width:100%">${l}</button></div>`);
      const baris = document.querySelector('.qt-m-cariBaris') || document.querySelector('.qt-bar-list'); baris.insertAdjacentHTML('afterend', `<div class="sk-cari">${c}</div>`);
    }, { l: t.lama, c: t.cariLama });
  }],
  ['7', 'sinkron', true, async (p, t) => {
    await pindah(p, 'beranda'); await sorot(p);
    /* markup sama dengan bannerSinkron() di public/js/cache-lokal.js, jenis "ok" */
    await p.evaluate(x => { const el = document.createElement('div'); el.id = 'sinkron-banner'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:9000;padding:8px 14px;border-radius:999px;font:600 13px Inter,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.18);white-space:nowrap;background:#E4F5EE;color:#1F6B4B'; el.textContent = x; document.body.appendChild(el); }, t.sinkron);
  }],
];

(async () => {
  const browser = await chromium.launch();
  const VARIAN = [['hp', 'id', { width: 390, height: 844 }, true], ['hp-en', 'en', { width: 390, height: 844 }, true], ['desktop', 'id', { width: 1440, height: 900 }, false]];
  for (const [sufiks, bhs, vp, hp] of VARIAN) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: hp, hasTouch: hp, colorScheme: 'light' });
    const p = await ctx.newPage(), galat = []; p.on('pageerror', e => galat.push(e.message.slice(0, 120)));
    for (const [n, slug, adaEn, fn] of ADEGAN) {
      if (SARING && !slug.includes(SARING)) continue; if (bhs === 'en' && !adaEn) continue;
      // satu halaman baru per adegan agar data/DOM tidak bocor antar adegan
      const pg = await ctx.newPage(); pg.on('pageerror', e => galat.push(slug + ': ' + e.message.slice(0, 120)));
      await pasang(pg, PUBLIK, { awal, bahasa: bhs });
      await pg.addInitScript(b => { try { localStorage.setItem('isl-tema', 'terang'); localStorage.setItem('isl-bahasa', b); } catch (e) {} }, bhs);
      await pg.goto('http://isl.test/app.html#beranda'); await tunggu(pg, 2500);
      await fn(pg, T[bhs]); await tunggu(pg, 300);
      const f = `${OUT}login-${n}-${slug}-${sufiks}.png`; await pg.screenshot({ path: f }); console.log('ok', path.relative(process.cwd(), f)); await pg.close();
    }
    if (galat.length) console.log(`  galat halaman (${sufiks}):`, galat.slice(0, 4));
    await ctx.close();
  }
  await browser.close();
})();
