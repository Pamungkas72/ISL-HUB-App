// Uji opsi B (kecepatan login): buka ulang memakai salinan perangkat lalu hanya mengunduh dokumen yang berubah (diubahServer > sinkron terakhir),
// dokumen terhapus dideteksi lewat cek jumlah, salinan > 7 hari dibaca penuh, simpan tetap lolos verifikasi dan tidak menulis ulang dokumen yang tidak berubah.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-sinkron-delta.js
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const klon = (x) => JSON.parse(JSON.stringify(x));
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
// koleksi yang dibaca saat login (app-store, db-firebase); salinan cuma boleh dibaca delta untuk semuanya
const LOGIN = ['master_tarif', 'vendor', 'lini_bisnis', 'satuan_baku', 'harga_standar', 'trucking_trailer_zona', 'distribusi_kecil_lokasi', 'depo_lokasi', 'warehouse_fasilitas', 'open_yard_lokasi', 'profil_fasilitas', 'cu_customers', 'cu_rates', 'cu_paket', 'qt_ringkas', 'qt_orders', 'qt_templates', 'qt_pengaturan', 'qt_counters', 'layanan_tambahan', 'qt_riwayat', 'format_lini'];
const MASTER = 'codcodan1@gmail.com', KUNCI = 'app:u-codcodan1:m';

// penanda waktu server pada semua dokumen yang belum punya (data contoh dianggap sudah pernah ditulis)
const stempel = (s, iso) => { Object.values(s).forEach((kol) => Object.values(kol).forEach((d) => { if (!d.diubahServer) d.diubahServer = iso; })); return s; };
const fs = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__FS || {})));
const rekIDB = (p, k) => p.evaluate((k) => new Promise((ok) => { const r = indexedDB.open('islhub-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('salinan'); r.onsuccess = () => { const g = r.result.transaction('salinan').objectStore('salinan').get(k); g.onsuccess = () => { r.result.close(); ok(g.result || null); }; }; }), k);
const tulisIDB = (p, k, rek) => p.evaluate(([k, rek]) => new Promise((ok) => { const r = indexedDB.open('islhub-cache', 1); r.onsuccess = () => { const t = r.result.transaction('salinan', 'readwrite'); t.objectStore('salinan').put(rek, k); t.oncomplete = () => { r.result.close(); ok(true); }; }; }), [k, rek]);

async function buka(c, { data, email = MASTER, hash = 'quotation' }) {
  const p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
  await pasang(p, PUBLIK, { awal: data, email });
  await p.addInitScript(() => { window.__ISL_TRANSISI_UJI = 0; }); // tanggal transisi produksi tidak berlaku di uji
  await p.addInitScript(() => { try { sessionStorage.setItem('islhub-notif-cache', JSON.stringify({ t: Date.now(), items: [] })); } catch (e) {} }); // lonceng (notifikasi.js) membaca penuh sendiri; diam-kan supaya hitungan bacaan hanya milik login
  await p.addInitScript(() => { window.addEventListener('isl:data-segar', () => { window.__BACA_SEGAR = JSON.parse(JSON.stringify(window.__FS_BACA || [])); }); }); // bacaan sampai server selesai (tanpa lonceng dll.)
  await p.goto('http://isl.test/app.html#' + hash, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__islDataSiap === true && window.__islSegar === true && window.__qt, null, { timeout: 15000 });
  return { p, galat };
}
const bacaan = (p) => p.evaluate(() => window.__BACA_SEGAR || window.__FS_BACA || []);
const baca = (b, kol) => b.filter((x) => x.kol === kol);
const penuhLogin = (b) => b.filter((x) => LOGIN.includes(x.kol) && !x.delta).map((x) => x.kol);
// semua koleksi login yang dibaca ada bacaan penuhnya, dan koleksi inti ikut (lonceng setelah login boleh membaca delta)
const semuaPenuh = (b) => ['cu_customers', 'master_tarif', 'qt_ringkas'].every((k) => penuhLogin(b).includes(k)) && LOGIN.every((k) => !baca(b, k).length || penuhLogin(b).includes(k));
const deltaLogin = (b) => b.filter((x) => LOGIN.includes(x.kol) && x.delta);
const buatTerkirim = (p, judul) => p.evaluate(async (j) => {
  const Q = window.__qt._Q, Repo = window.__qt._Repo; window.__qt.baru('c1'); const e = Q.edit; window.ISLFL.terapkanAwal(e, 'depo');
  e.formLini.s.rows[0][0].h20 = 45000; e.formLini.s.rows[0][0].h40 = 60000; e.customerNama = 'PT Sinar Makmur Abadi'; e.customerId = 'c1'; e.picNama = 'Budi'; e.judul = j; e.berlakuSampai = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10); window.ISLFL.sinkron(e);
  await Repo.simpanDraf(e); const x = await Repo.kirim(Repo.baca(e.id)); Q.edit = null; Q.kotor = false; return x.id;
}, judul);
const memori = (p) => p.evaluate(() => { const r = window.__ISL_REG.ambil(); return { cust: Object.fromEntries(r.cu_customers.map((c) => [c.id, c])), qt: window.__qt._Repo.semua().map((q) => ({ id: q.id, judul: q.judul })) }; });

(async () => {
  const b = await chromium.launch();
  // 0. siapkan 3 quotation lewat aplikasi, lalu pakai isi server tiruannya sebagai data awal
  let S0, ids = [];
  { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); const { p, galat } = await buka(c, { data: awal });
    for (const j of ['Penawaran A', 'Penawaran B', 'Penawaran C']) ids.push(await buatTerkirim(p, j));
    S0 = stempel(await fs(p), '2026-11-01T00:00:00.000Z');
    cek('siapkan: tulis aplikasi memberi diubahServer pada quotation dan ringkas', ids.every((i) => S0.qt_quotations[i].diubahServer > '2026-11-02' && S0.qt_ringkas[i].diubahServer > '2026-11-02'));
    cek('siapkan: ringkas tidak menyalin diubahServer milik quotation (punya sendiri)', ids.every((i) => S0.qt_ringkas[i].diubahServer !== undefined));
    cek('siapkan: tanpa galat halaman', !galat.length, galat.join('|')); await c.close(); }

  // 1. buka pertama: tanpa salinan, semua dibaca penuh; salinan membawa buku
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  let S1, T2;
  { const { p, galat } = await buka(c, { data: S0 }); const bc = await bacaan(p);
    cek('buka 1: semua koleksi login dibaca penuh (belum ada salinan)', semuaPenuh(bc), JSON.stringify(penuhLogin(bc)));
    let rek = null; for (let i = 0; i < 40 && !rek; i++) { rek = await rekIDB(p, KUNCI); if (!rek) await tunggu(100); }
    cek('buka 1: salinan tersimpan versi 2 dengan buku per koleksi', !!rek && rek.versi === 2 && rek.nilai.buku && rek.nilai.buku.kol.cu_customers && rek.nilai.buku.kol.master_tarif && rek.nilai.buku.kol.qt_ringkas && rek.nilai.buku.kol.cu_customers.maks > 0, rek ? Object.keys(rek.nilai.buku || {}).join() : 'tanpa salinan');
    cek('buka 1: dokumen salinan tanpa diubahServer (tidak masuk memori)', !JSON.stringify(rek.nilai.fase2).includes('diubahServer'));
    cek('buka 1: tanpa galat halaman', !galat.length, galat.join('|'));
    S1 = await fs(p); await p.close(); }
  await tunggu(30); T2 = new Date().toISOString();
  // orang lain: ubah satu customer, tambah satu customer, ubah satu quotation (dokumen + ringkas)
  S1.cu_customers.c1.nama = 'PT Diubah Orang Lain'; S1.cu_customers.c1.diubahServer = T2;
  S1.cu_customers['c-baru'] = { ...klon(S1.cu_customers.c2), nama: 'PT Baru Orang Lain', diubahServer: T2 };
  for (const kol of ['qt_quotations', 'qt_ringkas']) { S1[kol][ids[0]].judul = 'Judul Diubah Orang Lain'; S1[kol][ids[0]].diubahServer = T2; }

  // 2. buka kedua: tampil dari salinan, hanya dokumen berubah yang diunduh
  let S2, ringkasan;
  { const { p, galat } = await buka(c, { data: S1 }); const bc = await bacaan(p), m = await memori(p);
    cek('buka 2: tidak ada koleksi login yang dibaca penuh', penuhLogin(bc).length === 0, penuhLogin(bc).join(','));
    cek('buka 2: customer hanya mengunduh yang berubah (c1 dan c-baru)', JSON.stringify([...baca(bc, 'cu_customers')[0].ids].sort()) === JSON.stringify(['c-baru', 'c1']), JSON.stringify(baca(bc, 'cu_customers')));
    cek('buka 2: tarif Master Rate tidak mengunduh dokumen apa pun', baca(bc, 'master_tarif').length === 1 && baca(bc, 'master_tarif')[0].ids.length === 0 && baca(bc, 'master_tarif')[0].delta);
    cek('buka 2: ringkas quotation hanya yang berubah', JSON.stringify(baca(bc, 'qt_ringkas')[0].ids) === JSON.stringify([ids[0]]), JSON.stringify(baca(bc, 'qt_ringkas')));
    const totalDok = deltaLogin(bc).reduce((n, x) => n + x.ids.length, 0);
    cek('buka 2: total dokumen diunduh sangat sedikit', totalDok <= 4, String(totalDok));
    cek('buka 2: dokumen diubah orang lain muncul (nama customer, judul quotation)', m.cust.c1.nama === 'PT Diubah Orang Lain' && m.qt.find((q) => q.id === ids[0]).judul === 'Judul Diubah Orang Lain', JSON.stringify(m.qt));
    cek('buka 2: dokumen baru orang lain muncul dan yang tidak berubah tetap ada', m.cust['c-baru'] && m.cust.c2 && m.qt.length === 3, Object.keys(m.cust).join());
    cek('buka 2: memori tanpa field diubahServer', !Object.values(m.cust).some((x) => 'diubahServer' in x));
    // e. simpan setelah sinkron: lolos verifikasi, hanya dokumen yang diubah ditulis
    const sebelum = await fs(p);
    const hasil = await p.evaluate(() => window.__ISL.tulis(() => { window.__ISL_REG.ambil().cu_customers.find((x) => x.id === 'c2').catatan = 'diubah-uji-delta'; }, () => true).then(() => 'ok', (e) => String(e.message)));
    cek('simpan setelah sinkron lolos verifikasi', hasil === 'ok', hasil);
    S2 = await fs(p);
    const ubah = []; for (const kol of Object.keys(S2)) for (const id of Object.keys(S2[kol])) if (JSON.stringify(S2[kol][id]) !== JSON.stringify((sebelum[kol] || {})[id]) && kol + '/' + id !== 'qt_pengaturan/utama') ubah.push(kol + '/' + id); // pengaturan utama dinormalkan ulang oleh aplikasi sejak sebelum sinkron delta (sama tanpa delta)
    cek('simpan hanya menulis dokumen yang berubah (c2); c1 dari orang lain tidak ditimpa', ubah.join() === 'cu_customers/c2', ubah.join());
    cek('simpan memberi diubahServer baru pada c2 dan tanpa mengubah isi lain', S2.cu_customers.c2.diubahServer > T2 && S2.cu_customers.c2.catatan === 'diubah-uji-delta' && S2.cu_customers.c1.nama === 'PT Diubah Orang Lain');
    cek('buka 2: tanpa galat halaman', !galat.length, galat.join('|')); ringkasan = bc; await p.close(); }

  // 2b. perubahan sendiri (c2) terbaca di buka berikutnya lewat delta
  await tunggu(30);
  { const { p } = await buka(c, { data: S2 }); const bc = await bacaan(p), m = await memori(p);
    cek('buka 3: perubahan sendiri (c2) dibaca lewat delta', penuhLogin(bc).length === 0 && JSON.stringify(baca(bc, 'cu_customers')[0].ids) === JSON.stringify(['c2']) && m.cust.c2.catatan === 'diubah-uji-delta', JSON.stringify(baca(bc, 'cu_customers')));
    await p.close(); }

  // 3. dokumen dihapus orang lain: cek jumlah -> hanya koleksi itu dibaca penuh
  const S3 = klon(S2); delete S3.cu_customers.c2;
  { const { p } = await buka(c, { data: S3 }); const bc = await bacaan(p), m = await memori(p);
    cek('hapus: koleksi customer dibaca penuh (jumlah beda), tidak ada koleksi lain', JSON.stringify(penuhLogin(bc)) === JSON.stringify(['cu_customers']), JSON.stringify(penuhLogin(bc)));
    cek('hapus: dokumen terhapus hilang dari memori', !m.cust.c2 && m.cust.c1 && m.cust['c-baru'], Object.keys(m.cust).join());
    cek('hapus: koleksi lain tetap delta', deltaLogin(bc).some((x) => x.kol === 'master_tarif') && deltaLogin(bc).some((x) => x.kol === 'qt_ringkas'));
    await p.close(); }

  // 4. salinan > 7 hari: baca penuh semua
  { const { p } = await buka(c, { data: S3 }); await tunggu(400); const rek = await rekIDB(p, KUNCI); rek.waktu = Date.now() - 8 * 864e5; await tulisIDB(p, KUNCI, rek); await p.close(); }
  { const { p } = await buka(c, { data: S3 }); const bc = await bacaan(p);
    cek('salinan 8 hari: semua koleksi login dibaca penuh', semuaPenuh(bc), JSON.stringify(penuhLogin(bc)));
    await p.close(); }
  // 4b. satu koleksi terakhir dibaca penuh > 7 hari: hanya koleksi itu dibaca penuh
  { const { p } = await buka(c, { data: S3 }); await tunggu(400); const rek = await rekIDB(p, KUNCI); rek.nilai.buku.kol.cu_customers.penuh = Date.now() - 8 * 864e5; await tulisIDB(p, KUNCI, rek); await p.close(); }
  { const { p } = await buka(c, { data: S3 }); const bc = await bacaan(p);
    cek('koleksi > 7 hari sejak baca penuh: hanya koleksi itu dibaca penuh', JSON.stringify(penuhLogin(bc)) === JSON.stringify(['cu_customers']), JSON.stringify(penuhLogin(bc)));
    await p.close(); }
  // 4c. versi format beda: salinan dibuang, baca penuh
  { const { p } = await buka(c, { data: S3 }); await tunggu(400); const rek = await rekIDB(p, KUNCI); rek.versi = 1; await tulisIDB(p, KUNCI, rek); await p.close(); }
  { const { p } = await buka(c, { data: S3 }); const bc = await bacaan(p);
    cek('versi format beda: semua koleksi login dibaca penuh', semuaPenuh(bc), JSON.stringify(penuhLogin(bc)));
    await p.close(); }
  await c.close();

  // 5. akun sales hanya melihat miliknya (saringan pemilik tetap berlaku di delta)
  { const data = klon(S0); data.pengguna['u-budi'] = { email: 'budi@isl.test', nama: 'Budi', peran: 'sales', status: 'aktif', kodeSales: 'BUD' };
    for (const kol of ['qt_quotations', 'qt_ringkas']) { data[kol][ids[0]].pemilikUid = 'u-budi'; data[kol][ids[1]].pemilikUid = 'u-lain'; data[kol][ids[2]].pemilikUid = 'u-lain'; }
    const cs = await b.newContext({ viewport: { width: 390, height: 844 } });
    { const { p, galat } = await buka(cs, { data, email: 'budi@isl.test' }); const m = await memori(p);
      cek('sales buka 1: hanya quotation miliknya', m.qt.length === 1 && m.qt[0].id === ids[0], JSON.stringify(m.qt));
      let rek = null; for (let i = 0; i < 40 && !rek; i++) { rek = await rekIDB(p, 'app:u-budi:s'); if (!rek) await tunggu(100); }
      cek('sales buka 1: buku ringkas per pemilik', !!rek && !!rek.nilai.buku.kol['qt_ringkas:u-budi'], rek ? Object.keys(rek.nilai.buku.kol).join() : '');
      cek('sales buka 1: tanpa galat halaman', !galat.length, galat.join('|')); await p.close(); }
    await tunggu(30); const T3 = new Date().toISOString(); const d2 = klon(data);
    for (const kol of ['qt_quotations', 'qt_ringkas']) { d2[kol][ids[0]].judul = 'Milik Budi Diubah'; d2[kol][ids[0]].diubahServer = T3; d2[kol][ids[1]].judul = 'Milik Lain Diubah'; d2[kol][ids[1]].diubahServer = T3; }
    { const { p } = await buka(cs, { data: d2, email: 'budi@isl.test' }); const bc = await bacaan(p), m = await memori(p), r = baca(bc, 'qt_ringkas');
      cek('sales buka 2: delta ringkas hanya milik sendiri', r.length === 1 && r[0].delta && JSON.stringify(r[0].ids) === JSON.stringify([ids[0]]), JSON.stringify(r));
      cek('sales buka 2: perubahan miliknya muncul, milik orang lain tidak pernah terlihat', m.qt.length === 1 && m.qt[0].judul === 'Milik Budi Diubah', JSON.stringify(m.qt));
      cek('sales buka 2: tidak ada koleksi login dibaca penuh', penuhLogin(bc).length === 0, penuhLogin(bc).join(','));
      await p.close(); }
    await cs.close(); }

  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
