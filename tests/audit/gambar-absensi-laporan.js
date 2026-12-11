// Gambar 3 usulan desain laporan absensi (PDF operasional beraksen + Excel). Dirender lewat window.__islDok.render(..., { aksen: true }) aplikasi asli.
// Jalankan: NODE_PATH=<folder node_modules berisi playwright> node tests/audit/gambar-absensi-laporan.js
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'gambar') + path.sep;

const CSS = `.isl-page .ab-dh{display:flex;align-items:center;justify-content:space-between;gap:10px}.isl-page .ab-ti{display:flex;align-items:center;gap:10px}
.isl-page .ab-ti img{height:30px}.isl-page .ab-dh h1{margin:0;font:800 22px/1.15 ISLPJS,Arial,sans-serif;color:#0B3A6E}.isl-page .ab-dh h1 em{font-style:normal;color:#F7941D}
.isl-page .ab-pr{text-align:right;font-size:10px;color:#5F6E80}.isl-page .ab-pr b{display:block;font-size:13px;color:#0B3A6E}
.isl-page .ab-gl{height:3px;background:linear-gradient(90deg,#1d5fd6,#F7941D);margin:10px 0 12px;border-radius:3px}
.isl-page .ab-kp{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:12px}.isl-page .ab-kp div{border:1px solid #DCE3EC;border-radius:8px;padding:7px 9px}
.isl-page .ab-kp b{display:block;font-size:17px;color:#0B3A6E}.isl-page .ab-kp small{font-size:9px;color:#5F6E80}
.isl-page table.ab-t{width:100%;border-collapse:collapse;font-size:9.5px}.isl-page .ab-t th{background:#0B3A6E;color:#fff;text-align:left;padding:5px 6px;font-weight:600}
.isl-page .ab-t td{padding:5px 6px;border-bottom:1px solid #E6EBF1}.isl-page .ab-t tr:nth-child(even) td{background:#F6F8FB}.isl-page .ab-t .r{text-align:right}
.isl-page .ab-sub{font:700 11px Arial;color:#0B3A6E;margin:10px 0 5px;border-left:3px solid #F7941D;padding-left:6px}
.isl-page .s{display:inline-block;padding:1px 6px;border-radius:9px;font-size:8.5px;font-weight:700}.isl-page .sH{background:#E4F5EA;color:#1F7A34}.isl-page .sT{background:#FDE7E5;color:#B3261E}.isl-page .sD{background:#FFF3D6;color:#8A5A00}.isl-page .sA{background:#ECEFF3;color:#5F6E80}.isl-page .sP{background:#E3EDFD;color:#1d5fd6}
.isl-page .ft{width:26px;height:20px;border-radius:3px;background:linear-gradient(160deg,#9aa7b6,#5d6b7b);display:inline-block;vertical-align:middle}
.isl-page table.ab-m{width:100%;border-collapse:collapse;font-size:8.5px;table-layout:fixed}.isl-page .ab-m th,.isl-page .ab-m td{border:1px solid #E1E6ED;text-align:center;padding:3px 0}
.isl-page .ab-m th{background:#0B3A6E;color:#fff;font-weight:600}.isl-page .ab-m td.n{text-align:left;padding-left:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isl-page .ab-m .H{background:#E4F5EA;color:#1F7A34}.isl-page .ab-m .T{background:#FDE7E5;color:#B3261E;font-weight:700}.isl-page .ab-m .D{background:#FFF3D6;color:#8A5A00}.isl-page .ab-m .A{background:#ECEFF3;color:#5F6E80}.isl-page .ab-m .P{background:#E3EDFD;color:#1d5fd6}
.isl-page .ab-lg{display:flex;gap:10px;font-size:9px;color:#5F6E80;margin-top:8px}.isl-page .ab-lg span{display:inline-flex;align-items:center;gap:4px}
.xl{font:12px Calibri,Arial,sans-serif;background:#fff;border:1px solid #c8c8c8;width:760px}.xl-bar{background:#217346;color:#fff;padding:6px 10px;font-weight:600}
.xl table{border-collapse:collapse;width:100%}.xl td,.xl th{border:1px solid #d4d4d4;padding:3px 6px;white-space:nowrap}.xl th{background:#f3f3f3;color:#444;font-weight:400;text-align:center}
.xl .h td{background:#0B3A6E;color:#fff;font-weight:700}.xl .tabs{display:flex;gap:2px;background:#f3f3f3;padding:4px 6px;border-top:1px solid #c8c8c8}.xl .tabs span{padding:3px 10px;background:#e6e6e6}.xl .tabs .on{background:#fff;color:#217346;font-weight:700;border-bottom:2px solid #217346}`;

const ORG = [['Ega Mulya', 'Owner'], ['Rina Lestari', 'Marketing'], ['Andi Pratama', 'BD'], ['Budi Santoso', 'Trucking'], ['Sari Dewi', 'Admin'], ['Dimas Saputra', 'Trucking'], ['Lina Marlina', 'Finance'], ['Yoga Pratama', 'Gudang']];
const REKAP = [[21, 0, 0, 0, 0, '08.51', '172:40'], [15, 1, 6, 0, 0, '08.58', '168:15'], [17, 2, 3, 1, 0, '09.02', '165:30'], [18, 4, 0, 2, 1, '09.11', '158:05'], [20, 1, 0, 0, 1, '08.55', '166:20'], [19, 3, 0, 0, 2, '09.08', '155:45'], [21, 0, 0, 0, 0, '08.49', '173:10'], [16, 5, 0, 3, 1, '09.14', '150:30']];

const kepala = (judul, periode, logo) => `<div><div class="ab-ti">${logo ? `<img src="${logo}" alt="">` : ''}<h1 style="margin:0;font:800 22px/1.15 ISLPJS,Arial,sans-serif;color:#0B3A6E">LAPORAN <em style="font-style:normal;color:#F7941D">ABSENSI</em></h1></div><div class="ab-pr" style="text-align:left;margin-top:6px"><b style="display:inline;font-size:13px">${periode}</b> · ${judul} · ditarik 1 Des 2026 oleh Ega</div><div class="ab-gl"></div></div>`;

/* Desain 1: rekap bulanan per karyawan */
const d1 = logo => [kepala('Rekap bulanan · semua divisi', 'November 2026', logo),
  `<div class="ab-kp"><div><b>94%</b><small>Kehadiran</small></div><div><b>16</b><small>Terlambat</small></div><div><b>9</b><small>Dinas luar</small></div><div><b>6</b><small>Tidak absen pulang</small></div><div><b>5</b><small>Tidak hadir</small></div></div>`,
  `<div><table class="ab-t"><tr><th>Karyawan</th><th>Divisi</th><th class="r">Hadir</th><th class="r">Terlambat</th><th class="r">Dinas luar</th><th class="r">Tanpa pulang</th><th class="r">Tidak hadir</th><th class="r">Rata masuk</th><th class="r">Total jam</th></tr>${ORG.map((o, i) => `<tr><td><b>${o[0]}</b></td><td>${o[1]}</td>${REKAP[i].map(v => `<td class="r">${v}</td>`).join('')}</tr>`).join('')}</table></div>`];

/* Desain 2: detail harian per karyawan (jam, lokasi, foto) */
const HARI = [['Sen 2 Nov', '08.52', 'Kantor Pusat · 34 m', '17.06', '8:14', 'H'], ['Sel 3 Nov', '09.21', 'Kantor Pusat · 51 m', '17.02', '7:41', 'T'], ['Rab 4 Nov', '08.58', 'Cikarang (dinas luar)', '16.40', '7:42', 'D'], ['Kam 5 Nov', '08.49', 'Gudang Marunda · 20 m', '—', '—', 'P'], ['Jum 6 Nov', '—', '—', '—', '—', 'A'], ['Sen 9 Nov', '08.55', 'Kantor Pusat · 18 m', '17.11', '8:16', 'H']];
const LBL = { H: 'Tepat waktu', T: 'Terlambat 6 mnt', D: 'Dinas luar', P: 'Tanpa pulang', A: 'Tidak hadir' };
const tblHari = () => `<table class="ab-t"><tr><th>Tanggal</th><th>Masuk</th><th>Lokasi masuk</th><th>Pulang</th><th class="r">Durasi</th><th>Status</th><th>Foto</th></tr>${HARI.map(h => `<tr><td>${h[0]}</td><td>${h[1]}</td><td>${h[2]}</td><td>${h[3]}</td><td class="r">${h[4]}</td><td><span class="s s${h[5]}">${LBL[h[5]]}</span></td><td>${h[1] === '—' ? '' : '<span class="ft"></span>'}</td></tr>`).join('')}</table>`;
const d2 = logo => [kepala('Detail harian per karyawan', '1–30 November 2026', logo),
  ...ORG.slice(1, 4).map(o => `<div><div class="ab-sub">${o[0]} · ${o[1]}</div>${tblHari()}</div>`)];

/* Desain 3: matriks kalender (karyawan × hari kerja) */
const TGL = [2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 23, 24, 25, 26, 27, 30];
const kode = (i, j) => ((i * 7 + j * 3) % 17 === 0 ? 'A' : (i * 5 + j) % 11 === 0 ? 'T' : (i === 1 && j % 4 === 1) ? 'D' : (i * 3 + j) % 19 === 0 ? 'P' : 'H');
const d3 = logo => [kepala('Matriks kehadiran', 'November 2026', logo),
  `<div><table class="ab-m"><colgroup><col style="width:118px">${TGL.map(() => '<col>').join('')}<col style="width:30px"><col style="width:30px"></colgroup><tr><th>Karyawan</th>${TGL.map(t => `<th>${t}</th>`).join('')}<th>H</th><th>T</th></tr>${ORG.map((o, i) => { const k = TGL.map((_, j) => kode(i, j)); return `<tr><td class="n"><b>${o[0]}</b></td>${k.map(c => `<td class="${c}">${c}</td>`).join('')}<td><b>${k.filter(c => c !== 'A').length}</b></td><td>${k.filter(c => c === 'T').length}</td></tr>`; }).join('')}</table>
<div class="ab-lg"><span><i class="s sH">H</i>Hadir</span><span><i class="s sT">T</i>Terlambat</span><span><i class="s sD">D</i>Dinas luar</span><span><i class="s sP">P</i>Tanpa pulang</span><span><i class="s sA">A</i>Tidak hadir</span></div></div>`];

/* Excel tiruan per desain (sheet sama isinya dengan PDF) */
const xl = (judul, kolom, baris, tabs) => `<div class="xl"><div class="xl-bar">Absensi-November-2026.xlsx</div><table><tr><th></th>${kolom.map((_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('')}</tr><tr><th>1</th><td colspan="${kolom.length}"><b>${judul}</b></td></tr><tr class="h"><th>2</th>${kolom.map(k => `<td>${k}</td>`).join('')}</tr>${baris.map((b, i) => `<tr><th>${i + 3}</th>${b.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table><div class="tabs">${tabs.map((t, i) => `<span class="${i ? '' : 'on'}">${t}</span>`).join('')}</div></div>`;
const X1 = () => xl('Rekap absensi November 2026', ['Karyawan', 'Divisi', 'Hadir', 'Terlambat', 'Dinas luar', 'Tanpa pulang', 'Tidak hadir', 'Rata masuk', 'Total jam'], ORG.map((o, i) => [o[0], o[1], ...REKAP[i]]), ['Rekap', 'Detail', 'Zona']);
const X2 = () => xl('Detail absensi 1–30 Nov 2026', ['Tanggal', 'Karyawan', 'Masuk', 'Lokasi masuk', 'Lat, Long', 'Pulang', 'Durasi', 'Status', 'Foto'], HARI.map(h => [h[0], 'Rina Lestari', h[1], h[2], h[1] === '—' ? '' : '-6.1214, 106.8833', h[3], h[4], LBL[h[5]], h[1] === '—' ? '' : '<u style="color:#1d5fd6">buka foto</u>']), ['Detail', 'Rekap']);
const X3 = () => xl('Matriks kehadiran November 2026', ['Karyawan', ...TGL.slice(0, 10).map(String), '…', 'H', 'T'], ORG.map((o, i) => { const k = TGL.map((_, j) => kode(i, j)); return [o[0], ...k.slice(0, 10).map(c => `<span style="color:${{ H: '#1F7A34', T: '#B3261E', D: '#8A5A00', P: '#1d5fd6', A: '#5F6E80' }[c]};font-weight:700">${c}</span>`), '…', k.filter(c => c !== 'A').length, k.filter(c => c === 'T').length]; }), ['Matriks', 'Rekap', 'Detail']);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1640, height: 1200 }, deviceScaleFactor: 2, colorScheme: 'light' });
  const DESAIN = [['1-rekap', d1, X1], ['2-detail', d2, X2], ['3-matriks', d3, X3]];
  for (const [nama, blokFn, xlFn] of DESAIN) {
    const pg = await ctx.newPage(); pg.on('pageerror', e => console.log('galat', e.message.slice(0, 120)));
    await pasang(pg, PUBLIK, { awal });
    await pg.goto('http://isl.test/app.html#beranda'); await pg.waitForTimeout(2500);
    const src = `(${blokFn.toString()})`, xs = xlFn();
    await pg.evaluate(async ({ css, src, xs, ORG, REKAP, HARI, LBL, TGL, kodeS, kepalaS, tblHariS }) => {
      Object.assign(window, { ORG, REKAP, HARI, LBL, TGL }); window.kode = eval(kodeS); window.kepala = eval(kepalaS); window.tblHari = eval(tblHariS);
      document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));
      const logo = window.__ISL_LOGO || ''; const r = await window.__islDok.render(eval(src)(logo), { judul: 'Laporan Absensi', lanjut: 'Lanjutan', footer: 'PT Indo Sukses Logistik · Laporan Absensi November 2026', hal: (i, n) => `Hal ${i}/${n}`, aksen: true });
      document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#E9EDF2;display:flex;gap:28px;align-items:flex-start;padding:24px';
      const kiri = document.createElement('div'); kiri.appendChild(r.pages[0]); r.pages[0].style.boxShadow = '0 6px 24px rgba(0,0,0,.18)';
      const kanan = document.createElement('div'); kanan.innerHTML = `<div style="font:700 15px Inter,Arial;margin:0 0 8px;color:#13283D">Excel (sheet yang sama)</div>${xs}`;
      document.body.append(kiri, kanan); document.body.appendChild(document.querySelector('style:last-of-type') || document.createElement('i'));
    }, { css: CSS, src, xs, ORG, REKAP, HARI, LBL, TGL, kodeS: `(${kode.toString()})`, kepalaS: `(${kepala.toString()})`, tblHariS: `(${tblHari.toString()})` });
    await pg.waitForTimeout(500);
    const f = `${OUT}absensi-laporan-${nama}.png`; await pg.screenshot({ path: f, fullPage: true }); console.log('ok', path.relative(process.cwd(), f)); await pg.close();
  }
  await browser.close();
})();
