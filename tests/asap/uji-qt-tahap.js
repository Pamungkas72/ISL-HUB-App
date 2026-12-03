// Uji tahap quotation terkirim (Menunggu, Diabaikan, Kedaluwarsa) dan aksi baris yang seragam untuk quotation sistem dan riwayat PDF, di HP dan desktop (Firebase tiruan).
// Tanggal diatur lewat window.__ISL.hariIni (quotation dibuat di "hari" lampau), jadi tanpa data tambahan selain tiga riwayat PDF.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-qt-tahap.js [hp|desktop]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const H = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const geser = n => { const d = new Date(H + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const PDF = 'data:application/pdf;base64,JVBERi0xLjQK';
const rw = (nomor, kirim, berlaku, status = 'terkirim') => ({ nomor, customerNama: 'PT Sinar Makmur Abadi', tanggalKirim: kirim, ...(berlaku ? { berlakuSampai: berlaku } : {}), status, statusPada: kirim, perihal: 'Uji ' + nomor, pdf: PDF, pdfNama: nomor + '.pdf', bertandaTangan: false, log: [], dibuat: kirim + ' 08:00', pemilikUid: 'u-codcodan1', pemilikEmail: 'codcodan1@gmail.com', pemilikNama: 'Ega' });
const data = () => {
  const a = JSON.parse(JSON.stringify(awal)); Object.values(a.master_tarif).forEach(t => { delete t.modal; t.hargaMin = t.hargaMin ?? 1; }); // modal sudah dipisah: syarat Setujui
  a.qt_riwayat = { rw1: rw('RW-MENUNGGU', geser(-2), geser(60)), rw2: rw('RW-ABAI', geser(-20), geser(60)), rw3: rw('RW-KDL', geser(-30), geser(-5)), rw4: rw('RW-LAMA', '2025-03-01', ''), rw5: rw('RW-SETUJU', geser(-3), geser(60), 'disetujui') };
  return a;
};
const LAYAR = process.argv.includes('hp') ? ['HP', { width: 390, height: 844 }, true] : process.argv.includes('desktop') ? ['desktop', { width: 1280, height: 900 }, false] : null;

async function jalan(nama, vp, mobile, b) {
  const c = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile }), p = await c.newPage(), galat = []; p.on('pageerror', e => galat.push(e.message.slice(0, 160)));
  await pasang(p, PUBLIK, { email: 'codcodan1@gmail.com', awal: data() });
  await p.goto('http://isl.test/app.html#quotation', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach(x => x.remove()));
  // quotation sistem: dibuat di hari lampau lewat Repo; setelahnya hari dikembalikan
  const buat = (off, bl, setuju) => p.evaluate(async ({ off, bl, setuju }) => {
    const Q = window.__qt._Q, Repo = window.__qt._Repo, asli = window.__ISL.hariIni, tambah = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, h0 = asli();
    window.__ISL.hariIni = () => tambah(h0, off);
    window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo'); e.formLini.s.rows[0][0].h20 = 45000; e.formLini.s.rows[0][0].h40 = 60000;
    Object.assign(e, { customerNama: 'PT Sinar Makmur Abadi', customerId: 'c1', picNama: 'Budi', judul: 'Uji tahap', berlakuSampai: tambah(h0, off + bl) }); window.ISLFL.sinkron(e);
    await Repo.simpanDraf(e); let x = await Repo.kirim(Repo.baca(e.id));
    if (setuju) await Repo.setujui(x.id, { appr: tambah(h0, off), sampai: null, bentuk: 'terpisah', dokNama: 'ttd.pdf', dokData: 'data:application/pdf;base64,JVBERi0xLjQK', koreksi: null });
    window.__ISL.hariIni = asli; Q.edit = null; Q.kotor = false; return Repo.baca(x.id).nomor;
  }, { off, bl, setuju });
  const S = { menunggu: await buat(0, 60), abai: await buat(-20, 90), kdl: await buat(-100, 30), setuju: await buat(0, 60, true) };
  const idDari = nomor => p.evaluate(n => window.__qt._Repo.semua().find(q => q.nomor === n).id, nomor);
  const lihat = async () => { await p.evaluate(() => { window.__qt._Q.view = 'list'; window.__qt.gambar(); }); await p.waitForTimeout(300); };
  const tab = async v => { await p.evaluate(v => document.querySelector(`[data-qt="m-tab"][data-v="${v}"]`).click(), v); await p.waitForTimeout(250); };
  const SEL = mobile ? '.qt-m-baris' : 'tbody tr.cu-baris';
  const baris = () => p.$$eval(SEL, (rs) => rs.map(r => ({ teks: r.innerText.replace(/\s+/g, ' '), tombol: [...r.querySelectorAll('.qt-m-act .qt-m-ab span, .qt-aksi button.qt-ab')].map(x => x.textContent.trim()) })));
  const adaNomor = (rs, n) => rs.find(r => r.teks.includes(n));
  await lihat();

  // 1. tab menurut tahap
  const harap = { menunggu: [S.menunggu, 'RW-MENUNGGU'], diabaikan: [S.abai, 'RW-ABAI'], kedaluwarsa: [S.kdl, 'RW-KDL', 'RW-LAMA'], disetujui: [S.setuju, 'RW-SETUJU'] };
  const nTab = await p.$$eval('[data-qt="m-tab"]', t => t.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  cek(`${nama}: tab Semua, Draf, Menunggu, Diabaikan, Kedaluwarsa, Disetujui, Ditolak`, ['Semua', 'Draf', 'Menunggu', 'Diabaikan', 'Kedaluwarsa', 'Disetujui', 'Ditolak'].every((l, i) => (nTab[i] || '').startsWith(l)), JSON.stringify(nTab));
  for (const [v, ns] of Object.entries(harap)) {
    await tab(v); const rs = await baris();
    cek(`${nama}: tab ${v} memuat tepat ${ns.join(', ')}`, rs.length === ns.length && ns.every(n => adaNomor(rs, n)), JSON.stringify(rs.map(r => r.teks.slice(0, 40))));
    const em = await p.$eval(`[data-qt="m-tab"][data-v="${v}"] em`, e => e.textContent.trim()); cek(`${nama}: hitungan tab ${v} = ${ns.length}`, em === String(ns.length), em);
  }
  // 2. aksi baris: sistem dan riwayat seragam
  const aksi = async (v, ns) => { await tab(v); const rs = await baris(); return ns.map(n => (adaNomor(rs, n) || {}).tombol || ['(tidak ada)']); };
  const A = async (v, a, b2) => { const [x, y] = await aksi(v, [a, b2]); return [x.join('|'), y.join('|')]; };
  let [xs, xr] = await A('menunggu', S.menunggu, 'RW-MENUNGGU');
  cek(`${nama}: Menunggu sistem dan riwayat = Setujui, Tolak${mobile ? ', Aksi lain' : ''}`, xs === xr && xs.startsWith('Setujui|Tolak'), `${xs} / ${xr}`);
  [xs, xr] = await A('diabaikan', S.abai, 'RW-ABAI'); cek(`${nama}: Diabaikan sistem dan riwayat = Follow up, Abaikan, Setujui`, xs === xr && xs.startsWith('Follow up|Abaikan|Setujui'), `${xs} / ${xr}`);
  [xs, xr] = await A('kedaluwarsa', S.kdl, 'RW-KDL'); cek(`${nama}: Kedaluwarsa = Revisi (PC: Revisi tarif terbaru; riwayat: Buat quotation baru)`, mobile ? xs === xr && xs.startsWith('Revisi') : xs === 'Revisi tarif terbaru' && xr === 'Buat quotation baru', `${xs} / ${xr}`);
  [xs, xr] = await A('disetujui', S.setuju, 'RW-SETUJU'); cek(`${nama}: Disetujui sistem dan riwayat = Bagikan, Unduh`, xs === xr && xs.startsWith('Bagikan|Unduh'), `${xs} / ${xr}`);
  // pada HP tiap baris diakhiri Aksi lain; kolom Aksi PC punya menu ⋯
  if (mobile) cek('HP: tombol terakhir geser = Aksi lain', await p.$$eval('.qt-m-act', a => a.every(x => x.lastElementChild.textContent.includes('Aksi lain'))));
  else cek('desktop: tiap baris punya menu ⋯', await p.$$eval('tbody tr.cu-baris', r => r.every(x => x.querySelector('.qt-menu'))));
  // 3. filter lama "terkirim" = seluruh kelompok
  await p.evaluate(() => { window.__qt._Q.fStatus = 'terkirim'; window.__qt.gambar(); }); await p.waitForTimeout(250);
  cek(`${nama}: filter lama "terkirim" memuat semua yang belum diputuskan (7)`, (await baris()).length === 7);
  await p.evaluate(() => { window.__qt._Q.fStatus = ''; window.__qt.gambar(); });
  // 3b. masa berlaku dibandingkan dengan TANGGAL APPROVE, bukan hari ini: kdl2 sudah lewat hari ini
  const kdl2 = await buat(-100, 30), idK2 = await idDari(kdl2), berlaku2 = await p.evaluate(i => window.__qt._Repo.baca(i).berlakuSampai, idK2);
  await p.evaluate(i => { const b = document.createElement('button'); b.dataset.qt = 'setujui-cepat'; b.dataset.id = i; document.body.appendChild(b); b.click(); b.remove(); }, idK2); await p.waitForTimeout(400);
  cek(`${nama}: kedaluwarsa tetap membuka panel setujui dengan peringatan inline`, /Masa berlaku penawaran habis pada/.test(await p.$eval('.qs-pop', d => d.innerText).catch(() => '')));
  await p.evaluate(() => { document.querySelector('#qs-ok').disabled = false; document.querySelector('#qs-ok').click(); }); await p.waitForTimeout(500);
  let dlg = await p.$eval('.mr-konfirm:not(.qs-pop)', d => d.innerText.replace(/\s+/g, ' ')).catch(() => '');
  cek(`${nama}: konfirmasi dengan tanggal approve > masa berlaku menampilkan dialog kedaluwarsa`, /Tanggal approve yang dipilih/.test(dlg) && /Buat revisi/.test(dlg), dlg.slice(0, 200));
  await p.evaluate(() => document.querySelector('.mr-konfirm:not(.qs-pop) [data-x="batal"]').click()); await p.waitForTimeout(300);
  cek(`${nama}: batal dialog, panel setujui tetap terbuka`, !!(await p.$('.qs-pop')));
  await p.evaluate(() => document.querySelector('[data-qs=tutup]').click());
  const setujuiPada = (i, appr) => p.evaluate(async ({ i, appr }) => { try { await window.__qt._Repo.setujui(i, { appr, sampai: null, bentuk: 'terpisah', dokNama: 'x.pdf', dokData: 'data:application/pdf;base64,JVBERi0xLjQK', koreksi: null }); return ''; } catch (e) { return e.message; } }, { i, appr });
  const errHariIni = await setujuiPada(idK2, H);
  cek(`${nama}: Repo.setujui menolak approve setelah masa berlaku`, /Masa berlaku penawaran sudah habis/.test(errHariIni), errHariIni);
  const errSebelum = await setujuiPada(idK2, geser(-80));
  cek(`${nama}: Repo.setujui mengizinkan approve sebelum masa berlaku walau hari ini sudah lewat`, errSebelum === '' && await p.evaluate(i => window.__qt._Repo.baca(i).status === 'disetujui', idK2), errSebelum + ' berlaku ' + berlaku2);
  // 4. persetujuan quotation kedaluwarsa: dialog masa berlaku, bukan panel setujui
  const idK = await idDari(S.kdl); await lihat(); await tab('kedaluwarsa');
  if (mobile) { await p.evaluate(i => document.querySelector(`.qt-m-baris[data-mid="${i}"] [data-qt="m-aksi"]`).click(), idK); await p.waitForTimeout(500); await p.evaluate(i => document.querySelector(`.qt-sheet__seg [data-qt="setujui-cepat"][data-id="${i}"]`).click(), idK); }
  else await p.evaluate(i => document.querySelector(`[data-qt="setujui-cepat"][data-id="${i}"]`).click(), idK);
  await p.waitForTimeout(400);
  await p.evaluate(() => { const o = document.querySelector('#qs-ok'); if (o) { o.disabled = false; o.click(); } }); await p.waitForTimeout(500); // panel terbuka dulu; dialog muncul saat konfirmasi (approve hari ini > masa berlaku)
  dlg = await p.$eval('.mr-konfirm:not(.qs-pop)', d => d.innerText.replace(/\s+/g, ' ')).catch(() => '');
  cek(`${nama}: setujui kedaluwarsa menampilkan dialog masa berlaku (quotation form lini: tanpa kolom tarif sekarang)`, /Masa berlaku penawaran sudah habis/.test(dlg) && /Buat revisi \(periksa harga manual\)/.test(dlg) && !/Tarif sekarang|tidak tertaut/.test(dlg), dlg.slice(0, 400));
  await p.evaluate(() => document.querySelector('.mr-konfirm:not(.qs-pop) [data-x="ok"]').click()); await p.waitForTimeout(800);
  cek(`${nama}: "Buat revisi" membuat draf revisi`, await p.evaluate(i => window.__qt._Repo.semua().some(x => x.indukId === i && x.status === 'draf'), idK));
  // Repo.setujui menolak kedaluwarsa (lapisan data)
  const err = await p.evaluate(async i => { try { await window.__qt._Repo.setujui(i, { appr: window.__ISL.hariIni(), sampai: null, bentuk: 'terpisah', dokNama: 'x.pdf', dokData: 'data:application/pdf;base64,JVBERi0xLjQK', koreksi: null }); return ''; } catch (e) { return e.message; } }, idK);
  cek(`${nama}: Repo.setujui menolak quotation kedaluwarsa`, /Masa berlaku penawaran sudah habis/.test(err), err);
  // quotation yang digantikan revisi terkirim: hanya di Semua (konsisten dengan KPI "lainnya"), bukan Menunggu/Kedaluwarsa
  const dik = await p.evaluate(async i => { const Repo = window.__qt._Repo, d = Repo.semua().find(x => x.indukId === i && x.status === 'draf'); d.berlakuSampai = window.__ISL.hariIni().replace(/^\d{4}/, y => +y + 1); try { await Repo.simpanDraf(d); await Repo.kirim(Repo.baca(d.id)); return ''; } catch (e) { return e.message; } }, idK);
  await lihat(); await tab('menunggu'); const rM = await baris(); await tab('kedaluwarsa'); const rK = await baris(); await tab('');
  cek(`${nama}: digantikan revisi tidak masuk tab Menunggu/Kedaluwarsa`, !dik && !adaNomor(rM, S.kdl) && !adaNomor(rK, S.kdl) && !!adaNomor(await baris(), S.kdl), dik + ' ' + JSON.stringify(rM.map(r => r.teks.slice(0, 30))));
  const em = n => p.$eval(`[data-qt="m-tab"][data-v="${n}"] em`, e => e.textContent.trim());
  cek(`${nama}: hitungan tab Menunggu = daftar (3: awal, riwayat, revisi)`, await em('menunggu') === String(rM.length) && rM.length === 3, await em('menunggu'));
  // riwayat kedaluwarsa: menyetujui lewat dialog status juga diarahkan ke dialog masa berlaku
  await lihat(); await tab('kedaluwarsa');
  await p.evaluate(() => document.querySelector('[data-qt="rw-status"][data-id="rw3"]').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-qt="rw-set"][data-st="disetujui"]').click()); await p.waitForTimeout(500);
  dlg = await p.$eval('.mr-konfirm', d => d.innerText.replace(/\s+/g, ' ')).catch(() => '');
  cek(`${nama}: riwayat kedaluwarsa tidak bisa disetujui langsung (dialog + Buat quotation baru)`, /Masa berlaku penawaran sudah habis/.test(dlg) && /Buat quotation baru/.test(dlg) && !/tarif sekarang/i.test(dlg), dlg.slice(0, 160));
  await p.evaluate(() => document.querySelector('.mr-konfirm [data-x="batal"]').click());
  cek(`${nama}: status riwayat tidak berubah`, await p.evaluate(() => document.body.innerText.includes('RW-KDL')));
  // revisi tarif terbaru: tarif valas, tarif nonaktif, dan baris valas dilewati
  const sk = await p.evaluate(() => { const Q = window.__qt, t = Q._MR().tarif[0], b = { tarifKunci: Q._kunciTarif(t) }, hasil = {}, simpan = [t.mataUang, t.aktif];
    hasil.biasa = Q._hargaTarifSekarang(b).lewat || ''; t.mataUang = 'USD'; hasil.usd = Q._hargaTarifSekarang(b).lewat; t.mataUang = simpan[0];
    t.aktif = false; hasil.nonaktif = Q._hargaTarifSekarang(b).lewat; t.aktif = simpan[1]; hasil.asing = Q._hargaTarifSekarang({ ...b, asing: true }).lewat; return hasil; });
  cek(`${nama}: segar tarif melewati valas, nonaktif, dan baris valas`, sk.biasa === '' && sk.usd === 'valas' && sk.nonaktif === 'nonaktif' && sk.asing === 'valas', JSON.stringify(sk));
  cek(`${nama}: tanpa galat halaman`, galat.length === 0, galat.join(' | '));
  await c.close();
}

(async () => {
  const b = await chromium.launch();
  for (const [nama, vp, mobile] of (LAYAR ? [LAYAR] : [['HP', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]])) await jalan(nama, vp, mobile, b);
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
