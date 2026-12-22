// Uji tabel PDF desain C "kartu ringan" untuk Depo, Trailer, dan Customs Clearance (dipilih 3 Nov 2026):
// - susunan tabel baru (3 kolom, satuan/keterangan sub-baris, awalan Rp, lencana huruf per kelompok)
// - judul kolom hanya sekali per halaman
// - satu kelompok tidak terpotong antar halaman (pindah utuh ke halaman berikutnya)
// - dokumen terbit lama (kelas isl-dep, 4 kolom) tetap dirender dengan gaya lama
// - tanggal ringkas: tanggal di bawah tanda tangan ISL dihapus (cukup tanggal kepala surat), isian tanggal customer sejajar dengan keterangan nama jelas; dokumen lama tidak berubah
// Berjalan lokal: NODE_PATH=<folder node_modules berisi playwright> node tests/asap/uji-kartu.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..', '..', 'public') + path.sep;
const gagal = [];
const cek = (k, m) => { if (!k) gagal.push(m); };

async function siapkan(browser) {
  const p = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  const err = []; p.on('pageerror', e => err.push(e.message));
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${['style', 'master-rate', 'app', 'tambahan'].map(f => fs.readFileSync(R + 'css/' + f + '.css', 'utf8')).join('')}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
  await p.evaluate(() => {
    const profil = { uid: 'u', email: 'm@isl.test', peran: 'master', status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => {};
    window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: 'master', hariIni: () => '2026-11-03', tulis: async (k, v) => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {} };
    window.__islMR = { tarif: [], vendor: [], lini: [{ id: 'depo', nama: 'Depo Container' }, { id: 'trucking_trailer', nama: 'Trucking Trailer' }, { id: 'customs_clearance', nama: 'Customs Clearance' }], satuan: [], ref: {}, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Sinar Makmur Abadi', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jakarta' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
  });
  for (const f of ['js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(400);
  return { p, err };
}

const modelLini = (p, lini) => p.evaluate(lini => {
  window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, lini); const st = e.formLini.s;
  if (lini === 'depo') Object.values(st.rows).forEach((rows, bi) => rows.forEach((r, i) => { r.h20 = 40000 + (bi * 7 + i) * 15000; r.h40 = r.h20 + 25000; if (bi === 2 && i === 3) r.h40 = ''; }));
  else { const k = Object.keys(st.rows)[0]; st.rows[k].forEach((r, i) => { r.h20 = 900000 + i * 150000; r.h40 = 1300000 + i * 150000; r.rute = 'Gudang ' + (i + 1); r.ket = i === 0 ? 'Rangka, Head Tronton' : ''; }); }
  e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e);
  return window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]);
}, lini);

const render = (p, m, d) => p.evaluate(async ({ m, d }) => {
  const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: d });
  await window.__qt._tungguGambar(h.host);
  const hasil = h.pages.map(pg => [...pg.querySelectorAll('table.isl-t.isl-fl')].map(t => ({
    kelas: t.className, baris: t.querySelectorAll('tbody tr').length, thead: t.querySelectorAll('thead').length, th: [...t.querySelectorAll('thead th')].map(x => x.textContent), cap: (t.querySelector('caption') || {}).textContent || '',
    lencana: (t.querySelector('caption .bd, caption .q2-sec>i') || {}).textContent || '', lanjutan: /lanjutan/i.test(((t.querySelector('caption') || {}).textContent || '') + [...t.querySelectorAll('thead th')].map(x => x.textContent).join('')), kolom: t.querySelectorAll('colgroup col').length,
    sel: [...t.querySelectorAll('tbody tr:first-child td')].map(x => ({ t: x.textContent, rp: !!x.querySelector('.rp'), sat: (x.querySelector('.isl-sat') || {}).textContent || '' }))
  })));
  h.host.remove(); return hasil;
}, { m, d });

// tabel Trailer berkotak (blok tabel dp-p, sama dengan Distribusi): statistik per halaman
const renderRt = (p, m) => p.evaluate(async m => {
  const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 });
  await window.__qt._tungguGambar(h.host);
  const hasil = h.pages.map(pg => [...pg.querySelectorAll('table.dp-p')].map(t => ({ baris: t.querySelectorAll('tbody tr').length, thead: t.querySelectorAll('thead').length, th: [...t.querySelectorAll('thead th')].map(x => x.textContent), kolom: t.querySelectorAll('colgroup col').length,
    rute: [...t.querySelectorAll('tbody td.dp-tj')].map(x => [...x.querySelectorAll('.dp-o,.dp-d')].map(y => y.textContent).join('>')), rp: !!t.querySelector('td.r .rp'), sat: [...t.querySelectorAll('tbody td.dp-tj .isl-sat')].map(x => x.textContent), ss: [...t.querySelectorAll('tbody td.dp-ss')].map(x => x.textContent),
    rs: [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.rowSpan).join('')), ket: [...t.querySelectorAll('tbody .dp-cn')].map(x => x.textContent.replace(/^i/, '')), pita: (t.querySelector('caption .q2-pita') || {}).textContent || '' })));
  h.host.remove(); return hasil;
}, m);

(async () => {
  const browser = await chromium.launch();
  const { p, err } = await siapkan(browser);

  // ===== Depo =====
  const depo = await modelLini(p, 'depo');
  cek(depo.fl.blok.length === 4 && depo.fl.blok.every(b => /isl-kartu--dep/.test(b.kelas) && !/isl-dep\b/.test(b.kelas)), 'depo: blok harus berkelas isl-kartu (bukan isl-dep): ' + JSON.stringify(depo.fl.blok.map(b => b.kelas)));
  cek(depo.fl.blok.map(b => b.huruf).join('') === 'ABCD', 'depo: lencana huruf harus A-D berurutan');
  for (const d of [0, 1, 2]) {
    const hal = await render(p, depo, d), semua = hal.flat();
    cek(semua.length === 4 && semua.every(t => !t.lanjutan), `depo d${d}: setiap kelompok harus utuh (empat kartu, tanpa "lanjutan"): ${JSON.stringify(semua.map(t => [t.cap, t.baris, t.lanjutan]))}`);
    cek(semua.every(t => t.thead === 1), `depo d${d}: tiap kartu memuat judul kolom sendiri (gaya Gudang)`);
    cek(hal.every(pg => !pg.length || pg[0].thead === 1), `depo d${d}: kartu pertama di tiap halaman harus memuat judul kolom`);
    cek(semua.every(t => t.kolom === 3), `depo d${d}: tabel harus 3 kolom (tanpa kolom Note)`);
    const t0 = semua[0]; cek(t0.th.join('|') === 'Layanan|20 ft|40 ft' && t0.lencana === 'A', `depo d${d}: judul kolom/lencana salah: ${JSON.stringify(t0.th)} ${t0.lencana}`);
    cek(t0.sel[0].sat === 'per hari' && t0.sel[1].rp && /45\.000|40\.000/.test(t0.sel[1].t), `depo d${d}: satuan harus sub-baris dan harga berawalan Rp: ${JSON.stringify(t0.sel)}`);
  }
  // kolom kosong tidak diberi awalan Rp
  const hal0 = await render(p, depo, 0), kosong = await p.evaluate(m => { const b = m.fl.blok[2].baris[3].c; return b.map(c => ({ v: c.v, rp: !!c.rp })); }, depo);
  cek(kosong[2].v === '—' && kosong[2].rp === true, 'depo: sel kosong harus tetap berisi tanda "—"');
  cek(hal0.length >= 1, 'depo: tidak ada halaman');

  // ===== Trailer =====
  const trl = await modelLini(p, 'trucking_trailer');
  const tbB = trl.fl.blok.filter(b => b.jenis === 'tabel' && /dp-p/.test(b.kelas));
  cek(tbB.length === 1 && tbB[0].huruf === 'A' && !trl.fl.blok.some(b => b.jenis === 'rt' || b.jenis === 'jalur'), 'trailer: satu tabel berkotak dp-p (pita A), tanpa blok rt/jalur lama: ' + JSON.stringify(trl.fl.blok.map(b => b.jenis)));
  const th = (await renderRt(p, trl)).flat();
  cek(th.length >= 1 && th[0].kolom === 4 && th[0].th.join('|') === 'No|Rute|20 FT|40 FT' && th[0].rute[0] === 'Tj. Priok>Gudang 1' && th[0].ket.join() === 'Rangka, Head Tronton' && th[0].rs[0] === '2122' && th[0].rp && /Import dan Export/.test(th[0].pita), 'trailer: tabel berkotak No, Rute, 20 FT, 40 FT; keterangan sub-baris dengan No/20/40 menyatu dua baris; tanpa kolom Sasis: ' + JSON.stringify(th[0]));

  // buntut di dalam sel tarif: Rangka tanpa lencana, buntut lain berlencana; baris dengan lokasi sama digabung; domestik: rute bebas jadi panah, tanpa port
  const mb = await p.evaluate(() => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s;
    st.rows['0'] = [{ g: 'x', rute: 'Cikarang', h20: 2300000, h40: 2400000, bnt: '', hd: 'tronton', ket: '' }, { g: 'y', rute: 'Cikupa', h20: 2400000, h40: 2500000, bnt: '', ket: '' }, { g: 'x', rute: '', h20: 3000000, h40: 3200000, bnt: 'flatbed', ket: 'Muatan berat' }];
    st.off = {}; st.rows['1'] = [{ g: 'r', rute: 'Depo Cikarang - Gudang Cibitung', h20: 1500000, h40: 1700000, bnt: '', ket: '' }]; st.rows['2'] = [{ rute: 'Jakarta - Surabaya - Bandung', h20: 14000000, h40: 15500000, bnt: '', ket: '' }];
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e);
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]); return { blok: m.fl.blok, cek: window.ISLFL.validasi(e) };
  });
  const bl = mb.blok.filter(b => b.jenis === 'tabel'), rw = bl.flatMap(b => b.baris.filter(r => r.c[0].dp === 'no')), cl = r => r.c.map(x => x.dp === 'rt' ? x.asal + '>' + x.v : x.dp === 'ss' ? x.v : '').join('|');
  cek(bl.length === 3 && bl.map(b => b.pit[0]).join('|') === 'A\u00a0\u00a0Import dan Export|B\u00a0\u00a0REPO|C\u00a0\u00a0Domestik' && bl.map(b => b.pit[1].slice(3)).join('|') === 'Import and Export|REPO|Domestic', 'blok: tiga tabel berpita Import dan Export, REPO, Domestik (EN: Import and Export, REPO, Domestic): ' + JSON.stringify(bl.map(b => b.pit)));
  const k0 = rw[0].c, k1 = rw[1].c;
  cek(rw.length === 5 && k0[1].asal === 'Tj. Priok' && k0[1].v === 'Cikarang' && k0[1].sub === 'Head Tronton' && k0[2].dp === 'ss' && k0[2].v === '' && k1[2].v === 'Flatbed' && k1[1].sub === '' && k1[3].v === '3.000.000' && k1[4].v === '3.200.000' && k1[0].rs === 2 && k1[3].rs === 2 && rw[2].c[1].v === 'Cikupa' && !rw[2].c[2].v, 'head + sasis: kolom Sasis muncul (Skeleton kosong, Flatbed), Head Tronton label, satu baris per sasis, lokasi diwarisi, keterangan menyatukan sel dua baris: ' + JSON.stringify(rw.slice(0, 3)));
  cek(rw[3].c[1].asal === 'Depo Cikarang' && rw[3].c[1].v === 'Gudang Cibitung' && JSON.stringify(rw[4].c[1].chip) === '["Jakarta","Surabaya","Bandung"]' && rw[4].c[1].bj[0] === 'Multi drop \u00b7 3 titik' && rw[4].c[1].bj[1] === 'Multi drop \u00b7 3 points', 'REPO asal → tujuan; domestik 3 titik jadi chip + lencana Multi drop (prototipe), tanpa port: ' + JSON.stringify([cl(rw[3]), rw[4].c[1]]));
  // multi drop Trailer Domestik: titik drop di baris kepala (diwarisi sasis lain), rute 2 titik tetap panah, S&K + tarif hanya bila ada titik, EN penuh, tanpa luapan
  const md = await p.evaluate(async () => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s; st.off = {};
    const siap = () => { e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e); };
    st.rows['2'] = [{ g: 'd1', rute: 'Jakarta - Semarang', drop: ['Surabaya', ' ', 'Malang'], h20: 11900000, h40: 14500000, bnt: '' }, { g: 'd1', rute: '', h20: 13000000, h40: 15500000, bnt: 'Flatbed' }, { g: 'd2', rute: 'Jakarta - Medan', h20: 14500000, h40: 17500000, bnt: '' }]; siap();
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), t = m.fl.blok.filter(b => b.jenis === 'tabel').pop();
    const sk = a => window.ISLFL.tncTambahan(e).flatMap(g => g.items).map(x => a === 'en' ? x.en : x.teks).filter(x => /multi drop/i.test(x));
    const skAda = { id: sk('id'), en: sk('en') };
    const dok = async b => { e.bahasa = b; const h = await window.__qt._renderDok(window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), {}, { densitas: 0 }); const hs = h.pages.map(pg => pg.innerText).join('\n'); return { chip: [...h.pages.flatMap(pg => [...pg.querySelectorAll('.dc-ch')])].map(x => x.textContent), bj: [...h.pages.flatMap(pg => [...pg.querySelectorAll('.dp-bj')])].map(x => x.textContent), luap: h.pages.some(pg => pg.scrollWidth > pg.clientWidth + 1), tx: hs }; };
    const id = await dok('id'), en = await dok('en'); e.bahasa = 'id';
    st.opsi.dropTarif = 150000; const skTarif = window.ISLFL.tncTambahan(e).flatMap(g => g.items).map(x => x.teks).filter(x => /multi drop/i.test(x));
    const fn = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).fl.blok.filter(b => b.jenis === 'fn').map(b => b.teks); e.judul = 'Penawaran Tarif Trucking Trailer'; e.bahasa = 'en'; const phEn = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).perihal; e.bahasa = 'id';
    st.rows['2'].forEach(r => { delete r.drop; }); const skTanpa = window.ISLFL.tncTambahan(e).flatMap(g => g.items).filter(x => /multi drop/i.test(x.teks || '')).length;
    return { rows: t.baris.filter(r => r.c[0].dp === 'no').map(r => r.c[1]), skAda, skTarif, skTanpa, fn, phEn, id: { chip: id.chip, bj: id.bj, luap: id.luap }, en: { bj: en.bj, luap: en.luap, tx: en.tx } };
  });
  cek(md.rows.length === 3 && JSON.stringify(md.rows[0].chip) === '["Jakarta","Semarang","Surabaya","Malang"]' && md.rows[0].bj[0] === 'Multi drop \u00b7 4 titik' && JSON.stringify(md.rows[1].chip) === JSON.stringify(md.rows[0].chip) && md.rows[2].asal === 'Jakarta' && md.rows[2].v === 'Medan' && !md.rows[2].chip, 'multi drop Trailer: titik drop diwarisi sasis lain, rute 2 titik tetap biasa: ' + JSON.stringify(md.rows));
  cek(md.skAda.id.length === 1 && /biaya tambahan sesuai kesepakatan/.test(md.skAda.id[0]) && /additional fee as agreed/.test(md.skAda.en[0]) && /Rp 150\.000 per titik tambahan/.test(md.skTarif[0]) && md.skTanpa === 0, 'multi drop Trailer: butir S&K ID+EN hanya bila ada titik, tarif dari isian: ' + JSON.stringify([md.skAda, md.skTarif, md.skTanpa]));
  cek(/^Titik drop di luar paket: Rp 150\.000/.test(md.fn.join()) && md.phEn === 'Trailer Trucking Rate Quotation', 'Trailer: catatan titik di luar paket di bawah tabel dan perihal bawaan English: ' + JSON.stringify([md.fn, md.phEn]));
  cek(md.id.chip.length === 2 && md.id.bj.join() === 'Multi drop \u00b7 4 titik,Multi drop \u00b7 4 titik' && md.en.bj.join() === 'Multi drop \u00b7 4 points,Multi drop \u00b7 4 points' && !md.id.luap && !md.en.luap && !/titik|Titik/.test(md.en.tx), 'multi drop Trailer PDF: chip + lencana ID/EN, tanpa luapan, EN tanpa kata Indonesia: ' + JSON.stringify([md.id, md.en.bj, /titik/i.exec(md.en.tx)]));
  const kh = await renderRt(p, { ...trl, fl: { ...trl.fl, blok: bl } }), kt = kh.flat();
  cek(kt.length === 3 && kt.every(t => t.th.join('|') === 'No|Rute|Sasis|20 FT|40 FT' && t.kolom === 5) && kt[0].ss.join() === 'Skeleton,Flatbed,Skeleton', 'render: kolom Sasis di semua tabel bila ada sasis berat, baris biasa Skeleton: ' + JSON.stringify(kt.map(t => [t.th, t.ss, t.rs])));
  cek(mb.cek.some(x => /Flatbed/.test(x)), 'buntut: S&K Flatbed wajib karena ada tarif Flatbed di baris: ' + JSON.stringify(mb.cek));
  // buntut dikosongkan = Rangka standar: tidak memblokir penerbitan (S&K Rangka tidak wajib), tanpa pilihan buntut apa pun
  const rk = await p.evaluate(() => { window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const r = e.formLini.s.rows['0'][0]; Object.assign(r, { rute: 'Cikarang', h20: 2300000, h40: 2400000, bnt: '' });
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e); return window.ISLFL.validasi(e); });
  cek(!rk.some(x => /buntut/i.test(x)), 'buntut kosong (Rangka standar) tidak boleh memblokir: ' + JSON.stringify(rk));

  // harga referensi Import dan Export (logika seperti Customs Clearance): harga kosong buntut standar memakai referensi; tarif vendor yang lebih tinggi menggantikannya
  const refHasil = () => p.evaluate(() => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s;
    st.rows['0'] = [{ g: 'a', rute: 'Cikarang', h20: '', h40: '', bnt: '' }, { g: 'a', rute: '', h20: 3000000, h40: '', bnt: 'Flatbed' }, { g: 'b', rute: 'subang', h20: 4000000, h40: '', bnt: '' }, { g: 'c', rute: 'Gudang Tak Dikenal', h20: '', h40: '', bnt: '' }];
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e);
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), t = m.fl.blok.find(b => b.jenis === 'tabel');
    return { baris: t.baris.filter(r => r.c[0].dp === 'no').map(r => [r.c[1].v, r.c[2].dp === 'ss' ? r.c[2].v : '', r.c[r.c.length - 2].v, r.c[r.c.length - 1].v]) };
  });
  const r1 = await refHasil();
  cek(JSON.stringify(r1.baris) === JSON.stringify([['Cikarang', '', '2.200.000', '2.300.000'], ['Cikarang', 'Flatbed', '3.000.000', '—'], ['subang', '', '4.000.000', '3.300.000']]), 'referensi: harga kosong buntut standar diisi referensi, ketikan tetap, Flatbed tanpa referensi, lokasi tak dikenal tanpa harga tidak masuk: ' + JSON.stringify(r1.baris));
  await p.evaluate(() => { window.__islMR.tarif.push({ id: 'tref1', liniBisnisId: 'trucking_trailer', layanan: 'tp_cikarang', layananNama: 'Tanjung Priok – Cikarang', dimensi: { ukuran: '20ft' }, satuanKode: 'per_trip', vendorId: 'vref', modal: 2500000, aktif: true }); });
  const r2 = await refHasil();
  cek(/^2\.[89]\d\d\.000$|^3\.\d{3}\.000$/.test(r2.baris[0][2]) && r2.baris[0][3] === '2.300.000', 'referensi: tarif vendor Master Rate yang lebih tinggi harus menggantikan referensi (20 ft Cikarang), ukuran lain tetap: ' + JSON.stringify(r2.baris));
  await p.evaluate(() => { window.__islMR.tarif = window.__islMR.tarif.filter(t => t.id !== 'tref1'); });

  // kelompok lebih tinggi dari satu halaman: mengalir mulai dari halaman berjalan (bukan halaman kosong), judul kolom dan "lanjutan" di tiap halaman
  const besar = await p.evaluate(m => { const k = JSON.parse(JSON.stringify(m)), b = k.fl.blok.find(x => x.jenis === 'tabel'); for (let i = 0; i < 60; i++) b.baris.push({ k: i % 2 ? 'dp-z' : '', c: [{ dp: 'no', v: String(i + 3) }, { dp: 'rt', v: 'Gudang ekstra ' + i, asal: 'Tj. Priok', sub: '' }, { v: '1.000.000', rp: true, a: 'r dp-a' }, { v: '1.500.000', rp: true, a: 'r dp-b' }] }); return k; }, trl);
  const hb = await renderRt(p, besar), tb = hb.flat();
  cek(hb[0].length >= 1 && hb[0].slice(-1)[0].baris >= 5, 'kelompok besar: halaman 1 tidak boleh kosong, harus mulai terisi: ' + JSON.stringify(hb.map(pg => pg.map(t => t.baris))));
  cek(tb.reduce((a, t) => a + t.baris, 0) === besar.fl.blok.find(x => x.jenis === 'tabel').baris.length, 'kelompok besar: jumlah baris hilang atau dobel');
  cek(tb.every(t => t.thead === 1 && t.th.join('|') === 'No|Rute|20 FT|40 FT'), 'kelompok besar: tiap halaman lanjutan memuat judul kolom');

  // ===== Dokumen terbit lama (kelas isl-dep, 4 kolom) tetap memakai gaya lama =====
  const lama = JSON.parse(JSON.stringify(depo));
  lama.fl.blok = depo.fl.blok.map(b => ({ jenis: 'tabel', kelas: 'isl-dep', cap: b.cap, sub: b.sub, kolom: [{ h: 'Layanan', w: 40, a: 'l' }, { h: '20 ft (Rp)', w: 18, a: 'c' }, { h: '40 ft (Rp)', w: 18, a: 'c' }, { h: 'Note', w: 24, a: 'l' }], baris: b.baris.map(r => ({ c: [r.c[0].v, r.c[1].v, (r.c[2] || { v: '' }).v, r.c[0].sat || '—'] })) }));
  const hl = (await render(p, lama, 0)).flat();
  cek(hl.length >= 4 && hl.every(t => /isl-dep\b/.test(t.kelas) && !/isl-kartu/.test(t.kelas) && t.kolom === 4 && t.thead === 1 && t.lencana === ''), 'dokumen lama: harus tetap gaya isl-dep (4 kolom, judul kolom tiap kelompok, tanpa lencana): ' + JSON.stringify(hl.map(t => [t.kelas, t.kolom, t.thead])));

  // ===== Customs Clearance: kartu ringan (desain C, 4 Nov 2026): pita jalur tipis (hijau, merah, biru PIB/PEB, oranye Layanan Tambahan) + kartu per sub-kelompok, kepala kartu sendiri =====
  const ccModel = (bahasa) => p.evaluate(b => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'customs_clearance');
    for (let i = 0; i < 31; i++) e.formLini.s.pilih['b' + i] = { jual: 100000 + i * 17000 };
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-31'; e.bahasa = b; window.ISLFL.sinkron(e);
    return window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]);
  }, bahasa);
  const lihatCC = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const tb = h.pages.flatMap(pg => [...pg.querySelectorAll('table.isl-t.isl-fl')]), r = {
      kelas: tb.map(t => t.className), thead: tb.map(t => t.querySelectorAll('thead').length), kepala: tb.map(t => [...t.querySelectorAll('thead th')].map(x => x.textContent.trim())),
      pita: h.pages.flatMap(pg => [...pg.querySelectorAll('.isl-jalur')].map(x => ({ k: x.className, t: x.textContent }))),
      rp: tb.every(t => [...t.querySelectorAll('tbody td.r')].every(td => !td.textContent.trim() || td.textContent.trim() === '—' || !!td.querySelector('.rp'))), sat: tb.every(t => t.querySelectorAll('tbody tr').length === t.querySelectorAll('tbody td:first-child .isl-sat').length),
      baris: tb.reduce((a, t) => a + t.querySelectorAll('tbody tr').length, 0) };
    h.host.remove(); return r;
  }, m);
  // CC baru (14 Des 2026): satu matriks Green/Red (pita Laut FCL, Laut LCL, Udara, PIB/PEB) + tabel "Dokumen & layanan lain" satu harga tanpa kepala Green/Red
  const lihatMx = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const tb = h.pages.flatMap(pg => [...pg.querySelectorAll('table.q2-mx')]);
    const r = { n: tb.length, thead: tb.map(t => t.querySelectorAll('thead').length), kepala: tb.filter(t => t.querySelector('thead')).map(t => [...t.querySelectorAll('thead th')].map(x => x.textContent.trim())),
      pita: tb.flatMap(t => [...t.querySelectorAll('tr.bd')].map(x => x.querySelector('b').textContent)), warna: tb.flatMap(t => [...t.querySelectorAll('tr.bd')].map(x => (x.className.match(/b\d/) || [])[0])),
      rp: tb.every(t => [...t.querySelectorAll('tbody td.r')].every(td => td.classList.contains('x') || !!td.querySelector('.rp'))), sat: tb.every(t => [...t.querySelectorAll('tbody tr:not(.bd):not(.uk)')].every(tr => !!tr.querySelector('td:first-child .isl-sat'))),
      baris: tb.reduce((a, t) => a + t.querySelectorAll('tbody tr:not(.bd):not(.uk)').length, 0), lama: h.pages.some(pg => pg.querySelector('.isl-jalur, table.isl-kartu--cc')), uk: tb.flatMap(t => [...t.querySelectorAll('tr.uk')].map(x => x.textContent.trim().replace(/\s+/g, ' '))) };
    h.host.remove(); return r;
  }, m);
  const BARIS_CC = 23, cc = await ccModel('id'), kc = await lihatMx(cc);
  cek(kc.n === 2 && kc.thead.join() === '1,0' && !kc.lama, 'CC: harus ada dua tabel q2-mx (matriks berkepala + dokumen tanpa kepala): ' + JSON.stringify(kc));
  cek(kc.kepala[0].length === 3 && /Tj\. Priok/.test(kc.kepala[0][0]) && /CGK/.test(kc.kepala[0][0]) && kc.kepala[0][1] === 'Green line' && kc.kepala[0][2] === 'Red line', 'CC: kepala matriks harus chip Tj. Priok + CGK, Green line, Red line: ' + JSON.stringify(kc.kepala));
  cek(kc.pita.join('|') === 'Tarif laut FCL|Tarif laut LCL|Tarif udara|Kepabeanan PIB / PEB|Dokumen & layanan lain' && kc.warna.join() === 'b1,b2,b3,b4,b5', 'CC: urutan pita salah: ' + JSON.stringify([kc.pita, kc.warna]));
  cek(kc.rp && kc.sat, 'CC: sel harga harus berawalan Rp dan satuan kecil di bawah nama layanan: rp=' + kc.rp + ' sat=' + kc.sat);
  cek(kc.uk.length === 1 && kc.uk[0] === 'Layanan20 ft40 ft20 ft40 ft', 'CC: judul kolom 20/40 ft hanya di pita FCL: ' + JSON.stringify(kc.uk));
  cek(kc.baris === BARIS_CC, 'CC: 31 layanan terpilih harus jadi ' + BARIS_CC + ' baris matriks, dapat ' + kc.baris);
  const kEn = await lihatMx(await ccModel('en'));
  cek(kEn.pita.join('|') === 'Sea rates, FCL|Sea rates, LCL|Air rates|Customs PIB / PEB|Other documents & services' && kEn.kepala[0][1] === 'Green line', 'CC English: pita dan kepala harus berbahasa Inggris: ' + JSON.stringify([kEn.pita, kEn.kepala]));
  // dokumen CC terbit lama (kelas isl-d3, pita polos) tetap memakai gaya lama
  const ccLama = JSON.parse(JSON.stringify(cc));
  ccLama.fl.blok = [{ jenis: 'jalur', warna: 'hijau', teks: 'GREEN LINE — Jalur Hijau' }, { jenis: 'tabel', kelas: 'isl-d3 isl-d3--fcl', kolom: [{ h: 'FCL — Full Container Load', w: 48, a: 'l' }, { h: '20 FT', w: 26, a: 'r' }, { h: '40 FT', w: 26, a: 'r' }], baris: [{ c: [{ v: 'Green line', b: true }, { v: '350.000', sat: 'per kontainer' }, { v: '—' }] }] },
    { jenis: 'tabel', cap: 'Airport Handling', kolom: [{ h: '', w: 72, a: 'l' }, { h: '', w: 28, a: 'r' }], baris: [{ c: [{ v: 'Airport', b: true }, { v: '475.000', sat: 'per KG' }] }], noHeader: true, kelas: 'isl-d3' }];
  const kl = await lihatCC(ccLama);
  cek(kl.kelas.length === 2 && kl.kelas.every(k => /isl-d3/.test(k) && !/isl-kartu/.test(k)) && kl.pita.length === 1 && !/isl-jalur--kartu/.test(kl.pita[0].k), 'CC lama: dokumen terbit harus tetap gaya isl-d3 dan pita polos: ' + JSON.stringify([kl.kelas, kl.pita]));

  // ===== Tanggal ringkas pada blok tanda tangan =====
  const ttd = (m) => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }), pg = h.pages[h.pages.length - 1], t = pg.querySelector('.isl-ttd'), hd = h.pages[0].querySelector('.isl-hd .n span');
    const o = { ada: !!t, kotak: t ? t.querySelectorAll('.tcB .gr .f').length : 0, kepala: hd ? hd.textContent : '', isl: t ? [...t.querySelectorAll('.col:first-child div')].map(x => x.className) : [], islTeks: t ? t.querySelector('.col:first-child').textContent : '', cust: t ? [...t.querySelectorAll('.col:last-child div')].map(x => x.className) : [], tgl: t ? !!t.querySelector('.rBt .tgl i') : false, rC: t ? t.querySelectorAll('.rC').length : -1 };
    h.host.remove(); return o;
  }, m);
  const tg = await ttd(depo), tgLama = await ttd({ ...depo, tglRingkas: undefined, q2: undefined });
  cek(depo.tglRingkas === true, 'tanggal: model baru harus bertanda tglRingkas');
  cek(/^Jakarta, \d/.test(tg.kepala), 'tanggal: tanggal kepala surat harus tetap ada: ' + tg.kepala);
  cek(tg.ada && tg.rC === 0 && !/Jakarta, \d/.test(tg.islTeks), 'tanggal: tanggal di bawah tanda tangan ISL harus hilang: ' + tg.islTeks);
  cek(depo.q2 === true && tg.kotak === 3, 'TTD: customer harus kotak formulir (Nama, Jabatan, Tanggal): ' + JSON.stringify(tg));
  cek(tgLama.rC === 2 && /Jakarta, \d/.test(tgLama.islTeks) && !tgLama.tgl && tgLama.kotak === 0, 'tanggal: dokumen terbit lama harus tetap memakai susunan lama (dua baris tanggal): ' + JSON.stringify(tgLama));

  // ===== Trucking Distribusi: kartu per tipe body, kapasitas, pita pick up / rute berpasangan, TKBM dan asuransi per baris, varian long =====
  const dstModel = (bahasa, skema, tkbm, asuransi = ['', '', ''], tipe) => p.evaluate(({ b, skema, tkbm, asuransi, tipe }) => {
    window.__islMR.lini.push({ id: 'distribusi_kecil', nama: 'Trucking Distribusi' });
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); const st = e.formLini.s;
    const mk = (asal, service, tujuan, i, t, a) => ({ asal, tujuan, service, tkbm: t, asuransi: a, h: { CDE: 450000 + i * 50000, 'CDE Long': 700000 + i * 50000, CDD: 650000 + i * 50000 }, ket: i === 0 ? 'Termasuk tol' : '' });
    st.bodies.boxdry.on = false; st.tipe = tipe || st.tipe; st.bodies.reefer = { on: true, skema, rows: [mk('Jakarta (Gudang Marunda)', 'Reguler', 'Cikarang', 0, tkbm[0], asuransi[0]), mk('Jakarta (Gudang Marunda)', 'Reguler', 'Bogor', 1, tkbm[1], asuransi[1]), mk('Bekasi (Gudang Cikarang)', 'Express', 'Karawang', 2, tkbm[2], asuransi[2])] };
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-31'; e.bahasa = b; window.ISLFL.sinkron(e);
    return window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]);
  }, { b: bahasa, skema, tkbm, asuransi, tipe });
  const dstUkur = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const ts = [...h.host.querySelectorAll('table.isl-t.isl-fl')], t = ts[0], tx = x => x.textContent.trim();
    const o = t ? { kelas: t.className, n: ts.length, pita: ts.map(x => (x.querySelector('.q2-pita') ? tx(x.querySelector('.q2-pita').firstChild) : '')).filter(Boolean), sub: ts.map(x => tx((x.querySelector('.q2-pita small') || { textContent: '' }))), info: [...t.querySelectorAll('.q2-info span')].map(tx), alamat: ts.map(x => tx(x.querySelector('.q2-info span') || { textContent: '' })), rata: t.querySelector('tbody td.r') && getComputedStyle(t.querySelector('tbody td.r')).textAlign, th: [...t.querySelectorAll('thead th')].map(x => x.firstChild.textContent), thLong: [...t.querySelectorAll('thead th.dp-lg')].map(tx),
      chip: ts.flatMap(x => [...x.querySelectorAll('td .q2-l, td .dp-ex')].map(tx)), cat: ts.flatMap(x => [...x.querySelectorAll('.dp-cn')].map(c => tx(c.lastChild))), no: ts.flatMap(x => [...x.querySelectorAll('td.dp-nm')].map(tx)),
      tujuan: ts.flatMap(x => [...x.querySelectorAll('td.dp-tj .dp-rt')].map(r => [...r.querySelectorAll('b')].map(tx).join(' → '))) } : null;
    h.host.remove(); return o;
  }, m);
  const dst = await dstModel('id', 'tetap', ['Termasuk', '', 'Termasuk']), dId = await dstUkur(dst);
  cek(dId && /isl-kartu--dp\b/.test(dId.kelas) && /dp-oB/.test(dId.kelas) && !/isl-trl|rapat/.test(dId.kelas), 'distribusi: kartu baru harus berkelas isl-kartu--dp berkotak (dp-oB): ' + (dId && dId.kelas));
  cek(dId && dId.th.join('|') === 'No|Rute|Layanan|CDE|CDD' && dId.pita.length === 0 && /^Alamat pick up .*Marunda/.test(dId.info[0]) && dId.info[1] === 'Jenis box Box Reefer' && dId.info[2] === 'Satuan per ritase' && dId.rata === 'center', 'distribusi: kolom No, Rute, Layanan (unit <= 3), chip info tanpa judul blok, nominal rata tengah: ' + JSON.stringify(dId && [dId.th, dId.pita, dId.info, dId.rata]));
  cek(dId && dId.n === 2 && /Marunda/.test(dId.alamat[0]) && /Cikarang/.test(dId.alamat[1]) && dId.no.join() === '1,2,3', 'distribusi: satu tabel per pick up (chip Alamat pick up), nomor lanjut antar tabel: ' + JSON.stringify(dId && [dId.n, dId.alamat, dId.no]));
  cek(dId && dId.chip.join() === 'Express' && dId.cat.join() === 'Termasuk tol,TKBM termasuk,TKBM termasuk', 'distribusi: TKBM sebagian baris: catatan sub-baris hanya pada baris yang termasuk: ' + JSON.stringify(dId && [dId.chip, dId.cat]));
  const dSemua = await dstUkur(await dstModel('id', 'tetap', ['Termasuk', 'Termasuk', 'Termasuk'], ['', 'Termasuk', '']));
  cek(dSemua && /^Alamat pick up /.test(dSemua.info[0]) && dSemua.info.slice(1).join('|') === 'Jenis box Box Reefer|Satuan per ritase|Termasuk TKBM' && dSemua.cat.join() === 'Termasuk tol,Asuransi termasuk', 'distribusi: TKBM semua baris = satu chip info; asuransi hanya satu baris = catatan di baris itu: ' + JSON.stringify(dSemua && [dSemua.info, dSemua.cat]));
  const dKosong = await dstUkur(await dstModel('id', '', ['', '', '']));
  cek(dKosong && dKosong.n === 1 && dKosong.pita.length === 0 && dKosong.info.length === 2 && dKosong.tujuan.join() === 'Cikarang,Bogor,Karawang', 'distribusi: draf lama (tanpa skema, TKBM, asuransi) tidak menampilkan pick up atau label: ' + JSON.stringify(dKosong));
  const dPas = await dstUkur(await dstModel('id', 'pasangan', ['', '', '']));
  cek(dPas && dPas.pita.length === 0 && dPas.info[0] === 'Jenis box Box Reefer' && dPas.tujuan.join() === 'Jakarta (Gudang Marunda) → Cikarang,Jakarta (Gudang Marunda) → Bogor,Bekasi (Gudang Cikarang) → Karawang', 'distribusi: rute berpasangan "asal → tujuan": ' + JSON.stringify(dPas));
  const dLong = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { 'CDE Long': true }));
  cek(dLong && dLong.th.join('|') === 'No|Rute|Layanan|CDE|CDE LONG|CDD' && dLong.thLong.join() === 'CDE LONG', 'distribusi: varian long yang dicentang menjadi kolom bertanda dp-lg: ' + JSON.stringify(dLong && [dLong.th, dLong.thLong]));
  const dLongKosong = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { 'CDD Long': true }));
  cek(dLongKosong && dLongKosong.th.join('|') === 'No|Rute|Layanan|CDE|CDD|CDD LONG', 'distribusi: kelas yang dicentang sendiri (CDD Long) tetap tampil di PDF walau belum ada harga; kelas bawaan kosong tersembunyi: ' + JSON.stringify(dLongKosong && dLongKosong.th));
  const dLepas = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { CDE: false }));
  cek(dLepas && dLepas.th.join('|') === 'No|Rute|Layanan|CDD', 'distribusi: kelas yang dicentang lepas (CDE) hilang dari PDF: ' + JSON.stringify(dLepas && dLepas.th));
  const dEn = await dstUkur(await dstModel('en', 'tetap', ['Termasuk', 'Termasuk', 'Termasuk'], ['', 'Termasuk', '']));
  cek(dEn && dEn.th.slice(0, 3).join('|') === 'No|Route|Service' && /^Pick-up address /.test(dEn.info[0]) && dEn.info.slice(1).join('|') === 'Box type Box Reefer|Unit per trip|Included TKBM' && dEn.chip.join() === 'Express' && dEn.cat.join() === 'Termasuk tol,Insurance included' && dEn.pita.length === 0, 'distribusi English: kolom, layanan, TKBM, asuransi, dan pita harus English: ' + JSON.stringify(dEn && [dEn.th, dEn.chip, dEn.info, dEn.cat, dEn.pita]));
  /* dokumen English penuh: tidak boleh ada kata Indonesia (isian bebas user seperti nama rute dan keterangan tidak dihitung) */
  const teksEn = await p.evaluate(async m => { const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host); const t = h.host.textContent; h.host.remove(); return t; }, await dstModel('en', 'tetap', ['Termasuk', 'Termasuk', 'Termasuk'], ['', 'Termasuk', '']));
  const ID_KATA = /\b(yang|dan|atau|untuk|dengan|tarif|biaya|layanan|keterangan|satuan|syarat|ketentuan|dikenakan|sudah|belum|tidak|harga|sesuai|penawaran|dari|pada|hari|wajib|termasuk|asuransi|kendaraan|pembayaran|keterlambatan|waktu|tunggu|pembatalan|kerusakan|perubahan)\b/gi;
  const sisaId = (String(teksEn).replace(/Termasuk tol/g, '').match(ID_KATA) || []);
  cek(/Order cancellation/.test(teksEn) && /Late payments beyond/.test(teksEn) && /Thank you for your trust/.test(teksEn) && /This quotation is valid until/.test(teksEn), 'distribusi English: S&K, kalimat pembuka dan penutup harus English: ' + String(teksEn).slice(0, 80));
  cek(!sisaId.length, 'distribusi English: masih ada kata Indonesia di dokumen: ' + [...new Set(sisaId)].join(', '));
  /* tarif minimum dari Master Rate: vendor tertinggi untuk tujuan dan kelas kendaraan (+ markup lini, dibulatkan ke atas Rp1.000) */
  const minDst = await p.evaluate(() => {
    const mr = window.__islMR; mr.ref = { zona: [{ id: 'z-cik', nama: 'Cikarang' }] }; mr.vendor = [{ id: 'v1', nama: 'Vendor Satu' }, { id: 'v2', nama: 'Vendor Dua' }];
    const t = (v, m, k) => ({ liniBisnisId: 'distribusi_kecil', vendorId: v, layananNama: 'Distribusi', dimensi: { tujuan: 'z-cik', kendaraan: k }, modal: m, aktif: true });
    mr.tarif = [t('v1', 500000, 'CDE'), t('v2', 520000, 'CDE'), t('v1', 800000, 'CDD')];
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); const st = e.formLini.s;
    st.bodies.boxdry.rows = [{ asal: '', tujuan: 'Cikarang', service: 'Reguler', h: { CDE: 450000, CDD: 900000 }, ket: '' }, { asal: '', tujuan: 'Bogor', service: 'Reguler', h: { CDE: 450000 }, ket: '' }]; window.ISLFL.sinkron(e);
    const o = e.baris.map(b => [b.item, b.minJual]); mr.tarif = []; mr.ref = {}; mr.vendor = []; return o;
  });
  cek(minDst.find(x => /Cikarang CDE$/.test(x[0]))[1] === 572000 && minDst.find(x => /Cikarang CDD$/.test(x[0]))[1] === 880000 && minDst.find(x => /Bogor CDE$/.test(x[0]))[1] === null, 'distribusi: tarif minimum = vendor tertinggi untuk tujuan dan kelas (CDE 572.000, CDD 880.000 dengan markup lini 10%, tujuan tanpa tarif kosong): ' + JSON.stringify(minDst));
  /* Kode projek dihapus (5 Nov 2026): data lama (kodeProjek, tampilKode) diabaikan; dokumen lama yang sudah memuat kolomnya tetap terbaca */
  const kodeInfo = await p.evaluate(async () => {
    const mr = window.__islMR, t = (id, tuj, kend) => ({ id, kunci: id, liniBisnisId: 'distribusi_kecil', layanan: 'distribusi', layananNama: 'Distribusi', satuanKode: 'per_ritase', dimensi: { asal: 'Jakarta', tujuan: tuj, kendaraan: kend }, vendorId: 'v1', aktif: true, modal: 300000 });
    mr.tarif = [t('t1', 'Cikarang', 'CDE'), t('t2', 'Cikarang', 'CDD'), t('t3', 'Cikarang', 'CDE')];
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.judul = 'Uji kode'; e.berlakuSampai = '2026-12-31'; e.tampilKode = true;
    const row = (id, tk, item, harga, kode) => ({ id, jenis: 'rate', urut: 0, liniKey: 'distribusi_kecil', liniNama: 'Distribusi', item, itemEn: '', deskripsi: '', satuan: 'per ritase', qty: 1, jual: harga, modal: null, tarifKunci: tk, kodeProjek: kode, dioverride: true });
    e.baris = [row('b1', 't1', 'Jakarta - Cikarang CDE', 450000, 'Line-A'), row('b2', 't2', 'Jakarta - Cikarang CDD', 650000, 'Line-A'), row('b3', 't3', 'Jakarta - Cikarang CDE', 520000, 'Line-B')];
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), mx = m.bagian[0] && m.bagian[0].matriks;
    const tampil = async mm => { const h = await window.__qt._renderDok(mm, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host); const tb = h.host.querySelector('table.isl-t'), th = tb ? [...tb.querySelectorAll('thead th')].map(x => x.textContent.trim()) : []; const sel = tb ? [...tb.querySelectorAll('tbody td')].map(x => x.textContent.trim()) : []; h.host.remove(); return { th, sel }; };
    const baru = await tampil(m);
    const lama = JSON.parse(JSON.stringify(m)); const mxl = lama.bagian[0].matriks; mxl.tail.push({ t: 'kode', h: 'Kode projek' }); mxl.baris[0].kode = 'Line-A'; const lamaHasil = await tampil(lama);
    mr.tarif = []; return { baru, lamaHasil, adaMx: !!mx, jmlBaris: mx ? mx.baris.length : -1 };
  });
  cek(kodeInfo.adaMx && !kodeInfo.baru.th.includes('Kode projek') && !kodeInfo.baru.sel.includes('Line-A'), 'Kode projek: kolom tidak tampil walau data lama (tampilKode, kodeProjek) ada: ' + JSON.stringify(kodeInfo.baru));
  cek(kodeInfo.lamaHasil.th.includes('Kode projek') && kodeInfo.lamaHasil.sel.includes('Line-A'), 'Kode projek: dokumen lama yang sudah memuat kolom tetap terbaca: ' + JSON.stringify(kodeInfo.lamaHasil));
  const dLama = JSON.parse(JSON.stringify(dst)); dLama.fl.blok = [{ jenis: 'tabel', kelas: 'isl-trl', cap: 'Tipe Reefer', sub: 'CDE', kolom: [{ h: 'No', w: 10, a: 'c' }, { h: 'Rute', w: 70, a: 'l' }, { h: 'CDE', w: 20, a: 'c' }], baris: [{ c: ['1', 'Cikarang', '450.000'] }] }];
  const dL = await dstUkur(dLama);
  cek(dL && /isl-trl/.test(dL.kelas) && dL.th.join('|') === 'No|Rute|CDE' && dL.pita.length === 0, 'distribusi: dokumen terbit lama (isl-trl) harus tetap dirender dengan susunan lama: ' + JSON.stringify(dL));

  cek(err.length === 0, 'galat halaman: ' + err.join(' | '));
  // Sewa Unit 20 Des 2026: tabel A berkotak (kolom per tipe), tabel B uang jalan hanya tipe operasional, S&K bernomor sesuai prototipe
  for (const tipe of ['lepas', 'driver', 'operasional']) {
    const r = await p.evaluate(tipe => {
      window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'sewa_unit'); const st = e.formLini.s; st.opsi.tipeSewa = tipe; st.opsi.area = 'Jabodetabek';
      Object.assign(st.rows[0][0], { tipe: 'CDD Long', tahun: '2022', tonase: '4', tarif: 11500000, driver: 4500000, jumlah: '1' }); st.rows[1][0].rute = 'Port Patimban'; st.rows[1][0].z1 = 1250000;
      e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; window.ISLFL.sinkron(e);
      const bl = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).fl.blok, sk = window.ISLFL.tncTambahan(e)[0].items;
      return { kol: bl.map(b => b.kolom.map(k => k.h).join('|')), kelas: bl.map(b => /su-t dp-oB/.test(b.kelas)), sk };
    }, tipe);
    const A = { lepas: 'No|Tipe|Tahun|Ton|CBM|Tarif sewa / bulan|Keterangan', driver: 'No|Tipe|Tahun|Ton|CBM|Tarif sewa / bulan|Driver / orang|Keterangan' }[tipe] || 'No|Tipe|Tahun|Ton|CBM|Tarif sewa / bulan|Driver / orang|Keterangan';
    cek(r.kol[0] === A && r.kelas.every(Boolean) && r.kol.length === (tipe === 'operasional' ? 2 : 1) && (tipe !== 'operasional' || r.kol[1] === 'No|Rute|Tarif per rit'), `sewa unit ${tipe}: kolom/blok: ` + JSON.stringify(r.kol));
    const ada = re => r.sk.some(x => re.test(x));
    cek(ada(/^Area pemakaian[^]*denda Rp 500\.000 per hari/) === (tipe === 'lepas') && ada(/^Asuransi kendaraan/) === (tipe === 'lepas') && ada(/^Kerusakan minor/) === (tipe === 'lepas') && ada(/^Deposit/) === (tipe !== 'operasional') && ada(/^Tagihan dibuat terpisah[^]*7 hari/) === (tipe === 'operasional') && ada(/^Pembayaran (30|\{topLini\}) hari[^]*120-001117384-1/), `sewa unit ${tipe}: butir S&K tidak sesuai prototipe: ` + JSON.stringify(r.sk.map(x => x.slice(0, 30))));
  }
  // Sewa Unit: foto unit jadi lembar lampiran (isl-glamp) seperti prototipe: 1 foto penuh, 2 foto bertumpuk, 3+ dua kolom; tanpa foto = tanpa lampiran
  for (const n of [0, 1, 2, 3, 6]) {
    const r = await p.evaluate(async n => {
      window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'sewa_unit'); const st = e.formLini.s;
      Object.assign(st.rows[0][0], { tipe: 'CDD Long', tahun: '2022', tarif: 11500000 }); const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      st.foto = Array.from({ length: n }, (_, i) => ({ src: px, judul: 'Unit ' + (i + 1), ket: i ? '' : 'Tahun 2022' }));
      e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; window.ISLFL.sinkron(e);
      const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 });
      const g = h.host.querySelector('.isl-glamp'), o = { ada: !!g, sat: g ? g.querySelector('.isl-glamp__g').classList.contains('isl-glamp__g--1') : false, kartu: g ? g.querySelectorAll('.isl-glamp__c').length : 0, cap: g ? g.querySelector('.q2-sec b').textContent : '', ar: g ? g.querySelector('.isl-glamp__f').style.getPropertyValue('--ar') : '', lama: !!h.host.querySelector('.isl-gal') };
      h.host.remove(); return o;
    }, n);
    cek(r.ada === (n > 0) && !r.lama && r.kartu === n && (n === 0 || r.cap === 'Lampiran: Foto Unit') && r.sat === (n > 0 && n < 3) && (n === 0 || r.ar === ({ 1: '4/3', 2: '2/1', 3: '4/3', 6: '3/2' })[n]), `sewa unit ${n} foto: lampiran tidak sesuai prototipe: ` + JSON.stringify(r));
  }
  await browser.close();
  console.log(gagal.length ? 'GAGAL tabel kartu:\n- ' + gagal.join('\n- ') : 'Tabel kartu Depo, Trailer, Customs Clearance, dan Distribusi lolos (desain C, judul kolom sekali per halaman, kelompok utuh, dokumen lama tidak berubah).');
  process.exit(gagal.length ? 1 : 0);
})();
