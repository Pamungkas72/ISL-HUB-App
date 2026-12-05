// Uji fokus PR11: dokumen hasil impor Excel Trailer (scripts/impor-arsip) tampil di daftar aktif, Arsip, pencarian, dan detail (HP 390 + desktop, terang + gelap).
// Dokumen disusun ulang dari JSON konversi lewat susunDok (sama dengan yang ditulis impor.js), 10 baris contoh saja. Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-impor-arsip-ui.js [--gambar]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const BERKAS_DATA = path.join(__dirname, '..', '..', 'scripts', 'impor-arsip', 'psa-bdp-2026-12-04.json');
if (!fs.existsSync(BERKAS_DATA)) { console.log('LEWATI: data impor terenkripsi, JSON tidak ada'); process.exit(0); } // repo publik: data asli hanya didekripsi lokal
const { idJob, susunDok } = require('../../scripts/impor-arsip/impor.js'), { sumber, job } = require(BERKAS_DATA);
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep, OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'tangkapan') + path.sep, GAMBAR = process.argv.includes('--gambar');
if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const arsipX = job.filter((x) => x.tglOut), aktifX = job.filter((x) => !x.tglOut);
const pilih = [...arsipX.slice(0, 3), arsipX.find((x) => x.dg), arsipX.find((x) => x.unit === 'internal'), arsipX.find((x) => /ECOLAB/.test(x.customer)), ...aktifX.slice(-4)];
const DJ = Object.fromEntries(pilih.map((x) => [idJob(x), susunDok(x, 'k1', sumber)]));
const ID_ARSIP = idJob(arsipX[0]), ID_AKTIF = idJob(aktifX[aktifX.length - 1]), KONT_ARSIP = arsipX[0].kontainer;
const DATA = () => ({ ...JSON.parse(JSON.stringify(awal)), dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: [], adminKel: [] } }, dj_job: JSON.parse(JSON.stringify(DJ)) });
const tunggu = (p, ms = 400) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const teks = (p, s) => p.evaluate((x) => (document.querySelector(x) || {}).innerText || '', s);
const foto = async (p, nama) => { if (GAMBAR) await p.screenshot({ path: `${OUT}impor-arsip-${nama}.png` }); };

async function buka(b, { tema, layar }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
  await pasang(p, PUBLIK, { awal: DATA() });
  await p.addInitScript((t) => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, tema);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-daftar, #dj-root .dk-hp, #dj-root .dk-tugas', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 900);
  return { c, p, galat };
}

(async () => {
  const b = await chromium.launch();
  for (const tema of ['terang', 'gelap']) for (const layar of ['hp', 'desktop']) {
    const id = `${layar}-${tema}`, hp = layar === 'hp', terang = tema === 'terang';
    const { c, p, galat } = await buka(b, { tema, layar });
    if (hp) { await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 500); }
    const d = await p.evaluate(() => ({ chips: [...document.querySelectorAll('.dk-fc')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), baris: document.querySelectorAll('#dj-root .dk-it').length, teks: document.querySelector('#dj-root .dk-list').innerText }));
    cek(`${id}: daftar aktif = 4 job berjalan, arsip 6 terpisah`, d.chips.join('|') === 'Semua 4|Berjalan 4|Selesai 0|Bermasalah 0|Dibatalkan 0|🗄 Arsip 6' && d.baris === 4, d.chips.join('|'));
    cek(`${id}: baris aktif memuat kontainer, B/L/TPS asal bila ada`, /1×20/.test(d.teks), d.teks.slice(0, 200));
    await foto(p, `daftar-${id}`);
    await klik(p, '.dk-fc--arsip'); await tunggu(p, 500);
    const ar = await p.evaluate(() => ({ n: document.querySelectorAll('#dj-root .dk-it--arsip').length, bln: [...document.querySelectorAll('.dk-bln option')].map((x) => x.value).join(',') }));
    cek(`${id}: Arsip 6 baris, filter bulan dari data`, ar.n === 6 && /2026-05/.test(ar.bln), JSON.stringify(ar));
    await foto(p, `arsip-${id}`);
    if (terang) {
      await klik(p, '.dk-fc--arsip'); await tunggu(p, 200);
      for (const [kata, lbl] of [[KONT_ARSIP, 'No. kontainer'], [arsipX[0].customer.split(' ')[1], 'customer'], [arsipX[0].platOut, 'nopol keluar']]) {
        await p.fill('#dj-cari', kata); await tunggu(p, 500);
        const r = await p.evaluate(() => ({ dari: /Dari arsip/.test(document.querySelector('#dj-root').innerText), n: document.querySelectorAll('#dj-root .dk-it--arsip').length }));
        cek(`${id}: cari ${lbl} menemukan di "Dari arsip"`, r.dari && r.n >= 1, JSON.stringify(r));
        if (lbl === 'No. kontainer') await foto(p, `cari-${id}`);
      }
      if (arsipX[0].bl) { await p.fill('#dj-cari', arsipX[0].bl); await tunggu(p, 500); cek(`${id}: cari B/L`, (await p.evaluate(() => document.querySelectorAll('#dj-root .dk-it--arsip').length)) >= 1); }
      await p.fill('#dj-cari', ''); await tunggu(p, 300);
    } else { await klik(p, '.dk-fc--arsip'); await tunggu(p, 300); }
    // detail aktif lalu detail arsip
    for (const [jid, jenis] of [[ID_AKTIF, 'aktif'], [ID_ARSIP, 'arsip']]) {
      if (jenis === 'arsip') { await klik(p, '.dk-fc--arsip'); await tunggu(p, 400); }
      await p.evaluate((i) => document.querySelector(`#dj-root .dk-it[data-id="${i}"]`).click(), jid); await tunggu(p, 700);
      const t = await teks(p, '#dj-root');
      cek(`${id}: detail ${jenis}: kontainer, nopol masuk/keluar, forwarder, sumber data`, /Kontainer/.test(t) && /Nopol masuk · keluar|Nopol masuk/.test(t) === (jenis === 'arsip') && /Forwarder/.test(t) && /Excel PSA BDP 04-12-2026/.test(t), t.slice(0, 300).replace(/\n/g, ' | '));
      cek(`${id}: detail ${jenis}: ${jenis === 'arsip' ? 'status Selesai, hanya baca' : 'tombol langkah berikut Kembali empty'}`, jenis === 'arsip' ? /Arsip · Selesai/.test(t) && !(await p.$('.dk-maju')) : /Kembali empty/.test(await teks(p, '.dk-maju')), t.slice(0, 120));
      if (terang || jenis === 'aktif') await foto(p, `detail-${jenis}-${id}`);
      await klik(p, '[data-dk="tutup"]'); await tunggu(p, 400);
    }
    cek(`${id}: tanpa galat halaman`, !galat.length, galat.join(' ; '));
    await c.close();
  }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus'); process.exit(gagal ? 1 : 0);
})();
