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
  const depoTabel = depo.fl.blok.filter(b => b.jenis === 'tabel'); /* catatan layanan = blok 'ctn' tersendiri */
  cek(depoTabel.length === 4 && depoTabel.every(b => /isl-kartu--dep/.test(b.kelas) && !/isl-dep\b/.test(b.kelas)), 'depo: blok harus berkelas isl-kartu (bukan isl-dep): ' + JSON.stringify(depo.fl.blok.map(b => b.kelas)));
  cek(depoTabel.map(b => b.huruf).join('') === 'ABCD', 'depo: lencana huruf harus A-D berurutan');
  for (const d of [0, 1, 2]) {
    const hal = await render(p, depo, d), semua = hal.flat();
    cek(semua.length === 4 && semua.every(t => !t.lanjutan), `depo d${d}: setiap kelompok harus utuh (empat kartu, tanpa "lanjutan"): ${JSON.stringify(semua.map(t => [t.cap, t.baris, t.lanjutan]))}`);
    cek(semua.every(t => t.thead === 1), `depo d${d}: tiap kartu memuat judul kolom sendiri (gaya Gudang)`);
    cek(hal.every(pg => !pg.length || pg[0].thead === 1), `depo d${d}: kartu pertama di tiap halaman harus memuat judul kolom`);
    cek(semua.every(t => t.kolom === 3), `depo d${d}: tabel harus 3 kolom (tanpa kolom Note)`);
    const t0 = semua[0]; cek(t0.th.join('|') === 'Nama layanan|20 ft|40 ft' && t0.lencana === 'A', `depo d${d}: judul kolom/lencana salah: ${JSON.stringify(t0.th)} ${t0.lencana}`);
    cek(t0.sel[0].sat === 'per hari' && t0.sel[1].rp && /45\.000|40\.000/.test(t0.sel[1].t), `depo d${d}: satuan harus sub-baris dan harga berawalan Rp: ${JSON.stringify(t0.sel)}`);
  }
  // kolom kosong tidak diberi awalan Rp
  const hal0 = await render(p, depo, 0), kosong = await p.evaluate(m => { const b = m.fl.blok[2].baris[3].c; return b.map(c => ({ v: c.v, rp: !!c.rp })); }, depo);
  cek(kosong[2].v === '—' && kosong[2].rp === true, 'depo: sel kosong harus tetap berisi tanda "—"');
  cek(hal0.length >= 1, 'depo: tidak ada halaman');

  // ===== Trailer =====
  const trl = await modelLini(p, 'trucking_trailer');
  const renderKt = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const r = { luap: h.pages.some(pg => pg.scrollWidth > pg.clientWidth + 1), gaya3: h.pages.every(pg => pg.classList.contains('gaya3')), panel: h.pages.some(pg => pg.querySelector('.isl-skp')), tabel: h.pages.map(pg => [...pg.querySelectorAll('table.isl-kartu--trl')].map(t => ({ baris: t.querySelectorAll('tbody tr').length, th: [...t.querySelectorAll('thead th')].map(x => x.textContent) }))), tx: h.pages.map(pg => pg.innerText).join('\n') };
    h.host.remove(); return r;
  }, m);
  const renderDz = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const r = { luap: h.pages.some(pg => pg.scrollWidth > pg.clientWidth + 1), tabel: h.pages.map(pg => [...pg.querySelectorAll('table.dz')].map(t => ({ baris: t.querySelectorAll('tbody tr').length, th: [...t.querySelectorAll('thead th')].map(x => x.textContent), lb: [...t.querySelectorAll('.dz-lb')].map(x => x.textContent) }))), tx: h.pages.map(pg => pg.innerText).join('\n') };
    h.host.remove(); return r;
  }, m);
  const tbZ = trl.fl.blok.filter(b => b.jenis === 'tabel');
  cek(trl.fl.gaya3 && tbZ.length === 1 && /isl-kartu--dep isl-kartu--trl g-b g-2/.test(tbZ[0].kelas) && tbZ[0].huruf === 'A' && tbZ[0].sub === 'Berlaku untuk impor dan ekspor · port Tanjung Priok', 'trailer: satu kartu gaya Depo, port di sub judul: ' + JSON.stringify(tbZ.map(b => [b.kelas, b.sub])));
  const rt = await renderKt(trl);
  cek(rt.gaya3 && rt.panel && rt.tabel.flat()[0].th.join('|') === 'Lokasi|20 FT|40 FT', 'trailer: gaya3, panel S&K, kolom Lokasi, 20 FT, 40 FT: ' + JSON.stringify(rt.tabel));

  // label head/sasis di samping nama, catatan di bawahnya; REPO dan Domestik berupa rute
  const mb = await p.evaluate(() => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s;
    st.rows['0'] = [{ g: 'x', rute: 'Cikarang', h20: 2300000, h40: 2400000, bnt: '', hd: 'tronton', ket: '' }, { g: 'y', rute: 'Cikupa', h20: 2400000, h40: 2500000, bnt: '', ket: '' }, { g: 'x', rute: '', h20: 3000000, h40: 3200000, bnt: 'flatbed', ket: 'Muatan berat' }];
    st.off = {}; st.rows['1'] = [{ g: 'r', rute: 'Depo Cikarang - Gudang Cibitung', h20: 1500000, h40: 1700000, bnt: '', ket: '' }]; st.rows['2'] = [{ rute: 'Jakarta - Surabaya - Bandung', h20: 14000000, h40: 15500000, bnt: '', ket: '' }];
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e);
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]); return { blok: m.fl.blok, cek: window.ISLFL.validasi(e) };
  });
  const bl = mb.blok.filter(b => b.jenis === 'tabel'), rw = bl.flatMap(b => b.baris), c = i => rw[i].c[0];
  cek(bl.map(b => b.huruf + b.cap).join('|') === 'AImport dan Export|BREPO|CDomestik' && !bl[1].sub && !bl[2].sub && bl[1].kolom[0].h === 'Rute', 'blok: tiga kartu Import dan Export, REPO, Domestik: ' + JSON.stringify(bl.map(b => [b.cap, b.sub])));
  cek(rw.length === 5 && c(0).v === 'Cikarang' && c(0).sat === 'Tronton' && c(1).v === 'Cikarang' && c(1).sat === 'Flatbed' && c(1).cat === 'Muatan berat' && c(2).v === 'Cikupa' && !c(2).sat, 'head/sasis sebaris nama, satu baris per sasis: ' + JSON.stringify(rw.slice(0, 3)));
  cek(c(3).v === 'Depo Cikarang → Gudang Cibitung' && c(4).v === 'Jakarta → Bandung' && c(4).via === 'Surabaya', 'REPO dan Domestik: rute dan via: ' + JSON.stringify([c(3), c(4)]));
  cek(mb.cek.some(x => /Flatbed/.test(x)), 'buntut: S&K Flatbed wajib karena ada tarif Flatbed di baris: ' + JSON.stringify(mb.cek));
  // saklar ukuran: bawaan 20+40; 45 ft bisa dinyalakan; ukuran mati tidak tampil; 0 yang diketik = strip; minimal satu aktif
  const uk = await p.evaluate(() => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s;
    st.rows['0'] = [{ g: 'a', rute: 'Cikarang', h20: 2000000, h40: 0, h45: 2600000, bnt: '' }];
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-03';
    const lihat = u => { st.ukr = u; window.ISLFL.sinkron(e); const t = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).fl.blok.find(b => b.jenis === 'tabel'); return [t.kolom.slice(1).map(k => k.h).join(), t.baris[0].c.slice(1).map(x => x.v).join()]; };
    return { awal: lihat(undefined), semua: lihat({ h45: true }), hanya45: lihat({ h20: false, h40: false, h45: true }) };
  });
  const md7 = await p.evaluate(() => {
    const e = window.__qt._Q.edit, st = e.formLini.s; st.ukr = undefined; st.off = {}; st.rows = { 2: [{ g: 'm', rute: 'Jakarta - Bali', drop: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], h20: 9000000, h40: 0, bnt: '' }] };
    window.ISLFL.sinkron(e); const b = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).fl.blok;
    return [b.find(x => x.jenis === 'tabel').baris[0].c[0].via, (b.find(x => x.jenis === 'dzn') || { rute: [] }).rute.map(x => x.h + ':' + x.v.split(' → ').length)];
  });
  cek(md7[0] === '7 titik (rute A)' && md7[1][0] === 'A:9', 'multi drop lebih dari 6 titik harus pindah ke lampiran: ' + JSON.stringify(md7));
  cek(uk.awal.join('/') === '20 FT,40 FT/2.000.000,—' && uk.semua.join('/') === '20 FT,40 FT,45 FT/2.000.000,—,2.600.000' && uk.hanya45.join('/') === '45 FT/2.600.000', 'saklar ukuran: ' + JSON.stringify(uk));
  // multi drop: titik di luar paket hanya di S&K, tanpa luapan, English tanpa kata Indonesia
  const md = await p.evaluate(async () => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); const st = e.formLini.s; st.off = {};
    st.rows['2'] = [{ g: 'd1', rute: 'Jakarta - Semarang', drop: ['Surabaya', ' ', 'Malang'], h20: 11900000, h40: 14500000, bnt: '' }]; st.opsi.dropTarif = 150000;
    e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = 'Penawaran Tarif Trucking Trailer'; e.berlakuSampai = '2026-12-03'; window.ISLFL.sinkron(e);
    const sk = window.ISLFL.tncTambahan(e).flatMap(g => g.items).map(x => x.teks).filter(x => /multi drop/i.test(x));
    const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]); e.bahasa = 'en'; const mEn = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]); e.bahasa = 'id';
    return { sel: m.fl.blok.find(b => b.jenis === 'tabel').baris[0].c[0], fn: m.fl.blok.filter(b => b.jenis === 'fn').length, sk, mEn, phEn: mEn.perihal };
  });
  const mdEn = await renderKt(md.mEn);
  cek(md.sel.v === 'Jakarta → Malang' && md.sel.via === 'Semarang, Surabaya' && md.fn === 0 && /Rp 150\.000 per titik tambahan/.test(md.sk[0]) && md.phEn === 'Trailer Trucking Rate Quotation' && !mdEn.luap && !/titik|Titik/.test(mdEn.tx), 'multi drop Trailer: ' + JSON.stringify([md.sel, md.fn, md.sk, md.phEn, mdEn.luap, /titik/i.exec(mdEn.tx)]));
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
    return { baris: t.baris.map(r => [r.c[0].v, r.c[0].sat, r.c[1].v, r.c[2].v]) };
  });
  const r1 = await refHasil();
  cek(JSON.stringify(r1.baris) === JSON.stringify([['Cikarang', '', '2.200.000', '2.300.000'], ['Cikarang', 'Flatbed', '3.000.000', '—'], ['subang', '', '4.000.000', '3.300.000']]), 'referensi: harga kosong buntut standar diisi referensi, ketikan tetap, Flatbed tanpa referensi, lokasi tak dikenal tanpa harga tidak masuk: ' + JSON.stringify(r1.baris));
  await p.evaluate(() => { window.__islMR.tarif.push({ id: 'tref1', liniBisnisId: 'trucking_trailer', layanan: 'tp_cikarang', layananNama: 'Tanjung Priok – Cikarang', dimensi: { ukuran: '20ft' }, satuanKode: 'per_trip', vendorId: 'vref', modal: 2500000, aktif: true }); });
  const r2 = await refHasil();
  cek(/^2\.[89]\d\d\.000$|^3\.\d{3}\.000$/.test(r2.baris[0][2]) && r2.baris[0][3] === '2.300.000', 'referensi: tarif vendor Master Rate yang lebih tinggi harus menggantikan referensi (20 ft Cikarang), ukuran lain tetap: ' + JSON.stringify(r2.baris));
  await p.evaluate(() => { window.__islMR.tarif = window.__islMR.tarif.filter(t => t.id !== 'tref1'); });

  // tabel lebih tinggi dari satu halaman: mengalir dari halaman berjalan, judul kolom di tiap halaman
  const besar = (() => { const k = JSON.parse(JSON.stringify(trl)), b = k.fl.blok.find(x => x.jenis === 'tabel'); for (let i = 0; i < 60; i++) b.baris.push({ c: [{ v: 'Gudang ekstra ' + i, b: true }, { v: '1.000.000', rp: true, a: 'r' }, { v: '1.500.000', rp: true, a: 'r' }] }); return k; })();
  const hb = (await renderKt(besar)).tabel, tb = hb.flat();
  cek(hb[0].length >= 1 && hb[0].slice(-1)[0].baris >= 5, 'tabel besar: halaman 1 harus mulai terisi: ' + JSON.stringify(hb.map(pg => pg.map(t => t.baris))));
  cek(tb.reduce((a, t) => a + t.baris, 0) === besar.fl.blok.find(x => x.jenis === 'tabel').baris.length, 'tabel besar: jumlah baris hilang atau dobel');
  cek(tb.every(t => t.th.join('|') === 'Lokasi|20 FT|40 FT'), 'tabel besar: tiap halaman lanjutan memuat judul kolom');

  // dokumen Trailer terbit lama (tabel dz) tetap digambar dengan susunan lamanya
  const dzLama = JSON.parse(JSON.stringify(trl)); delete dzLama.fl.gaya3;
  dzLama.fl.blok = [{ jenis: 'tabel', dp: true, dz: { l: 'Import dan Export · port', v: 'Tj. Priok', i: 'per trip' }, headSendiri: true, alir: true, kelas: 'dz dz-n2', cap: 'Import dan Export', kolom: [{ h: 'No', w: 34, a: 'c' }, { h: 'Destinasi', w: 416, a: 'l' }, { h: '20 FT', w: 112, a: 'r' }, { h: '40 FT', w: 112, a: 'r' }], baris: [{ c: [{ dp: 'no', v: '1' }, { dp: 'dz', d: 'Cikarang', lb: ['Head Tronton'] }, { v: '1.000.000', rp: true }, { v: '2.000.000', rp: true }] }] }];
  const dzl = await renderDz(dzLama);
  cek(dzl.tabel.flat().length === 1 && dzl.tabel.flat()[0].th.join('|') === 'No|Destinasi|20 FT|40 FT' && dzl.tabel.flat()[0].lb.join() === 'Head Tronton', 'trailer lama: dokumen terbit dz harus tetap: ' + JSON.stringify(dzl.tabel));

  // ===== Dokumen terbit lama (kelas isl-dep, 4 kolom) tetap memakai gaya lama =====
  const lama = JSON.parse(JSON.stringify(depo));
  lama.fl.blok = depo.fl.blok.filter(b => b.jenis === 'tabel').map(b => ({ jenis: 'tabel', kelas: 'isl-dep', cap: b.cap, sub: b.sub, kolom: [{ h: 'Layanan', w: 40, a: 'l' }, { h: '20 ft (Rp)', w: 18, a: 'c' }, { h: '40 ft (Rp)', w: 18, a: 'c' }, { h: 'Note', w: 24, a: 'l' }], baris: b.baris.map(r => ({ c: [r.c[0].v, r.c[1].v, (r.c[2] || { v: '' }).v, r.c[0].sat || '—'] })) }));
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
  // CC (26 Des 2026): tabel layanan per jalur + tabel dokumen; tarif tambahan jadi baris kecil di bawah harga
  const lihatDz = m => p.evaluate(async m => {
    const h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const tb = h.pages.flatMap(pg => [...pg.querySelectorAll('table.dz-cc')]);
    const r = { n: tb.length, kepala: tb.map(t => [...t.querySelectorAll('thead th')].map(x => x.textContent.trim())), cap: tb.map(t => t.querySelector('caption b').textContent),
      baris: tb.map(t => t.querySelectorAll('tbody tr').length), sub: tb.flatMap(t => [...t.querySelectorAll('tbody small.isl-sat')].map(x => x.textContent.replace(/\s+/g, ' ').trim())), lama: h.pages.some(pg => pg.querySelector('table.q2-mx')) };
    h.host.remove(); return r;
  }, m);
  const cc = await ccModel('id'), kc = await lihatDz(cc);
  cek(kc.n >= 2 && !kc.lama && kc.kepala[0].join('|') === 'No|Layanan|Green line|Red line' && kc.kepala.slice(1).every(k => k.join('|') === 'No|Layanan|Tarif'), 'CC: tabel layanan (Green/Red) lalu tabel dokumen (Tarif; boleh bersambung halaman): ' + JSON.stringify([kc.n, kc.kepala]));
  cek(/impor · Tj\. Priok dan CGK/.test(kc.cap[0]) && kc.cap[1] === 'Dokumen dan layanan lain', 'CC: judul tabel salah: ' + JSON.stringify(kc.cap));
  cek(kc.baris[0] === 4 && kc.sub.some(x => /^ke-2 dst\./.test(x)) && kc.sub.some(x => /\/ item di atas 15$/.test(x)), 'CC: 4 baris layanan (20 ft, 40 ft, LCL, airport) dengan tarif tambahan di bawah harga: ' + JSON.stringify([kc.baris, kc.sub]));
  const kEn = await lihatDz(await ccModel('en'));
  cek(/^Import customs clearance/.test(kEn.cap[0]) && kEn.kepala[1].join('|') === 'No.|Service|Rate' && kEn.sub.some(x => /^2nd onwards/.test(x)), 'CC English: judul, kepala, dan tarif tambahan harus English: ' + JSON.stringify([kEn.cap, kEn.kepala, kEn.sub]));
  // matriks CC yang sudah terbit (blok mx) tetap digambar dengan gaya lamanya
  const mxLama = JSON.parse(JSON.stringify(cc));
  mxLama.fl.blok = [{ jenis: 'mx', kepala: true, port: 'Tj. Priok', baris: [{ p: 'laut', t: 'Tarif laut FCL', s: 'per kontainer', w: 'b1' }, { tp: 'g', n: 'LCL handling', s: 'per shipment', v: ['800.000', '1.500.000'] }] }];
  const lm = await lihatDz(mxLama);
  cek(lm.n === 0 && lm.lama, 'CC lama: matriks terbit harus tetap tergambar: ' + JSON.stringify(lm));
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
    const ts = [...h.host.querySelectorAll('table.isl-t.isl-fl')], tx = x => x.textContent.trim(), semua = q => ts.flatMap(t => [...t.querySelectorAll(q)]);
    const o = ts.length ? { kelas: ts[0].className, pita: ts.filter(t => t.querySelector('.q2-pita')).length, n: ts.length, judul: ts.map(t => (t.querySelector('.dz-kj') ? tx(t.querySelector('.dz-kj')) : '')), info: ts.map(t => (t.querySelector('.dz-ki') ? tx(t.querySelector('.dz-ki')) : '')), th: [...ts[0].querySelectorAll('thead th')].map(x => x.firstChild.textContent.trim()),
      no: semua('td.dp-nm').map(tx), ex: semua('.dz-ex').length, cat: semua('.dz-nt').map(tx), asal: semua('.dz-rt .dz-o').map(tx), tujuan: semua('td.dz-rt').map(c => tx(c.querySelector('b:not(.dz-o)'))) } : null;
    h.host.remove(); return o;
  }, m);
  const dst = await dstModel('id', 'tetap', ['Termasuk', '', 'Termasuk']), dId = await dstUkur(dst);
  cek(dId && dId.th.join('|') === 'No|Destinasi|CDE|CDD' && /^Origin/.test(dId.judul[0]) && /Marunda/.test(dId.judul[0]) && /^Box Reefer · per ritase/.test(dId.info[0]), 'distribusi: judul origin di atas tabel, kolom No, Destinasi, unit: ' + JSON.stringify(dId && [dId.th, dId.judul, dId.info]));
  cek(dId && dId.n === 2 && /Cikarang/.test(dId.judul[1]) && dId.no.join() === '1,2,3', 'distribusi: satu tabel per origin, nomor lanjut antar tabel: ' + JSON.stringify(dId && [dId.n, dId.judul, dId.no]));
  cek(dId && dId.ex === 1 && dId.cat.join() === 'Termasuk tol · TKBM termasuk,TKBM termasuk', 'distribusi: TKBM sebagian baris: catatan hanya pada baris yang termasuk: ' + JSON.stringify(dId && [dId.ex, dId.cat]));
  const dSemua = await dstUkur(await dstModel('id', 'tetap', ['Termasuk', 'Termasuk', 'Termasuk'], ['', 'Termasuk', '']));
  cek(dSemua && /· TKBM termasuk$/.test(dSemua.info[0]) && dSemua.cat.join() === 'Termasuk tol,Asuransi termasuk', 'distribusi: TKBM semua baris = sekali di judul; asuransi satu baris = catatan baris itu: ' + JSON.stringify(dSemua && [dSemua.info, dSemua.cat]));
  const dKosong = await dstUkur(await dstModel('id', '', ['', '', '']));
  cek(dKosong && dKosong.n === 1 && /Destinasi$/.test(dKosong.judul[0]) && !dKosong.asal.length && dKosong.tujuan.join() === 'Cikarang,Bogor,Karawang', 'distribusi: draf lama (tanpa skema) tidak menampilkan asal: ' + JSON.stringify(dKosong));
  const dPas = await dstUkur(await dstModel('id', 'pasangan', ['', '', '']));
  cek(dPas && /Origin → destinasi$/.test(dPas.judul[0]) && dPas.th[1] === 'Rute' && dPas.asal.join() === 'Jakarta (Gudang Marunda),Jakarta (Gudang Marunda),Bekasi (Gudang Cikarang)' && dPas.tujuan.join() === 'Cikarang,Bogor,Karawang', 'distribusi: rute berpasangan "asal → tujuan": ' + JSON.stringify(dPas));
  const dLong = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { 'CDE Long': true }));
  cek(dLong && dLong.th.join('|') === 'No|Destinasi|CDE|CDE LONG|CDD', 'distribusi: varian long yang dicentang menjadi kolom: ' + JSON.stringify(dLong && dLong.th));
  const dLongKosong = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { 'CDD Long': true }));
  cek(dLongKosong && dLongKosong.th.join('|') === 'No|Destinasi|CDE|CDD|CDD LONG', 'distribusi: kelas yang dicentang sendiri (CDD Long) tetap tampil di PDF walau belum ada harga; kelas bawaan kosong tersembunyi: ' + JSON.stringify(dLongKosong && dLongKosong.th));
  const dLepas = await dstUkur(await dstModel('id', 'tetap', ['', '', ''], ['', '', ''], { CDE: false }));
  cek(dLepas && dLepas.th.join('|') === 'No|Destinasi|CDD', 'distribusi: kelas yang dicentang lepas (CDE) hilang dari PDF: ' + JSON.stringify(dLepas && dLepas.th));
  const dEn = await dstUkur(await dstModel('en', 'tetap', ['Termasuk', 'Termasuk', 'Termasuk'], ['', 'Termasuk', '']));
  cek(dEn && dEn.th.slice(0, 2).join('|') === 'No|Destination' && /^Origin/.test(dEn.judul[0]) && /^Box Reefer · per trip · TKBM included$/.test(dEn.info[0]) && dEn.ex === 1 && dEn.cat.join() === 'Termasuk tol,Insurance included', 'distribusi English: kolom, TKBM, asuransi, dan judul harus English: ' + JSON.stringify(dEn));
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
  cek(dL && /isl-trl/.test(dL.kelas) && dL.th.join('|') === 'No|Rute|CDE' && dL.pita === 0, 'distribusi: dokumen terbit lama (isl-trl) harus tetap dirender dengan susunan lama: ' + JSON.stringify(dL));

  cek(err.length === 0, 'galat halaman: ' + err.join(' | '));
  // Sewa Unit 20 Des 2026: tabel A (kolom per tipe, CBM kosong disembunyikan), tabel B uang jalan hanya tipe operasional, S&K bernomor sesuai prototipe
  for (const tipe of ['lepas', 'driver', 'operasional']) {
    const r = await p.evaluate(tipe => {
      window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'sewa_unit'); const st = e.formLini.s; st.opsi.tipeSewa = tipe; st.opsi.area = 'Jabodetabek';
      Object.assign(st.rows[0][0], { tipe: 'CDD Long', tahun: '2022', tonase: '4', tarif: 11500000, deposit: 23000000, driver: 4500000, jumlah: '1', nopol: 'B 9234 XYZ' }); st.rows[1][0].rute = 'Port Patimban'; st.rows[1][0].unit = 'CDD Long'; st.judulBlok = { 1: 'Biaya rute' }; st.rows[1][0].z1 = 1250000;
      e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; window.ISLFL.sinkron(e);
      const bl = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]).fl.blok, sk = window.ISLFL.tncTambahan(e)[0].items;
      return { cap: bl.map(b => b.cap).join('|'), sat: bl.flatMap(b => b.baris[0].c.filter(c => c && c.kotak).map(c => c.sat)).join('|'), kol: bl.map(b => b.kolom.map(k => k.h).join('|')), kelas: bl.map(b => /su-t/.test(b.kelas)), sk };
    }, tipe);
    const A = 'No|Tipe|Nopol|Tahun|Ton|Tarif sewa|' + (tipe === 'lepas' ? 'Deposit|' : 'Driver|') + 'Keterangan';
    const op = tipe === 'operasional', sat = 'per bulan' + (tipe === 'lepas' ? '|per unit' : '|per orang / bulan') + (op ? '|per rit' : '');
    cek(r.kol[0] === A && r.kelas.every(Boolean) && r.kol.length === (op ? 2 : 1) && (!op || r.kol[1] === 'No|Rute|Tipe unit|Tarif') && r.cap === 'Tarif sewa unit' + (op ? '|Biaya rute' : '') && r.sat === sat, `sewa unit ${tipe}: kolom/blok: ` + JSON.stringify([r.kol, r.cap, r.sat]));
    const ada = re => r.sk.some(x => re.test(x));
    cek(ada(/^Muatan tidak boleh melebihi kapasitas/) && !ada(/\(CBM\) pada tabel/), `sewa unit ${tipe}: CBM kosong, butir muatan harus umum`);
    cek(ada(/^Area pemakaian[^]*denda Rp 500\.000 per hari/) === (tipe === 'lepas') && ada(/^Asuransi kendaraan/) === (tipe === 'lepas') && ada(/^Kerusakan minor/) === (tipe === 'lepas') && ada(/^Deposit/) === (tipe === 'lepas') && !ada(/^Booking fee/) && ada(/^Tagihan dibuat terpisah[^]*7 hari/) === (tipe === 'operasional') && ada(/^Pembayaran (30|\{topLini\}) hari[^]*120-001117384-1/), `sewa unit ${tipe}: butir S&K tidak sesuai prototipe: ` + JSON.stringify(r.sk.map(x => x.slice(0, 30))));
  }
  // S&K yang sudah disunting harus ikut tipe sewa: tidak boleh membawa butir tipe lain, butir buatan sendiri tetap
  for (const [dari, ke] of [['lepas', 'driver'], ['driver', 'operasional'], ['operasional', 'lepas']]) {
    const r = await p.evaluate(([dari, ke]) => {
      window.__qt.baru('c1'); const e = window.__qt._Q.edit, R = window.__qt._R; window.ISLFL.terapkanAwal(e, 'sewa_unit'); const o = e.formLini.s.opsi;
      o.tipeSewa = ke; const harap = R.tncCcList(e).map(t => t.teks);
      o.tipeSewa = dari; e.tncCc = [...R.tncCcList(e), { id: 'm', teks: 'Butir manual', aktif: true }]; o.tipeSewa = ke;
      const hasil = R.tncCcList(e).map(t => t.teks);
      return { kurang: harap.filter(x => !hasil.includes(x)), lebih: hasil.filter(x => !harap.includes(x)) };
    }, [dari, ke]);
    cek(!r.kurang.length && r.lebih.join() === 'Butir manual', `sewa unit S&K ${dari} -> ${ke}: ` + JSON.stringify(r));
  }
  // Booking fee opsional: mengikuti pilihan formulir, juga pada S&K tersunting; English ikut nominal
  const bf = await p.evaluate(() => {
    window.__qt.baru('c1'); const e = window.__qt._Q.edit, R = window.__qt._R; window.ISLFL.terapkanAwal(e, 'sewa_unit'); const o = e.formLini.s.opsi, cari = () => R.tncCcList(e).map(t => t.teks).filter(x => /^Booking fee/.test(x));
    const a = cari(); e.tncCc = [...R.tncCcList(e)]; o.booking = 'ya'; o.bookingNom = '750000'; const b = cari(), en = b[0] ? R.tncTeksBahasa(e, { teks: b[0] }, 'en') : ''; e.tncCc = [...R.tncCcList(e)]; o.booking = 'tidak';
    return { a: a.length, b, en, c: cari().length };
  });
  cek(!bf.a && bf.b.length === 1 && /Rp 750\.000/.test(bf.b[0]) && /750,000/.test(bf.en) && !/penyewa/i.test(bf.en) && !bf.c, 'sewa unit booking fee opsional: ' + JSON.stringify(bf));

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
