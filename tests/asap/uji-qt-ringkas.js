// Uji opsi D (kecepatan login): daftar quotation dibaca dari qt_ringkas, isi lengkap dimuat saat dibuka, simpan tidak menimpa isi lengkap, cadangan baca penuh, batas 12 bulan.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-qt-ringkas.js [--tangkap=folder]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const TANGKAP = (process.argv.find((a) => a.startsWith('--tangkap=')) || '').slice(10);
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };

async function buka(b, { data, hp = false, bahasa = 'id', hash = 'quotation' }) {
  const c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 } }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
  await pasang(p, PUBLIK, { awal: data, bahasa });
  await p.goto('http://isl.test/app.html#' + hash, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__islDataSiap === true && window.__qt, null, { timeout: 15000 });
  return { c, p, galat };
}
const foto = async (p, n) => { if (TANGKAP) await p.screenshot({ path: path.join(TANGKAP, n + '.png') }); };
// quotation Terkirim lewat repositori aplikasi (sama dengan audit-tema.js); judul dibedakan agar mudah dikenali
const buatTerkirim = (p, judul) => p.evaluate(async (j) => {
  const Q = window.__qt._Q, Repo = window.__qt._Repo; window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo');
  e.formLini.s.rows[0][0].h20 = 45000; e.formLini.s.rows[0][0].h40 = 60000; e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = j; e.berlakuSampai = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10); window.ISLFL.sinkron(e);
  await Repo.simpanDraf(e); const x = await Repo.kirim(Repo.baca(e.id)); Q.edit = null; Q.kotor = false; return x.id;
}, judul);
const fs = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__FS || {})));

(async () => {
  const b = await chromium.launch();
  // 0. siapkan data: buat quotation lewat aplikasi, lalu salin isi server tiruan (qt_quotations + qt_ringkas) ke data awal sesi berikut
  let ids = [], S0;
  { const { c, p, galat } = await buka(b, { data: awal });
    for (const j of ['Penawaran Depo A', 'Penawaran Depo B', 'Penawaran Depo C']) ids.push(await buatTerkirim(p, j));
    S0 = await fs(p);
    const r = S0.qt_ringkas || {}, q = S0.qt_quotations || {};
    cek('simpan quotation menulis qt_ringkas di batch yang sama', ids.every((i) => r[i] && q[i]), JSON.stringify(Object.keys(r)));
    cek('qt_ringkas tanpa dokumenModel/formLini/_dok dan tanpa tanda _ringkas', ids.every((i) => !('dokumenModel' in r[i]) && !('formLini' in r[i]) && !('_dok' in r[i]) && !('_ringkas' in r[i]) && r[i].adaDokumenModel === true && r[i].jumlahBaris === q[i].baris.length && /^\d{4}-\d\d-\d\d$/.test(r[i].urutTgl)));
    cek('qt_quotations tetap lengkap', ids.every((i) => q[i].dokumenModel && q[i].formLini && !('_ringkas' in q[i])));
    cek('tanpa galat halaman (buat)', !galat.length, galat.join('|')); await c.close(); }
  // quotation lama (> 12 bulan): salinan dari yang ada, id dan tanggal diganti; ringkasnya diturunkan dari dokumen yang sama
  const lama = new Date(); lama.setFullYear(lama.getFullYear() - 2); const tglLama = lama.toISOString().slice(0, 10);
  const idLama = 'qt-lama-uji';
  const dataLama = JSON.parse(JSON.stringify(S0)); { const d = JSON.parse(JSON.stringify(S0.qt_quotations[ids[0]])); Object.assign(d, { dibuat: tglLama, dikirim: tglLama, tanggalTerbit: tglLama, judul: 'Penawaran Lama', nomor: 'ISL/QL/2412/001' });
    dataLama.qt_quotations[idLama] = d; const r = JSON.parse(JSON.stringify(S0.qt_ringkas[ids[0]])); Object.assign(r, { dibuat: tglLama, dikirim: tglLama, tanggalTerbit: tglLama, judul: 'Penawaran Lama', nomor: 'ISL/QL/2412/001', urutTgl: tglLama }); dataLama.qt_ringkas[idLama] = r; }
  const gabung = (s) => ({ ...awal, ...s });

  for (const hp of [true, false]) {
    const w = hp ? 'HP' : 'desktop';
    // 1. login membaca qt_ringkas, bukan qt_quotations; entri bertanda ringkas
    { const { c, p, galat } = await buka(b, { data: gabung(S0), hp });
      const log = await p.evaluate(() => window.__FS_LOG || []);
      cek(`[${w}] login membaca qt_ringkas`, log.includes('qt_ringkas'), log.join(','));
      cek(`[${w}] login tidak membaca qt_quotations`, !log.includes('qt_quotations'), log.join(','));
      const st = await p.evaluate((ii) => { const s = window.__qt._Repo.semua(); return { n: s.length, ringkas: s.every((x) => x._ringkas), ada: ii.every((i) => s.some((x) => x.id === i)) }; }, ids);
      cek(`[${w}] ${ids.length} quotation dimuat, semuanya bertanda _ringkas`, st.n === ids.length && st.ringkas && st.ada, JSON.stringify(st));
      cek(`[${w}] tombol 12 bulan tampil (data dimuat dengan saringan tanggal)`, await p.locator('#qt-root [data-qt=muat-lama]').count() === 1);
      cek(`[${w}] aksi cepat memakai adaDokumenModel (tanpa error)`, await p.locator('#qt-root').innerText().then((t) => /Penawaran Depo A|ISL\/QL/.test(t)));
      cek(`[${w}] tanpa galat halaman (login)`, !galat.length, galat.join('|'));
      // 2. buka detail: kerangka lalu isi lengkap
      await p.evaluate(() => { window.__FS_TUNDA_DOK = 1500; });
      await p.evaluate((i) => { window.__qt._Q.view = 'list'; window.__qt.gambar(); window.__qt.buka(i); }, ids[0]); await p.waitForTimeout(500);
      const t1 = await p.locator('#qt-root').innerText();
      cek(`[${w}] detail: judul dan info tampil, isi berupa kerangka "Memuat isi quotation…"`, /Memuat isi quotation…/.test(t1) && /PT Sinar Makmur Abadi/.test(t1) && /Informasi penawaran/.test(t1) && !/Layanan/.test(t1.replace(/Layanan penawaran/g, '')));
      await foto(p, `detail-memuat-${hp ? 'hp' : 'desktop'}`);
      await p.waitForFunction(() => !/Memuat isi quotation/.test(document.querySelector('#qt-root').innerText), null, { timeout: 8000 });
      const lengkap = await p.evaluate((i) => { const x = window.__qt._Repo.baca(i); return { ringkas: !!x._ringkas, dm: !!x.dokumenModel, fl: !!x.formLini, dok: !!document.querySelector('#qt-root [data-qt=lihat-dokumen]') }; }, ids[0]);
      cek(`[${w}] detail: isi lengkap dimuat dan dirender (dokumenModel, formLini, tombol dokumen)`, !lengkap.ringkas && lengkap.dm && lengkap.fl && lengkap.dok, JSON.stringify(lengkap));
      await p.evaluate(() => { window.__FS_TUNDA_DOK = 0; });
      // 3. mutasi tanpa membuka: Repo memuat isi lengkap dulu; server tidak ditimpa ringkasan, ringkas ikut diperbarui
      const before = await fs(p);
      await p.evaluate(async (i) => { await window.__qt._Repo.catatTindakLanjut(i, 'Sudah ditelepon, menunggu kabar', new Date().toISOString().slice(0, 10)); }, ids[1]);
      const after = await fs(p), q1 = after.qt_quotations[ids[1]], r1 = after.qt_ringkas[ids[1]];
      cek(`[${w}] simpan tindak lanjut: dokumenModel dan formLini di qt_quotations tetap`, !!q1.dokumenModel && !!q1.formLini && JSON.stringify(q1.dokumenModel) === JSON.stringify(before.qt_quotations[ids[1]].dokumenModel) && JSON.stringify(q1.formLini) === JSON.stringify(before.qt_quotations[ids[1]].formLini));
      cek(`[${w}] simpan tindak lanjut: qt_quotations berubah dan tanpa tanda _ringkas`, q1.log.length === before.qt_quotations[ids[1]].log.length + 1 && !('_ringkas' in q1));
      cek(`[${w}] simpan tindak lanjut: qt_ringkas ikut diperbarui, tetap ramping`, r1.log.length === q1.log.length && !('dokumenModel' in r1) && !('formLini' in r1) && !('_ringkas' in r1));
      cek(`[${w}] simpan tidak menyentuh quotation lain`, JSON.stringify(after.qt_quotations[ids[2]]) === JSON.stringify(before.qt_quotations[ids[2]]) && JSON.stringify(after.qt_ringkas[ids[2]]) === JSON.stringify(before.qt_ringkas[ids[2]]));
      // 4. pengaman: entri ringkas yang diubah langsung ditolak, server utuh
      const tolak = await p.evaluate(async (i) => { const reg = window.__ISL_REG; try { await window.__ISL.tulis(() => { reg.ambil().qt_quotations.find((x) => x.id === i).judul = 'TIMPA'; }, () => true); return 'tidak ditolak'; } catch (e) { return e.message; } }, ids[2]);
      const s4 = await fs(p);
      cek(`[${w}] simpan entri _ringkas ditolak dengan pesan jelas`, /Isi quotation .+ belum dimuat; buka ulang quotation lalu simpan lagi\./.test(tolak) && /ISL\/QL\//.test(tolak), tolak);
      cek(`[${w}] server tetap utuh setelah penolakan`, JSON.stringify(s4.qt_quotations[ids[2]]) === JSON.stringify(before.qt_quotations[ids[2]]));
      cek(`[${w}] tanpa galat halaman (buka/simpan)`, !galat.length, galat.join('|')); await c.close(); }
  }
  // 5. cadangan: jumlah qt_ringkas beda dari qt_quotations -> baca penuh, entri tanpa tanda
  { const d = JSON.parse(JSON.stringify(S0)); delete d.qt_ringkas[ids[2]];
    const { c, p } = await buka(b, { data: gabung(d), hp: true });
    const log = await p.evaluate(() => window.__FS_LOG || []);
    const s = await p.evaluate(() => window.__qt._Repo.semua());
    cek('cadangan: jumlah beda -> qt_quotations dibaca penuh', log.includes('qt_quotations'), log.join(','));
    cek('cadangan: entri lengkap (tanpa _ringkas, dokumenModel ada)', s.length === 3 && s.every((x) => !x._ringkas && x.dokumenModel));
    cek('cadangan: tanpa tombol 12 bulan', await p.locator('#qt-root [data-qt=muat-lama]').count() === 0);
    await c.close(); }
  // 6. batas 12 bulan (adegan 6): tombol, pencarian, English
  for (const hp of [true, false]) {
    const w = hp ? 'HP' : 'desktop';
    { const { c, p, galat } = await buka(b, { data: gabung(dataLama), hp });
      const n0 = await p.evaluate(() => window.__qt._Repo.semua().length);
      cek(`[${w}] 12 bulan: quotation lama tidak dimuat saat login`, n0 === 3 && !(await p.evaluate((i) => window.__qt._Repo.semua().some((x) => x.id === i), idLama)), 'n=' + n0);
      cek(`[${w}] 12 bulan: tombol dan catatan pencarian tampil`, await p.locator('#qt-root [data-qt=muat-lama]').innerText() === 'Tampilkan quotation lebih dari 12 bulan' && /Pencarian juga mencari quotation lama/.test(await p.locator('#qt-root').innerText()));
      await foto(p, `daftar-12-bulan-${hp ? 'hp' : 'desktop'}`);
      await p.click('#qt-root [data-qt=muat-lama]'); await p.waitForFunction((i) => window.__qt._Repo.semua().some((x) => x.id === i), idLama, { timeout: 5000 }); await p.waitForTimeout(300);
      cek(`[${w}] 12 bulan: klik tombol memuat yang lama dan tombol hilang`, await p.locator('#qt-root [data-qt=muat-lama]').count() === 0 && await p.locator('#qt-root').innerText().then((t) => /Penawaran Lama|ISL\/QL\/2412\/001/.test(t)));
      // memuat yang lama tidak membuat entri dianggap perubahan: simpan lain tetap jalan dan tidak menulis yang lama
      const seb = await fs(p);
      await p.evaluate(async (i) => { await window.__qt._Repo.tandai(i, true); }, ids[0]);
      const ses = await fs(p);
      cek(`[${w}] 12 bulan: simpan setelah memuat lama tidak menyentuh quotation lama`, JSON.stringify(ses.qt_quotations[idLama]) === JSON.stringify(seb.qt_quotations[idLama]) && JSON.stringify(ses.qt_ringkas[idLama]) === JSON.stringify(seb.qt_ringkas[idLama]) && !!ses.qt_quotations[ids[0]].perhatian);
      cek(`[${w}] tanpa galat halaman (12 bulan)`, !galat.length, galat.join('|')); await c.close(); }
  }
  { const { c, p } = await buka(b, { data: gabung(dataLama), hp: true });
    await p.fill('#qt-cari-m', 'lama'); await p.waitForFunction((i) => window.__qt._Repo.semua().some((x) => x.id === i), idLama, { timeout: 5000 });
    cek('pencarian pertama memuat quotation lama otomatis', await p.evaluate(() => window.__ISL.statusQtLama().sudahMuat === true));
    await c.close(); }
  { const { c, p } = await buka(b, { data: gabung(dataLama), hp: true, bahasa: 'en' });
    const t = await p.locator('#qt-root').innerText();
    cek('English: tombol dan catatan 12 bulan', /Show quotations older than 12 months/.test(t) && /Search also covers older quotations/.test(t), t.slice(0, 200));
    await p.evaluate(() => { window.__FS_TUNDA_DOK = 1500; });
    const id0 = await p.evaluate(() => window.__qt._Repo.semua()[0].id);
    await p.evaluate((i) => window.__qt.buka(i), id0); await p.waitForTimeout(500);
    cek('English: Loading quotation details…', /Loading quotation details…/.test(await p.locator('#qt-root').innerText()));
    await c.close(); }
  // 7. perbaikan peninjau: modal lama, pemulihan, penghapusan eksplisit, abaikan, cadangan
  { const d = JSON.parse(JSON.stringify(dataLama)); d.qt_quotations_modal = { ...(S0.qt_quotations_modal || {}), [idLama]: { nilai: { 'baris|0|modal': 777 } } };
    const { c, p, galat } = await buka(b, { data: gabung(d), hp: false });
    cek('modal lama: quotation lama tidak dimuat tetapi modalnya ada di server tiruan', !(await p.evaluate((i) => window.__qt._Repo.semua().some((x) => x.id === i), idLama)) && !!(await fs(p)).qt_quotations_modal[idLama]);
    await p.evaluate(async (i) => { await window.__qt._Repo.tandai(i, true); }, ids[0]);
    let sv = await fs(p);
    cek('modal lama: simpan apa saja tidak menghapus modal dan dokumen quotation >12 bulan', !!sv.qt_quotations_modal[idLama] && !!sv.qt_quotations[idLama] && !!sv.qt_ringkas[idLama]);
    // pemulihan setelah simpan gagal berbarengan dengan muat lama: entri lama tetap, simpan berikut tidak menghapusnya
    await p.evaluate(async () => { const t = window.__ISL.tulis(() => {}, () => false).catch(() => 'gagal'); const m = window.__ISL.muatQtLama(window.__qt._Repo.tambahLama); await Promise.all([t, m]); });
    cek('race: entri lama termuat walau simpan gagal bersamaan', await p.evaluate((i) => window.__qt._Repo.semua().some((x) => x.id === i), idLama));
    await p.evaluate(async (i) => { await window.__qt._Repo.tandai(i, false); }, ids[0]);
    sv = await fs(p);
    cek('race: simpan berikutnya tidak menghapus quotation lama', !!sv.qt_quotations[idLama] && !!sv.qt_ringkas[idLama] && !!sv.qt_quotations_modal[idLama]);
    // pengaman umum: entri hilang dari memori (bukan lewat hapus eksplisit) tidak pernah dihapus dari server
    await p.evaluate(() => { const reg = window.__ISL_REG, sn = reg.ambil(); sn.qt_quotations = sn.qt_quotations.filter((x) => x.id !== 'qt-lama-uji'); reg.pulihkan(sn); });
    await p.evaluate(async (i) => { await window.__qt._Repo.tandai(i, true); }, ids[0]);
    sv = await fs(p);
    cek('pengaman: quotation hilang dari memori tidak terhapus di server', !!sv.qt_quotations[idLama] && !!sv.qt_ringkas[idLama] && !!sv.qt_quotations_modal[idLama]);
    // hapus eksplisit tetap bekerja (draf)
    const idD = await p.evaluate(async () => { const Q = window.__qt._Q; window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo'); e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.judul = 'Draf hapus'; window.ISLFL.sinkron(e); await window.__qt._Repo.simpanDraf(e); const id = e.id; Q.edit = null; Q.kotor = false; return id; });
    cek('hapus eksplisit: draf tersimpan di qt_quotations dan qt_ringkas', !!(await fs(p)).qt_quotations[idD] && !!(await fs(p)).qt_ringkas[idD]);
    await p.evaluate(async (i) => { await window.__qt._Repo.hapusDraf(i); }, idD);
    sv = await fs(p);
    cek('hapus eksplisit: hapusDraf menghapus quotation dan ringkasnya, yang lain utuh', !sv.qt_quotations[idD] && !sv.qt_ringkas[idD] && !!sv.qt_quotations[idLama]);
    // abaikan cepat dan massal pada entri ringkas (item {x, rw})
    const hasil = await p.evaluate(async ([a, b2, c2]) => { const R = window.__qt._Repo; const it = (id) => ({ x: R.baca(id), rw: false });
      await R.abaikan([it(a)]); const satu = R.baca(a).status; await R.abaikan([it(b2), it(c2)]); return { satu, dua: [R.baca(b2).status, R.baca(c2).status] }; }, ids);
    sv = await fs(p);
    cek('abaikan cepat dan massal entri ringkas berhasil', hasil.satu === 'diabaikan' && hasil.dua.every((x) => x === 'diabaikan') && ids.every((i) => sv.qt_quotations[i].status === 'diabaikan' && sv.qt_ringkas[i].status === 'diabaikan' && !!sv.qt_quotations[i].dokumenModel && !!sv.qt_quotations[i].formLini), JSON.stringify(hasil));
    cek('tanpa galat halaman (perbaikan)', !galat.length, galat.join('|')); await c.close(); }
  // cadangan lokal: entri ringkas tidak ikut; pemulihan melewati salinan ringkas
  { const { c, p } = await buka(b, { data: gabung(S0), hp: false });
    const n0 = await p.evaluate(async () => { await window.ISLCadangan.simpanSekarang('fase2'); return ((await window.ISLCadangan.gabungTerbaru()).koleksi.qt_quotations || []).length; });
    cek('cadangan lokal: entri ringkas tidak ikut disimpan', n0 === 0, 'n=' + n0);
    await p.evaluate((i) => window.__qt.buka(i), ids[0]); await p.waitForFunction((i) => !window.__qt._Repo.baca(i)._ringkas, ids[0], { timeout: 5000 });
    const n1 = await p.evaluate(async () => { await window.ISLCadangan.simpanSekarang('fase2'); return ((await window.ISLCadangan.gabungTerbaru()).koleksi.qt_quotations || []).length; });
    cek('cadangan lokal: entri yang sudah lengkap ikut disimpan', n1 === 1, 'n=' + n1);
    const rr = await p.evaluate(async (i) => { const a = await window.ISLCadangan.analisaPemulihan({ format: 'isl-hub-cadangan', versi: 1, koleksi: { qt_quotations: [{ id: i, nomor: 'X', status: 'terkirim', adaDokumenModel: true, jumlahBaris: 1, urutTgl: '2026-01-01', baris: [] }] } }); return { rencana: a.rencana.length, lewat: (a.ringkas.find((r) => r.koleksi === 'qt_quotations') || {}).lewat }; }, ids[1]);
    cek('pemulihan melewati salinan ringkas (tidak menimpa isi lengkap)', rr.rencana === 0 && rr.lewat === 1, JSON.stringify(rr));
    await c.close(); }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
