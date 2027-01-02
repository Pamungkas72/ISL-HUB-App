// Berjalan lokal: NODE_PATH=<folder node_modules berisi playwright> node tests/asap/uji-plb.js [--foto=<folder tangkapan>]
// Uji quotation Gudang PLB: blok A-H bersaklar, huruf mengikuti blok terbit, 9 butir S&K, kata kunci tebal, lampiran foto, English penuh, tanpa luapan atau gap lebar, migrasi data lama.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..', '..', 'public') + path.sep;
const gagal = [];
const cek = (k, m) => { if (!k) gagal.push(m); };

async function siapkan(browser, peran, pengaturan) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') err.push('CON ' + m.text().slice(0, 200)); });
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${fs.readFileSync(R + 'css/app.css', 'utf8')}${fs.readFileSync(R + 'css/tambahan.css', 'utf8')}</style>
    <div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
  await p.addScriptTag({ path: R + 'js/ribuan.js' }); // halaman rangka ini tidak memuat app.html, jadi pemisah ribuan dipasang di sini
  await p.evaluate(({ peran, pengaturan }) => {
    const profil = { uid: 'uid-' + peran, email: peran + '@isl.test', peran, status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil;
    window.__islSimpanProfil = async d => { Object.assign(window.__ISL_PROFIL, d); };
    window.__ISL = {
      email: profil.email, master: peran === 'master', kelola: peran !== 'sales', admin: peran === 'admin', sales: peran === 'sales', uid: profil.uid, peran, nama: peran,
      hariIni: () => '2026-11-03', tulis: async (komit, verif) => { komit(); if (verif && !verif()) throw new Error('verifikasi gagal'); }, unggahBlob: async () => '', diagnosa: async () => [],
      buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {}
    };
    // tarif depo: LOLO FULL modal 100.000 (20ft) -> minimum 120.000 (markup 20%); sales hanya melihat hargaMin
    const tarif = (id, layanan, nama, modal, ukuran) => peran === 'sales'
      ? { id, kunci: id, liniBisnisId: 'depo', layanan, layananNama: nama, satuanKode: 'per_kontainer', dimensi: { ukuran }, vendorId: 'v1', aktif: true, hargaMin: Math.ceil(modal * 1.2 / 1000) * 1000 }
      : { id, kunci: id, liniBisnisId: 'depo', layanan, layananNama: nama, satuanKode: 'per_kontainer', dimensi: { ukuran }, vendorId: 'v1', aktif: true, modal };
    window.__islMR = { tarif: [tarif('t1', 'lolo_full', 'LOLO FULL', 100000, '20ft'), tarif('t2', 'lolo_full', 'LOLO FULL', 150000, '40ft')], vendor: [{ id: 'v1', nama: 'Depo A', aktif: true }], lini: [{ id: 'customs_clearance', nama: 'Customs Clearance' }, { id: 'depo', nama: 'Depo Container' }], satuan: [{ kode: 'per_kontainer', nama: 'per kontainer' }], ref: {}, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Lama Terdaftar', status: 'aktif', kontak: [{ nama: 'Andi', utama: true }], legalitas: [], alamat: 'Jakarta' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan };
  }, { peran, pengaturan });
  for (const f of ['js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(400);
  return { p, err };
}


const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
// satu set harga ringkas; skenario hanya mengubah saklar
const HARGA = { bcIn: 1250000, bcOut: 1250000, eseal: 150000, cc20a: 450000, cc20b: 300000, cc40a: 700000, cc40b: 450000, lclA: 600000, lclB: 250000, h20: 650000, h40: 950000, hIn: 85000, hOut: 75000, lolo20: 90000, lolo40: 120000, move: 60000,
  sInH: 12000, sInB: 300000, sOutH: 8000, sOutB: 200000, sCInH: 10000, sCInB: 250000, sCOutH: 6000, sCOutB: 160000, tpIn20: 750000, tpIn40: 950000, tpOut20: 750000, tpOut40: 950000, plIn20: 900000, plIn40: 1150000,
  lartas: 1500000, surv: 1200000, insp: 750000, inv: 2500000, fisik: 750000, mutasi: 500000, otK: 350000, otL: 400000 };
const dasar = { ver: 3, spek: { nama: 'Gudang PLB Marunda', alamat: 'Kawasan Berikat Marunda Center, Blok B No. 12, Cilincing', kota: 'Jakarta Utara' }, t: HARGA, luas: 2000, masa: null, dm: 'min', depBln: 2, depNom: null, tr: '7', tj: 30,
  sak: { b: 1, d: 1, e: 1, f: 1, g: 1, h: 1, ft: 1, ot: 1, mb: 1, md: 1, dp: 1, dg: 1, sab: 0 } };
const foto = n => [1, 2, 3, 4, 5, 6].slice(0, n).map(i => ({ src: FOTO, judul: 'Foto ' + i, ket: 'Area ' + i }));
const SKENARIO = {
  penuh: { ...dasar, foto: foto(6), sak: { ...dasar.sak, sab: 1 }, masa: 6, dm: 'bln', depBln: 2, tr: '14', tj: 45 },
  // storage, trucking, overtime, dan lampiran mati: butir terkait hilang, huruf bergeser
  sebagian: { ...dasar, foto: foto(4), sak: { ...dasar.sak, b: 0, e: 0, f: 0, h: 0, ft: 0 } },
  // hanya blok A dan C (jadi A, B); semua butir bersaklar mati
  minim: { ...dasar, foto: [], sak: { b: 0, d: 0, e: 0, f: 0, g: 0, h: 0, ft: 0, ot: 0, mb: 0, md: 0, dp: 0, dg: 0, sab: 0 } },
  // baris tambahan dua per blok
  tambah: { ...dasar, foto: [], x: Object.fromEntries([...'abcdefgh'].map(k => [k, [1, 2].map(i => ({ n: `Extra ${k}${i}`, k: '', u: 'per trip', t: 111000 + i, u2: 'per trip', t2: 222000 + i }))])) },
  // template ver 4: tarif bawaan, blok diganti nama, blok buatan, catatan
  v4: { ver: 4, spek: dasar.spek, luas: 2000, masa: null, dm: 'bln', depBln: 2, depNom: null, tr: '7', tj: 30, sak: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1, ft: 0, ot: 1, mb: 1, md: 1, dp: 1, dg: 1, sab: 0 }, foto: [],
    t: Object.fromEntries('bcIn bcOut eseal cc20a cc20b cc40a cc40b lclA lclB bbA bbB h20 h40 hIn hOut lolo20 lolo40 move sInH sInB sOutH sOutB rp20 rp40 im20 im40 tlA tlB lartas inv fisik mutasi otK otL'.split(' ').map((k, i) => [k, 100000 + i * 1000])),
    bk: [{ id: 'z1' }], bn: { z1: { cap: 'Value added' }, a: { h0: 'Kolom Khusus X' } }, x: { z1: [{ n: 'Repacking', k: '', u: '', t: 123000 }] }, nt: { bcIn: 'H-1' } },
  // data lama (mesin pilih): harga jual eksplisit dan satu harga dari modal
  lama: { pilih: { b0: { jual: 1100000 }, b6: { jual: 400000 }, b12: { modal: 250000 } }, mk: 20, info: { luas: '2500', masaBulan: '12' }, foto: [] }
};

async function render(p, nama, bhs) {
  return p.evaluate(async ({ s, bhs }) => {
    const Q = window.__qt._Q; Q.edit = null; Q.view = 'list'; window.__qt.gambar(); window.__qt.baru('c1'); window.ISLFL.terapkanAwal(Q.edit, 'gudang_plb');
    Q.edit.formLini.s = JSON.parse(JSON.stringify(s));
    Q.edit.customerNama = 'PT Uji'; Q.edit.judul = 'Test'; Q.edit.bahasa = bhs; window.ISLFL.sinkron(Q.edit);
    const o = await window.__qt._renderDok(window.__qt._R.bangunModel(Q.edit, null), {}, { densitas: 0 });
    const tinggi = o.pages.map(pg => { const b = pg.querySelector('.isl-body'); return b ? Math.round(b.scrollHeight - b.clientHeight) : 0; });
    document.querySelectorAll('.uji-hal').forEach(x => x.remove());
    o.pages.forEach(pg => { pg.classList.add('uji-hal'); document.body.appendChild(pg); });
    // gap = ruang kosong di dasar halaman isi (bukan terakhir, bukan sebelum lampiran foto); wajar bila lebih kecil dari unit berikutnya yang tak terpecah (halaman terakhir = penutup + TTD utuh)
    const lamp = !!o.pages[o.pages.length - 1].querySelector('.isl-glamp'), isi = o.pages.length - (lamp ? 1 : 0);
    const gap = o.pages.slice(0, isi - 1).map((pg, i) => { const b = pg.querySelector('.isl-body'), k = b.lastElementChild, nb = o.pages[i + 1].querySelector('.isl-body'); if (!k) return [0, 0]; const dasar = b.getBoundingClientRect().top + b.clientHeight, nx = i + 1 === isi - 1 ? [...nb.children].reduce((h, c) => h + c.getBoundingClientRect().height, 0) : nb.firstElementChild.getBoundingClientRect().height; return [Math.round(dasar - k.getBoundingClientRect().bottom), Math.round(nx)]; });
    const hur = [...document.querySelectorAll('.uji-hal .q2-sec > i')].map(x => x.textContent).filter((x, i, a) => x !== 'L' && x !== a[i - 1]);   // huruf judul lanjutan tidak dihitung dua kali
    const butir = [...document.querySelectorAll('.uji-hal .isl-ti .n')].length, tebalSk = document.querySelectorAll('.uji-hal .isl-ti b').length;
    const tebalP = [...document.querySelectorAll('.uji-hal p.isl-p b')].map(x => x.textContent);
    return { n: o.pages.length, teks: o.pages.map(pg => pg.innerText).join('\n'), luap: tinggi, gap, hur, butir, tebalSk, tebalP, validasi: window.ISLFL.validasi(Q.edit), baris: Q.edit.baris.map(b => b.item + '=' + b.jual) };
  }, { s: SKENARIO[nama], bhs });
}

(async () => {
  const browser = await chromium.launch();
  const { p, err } = await siapkan(browser, 'master', null);
  const folder = (process.argv.find(a => a.startsWith('--foto=')) || '').slice(7);
  const ID = /\b(yang|dan|atau|untuk|dengan|harian|bulanan|tarif|biaya|sewa|layanan|keterangan|satuan|kontainer|syarat|ketentuan|dikenakan|sudah|belum|tidak|harga|sesuai|tambahan|penawaran|dari|hari|bulan|luas|jumlah|dihitung|wajib|gudang|penyimpanan|bongkar|pengambilan|pemasukan|pengeluaran|barang|kepabeanan|lampiran)\b/i;
  const hasil = {};
  for (const k of Object.keys(SKENARIO)) for (const b of ['id', 'en']) {
    const r = hasil[k + b] = await render(p, k, b);
    cek(r.luap.every(x => x <= 1), `[${k}/${b}] isi melewati batas halaman: ${r.luap}`);
    cek(r.validasi.length === 0, `[${k}/${b}] validasi: ${r.validasi}`);
    cek(r.gap.every(([g, nx]) => g <= 120 || g < nx + 8), `[${k}/${b}] gap lebar di dasar halaman (px, tinggi unit berikut): ${JSON.stringify(r.gap)}`);
    if (b === 'en') { const sisa = [...new Set(r.teks.split('\n').map(x => x.trim()).filter(x => x && ID.test(x) && !/Gudang PLB Marunda|Kawasan|Jakarta|Foto \d|Area \d|Tanjung Priok|Cilincing/.test(x)))]; cek(sisa.length === 0, `[${k}/en] teks Indonesia tersisa: ${sisa.slice(0, 5).join(' | ')}`); }
    if (folder) { await p.setViewportSize({ width: 900, height: 1200 }); const hal = await p.$$('.uji-hal'); for (let i = 0; i < hal.length; i++) await hal[i].screenshot({ path: `${folder}/plb-${k}-${b}-${i + 1}.png` }); }
  }
  const t = x => hasil[x].teks;
  // penuh: semua blok, 9 butir, tebal, lampiran 6 foto, TOP isian
  cek(hasil.penuhid.hur.join('') === 'ABCDEFGH', 'penuh: huruf blok ' + hasil.penuhid.hur.join(''));
  cek(hasil.penuhid.butir === 9 && hasil.penuhen.butir === 9, `penuh: jumlah butir S&K ${hasil.penuhid.butir}/${hasil.penuhen.butir}, seharusnya 9`);
  cek(hasil.penuhid.tebalSk >= 15 && hasil.penuhen.tebalSk >= 15, `penuh: kata kunci tebal S&K kurang (${hasil.penuhid.tebalSk}/${hasil.penuhen.tebalSk})`);
  cek(/Atas perhatian dan kepercayaannya, kami ucapkan terima kasih\./.test(hasil.penuhid.tebalP.join('|')) && /Thank you for your attention and trust\./.test(hasil.penuhen.tebalP.join('|')) && hasil.penuhid.tebalP.some(x => /jasa Gudang PLB/.test(x)), 'penuh: pembuka/penutup belum tebal: ' + hasil.penuhid.tebalP.join(' | '));
  cek(/Sabtu 08:00 – 12:00/.test(t('penuhid')) && /min\. 6 bulan/.test(t('penuhid')) && /2 bulan tarif sewa/.test(t('penuhid')) && /14 hari/.test(t('penuhid')) && /45 hari/.test(t('penuhid')), 'penuh: butir Sabtu/min. masa/deposit/TOP salah');
  cek(/Lampiran: Foto Gudang PLB/.test(t('penuhid')) && /Appendix: PLB Warehouse Photos/.test(t('penuhen')) && /Inventory management \(inbound dan outbound\)/.test(t('penuhid')), 'penuh: lampiran atau layanan Inventory tidak tampil');
  cek(/Lokasi gudang PLB: Kawasan/.test(t('penuhid')) && /PLB warehouse location: Kawasan/.test(t('penuhen')), 'penuh: alamat tidak masuk S&K');
  // sebagian: blok bergeser, butir storage/trucking/overtime hilang, tanpa lampiran
  cek(hasil.sebagianid.hur.join('') === 'ABCD', 'sebagian: huruf blok ' + hasil.sebagianid.hur.join(''));
  cek(hasil.sebagianid.butir === 6 && !/Minimum pemakaian storage|Deposit sewa|Tarif trucking|overtime|Lampiran: Foto/.test(t('sebagianid')), `sebagian: butir ${hasil.sebagianid.butir} (seharusnya 6) atau butir yang mati masih tampil`);
  // minim: hanya A dan C, tanpa DG
  cek(hasil.minimid.hur.join('') === 'AB' && hasil.minimid.butir === 6 && !/Barang berbahaya/.test(t('minimid')), `minim: huruf ${hasil.minimid.hur.join('')}, butir ${hasil.minimid.butir}`);
  // tambah: semua baris tercetak (ID/EN) dan masuk rincian harga; tombol tambah/hapus dan validasi nama bekerja di tiap blok
  cek([...'abcdefgh'].every(k => [1, 2].every(i => ['id', 'en'].every(b => t('tambah' + b).includes(`Extra ${k}${i}`)) && hasil.tambahid.baris.some(x => x.startsWith(`Extra ${k}${i}`)))), 'tambah: ada baris tambahan yang tidak tercetak');
  const f = await p.evaluate(() => { const Q = window.__qt._Q, s = Q.edit.formLini.s, h = []; delete s.x; Object.assign(s.sak || (s.sak = {}), { b: 1, d: 1, e: 1, f: 1, g: 1, h: 1 }); window.__qt.gambar(); const klik = (a, x) => document.querySelector(`[data-fla="${a}"][data-flx="${x}"]`).click();
    for (const k of 'abcdefgh') { klik('g-tambah', k); klik('g-tambah', k); const e = document.querySelector(`[data-fl="x.${k}.1.t"]`); e.value = '12000'; e.dispatchEvent(new Event('input', { bubbles: true })); const v = window.ISLFL.validasi(Q.edit).length; klik('g-hapus', k + '|0'); h.push([s.x[k].length, s.x[k][0].t, v].join()); s.x[k][0].n = 'X'; } return h; });
  cek(f.every(x => x === '1,12000,1'), 'tambah: tombol tambah/hapus atau validasi nama salah: ' + f.join(' | '));
  cek(hasil.v4id.hur.join('') === 'ABCDEFGHIJ' && /Handling gudang/.test(t('v4id')) && /Trucking LCL/.test(t('v4id')) && /Value added/.test(t('v4id')) && /kolom khusus x/i.test(t('v4id')) && /Repacking/.test(t('v4id')) && /H-1/.test(t('v4id')) && /luas area dikunci/.test(t('v4id')) && !/2\.000 m²/.test(t('v4id')), 'v4: blok/S&K salah ' + hasil.v4id.hur.join(''));
  const g = await p.evaluate(() => { const Q = window.__qt._Q; Q.edit = null; window.__qt.baru('c1'); window.ISLFL.terapkanAwal(Q.edit, 'gudang_plb'); const s = () => Q.edit.formLini.s; s().t0 = { bcIn: 5000 }; s().t.bcIn = 5000; window.__qt.gambar();
    const klik = (a, x) => document.querySelector(`[data-fla="${a}"]${x === undefined ? '' : `[data-flx="${x}"]`}`).click(), samar = () => document.querySelector('[data-fl="t.bcIn"]').hasAttribute('data-bawaan'), a = samar();
    const e = document.querySelector('[data-fl="t.bcIn"]'); e.value = '6000'; e.dispatchEvent(new Event('input', { bubbles: true })); const b = samar();
    klik('p-btambah', '1'); const n = s().bk.length; klik('p-geser', 'b|-1'); const u = s().urut.slice(0, 2).join(); klik('p-bhapus', s().bk[0].id); return [s().ver, a, b, n, u, s().bk.length].join(); });
  cek(g === '4,true,false,1,b,a,0', 'v4: tombol blok atau tarif samar salah: ' + g);
  // data lama bermigrasi: harga jual, harga dari modal, S&K tetap tampil
  cek(/1\.100\.000/.test(t('lamaid')) && /400\.000/.test(t('lamaid')) && hasil.lamaid.baris.length >= 3, 'lama: harga data lama tidak bermigrasi: ' + hasil.lamaid.baris.join('; '));
  cek(err.length === 0, 'galat konsol: ' + err.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.error('UJI PLB GAGAL:\n - ' + gagal.join('\n - ')); process.exit(1); }
  console.log('Uji PLB lolos.');
})();
