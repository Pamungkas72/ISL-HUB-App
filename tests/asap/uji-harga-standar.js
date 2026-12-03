// Uji harga jual standar per layanan (docs/kesepakatan/harga-jual-standar.md) di aplikasi ASLI dengan Firebase tiruan, HP dan desktop.
// Jalankan: NODE_PATH=$(npm root -g) node tests/asap/uji-harga-standar.js [hp|desktop]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const H = require('../../public/js/harga-standar.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const MASTER = 'codcodan1@gmail.com', SALES = 'sales@isl.test', LIHAT = 'lihat@isl.test';
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const tunggu = (p, ms = 400) => p.waitForTimeout(ms);

// data contoh + tambahan minimal: vendor kedua untuk storage 20ft (uji modal tertinggi), tarif valas dan nonaktif yang harus diabaikan
const data = (peranSales = false) => {
  const a = JSON.parse(JSON.stringify(awal));
  const dasar = a.master_tarif.t1;
  a.vendor.v3 = { nama: 'Depo Baru', namaLengkap: 'PT Depo Baru', aktif: true, liniBisnis: ['depo'] };
  a.master_tarif.t97 = { ...dasar, vendorId: 'v3', kunci: 't97', hargaMin: 42000 }; a.master_modal.t97 = { modal: 35000 };
  a.master_tarif.t98 = { ...dasar, vendorId: 'v3', layanan: 'storage_container_dry_usd', kunci: 't98', mataUang: 'USD', hargaMin: 900000 }; a.master_modal.t98 = { modal: 900000 };
  a.master_tarif.t99 = { ...dasar, vendorId: 'v3', kunci: 't99', aktif: false, hargaMin: 800000 }; a.master_modal.t99 = { modal: 800000 };
  a.master_tarif.t98.layanan = dasar.layanan; // layanan sama: harus tetap satu kelompok, tetapi valas diabaikan
  if (peranSales) {
    a.pengguna['u-sales'] = { email: SALES, nama: 'Sales Uji', peran: 'sales', status: 'aktif', kodeSales: 'SLS-01' };
    a.pengguna['u-lihat'] = { email: LIHAT, nama: 'Lihat Uji', peran: 'lihat', status: 'aktif' };
    a.harga_standar = { x: { lini: 'depo', kunci: H.kunci({ ...dasar, layanan: 'lolo_full', dimensi: { ukuran: '20ft' }, satuanKode: 'per_kontainer' }), harga: 130000, diubahOleh: 'Ega', diubahPada: '2026-12-02' } };
  }
  return a;
};
const bukaLiniHS = async (p, hp) => {
  await p.goto('http://isl.test/app.html#master-rate'); await tunggu(p, 2500);
  await p.evaluate(() => document.querySelector('[data-aksi="tab"][data-v="lini"]').click()); await tunggu(p, 500);
  if (hp) { await p.evaluate(() => document.querySelector('[data-aksi="m-aksi-lini"][data-k="depo"]').click()); await tunggu(p, 500); }
  await p.evaluate(() => document.querySelector('[data-aksi="hs-buka"][data-k="depo"]').click()); await tunggu(p, 500);
};
const input = (p, nama) => p.locator(`input[data-hs][aria-label="Harga standar ${nama}"]`);
const saranBaris = (p, nama, ukuran) => p.evaluate(({ nama, ukuran }) => {
  const f = window.__qt._f, R = window.__qt._R; window.__qt.baru('c1');
  const s = f.mrLayananLini('depo').find((x) => x.layananNama === nama && (x.dimensi || {}).ukuran === ukuran), b = f.barisDariLayanan(s, window.__qt._Q.edit, false);
  return { saran: R.jualSaran(b), modal: b.modal, hm: b.hargaMinMR };
}, { nama, ukuran }).then(async (r) => { await keMR(p); return r; });
// __qt.baru pindah ke halaman Quotation (Master Rate tersembunyi); kembali ke Master Rate sebelum mengisi kolom lagi
const keMR = async (p) => { if (await p.evaluate(() => !document.getElementById('mr-kontainer')?.classList.contains('hidden') && location.hash.startsWith('#master-rate'))) return; await p.evaluate(() => { location.hash = '#quotation'; }); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = '#master-rate'; }); await p.waitForTimeout(1500); };

(async () => {
  const br = await chromium.launch(), galat = [];
  const layar = process.argv.includes('hp') ? ['hp'] : process.argv.includes('desktop') ? ['desktop'] : ['hp', 'desktop'];
  for (const L of layar) {
    const hp = L === 'hp', vp = hp ? { width: 390, height: 844 } : { width: 1280, height: 900 };
    const baru = async (email, aw) => { const c = await br.newContext({ viewport: vp, isMobile: hp, hasTouch: hp }); const p = await c.newPage(); p.on('pageerror', (e) => galat.push(L + ' ' + e.message)); await pasang(p, PUBLIK, { email, awal: aw, nama: email === MASTER ? 'Ega' : 'Sales Uji' }); return p; };

    // ---- helper murni (page.evaluate) ----
    let p = await baru(MASTER, data()); await p.goto('http://isl.test/app.html#master-rate'); await tunggu(p, 2500);
    const u = await p.evaluate(() => {
      const X = window.ISLHargaStandar, t = { liniBisnisId: 'depo', layanan: 'lolo', kategoriId: 'k1', satuanKode: 'per_kontainer', dimensi: { ukuran: '20ft', b: 'x' } };
      const a = X.saran({ standar: 500000, grup: [{ aktif: true, modal: 100000 }], markup: 20, kelola: true });
      const b = X.saran({ standar: null, grup: [{ modal: 100000 }, { modal: 150100 }, { modal: 900000, mataUang: 'USD' }, { modal: 800000, aktif: false }], markup: 20, kelola: true });
      const c = X.saran({ standar: null, grup: [{ hargaMin: 120000 }, { hargaMin: 181000 }], markup: 20, kelola: false });
      const d = X.saran({ standar: 100000, grup: [{ modal: 100000 }], markup: 20, kelola: true });
      const e = X.saran({ standar: null, grup: [{ modal: 100000 }, { modal: 999000 }], markup: 20, kelola: true, berlaku: (x) => x.modal < 500000 });
      return { bulat: [X.bulat(1000), X.bulat(1001), X.bulat(120120), X.bulat(42000.4)], mk: [X.markupBawaan('depo'), X.markupBawaan('lain')], a, b, c, d, e,
        kunciUrutan: X.kunci(t) === X.kunci({ ...t, dimensi: { b: 'x', ukuran: '20ft' } }), kunciBeda: X.kunci(t) !== X.kunci({ ...t, kategoriId: 'k2' }), idDok: X.idDok(X.kunci(t)).includes('/') };
    });
    cek(`[${L}] helper: pembulatan Rp1.000`, JSON.stringify(u.bulat) === '[1000,2000,121000,43000]', JSON.stringify(u.bulat));
    cek(`[${L}] helper: markup bawaan Depo 20, lain 15`, JSON.stringify(u.mk) === '[20,15]');
    cek(`[${L}] helper: standar dipakai bila ada`, u.a.nilai === 500000 && !u.a.dibawah);
    cek(`[${L}] helper: kosong = modal tertinggi IDR aktif x markup, ceil 1000 (valas dan nonaktif diabaikan)`, u.b.nilai === 181000 && u.b.standar === null, JSON.stringify(u.b));
    cek(`[${L}] helper: sales memakai hargaMin tertinggi, bukan modal`, u.c.nilai === 181000, JSON.stringify(u.c));
    cek(`[${L}] helper: standar di bawah batas bawah ditandai`, u.d.dibawah === true && u.d.otomatis === 120000);
    cek(`[${L}] helper: tarif kedaluwarsa tidak dihitung`, u.e.nilai === 120000, JSON.stringify(u.e));
    cek(`[${L}] helper: kunci tak bergantung urutan dimensi, beda kategori beda kunci, id dokumen tanpa "/"`, u.kunciUrutan && u.kunciBeda && !u.idDok);

    // ---- master: bagian Harga jual standar ----
    await bukaLiniHS(p, hp);
    const teks = await p.evaluate(() => document.querySelector('#mr-isi').innerText);
    cek(`[${L}] master: bagian "Depo Container · Harga jual standar" tampil`, /Harga jual standar/.test(teks) && /Depo/.test(teks), teks.slice(0, 120));
    cek(`[${L}] master: 4 layanan (storage dan lolo 20/40), satu baris per kelompok walau 2 vendor`, await p.locator('input[data-hs]').count() === 4, String(await p.locator('input[data-hs]').count()));
    cek(`[${L}] master: batas bawah tampil (42rb storage 20ft dari modal vendor tertinggi 35.000)`, /42rb/.test(teks) && (hp ? /batas bawah 42rb/.test(teks) : /Batas bawah/.test(teks)), teks.slice(0, 300));
    cek(`[${L}] master: placeholder otomatis`, (await input(p, 'Storage Container Dry 20ft').getAttribute('placeholder')) === 'otomatis 42rb' && (await input(p, 'LOLO FULL 20ft').getAttribute('placeholder')) === 'otomatis 120rb');
    cek(`[${L}] master: tidak terlihat horizontal scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    // isi standar lolo 20ft: tersimpan di Firestore tiruan dengan nama akun (bukan email)
    await input(p, 'LOLO FULL 20ft').fill('130000'); await input(p, 'LOLO FULL 20ft').press('Enter'); await tunggu(p, 700);
    let fs = await p.evaluate(() => Object.values(window.__FS.harga_standar || {}));
    cek(`[${L}] master: standar tersimpan (130000) dengan diubahOleh nama, bukan email`, fs.length === 1 && fs[0].harga === 130000 && fs[0].lini === 'depo' && fs[0].diubahOleh.length > 0 && !/@/.test(fs[0].diubahOleh) && !!fs[0].diubahPada, JSON.stringify(fs));
    cek(`[${L}] master: kolom menampilkan angka tersimpan`, (await input(p, 'LOLO FULL 20ft').inputValue()) === '130.000');
    // di bawah batas bawah: tetap tersimpan, ada lencana
    await input(p, 'Storage Container Dry 20ft').fill('40000'); await input(p, 'Storage Container Dry 20ft').press('Enter'); await tunggu(p, 700);
    cek(`[${L}] master: standar di bawah batas bawah tetap tersimpan`, (await p.evaluate(() => Object.values(window.__FS.harga_standar).map((d) => d.harga).sort())).join() === '130000,40000');
    cek(`[${L}] master: lencana "di bawah batas bawah" muncul hanya di baris itu`, await p.locator('.hs-bawah').count() === 1);
    // saran quotation memakai standar; kosong = modal tertinggi x markup
    let s1 = await saranBaris(p, 'LOLO FULL', '20ft'), s2 = await saranBaris(p, 'LOLO FULL', '40ft'), s3 = await saranBaris(p, 'Storage Container Dry', '20ft');
    cek(`[${L}] quotation: saran = standar (130.000) walau modal 100.000`, s1.saran === 130000, JSON.stringify(s1));
    cek(`[${L}] quotation: standar kosong -> 150.000 x 1,2 = 180.000`, s2.saran === 180000, JSON.stringify(s2));
    cek(`[${L}] quotation: standar di bawah batas bawah tetap dipakai (40.000)`, s3.saran === 40000, JSON.stringify(s3));
    const seg = await p.evaluate(() => window.__qt._hargaTarifSekarang({ jenis: 'rate', tarifKunci: 't3' }));
    cek(`[${L}] revisi tarif terbaru (hargaTarifSekarang) memakai standar`, seg && seg.h === 130000, JSON.stringify(seg && seg.h));
    // hapus standar: kembali otomatis dari modal tertinggi vendor (35.000 x 1,2 = 42.000)
    await input(p, 'Storage Container Dry 20ft').fill(''); await input(p, 'Storage Container Dry 20ft').press('Enter'); await tunggu(p, 700);
    s3 = await saranBaris(p, 'Storage Container Dry', '20ft');
    cek(`[${L}] master: kosongkan -> dokumen dihapus, saran kembali 42.000 (modal tertinggi 35.000, valas/nonaktif diabaikan)`, s3.saran === 42000 && (await p.evaluate(() => Object.keys(window.__FS.harga_standar).length)) === 1, JSON.stringify(s3));
    // pembulatan Rp1.000 dan markup bawaan
    const bul = await p.evaluate(() => { const R = window.__qt._R, m = window.__qt._MR(); const l = m.lini.find((x) => x.id === 'depo'); delete l.targetMargin; return { a: R.jualSaran({ jenis: 'rate', liniKey: 'depo', modal: 100100 }), mk: [R.markupLini('depo'), R.markupLini('lini_lain')], min: R.tarifMinimum({ jenis: 'rate', liniKey: 'depo', modal: 100100, minJual: 0 }) }; });
    cek(`[${L}] saran dibulatkan Rp1.000 (100.100 x 1,2 = 120.120 -> 121.000) dan markup bawaan Depo 20 / lain 15`, bul.a === 121000 && bul.mk.join() === '20,15', JSON.stringify(bul));
    // input tidak valid ditolak
    await input(p, 'LOLO FULL 40ft').fill('0'); await input(p, 'LOLO FULL 40ft').press('Enter'); await tunggu(p, 500);
    cek(`[${L}] master: angka 0 ditolak, tidak tersimpan`, (await p.evaluate(() => Object.keys(window.__FS.harga_standar).length)) === 1);
    // form tarif: tanpa kolom harga jual rekomendasi, ada info baca-saja
    await p.evaluate(() => window.__islBukaMR({ kunci: 't3' })); await tunggu(p, 900);
    const form = await p.evaluate(() => ({ jsaran: !!document.querySelector('#f-jsaran'), info: (document.querySelector('#f-hs-info') || {}).textContent || '' }));
    cek(`[${L}] form tarif: tanpa #f-jsaran, info "Harga jual standar layanan: Rp130.000"`, !form.jsaran && /Harga jual standar layanan: Rp130\.000/.test(form.info), JSON.stringify(form));
    await p.context().close();

    // ---- M1 (saran sama untuk semua vendor), M2 (kunci kategori vs kode layanan), yatim, dan B1 (standar menang atas template Depo di formulir) ----
    const a2 = data(); a2.lini_bisnis.depo.kategoriLayanan = [{ id: 'k1', nama: 'Lift on/off' }]; a2.master_tarif.t3.kategoriId = 'k1';
    a2.master_tarif.t96 = { ...a2.master_tarif.t3, layanan: 'lift_alt', layananNama: 'Lift Alt', vendorId: 'v3', kunci: 't96', kategoriId: 'k1', hargaMin: 120000 }; a2.master_modal.t96 = { modal: 100000 };
    a2.harga_standar = { [H.idDok(H.kunci(a2.master_tarif.t3))]: { lini: 'depo', kunci: H.kunci(a2.master_tarif.t3), harga: 150000, diubahOleh: 'Ega', diubahPada: '2026-12-02' }, [H.idDok('depo|l:hilang|ukuran=20ft|per_kontainer|')]: { lini: 'depo', kunci: 'depo|l:hilang|ukuran=20ft|per_kontainer|', harga: 99000, diubahOleh: 'Ega', diubahPada: '2026-12-02' } };
    p = await baru(MASTER, a2); await p.goto('http://isl.test/app.html#quotation'); await tunggu(p, 2500);
    const m2 = await p.evaluate(() => { const R = window.__qt._R, j = (k, modal) => R.jualSaran({ jenis: 'rate', liniKey: 'depo', tarifKunci: k, modal }); return { t3: j('t3', 100000), t96: j('t96', 100000), t1: j('t1', 30000), t97: j('t97', 35000), t2: j('t2', 40000) }; });
    cek(`[${L}] M2: standar kategori ditemukan dari tarif mana pun (t3 dan t96 beda kode layanan, satu kategori) = 150.000`, m2.t3 === 150000 && m2.t96 === 150000, JSON.stringify(m2));
    cek(`[${L}] M1: tanpa standar, semua vendor satu layanan menyarankan angka sama (modal tertinggi grup 35.000 x 1,2 = 42.000)`, m2.t1 === 42000 && m2.t97 === 42000, JSON.stringify(m2));
    const sm = await p.evaluate(() => { const f = window.__qt._f; window.__qt.baru('c1'); const sv = f.mrLayananLini('depo').find((x) => x.layananNama === 'Lift Alt'); return window.__qt._R.jualSaran(f.barisDariLayanan(sv, window.__qt._Q.edit, false)); });
    cek(`[${L}] M2: baris dari layanan "Lift Alt" memakai standar kategori`, sm === 150000, String(sm));
    // B1: formulir Depo: standar > template > otomatis
    const ph = () => p.evaluate(() => { const e = document.querySelector('[data-fl="rows.0.0.h20"]'); return e ? e.placeholder : null; });
    await p.evaluate(() => { window.__qt._Q.edit = null; window.__qt.baru('c1'); window.ISLFL.terapkanAwal(window.__qt._Q.edit, 'depo'); window.__qt.gambar(); }); await tunggu(p, 500);
    const sebelum = await ph();
    await p.evaluate((kunci) => { window.__islMR.hargaStandar = [{ lini: 'depo', kunci, harga: 77000 }]; window.__qt.gambar(); }, H.kunci(a2.master_tarif.t1)); await tunggu(p, 400);
    const sesudah = await ph();
    await p.evaluate(() => { window.__islMR.hargaStandar = []; window.__qt.gambar(); }); await tunggu(p, 300);
    cek(`[${L}] B1: formulir Depo: tanpa standar = template (60.000), dengan standar = 77.000 (standar menang)`, sebelum === '60.000' && sesudah === '77.000' && (await ph()) === '60.000', JSON.stringify([sebelum, sesudah]));
    await p.context().close();
    // yatim: harga standar tanpa tarif aktif ditandai dan bisa dihapus
    p = await baru(MASTER, a2); await bukaLiniHS(p, hp);
    cek(`[${L}] yatim: harga standar tanpa tarif ditandai "tidak ada tarif"`, await p.locator('.hs-yatim').count() === 1);
    const yi = p.locator('input[data-hs][data-lini="depo"]').last(); await yi.fill(''); await yi.press('Enter'); await tunggu(p, 700);
    cek(`[${L}] yatim: dikosongkan -> dokumen terhapus dan baris hilang`, await p.locator('.hs-yatim').count() === 0 && (await p.evaluate(() => Object.keys(window.__FS.harga_standar).length)) === 1);
    await p.context().close();

    // ---- akun tanpa modal: peran lihat saja membuka Master Rate (hanya baca); sales hanya lewat Quotation (halaman Master Rate tertutup untuk sales) ----
    p = await baru(LIHAT, data(true)); await bukaLiniHS(p, hp);
    const ts = await p.evaluate(() => document.querySelector('#mr-isi').innerText);
    cek(`[${L}] baca-saja: standar tampil (Rp130.000) dan otomatis dari hargaMin (42rb)`, /Rp130\.000/.test(ts) && /otomatis 42rb/.test(ts), ts.slice(0, 300));
    cek(`[${L}] baca-saja: tanpa kolom/teks batas bawah dan tanpa input`, !/[Bb]atas bawah/.test(ts) && await p.locator('input[data-hs]').count() === 0);
    cek(`[${L}] baca-saja: data tarif tanpa modal`, !(await p.evaluate(() => window.__islMR.tarif.some((t) => t.modal !== undefined && t.modal !== null))));
    await p.context().close();
    p = await baru(SALES, data(true)); await p.goto('http://isl.test/app.html#quotation'); await tunggu(p, 2500);
    const ss = await saranBaris(p, 'LOLO FULL', '20ft'), ss2 = await saranBaris(p, 'LOLO FULL', '40ft');
    cek(`[${L}] sales: saran = standar; kosong = hargaMin; tanpa modal`, ss.saran === 130000 && ss.modal === null && ss2.saran === 180000 && ss2.modal === null, JSON.stringify([ss, ss2]));
    cek(`[${L}] sales: data tarif di Quotation tanpa modal`, !(await p.evaluate(() => window.__islMR.tarif.some((t) => t.modal !== undefined && t.modal !== null))));
    const tulis = await p.evaluate(async () => { try { const m = await import('/js/db.js'); await m.simpanHargaStandar('depo', 'depo|x', 5); return 'berhasil'; } catch (e) { return e.message; } });
    cek(`[${L}] sales: simpan harga standar ditolak`, /Hanya akun master atau admin/.test(tulis), tulis);
    await p.context().close();
  }
  cek('tanpa galat halaman', galat.length === 0, galat.slice(0, 3).join(' | '));
  await br.close();
  process.exit(gagal ? 1 : 0);
})();
