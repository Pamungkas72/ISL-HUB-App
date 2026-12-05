// Uji fokus PR11: dokumen hasil impor Excel DATABASE TRUCKING (scripts/impor-arsip) tampil di Arsip, pencarian, dan detail (HP 390 + desktop, terang + gelap).
// Dokumen disusun dari JSON konversi lewat susunDok (sama dengan yang ditulis impor.js) ke koleksi dj_arsip, ~8 contoh turunan; tanpa data asli tertulis di sini (repo publik). Dilewati bila JSON tidak ada.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-impor-arsip-ui.js [folder-tangkapan-di-luar-repo]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const BERKAS_DATA = path.join(__dirname, '..', '..', 'scripts', 'impor-arsip', 'database-trucking.json');
if (!fs.existsSync(BERKAS_DATA)) { console.log('LEWATI: data impor terenkripsi, JSON tidak ada'); process.exit(0); }
const { idJob, susunDok } = require('../../scripts/impor-arsip/impor.js'), { sumber, job } = require(BERKAS_DATA);
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep, OUT = process.argv[2] ? path.resolve(process.argv[2]) + path.sep : '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
// Contoh turunan data: satu per jenis, satu batal, satu berbiaya tambahan, satu bertujuan banyak.
const per = (j) => job.find((x) => x.jenis === j && !x.batal && x.kontainer && x.customer);
const pilih = [...new Set([per('impor'), per('ekspor'), per('repo'), per('domestik'), job.find((x) => x.jenis === 'distribusi' && x.armada && x.customer), job.find((x) => x.batal && x.customer), job.find((x) => x.biaya.length && x.jenis === 'repo' && x.customer), job.find((x) => x.tujuan.length > 2 && x.customer)].filter(Boolean))];
const DJ = Object.fromEntries(pilih.map((x) => [idJob(x), susunDok(x, 'k1', sumber)])), N = pilih.length;
const X = pilih.find((x) => x.jenis === 'repo' && x.kontainer), ID_X = idJob(X), ID_BATAL = idJob(pilih.find((x) => x.batal));
const DATA = () => ({ ...JSON.parse(JSON.stringify(awal)), dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: [], adminKel: [] } }, dj_job: {}, dj_arsip: JSON.parse(JSON.stringify(DJ)) });
const BULAN_TERBARU = Object.values(DJ).map((d) => d.bulan).sort().pop(), N_BLN = Object.values(DJ).filter((d) => d.bulan === BULAN_TERBARU).length;
const tunggu = (p, ms = 400) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const teks = (p, s) => p.evaluate((x) => (document.querySelector(x) || {}).innerText || '', s);
const foto = async (p, nama) => { if (OUT) await p.screenshot({ path: `${OUT}impor-trk-${nama}.png` }); };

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
    const chips = await p.evaluate(() => [...document.querySelectorAll('.dk-fc')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).join('|'));
    cek(`${id}: daftar aktif kosong, chip Arsip tanpa angka (dj_arsip belum dibaca)`, /^Semua 0\|.*Arsip$/.test(chips), chips);
    await foto(p, `daftar-${id}`);
    await klik(p, '.dk-fc--arsip'); await tunggu(p, 900);
    const ar = await p.evaluate(() => ({ n: document.querySelectorAll('#dj-root .dk-it--arsip').length, bln: document.querySelectorAll('.dk-bln option').length, pilih: (document.querySelector('.dk-bln select') || {}).value }));
    cek(`${id}: buka Arsip memuat bulan terbaru yang ada (${BULAN_TERBARU}): ${N_BLN} baris, filter bulan ada`, ar.n === N_BLN && ar.pilih === BULAN_TERBARU && ar.bln >= 1, JSON.stringify(ar));
    await foto(p, `arsip-${id}`);
    // pencarian teks: tombol "Cari di semua arsip" memuat seluruh dj_arsip sekali, lalu menyaring di klien
    await klik(p, '.dk-fc--arsip'); await tunggu(p, 200);
    await p.fill('#dj-cari', X.kontainer); await tunggu(p, 400);
    cek(`${id}: tombol Cari di semua arsip muncul saat mencari`, !!(await p.$('[data-dk="ar-semua"]')), '');
    await klik(p, '[data-dk="ar-semua"]'); await tunggu(p, 900);
    for (const [kata, lbl] of [[X.kontainer, 'No. kontainer'], [X.customer.split(' ')[0], 'customer'], [X.plat, 'nopol']]) {
      if (!kata) continue;
      await p.fill('#dj-cari', kata); await tunggu(p, 500);
      const r = await p.evaluate(() => ({ dari: /Dari arsip/.test(document.querySelector('#dj-root').innerText), n: document.querySelectorAll('#dj-root .dk-it--arsip').length }));
      cek(`${id}: cari ${lbl} menemukan di "Dari arsip"`, r.dari && r.n >= 1, JSON.stringify(r));
    }
    await p.fill('#dj-cari', ''); await tunggu(p, 300);
    await klik(p, '.dk-fc--arsip'); await tunggu(p, 500);
    cek(`${id}: setelah dimuat semua, Arsip menampilkan ${N} baris (semua bulan) dan chip berangka`, (await p.evaluate(() => document.querySelectorAll('#dj-root .dk-it--arsip').length)) === N && /Arsip \d+$/.test(await p.evaluate(() => document.querySelector('.dk-fc--arsip').textContent.replace(/\s+/g, ' ').trim())), '');
    // detail arsip selesai lalu detail arsip batal
    for (const [jid, ket] of [[ID_X, 'selesai'], [ID_BATAL, 'batal']]) {
      if (!(await p.$(`#dj-root .dk-it[data-id="${jid}"]`))) { await klik(p, '.dk-fc--arsip'); await tunggu(p, 400); }
      await p.evaluate((i) => document.querySelector(`#dj-root .dk-it[data-id="${i}"]`).click(), jid); await tunggu(p, 700);
      const t = await teks(p, '#dj-root');
      cek(`${id}: detail ${ket}: ${ket === 'batal' ? 'status Dibatalkan' : 'sumber data'} tampil, masuk Arsip`, (ket === 'batal' ? /Arsip · Dibatalkan/ : /DATABASE TRUCKING/).test(t) && /Arsip/.test(t), t.length + ' karakter');
      if (ket === 'selesai') cek(`${id}: detail selesai: keterangan asli Excel (status asli, SJ/EIR, catatan, No. Invoice untuk admin)`, [[X.statusAsli, /Status asli/], [X.sjEir, /SJ \/ EIR/], [X.catatan, /Catatan/], [X.noInvoice, /No\. Invoice/]].every(([v, re]) => !v || re.test(t)), '');
      cek(`${id}: detail ${ket}: hanya baca (tanpa tombol langkah berikut)`, !(await p.$('.dk-maju')), '');
      if (terang || ket === 'selesai') await foto(p, `detail-${ket}-${id}`);
      await klik(p, '[data-dk="tutup"]'); await tunggu(p, 400);
    }
    cek(`${id}: tanpa galat halaman`, !galat.length, galat.join(' ; '));
    await c.close();
  }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'Semua lulus'); process.exit(gagal ? 1 : 0);
})();
