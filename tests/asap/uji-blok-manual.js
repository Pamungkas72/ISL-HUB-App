// Uji blok tambahan manual: mengikuti gaya blok template (huruf lanjutan, kartu) di Distribusi, Depo, Trailer, Open Yard (15 Des 2026)
// Uji formulir Trucking Distribusi (UI spreadsheet, desain B): tab tipe body, grid, panel baris, pengaturan unit, isi cepat, tarif minimum.
// Berjalan lokal: NODE_PATH=<folder node_modules berisi playwright> node tests/asap/uji-distribusi.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = path.join(__dirname, '..', '..', 'public') + path.sep;
const gagal = [];
const cek = (k, m) => { if (!k) gagal.push(m); };

async function siapkan(browser) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const err = []; p.on('pageerror', e => err.push(e.message));
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${['style', 'master-rate', 'app', 'tambahan'].map(f => fs.readFileSync(R + 'css/' + f + '.css', 'utf8')).join('')}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
  await p.evaluate(() => {
    const profil = { uid: 'u', email: 'm@isl.test', peran: 'master', status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => {};
    window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: 'master', hariIni: () => '2026-11-05', tulis: async (k, v) => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {} };
    const t = (v, m, k) => ({ liniBisnisId: 'distribusi_kecil', vendorId: v, layananNama: 'Distribusi', dimensi: { tujuan: 'z-cik', kendaraan: k }, modal: m, aktif: true });
    window.__islMR = { tarif: [t('v1', 500000, 'CDE'), t('v2', 520000, 'CDE')], vendor: [{ id: 'v1', nama: 'Vendor Satu' }, { id: 'v2', nama: 'Vendor Dua' }], lini: [{ id: 'distribusi_kecil', nama: 'Trucking Distribusi' }], satuan: [], ref: { zona: [{ id: 'z-cik', nama: 'Cikarang' }] }, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Sinar Makmur Abadi', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jakarta' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
  });
  for (const f of ['js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(400);
  return { p, err };
}

(async () => {
  const browser = await chromium.launch();
  const { p, err } = await siapkan(browser);
  const jalan = (k, en) => p.evaluate(async ({ k, en }) => {
    window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, k); e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.judul = 'Penawaran'; e.berlakuSampai = '2026-12-31'; if (en) e.bahasa = 'en';
    const s = e.formLini.s;
    if (k === 'distribusi_kecil') s.bodies.boxdry.rows = [{ id: 'r1', tujuan: 'Cikarang', h: { CDE: 450000 }, service: 'Reguler' }];
    if (k === 'trucking_trailer') { s.rows['0'] = [{ g: 'x', rute: 'Cikarang', h20: 2300000, h40: 2400000, bnt: '', hd: 'tronton', ket: '' }]; s.off = {}; }
    if (k === 'open_yard') { s.spek.nama = 'Open Yard Cikarang 1'; s.rows[0].jual = 45000; s.luasSewa = '5000'; }
    s.blokX = [{ id: 'b1', judul: 'Toeslag', rows: [{ id: 'x1', n: 'Toeslag Jawa Tengah', satuan: 'per ritase', qty: 2, jual: 150000, ket: 'Di luar tarif dasar' }] }, { id: 'b2', judul: 'Lain-lain', rows: [{ id: 'x3', n: 'Biaya parkir', satuan: '', qty: 1, jual: 25000, ket: '' }] }];
    const m = window.__qt._R.bangunModel(e, null), h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 }); await window.__qt._tungguGambar(h.host);
    const caps = [...h.host.querySelectorAll('table.isl-fl')].filter(t => /Toeslag|Lain-lain/.test((t.querySelector('caption') || {}).textContent || '')).map(t => ({ cap: t.querySelector('caption').textContent, bd: (t.querySelector('caption .bd, caption i') || {}).textContent || '', kartu: t.classList.contains('isl-kartu'), th: [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()), td: [...t.querySelectorAll('tbody td')].map(x => x.textContent.trim()).join('|') }));
    h.host.remove(); return caps;
  }, { k, en });
  const t = async (k, huruf) => { const c = await jalan(k, false), j = JSON.stringify(c); cek(c.length === 2, `${k}: dua blok manual harus tampil: ${j}`); if (c.length === 2) { cek(c[0].bd === huruf[0] && c[1].bd === huruf[1], `${k}: lencana huruf ${huruf.join(',')}: ${j}`); cek(c[0].kartu && c[0].th.join() === 'Layanan,Qty,Tarif', `${k}: gaya kartu dan kolom ringkas: ${j}`); cek(/Toeslag Jawa Tengah/.test(c[0].td) && /per ritase/.test(c[0].td) && /Di luar tarif dasar/.test(c[0].td) && /150\.000/.test(c[0].td), `${k}: isi data blok tidak boleh berubah: ${j}`); } };
  await t('distribusi_kecil', ['', '']); // Distribusi bergaya dz, tanpa lencana huruf; Trailer kartu berhuruf lanjutan
  await t('depo', ['E', 'F']); await t('trucking_trailer', ['B', 'C']);
  const oy = await jalan('open_yard', false); cek(oy.length === 2 && oy[0].kartu && oy[0].bd === '', 'open_yard: kartu tanpa huruf (template tanpa huruf): ' + JSON.stringify(oy));
  const en = await jalan('distribusi_kecil', true); cek(en.length === 2 && en[0].th.join() === 'Service,Qty,Rate', 'English: judul kolom blok manual: ' + JSON.stringify(en));
  cek(err.length === 0, 'galat halaman: ' + err.join(' | '));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n- ' + gagal.join('\n- ')); process.exit(1); } console.log('uji-blok-manual: lolos');
})();
