// Uji teks tebal sebagian di S&K: **kata** tampil <b> di dokumen Indonesia dan English (baku, terjemahan otomatis, English manual), muncul sebagai run tebal di Word,
// tombol B/Ctrl+B di isian S&K, dan butir S&K Trucking Trailer bawaan. Berjalan lokal: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-tebal.js
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const R = path.join(__dirname, '..', '..', 'public') + path.sep;
(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  const err = []; p.on('pageerror', e => err.push(e.message));
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${['style', 'master-rate', 'app', 'tambahan'].map(f => fs.readFileSync(R + 'css/' + f + '.css', 'utf8')).join('')}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toast"></div>`);
  await p.evaluate(() => {
    const profil = { uid: 'u', email: 'm@isl.test', peran: 'master', status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => {};
    window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: 'master', hariIni: () => '2026-12-15', tulis: async k => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {} };
    window.__islMR = { tarif: [], vendor: [], lini: [{ id: 'trucking_trailer', nama: 'Trucking Trailer' }], satuan: [], ref: {}, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Uji', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jakarta' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
  });
  await p.addScriptTag({ content: fs.readFileSync(R + 'vendor/docx.iife.js', 'utf8') });
  await p.addScriptTag({ content: fs.readFileSync(R + 'vendor/html2canvas.min.js', 'utf8') });
  for (const f of ['js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(400);
  if (!(await p.evaluate(() => !!window.__qt))) { console.log('BERMASALAH: modul tidak termuat:', err.join(' | ')); await browser.close(); process.exit(1); }
  const h = await p.evaluate(async () => {
    const Rr = window.__qt._R, T = Rr.tebal, hasil = {};
    hasil.unit = { buang: T.buang('a **b** c **d e**'), span: T.span('a **b** c **d e**'), html: T.html('x < **y** & z'), bagian: T.bagian('a **b** c').map(x => (x.b ? '*' : '') + x.t).join('|') };
    // butir bawaan Trailer: dasar dari template lini, lalu bagian tebal di Indonesia
    const buat = async (en, ubah) => {
      window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer');
      e.customerNama = 'PT Uji'; e.customerId = 'c1'; e.judul = 'Uji'; e.berlakuSampai = '2026-12-30'; if (en) e.bahasa = 'en'; window.ISLFL.sinkron(e);
      e.tncCc = Rr.tncDasar(e).map(t => ({ ...t, aktif: true })); ubah(e.tncCc);
      const m = Rr.bangunModel(e, window.__islCU.S.customers[0]);
      const d = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 });
      const tebal = [...d.pages.flatMap(pg => [...pg.querySelectorAll('.isl-ti b')])].map(b => b.textContent), teks = d.pages.map(pg => pg.textContent).join(' | ');
      d.host.remove(); return { tebal, teks, m };
    };
    const ubahID = l => {
      const i = l.findIndex(t => /^Pembatalan pada hari H/.test(t.teks)); l[i].teks = l[i].teks.replace('100% bila', '**100% bila**');
      const j = l.findIndex(t => /^Order armada/.test(t.teks)); l[j].teks = l[j].teks.replace('H-1', '**H-1**').replace('paling lambat', '**paling lambat**');
      const k = l.findIndex(t => /^Harga dapat berubah/.test(t.teks)); l[k].teks = '**Harga dapat berubah** jika ada perubahan tarif vendor, BBM, atau kebijakan pemerintah.'; l[k].en = 'Prices may change if there are changes in **vendor rates**, fuel prices, or government policy.';
    };
    const id = await buat(false, ubahID), en = await buat(true, ubahID);
    hasil.id = { tebal: id.tebal }; hasil.en = { tebal: en.tebal, tampil: /\*\*/.test(en.teks) };
    // Word: run tebal pada butir bertanda
    const blob = await window.__qt._buatDocx(en.m, window.__qt._aset()), buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    hasil.docx = btoa(s);
    // tombol B / Ctrl+B pada isian S&K di editor quotation
    window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, 'trucking_trailer'); e.customerNama = 'PT Uji'; e.customerId = 'c1'; window.ISLFL.sinkron(e);
    const d0 = document.querySelector('details[data-det=tnc]'); if (d0) d0.open = true;
    window.__qt.gambar();
    const ta = document.querySelector('#qt-tnc [data-tcc]'), tombol = document.querySelectorAll('#qt-tnc .qt-cc-row [data-tebal]').length;
    ta.value = 'Pembayaran 30 hari kerja.'; ta.focus(); ta.setSelectionRange(11, 13); document.querySelector('#qt-tnc .qt-cc-row [data-tebal]').click();
    const satu = ta.value; ta.setSelectionRange(0, 0); ta.setSelectionRange(13, 13);   // kursor di tengah kata "30" tanpa pilihan
    document.querySelector('#qt-tnc .qt-cc-row [data-tebal]').click(); const dua = ta.value;
    ta.setSelectionRange(0, ta.value.length); ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true, cancelable: true })); const tiga = ta.value;
    hasil.ui = { tombol, satu, dua, tiga };
    return hasil;
  });
  const salah = [], cek = (k, m) => { if (!k) salah.push(m); };
  cek(h.unit.buang === 'a b c d e' && JSON.stringify(h.unit.span) === '["b","d e"]' && h.unit.html === 'x &lt; <b>y</b> &amp; z' && h.unit.bagian === 'a |*b| c', 'fungsi dasar tebal salah: ' + JSON.stringify(h.unit));
  cek(h.id.tebal.includes('100% bila') && h.id.tebal.includes('H-1') && h.id.tebal.includes('paling lambat') && h.id.tebal.includes('Harga dapat berubah'), 'dokumen Indonesia tanpa <b> untuk bagian tebal: ' + JSON.stringify(h.id.tebal));
  cek(!h.en.tampil, 'dokumen English masih menampilkan ** mentah');
  cek(h.en.tebal.some(t => /100%/.test(t)) && h.en.tebal.some(t => /D-1|H-1/.test(t)) && h.en.tebal.includes('vendor rates'), 'dokumen English tanpa <b> yang sepadan: ' + JSON.stringify(h.en.tebal));
  cek(h.ui.tombol > 0 && h.ui.satu === 'Pembayaran **30** hari kerja.' && h.ui.dua === 'Pembayaran 30 hari kerja.' && /^\*\*Pembayaran 30 hari kerja\.\*\*$/.test(h.ui.tiga), 'tombol B/Ctrl+B tidak bekerja: ' + JSON.stringify(h.ui));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tebal-')), f = path.join(dir, 'a.docx'); fs.writeFileSync(f, Buffer.from(h.docx, 'base64'));
  const xml = execFileSync('unzip', ['-p', f, 'word/document.xml'], { maxBuffer: 1 << 26 }).toString();
  const runTebal = [...xml.matchAll(/<w:r>(?:(?!<\/w:r>).)*?<w:b\/>(?:(?!<\/w:r>).)*?<w:t[^>]*>([^<]*)<\/w:t>/gs)].map(m => m[1]);
  cek(runTebal.some(t => /100%/.test(t)) && !/\*\*/.test(xml.replace(/<[^>]+>/g, '')), 'Word tanpa run tebal untuk bagian tebal / masih memuat **: ' + JSON.stringify(runTebal.slice(0, 12)));
  console.log(salah.length ? 'BERMASALAH:\n- ' + salah.join('\n- ') : 'Teks tebal S&K lolos (Indonesia, English, Word, tombol B).', err.join('|') || '');
  await browser.close();
  process.exit(salah.length || err.length ? 1 : 0);
})();
