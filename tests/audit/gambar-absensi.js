// Gambar usulan "absensi kantor" (tahap kesepakatan): aplikasi ASLI + Firebase tiruan, DOM diubah untuk meniru keadaan baru.
// Jalankan: NODE_PATH=<folder node_modules berisi playwright> node tests/audit/gambar-absensi.js [--adegan=teks]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep; fs.mkdirSync(OUT, { recursive: true });
const SARING = (process.argv.find(a => a.startsWith('--adegan=')) || '').slice(9);
const tunggu = (p, ms = 350) => p.waitForTimeout(ms);

const CSS = `.ab-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:10px;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;font:600 15px Inter,system-ui,sans-serif;margin-top:10px}
.ab-kartu{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px;display:flex;align-items:center;gap:14px;margin:0 0 14px}
.ab-kartu b{display:block;font-size:15px;color:var(--text)}.ab-kartu span{color:var(--muted);font-size:13px}
.ab-lapis{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}
.ab-lapis.dt{align-items:center}
.ab-k{background:var(--surface,#fff);color:var(--text,#13283D);width:100%;max-width:440px;border-radius:18px 18px 0 0;padding:18px 18px 22px;font-family:Inter,system-ui,sans-serif;box-sizing:border-box}
.ab-lapis.dt .ab-k{border-radius:16px;max-width:460px}
.ab-k h3{margin:0 0 4px;font-size:18px}.ab-sub{color:var(--muted,#64748b);font-size:13px;margin:0 0 12px}
.ab-cam{position:relative;height:250px;border-radius:12px;background:linear-gradient(160deg,#3b4a5c,#1c2633);overflow:hidden;display:grid;place-items:center}
.ab-cam svg{opacity:.55}.ab-cap{position:absolute;left:10px;bottom:10px;background:rgba(0,0,0,.55);color:#fff;font-size:11.5px;padding:4px 8px;border-radius:6px}
.ab-peta{margin-top:10px;height:92px;border-radius:12px;border:1px solid var(--border,#e2e8f0);background:repeating-linear-gradient(0deg,transparent 0 22px,rgba(100,116,139,.12) 22px 23px),repeating-linear-gradient(90deg,transparent 0 22px,rgba(100,116,139,.12) 22px 23px),var(--bg,#f1f5f9);position:relative;overflow:hidden}
.ab-zona{position:absolute;left:50%;top:50%;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;background:rgba(42,157,63,.14);border:1.5px dashed #2a9d3f}
.ab-titik{position:absolute;left:56%;top:44%;width:12px;height:12px;border-radius:50%;background:#1d5fd6;border:2px solid #fff;box-shadow:0 0 0 4px rgba(29,95,214,.25)}
.ab-st{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px}.ab-chip{font-size:12.5px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(42,157,63,.12);color:#1f7a34}
.ab-chip--b{background:rgba(29,95,214,.1);color:#1d5fd6}
.ab-aksi{width:100%;padding:13px;border:0;border-radius:12px;background:#F7941D;color:#fff;font:700 15px Inter,sans-serif}`;
const IK_KAM = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8h3l2-3h8l2 3h3v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const IK_ORANG = '<svg width="90" height="90" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/></svg>';
const gaya = p => p.evaluate(c => { const s = document.head.appendChild(document.createElement('style')); s.textContent = c; document.querySelectorAll('.dj-ingat, .dj-alert, .nf-banner').forEach(e => e.style.setProperty('display', 'none', 'important')); }, CSS);

/* layar absen (sama untuk semua opsi): kamera langsung, peta zona, status, tombol */
const layarAbsen = (p, hp) => p.evaluate(({ hp, kam, orang }) => document.body.insertAdjacentHTML('beforeend', `<div class="ab-lapis ${hp ? '' : 'dt'}"><div class="ab-k"><h3>Absen masuk</h3><p class="ab-sub">Senin, 14 Des 2026 · 08.57 · Ega</p>
<div class="ab-cam">${orang}<span class="ab-cap">08.57 · -6.1214, 106.8833 · ±12 m</span></div>
<div class="ab-peta"><div class="ab-zona"></div><div class="ab-titik"></div></div>
<div class="ab-st"><span class="ab-chip">✓ Di zona Kantor Pusat · 38 m</span><span class="ab-chip ab-chip--b">Tepat waktu</span></div>
<button class="ab-aksi">${kam} Ambil foto &amp; absen</button></div></div>`), { hp, kam: IK_KAM, orang: IK_ORANG });

/* lembar absen bervariasi: judul, chip status, isi tambahan, tombol */
const lembar = (p, hp, o) => p.evaluate(({ hp, o, kam, orang }) => document.body.insertAdjacentHTML('beforeend', `<div class="ab-lapis ${hp ? '' : 'dt'}"><div class="ab-k"><h3>${o.judul}</h3><p class="ab-sub">${o.sub}</p>
<div class="ab-cam" style="height:${o.kamH || 200}px">${orang}<span class="ab-cap">${o.cap}</span></div>
<div class="ab-peta"><div class="ab-zona"></div><div class="ab-titik" style="left:${o.x || 56}%;top:${o.y || 44}%"></div></div>
<div class="ab-st">${o.chip}</div>${o.isi || ''}${o.tombol}</div></div>`), { hp, o, kam: IK_KAM, orang: IK_ORANG });
const chip = (t, w) => `<span class="ab-chip" style="${w === 'k' ? 'background:rgba(245,184,28,.18);color:#8a5a00' : w === 'm' ? 'background:rgba(214,58,46,.12);color:#b3261e' : w === 'b' ? 'background:rgba(29,95,214,.1);color:#1d5fd6' : ''}">${t}</span>`;
/* halaman tiruan di dalam aplikasi: ganti isi area utama */
const halaman = (p, html) => p.evaluate(h => { const m = document.querySelector('#bd-root') || document.querySelector('main'); m.innerHTML = h; window.scrollTo(0, 0); }, html);
const KSS = 'background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px;margin:0 0 12px;color:var(--text)';
const baris = (n, k, c) => `<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--border)"><div style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${n}</b><span style="color:var(--muted);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">${k}</span></div>${c}</div>`;
const ADEGAN = [
  ['a', 'portal-tombol', 'login', async p => {
    await p.evaluate(kam => { (document.querySelector('.login-aksi') || document.getElementById('btn-submit')).insertAdjacentHTML('afterend', `<button type="button" class="ab-btn">${kam} Absen hari ini</button>`); }, IK_KAM);
  }],
  ['b', 'menu-aplikasi', 'app', async (p, hp) => {
    await p.evaluate(kam => { const r = document.querySelector('#bd-root') || document.querySelector('main'); const h = r.querySelector('h1,h2,.bd-salam') ; const html = `<div class="ab-kartu"><div style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:rgba(247,148,29,.15);color:#F7941D">${kam}</div><div style="flex:1;min-width:0"><b>Belum absen masuk</b><span>Jam masuk 09.00 · toleransi sampai 09.15</span></div><button class="mr-btn mr-btn--utama">Absen</button></div>`; const kpi = r.querySelector('.bd-kpis') || r.firstElementChild; kpi.insertAdjacentHTML('beforebegin', html); }, IK_KAM);
  }],
  ['c', 'modul-portal', 'login', async p => {
    await p.evaluate(() => { const c = document.querySelector('.mob-chip[data-modul="m2"]'); if (c) { c.innerHTML = '<i style="background:#e8601c"></i>Absensi'; } document.querySelectorAll('.mob-chip').forEach(x => x.classList.remove('is-pilih')); c.classList.add('is-pilih'); const h = document.querySelector('.login-form-wrap h2, .login-form-wrap h1'); if (h) h.textContent = 'Absensi'; const s = document.getElementById('login-sub'); if (s) s.textContent = 'Masuk untuk absen masuk atau pulang.'; document.getElementById('btn-submit').textContent = 'Masuk & absen'; });
  }],
  ['d', 'layar-absen', 'app', async (p, hp) => { await layarAbsen(p, hp); }],
  ['e', 'luar-zona-ditolak', 'app', async (p, hp) => { await lembar(p, hp, { judul: 'Absen masuk', sub: 'Senin, 14 Des 2026 · 08.58 · Budi', cap: '08.58 · ±15 m', x: 88, y: 20, chip: chip('✕ Di luar zona · 1,4 km dari Kantor Pusat', 'm'), isi: '<p class="ab-sub" style="margin:0 0 12px">Anda belum punya izin absen di luar kantor hari ini.</p>', tombol: '<button class="ab-aksi" style="background:var(--surface);color:var(--text);border:1.5px solid var(--border)">Ajukan dinas luar hari ini</button>' }); }],
  ['f', 'luar-zona-izin', 'app', async (p, hp) => { await lembar(p, hp, { judul: 'Absen masuk', sub: 'Senin, 14 Des 2026 · 09.05 · Rina (Marketing)', cap: '09.05 · -6.2088, 106.8456 · ±10 m', x: 90, y: 70, chip: chip('Di luar zona · izin tetap', 'k') + chip('Tepat waktu', 'b'), isi: '<label style="display:block;font-size:13px;font-weight:600;margin:0 0 4px">Lokasi / keperluan</label><input value="Kunjungan PT Sinar Makmur, Cikarang" style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--border);margin-bottom:12px;background:var(--bg);color:var(--text)">', tombol: '<button class="ab-aksi">Ambil foto &amp; absen</button>' }); }],
  ['g', 'sudah-masuk', 'app', async p => {
    await p.evaluate(() => { const r = document.querySelector('#bd-root'); const kpi = r.querySelector('.bd-kpis') || r.firstElementChild; kpi.insertAdjacentHTML('beforebegin', `<div class="ab-kartu"><div style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:rgba(42,157,63,.14);color:#1f7a34;font-weight:700">✓</div><div style="flex:1;min-width:0"><b>Masuk 08.57 · Kantor Pusat</b><span>Absen pulang mulai 17.00</span></div><button class="mr-btn">Absen pulang</button></div>`); });
  }],
  ['h', 'ajukan-dinas-luar', 'app', async (p, hp) => {
    await p.evaluate(dt => document.body.insertAdjacentHTML('beforeend', `<div class="mr-konfirm"><div class="mr-konfirm__kotak"><h3>Ajukan dinas luar</h3><div class="mr-konfirm__isi"><label class="mr-f"><span>Tanggal</span><input value="Senin, 14 Des 2026"></label><label class="mr-f" style="margin-top:10px"><span>Lokasi / keperluan</span><input value="Survey gudang customer, Karawang"></label><p class="mr-sub" style="margin:10px 0 0">Disetujui kepala divisi, admin, atau master. Setelah disetujui, Anda bisa absen dari lokasi itu.</p></div><div class="mr-konfirm__aksi"><button class="mr-btn">Batal</button><button class="mr-btn mr-btn--utama">Kirim pengajuan</button></div></div></div>`));
  }],
  ['i', 'rekap', 'app', async (p, hp) => {
    const ok = (t, w) => `<span class="ab-chip" style="flex:none;${w === 'k' ? 'background:rgba(245,184,28,.18);color:#8a5a00' : w === 'm' ? 'background:rgba(214,58,46,.12);color:#b3261e' : w === 'g' ? 'background:var(--bg);color:var(--muted)' : ''}">${t}</span>`;
    const kpi = (a, l) => `<div style="${KSS};margin:0;flex:1;min-width:0"><b style="font-size:24px;display:block">${a}</b><span style="color:var(--muted);font-size:12.5px;white-space:nowrap">${l}</span></div>`;
    await halaman(p, `<h2 style="margin:4px 0 4px;color:var(--text)">Absensi</h2><p style="color:var(--muted);margin:0 0 12px">Senin, 14 Des 2026 · 24 karyawan</p>
<div style="display:flex;gap:6px;margin-bottom:12px"><button class="mr-btn mr-btn--utama mr-btn--kecil">Hari ini</button><button class="mr-btn mr-btn--kecil">Bulan ini</button><button class="mr-btn mr-btn--kecil">Izin (2)</button><button class="mr-btn mr-btn--kecil">Zona</button></div>
<div style="display:grid;grid-template-columns:repeat(${hp ? 2 : 4},1fr);gap:10px;margin-bottom:12px">${kpi('19', 'Hadir')}${kpi('3', 'Terlambat')}${kpi('2', 'Dinas luar')}${kpi('3', 'Belum absen')}</div>
<div style="${KSS}"><b>Hari ini</b>${baris('Ega Mulya · Owner', 'Masuk 08.57 · Kantor Pusat · 38 m', ok('Tepat waktu'))}${baris('Rina Lestari · Marketing', 'Masuk 09.05 · Cikarang (izin tetap)', ok('Dinas luar', 'k'))}${baris('Budi Santoso · Trucking', 'Masuk 09.22 · Gudang Marunda · 12 m', ok('Terlambat 7 mnt', 'm'))}${baris('Sari Dewi · Admin', 'Belum absen masuk', ok('Belum absen', 'g'))}</div>
<div style="${KSS}"><b>Menunggu persetujuan</b>${baris('Budi Santoso · dinas luar 14 Des', 'Survey gudang customer, Karawang', '<button class="mr-btn mr-btn--kecil">Tolak</button><button class="mr-btn mr-btn--kecil mr-btn--utama">Setujui</button>')}</div>`);
  }],
  ['j', 'zona', 'app', async (p, hp) => {
    await halaman(p, `<h2 style="margin:4px 0 12px;color:var(--text)">Absensi › Zona dan izin</h2>
<div style="${KSS}"><b>Zona kantor</b><p style="color:var(--muted);font-size:13px;margin:4px 0 6px">Absen masuk/pulang hanya diterima di dalam radius.</p>${baris('Kantor Pusat', 'Jl. Yos Sudarso, Jakarta Utara · radius 100 m', '<button class="mr-btn mr-btn--kecil">Ubah</button>')}${baris('Gudang Marunda', 'Marunda, Jakarta Utara · radius 150 m', '<button class="mr-btn mr-btn--kecil">Ubah</button>')}<button class="mr-btn" style="margin-top:8px">+ Tambah zona (titik dari peta)</button></div>
<div style="${KSS}"><b>Jam kerja</b>${baris('Senin–Jumat · 09.00–17.00', 'Toleransi terlambat 15 menit', '<button class="mr-btn mr-btn--kecil">Ubah</button>')}</div>
<div style="${KSS}"><b>Izin tetap absen di luar zona</b>${baris('Rina Lestari · Marketing', 'Disetujui Ega · 2 Des 2026', '<button class="mr-btn mr-btn--kecil">Cabut</button>')}${baris('Andi Pratama · BD', 'Disetujui Ega · 2 Des 2026', '<button class="mr-btn mr-btn--kecil">Cabut</button>')}<button class="mr-btn" style="margin-top:8px">+ Beri izin tetap</button></div>`);
  }],
];

(async () => {
  const browser = await chromium.launch();
  const VARIAN = [['hp', { width: 390, height: 844 }, true], ['desktop', { width: 1440, height: 900 }, false]];
  for (const [sufiks, vp, hp] of VARIAN) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: hp, hasTouch: hp, colorScheme: 'light' });
    const galat = [];
    for (const [n, slug, hal, fn] of ADEGAN) {
      if (SARING && !slug.includes(SARING)) continue;
      const pg = await ctx.newPage(); pg.on('pageerror', e => galat.push(slug + ': ' + e.message.slice(0, 120)));
      await pasang(pg, PUBLIK, { awal });
      await pg.addInitScript(() => { try { localStorage.setItem('isl-tema', 'terang'); } catch (e) {} });
      if (hal === 'login') { await pg.addInitScript(() => { window.__USER = null; }); await pg.goto('http://isl.test/index.html'); await tunggu(pg, 1500); }
      else { await pg.goto('http://isl.test/app.html#beranda'); await tunggu(pg, 2500); }
      await gaya(pg); await fn(pg, hp); await tunggu(pg, 400);
      const f = `${OUT}absensi-${n}-${slug}-${sufiks}.png`; await pg.screenshot({ path: f }); console.log('ok', path.relative(process.cwd(), f)); await pg.close();
    }
    if (galat.length) console.log(`  galat halaman (${sufiks}):`, galat.slice(0, 4));
    await ctx.close();
  }
  await browser.close();
})();
