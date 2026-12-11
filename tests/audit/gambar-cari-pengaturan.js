// Gambar usulan "Cari pengaturan" (docs/kesepakatan/cari-pengaturan.md): aplikasi ASLI + Firebase tiruan, DOM ditambah untuk meniru 3 opsi desain.
// Jalankan dari akar repo: node tests/audit/gambar-cari-pengaturan.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep; fs.mkdirSync(OUT, { recursive: true });

const LUP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const T = {
  id: { ph: 'Cari pengaturan, mis. biometrik, tema, kata sandi', q: 'biometrik', n: '2 hasil', sering: 'Sering dicari', chip: ['Biometrik', 'Tema gelap', 'Bahasa', 'Kata sandi'], kaki: '↑↓ pilih · Enter buka · Esc tutup', ditemukan: 'Ditemukan',
    h: [{ j: '<mark>Biometrik</mark>: masuk dengan sidik jari / Face ID', b: 'Tampilan dan akun', k: 'Aktifkan atau hapus perangkat untuk masuk tanpa kata sandi' },
      { j: 'Cabut login <mark>biometrik</mark> anggota', b: 'Akun dan akses › Detail akun', k: 'Hapus semua perangkat biometrik milik satu akun' }] },
  en: { ph: 'Search settings, e.g. biometric, theme, password', q: 'biometric', n: '2 results', sering: 'Popular', chip: ['Biometric', 'Dark theme', 'Language', 'Password'], kaki: '↑↓ select · Enter open · Esc close', ditemukan: 'Found',
    h: [{ j: '<mark>Biometric</mark>: sign in with fingerprint / Face ID', b: 'Display and account', k: 'Turn on or remove devices that sign in without a password' },
      { j: 'Revoke member <mark>biometric</mark> sign-in', b: 'Accounts and access › Account detail', k: 'Remove every biometric device of one account' }] },
};
const CSS = `.dj-ingat,.dj-alert,.nf-banner,.nf-ingat,[class*="ingat"]{display:none!important}
.cp-in{display:flex;align-items:center;gap:8px;background:var(--surface);border:1.5px solid var(--sky);border-radius:12px;padding:0 12px;height:44px;color:var(--muted);box-shadow:0 0 0 3px var(--sky-soft)}
.cp-in input{flex:1;min-width:0;border:0;background:transparent;font:15px var(--font-body);color:var(--text);outline:0}
.cp-in .x{border:0;background:var(--bg);color:var(--muted);border-radius:50%;width:24px;height:24px;font-size:13px}
.cp-kbd{font:600 11px var(--font-body);color:var(--muted);border:1px solid var(--border);border-radius:6px;padding:2px 6px;background:var(--bg)}
.cp-n{font-size:12.5px;color:var(--muted);padding:10px 4px 6px}
.cp-h{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-bottom:1px solid var(--border);background:var(--surface);color:var(--text)}
.cp-h:last-child{border-bottom:0}.cp-h.on{background:var(--sky-soft)}
.cp-h__ik{color:var(--head);margin-top:1px}.cp-h__t{flex:1;min-width:0}.cp-h__t b{display:block;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cp-h__t small{display:block;font-size:12px;color:var(--sky);font-weight:600;margin:2px 0}.cp-h__t span{display:block;font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cp-h mark{background:color-mix(in srgb,var(--accent) 30%,transparent);color:inherit;border-radius:3px;padding:0 2px}
.cp-kotak{background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden}
.cp-grup{font:700 11px var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:12px 14px 6px;background:var(--bg)}
.cp-drop{position:absolute;left:0;top:52px;width:640px;z-index:50;box-shadow:0 18px 40px rgba(0,0,0,.18)}
.cp-lapis{position:fixed;inset:0;z-index:200;background:rgba(10,25,45,.45);display:flex;justify-content:center;align-items:flex-start;padding-top:110px}
.cp-lapis.hp{align-items:flex-end;padding:0}
.cp-palet{width:620px;background:var(--surface);border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.3);overflow:hidden}
.cp-lapis.hp .cp-palet{width:100%;height:82%;border-radius:18px 18px 0 0;display:flex;flex-direction:column}
.cp-palet .cp-in{border:0;border-bottom:1px solid var(--border);border-radius:0;box-shadow:none;height:54px}
.cp-chip{display:flex;gap:8px;flex-wrap:wrap;padding:6px 14px 12px}.cp-chip span{border:1px solid var(--border);border-radius:999px;padding:5px 12px;font-size:12.5px;color:var(--text);background:var(--bg)}
.cp-kaki{font-size:12px;color:var(--muted);padding:10px 14px;border-top:1px solid var(--border);background:var(--bg)}
.cp-ikb{width:40px;height:40px;border-radius:10px;border:1px solid var(--border);background:var(--surface);color:var(--text);display:inline-grid;place-items:center}
.cp-sorot{outline:2px solid var(--sky);outline-offset:2px;box-shadow:0 0 0 6px var(--sky-soft)!important;position:relative}
.cp-lbl{position:absolute;top:-11px;right:14px;background:var(--sky);color:#fff;font:600 11.5px var(--font-body);padding:3px 10px;border-radius:999px}
.cp-tag{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:999;background:#ffd54a;color:#222;padding:4px 14px;border-radius:999px;font:600 12px Inter,sans-serif}`;

/* daftar hasil; ikon bagian diambil dari menu asli supaya sama */
const hasil = (t, grup) => (ik) => t.h.map((x, i) => `${grup ? `<div class="cp-grup">${x.b.split(' ›')[0]}</div>` : ''}<div class="cp-h${i === 0 ? ' on' : ''}"><span class="cp-h__ik">${ik[i]}</span><span class="cp-h__t"><b>${x.j}</b>${grup ? '' : `<small>${x.b}</small>`}<span>${x.k}</span></span><span style="color:var(--muted)">›</span></div>`).join('');

const OPSI = {
  // A: kolom cari menempel di atas daftar bagian; hasil menggantikan daftar
  a: (t, hp) => {
    const ik = [...document.querySelectorAll('.st-bag__ik')].map((e) => e.innerHTML), H = window.__hasil(t, false)([ik[0], ik[3] || ik[0]]);
    const cari = `<div class="cp-in">${window.__LUP}<input value="${t.q}"><button class="x">✕</button></div><div class="cp-n">${t.n}</div>`;
    if (hp) { const d = document.querySelector('.st-daftar'); d.outerHTML = `${cari}<div class="cp-kotak">${H}</div>`; }
    else { const m = document.querySelector('.st-menu'); m.outerHTML = `<div>${cari}<div class="cp-kotak">${H}</div></div>`; }
  },
  // B: bilah cari selebar halaman + panel hasil melayang berkelompok (desktop) / halaman hasil berkelompok (HP)
  b: (t, hp) => {
    const ik = [...document.querySelectorAll('.st-bag__ik')].map((e) => e.innerHTML), H = window.__hasil(t, true)([ik[0], ik[3] || ik[0]]), root = document.getElementById('st-root');
    const bar = `<div class="cp-in">${window.__LUP}<input value="${t.q}">${hp ? '<button class="x">✕</button>' : '<span class="cp-kbd">Ctrl K</span>'}</div>`;
    if (hp) { root.innerHTML = `${bar}<div class="cp-n">${t.n}</div><div class="cp-kotak">${H}</div>`; }
    else { const w = document.createElement('div'); w.style.cssText = 'position:relative;margin-bottom:16px;max-width:640px'; w.innerHTML = `${bar}<div class="cp-kotak cp-drop"><div class="cp-n" style="padding:10px 14px 4px">${t.n}</div>${H}</div>`; root.prepend(w); }
  },
  // C: tombol ikon kaca pembesar di topbar → palet cari (modal tengah desktop / lembar bawah HP)
  c: (t, hp) => {
    const ik = [...document.querySelectorAll('.st-bag__ik')].map((e) => e.innerHTML), H = window.__hasil(t, false)([ik[0], ik[3] || ik[0]]);
    const tb = document.querySelector('.app-topbar'), b = document.createElement('button'); b.className = 'cp-ikb'; b.innerHTML = window.__LUP; b.style.cssText = hp ? 'position:absolute;right:146px;top:16px' : 'position:absolute;right:430px;top:18px'; tb.style.position = 'relative'; tb.appendChild(b);
    const l = document.createElement('div'); l.className = 'cp-lapis' + (hp ? ' hp' : '');
    l.innerHTML = `<div class="cp-palet"><div class="cp-in">${window.__LUP}<input value="${t.q}"><span class="cp-kbd">Esc</span></div><div class="cp-grup" style="background:none">${t.sering}</div><div class="cp-chip">${t.chip.map((c, i) => `<span${i === 0 ? ' style="border-color:var(--sky);color:var(--sky)"' : ''}>${c}</span>`).join('')}</div><div class="cp-n" style="padding:4px 14px">${t.n}</div><div style="flex:1">${H}</div>${hp ? '' : `<div class="cp-kaki">${t.kaki}</div>`}</div>`;
    document.body.appendChild(l);
  },
  // Sesudah memilih hasil: bagian dibuka, gulir ke kartu, kartu disorot sebentar
  sorot: (t, hp) => {
    const k = document.getElementById('st-bio'); k.classList.add('cp-sorot'); k.insertAdjacentHTML('afterbegin', `<span class="cp-lbl">${t.ditemukan}</span>`); k.scrollIntoView({ block: 'center' });
  },
};
const LABEL = { a: 'Opsi A · Cari di atas daftar bagian', b: 'Opsi B · Bilah cari lebar + hasil berkelompok', c: 'Opsi C · Tombol cari → palet pencarian', sorot: 'Setelah memilih hasil: kartu dibuka dan disorot' };

(async () => {
  const browser = await chromium.launch();
  const kerja = [['a', 'id'], ['b', 'id'], ['c', 'id'], ['sorot', 'id'], ['a', 'en']];
  for (const [hp, vp] of [[false, { width: 1366, height: 820 }], [true, { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: hp, hasTouch: hp, colorScheme: 'light' });
    for (const [o, b] of kerja) {
      if (b === 'en' && hp) continue;
      const pg = await ctx.newPage();
      await pasang(pg, PUBLIK, { awal, bahasa: b });
      await pg.goto('http://isl.test/app.html#pengaturan'); await pg.waitForTimeout(2500);
      if (o === 'sorot' && hp) { await pg.click('[data-st="bag"][data-v="umum"]'); await pg.waitForTimeout(500); }
      await pg.evaluate(({ css, lup, hasilSrc }) => { const s = document.head.appendChild(document.createElement('style')); s.textContent = css; window.__LUP = lup; window.__hasil = eval(hasilSrc); }, { css: CSS, lup: LUP, hasilSrc: hasil.toString() });
      await pg.evaluate(`(${OPSI[o].toString()})(${JSON.stringify(T[b])}, ${hp})`);
      await pg.evaluate((x) => document.body.insertAdjacentHTML('beforeend', `<div class="cp-tag">${x}</div>`), LABEL[o] + (b === 'en' ? ' (English)' : ''));
      await pg.waitForTimeout(300);
      const f = `${OUT}cari-pengaturan-${o}${b === 'en' ? '-en' : ''}-${hp ? 'hp' : 'desktop'}.png`; await pg.screenshot({ path: f }); console.log('ok', path.basename(f)); await pg.close();
    }
    await ctx.close();
  }
  await browser.close();
})();
