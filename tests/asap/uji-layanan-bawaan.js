/* Layanan bawaan bisa diganti nama, dihapus, dan dikembalikan (Gudang, PLB, Depo, CC, Open Yard); periode storage; isian uang ber-Rp dan ribuan. Jalankan: node tests/asap/uji-layanan-bawaan.js */
const path = require('path'), { chromium } = require('playwright'), R = path.join(__dirname, '..', '..');
const { pasang } = require(R + '/tests/audit/firebase-tiruan.js'), { awal } = require(R + '/tests/audit/data-contoh.js'), { tunggu, pindah } = require(R + '/tests/audit/audit-tema.js');
const gagal = [], cek = (k, m) => { if (!k) gagal.push(m); };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
  await pasang(p, R + '/public', { awal, bahasa: 'id' }); await p.goto('http://isl.test/app.html#quotation'); await tunggu(p, 2500); await pindah(p, 'quotation');
  const isi = (l, fn) => p.evaluate(([l, fn]) => { const Q = window.__qt._Q; Q.edit = null; window.__qt.baru('c1'); window.ISLFL.terapkanAwal(Q.edit, l); new Function('s', fn)(Q.edit.formLini.s); window.__qt.gambar(); }, [l, fn]);
  const klik = s => p.evaluate(s => document.querySelector('#fl-root ' + s).click(), s), ketik = (s, v) => p.evaluate(([s, v]) => { const i = document.querySelector('#fl-root ' + s); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return i.value; }, [s, v]);
  const baris = () => p.evaluate(() => { window.__qt.gambar(); return window.__qt._Q.edit.baris.map(x => x.item + '|' + x.satuan + '|' + x.jual).join('\n'); });
  const dok = bhs => p.evaluate(async bhs => { const Q = window.__qt._Q; Q.edit.bahasa = bhs; Q.edit.customerNama = 'PT Uji'; window.ISLFL.sinkron(Q.edit); const o = await window.__qt._renderDok(window.__qt._R.bangunModel(Q.edit, null), {}, { densitas: 0 }); return o.pages.map(x => x.textContent).join(' '); }, bhs);
  let h, d;
  await isi('gudang', 's.t.chill=30000;s.t.frozen=650000;s.t.hGab=35000;s.t.label=1500'); cek(await ketik('[data-fl="t.chill"]', '1234567') === '1.234.567', 'ribuan tidak langsung'); cek(await p.evaluate(() => /svg/.test(getComputedStyle(document.querySelector('[data-fl="t.chill"]')).backgroundImage)), 'Rp bayangan hilang');
  await ketik('[data-fl="nm.chill"]', 'Ruang Buah'); await p.selectOption('[data-fl="per.chill"]', 'Mingguan'); await klik('[data-fla="b-hapus"][data-flx="frozen"]'); h = await baris();
  cek(/Storage Ruang Buah\|.*mingguan\|1234567/.test(h) && !/Frozen/.test(h), 'gudang: ' + h); d = await dok('id'); cek(/Ruang Buah/.test(d) && /Mingguan/.test(d) && !/Chill room/.test(d) && !/Min\. 1 bulan/.test(d) && /sesuai periode mingguan/.test(d), 'gudang PDF');
  d = await dok('en'); cek(/Weekly/.test(d) && /per weekly period/.test(d), 'gudang PDF English'); await klik('[data-fla="b-pulih"]'); cek(/Frozen\|.*\|650000/.test(await baris()), 'gudang pulih');
  await isi('gudang_plb', 's.t.bcIn=1000000;s.t.cc20a=500000;s.t.cc20b=400000'); await ketik('[data-fl="nm.bcIn"]', 'Dokumen Baru'); await klik('[data-fla="b-hapus"][data-flx="cc20a,cc20b"]'); h = await baris(); cek(/Dokumen Baru\|/.test(h) && !/Handling 20 ft/.test(h), 'plb: ' + h);
  await klik('[data-fla="b-pulih"]'); cek((await baris()).split('Handling 20 ft').length === 3, 'plb pulih dua harga');
  await isi('depo', 's.rows[0].slice(0,2).forEach(r=>{r.on=true;r.h20=100000;r.h40=150000})'); const n0 = await p.evaluate(() => window.__qt._Q.edit.formLini.s.rows[0].map(r => r.uraian));
  await klik('[data-fla="nm-ubah"]'); await ketik('[data-flblok]', 'Layanan Ganti'); await klik('[data-fla="nm-selesai"]'); await klik('[data-fla="baris-hapus"][data-flx="0.1"]'); h = await baris(); cek(/Layanan Ganti/.test(h) && !h.includes(n0[1] + ' 20'), 'depo: ' + h); await klik('[data-fla="baris-pulih"]'); cek((await baris()).includes(n0[1]), 'depo pulih');
  await isi('customs_clearance', 's.pilih={b6:{},b7:{},b9:{},b11:{},b12:{},b14:{}}'); await klik('[data-fla="nm-ubah"]'); await ketik('[data-flblok]', 'Jasa PPJK'); await klik('[data-fla="nm-selesai"]'); await klik('.fl-mx--lcl [data-fla="cc-hapus"]'); h = await baris();
  cek(/Jasa PPJK 20 ft · Green line\|.*\|300000/.test(h) && /Jasa PPJK 40 ft · Red line\|.*\|1000000/.test(h) && !/LCL/.test(h), 'cc: ' + h); d = await dok('id'); cek(/Jasa PPJK/.test(d) && !/LCL handling/.test(d), 'cc PDF'); await klik('[data-fla="cc-pulih"]'); cek(/LCL/.test(await baris()), 'cc pulih');
  await isi('open_yard', 's.rows[0].jual=45000;s.rows[1].on=true;s.rows[1].jual=2500000'); await ketik('[data-fl="rows.0.u"]', 'Lahan Parkir'); d = await dok('id'); cek(/Lahan Parkir/.test(d), 'oy nama'); await klik('[data-fla="oy-sewa"]'); h = await baris(); cek(!/Lahan Parkir/.test(h) && /2500000/.test(h), 'oy hapus: ' + h);
  await klik('[data-fla="oy-sewa"]'); cek(/Lahan Parkir/.test(await baris()), 'oy pulih');
  cek(!err.length, 'galat JS: ' + err.join(' | ')); await b.close();
  console.log(gagal.length ? 'UJI LAYANAN BAWAAN GAGAL:\n - ' + gagal.join('\n - ') : 'UJI LAYANAN BAWAAN LOLOS'); process.exit(gagal.length ? 1 : 0);
})();
