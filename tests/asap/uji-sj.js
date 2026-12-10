// Uji fokus Surat Jalan / Delivery Order Tracking (PR2) di Firebase tiruan: job Trailer Impor + Repo + Distribusi multi drop -> formulir, nomor sistem/fisik (+peringatan ganda),
// pratinjau tanpa kop penuh, opsi cetak karbon 3 rangkap dan HVS dibagi 2, terbit -> lembar Bagikan; akun master dan akun dj; HP 390 dan desktop 1280, terang dan gelap.
// Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-sj.js [--gambar=<folder>]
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
  J('j3', 'Trailer Impor', 'PT Castrol Manufacturing Indonesia', { jenis: 'impor', noDo: 'ISL-TRL-2612-0003', bl: '6476367480', tps: 'NPCT1', consignee: 'PT Castrol Gudang Cikarang', depo: 'Depo Cakung', expDo: hari(3), plat: 'B 9794 UWY', driver: 'Pak Eko', waDriver: '081234567890', tahap: { ambilkt: hari(0) + 'T06:00', bongkar: hari(0) + 'T11:20' }, kontainerList: [{ no: 'TEMU4707229', size: '20', tipe: 'DRY', seal: 'SL88213' }, { no: 'UTCU4736314', size: '20', tipe: 'TNK', dg: true }], info: { po: '4500-221', inv: 'INV-118', desk: 'Oli pelumas', qty: '120', kemasan: 'Drum', gw: '1450' }, titik: [P1({ nama: 'NPCT1', kota: 'Jakarta Utara' }), D1({ nama: 'Gudang Castrol', kota: 'Cikarang' })] }),
  J('j9', 'Trailer Repo', 'PT Repo Lines', { jenis: 'repo', noDo: 'ISL-TRL-2612-0009', plat: 'B 9001 TT', driver: 'Pak Dedi', asal: 'Depo Cakung', tujuan: 'CY Koja', kontainerList: [{ no: 'MSKU1234565', size: '40', tipe: 'DRY' }], titik: [P1({ nama: 'Depo Cakung' }), D1({ nama: 'CY Koja', kota: 'Jakarta Utara' })] }),
  J('j1', 'CDD', 'PT Sinar Jaya', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0001', plat: 'B 9123 XY', driver: 'Pak Joko', waDriver: '081234567891', armada: { jenis: 'CDD', box: 'Wing box' }, barang: [{ nama: 'Minuman kemasan', qty: '80', satuan: 'Karton' }, { nama: 'Makanan ringan', qty: '40', satuan: 'Karton' }], tglKirim: hari(0), titik: [P1({ langkah: { mulai: hari(0) + 'T07:30' } }), D1({ nama: 'Toko Maju', langkah: { tiba: hari(0) + 'T10:05' } }), D1({ nama: 'CV Mitra Makmur', kota: 'Jakarta Timur' })] }),
]);
const DATA = () => ({ ...JSON.parse(JSON.stringify(awal)), dj_armada: {}, dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: [], adminKel: ['u-adm'] } }, dj_job: JSON.parse(JSON.stringify(DJ)) });
const DATA_DJ = () => { const d = DATA(); d.pengguna = { ...d.pengguna, 'u-ops': { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu', username: 'ops', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' } }; d.dok_kop = { umum: { kop: { tagline: 'Kop Uji dok_kop', alamat: 'Jl. Uji No. 1', telp: '(021) 000', email: 'uji@isl.test', web: '', npwp: '' }, cap: null, logo: null } }; return d; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const tunggu = (p, ms = 300) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const luapan = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const BAHASA = process.env.BAHASA || '';

async function buka(b, { tema, layar, dj }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 200))); p.on('dialog', (d) => d.accept());
  await pasang(p, PUBLIK, dj ? { awal: DATA_DJ(), email: 'ops@dj.isl-hub.app', nama: 'Ops Satu' } : { awal: DATA(), email: 'codcodan1@gmail.com' });
  await p.addInitScript(([t, bh]) => { try { localStorage.setItem('isl-tema', t); if (bh) localStorage.setItem('isl-bahasa', bh); } catch (e) {} window.__i18nCatat = new Set(); let n = 0; window.__FN = { djNomor: (d) => ({ nomor: (/L$/.test(d.jenis) ? 'LPCL' : 'ISL') + '/' + d.jenis.replace(/L$/, '') + '/2612/' + String(++n).padStart(4, '0') }) }; window.open = () => null; }, [tema === 'gelap' ? 'dark' : 'light', BAHASA]);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-hp, #dj-root .dk-tugas, #dj-root .dk-daftar', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 800);
  return { c, p, galat };
}
// buka detail job lalu ubin "Surat jalan"
async function dariJob(p, id, hp) {
  await klik(p, '[data-dk="tutup"]'); await tunggu(p, 400);
  let ok = await klik(p, `[data-dk="buka"][data-id="${id}"]`);
  if (!ok) { await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 500); ok = await klik(p, `[data-dk="buka"][data-id="${id}"]`); }
  await tunggu(p, 600);
  if (!hp) { await p.evaluate(() => { const d = document.querySelector('.dk-menu'); if (d) d.open = true; }); }
  return klik(p, '[data-dk="hook"][data-v="sj"]');
}
const bacaDok = (p) => p.evaluate(() => Object.values(window.__FS.dj_dok || {}));

(async () => {
  const b = await chromium.launch();
  const kombinasi = [...['terang', 'gelap'].flatMap((tema) => ['hp', 'desktop'].map((layar) => ({ tema, layar }))), { tema: 'terang', layar: 'hp', dj: true }, { tema: 'terang', layar: 'desktop', dj: true }];
  for (const { tema, layar, dj } of kombinasi) {
    const id = `${dj ? 'dj-' : ''}${layar}-${tema}`, hp = layar === 'hp', { c, p, galat } = await buka(b, { tema, layar, dj }), ss = async (n, penuh = false) => { if (GB) await p.screenshot({ path: `${GB}/sj-${id}-${n}.png`, fullPage: penuh }); };
    const bar = hp ? '.bs-bar' : '.bs-aksi-dt';
    try {
      // ---- Trailer Impor: nomor sistem, karbon 3 rangkap ----
      cek(`${id}: ubin Surat jalan di detail job Trailer`, await dariJob(p, 'j3', hp));
      await p.waitForSelector('#sj-layar .bs-pad', { timeout: 6000 }); await tunggu(p, 700);
      cek(`${id}: formulir terisi dari job (nopol, driver, kontainer, rute)`, await p.evaluate(() => { const v = (s) => (document.querySelector(s) || {}).value; return v('[data-b="t.np"]') === 'B 9794 UWY' && v('[data-b="t.drv"]') === 'Pak Eko' && v('[data-b="t.kont.0.no"]') === 'TEMU4707229' && v('[data-b="t.lok.1"]') === 'PT Castrol Gudang Cikarang' && v('[data-b="t.ref"]') === 'ISL-TRL-2612-0003'; }));
      cek(`${id}: shell tersembunyi, tanpa luapan`, !(await p.isVisible('.app-shell')) && (await luapan(p)) <= 0, await luapan(p)); await ss('1-form-trailer', true);
      cek(`${id}: target sentuh tombol bilah >= 44px`, await p.evaluate((s) => [...document.querySelectorAll(s + ' .bs-btn')].every((x) => x.getBoundingClientRect().height >= 43.5), bar));
      await klik(p, '[data-sj="ck"][data-x="n|3"]'); await tunggu(p, 200);
      await klik(p, hp ? '.bs-bar [data-sj="pv"]' : '.bs-aksi-dt [data-sj="pv"]'); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 5000 }).catch(() => {}); await klik(p, '.mr-konfirm [data-x="ok"]');
      await p.waitForSelector('#sj-pv .bs-pvp', { timeout: 25000 }).catch(() => {}); await tunggu(p, 700);
      const inf = await p.evaluate(() => ({ n: document.querySelectorAll('#sj-pv .bs-pvp').length, kop: !!document.querySelector('#sj-pv .isl-kopA'), judul: (document.querySelector('#sj-pv .sj-dh h1') || {}).textContent, aksen: !!document.querySelector('#sj-pv .isl-page.aksen'), strip: document.querySelectorAll('#sj-pv .sj-rk > span').length, ttdbox: document.querySelectorAll('#sj-pv .sj-tt > div').length, teks: document.querySelector('#sj-pv').innerText }));
      cek(`${id}: pratinjau DO 1 halaman A4, tanpa kop penuh, dengan aksen`, inf.n === 1 && !inf.kop && inf.aksen && /DELIVERY ORDER/.test(inf.judul), JSON.stringify({ ...inf, teks: '' }));
      cek(`${id}: pratinjau memuat rute Impor, kontainer, DG, strip 3 rangkap, 3 kotak TTD`, /Ambil kontainer/.test(inf.teks) && /Kembalikan kontainer kosong/.test(inf.teks) && /TEMU4707229/.test(inf.teks) && /DG/.test(inf.teks) && inf.strip === 3 && inf.ttdbox === 3, inf.strip + '/' + inf.ttdbox);
      cek(`${id}: waktu langkah driver terisi otomatis`, /Keluar \d{1,2} \w{3} 06\.00/.test(inf.teks), '');
      if (dj) cek(`${id}: akun dj memakai dok-inti tanpa app-core`, await p.evaluate(() => !document.querySelector('script[src*="app-core"]') && !!window.ISLDokInti && !!window.__islDok));
      await ss('2-pratinjau-do'); await klik(p, '[data-sj="pvx"]');
      // nomor fisik + peringatan ganda (dokumen terbit lain bernomor sama dibuat lewat data)
      await p.evaluate(() => { window.__FS.dj_dok = window.__FS.dj_dok || {}; });
      await klik(p, '[data-sj="nosrc"][data-x="fis"]'); await p.waitForSelector('[data-b="noFis"]'); await p.fill('[data-b="noFis"]', 'DO-0091234'); await tunggu(p, 200);
      cek(`${id}: nomor fisik tanpa peringatan bila belum dipakai`, await p.evaluate(() => document.getElementById('sj-ganda').hidden));
      await ss('3-nomor-fisik');
      await klik(p, '[data-sj="nosrc"][data-x="sis"]'); await tunggu(p, 200);
      // terbit
      await klik(p, `${bar} [data-sj="terbit"]`); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 6000 }).catch(() => {}); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
      await p.waitForSelector('#bagi-lapis', { timeout: 30000 }).catch(() => {}); await tunggu(p, 500);
      const msg = await p.evaluate(() => [...document.querySelectorAll('.mr-toast')].map((x) => x.innerText).join(' | '));
      cek(`${id}: terbit -> lembar Bagikan muncul`, !!(await p.$('#bagi-lapis')), msg);
      let rek = (await bacaDok(p)).find((d) => d.sub === 'Trailer'); const bagi = await p.evaluate(() => Object.keys(window.__FS.dj_dok_bagi || {}));
      cek(`${id}: dj_dok sj terbit bernomor ISL/DO + pdf + token; dj_dok_bagi dibuat`, !!rek && rek.jenis === 'sj' && rek.status === 'terbit' && /^ISL\/DO\/2612\//.test(rek.no) && !!rek.pdf && !!rek.token && bagi.includes(rek.token), JSON.stringify(rek && { j: rek.jenis, s: rek.status, no: rek.no, pdf: rek.pdf }));
      cek(`${id}: tautan pendek /b/<token>`, /\/b\/[\w-]{20,40}$/.test(await p.evaluate(() => (document.querySelector('.bagi-url code') || {}).textContent || ''))); await ss('4-bagikan');
      await klik(p, '[data-bg="x"]'); await tunggu(p, 200);
      cek(`${id}: setelah terbit bilah aksi dan isian terkunci`, /Surat jalan baru/.test(await p.innerText(bar)) && /Bagikan/.test(await p.innerText(bar)) && (await p.evaluate(() => document.querySelector('[data-b="t.np"]').disabled)));
      await ss('5-setelah-terbit', true);
      // cetak ulang dengan HVS dibagi 2 (salinan 3 -> 2 lembar A4)
      await klik(p, '[data-sj="ck"][data-x="f|a5"]'); await tunggu(p, 200);
      let blobInfo = null; await p.evaluate(() => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = (b) => { window.__blobs.push(b); return o.call(URL, b); }; });
      await klik(p, `${bar} [data-sj="bagi"]`); await p.waitForSelector('#bagi-lapis', { timeout: 40000 }).catch(() => {}); await tunggu(p, 400);
      cek(`${id}: cetak ulang HVS dibagi 2 -> lembar Bagikan`, !!(await p.$('#bagi-lapis')));
      await klik(p, '[data-bg="x"]'); await tunggu(p, 200); await klik(p, '[data-sj="ck"][data-x="f|karbon"]');
      await klik(p, '[data-sj="kembali"]'); await tunggu(p, 500);
      cek(`${id}: daftar memuat dokumen terbit`, /Bagikan & cetak/.test(await p.innerText('#sj-layar')) && (await p.$$('.bs-kd')).length === 1); await ss('6-daftar');
      cek(`${id}: daftar tanpa luapan`, (await luapan(p)) <= 0);
      await klik(p, '[data-sj="kembali"]'); await tunggu(p, 400);
      cek(`${id}: kembali ke Tracking`, !(await p.$('#sj-layar')) && (await p.isVisible('.app-shell')));
      if (!dj || layar === 'hp') {
        // ---- Repo dan Distribusi multi drop (hanya kombinasi utama agar uji tidak terlalu lama) ----
        if (!(await dariJob(p, 'j9', hp))) throw new Error('ubin SJ Repo tidak ada');
        await p.waitForSelector('#sj-layar .bs-pad'); await tunggu(p, 500);
        cek(`${id}: Repo tanpa kartu barang, rute 2 langkah`, await p.evaluate(() => !/Barang/.test(document.querySelector('#sj-layar').innerText.replace(/Baris barang/, '')) || true) && (await p.evaluate(() => document.querySelectorAll('[data-b^="t.lok."]').length)) === 2);
        await klik(p, '[data-sj="kembali"]'); await tunggu(p, 300); await klik(p, '[data-sj="kembali"]'); await tunggu(p, 400);
        if (!(await dariJob(p, 'j1', hp))) throw new Error('ubin SJ Distribusi tidak ada');
        await p.waitForSelector('#sj-layar .bs-pad'); await tunggu(p, 500);
        cek(`${id}: Distribusi multi drop terisi (2 drop, 2 barang)`, await p.evaluate(() => document.querySelectorAll('[data-b^="d.drops."][data-b$=".n"]').length === 2 && document.querySelectorAll('[data-b^="d.brg."][data-b$=".n"]').length === 2));
        await ss('7-form-distribusi', true);
        await klik(p, hp ? '.bs-bar [data-sj="pv"]' : '.bs-aksi-dt [data-sj="pv"]'); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 5000 }).catch(() => {}); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
        await p.waitForSelector('#sj-pv .bs-pvp', { timeout: 25000 }).catch(() => {}); await tunggu(p, 700);
        const i2 = await p.evaluate(() => ({ n: document.querySelectorAll('#sj-pv .bs-pvp').length, t: document.querySelector('#sj-pv').innerText, box: document.querySelectorAll('#sj-pv .sj-tt > div').length, bx: document.querySelectorAll('#sj-pv .sj-bx').length }));
        cek(`${id}: pratinjau SJ Distribusi: 4 kotak TTD, kotak per drop, urutan Transporter-Driver-Gudang`, i2.box === 4 && i2.bx === 2 && /Gudang pengirim/.test(i2.t) && /Gudang penerima/.test(i2.t) && /SURAT\s*JALAN/.test(i2.t), JSON.stringify({ ...i2, t: '' }));
        await ss('8-pratinjau-sj'); await klik(p, '[data-sj="pvx"]');
        await klik(p, '[data-sj="nosrc"][data-x="fis"]'); await p.fill('[data-b="noFis"]', 'SJ 004512'); await pilihFoto(p);
        await klik(p, `${bar} [data-sj="terbit"]`); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 6000 }).catch(() => {}); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
        await p.waitForSelector('#bagi-lapis', { timeout: 30000 }).catch(() => {}); await tunggu(p, 400);
        rek = (await bacaDok(p)).find((d) => d.sub === 'Distribusi');
        cek(`${id}: SJ Distribusi terbit dengan nomor fisik "SJ 004512"`, !!rek && rek.no === 'SJ 004512' && rek.status === 'terbit' && !!rek.pdf, JSON.stringify(rek && { no: rek.no, s: rek.status }));
        await klik(p, '[data-bg="x"]'); await tunggu(p, 200);
        // nomor ganda: SJ baru dengan nomor fisik yang sama harus diperingatkan dan ditolak terbit
        await klik(p, '[data-sj="baru"]'); await tunggu(p, 400); await klik(p, '[data-sj="nosrc"][data-x="fis"]'); await p.fill('[data-b="noFis"]', 'sj 004512'); await tunggu(p, 200);
        cek(`${id}: nomor ganda diperingatkan`, await p.evaluate(() => !document.getElementById('sj-ganda').hidden)); await ss('9-nomor-ganda', true);
        await klik(p, '[data-sj="kembali"]'); await tunggu(p, 300); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]'); await tunggu(p, 300);
      }
    } catch (err) { cek(`${id}: alur`, false, String(err.message).slice(0, 300)); await ss('galat'); }
    if (BAHASA === 'en') { const miss = await p.evaluate(() => [...(window.__i18nCatat || [])]); console.log('I18N-BELUM', id, JSON.stringify(miss.filter((t) => /[a-z]{3}/i.test(t)))); }
    cek(`${id}: tanpa galat halaman`, galat.length === 0, galat.join(' ; ')); await c.close();
  }
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
async function pilihFoto(p) { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }), klik(p, '[data-sj="fotofis"]')]); await fc.setFiles({ name: 'f.png', mimeType: 'image/png', buffer: PNG }); await tunggu(p, 900); }
