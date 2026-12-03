// Uji rekomendasi harga jual gabungan (tertinggi dari Master Rute, Master Rate, Aktual vendor): Daftar harga, mr_harga_jual untuk sales, form quotation, form Tambah tarif.
// Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-rekom.js [hp|desktop]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const HS = require('../../public/js/harga-standar.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const wil = JSON.parse(require('fs').readFileSync(PUBLIK + 'data/wilayah-kabkota.json', 'utf8'));
const KODE = wil.find(w => w.nama === 'Kota Semarang').kode, kk = k => k.replace(/\./g, '_'), hariIni = new Date().toISOString().slice(0, 10), lama = '2023-01-15';
const dasar = { ...awal,
  profil_fasilitas: { pf1: { nama: 'Depo Cikarang', jenis: 'depo', status: 'tersedia', koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, fotos: [], lampiran: [], fasilitas: {} } },
  uj_pengaturan: { umum: { solar: 6800, rasio: {}, insentifArmada: { cdd: 200000 }, komponen: [{ nama: 'Mel', satuan: 'rit', nilai: 100000 }, { nama: 'Makan', satuan: 'hari', nilai: 75000 }], dicekSolar: hariIni, dicekKapal: hariIni } } };
// tarif Master Rate Distribusi CDD Depo Cikarang -> Kota Semarang (modal 2.000.000; markup Distribusi 10%) + tarif unit tak terbaca yang harus diabaikan
const tarifRate = (a) => { a.distribusi_kecil_lokasi = { depo_cikarang: { namaLokasi: 'Depo Cikarang' }, kota_semarang: { namaLokasi: 'Kota Semarang' } };
  const t = { liniBisnisId: 'distribusi_kecil', vendorId: 'v2', lokasiId: null, layanan: 'trucking_cdd', layananNama: 'Trucking CDD', dimensi: { asal: 'depo_cikarang', tujuan: 'kota_semarang' }, satuanKode: 'per_trip', mataUang: 'IDR', nilaiAsing: null, aktif: true, hargaMin: 2420000, kunci: 'tr1' };
  a.master_tarif = { ...a.master_tarif, tr1: t, tr2: { ...t, layanan: 'trucking_x', layananNama: 'Trucking Khusus', kunci: 'tr2', hargaMin: 9900000 } }; a.master_modal = { ...a.master_modal, tr1: { modal: 2000000 }, tr2: { modal: 9000000 } }; return t; };
const aktual = (cost, extra = {}) => ({ jobId: 'j' + cost, vendor: 'CV X', vendorNorm: 'x', asalTeks: 'Depo Cikarang', tujuanTeks: 'Kota Semarang', asalKode: '32.16', tujuanKode: KODE, unit: 'cdd', cost, tgl: hariIni, status: 'ok', divisi: 'distribusi', bayar: 'cash', ...extra });
const skenario = {
  rute: () => ({ ...dasar }),
  rate: () => { const a = { ...dasar }; tarifRate(a); return a; }, // B = 2.200.000
  aktual: () => { const a = { ...dasar }; const t = tarifRate(a); a.harga_standar = { s: { lini: 'distribusi_kecil', kunci: HS.kunci(t), harga: 2100000, diubahOleh: 'Ega', diubahPada: '2026-12-01' } };
    for (let i = 0; i < 50; i++) { a.master_tarif = { ...a.master_tarif, ['tx' + i]: { ...a.master_tarif.tr1, layananNama: 'Trucking CDD ' + i, layanan: 'trucking_cdd_' + i, kunci: 'tx' + i } }; a.master_modal = { ...a.master_modal, ['tx' + i]: { modal: 1000000 } }; } // beban untuk cek kecepatan
    a.mr_tarif_vendor = { a1: aktual(2100000), a2: aktual(2000000), a3: aktual(5000000, { tgl: lama }), a4: aktual(6000000, { status: 'dikecualikan' }), a5: aktual(7000000, { unit: 'fu' }) }; return a; }, // B = standar 2.100.000, C = 2.310.000
  manual: () => { const a = skenario.aktual(); a.mr_harga = { ['pf1__' + KODE + '__cdd']: { asalId: 'pf1', asalNama: 'Depo Cikarang', kode: KODE, kota: 'Kota Semarang', armada: 'cdd', harga: 2500000, diubahOleh: 'Ega', diubahPada: '2026-12-01T00:00:00Z' } }; return a; },
  manualRendah: () => { const a = skenario.aktual(); a.mr_harga = { ['pf1__' + KODE + '__cdd']: { asalId: 'pf1', asalNama: 'Depo Cikarang', kode: KODE, kota: 'Kota Semarang', armada: 'cdd', harga: 1900000, diubahOleh: 'Ega', diubahPada: '2026-12-01T00:00:00Z' } }; return a; },
};
const baru = async (browser, email, awalData) => {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message));
  await pasang(p, PUBLIK, { email, awal: awalData });
  await p.addInitScript(() => { window.__FN = { hitungJarakMR: d => ({ hasil: d.tujuan.map(t => ({ kode: t.kode, jarakKm: 425, tolPerGol: { I: 100000 }, tolPerArmada: { bv: 100000, cde: 100000, cdd: 150000, fu: 150000, tr: 200000, te: 250000, tt: 250000 }, sumberTol: 'tabel', tolPerkiraan: false, penyeberangan: [], sumber: 'google' })) }) }; });
  return { p, err };
};
const daftar = async (p) => {
  const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500);
  await klik('[data-aksi="tab"][data-v="uj"]'); await p.waitForTimeout(1500); await klik('[data-aksi="uj-sub"][data-v="harga"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const i = document.querySelector('input[data-mrh="zona"][data-v="Jawa Tengah & DIY"]'); if (i && !i.checked) i.click(); }); await p.waitForTimeout(2500);
  await p.fill('input[data-mrh="cari"]', 'Kota Semarang'); await p.waitForTimeout(3000); return klik;
};
const baca = (p) => p.evaluate(({ kode }) => { const i = document.querySelector(`input[data-mrh-h="${kode}|cdd"]`), b = document.querySelector(`button.mrh-src[data-v="${kode}|cdd"]`); return i && b ? { v: i.value, src: b.textContent.trim(), title: b.title } : null; }, { kode: KODE });
const jualDoc = (p) => p.evaluate(k => ((Object.values((window.__FS || {}).mr_harga_jual || {})[0] || {}).h || {})[k], kk(KODE));
(async () => {
  const browser = await chromium.launch(), hasil = {};
  const target = { rute: [2015000, 'Master Rute'], rate: [2200000, 'Master Rate'], aktual: [2310000, 'Aktual vendor'], manual: [2500000, 'Manual'], manualRendah: [2310000, 'Aktual vendor'] };
  for (const [nm, [nilai, label]] of Object.entries(target)) {
    const M = await baru(browser, 'codcodan1@gmail.com', skenario[nm]()), p = M.p, klik = await daftar(p);
    const r = await baca(p); hasil[nm] = r;
    cek(r && r.v === nilai.toLocaleString('id-ID'), `${nm}: harga harus ${nilai}, dapat ${JSON.stringify(r)}`);
    cek(r && r.src === label, `${nm}: label sumber harus ${label}, dapat ${r && r.src}`);
    if (nm !== 'rute') cek(r && /(Master Rute|Manual): Rp/.test(r.title) && /Master Rate: /.test(r.title) && /Aktual vendor: /.test(r.title) && /\(dipakai\)/.test(r.title), `${nm}: tooltip 3 kandidat salah: ${r && r.title}`);
    if (nm === 'aktual') { // kecepatan: 514 kab/kota x 7 unit dengan ~50 tarif harus < 1,5 detik
      const ms = await p.evaluate(async () => { const w = await (await fetch('data/wilayah-kabkota.json')).json(), t0 = performance.now(); for (const x of w) for (const u of ['bv', 'cde', 'cdd', 'fu', 'tr', 'te', 'tt']) window.ISLMasterRute.rekomendasiForm({ asal: 'Depo Cikarang', tujuan: x.nama, unit: u, lini: 'distribusi_kecil', modal: 0 }); return performance.now() - t0; });
      cek(ms < 1500, `kecepatan rekomendasi 514x7 harus < 1500 ms, dapat ${Math.round(ms)} ms`);
    }
    const j = await jualDoc(p); cek(j && j.cdd === nilai && j.t > 0, `${nm}: mr_harga_jual harus menyimpan pemenang ${nilai}: ${JSON.stringify(j)}`);
    if (nm === 'aktual' || nm === 'manual') {
      await klik(`button.mrh-src[data-v="${KODE}|cdd"]`); await p.waitForTimeout(500);
      const pop = await p.evaluate(() => ({ n: document.querySelectorAll('.mrh-rkbox .mrh-rk').length, menang: (document.querySelector('.mrh-rk.is-menang b') || {}).textContent, std: /harga standar Master Rate/.test(document.body.textContent), luap: document.documentElement.scrollWidth > innerWidth + 1, bobot: getComputedStyle(document.querySelector('.mrh-rk.is-menang')).fontWeight }));
      cek(pop.n === 3 && pop.menang === label, `${nm}: popover harus 3 baris, pemenang ${label}: ${JSON.stringify(pop)}`); cek(pop.luap === false, `${nm}: overflow horizontal`); cek(+pop.bobot >= 600, `${nm}: pemenang harus tebal`);
      if (nm === 'aktual') cek(pop.std, 'aktual: Master Rate harus memakai harga standar (menang atas otomatis)');
    }
    if (nm === 'aktual') {
      // Buat quotation + quotation Distribusi memakai pemenang, label sumber di title (master)
      await p.evaluate(() => { window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); e.customerNama = 'PT Uji'; e.customerId = 'c1'; e.judul = 'Uji'; window.__qt.gambar(); });
      await p.evaluate(() => { location.hash = '#quotation'; }); await p.waitForTimeout(1500);
      await p.evaluate(() => { window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); e.customerNama = 'PT Uji'; e.customerId = 'c1'; e.judul = 'Uji'; const r = e.formLini.s.bodies.boxdry.rows[0]; r.asal = 'Depo Cikarang'; r.tujuan = 'Kota Semarang'; window.__qt.gambar(); }); await p.waitForTimeout(1500);
      const q = await p.evaluate(() => [...document.querySelectorAll('.fl-dsb__r .fl-dsb__c input.fl-n')].map(i => ({ ph: i.placeholder, t: i.title })));
      cek(q.some(x => x.ph === '2.310.000' && /Saran harga: Aktual vendor/.test(x.t)), 'quotation master: saran 2.310.000 dengan label Aktual vendor di title: ' + JSON.stringify(q).slice(0, 300));
      hasil.jualAktual = await p.evaluate(() => JSON.parse(JSON.stringify(Object.values(window.__FS.mr_harga_jual)[0])));
    }
    if (nm === 'rate') {
      // form Tambah tarif: kotak rekomendasi 3 kandidat + Pakai mengisi harga jual referensi (modal yang diisi ikut dihitung)
      await klik('[data-aksi="tab"][data-v="tarif"]'); await p.waitForTimeout(800); await klik('.fab--tarif, [data-aksi="tambah"]'); await p.waitForTimeout(600);
      await p.selectOption('#t-lini', 'distribusi_kecil'); await klik('[data-sumber="internal"]'); await klik('#t-lanjut'); await p.waitForTimeout(300);
      const isi = (id, v) => p.evaluate(({ id, v }) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, { id, v });
      await isi('t-nama', 'Trucking CDD Baru'); await isi('t-asal', 'Depo Cikarang'); await isi('t-tujuan', 'Kota Semarang'); await klik('#t-lanjut'); await p.waitForTimeout(300);
      await isi('t-modal', '2.100.000'); await p.waitForTimeout(1500);
      const f = await p.evaluate(() => ({ rows: document.querySelectorAll('#t-rek .mrh-rk').length, win: (document.querySelector('#t-rek .mrh-rk.is-menang b') || {}).textContent, btn: (document.getElementById('t-pakai') || {}).textContent }));
      cek(f.rows === 3 && f.win === 'Master Rate' && /Rp2\.310\.000|Rp 2\.310\.000/.test(f.btn || ''), 'form Tambah tarif: 3 kandidat, pemenang Master Rate (modal 2.100.000 x 1,1 = 2.310.000): ' + JSON.stringify(f));
      await klik('#t-pakai'); await p.waitForTimeout(300);
      cek(await p.evaluate(() => (document.getElementById('t-hjr') || {}).value) === '2.310.000', 'tombol Pakai tidak mengisi harga jual referensi');
      cek(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'overflow horizontal di form Tambah tarif');
      // unit tak terbaca: tanpa kotak (perilaku lama)
      await klik('#t-kembali'); await isi('t-nama', 'Trucking Baru'); await klik('#t-lanjut'); await p.waitForTimeout(800);
      cek(await p.evaluate(() => document.querySelectorAll('#t-rek .mrh-rk').length) === 0, 'tanpa tipe unit pada nama, kotak rekomendasi tidak boleh muncul');
    }
    cek(!M.err.length, `${nm}: galat halaman ${M.err.join('|').slice(0, 200)}`); await p.context().close();
  }
  // sales: hanya angka pemenang lewat mr_harga_jual, tanpa kandidat/biaya/label
  const jd = hasil.jualAktual, dataSales = { ...awal, profil_fasilitas: dasar.profil_fasilitas, mr_harga_jual: { depo_cikarang: jd }, pengguna: { ...awal.pengguna, 'u-sales': { email: 'sales@isl.test', nama: 'Sales', peran: 'sales', status: 'aktif' } } };
  const S = await baru(browser, 'sales@isl.test', dataSales), q = S.p;
  await q.goto('http://isl.test/app.html#quotation'); await q.waitForTimeout(2500);
  await q.evaluate(() => { window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'distribusi_kecil'); e.customerNama = 'PT Uji'; e.customerId = 'c1'; e.judul = 'Uji'; const r = e.formLini.s.bodies.boxdry.rows[0]; r.asal = 'Depo Cikarang'; r.tujuan = 'Kota Semarang'; window.__qt.gambar(); }); await q.waitForTimeout(1800);
  const sq = await q.evaluate(() => ({ inp: [...document.querySelectorAll('.fl-dsb__r .fl-dsb__c input.fl-n')].map(i => ({ ph: i.placeholder, t: i.title })), html: document.body.innerHTML, mem: Object.keys(window.__FS || {}) }));
  cek(sq.inp.some(x => x.ph === '2.310.000'), 'sales tidak melihat angka pemenang 2.310.000: ' + JSON.stringify(sq.inp).slice(0, 200));
  cek(!sq.inp.some(x => /Saran harga/.test(x.t)) && !/Aktual vendor|mrh-rkbox/.test(sq.html), 'sales tidak boleh melihat label sumber/kandidat');
  cek(!sq.mem.some(k => /^mr_tarif_vendor$|^mr_peta_kota$|^mr_harga$/.test(k)), 'sales tidak boleh memuat data kandidat ke memori: ' + sq.mem);
  cek(JSON.stringify(jd).indexOf('cost') < 0 && Object.keys(jd.h[kk(KODE)]).every(k => /^(bv|cde|cdd|fu|tr|te|tt|t)$/.test(k)), 'mr_harga_jual memuat field selain harga/waktu');
  cek(!S.err.length, 'galat sales: ' + S.err.join('|').slice(0, 200));
  await browser.close();
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); }
  console.log(`OK uji-mr-rekom [${LAYAR}]`);
})().catch(e => { console.log('GALAT UJI:', e.message); process.exit(2); });
