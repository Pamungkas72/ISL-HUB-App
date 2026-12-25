// Usulan desain Distribusi (kanvas): CERMIN_OPSI=docs/kesepakatan/prototipe/opsi-distribusi.js node alat/buat-cermin.js <folder> <tanggal>. Jangan masuk cermin yang diterbitkan.
// Tiap entri: dari = id lini sumber; ubah = badan fungsi (host) yang mengganti bagian dokumen sebelum dipotret. Hapus entri setelah dipilih.

/* Distribusi (25 Des 2026): chip alamat pick up + tabel tarif dinilai kaku. Data = isian contoh Distribusi di buat-cermin.js. */
const DATA = `
const ASAL = 'Cikarang', UNIT = ['CDE', 'CDD'];
const R = [
  { t: 'Bogor', h: ['650.000', '850.000'] },
  { t: 'Bandung', ex: 1, h: ['1.250.000', '1.600.000'] },
  { t: 'Pekalongan', via: ['Semarang', 'Tegal'], tkbm: 1, h: ['2.900.000', '3.600.000'] }
];
const rp = v => '<i class="op-rp">Rp</i>' + v;
const PIN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.2"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>';
const TRUK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 6h11v10H2zM13 10h5l3 3v3h-8"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
const pasang = (css, html) => host => {
  const tb = host.querySelector('.isl-page table.dp-p'); if (!tb) return;
  const st = document.createElement('style'); st.textContent = '.op-blok{margin:0 0 6px;font-family:ISLInt,Arial;color:#10233F}.op-blok i{font-style:normal}.op-blok .op-rp{font:700 7.5px ISLPJS,Arial;color:#2B7BBF;vertical-align:3px;margin-right:2px}.op-blok .op-h{font:800 11px ISLPJS,Arial;white-space:nowrap}.op-ex{display:inline-block;font:800 7.5px ISLPJS,Arial;letter-spacing:.6px;color:#fff;background:#F2994A;border-radius:20px;padding:2px 7px;margin-left:6px;vertical-align:1px}.op-note{font-size:8.6px;color:#6b7c93;margin-top:2px}' + css;
  host.appendChild(st); const d = document.createElement('div'); d.className = 'op-blok'; d.innerHTML = html; tb.replaceWith(d);
};`;

const opsi = (id, nama, isi) => ({ id, nama, dari: 'distribusi', ubah: DATA + isi });

module.exports = [
  opsi('opsi-a', 'Distribusi: Opsi A (baris kartu)', `
pasang('.a-as{display:flex;align-items:center;gap:11px;background:linear-gradient(90deg,#E4F0FA,#F7FBFE);border-radius:12px;padding:9px 14px;margin-bottom:8px}.a-pin{width:30px;height:30px;border-radius:50%;background:#F89000;display:flex;align-items:center;justify-content:center}.a-as small,.a-kp{font:700 7.8px ISLPJS,Arial;letter-spacing:.9px;text-transform:uppercase;color:#7a8794}.a-as small{display:block}.a-as b{font:800 14px ISLPJS,Arial}.a-as .a-m{margin-left:auto;display:flex;gap:26px}.a-as .a-m b{font-size:11px}.a-kp,.a-br{display:grid;grid-template-columns:1fr 130px 130px;align-items:center}.a-kp{padding:0 1px 4px}.a-kp span{text-align:right;padding-right:14px;color:#0E5A82}.a-kp span:first-child{text-align:left;padding-left:42px;color:#7a8794}.a-br{border:1px solid #C5D3E2;border-radius:12px;margin-bottom:4px;overflow:hidden;min-height:38px}.a-tj{display:flex;align-items:center;gap:10px;padding:6px 10px}.a-no{width:21px;height:21px;border-radius:50%;background:#1E8FC0;color:#fff;font:800 9.5px ISLPJS,Arial;display:flex;align-items:center;justify-content:center;flex:none}.a-tj b{font:700 11.5px ISLPJS,Arial}.a-br .op-h{align-self:stretch;display:flex;align-items:center;justify-content:flex-end;padding-right:14px}.a-br .op-h:nth-child(2){background:#EEF5FB}.a-br .op-h:nth-child(3){background:#DCEDF9}',
  '<div class="a-as"><span class="a-pin">' + PIN + '</span><div><small>Alamat pick up</small><b>' + ASAL + '</b></div><div class="a-m"><div><small>Jenis box</small><b>Box Dry</b></div><div><small>Satuan</small><b>per ritase</b></div></div></div><div class="a-kp"><span>Tujuan</span>' + UNIT.map(u => '<span>' + u + '</span>').join('') + '</div>'
  + R.map((r, i) => '<div class="a-br"><div class="a-tj"><span class="a-no">' + (i + 1) + '</span><div><b>' + (r.via ? r.via.concat(r.t).join(' › ') : r.t) + '</b>' + (r.ex ? '<span class="op-ex">EXPRESS</span>' : '') + (r.via ? '<div class="op-note">Multi drop · 3 titik' + (r.tkbm ? ' · TKBM termasuk' : '') + '</div>' : '') + '</div></div>' + r.h.map(h => '<span class="op-h">' + rp(h) + '</span>').join('') + '</div>').join(''))(host);`),

  opsi('opsi-b', 'Distribusi: Opsi B (kartu rute)', `
pasang('.b-as{display:flex;align-items:center;gap:10px;background:#10233F;color:#fff;border-radius:12px 12px 4px 4px;padding:9px 14px;margin-bottom:5px}.b-as svg{flex:none}.b-as small{font:600 8px ISLPJS,Arial;letter-spacing:1px;text-transform:uppercase;opacity:.7}.b-as b{font:800 14px ISLPJS,Arial}.b-as em{font-style:normal;font:700 9px ISLPJS,Arial;border:1px solid rgba(255,255,255,.35);border-radius:20px;padding:3px 10px}.b-as em:first-of-type{margin-left:auto}.b-kt{display:flex;align-items:stretch;gap:8px;background:#F4F8FC;border-radius:10px;padding:6px 6px 6px 14px;margin-bottom:5px}.b-tj{flex:1;display:flex;flex-direction:column;justify-content:center}.b-tj small{font:600 8px ISLInt,Arial;color:#7a8794}.b-tj b{font:800 12.5px ISLPJS,Arial}.b-un{width:122px;background:#fff;border:1px solid #D5E3F1;border-radius:8px;padding:4px 10px 5px;text-align:right}.b-un small{display:flex;align-items:center;gap:4px;justify-content:flex-end;font:800 8px ISLPJS,Arial;letter-spacing:.6px;color:#2B7BBF}',
  '<div class="b-as">' + PIN + '<div><small>Pick up dari</small> <b>' + ASAL + '</b></div><em>Box Dry</em><em>per ritase</em></div>'
  + R.map(r => '<div class="b-kt"><div class="b-tj"><small>' + (r.via ? 'Multi drop via ' + r.via.join(', ') + (r.tkbm ? ' · TKBM termasuk' : '') : 'Tujuan') + '</small><div><b>' + r.t + '</b>' + (r.ex ? '<span class="op-ex">EXPRESS</span>' : '') + '</div></div>' + r.h.map((h, i) => '<div class="b-un"><small>' + TRUK + UNIT[i] + '</small><span class="op-h">' + rp(h) + '</span></div>').join('') + '</div>').join(''))(host);`),

  opsi('opsi-c', 'Distribusi: Opsi C (jalur rute)', `
pasang('.c-br{display:grid;grid-template-columns:30px 1fr 125px 125px;align-items:center;min-height:34px}.c-br .op-h{text-align:right;padding-right:12px;border-bottom:1px solid #E4ECF4;align-self:stretch;display:flex;align-items:center;justify-content:flex-end}.c-tj{border-bottom:1px solid #E4ECF4;align-self:stretch;display:flex;flex-direction:column;justify-content:center;padding:4px 0}.c-tj b{font:700 11.5px ISLPJS,Arial}.c-nd{position:relative;align-self:stretch}.c-nd:before{content:"";position:absolute;left:11px;top:0;bottom:0;width:2px;background:#9CC7E4}.c-nd:after{content:"";position:absolute;left:6px;top:50%;margin-top:-6px;width:8px;height:8px;border-radius:50%;border:2px solid #1E8FC0;background:#fff}.c-akhir .c-nd:before{bottom:50%}.c-as .c-nd:before{top:50%}.c-as .c-nd:after{left:5px;margin-top:-7px;width:10px;height:10px;border-color:#F89000;background:#F89000}.c-as{min-height:44px}.c-as .c-tj{border-bottom:2px solid #10233F}.c-as .c-tj b{font:800 14px ISLPJS,Arial}.c-as small{font:600 8.6px ISLInt,Arial;color:#6b7c93}.c-un{align-self:stretch;border-bottom:2px solid #10233F;display:flex;align-items:center;justify-content:flex-end;gap:5px;padding-right:12px;font:800 9px ISLPJS,Arial;color:#0E5A82;letter-spacing:.6px}',
  '<div class="c-br c-as"><span class="c-nd"></span><div class="c-tj"><b>' + ASAL + '</b><small>Alamat pick up · Box Dry · per ritase</small></div>' + UNIT.map(u => '<span class="c-un">' + TRUK + u + '</span>').join('') + '</div>'
  + R.map((r, i) => '<div class="c-br' + (i === R.length - 1 ? ' c-akhir' : '') + '"><span class="c-nd"></span><div class="c-tj"><div><b>' + r.t + '</b>' + (r.ex ? '<span class="op-ex">EXPRESS</span>' : '') + '</div>' + (r.via ? '<div class="op-note">Multi drop via ' + r.via.join(' › ') + (r.tkbm ? ' · TKBM termasuk' : '') + '</div>' : '') + '</div>' + r.h.map(h => '<span class="op-h">' + rp(h) + '</span>').join('') + '</div>').join(''))(host);`)
];

/* 25 Des 2026: opsi B dipilih; warna kepala "Pick up dari" masih diputuskan (3 varian) */
const B = module.exports.find(o => o.id === 'opsi-b');
const warna = (id, nama, css) => ({ id, nama, dari: 'distribusi', ubah: B.ubah + `; { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; host.appendChild(s); const v = s.textContent.includes('.b-pin') && host.querySelector('.b-as svg'); if (v) { const w = document.createElement('span'); w.className = 'b-pin'; v.replaceWith(w); w.appendChild(v); } }` });
module.exports.push(
  warna('b1', 'B1: biru gradasi', '.b-as{background:linear-gradient(90deg,#1E8FC0,#4FB0DE)}.b-pin{width:24px;height:24px;border-radius:50%;background:#F89000;display:flex;align-items:center;justify-content:center;flex:none}.b-as small{opacity:.9}.b-as em{background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.6)}'),
  warna('b2', 'B2: biru muda, aksen oranye', '.b-as{background:#E4F2FB;color:#0E5A82;border-bottom:3px solid #F89000}.b-pin{width:24px;height:24px;border-radius:50%;background:#F89000;display:flex;align-items:center;justify-content:center;flex:none}.b-as small{color:#4f7590;opacity:1}.b-as em{background:#fff;border-color:#9CCBE8;color:#0E5A82}'),
  warna('b3', 'B3: biru tua ISL dengan pita diagonal', '.b-as{position:relative;overflow:hidden;padding-right:64px;background:linear-gradient(90deg,#0E5A82,#1E8FC0)}.b-as:after{content:"";position:absolute;top:-6px;bottom:-6px;right:22px;width:14px;background:#F89000;transform:skewX(-22deg)}.b-as:before{content:"";position:absolute;top:-6px;bottom:-6px;right:5px;width:9px;background:#8ACDEB;transform:skewX(-22deg)}.b-as small{opacity:.9}')
);

/* 25 Des 2026: struktur opsi B harus memuat No, rute asal-tujuan, multi drop, layanan, keterangan, dan sampai 6 jenis unit.
   Aturan: semua baris satu pick up = asal di kepala; pick up berbeda = tiap baris "asal → tujuan". */
const susun = (id, nama, unit, rows) => ({ id, nama, dari: 'distribusi', ubah: `
const U = ${JSON.stringify(unit)}, R = ${JSON.stringify(rows)}, satu = R.every(r => r.a === R[0].a);
const tb = host.querySelector('.isl-page table.dp-p'); if (!tb) return;
const n = U.length, lb = n > 3 ? 70 : 118, st = document.createElement('style');
st.textContent = '.k{font-family:ISLInt,Arial;color:#10233F;margin:0 0 6px}.k i{font-style:normal}.k-h{display:flex;align-items:center;gap:10px;background:linear-gradient(90deg,#1E8FC0,#4FB0DE);color:#fff;border-radius:12px 12px 4px 4px;padding:8px 12px}.k-pin{width:24px;height:24px;border-radius:50%;background:#F89000;display:flex;align-items:center;justify-content:center;flex:none}.k-h small{font:600 8px ISLPJS,Arial;letter-spacing:1px;text-transform:uppercase;opacity:.9}.k-h b{font:800 14px ISLPJS,Arial}.k-h em{font-style:normal;font:700 9px ISLPJS,Arial;border:1px solid rgba(255,255,255,.6);background:rgba(255,255,255,.18);border-radius:20px;padding:3px 10px}.k-h em.k-1{margin-left:auto}.k-g{display:grid;grid-template-columns:34px minmax(0,1fr) repeat(' + n + ',' + lb + 'px);column-gap:4px;align-items:stretch}.k-c{padding:6px 0 4px;font:800 8.4px ISLPJS,Arial;letter-spacing:.6px;text-transform:uppercase;color:#0E5A82}.k-c span:nth-child(n+3){text-align:right;padding-right:8px}.k-c span:first-child{text-align:center}.k-r{background:#F4F8FC;border-radius:10px;padding:3px 0;margin-bottom:3px}.k-no{align-self:center;justify-self:center;width:21px;height:21px;border-radius:50%;background:#1E8FC0;color:#fff;font:800 9.5px ISLPJS,Arial;display:flex;align-items:center;justify-content:center}.k-t{align-self:center;padding:2px 4px 2px 0}.k-t b{font:800 11px ISLPJS,Arial}.k-t u{text-decoration:none;color:#F89000;font-weight:800;padding:0 5px}.k-ex{display:inline-block;font:800 7.5px ISLPJS,Arial;letter-spacing:.6px;color:#fff;background:#F2994A;border-radius:20px;padding:2px 7px;margin-left:6px}.k-n{font-size:8.6px;color:#6b7c93;margin-top:2px}.k-p{display:flex;align-items:center;justify-content:flex-end;background:#fff;border:1px solid #D5E3F1;border-radius:8px;padding:0 ' + (n > 3 ? 4 : 8) + 'px;min-height:27px;font:800 ' + (n > 3 ? 9.6 : 11) + 'px ISLPJS,Arial;white-space:nowrap}.k-p:last-child{margin-right:4px}.k-p i{font:700 7px ISLPJS,Arial;color:#2B7BBF;margin-right:2px;vertical-align:3px}';
host.appendChild(st);
const PIN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2.4"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>', panah = '<u>→</u>';
const d = document.createElement('div'); d.className = 'k';
d.innerHTML = '<div class="k-h"><span class="k-pin">' + PIN + '</span><div>' + (satu ? '<small>Pick up dari</small> <b>' + R[0].a + '</b>' : '<small>Rute</small> <b>Pick up → tujuan</b>') + '</div><em class="k-1">Box Dry</em><em>per ritase</em></div>'
  + '<div class="k-g k-c"><span>No</span><span>' + (satu ? 'Tujuan' : 'Rute') + '</span>' + U.map(u => '<span>' + u + '</span>').join('') + '</div>'
  + R.map((r, i) => '<div class="k-g k-r"><span class="k-no">' + (i + 1) + '</span><div class="k-t"><b>' + (satu ? '' : r.a + panah) + r.t.join(panah) + '</b>' + (r.ex ? '<span class="k-ex">EXPRESS</span>' : '') + (r.n || r.t.length > 1 ? '<div class="k-n">' + [r.t.length > 1 ? 'Multi drop ' + r.t.length + ' titik' : '', r.n].filter(Boolean).join(' · ') + '</div>' : '') + '</div>' + r.h.map(h => '<span class="k-p">' + (h ? '<i>Rp</i>' + h : '—') + '</span>').join('') + '</div>').join('');
tb.replaceWith(d);` });
const r = (a, t, h, x) => ({ a, t: [].concat(t), h, ...x }), C = 'Cikarang';
module.exports.push(
  susun('k1', 'Kasus 1: satu pick up, banyak tujuan', ['CDE', 'CDD'], [r(C, 'Bogor', ['650.000', '850.000']), r(C, 'Bandung', ['1.250.000', '1.600.000'], { ex: 1 }), r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['2.900.000', '3.600.000'], { n: 'TKBM termasuk' }), r(C, 'Cirebon', ['1.900.000', '2.400.000']), r(C, 'Sukabumi', ['1.100.000', '1.400.000'], { n: 'Termasuk asuransi' })]),
  susun('k2', 'Kasus 2: pick up berbeda tiap rute', ['CDE', 'CDD'], [r(C, 'Bogor', ['650.000', '850.000']), r('Karawang', 'Bandung', ['1.150.000', '1.500.000'], { ex: 1 }), r('Marunda', ['Bekasi', 'Cibitung', 'Cikarang'], ['900.000', '1.200.000']), r('Tangerang', 'Serang', ['800.000', '1.050.000'], { n: 'TKBM termasuk' }), r('Bandung', C, ['1.100.000', '1.450.000'])]),
  susun('k3', 'Kasus 3: enam jenis unit', ['Blind Van', 'CDE', 'CDD', 'CDD Long', 'Fuso', 'Tronton'], [r(C, 'Bogor', ['450.000', '650.000', '850.000', '1.050.000', '1.600.000', '2.200.000']), r(C, 'Bandung', ['850.000', '1.250.000', '1.600.000', '1.900.000', '2.800.000', '3.700.000'], { ex: 1 }), r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['', '2.900.000', '3.600.000', '4.200.000', '5.900.000', '7.800.000'], { n: 'TKBM termasuk' })])
);

/* 25 Des 2026: tabel dirombak (huruf senada dengan judul, mudah dipindai). Tiga gaya: T1 garis, T2 zebra, T3 jalur harga. Kepala B1. */
const gaya = (id, nama, css, unit = ['CDE', 'CDD'], rows = [r(C, 'Bogor', ['650.000', '850.000']), r(C, 'Bandung', ['1.250.000', '1.600.000'], { ex: 1 }), r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['2.900.000', '3.600.000'], { n: 'TKBM termasuk' }), r(C, 'Cirebon', ['1.900.000', '2.400.000']), r(C, 'Sukabumi', ['1.100.000', '1.400.000'], { n: 'Termasuk asuransi' })]) => { const o = susun(id, nama, unit, rows);
  o.ubah = o.ubah.replace("tb.replaceWith(d);", `const h = d.querySelector('.k-h'), t = document.createElement('table'); t.className = 'tt';
t.innerHTML = '<thead><tr><th class="c">No</th><th>' + (satu ? 'Tujuan' : 'Rute') + '</th>' + U.map(u => '<th class="p">' + u + '</th>').join('') + '</tr></thead><tbody>' + R.map((x, i) => '<tr><td class="c no">' + (i + 1) + '</td><td><b>' + (satu ? '' : x.a + panah) + x.t.join(panah) + '</b>' + (x.ex ? '<span class="k-ex">EXPRESS</span>' : '') + (x.n || x.t.length > 1 ? '<div class="k-n">' + [x.t.length > 1 ? 'Multi drop ' + x.t.length + ' titik' : '', x.n].filter(Boolean).join(' · ') + '</div>' : '') + '</td>' + x.h.map(v => '<td class="p">' + (v ? '<i>Rp</i>' + v : '<span style="color:#8A9BB0;padding-right:16px">–</span>') + '</td>').join('') + '</tr>').join('') + '</tbody>';
const s2 = document.createElement('style'); s2.textContent = '.isl-page.tema-b{padding-top:18px !important}.isl-page .isl-kopA.kb{height:72px !important;min-height:72px !important;max-height:72px !important}.tt{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;margin-top:4px}.tt th,.tt td{padding:5px 10px;vertical-align:middle;text-align:left;color:#10233F}.tt th{font:800 11px ISLPJS,Arial;letter-spacing:.8px;text-transform:uppercase;color:#0E5A82}.tt th:first-child{width:42px}.tt th.c,.tt td.c{text-align:center;padding-left:4px;padding-right:4px}.tt u{display:inline-block;text-decoration:none;color:#F89000;padding:0 6px}.tt .p{text-align:right;width:124px;white-space:nowrap}.tt td.p,.tt td.no{font:800 13px ISLPJS,Arial}.tt td b{font:800 13px ISLPJS,Arial}.tt td i{font:700 8.5px ISLPJS,Arial;color:#2B7BBF;margin-right:3px;vertical-align:3px}.tt .k-n{font-size:10px}' + ${JSON.stringify(css)}; host.appendChild(s2);
const pg = host.querySelector('.isl-page.tema-b'), bg = pg ? getComputedStyle(pg, '::before').backgroundImage : '', m0 = bg.includes('svg+xml,') && bg.slice(bg.indexOf('svg+xml,') + 8, bg.lastIndexOf('")'));
if (m0) { const g = (m0.includes('%3C') ? decodeURIComponent(m0) : m0.split(String.fromCharCode(92)).join('')).replace("604,0 794,0 794,132 556,132", "604,0 794,0 794,99 568,99").replace("566,0 590,0 542,132 518,132", "566,0 590,0 554,99 530,99").replace("620,0 634,0 586,132 572,132", "620,0 634,0 598,99 584,99");
  s2.textContent += '.isl-page.tema-b:not(.isl-lanjut)::before{background-image:url("data:image/svg+xml,' + encodeURIComponent(g).replace(/'/g, '%27') + '") !important}'; }
d.replaceChildren(h, t); tb.replaceWith(d);`); return o; };
module.exports.push(
  gaya('t1', 'T1: garis penuh', '.tt{border-top:1.5px solid #8FB4D4;border-left:1.5px solid #8FB4D4}.tt th,.tt td{border-right:1.5px solid #8FB4D4;border-bottom:1.5px solid #8FB4D4}.tt th{background:#E3F0FA}'),
  gaya('t2', 'T2: zebra', '.tt th{border-bottom:2.5px solid #1E8FC0}.tt tbody tr:nth-child(even) td{background:#DDEEF9}.tt tbody tr:nth-child(odd) td{background:#fff}.tt tbody tr:last-child td{border-bottom:2.5px solid #1E8FC0}'),
  gaya('t3', 'T3: jalur harga', '.tt th{background:#0E5A82;color:#fff}.tt td{border-bottom:1.5px solid #B9CCDD}.tt td.no{background:#1E8FC0;color:#fff;border-bottom-color:#fff}.tt td.p{background:#F1F7FC}.tt td.p:last-child{background:#DCEDF9}')
);

/* 25 Des 2026: zebra terpilih; kepala pick up diramping; diterapkan ke pola rute. */
const Z = '.tt th{border-bottom:2.5px solid #1E8FC0}.tt tbody tr:nth-child(even) td{background:#DDEEF9}.tt tbody tr:nth-child(odd) td{background:#fff}.tt tbody tr:last-child td{border-bottom:2.5px solid #1E8FC0}.k .k-h{padding:4px 10px;gap:8px;border-radius:7px 7px 2px 2px}.k .k-pin{width:17px;height:17px}.k .k-pin svg{width:11px;height:11px}.k .k-h b{font-size:11.5px}.k .k-h small{font-size:7.5px}.k .k-h em{padding:0 8px;font-size:8px}';
const Z6 = '.tt .p{width:76px;padding-left:3px;padding-right:5px}.tt th{font-size:9px;letter-spacing:.3px}.tt td.p{font-size:10.5px}.tt td.p i{font-size:7px;margin-right:1px}';
module.exports.push(
  gaya('z1', 'Pola 1: satu pick up, banyak tujuan', Z, ['CDE', 'CDD'], ['Bogor', 'Bandung', 'Cirebon', 'Sukabumi', 'Tasikmalaya', 'Purwakarta', 'Serang', 'Cilegon'].map((t, i) => r(C, t, [['650.000', '850.000'], ['1.250.000', '1.600.000'], ['1.900.000', '2.400.000'], ['1.100.000', '1.400.000'], ['2.100.000', '2.700.000'], ['750.000', '950.000'], ['900.000', '1.150.000'], ['1.050.000', '1.350.000']][i], i === 1 ? { ex: 1 } : {}))),
  gaya('z2', 'Pola 2: rute berpasangan (asal dan tujuan)', Z, ['CDE', 'CDD'], [r(C, 'Bogor', ['650.000', '850.000']), r('Karawang', 'Bandung', ['1.150.000', '1.500.000'], { ex: 1 }), r('Marunda', 'Cibitung', ['700.000', '900.000']), r('Tangerang', 'Serang', ['800.000', '1.050.000'], { n: 'TKBM termasuk' }), r('Bandung', C, ['1.100.000', '1.450.000']), r('Cibitung', 'Semarang', ['2.600.000', '3.300.000'])]),
  gaya('z3', 'Pola 3: multi drop (banyak titik)', Z, ['CDE', 'CDD'], [r(C, ['Bekasi', 'Cibitung'], ['800.000', '1.050.000']), r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['2.900.000', '3.600.000'], { n: 'TKBM termasuk' }), r(C, ['Bogor', 'Sukabumi', 'Cianjur', 'Bandung'], ['1.850.000', '2.350.000']), r(C, ['Cirebon', 'Tegal', 'Pekalongan', 'Semarang', 'Kudus', 'Surabaya'], ['5.400.000', '6.900.000'], { ex: 1 })]),
  gaya('z4', 'Pola 4: banyak jenis unit', Z + Z6, ['Blind Van', 'CDE', 'CDD', 'CDD Long', 'Fuso', 'Tronton'], [r(C, 'Bogor', ['450.000', '650.000', '850.000', '1.050.000', '1.600.000', '2.200.000']), r(C, 'Bandung', ['850.000', '1.250.000', '1.600.000', '1.900.000', '2.800.000', '3.700.000'], { ex: 1 }), r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['', '2.900.000', '3.600.000', '4.200.000', '5.900.000', '7.800.000'], { n: 'TKBM termasuk' })])
);

/* 25 Des 2026: blok pick up dan judul kolom disatukan, tanpa chip; tiga varian H1-H3. */
function kepala(v, t, U, satu, asal, pin) {
  const n = U.length, judul = '<span class="kj">' + (v === 2 ? '' : pin) + '<span><small>' + (satu ? 'Origin' : 'Rute') + '</small><b>' + (satu ? asal : 'Origin → destinasi') + '</b></span></span>', info = 'Box Dry · per ritase';
  const unit = U.map(u => '<th class="p">' + u + '</th>').join(''), tuj = satu ? 'Destinasi' : 'Rute';
  t.tHead.innerHTML = v === 3
    ? '<tr class="a"><th colspan="2" rowspan="2" class="jd">' + judul + '</th><th colspan="' + n + '" class="grp">' + info + '</th></tr><tr class="b3">' + unit + '</tr>'
    : '<tr class="a"><th colspan="' + (n + 2) + '">' + '<span class="kb">' + judul + '<span class="ki">' + info + '</span></span></th></tr><tr class="b"><th class="c">No</th><th>' + tuj + '</th>' + unit + '</tr>';
  const s = document.createElement('style'), G = 'linear-gradient(90deg,#1E8FC0,#4FB0DE)', K = '.tt.tt thead ';
  s.textContent = K + 'th{border:0;letter-spacing:.8px}' + K + '.kj{display:flex;align-items:center;gap:9px;text-transform:none}' + K + '.kj small{display:block;font:700 8px ISLPJS,Arial;letter-spacing:1.3px;text-transform:uppercase;line-height:1.3}' + K + '.kj b{display:block;font:800 15px ISLPJS,Arial;letter-spacing:0;line-height:1.3}' + K + '.kj svg{width:19px;height:19px}' + K + '.kb{display:flex;align-items:center;justify-content:space-between}' + K + '.ki{font:700 10px ISLPJS,Arial;letter-spacing:.3px;text-transform:none}.tt{margin-top:0 !important}'
    + '.tt.tt{table-layout:auto;margin-top:0}.tt.tt th:first-child{width:auto}.tt.tt tbody td:first-child{width:34px}.tt.tt tbody td:nth-child(2){width:100%}.tt.tt tbody td.p{min-width:' + (n > 3 ? 82 : 132) + 'px}' + (v === 1 ? K + 'tr{background:' + G + '}' + K + 'th{background:transparent;color:#fff}' + K + 'tr.a th{background:#1E8FC0;padding:8px 14px 7px;border-radius:9px 9px 0 0;border-bottom:1px solid #7FC3E4}' + K + 'tr.b th{background:#1E8FC0;padding-top:6px;padding-bottom:6px;border-bottom:3px solid #F89000}'
    : v === 2 ? K + 'tr.a th{background:#fff;color:#0E5A82;padding:2px 0 7px}' + K + '.kj{border-left:5px solid #F89000;padding-left:10px}' + K + '.kj small{color:#1E8FC0}' + K + '.ki{color:#5B6B80}' + K + 'tr.b th{background:#1E8FC0;color:#fff;padding-top:7px;padding-bottom:7px}' + K + 'tr.b th{font-size:' + (n > 3 ? 12 : 13.5) + 'px;letter-spacing:' + (n > 3 ? 0 : .5) + 'px;padding-top:6px;padding-bottom:6px;line-height:16px;white-space:nowrap' + (n > 3 ? ';padding-left:3px;padding-right:5px' : '') + '}' + K + 'tr.b th:first-child{border-radius:8px 0 0 0}' + K + 'tr.b th:last-child{border-radius:0 8px 0 0}'
    : K + 'th{background:#1E8FC0;color:#fff}' + K + 'th.jd{padding:8px 14px;border-radius:9px 0 0 0;border-bottom:3px solid #F89000}' + K + 'th.grp{background:#0E5A82;text-align:center;font:700 10px ISLPJS,Arial;padding:5px;border-radius:0 9px 0 0;text-transform:none}' + K + 'tr.b3 th{padding-top:5px;padding-bottom:5px;border-bottom:3px solid #F89000}');
  t.parentNode.appendChild(s);
  const tinggi = e => e.getBoundingClientRect().height, rs = t.tHead.rows, atas = v === 2 ? tinggi(rs[0]) : 0, t2 = v === 2 ? tinggi(rs[1]) : tinggi(t.tHead);
  t.style.background = G + ' left ' + atas + 'px / 100% ' + t2 + 'px no-repeat'; t.style.borderRadius = '9px 9px 0 0';
  s.textContent += K + 'tr{background:transparent}' + (v === 2 ? K + 'tr.b th' : K + 'th:not(.grp)') + '{background:transparent !important}';
}
const R1 = ['Bogor', 'Bandung', 'Cirebon', 'Sukabumi', 'Tasikmalaya', 'Purwakarta', 'Serang', 'Cilegon'].map((t, i) => r(C, t, [['650.000', '850.000'], ['1.250.000', '1.600.000'], ['1.900.000', '2.400.000'], ['1.100.000', '1.400.000'], ['2.100.000', '2.700.000'], ['750.000', '950.000'], ['900.000', '1.150.000'], ['1.050.000', '1.350.000']][i], i === 1 ? { ex: 1 } : {}));
['Varian 1: satu blok biru', 'Varian 2: judul polos, kolom biru', 'Varian 3: kepala bertingkat'].forEach((nama, i) => {
  const o = gaya('h' + (i + 1), nama, Z, ['CDE', 'CDD'], R1);
  o.ubah = o.ubah.replace('d.replaceChildren(h, t); tb.replaceWith(d);', () => 'd.replaceChildren(t); tb.replaceWith(d); (' + kepala + ')(' + (i + 1) + ", t, U, satu, R[0].a, PIN.replace('stroke=\"#fff\"', 'stroke=\"' + (" + (i + 1) + " === 2 ? '#F89000' : '#fff') + '\"'));");
  module.exports.push(o);
});

module.exports.push(gaya('z5', 'Pola 5: multi drop 3, 4, dan 8 titik', Z + Z6, ['Blind Van', 'CDE', 'CDD', 'CDD Long', 'Fuso', 'Tronton'], [r(C, ['Semarang', 'Tegal', 'Pekalongan'], ['', '2.900.000', '3.600.000', '4.200.000', '5.900.000', '7.800.000']), r(C, ['Bogor', 'Sukabumi', 'Cianjur', 'Bandung'], ['1.100.000', '1.850.000', '2.350.000', '2.700.000', '3.900.000', '5.100.000']), r(C, ['Bekasi', 'Karawang', 'Cirebon', 'Tegal', 'Pekalongan', 'Semarang', 'Kudus', 'Surabaya'], ['', '', '6.900.000', '7.800.000', '10.500.000', '13.900.000'])]));
module.exports.push(gaya('z6', 'Catatan per rute', Z + Z6, ['Blind Van', 'CDE', 'CDD', 'CDD Long', 'Fuso', 'Tronton'], [r(C, 'Bogor', ['450.000', '650.000', '850.000', '1.050.000', '1.600.000', '2.200.000']), r('Karawang', 'Bandung', ['850.000', '1.150.000', '1.500.000', '1.800.000', '2.700.000', '3.600.000'], { ex: 1 }), r('Tangerang', 'Serang', ['550.000', '800.000', '1.050.000', '1.250.000', '1.900.000', '2.500.000'], { n: 'TKBM termasuk' }), r('Cibitung', 'Semarang', ['', '2.600.000', '3.300.000', '3.900.000', '5.600.000', '7.400.000'], { n: 'TKBM dan tol termasuk · muat malam, konfirmasi H-1' })]));
/* 25 Des 2026: Varian 2 terpilih; empat pola rute memakainya (V2-1..4). */
module.exports.filter(o => /^z[1-6]$/.test(o.id)).forEach(z => module.exports.push({ ...z, id: 'v' + z.id[1], ubah: z.ubah.replace('d.replaceChildren(h, t); tb.replaceWith(d);', () => 'd.replaceChildren(t); tb.replaceWith(d); (' + kepala + ")(2, t, U, satu, R[0].a, '');") }));

/* 25 Des 2026: ketentuan nomor 2 diringkas (usulan, belum di aplikasi). */
const SK2 = 'Barang wajib diasuransikan. Bila lewat kami, sertakan dokumen nilai barang; premi mengikuti asuransi.';
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) if (x.data.includes('Pemilik barang wajib mengasuransikan')) x.data = ${JSON.stringify(SK2)};`; });

/* 25 Des 2026: sudut membulat, garis bingkai menyambung dari judul kolom ke garis bawah. */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
const jd = document.createElement('table'); jd.className = 'tt'; jd.appendChild(document.createElement('thead')).appendChild(t.tHead.rows[0]);
const bk = document.createElement('div'); bk.className = 'bk'; t.before(jd, bk); bk.appendChild(t);
const cs = document.createElement('style'); cs.textContent = '.bk{border:1px solid rgba(30,143,192,.28);border-radius:12px;overflow:hidden}.tt.tt tbody tr:last-child td{border-bottom:0}.bk .tt.tt th:first-child,.bk .tt.tt td:first-child{padding-left:10px}'; bk.parentNode.appendChild(cs);
t.style.borderRadius = '0'; t.style.background = 'linear-gradient(90deg,#1E8FC0,#4FB0DE) left top / 100% ' + t.tHead.getBoundingClientRect().height + 'px no-repeat';`; });

/* 25 Des 2026: multi drop = kota akhir sebagai destinasi, titik lain di baris kecil "via" (tidak menumpuk). */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
const rinci = [];
R.forEach((x, i) => { if (x.t.length < 2) return; const td = t.tBodies[0].rows[i].cells[1];
  td.innerHTML = '<b>' + (satu ? '' : x.a + panah) + x.t[x.t.length - 1] + '</b>' + (x.ex ? '<span class="k-ex">EXPRESS</span>' : '') + '<div class="k-n">via ' + (x.t.length > 6 ? (x.t.length - 1) + ' titik (rute ' + 'ABCDE'[rinci.push(x.t.join(' → ')) - 1] + ')' : x.t.slice(0, -1).join(', ')) + (x.n ? (n > 3 ? '<br>' : ' · ') + x.n : '') + '</div>'; });
rinci.forEach((v, k) => { const f = document.createElement('div'); f.style.cssText = 'font-size:9.5px;color:#44556b;margin-top:5px'; f.innerHTML = '<b>Rute ' + 'ABCDE'[k] + '</b> (urutan kirim): ' + v; (bk.parentNode).insertBefore(f, bk.nextSibling); });`; });

/* 25 Des 2026: biaya titik drop cukup di S&K (hemat ruang); ketentuan multi drop hanya muncul bila ada multi drop. */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
const daun = re => [...host.querySelectorAll('*')].filter(e => re.test(e.textContent) && ![...e.children].some(c => re.test(c.textContent)));
daun(/Titik drop di luar paket/).forEach(e => e.remove());
if (!R.some(x => x.t.length > 1)) { daun(/Multi drop dihitung/).forEach(e => e.closest('.isl-ti').remove()); host.querySelectorAll('.isl-ti .n').forEach((n, i) => { n.textContent = (i + 1) + '.'; }); }`; });

/* 25 Des 2026: butir bawaan mengikuti isi penawaran (jenis unit yang dikutip, tanda TKBM). */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
const gabung = a => a.length < 3 ? a.join(' dan ') : a.slice(0, -1).join(', ') + ', dan ' + a[a.length - 1];
const kecil = ['CDE', 'CDD', 'CDD Long', 'Blind Van'].filter(u => U.includes(u)), besar = ['Fuso', 'Tronton'].filter(u => U.includes(u));
const RE = /(Rp[\\d.]+(?: per 24 jam)?) untuk kendaraan jenis CDE, CDD, dan Blind Van, serta (Rp[\\d.]+(?: per 24 jam)?) untuk kendaraan jenis Fuso dan Tronton/;
host.querySelectorAll('.isl-ti > span:not(.n)').forEach(s => { let x = s.textContent;
  x = x.replace(RE, (m, a, b) => [[a, kecil], [b, besar]].filter(p => p[1].length).map(p => p[0] + ' untuk kendaraan jenis ' + gabung(p[1])).join(', serta '));
  if (!R.some(r => /TKBM/.test(r.n || ''))) x = x.replace(', kecuali yang ditandai di tabel', '');
  if (x !== s.textContent) s.textContent = x; });`; });

/* 25 Des 2026: unit sampai 3 jenis = kolom Catatan (Express, TKBM, lainnya); lebih dari itu tetap di bawah nama rute. */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
if (U.length <= 3 && R.some(x => x.ex || x.n)) { const W = 'width:170px;min-width:170px;max-width:170px;text-align:left;padding-left:8px';
  const th = document.createElement('th'); th.textContent = 'Catatan'; th.style.cssText = W; const hr = t.tHead.rows[0]; hr.insertBefore(th, hr.cells[2]); jd.querySelector('th').colSpan += 1;
  R.forEach((x, i) => { const tr = t.tBodies[0].rows[i], nm = tr.cells[1], td = tr.insertCell(2), ex = nm.querySelector('.k-ex'), d = nm.querySelector('.k-n');
    td.style.cssText = W + ';font-size:10.5px;font-weight:600;color:#5b6b80'; if (ex) { ex.style.marginLeft = '0'; td.appendChild(ex); }
    if (!x.n) return; if (d) { d.textContent = d.textContent.replace(x.n, '').replace(/\\s*·\\s*$/, ''); if (!d.textContent.trim()) d.remove(); }
    const c = document.createElement('span'); c.textContent = x.n; c.style.cssText = 'display:inline-block;vertical-align:middle' + (ex ? ';margin-left:6px' : ''); td.appendChild(c); }); }`; });

/* 25 Des 2026: rute berpasangan, panah sejajar: lebar origin = origin terpanjang (maks 170px; lebih panjang menjorok). */
module.exports.filter(o => /^v[1-6]$/.test(o.id)).forEach(o => { o.ubah += `
if (!satu && U.length > 3) [...t.tBodies[0].rows].forEach(tr => { const u = tr.cells[1].querySelector('u'); if (u) u.before(document.createElement('br')); });
if (!satu && U.length <= 3) { const asal = [...t.tBodies[0].rows].map(tr => { const u = tr.cells[1].querySelector('u'); if (!u || !u.previousSibling) return null;
    const s = document.createElement('span'); s.style.cssText = 'display:inline-block;white-space:nowrap'; s.textContent = u.previousSibling.textContent.trim(); u.previousSibling.replaceWith(s); return s; }).filter(Boolean);
  const skala = t.getBoundingClientRect().width / t.offsetWidth || 1, L = asal.map(s => s.getBoundingClientRect().width / skala), W = Math.ceil(Math.max(0, ...L.filter(w => w <= 170)));
  asal.forEach(s => { s.style.minWidth = W + 'px'; }); }`; });

/* 25 Des 2026: 3 opsi penempatan catatan per rute (kolom Catatan ditolak). */
const CAT = {
v7: ['Opsi A: nomor catatan di bawah tabel', `
const bawah = [];
R.forEach((x, i) => { if (!x.n) return; const nm = t.tBodies[0].rows[i].cells[1], d = nm.querySelector('.k-n'); if (d) d.remove();
  const u = document.createElement('span'); u.textContent = bawah.push(x.n); u.style.cssText = 'display:inline-block;margin-left:4px;vertical-align:top;font:800 9px ISLPJS,Arial;color:#F89000'; (nm.querySelector('b:last-of-type') || nm).after(u); });
const f = document.createElement('div'); f.style.cssText = 'font-size:10px;line-height:1.7;color:#44556b;margin-top:6px';
f.innerHTML = bawah.map((v, k) => '<div><b style="color:#F89000">' + (k + 1) + '</b>&nbsp; ' + v + '</div>').join(''); bk.after(f);`],
v8: ['Opsi B: baris catatan di bawah rutenya', `
const brs = [...t.tBodies[0].rows];
brs.forEach((tr, i) => { const x = R[i]; [...tr.cells].forEach(c => { c.style.setProperty('background', i % 2 ? '#DDEEF9' : '#fff', 'important'); });
  if (!x.n) return; const d = tr.cells[1].querySelector('.k-n'); if (d) d.remove();
  const n = document.createElement('tr'), a = n.insertCell(), b = n.insertCell(); b.colSpan = U.length + 1; b.textContent = '↳ ' + x.n;
  [a, b].forEach(c => { c.style.setProperty('background', i % 2 ? '#DDEEF9' : '#fff', 'important'); c.style.setProperty('border', '0', 'important'); c.style.setProperty('padding-top', '0', 'important'); });
  b.style.cssText += ';font-size:10.5px;font-weight:600;color:#5b6b80;text-align:left'; [...tr.cells].forEach(c => { c.style.setProperty('border-bottom', '0', 'important'); c.style.setProperty('padding-bottom', '2px', 'important'); }); tr.after(n); });`],
v9: ['Opsi C: label kecil di bawah nama rute', `
R.forEach((x, i) => { if (!x.n && !x.ex) return; const nm = t.tBodies[0].rows[i].cells[1], d = nm.querySelector('.k-n'), ex = nm.querySelector('.k-ex'); if (d) d.remove();
  const w = document.createElement('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-top:3px';
  if (ex) { ex.style.marginLeft = '0'; w.appendChild(ex); }
  (x.n ? x.n.split(' · ') : []).forEach(v => { const c = document.createElement('span'); c.textContent = v; c.style.cssText = 'font-size:8.5px;font-weight:700;line-height:12px;padding:1px 6px;border-radius:7px;border:1px solid #9CCBE6;color:#0E5A82;background:#fff'; w.appendChild(c); });
  nm.appendChild(w); });`]
};
const dasar = module.exports.find(o => o.id === 'v6');
Object.entries(CAT).forEach(([id, [nama, kode]]) => module.exports.push({ ...dasar, id, nama, ubah: dasar.ubah + '\n{' + kode + '}' }));
