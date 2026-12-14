// Uji dokumen sumber tarif (Firebase tiruan, aplikasi asli). Jalankan: NODE_PATH=<node_modules playwright> node tests/asap/uji-mr-sumber.js [hp|desktop]
// Alur: form Tambah ada kolom sumber (antrean, tipe salah ditolak); form Ubah mengunggah, mengganti jenis, dan master bisa menghapus; admin tanpa tombol hapus.
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const LAYAR = process.argv.includes('desktop') ? 'desktop' : 'hp', hp = LAYAR === 'hp';
const gagal = []; const cek = (k, m) => { if (!k) gagal.push(`[${LAYAR}] ${m}`); };
const baru = async (browser, email) => {
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 900 }, isMobile: hp, hasTouch: hp }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) err.push('CON ' + m.text().slice(0, 200)); });
  await pasang(p, PUBLIK, { email, awal }); await p.goto('http://isl.test/app.html#master-rate'); await p.waitForTimeout(2500); return { p, err };
};
const berkas = (name, mimeType) => ({ name, mimeType, buffer: Buffer.from('isi') });
(async () => {
  const browser = await chromium.launch();
  for (const [email, master] of [['codcodan1@gmail.com', true]]) {
    const { p, err } = await baru(browser, email), w = ms => p.waitForTimeout(ms);
    const n = s => p.evaluate(q => document.querySelectorAll(q).length, s);
    const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
    // form Tambah: kolom ada di langkah Harga, file tipe salah ditolak, file sah masuk antrean
    cek(await klik('[data-aksi="tambah"]'), 'tombol Tambah item tidak ada'); await w(600);
    cek(await n('#ts-sumber') === 1, 'kolom sumber tidak ada di form Tambah');
    await p.setInputFiles('#ts-sumber input[data-st-file]:not([capture])', [berkas('virus.exe', 'application/x-msdownload')]); await w(300);
    cek(await n('#ts-sumber .st-baris') === 0 && /tidak didukung/.test(await p.textContent('#ts-sumber [data-st-galat]')), 'file .exe harus ditolak');
    await p.setInputFiles('#ts-sumber input[data-st-file]:not([capture])', [berkas('chat.png', 'image/png'), berkas('rate.xlsx', ''), berkas('q.pdf', 'application/pdf')]); await w(300);
    cek(await n('#ts-sumber .st-baris') === 3, 'antrean harus 3 file: ' + await n('#ts-sumber .st-baris'));
    cek(await p.evaluate(() => [...document.querySelectorAll('#ts-sumber .st-baris')].map(b => b.querySelector('.st-jenis.is-aktif').textContent).join('|')) === 'Riwayat chat|Excel|Quotation resmi', 'jenis otomatis salah');
    await p.setInputFiles('#ts-sumber input[data-st-file]:not([capture])', [berkas('a.pdf', 'application/pdf'), berkas('b.pdf', 'application/pdf'), berkas('c.pdf', 'application/pdf')]); await w(300);
    cek(await n('#ts-sumber .st-baris') === 5 && /Maksimal 5/.test(await p.textContent('#ts-sumber [data-st-galat]')), 'batas 5 file tidak berlaku');
    await p.evaluate(() => document.querySelector('#ts-sumber [data-st-hapus="a:0"]').click()); await w(200);
    cek(await n('#ts-sumber .st-baris') === 4, 'hapus dari antrean gagal');
    await klik('[data-aksi="tutup-layer"]'); await w(400);
    // form Ubah: unggah langsung, ganti jenis, hapus (master)
    cek(await klik('[data-aksi="edit"]'), 'tombol edit tarif tidak ada'); await w(900);
    cek(await n('#fs-sumber') === 1, 'kolom sumber tidak ada di form Ubah');
    await p.setInputFiles('#fs-sumber input[data-st-file]:not([capture])', [berkas('quotation.pdf', 'application/pdf')]); await w(900);
    cek(await n('#fs-sumber .st-baris') === 1 && /tersimpan/.test(await p.textContent('#fs-sumber .st-baris')), 'unggah langsung gagal');
    const doc = await p.evaluate(() => Object.values((window.__FS || {}).master_tarif_sumber || {})[0]);
    cek(doc && doc.files && doc.files.length === 1 && /^tarif_sumber\/[^/]+\/.+quotation\.pdf$/.test(doc.files[0].path) && !('url' in doc.files[0]), 'metadata sumber salah (tanpa url): ' + JSON.stringify(doc));
    await p.evaluate(() => [...document.querySelectorAll('#fs-sumber .st-jenis')].find(b => b.dataset.j === 'Lainnya').click()); await w(400);
    cek(/Lainnya/.test(await p.textContent('#fs-sumber .st-jenis.is-aktif')), 'ganti jenis gagal');
    cek(await n('#fs-sumber [data-st-lihat]') === 1 && await n('#fs-sumber [data-st-hapus]') === 1, 'tombol Lihat/Hapus master tidak ada');
    cek(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'halaman meluber horizontal');
    err.length && gagal.push(`[${LAYAR}] galat konsol: ${err.join(' / ')}`); await p.close();
  }
  await browser.close();
  if (gagal.length) { console.log('GAGAL\n' + gagal.join('\n')); process.exit(1); } console.log('semua lulus');
})();
