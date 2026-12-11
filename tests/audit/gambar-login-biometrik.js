// Gambar usulan desain "login biometrik" (docs/kesepakatan/login-biometrik.md): aplikasi ASLI + Firebase tiruan, DOM diubah untuk meniru keadaan baru.
// Jalankan: NODE_PATH=<folder node_modules berisi playwright> node tests/audit/gambar-login-biometrik.js [--adegan=teks]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep; fs.mkdirSync(OUT, { recursive: true });
const SARING = (process.argv.find(a => a.startsWith('--adegan=')) || '').slice(9);
const tunggu = (p, ms = 350) => p.waitForTimeout(ms);

const IKON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 11v3"/><path d="M8.5 8.5a5 5 0 0 1 8.5 3.5v1c0 2-.4 3.6-1.2 5"/><path d="M7 12v1c0 2.5.6 4.5 1.7 6"/><path d="M4.5 9.5A8 8 0 0 1 19.6 9"/><path d="M12 14c0 2.3.5 4.2 1.5 6"/></svg>';
const T = (hp) => ({
  tombol: hp ? 'Masuk dengan sidik jari / Face ID' : 'Masuk dengan Windows Hello',
  atau: 'atau masuk dengan kata sandi',
  akun: 'Terakhir masuk sebagai <b>Ega</b> · <a href="#" style="color:inherit">Ganti akun</a>',
  sistem: hp ? 'Sentuh sensor sidik jari' : 'Windows Hello',
  sistemSub: hp ? 'Masuk ke isl-hub dengan kunci sandi tersimpan' : 'Verifikasi identitas Anda untuk masuk ke isl-hub',
  gagal: 'Biometrik dibatalkan atau tidak dikenali. Coba lagi, atau masuk dengan kata sandi.',
  hilang: 'Kunci masuk di perangkat ini sudah dicabut. Masuk dengan kata sandi, lalu aktifkan lagi di Pengaturan.',
});
const CSS = `.bio-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:13px 16px;border-radius:12px;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;white-space:nowrap;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}
.bio-akun{font-size:13px;color:inherit;opacity:.85;margin:0 0 10px;text-align:center}
.bio-atau{display:flex;align-items:center;gap:10px;margin:16px 0 6px;color:inherit;opacity:.8;font-size:12.5px}.bio-atau::before,.bio-atau::after{content:"";flex:1;height:1px;background:currentColor;opacity:.35}
.bio-sis{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.bio-sis.dt{align-items:center}
.bio-sis__k{background:#fff;color:#111;border-radius:22px 22px 0 0;width:100%;max-width:440px;padding:26px 24px 30px;text-align:center;font-family:system-ui,sans-serif}
.bio-sis.dt .bio-sis__k{border-radius:8px;max-width:420px;text-align:left;background:#202020;color:#fff}
.bio-sis__i{width:64px;height:64px;margin:14px auto;border-radius:50%;display:grid;place-items:center;background:#e8f0fe;color:#1a73e8}
.bio-sis.dt .bio-sis__i{margin:14px 0;background:#2b2b2b;color:#60cdff}
.bio-sis__lbl{position:absolute;top:12px;left:50%;transform:translateX(-50%);background:#ffd54a;color:#222;padding:4px 12px;border-radius:999px;font:600 12px Inter,sans-serif}
.bio-ik{flex:none;display:grid;place-items:center;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;cursor:pointer}.bio-ik svg{width:26px;height:26px}
.bio-dev{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--border)}.bio-dev:first-of-type{border-top:0}
.bio-dev__t{flex:1;min-width:0}.bio-dev__t b,.bio-dev__t span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bio-dev__t span{color:var(--muted);font-size:12.5px}`;
const gaya = p => p.evaluate(c => { const s = document.head.appendChild(document.createElement('style')); s.textContent = c; document.querySelectorAll('.dj-ingat, .dj-alert, .nf-banner').forEach(e => e.style.setProperty('display', 'none', 'important')); }, CSS);

/* halaman login: tombol biometrik di atas form sandi; form sandi tetap ada sebagai cadangan */
const pasangTombol = (p, t) => p.evaluate(t => {
  const f = document.getElementById('login-form');
  f.insertAdjacentHTML('beforebegin', `<p class="bio-akun">${t.akun}</p><button type="button" class="bio-btn">${t.ikon}${t.tombol}</button><div class="bio-atau">${t.atau}</div>`);
}, t);
/* opsi ikon saja: A = kotak di samping tombol Masuk, B = bulat di atas form, C = bulat di bawah tombol Masuk */
const pasangIkon = (p, t, v) => p.evaluate(({ t, v }) => {
  const f = document.getElementById('login-form'), b = document.getElementById('btn-submit'), ik = (gaya) => `<button type="button" class="bio-ik" aria-label="${t.tombol}" title="${t.tombol}" style="${gaya}">${t.ikon}</button>`;
  if (v === 'a') { const r = document.createElement('div'); r.style.cssText = 'display:flex;gap:10px;align-items:stretch'; b.before(r); r.append(b); b.style.flex = '1'; b.style.margin = '0'; r.insertAdjacentHTML('beforeend', ik('width:' + b.offsetHeight + 'px;border-radius:12px')); }
  if (v === 'b') f.insertAdjacentHTML('beforebegin', `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin:4px 0 10px">${ik('width:60px;height:60px;border-radius:50%')}<span class="bio-akun" style="margin:0">Terakhir masuk sebagai <b>Ega</b> · <a href="#" style="color:inherit">Ganti akun</a></span></div>`);
  if (v === 'c') b.insertAdjacentHTML('afterend', `<div style="display:flex;justify-content:center;margin:14px 0 2px">${ik('width:56px;height:56px;border-radius:50%')}</div>`);
}, { t, v });
const keLogin = async (pg) => { await pg.goto('http://isl.test/index.html'); await tunggu(pg, 1500); };

const ADEGAN = [
  ['1', 'login', 'login', async (p, t) => { await pasangTombol(p, t); }],
  ['1a', 'ikon-a', 'login', async (p, t) => { await pasangIkon(p, t, 'a'); }],
  ['1b', 'ikon-b', 'login', async (p, t) => { await pasangIkon(p, t, 'b'); }],
  ['1c', 'ikon-c', 'login', async (p, t) => { await pasangIkon(p, t, 'c'); }],
  ['2', 'dialog-sistem', 'login', async (p, t, hp) => {
    await pasangTombol(p, t);
    await p.evaluate(({ t, hp }) => document.body.insertAdjacentHTML('beforeend', `<div class="bio-sis ${hp ? '' : 'dt'}"><span class="bio-sis__lbl">Dialog bawaan HP/OS (bukan desain aplikasi)</span><div class="bio-sis__k"><div style="font-weight:600;font-size:17px">${t.sistem}</div><div class="bio-sis__i">${t.ikon.replace('20', '34').replace('20', '34')}</div><div style="font-size:13.5px;opacity:.75">${t.sistemSub}</div><div style="margin-top:18px;font-size:14px;color:${hp ? '#1a73e8' : '#60cdff'};font-weight:600">Batal</div></div></div>`), { t, hp });
  }],
  ['3', 'gagal', 'login', async (p, t) => {
    await pasangTombol(p, t);
    await p.evaluate(g => { const e = document.getElementById('login-error'); e.textContent = g; e.classList.remove('hidden'); }, t.gagal);
  }],
  ['4', 'tawaran', 'app', async p => {
    await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', `<div class="mr-konfirm"><div class="mr-konfirm__kotak"><h3>Masuk lebih cepat berikutnya?</h3><div class="mr-konfirm__isi"><p style="margin:0 0 8px">Aktifkan sidik jari / Face ID di perangkat ini. Lain kali cukup satu sentuhan, tanpa mengetik kata sandi.</p><p class="mr-sub" style="margin:0">Data sidik jari dan wajah tetap di perangkat, tidak dikirim ke ISL Hub.</p></div><div class="mr-konfirm__aksi"><button class="mr-btn">Nanti saja</button><button class="mr-btn mr-btn--utama">Aktifkan</button></div></div></div>`));
  }],
  ['5', 'pengaturan', 'app', async (p, t, hp) => {
    await p.evaluate(() => { location.hash = '#pengaturan'; }); await tunggu(p, 1200);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button,a,[data-st]')].find(x => /Tampilan dan akun/.test(x.textContent)); if (b && b.offsetParent) b.click(); }); await tunggu(p, 600);
    await p.evaluate(() => {
      const akun = [...document.querySelectorAll('.st-kartu')].find(s => /Akun saya/.test(s.querySelector('h3')?.textContent || ''));
      const dev = (n, k, ini) => `<div class="bio-dev"><div class="bio-dev__t"><b>${n}${ini ? ' <span class="st-badge" style="display:inline">Perangkat ini</span>' : ''}</b><span>${k}</span></div><button class="mr-btn mr-btn--kecil">Hapus</button></div>`;
      const html = `<section class="st-kartu"><h3>Masuk dengan biometrik</h3><p>Sidik jari, Face ID, Windows Hello, atau Touch ID. Kata sandi tetap bisa dipakai.</p>${dev('Samsung Galaxy A54 · Chrome', 'Didaftarkan 2 Des 2026 · terakhir dipakai hari ini', true)}${dev('Laptop kantor · Windows Hello', 'Didaftarkan 28 Nov 2026 · terakhir dipakai kemarin')}${dev('iPhone 13 · Safari', 'Didaftarkan 12 Nov 2026 · terakhir dipakai 3 hari lalu')}<div class="st-baris" style="margin-top:10px"><button class="mr-btn mr-btn--utama" disabled>Perangkat ini sudah aktif</button></div></section>`;
      (akun || document.querySelector('.st-kartu')).insertAdjacentHTML('afterend', html);
      const s = [...document.querySelectorAll('.st-kartu')].find(x => /biometrik/.test(x.textContent)); s.scrollIntoView({ block: 'center' });
    });
  }],
];

(async () => {
  const browser = await chromium.launch();
  const VARIAN = [['hp', { width: 390, height: 844 }, true], ['desktop', { width: 1440, height: 900 }, false]];
  for (const [sufiks, vp, hp] of VARIAN) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: hp, hasTouch: hp, colorScheme: 'light' });
    const galat = [], t = { ...T(hp), ikon: IKON };
    for (const [n, slug, hal, fn] of ADEGAN) {
      if (SARING && !slug.includes(SARING)) continue;
      const pg = await ctx.newPage(); pg.on('pageerror', e => galat.push(slug + ': ' + e.message.slice(0, 120)));
      await pasang(pg, PUBLIK, { awal });
      await pg.addInitScript(() => { try { localStorage.setItem('isl-tema', 'terang'); } catch (e) {} });
      if (hal === 'login') { await pg.addInitScript(() => { window.__USER = null; }); await keLogin(pg); }
      else { await pg.goto('http://isl.test/app.html#beranda'); await tunggu(pg, 2500); }
      await gaya(pg); await fn(pg, t, hp); await tunggu(pg, 400);
      const f = `${OUT}biometrik-${n}-${slug}-${sufiks}.png`; await pg.screenshot({ path: f }); console.log('ok', path.relative(process.cwd(), f)); await pg.close();
    }
    if (galat.length) console.log(`  galat halaman (${sufiks}):`, galat.slice(0, 4));
    await ctx.close();
  }
  await browser.close();
})();
