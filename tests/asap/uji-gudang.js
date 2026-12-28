// Berjalan lokal: NODE_PATH=<folder node_modules berisi playwright> node tests/asap/uji-gudang.js [--foto=<folder tangkapan>]
// Uji quotation Gudang (Cold/Dry): tabel baris kartu, S&K dinamis per saklar, lampiran foto, English penuh, tanpa luapan halaman.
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
const T = { cool: 22000, chill: 30000, frozen: 650000, room: 48000000, rack: 8000, floor: 6500, hGab: 65000, hIn: 35000, hOut: 35000, label: 1500, wrap: 15000, pack: 4500, pick: 3000, kit: 2500 };
const dasar = { spek: { nama: 'Gudang Marunda', alamat: 'Kawasan Pergudangan Marunda Center, Blok B No. 12, Cilincing', kota: 'Jakarta Utara' }, t: T };
const SKENARIO = {
  penuh: { ...dasar, tipe: 'cold', cool: true, room: true, bundel: true, rmin: '6', dep: true, dm: 'min', pecah: true, hsat: 'revenue ton', kecil: true, un: { wrap: 'karton', label: 'drum' }, luas: '80 m² · ±40 pallet', konsep: 'Dedicated', kunci: '1 room', masa: '12 bulan', cat: { chill: 'Hanya berlaku di gudang HLC' }, min: { chill: '5' }, foto: [1, 2, 3, 4, 5, 6].map(i => ({ src: FOTO, judul: 'Foto ' + i, ket: 'Area ' + i })) },
  dry: { ...dasar, tipe: 'dry', room: true, bundel: false, nm: { room: 'Sewa Gudang G' }, un: { floor: 'CBM' }, per: { floor: 'bulan' }, cash: true, foto: [] },
  kecil: { ...dasar, tipe: 'cold', cool: false, room: false, dep: false, denda: false, foto: [1, 2].map(i => ({ src: FOTO, judul: 'Foto ' + i, ket: '' })) },
  tambah: { ...dasar, tipe: 'cold', cool: true, room: true, foto: [], x: { cold: [1, 2, 3, 4].map(i => ({ n: 'Blast ' + i, k: '−40 °C', p: i % 2 ? 'hari' : 'bulan', u: 'pallet', t: 90000 + i })), dry: [{ n: 'Mezzanine', p: 'hari', t: 7000 }], hand: [1, 2, 3, 4].map(i => ({ n: 'Cross dock ' + i, k: '', u: 'per ton', t: 40000 + i })), va: [1, 2, 3, 4].map(i => ({ n: 'Stamping ' + i, k: '', u: 'per pcs', t: 2000 + i })) } },
  bebas: { ...dasar, tipe: 'cold', room: true, bundel: false, rmin: '', dep: true, dm: 'bebas', depNom: 100000000, foto: [] },
  lama: { ...dasar, tipe: 'cold', room: true, min: null, hand: 'rton', wsat: 'karton', rp: 10, rl: 8, rpal: 40, minon: true, rmin: '3', masa: '12 bulan', nt: { chill: 'Catatan lama' }, foto: [] }
};

async function render(p, nama, bhs) {
  return p.evaluate(async ({ s, bhs }) => {
    const Q = window.__qt._Q; Q.edit = null; Q.view = 'list'; window.__qt.gambar(); window.__qt.baru('c1'); window.ISLFL.terapkanAwal(Q.edit, 'gudang');
    Object.assign(Q.edit.formLini.s, JSON.parse(JSON.stringify(s)));
    if (s.min === null) delete Q.edit.formLini.s.min;
    Q.edit.customerNama = 'PT Uji'; Q.edit.judul = 'Test'; Q.edit.bahasa = bhs;
    const o = await window.__qt._renderDok(window.__qt._R.bangunModel(Q.edit, null), {}, { densitas: 0 });
    const tinggi = o.pages.map(pg => { const b = pg.querySelector('.isl-body'); return b ? Math.round(b.scrollHeight - b.clientHeight) : 0; });
    document.querySelectorAll('.uji-hal').forEach(x => x.remove());
    o.pages.forEach(pg => { pg.classList.add('uji-hal'); document.body.appendChild(pg); });
    return { n: o.pages.length, teks: o.pages.map(pg => pg.innerText).join('\n'), luap: tinggi, validasi: window.ISLFL.validasi(Q.edit) };
  }, { s: SKENARIO[nama], bhs });
}

(async () => {
  const browser = await chromium.launch();
  const { p, err } = await siapkan(browser, 'master', null);
  const folder = (process.argv.find(a => a.startsWith('--foto=')) || '').slice(7);
  const ID = /\b(yang|dan|atau|untuk|dengan|harian|bulanan|tarif|biaya|sewa|layanan|keterangan|satuan|kontainer|syarat|ketentuan|dikenakan|sudah|belum|tidak|harga|sesuai|tambahan|penawaran|dari|hari|bulan|luas|jumlah|dihitung|wajib|gudang|penyimpanan|bongkar|pengambilan)\b/i;
  const hasil = {};
  for (const k of Object.keys(SKENARIO)) for (const b of ['id', 'en']) {
    const r = hasil[k + b] = await render(p, k, b);
    cek(r.luap.every(x => x <= 1), `[${k}/${b}] isi melewati batas halaman: ${r.luap}`);
    cek(r.validasi.length === 0, `[${k}/${b}] validasi: ${r.validasi}`);
    if (b === 'en') { const sisa = [...new Set(r.teks.split('\n').map(x => x.trim()).filter(x => x && ID.test(x) && !/Gudang Marunda|Kawasan|Jakarta|Foto \d|Area \d|Tanjung Priok|gudang HLC|Sewa Gudang G/.test(x)))]; cek(sisa.length === 0, `[${k}/en] teks Indonesia tersisa: ${sisa.slice(0, 5).join(' | ')}`); }
    if (folder) { await p.setViewportSize({ width: 900, height: 1200 }); const hal = await p.$$('.uji-hal'); for (let i = 0; i < hal.length; i++) await hal[i].screenshot({ path: `${folder}/gudang-${k}-${b}-${i + 1}.png` }); }
  }
  const t = x => hasil[x].teks, ada = (x, ...re) => re.forEach(r => cek(r.test(t(x)), `${x}: tidak ada ${r}`)), tak = (x, ...re) => re.forEach(r => cek(!r.test(t(x)), `${x}: seharusnya tidak ada ${r}`));
  // penuh: baris berwarna, minimum, catatan, konsep, S&K lengkap, TOP 14
  ada('penuhid', /Cool room/, /Sewa 1 room Frozen/, /MINIMUM 6 BULAN · TERMASUK HANDLING/i, /MINIMUM 5 PALLET/i, /Hanya berlaku di gudang HLC/, /Handling out/, /per revenue ton/, /per karton/, /per drum/, /Kitting/, /Dedicated · 1 room/, /minimum 12 bulan/, /Pembayaran TOP 14 hari/, /2% per bulan/, /Khusus sewa per satuan/, /Sewa 1 room dikenakan/, /Khusus sewa ruangan/,
    /Deposit sewa 1 room sebesar nilai minimum masa sewa \(6 bulan × Rp 48\.000\.000 = Rp 288\.000\.000\)/, /Lampiran: Foto Gudang/);
  tak('penuhid', /lanjutan\)\s*\n\s*\d+\./i, /sudah mencakup in dan out/);
  ada('penuhen', /MINIMUM 6 MONTHS · INCLUDES HANDLING/i, /Appendix: Warehouse Photos/, /Payment terms: 14 days/, /minimum 12 months/);
  // dry: sewa gudang bisa diberi nama, rack dan floor sekaligus, cash
  ada('dryid', /Racking/, /Floor stack/, /Sewa Gudang G/, /per CBM · per bulan/, /Pembayaran cash/, /Sewa gudang atau blok dikenakan/, /wajib dikonfirmasi/);
  tak('dryid', /Suhu ruang|sewa 1 room|TOP|Lampiran/i);
  // kecil: tanpa room, minimum, denda; hanya butir per satuan
  ada('kecilid', /Khusus sewa per satuan/, /Lampiran: Foto Gudang/); tak('kecilid', /Cool room|Sewa 1 room|Khusus sewa ruangan|denda|Packaging/);
  tak('bebasid', /MINIMUM \d/i, /Include|TERMASUK HANDLING/); ada('bebasid', /sebesar Rp 100\.000\.000 sesuai kesepakatan kontrak/);
  // draf lama: satuan, luas, dan catatan lama terbawa
  ada('lamaid', /per revenue ton/, /per karton/, /80 m² · ±40 pallet/, /Catatan lama/);
  // baris tambahan: tercetak semua, varian Dry tidak bocor ke Cold, tombol tambah/hapus di formulir bekerja
  cek([1, 2, 3, 4].every(i => ['Blast ', 'Cross dock ', 'Stamping '].every(n => t('tambahid').includes(n + i) && t('tambahen').includes(n + i))) && !/Mezzanine/.test(t('tambahid')), 'tambah: baris tambahan tidak tercetak atau varian Dry bocor');
  const f = await p.evaluate(() => { const Q = window.__qt._Q, s = Q.edit.formLini.s; delete s.x; window.__qt.gambar(); const klik = (a, x) => document.querySelector(`[data-fla="${a}"][data-flx="${x}"]`).click(), h = [];
    for (const k of ['cold', 'hand', 'va']) { klik('g-tambah', k); klik('g-tambah', k); const e = document.querySelector(`[data-fl="x.${k}.1.t"]`); e.value = '12000'; e.dispatchEvent(new Event('input', { bubbles: true })); const v = window.ISLFL.validasi(Q.edit).length; klik('g-hapus', k + '|0'); h.push([s.x[k].length, s.x[k][0].t, v].join()); s.x[k][0].n = 'X'; } return h; });
  cek(f.every(x => x === '1,12000,1'), 'tambah: tombol tambah/hapus atau validasi nama salah: ' + f.join(' | '));
  // kolom tambahan blok baru: maks. 2, judul bisa diganti, kolom kosong tidak dicetak
  const k = await p.evaluate(async () => { const Q = window.__qt._Q, s = Q.edit.formLini.s; s.blokX = []; window.__qt.gambar(); const q = x => document.querySelector(x), klik = a => q(`[data-fla="${a}"]`) && q(`[data-fla="${a}"]`).click(), ketik = (f, v) => { const e = q(`[data-fl="${f}"]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    klik('bx-tambah-blok'); klik('bx-kol'); klik('bx-kol'); const penuh = !q('[data-fla="bx-kol"]'), [a] = s.blokX[0].kol;
    ketik('blokX.0.kol.0.h', 'Rute'); ketik('blokX.0.kol.1.h', 'Kosong'); ketik('blokX.0.hd.t', 'Ongkos'); ketik('blokX.0.rows.0.n', 'Cakung'); ketik(`blokX.0.rows.0.x.${a.id}`, 'Priok'); ketik('blokX.0.rows.0.jual', '1000');
    const d = window.ISLFL.dok(Q.edit).blok.pop(); return { penuh, h: d.kolom.map(c => c.h).join(), c: d.baris[0].c.length }; });
  cek(k.penuh && k.h === 'Layanan,Rute,Qty,Ongkos' && k.c === 4, 'kolom tambahan salah: ' + JSON.stringify(k));
  cek(err.length === 0, 'galat konsol: ' + err.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.error('UJI GUDANG GAGAL:\n - ' + gagal.join('\n - ')); process.exit(1); }
  console.log('Uji Gudang lolos.');
})();
