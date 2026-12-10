// Uji fokus Berita Acara (PR3) di Firebase tiruan: BA Kecelakaan tertaut job (Distribusi) + BA Kargo rusak tertaut job Trailer, isian "Lainnya", pihak/kondisi + foto, sembunyikan bagian,
// foto maks 12 (PDF multi halaman tanpa terpotong), TTD kanvas (pembuat + driver) atau TTD profil, pratinjau kop penuh, terbit ISL dan LPCL -> lembar Bagikan, BA tercatat di detail job,
// template jenis baru oleh Head (Ops tidak melihat tombolnya); akun master, Head, Ops (dj); HP 390 dan desktop 1280, terang dan gelap.
// Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-ba.js [--gambar=<folder>]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const GB = (process.argv.find((a) => a.startsWith('--gambar=')) || '').slice(9); if (GB) fs.mkdirSync(GB, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const hari = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const P1 = (x = {}) => ({ t: 'P', nama: 'Gudang Cikarang', kota: 'Bekasi', ...x }), D1 = (x = {}) => ({ t: 'D', nama: 'Toko Maju Bandung', kota: 'Bandung', ...x });
const J = (id, kat, customer, r, o = {}) => [id, { kelompokId: 'k1', judul: r.noDo + ' · ' + customer, kategori: kat, customer, status: 'proses', tglMasuk: hari(-1), pic: 'Rina', rinci: { vendor: 'Internal', ...r }, ...o }];
const DJ = Object.fromEntries([
  J('j3', 'Trailer Impor', 'PT Castrol Manufacturing Indonesia', { jenis: 'impor', noDo: 'ISL-TRL-2612-0003', bl: '6476367480', tps: 'NPCT1', consignee: 'PT Castrol Gudang Cikarang', depo: 'Depo Cakung', expDo: hari(3), plat: 'B 9794 UWY', driver: 'Pak Eko', waDriver: '081234567890', tahap: { ambilkt: hari(0) + 'T06:00' }, kontainerList: [{ no: 'TEMU4707229', size: '20', tipe: 'DRY', seal: 'SL88213' }], info: { po: '4500-221', desk: 'Oli pelumas', qty: '120', kemasan: 'Drum', gw: '1450' } }),
  J('j1', 'CDD', 'PT Sinar Jaya', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0001', plat: 'B 9123 XY', driver: 'Pak Joko', waDriver: '081234567891', armada: { jenis: 'CDD', box: 'Wing box' }, posisi: { lat: -6.2, lng: 106.8, w: Date.now() - 36e5 }, barang: [{ nama: 'Minuman kemasan', qty: '80', satuan: 'Karton' }], tglKirim: hari(0), titik: [P1(), D1({ nama: 'Toko Maju' })] }),
]);
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', PNG = Buffer.from(PNG_B64, 'base64');
const DATA = () => {
  const d = { ...JSON.parse(JSON.stringify(awal)), dj_armada: {}, dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: ['u-head'], adminKel: ['u-adm'] } }, dj_job: JSON.parse(JSON.stringify(DJ)) };
  d.pengguna = { ...d.pengguna, 'u-ops': { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu', username: 'ops', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' }, 'u-head': { email: 'head@dj.isl-hub.app', nama: 'Head Tracking', username: 'head', status: 'aktif', peran: 'dj', kelompokDJ: 'k1', ttd: 'data:image/png;base64,' + PNG_B64 } };
  d.dok_kop = { umum: { kop: { tagline: 'Kop Uji dok_kop', alamat: 'Jl. Uji No. 1', telp: '(021) 000', email: 'uji@isl.test', web: '', npwp: '' }, cap: null, logo: null } };
  return d;
};
const AKUN = { master: { email: 'codcodan1@gmail.com', nama: 'Ega' }, ops: { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu' }, head: { email: 'head@dj.isl-hub.app', nama: 'Head Tracking' } };
const tunggu = (p, ms = 300) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const luapan = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const BAHASA = process.env.BAHASA || '';

async function buka(b, { tema, layar, akun }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 200))); p.on('dialog', (d) => d.accept());
  await pasang(p, PUBLIK, { awal: DATA(), email: AKUN[akun].email, nama: AKUN[akun].nama });
  await p.addInitScript(([t, bh]) => { try { localStorage.setItem('isl-tema', t); if (bh) localStorage.setItem('isl-bahasa', bh); } catch (e) {} window.__i18nCatat = new Set(); const n = {}; window.__FN = { djNomor: (d) => { n[d.jenis] = (n[d.jenis] || 0) + 1; return { nomor: (/L$/.test(d.jenis) ? 'LPCL' : 'ISL') + '/' + d.jenis.replace(/F?L?$/, '') + '/2612/' + String(n[d.jenis]).padStart(4, '0') }; } }; window.open = () => null; }, [tema === 'gelap' ? 'dark' : 'light', BAHASA]);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-hp, #dj-root .dk-tugas, #dj-root .dk-daftar', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 800);
  return { c, p, galat };
}
async function dariJob(p, id, hp) {
  await klik(p, '[data-dk="tutup"]'); await tunggu(p, 400);
  let ok = await klik(p, `[data-dk="buka"][data-id="${id}"]`);
  if (!ok) { await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 500); ok = await klik(p, `[data-dk="buka"][data-id="${id}"]`); }
  await tunggu(p, 700);
  if (!hp) await p.evaluate(() => { const d = document.querySelector('.dk-menu'); if (d) d.open = true; });
  return klik(p, '.dk-dt [data-dk="hook"][data-v="ba"]:not(.dk-ba)');
}
const bacaDok = (p) => p.evaluate(() => Object.values(window.__FS.dj_dok || {}).filter((d) => d.jenis === 'ba'));
async function pilihFoto(p, sel) { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), klik(p, sel)]); await fc.setFiles({ name: 'f.png', mimeType: 'image/png', buffer: PNG }); await tunggu(p, 700); }
async function tandatangan(p, aksi) {
  await klik(p, `[data-ba="${aksi}"]`); await p.waitForSelector('#ba-cv', { timeout: 4000 });
  const bb = await p.locator('#ba-cv').boundingBox(); await p.mouse.move(bb.x + 30, bb.y + 60); await p.mouse.down(); await p.mouse.move(bb.x + 120, bb.y + 140, { steps: 6 }); await p.mouse.move(bb.x + 200, bb.y + 70, { steps: 6 }); await p.mouse.up();
  await klik(p, '[data-ba="ttds"]'); await tunggu(p, 700);
}
async function bukaPratinjau(p, bar) {
  await klik(p, `${bar} [data-ba="pv"]`); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 4000 }).catch(() => {}); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
  await p.waitForSelector('#ba-pv .bs-pvp', { timeout: 30000 }).catch(() => {}); await tunggu(p, 800);
  return p.evaluate(() => ({ n: document.querySelectorAll('#ba-pv .bs-pvp').length, kop: !!document.querySelector('#ba-pv .isl-kopA'), teks: document.querySelector('#ba-pv').innerText, ttd: document.querySelectorAll('#ba-pv .ba-tt > div').length, judul: (document.querySelector('#ba-pv .ba-jdl h1') || {}).textContent,
    terpotong: [...document.querySelectorAll('#ba-pv .isl-page')].filter((pg) => { const body = pg.querySelector('.isl-body'), l = body && body.lastElementChild; return l && l.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom + 1; }).length }));
}
async function terbit(p, bar, ent) {
  await klik(p, `${bar} [data-ba="terbit"]`); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 6000 }).catch(() => {});
  if (ent === 'lpc') await klik(p, '.ent-kartu[data-ent="lpc"]');
  if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
  await p.waitForSelector('#bagi-lapis', { timeout: 30000 }).catch(() => {}); await tunggu(p, 500);
}
const toastTeks = (p) => p.evaluate(() => [...document.querySelectorAll('.mr-toast')].map((x) => x.innerText).join(' | '));

(async () => {
  const b = await chromium.launch();
  const kombinasi = [...['terang', 'gelap'].flatMap((tema) => ['hp', 'desktop'].map((layar) => ({ tema, layar, akun: 'master' }))), { tema: 'terang', layar: 'hp', akun: 'ops' }, { tema: 'terang', layar: 'desktop', akun: 'head' }, { tema: 'gelap', layar: 'hp', akun: 'head' }];
  for (const { tema, layar, akun } of kombinasi) {
    const id = `${akun}-${layar}-${tema}`, hp = layar === 'hp', { c, p, galat } = await buka(b, { tema, layar, akun }), ss = async (n, penuh = false) => { if (GB) await p.screenshot({ path: `${GB}/ba-${id}-${n}.png`, fullPage: penuh }); };
    const bar = hp ? '.bs-bar' : '.bs-aksi-dt', utama = akun === 'master' && tema === 'terang' && layar === 'desktop', ops = akun === 'ops';
    try {
      // ---- BA Kecelakaan tertaut job Distribusi ----
      cek(`${id}: ubin Berita acara di detail job (semua peran Tracking)`, await dariJob(p, 'j1', hp));
      await p.waitForSelector('#ba-layar .bs-pad', { timeout: 6000 }); await tunggu(p, 600);
      cek(`${id}: formulir terisi dari job (pengiriman, unit, nopol)`, await p.evaluate(() => { const v = (s) => (document.querySelector(s) || {}).value; return v('[data-b="kirim.no"]') === 'ISL-DIS-2612-0001' && v('[data-b="kirim.cust"]') === 'PT Sinar Jaya' && /B 9123 XY/.test(v('[data-b="kirim.unit"]')) && /Pak Joko/.test(v('[data-b="kirim.unit"]')) && v('[data-b="np"]') === 'B 9123 XY'; }));
      cek(`${id}: shell tersembunyi, tanpa luapan`, !(await p.isVisible('.app-shell')) && (await luapan(p)) <= 0, await luapan(p));
      cek(`${id}: 4 jenis bawaan; tombol "+ Jenis baru" ${ops ? 'tidak tampil untuk Ops' : 'tampil untuk Head/Admin/Master'}`, (await p.$$('[data-ba="jenis"]')).length === 4 && (!!(await p.$('[data-ba="jenisbaru"]')) === !ops));
      cek(`${id}: target sentuh >= 44px (bilah, chip, tombol bagian)`, await p.evaluate((s) => [...document.querySelectorAll(s + ' .bs-btn'), ...document.querySelectorAll('#ba-layar .bs-chp'), ...document.querySelectorAll('#ba-layar .bs-ba-x')].every((x) => x.getBoundingClientRect().height >= 43.5), bar));
      await ss('1-form-kecelakaan', true);
      await p.selectOption('[data-b="d.kej.jenis"]', 'Lainnya'); await p.waitForSelector('[data-b="d.kej.jenis_lain"]'); await p.fill('[data-b="d.kej.jenis_lain"]', 'Tabrakan beruntun');
      cek(`${id}: "Lainnya" membuka kolom ketik manual`, (await p.inputValue('[data-b="d.kej.jenis_lain"]')) === 'Tabrakan beruntun');
      await p.fill('[data-b="d.kej.waktu"]', '10 Des 2026, 03.10 WIB'); await p.fill('[data-b="d.kej.lokasi"]', 'Tol Tangerang-Merak KM 52');
      cek(`${id}: titik terakhir job terisi (koordinat)`, await p.evaluate(() => /Titik: -6\.2/.test((document.getElementById('ba-koord') || {}).textContent || '')));
      await klik(p, '[data-ba="peta"][data-x="kej"]'); await tunggu(p, 500); cek(`${id}: "Pilih di peta" membuka panel peta`, !!(await p.$('#ba-peta'))); await klik(p, '[data-ba="peta"][data-x="kej"]');
      await klik(p, '[data-ba="radd"][data-x="pihak"]'); await p.fill('[data-b="d.pihak.0.n"]', 'Budi S.'); await p.fill('[data-b="d.pihak.0.j"]', 'Minibus'); await p.fill('[data-b="d.pihak.0.np"]', 'A 1234 XX'); await p.fill('[data-b="d.pihak.0.t"]', '0812 0000 1111');
      await klik(p, '[data-ba="radd"][data-x="kond"]'); await p.fill('[data-b="d.kond.0.b"]', 'Bumper & lampu belakang'); await p.fill('[data-b="d.kond.0.k"]', 'Pecah'); await p.fill('[data-b="d.kond.0.e"]', 'Rp 4.500.000');
      await pilihFoto(p, '[data-ba="rfoto"][data-x="kond|0"]');
      cek(`${id}: foto kondisi terunggah (K1) dan masuk hitungan galeri 1/12`, await p.evaluate(() => !!document.querySelector('[data-ba="rfoto"].on') && /1\/12/.test(document.querySelector('.ba-gal').previousElementSibling.textContent)));
      await pilihFoto(p, '[data-ba="fadd"]'); await p.fill('[data-b="foto.0.ket"]', 'Posisi unit setelah kejadian');
      cek(`${id}: foto lampiran ditambah (2/12), keterangan terisi`, await p.evaluate(() => /2\/12/.test(document.querySelector('.ba-gal').previousElementSibling.textContent) && document.querySelectorAll('.ba-gal .ba-gi').length === 2));
      await klik(p, '[data-ba="hide"][data-x="pihak"]'); await tunggu(p, 200);
      cek(`${id}: bagian bisa disembunyikan`, await p.evaluate(() => /Disembunyikan, tidak dicetak/.test(document.querySelector('#ba-layar').innerText)));
      await klik(p, '[data-ba="cusadd"]'); await tunggu(p, 200); await p.fill('[data-b="cus.0.t"]', 'Tindak lanjut'); await p.fill('[data-b="cus.0.x"]', 'Unit diderek ke bengkel rekanan.');
      // terbit tanpa kronologi / foto / TTD
      await klik(p, `${bar} [data-ba="terbit"]`); await tunggu(p, 600); let msg = await toastTeks(p);
      cek(`${id}: terbit ditolak: kronologi + TTD pembuat wajib`, /Kronologi/.test(msg) && (akun === 'head' || /Tanda tangan pembuat/.test(msg)), msg);
      await p.fill('[data-b="kron"]', 'Unit melaju di lajur kiri ±60 km/jam, kendaraan pihak lain menabrak dari belakang. Driver menghubungi PJR dan Ops ISL pukul 03.18.');
      if (akun !== 'head') { await tandatangan(p, 'ttdp'); cek(`${id}: TTD pembuat di kanvas tersimpan`, await p.evaluate(() => !!document.querySelector('.bs-ts.on[data-ba="ttdp"]'))); }
      else cek(`${id}: TTD pembuat otomatis dari profil akun`, await p.evaluate(() => !!document.querySelector('.bs-ts.auto img.bs-ttdi')));
      await tandatangan(p, 'ttdd'); cek(`${id}: TTD driver di kanvas tersimpan`, await p.evaluate(() => !!document.querySelector('.bs-ts.on[data-ba="ttdd"]')));
      await ss('2-form-lengkap', true);
      if (utama) { // foto sampai batas 12: PDF multi halaman, tidak ada blok terpotong
        for (let i = 0; i < 12; i++) { if (!(await p.$('[data-ba="fadd"]'))) break; await pilihFoto(p, '[data-ba="fadd"]'); }
        cek(`${id}: foto maksimal 12 (tombol tambah hilang)`, !(await p.$('[data-ba="fadd"]')) && /12\/12/.test(await p.evaluate(() => document.querySelector('.ba-gal').previousElementSibling.textContent)));
      }
      const inf = await bukaPratinjau(p, bar);
      cek(`${id}: pratinjau kop penuh + judul jenis + bagian + 2 kotak TTD`, inf.kop && /KECELAKAAN/.test(inf.judul) && /Kondisi unit/i.test(inf.teks) && /K1 \(lampiran\)/.test(inf.teks) && /Tindak lanjut/i.test(inf.teks) && inf.ttd === 2, JSON.stringify({ ...inf, teks: '' }));
      cek(`${id}: bagian tersembunyi tidak dicetak; "Lainnya" tercetak manual; titik koordinat tercetak`, !/Pihak lain yang terlibat/i.test(inf.teks) && /Tabrakan beruntun/.test(inf.teks) && /Titik -6\.2/.test(inf.teks));
      cek(`${id}: tidak ada blok terpotong antar halaman (${inf.n} hal.)${utama ? '; 12 foto -> >= 2 halaman' : ''}`, inf.terpotong === 0 && (!utama || inf.n >= 2), JSON.stringify({ n: inf.n, t: inf.terpotong }));
      await ss('3-pratinjau'); if (utama) { await p.evaluate(() => document.querySelector('#ba-pvc').scrollTo(0, 99999)); await tunggu(p, 200); await ss('3b-pratinjau-akhir'); }
      await klik(p, '[data-ba="pvx"]');
      await terbit(p, bar, 'isl');
      cek(`${id}: terbit ISL -> lembar Bagikan`, !!(await p.$('#bagi-lapis')), await toastTeks(p));
      let rek = (await bacaDok(p)).find((d) => d.sub === 'Kecelakaan');
      cek(`${id}: dj_dok ba terbit bernomor ISL/BA + pdf + token`, !!rek && rek.status === 'terbit' && /^ISL\/BA\/2612\/\d{4}$/.test(rek.no) && !!rek.pdf && !!rek.token && rek.data.jobId === 'j1', JSON.stringify(rek && { s: rek.status, no: rek.no, pdf: rek.pdf }));
      cek(`${id}: tautan pendek /b/<token>`, /\/b\/[\w-]{20,40}$/.test(await p.evaluate(() => (document.querySelector('.bagi-url code') || {}).textContent || ''))); await ss('4-bagikan');
      await klik(p, '[data-bg="x"]'); await tunggu(p, 200);
      cek(`${id}: setelah terbit isian terkunci, bilah BA baru + Bagikan`, /BA baru/.test(await p.innerText(bar)) && /Bagikan/.test(await p.innerText(bar)) && (await p.evaluate(() => document.querySelector('[data-b="kron"]').disabled)));
      await klik(p, '[data-ba="kembali"]'); await tunggu(p, 400);
      cek(`${id}: daftar memuat BA terbit; tanpa luapan`, /Bagikan & cetak/.test(await p.innerText('#ba-layar')) && (await p.$$('.bs-kd')).length === 1 && (await luapan(p)) <= 0); await ss('5-daftar');
      await klik(p, '[data-ba="kembali"]'); await tunggu(p, 400);
      cek(`${id}: kembali ke Tracking`, !(await p.$('#ba-layar')) && (await p.isVisible('.app-shell')));
      // ---- BA Kargo rusak tertaut job Trailer, atas nama LPCL ----
      if (!(await dariJob(p, 'j3', hp))) throw new Error('ubin BA job Trailer tidak ada');
      await p.waitForSelector('#ba-layar .bs-pad'); await tunggu(p, 500);
      await klik(p, '[data-ba="jenis"][data-x="Kargo rusak"]'); await tunggu(p, 300);
      cek(`${id}: Kargo rusak: seal dari job terisi (Seal SL88213), penerima = customer`, await p.evaluate(() => (document.querySelector('[data-b="d.seg.jp"]') || {}).value === 'Seal' && (document.querySelector('[data-b="d.seg.no"]') || {}).value === 'SL88213' && (document.querySelector('[data-b="d.pen.n"]') || {}).value === 'PT Castrol Manufacturing Indonesia'));
      await p.selectOption('[data-b="d.seg.jp"]', 'Gembok'); await tunggu(p, 200);
      cek(`${id}: Gembok: kolom nomor seal disembunyikan`, !(await p.$('[data-b="d.seg.no"]')));
      await p.selectOption('[data-b="d.kej.saat"]', 'Bongkar'); await klik(p, '[data-ba="radd"][data-x="brg"]'); await p.fill('[data-b="d.brg.0.n"]', 'Drum oli'); await p.fill('[data-b="d.brg.0.q"]', '6'); await p.fill('[data-b="d.brg.0.k"]', 'Bocor, penyok');
      await p.fill('[data-b="kron"]', 'Saat pembongkaran ditemukan 6 drum bocor di sisi kiri kontainer.');
      await pilihFoto(p, '[data-ba="fadd"]');
      if (akun !== 'head') await tandatangan(p, 'ttdp');
      await ss('6-form-kargo-rusak', true);
      const i2 = await bukaPratinjau(p, bar);
      cek(`${id}: pratinjau Kargo rusak: judul, tabel barang, pengaman`, i2.kop && /KERUSAKAN KARGO/.test(i2.judul) && /Drum oli/.test(i2.teks) && /Gembok/.test(i2.teks) && i2.terpotong === 0, JSON.stringify({ ...i2, teks: '' }));
      await ss('7-pratinjau-kargo'); await klik(p, '[data-ba="pvx"]');
      await terbit(p, bar, 'lpc');
      rek = (await bacaDok(p)).find((d) => d.sub === 'Kargo rusak');
      cek(`${id}: terbit LPCL -> nomor LPCL/BA/YYMM/0001, ent lpc`, !!rek && rek.ent === 'lpc' && /^LPCL\/BA\/2612\/0001$/.test(rek.no) && !!rek.token, JSON.stringify(rek && { ent: rek.ent, no: rek.no }));
      await klik(p, '[data-bg="x"]'); await tunggu(p, 200);
      await klik(p, '[data-ba="kembali"]'); await tunggu(p, 300); await klik(p, '[data-ba="kembali"]'); await tunggu(p, 500);
      // detail job j3 mencatat BA
      await dariJob(p, 'j3', hp).catch(() => {}); await p.waitForSelector('#ba-layar', { timeout: 3000 }).catch(() => {}); if (await p.$('#ba-layar')) { await klik(p, '[data-ba="kembali"]'); await tunggu(p, 300); await klik(p, '[data-ba="kembali"]'); await tunggu(p, 300); }
      await tunggu(p, 500);
      cek(`${id}: BA tercatat di detail pengiriman job (kartu Berita acara)`, await p.evaluate(() => { const k = [...document.querySelectorAll('.dk-card')].find((x) => /^Berita acara/.test((x.querySelector('h3') || {}).textContent || '')); return !!k && /Kargo rusak/.test(k.innerText) && k.querySelectorAll('.dk-ba').length === 1; }));
      await ss('8-detail-job', true);
      // ---- template jenis baru (Head/Master); Ops tidak punya tombolnya ----
      if (!ops) {
        await klik(p, '.dk-dt [data-dk="hook"][data-v="ba"]:not(.dk-ba)'); await p.waitForSelector('#ba-layar .bs-pad', { timeout: 5000 }); await tunggu(p, 500);
        await klik(p, '[data-ba="jenisbaru"]'); await p.waitForSelector('#ba-dlg'); await p.fill('[data-dlg="nama"]', 'Banjir'); await klik(p, '[data-dlg="sec"][data-x="pol"]'); await klik(p, '[data-dlg="sec"][data-x="pihak"]');
        await ss('9-dialog-jenis'); await klik(p, '[data-ba="jenisok"]'); await tunggu(p, 600);
        const kj = await p.evaluate(() => Object.values(window.__FS.dj_ba_jenis || {}));
        cek(`${id}: template jenis baru tersimpan per kelompok (dj_ba_jenis)`, kj.length === 1 && kj[0].nama === 'Banjir' && kj[0].kelompokId === 'k1' && kj[0].judul === 'BERITA ACARA BANJIR' && kj[0].sec.length === 6 && !kj[0].sec.some((s) => s.id === 'pol'), JSON.stringify(kj));
        cek(`${id}: jenis "Banjir" jadi pilihan aktif (✦) dan bagiannya mengikuti`, await p.evaluate(() => /Banjir ✦/.test(document.querySelector('[data-ba="jenis"].on').textContent) && !/Polis & klaim/.test(document.querySelector('#ba-layar').innerText) && !!document.querySelector('[data-ba="jenisatur"]')));
        await ss('10-form-jenis-baru', true);
      }
    } catch (err) { cek(`${id}: alur`, false, String(err.message).slice(0, 300)); await ss('galat'); }
    if (BAHASA === 'en') { const miss = await p.evaluate(() => [...(window.__i18nCatat || [])]); console.log('I18N-BELUM', id, JSON.stringify(miss.filter((t) => /[a-z]{3}/i.test(t)))); }
    cek(`${id}: tanpa galat halaman`, galat.length === 0, galat.join(' ; ')); await c.close();
  }
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
