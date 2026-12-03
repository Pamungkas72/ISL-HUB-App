// Uji: public/js/cocok-kota.js (klien) harus sama dengan normKota/cariKode server (functions/master-rute-vendor.js).
// Jalankan: node tests/asap/uji-cocok-kota.js
const fs = require('fs'), path = require('path');
// modul firebase tidak terpasang di runner asap: cukup tiruan kosong, uji ini hanya memakai fungsi murni
const Module = require('module'), asli = Module._load;
Module._load = function (req, ...r) { if (/^firebase-(functions|admin)/.test(req)) return new Proxy(function () {}, { get: () => new Proxy(function () {}, { get: () => () => ({}), apply: () => ({}) }), apply: (t, s, a) => (typeof a[1] === 'function' ? a[1] : {}) }); return asli.call(this, req, ...r); };
const srv = require('../../functions/master-rute-vendor.js')._uji;
const wil = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'data', 'wilayah-kabkota.json'), 'utf8'));
(async () => {
  const K = await import('../../public/js/cocok-kota.js'), idx = K.indeksKota(wil), daf = wil.map(w => ({ ...w }));
  const peta = { 'cikarang-utara': '32.16' };
  const contoh = ['Kota Semarang', 'Semarang', 'Kab. Bandung', 'Bandung', 'Kota Bandung', 'Jakarta', 'Jakarta Utara', 'Kota Administrasi Jakarta Selatan', 'Jaktim', 'Surabaya', 'SBY', 'Kabupaten Bekasi', 'Bekasi', 'Cikarang Utara', 'Cikarang', 'Tg Priok', 'Kota Surakarta', 'Yogyakarta', 'Jogja', 'Denpasar', '', '   ', 'Kab Semarang', 'Kota Tangsel'];
  let gagal = 0;
  contoh.forEach(t => {
    const a = K.normKota(t), b = srv.normKota(t), ka = K.kodeKota(t, idx, new Map(Object.entries(peta))), kb = srv.cariKode(t, wil, peta, null);
    if (a !== b || ka !== kb) { gagal++; console.log('BEDA', JSON.stringify(t), a, b, ka, kb); }
  });
  const jkt = K.kodeKota('Jakarta', idx, null), semK = K.kodeKota('Kota Semarang', idx, null);
  if (jkt !== null || semK !== '33.74') { gagal++; console.log('GAGAL aturan: Jakarta harus null, Kota Semarang 33.74', jkt, semK); }
  if (gagal) { console.log('GAGAL uji-cocok-kota'); process.exit(1); }
  console.log(`OK uji-cocok-kota (${contoh.length} contoh)`);
})().catch(e => { console.log('GALAT', e.message); process.exit(2); });
