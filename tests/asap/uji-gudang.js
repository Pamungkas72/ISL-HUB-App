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
  penuh: { ...dasar, tipe: 'cold', cool: true, room: true, bundel: true, minon: true, rmin: '6', dep: true, dm: 'min', pecah: true, hand: 'rton', kecil: true, wsat: 'karton', foto: [1, 2, 3, 4, 5, 6].map(i => ({ src: FOTO, judul: 'Foto ' + i, ket: 'Area ' + i })) },
  dry: { ...dasar, tipe: 'dry', rak: 'floor', hand: 'pallet', foto: [] },
  kecil: { ...dasar, tipe: 'cold', cool: false, room: false, minon: true, dep: false, foto: [1, 2].map(i => ({ src: FOTO, judul: 'Foto ' + i, ket: '' })) },
  tambah: { ...dasar, tipe: 'cold', cool: true, room: true, foto: [], x: { cold: [1, 2, 3, 4].map(i => ({ n: 'Blast ' + i, k: '−40 °C', p: i % 2 ? 'Harian' : 'Bulanan', t: 90000 + i })), dry: [{ n: 'Mezzanine', p: 'Harian', t: 7000 }], hand: [1, 2, 3, 4].map(i => ({ n: 'Cross dock ' + i, k: '', u: 'per ton', t: 40000 + i })), va: [1, 2, 3, 4].map(i => ({ n: 'Stamping ' + i, k: '', u: 'per pcs', t: 2000 + i })) } },
  perroom: { ...dasar, tipe: 'cold', cool: true, room: false, foto: [], t: { cool: 35000000, chill: 41000000, frozen: 65000000 }, un: { cool: 'per room', chill: 'per room', frozen: 'per room' }, per: { cool: 'Bulanan', chill: 'Bulanan', frozen: 'Bulanan' }, x: { cold: [{ n: 'Chill room B', k: '0 – 8 °C', p: 'Bulanan', u: 'per room', t: 85000000 }] } },
  campur: { ...dasar, tipe: 'cold', cool: true, room: false, foto: [], un: { cool: 'per room' } },
  bebas: { ...dasar, tipe: 'cold', room: true, bundel: false, minon: false, dep: true, dm: 'bebas', depNom: 100000000, foto: [] }
};

async function render(p, nama, bhs) {
  return p.evaluate(async ({ s, bhs }) => {
    const Q = window.__qt._Q; Q.edit = null; Q.view = 'list'; window.__qt.gambar(); window.__qt.baru('c1'); window.ISLFL.terapkanAwal(Q.edit, 'gudang');
    Object.assign(Q.edit.formLini.s, JSON.parse(JSON.stringify(s)));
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
    if (b === 'en') { const sisa = [...new Set(r.teks.split('\n').map(x => x.trim()).filter(x => x && ID.test(x) && !/Gudang Marunda|Kawasan|Jakarta|Foto \d|Area \d|Tanjung Priok/.test(x)))]; cek(sisa.length === 0, `[${k}/en] teks Indonesia tersisa: ${sisa.slice(0, 5).join(' | ')}`); }
    if (folder) { await p.setViewportSize({ width: 900, height: 1200 }); const hal = await p.$$('.uji-hal'); for (let i = 0; i < hal.length; i++) await hal[i].screenshot({ path: `${folder}/gudang-${k}-${b}-${i + 1}.png` }); }
  }
  const t = x => hasil[x].teks;
  // penuh: semua fitur tampil
  cek(/Cool room/.test(t('penuhid')) && /Frozen · sewa 1 room/.test(t('penuhid')) && /MIN\. 6 BULAN/i.test(t('penuhid')) && /Include handling/.test(t('penuhid')), 'penuh: baris Cool room, sewa 1 room, chip minimum, atau Include handling tidak tampil');
  cek(/Handling out/.test(t('penuhid')) && /per revenue ton/.test(t('penuhid')) && /per karton/.test(t('penuhid')) && /Kitting/.test(t('penuhid')), 'penuh: handling pisah, revenue ton, wrapping karton, atau paket kecil tidak tampil');
  cek(/Deposit sewa 1 room sebesar nilai minimum masa sewa \(6 bulan × Rp 48\.000\.000 = Rp 288\.000\.000\)/.test(t('penuhid')), 'penuh: deposit default = tarif x minimum masa salah');
  cek(/Lampiran: Foto Gudang/.test(t('penuhid')) && hasil.penuhid.n >= 3, 'penuh: lampiran foto tidak ada');
  cek(/Min\. 6 months/i.test(t('penuhen')) && /Appendix: Warehouse Photos/.test(t('penuhen')) && /1-room rental deposit equal to the minimum rental period \(6 months × Rp 48\.000\.000 = Rp 288\.000\.000\)/.test(t('penuhen')), 'penuh: English minimum/lampiran/deposit salah');
  // dry: tanpa suhu, tanpa room, tanpa minimum masa, tanpa lampiran
  cek(!/Suhu ruang|sewa 1 room|Minimum masa pemakaian|Lampiran/.test(t('dryid')) && /Non-racking/.test(t('dryid')) && /tertinggi/.test(t('dryid')), 'dry: masih memuat butir Cold atau tidak memuat Non-racking');
  // kecil: tanpa room, tanpa Cool room, 2 foto, tanpa paket kecil
  cek(!/Cool room|Sewa 1 room dikenakan|Packaging/.test(t('kecilid')) && /Lampiran: Foto Gudang/.test(t('kecilid')), 'kecil: Cool room/sewa room/paket kecil muncul atau lampiran hilang');
  // bebas: tanpa minimum, tanpa bundling, deposit nominal bebas
  cek(/TANPA MINIMUM/i.test(t('bebasid')) && !/Include handling/.test(t('bebasid')) && /sebesar Rp 100\.000\.000 sesuai kesepakatan kontrak/.test(t('bebasid')) && !/sewa 1 room (dengan|\d)/.test(t('bebasid')), 'bebas: saklar minimum/bundling/deposit salah: ' + (t('bebasid').match(/Minimum masa[^\n]*/) || [''])[0]);
  // satuan per room: tampil di semua varian; S&K mengikuti satuan yang dipakai
  cek((t('perroomid').match(/per room/g) || []).length >= 5 && !/per pallet \/ ton/.test(t('perroomid')) && /Storage ditagih per room sesuai periode bulanan/.test(t('perroomid')) && /Storage is charged per room, per monthly period/.test(t('perroomen')), 'perroom: satuan atau S&K per room salah');
  cek(/per pallet \/ ton \/ CBM/.test(t('campurid')) && /nilai aktual tertinggi/.test(t('campurid')) && /Varian dengan satuan per room/.test(t('campurid')) && /Variants priced per room/.test(t('campuren')), 'campur: satuan campuran atau S&K salah');
  // baris tambahan: tercetak semua, varian Dry tidak bocor ke Cold, tombol tambah/hapus di formulir bekerja
  cek([1, 2, 3, 4].every(i => ['Blast ', 'Cross dock ', 'Stamping '].every(n => t('tambahid').includes(n + i) && t('tambahen').includes(n + i))) && !/Mezzanine/.test(t('tambahid')), 'tambah: baris tambahan tidak tercetak atau varian Dry bocor');
  const f = await p.evaluate(() => { const Q = window.__qt._Q, s = Q.edit.formLini.s; delete s.x; window.__qt.gambar(); const klik = (a, x) => document.querySelector(`[data-fla="${a}"][data-flx="${x}"]`).click(), h = [];
    for (const k of ['cold', 'hand', 'va']) { klik('g-tambah', k); klik('g-tambah', k); const e = document.querySelector(`[data-fl="x.${k}.1.t"]`); e.value = '12000'; e.dispatchEvent(new Event('input', { bubbles: true })); const v = window.ISLFL.validasi(Q.edit).length; klik('g-hapus', k + '|0'); h.push([s.x[k].length, s.x[k][0].t, v].join()); s.x[k][0].n = 'X'; } return h; });
  cek(f.every(x => x === '1,12000,1'), 'tambah: tombol tambah/hapus atau validasi nama salah: ' + f.join(' | '));
  cek(err.length === 0, 'galat konsol: ' + err.slice(0, 3).join(' | '));
  await browser.close();
  if (gagal.length) { console.error('UJI GUDANG GAGAL:\n - ' + gagal.join('\n - ')); process.exit(1); }
  console.log('Uji Gudang lolos.');
})();
