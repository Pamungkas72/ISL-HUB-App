// Gambar usulan "Sentralisasi pengaturan" (docs/kesepakatan/sentralisasi-pengaturan.md): app ASLI + Firebase tiruan, #st-root diganti tiruan menu baru.
// Jalankan dari akar repo: node tests/audit/gambar-sentralisasi-pengaturan.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep; fs.mkdirSync(OUT, { recursive: true });

const SV = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IK = { akun: SV('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'), bel: SV('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21h4"/>'), dok: SV('<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>'), job: SV('<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 2v4M15 2v4M8 12l3 3 5-5"/>'), truk: SV('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'), jam: SV('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), gembok: SV('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'), surat: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'), colok: SV('<path d="M9 3v5M15 3v5M7 8h10v4a5 5 0 0 1-10 0V8ZM12 17v4"/>'), ukur: SV('<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>'), tong: SV('<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>'), db: SV('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>') };
const GRUP = [
  ['Pribadi', [['Tampilan dan akun', 'Bahasa, tema, kata sandi, biometrik', 'akun'], ['Notifikasi saya', 'Pengingat absen pulang, tunda notifikasi', 'bel']]],
  ['Modul', [['Quotation dan dokumen', 'Kop, penomoran, S&K, penandatangan', 'dok'], ['Daily Job', 'SLA, checklist BAST, kategori, batas dana', 'job'], ['Uang jalan', 'Harga solar, rasio BBM, golongan tol', 'truk'], ['Absensi', 'Zona, jadwal, toleransi terlambat', 'jam']]],
  ['Organisasi dan sistem', [['Akun dan akses', 'Divisi, peran, persetujuan', 'gembok'], ['Email ke customer', 'Isi, waktu, tanda tangan email', 'surat'], ['Integrasi', 'Kunci Google Maps', 'colok'], ['Satuan baku', 'Satuan standar semua modul', 'ukur'], ['Pengajuan hapus quotation', 'Tidak ada yang menunggu', 'tong'], ['Cadangan dan sistem', 'Unduh, pulihkan, cek Firebase', 'db']]],
];
const SALES = [['Pribadi', [['Tampilan dan akun', 'Bahasa, tema, kata sandi, biometrik', 'akun'], ['Notifikasi saya', 'Pengingat absen pulang, tunda notifikasi', 'bel'], ['Profil sales', 'Nama, telepon, tanda tangan', 'akun']]], ['Modul', [['Quotation dan dokumen', 'Penandatangan, kalimat, pengingat saya', 'dok']]], ['Organisasi dan sistem', [['Pengajuan hapus quotation', 'Status pengajuan milikmu', 'tong']]]];
const QT = [['Kop surat', 'Tagline, alamat, telepon, NPWP, rekening'], ['Penomoran quotation', 'QT/ISL/2026/12/001 · reset bulanan'], ['Aturan dokumen', 'PPN 11% · bahasa Indonesia'], ['Penandatangan, TTD, dan cap', 'Ega Mulya · Direktur'], ['Kalimat standar', 'Pembuka, penutup, catatan'], ['Syarat dan ketentuan', '24 butir · 6 wajib'], ['Template dan tabel per lini', '7 lini bisnis'], ['Markup dan tarif minimum', 'Rekomendasi harga jual per lini'], ['Pengingat tindak lanjut', 'Ingatkan 3 hari setelah terkirim'], ['Target omzet bulanan', 'Rp 1,5 M']];
const QT_SALES = [['Penandatangan dan TTD saya', 'Nama, jabatan, tanda tangan'], ['Kalimat standar saya', 'Pembuka, penutup, catatan'], ['Pengingat tindak lanjut', 'Ingatkan 3 hari setelah terkirim']];

const CSS = `[class*="ingat"],.dj-alert,.nf-banner{display:none!important}
.sp-grup{font:700 11px var(--font-body);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:14px 16px 6px}
.sp-menu{background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden}
.sp-menu .sp-grup{background:var(--bg);border-bottom:1px solid var(--border)}
.sp-tab{display:flex;gap:4px;background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:3px;margin-bottom:10px}.sp-tab span{flex:1;text-align:center;padding:8px 6px;border-radius:8px;font:600 13px var(--font-body);color:var(--muted)}.sp-tab span.on{background:var(--surface);color:var(--head);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.sp-ubin{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}.sp-ubin.hp{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
.sp-u{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:8px;min-height:104px}.sp-u .i{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--sky-soft);color:var(--head)}.sp-u b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-u small{color:var(--muted);font-size:12.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sp-h2{font:700 13px var(--font-body);color:var(--head);margin:18px 2px 10px}
.sp-cari{display:flex;align-items:center;gap:8px;height:44px;padding:0 12px;background:var(--surface);border:1px solid var(--border);border-radius:12px;color:var(--muted);font-size:14px;margin-bottom:10px}
.sp-row{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border)}.sp-row:last-child{border-bottom:0}.sp-row div{flex:1;min-width:0}.sp-row b{display:block;font-size:14px}.sp-row small{display:block;color:var(--muted);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sp-kembali{display:inline-flex;align-items:center;gap:6px;background:var(--sky-soft);color:var(--head);border-radius:999px;padding:6px 12px;font:600 12.5px var(--font-body);margin-bottom:12px}
.sp-kartu-j{display:flex;align-items:center;gap:10px;margin-bottom:12px}.sp-kartu-j h3{margin:0;font-size:16px}
.sp-pil{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--border);border-radius:8px;padding:6px 10px;font-size:13px;background:var(--surface)}
.sp-tag{position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:999;background:#ffd54a;color:#222;padding:4px 14px;border-radius:999px;font:600 12px Inter,sans-serif;white-space:nowrap}
.sp-panah{position:absolute;z-index:999;background:#ffd54a;color:#222;padding:6px 12px;border-radius:10px;font:600 12.5px Inter,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.sp-cincin{outline:3px solid #ffb300!important;outline-offset:3px;border-radius:10px}`;

// fungsi di bawah dijalankan di halaman (toString), jadi hanya memakai argumen
function bangun({ opsi, hp, grup, ik, qt, judulKanan, kembali }) {
  const row = ([l, k, i], on) => `<button type="button" class="st-bag${on ? ' is-aktif' : ''}"><span class="st-bag__ik">${ik[i]}</span><span class="st-bag__t"><b>${l}</b>${hp || opsi === 'c' ? `<small>${k}</small>` : ''}</span><span class="st-bag__p">›</span></button>`;
  const cari = `<div class="sp-cari">${ik.cari}<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Cari pengaturan, mis. biometrik, tema</span></div>`;
  const aktifL = judulKanan || 'Tampilan dan akun';
  const daftarA = `<div class="sp-menu">${grup.map(([g, xs]) => `<div class="sp-grup">${g}</div>${xs.map((x) => row(x, !hp && x[0] === aktifL)).join('')}`).join('')}</div>`;
  const daftarB = `<div class="sp-tab">${grup.map(([g], i) => `<span class="${(judulKanan ? g === 'Modul' : i === 0) ? 'on' : ''}">${g.replace(' dan sistem', '')}</span>`).join('')}</div><div class="sp-menu">${(grup.find(([g]) => (judulKanan ? g === 'Modul' : true)) || grup[0])[1].map((x) => row(x, !hp && x[0] === aktifL)).join('')}</div>`;
  const ubin = (h) => grup.map(([g, xs]) => `<div class="sp-h2">${g}</div><div class="sp-ubin${h ? ' hp' : ''}">${xs.map(([l, k, i]) => `<div class="sp-u"><span class="i">${ik[i]}</span><b>${l}</b><small>${k}</small></div>`).join('')}</div>`).join('');
  const kanan = judulKanan ? `${kembali ? `<span class="sp-kembali">‹ Kembali ke ${kembali}</span>` : ''}<section class="st-kartu"><div class="sp-kartu-j"><span class="st-bag__ik">${ik.dok}</span><h3>${judulKanan}</h3></div><p>Berlaku untuk semua quotation baru. Quotation yang sudah terbit tidak berubah.</p></section><div class="sp-menu" style="margin-top:12px">${qt.map(([l, k]) => `<div class="sp-row"><div><b>${l}</b><small>${k}</small></div><span class="sp-pil">Ubah ›</span></div>`).join('')}</div>` : null;
  const root = document.getElementById('st-root'), asli = root.querySelector('.st-isi');
  const isiKanan = kanan || (asli ? asli.innerHTML : '');
  if (hp) {
    root.innerHTML = kanan ? kanan : opsi === 'c' ? cari + ubin(true) : cari + (opsi === 'b' ? daftarB : daftarA);
  } else {
    const kiri = opsi === 'b' ? cari + daftarB : cari + daftarA;
    root.innerHTML = opsi === 'c' && !kanan ? `<div style="max-width:980px">${cari}${ubin(false)}</div>` : `<div class="st-dua"><div>${kiri}</div><div class="st-isi">${isiKanan}</div></div>`;
  }
}
const LBL = { a: 'Opsi A · Satu daftar berkelompok (Pribadi, Modul, Organisasi dan sistem)', b: 'Opsi B · Tab grup di atas daftar', c: 'Opsi C · Beranda pengaturan berupa ubin per grup' };

(async () => {
  const browser = await chromium.launch();
  const kerja = [
    ['a', 'menu-a'], ['b', 'menu-b'], ['c', 'menu-c'],
    ['a', 'qt-tombol', { tombol: true }], ['a', 'qt-tujuan', { judulKanan: 'Quotation dan dokumen', kembali: 'Quotation' }],
    ['a', 'sales', { sales: true }], ['a', 'sales-qt', { sales: true, judulKanan: 'Quotation dan dokumen' }],
  ];
  for (const [hp, vp] of [[false, { width: 1366, height: 820 }], [true, { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: hp, hasTouch: hp, colorScheme: 'light' });
    for (const [opsi, slug, o = {}] of kerja) {
      const pg = await ctx.newPage();
      await pasang(pg, PUBLIK, { awal });
      await pg.goto(`http://isl.test/app.html#${o.tombol ? 'quotation' : 'pengaturan'}`); await pg.waitForTimeout(2800);
      await pg.addStyleTag({ content: CSS });
      if (o.tombol) { // halaman Quotation: tombol ⚙ disorot + keterangan tujuan barunya
        await pg.evaluate((hp) => { const b = document.querySelector('[data-qt="pengaturan"]') || document.querySelector('[data-qt="m-menu"]'); if (!b) return; b.classList.add('sp-cincin'); const r = b.getBoundingClientRect(), t = document.createElement('div'); t.className = 'sp-panah'; t.innerHTML = 'Tetap di sini → membuka <b>Pengaturan › Quotation dan dokumen</b>'; t.style.top = (r.bottom + 12 + scrollY) + 'px'; t.style.left = Math.max(8, Math.min(r.left - 120, innerWidth - (hp ? 300 : 420))) + 'px'; if (hp) t.style.maxWidth = '280px'; document.body.appendChild(t); }, hp);
      } else {
        await pg.evaluate(`(${bangun.toString()})(${JSON.stringify({ opsi, hp, grup: o.sales ? SALES : GRUP, ik: { ...IK, cari: SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') }, qt: o.sales ? QT_SALES : QT, judulKanan: o.judulKanan || '', kembali: o.kembali || '' })})`);
      }
      const label = LBL[slug.slice(-1)] && slug.startsWith('menu') ? LBL[slug.slice(-1)] : { 'qt-tombol': 'Alur 1 · Tombol ⚙ di Quotation tetap ada', 'qt-tujuan': 'Alur 2 · Terbuka di Pengaturan › Quotation dan dokumen', sales: 'Akun sales · bagian terbatas', 'sales-qt': 'Akun sales · Quotation dan dokumen versi pribadi' }[slug];
      await pg.evaluate((x) => document.body.insertAdjacentHTML('beforeend', `<div class="sp-tag">${x}</div>`), label);
      await pg.waitForTimeout(300);
      const f = `${OUT}sentral-${slug}-${hp ? 'hp' : 'desktop'}.png`; await pg.screenshot({ path: f }); console.log('ok', path.basename(f)); await pg.close();
    }
    await ctx.close();
  }
  await browser.close();
})();
