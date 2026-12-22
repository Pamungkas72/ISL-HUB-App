// Ukur ukuran huruf tabel PDF quotation per lini (nominal, Rp, satuan, nama, catatan, S&K) memakai alur pratinjau asli. Gagal bila nominal satu dokumen beda ukuran, terlalu kecil, atau meluap.
// Pakai: NODE_PATH=<playwright> node audit-huruf.js <folder isi/*.js> [skala nominal=1] [en] [folder gambar]; nama berkas isi = kunci lini atau lihat PETA.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', '..', '..', '..', 'public') + path.sep;
const PETA = { cc: 'customs_clearance', trailer: 'trucking_trailer', distribusi: 'distribusi_kecil', gudang: 'gudang', gk: 'gudang', plb: 'gudang_plb', sce: 'sewa_container_empty', oy: 'open_yard', ff: 'freight_forwarding', su: 'sewa_unit' };
(async () => {
  const [, , dir, skala = '1', en = '', gbr = ''] = process.argv, b = await chromium.launch(); let gagal = 0;
  const satu = async f => {
    const n = path.basename(f, '.js'), lini = PETA[n] || PETA[n.split('-')[0]] || n, p = await b.newPage({ viewport: { width: 900, height: 1200 } }), err = []; p.on('pageerror', e => err.push(e.message));
    await p.setContent(`<!doctype html><meta charset=utf-8><style>${['style', 'master-rate', 'app', 'tambahan'].map(f => fs.readFileSync(R + 'css/' + f + '.css', 'utf8')).join('')}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
    await p.evaluate(() => {
      const profil = { uid: 'u', email: 'm@isl.test', peran: 'master', status: 'aktif', sembunyi: {} }; window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => { };
      window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: 'master', hariIni: () => '2026-12-12', tulis: async (k, v) => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => { }, simpanMarkupLini: async () => { }, tarifTambah: async () => ({}), navAktif: () => { } };
      window.__islMR = { tarif: [], vendor: [], lini: [], satuan: [], ref: {}, user: { email: profil.email } };
      window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Sinar Makmur Abadi', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jl. Raya Cakung Cilincing No. 12, Jakarta Utara' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
    });
    for (const s of ['vendor/docx.iife.js', 'js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + s, 'utf8') });
    await p.waitForTimeout(400);
    const h = await p.evaluate(async ([lini, fn, skala, en]) => {
      window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit; window.ISLFL.terapkanAwal(e, lini); e.berlakuSampai = '2026-12-31'; if (en) e.bahasa = 'en';
      new Function('e', 's', fn)(e, e.formLini.s); if (skala !== 1) { const x = o => { for (const k in o) if (typeof o[k] === 'number' && o[k] >= 1000) o[k] *= skala; else if (o[k] && typeof o[k] === 'object') x(o[k]); }; x(e.formLini.s); } window.ISLFL.sinkron(e);
      const m = window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), h = await window.__qt._renderDok(m, window.__qt._aset(), { watermark: '', densitas: 0 });
      h.host.style.cssText = 'position:absolute;left:0;top:0;z-index:99999;background:#fff'; await window.ISLDokInti.tungguGambar(h.host);
      const o = {}, luap = [], catat = (j, el, t) => { const z = parseFloat(getComputedStyle(el).fontSize).toFixed(1); ((o[j] = o[j] || {})[z] = o[j][z] || []).push(t.trim().slice(0, 28)); };
      h.pages.forEach((pg, hi) => pg.querySelectorAll('table').forEach(tb => {
        const w = document.createTreeWalker(tb, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) { const t = x.textContent; if (!t.trim()) continue; const el = x.parentElement, td = el.closest('td'); if (!td) { if (el.closest('th')) catat('kepala', el, t); continue; }
          catat(el.closest('.rp') ? 'Rp' : /^\s*\d{1,3}([.,]\d{3})+(,\d+)?\s*$/.test(t) ? 'nominal' : el.closest('.isl-chip,.q2-l,.su-tg') ? 'chip' : el.closest('.isl-sat') ? 'satuan/ket' : el.closest('.ct-b') ? 'catatan' : td.classList.contains('r') ? 'teks kanan' : 'nama', el, t); }
        tb.querySelectorAll('td').forEach(td => { const r = document.createRange(); r.selectNodeContents(td); const a = r.getBoundingClientRect(), b = td.getBoundingClientRect(); if (a.width && (a.right > b.right + 1 || a.left < b.left - 1)) luap.push(`hal ${hi + 1}: ${td.textContent.trim().slice(0, 40)}`); });
      }));
      return { o: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([z, a]) => [z, a.length + '× ' + a[0]]))])), luap, hal: h.pages.length };
    }, [lini, fs.readFileSync(f, 'utf8'), Number(skala), !!en]);
    const z = Object.keys(h.o.nominal || {}).map(Number), buruk = z.length > 1 || Math.min(...z) < 9.5 || h.luap.length || err.length; if (buruk) gagal++;
    if (gbr) for (const [i, q] of (await p.$$('.isl-page')).entries()) await q.screenshot({ path: path.join(gbr, `${n}-${i + 1}.png`) });
    console.log(`${buruk ? 'GAGAL' : 'ok'} ${n} (${h.hal} hal)\n` + Object.entries(h.o).map(([k, v]) => `   ${k}: ${Object.entries(v).map(([a, t]) => `${a}px [${t}]`).join(' | ')}`).join('\n') + (h.luap.length ? `\n   LUAP ${h.luap.slice(0, 4).join(' ; ')}` : '') + (err.length ? '\n   JS ' + err[0] : '')); await p.close();
  };
  await Promise.all(fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => satu(path.join(dir, f)).catch(e => { gagal++; console.log('GAGAL', f, e.message.slice(0, 200)); })));
  await b.close(); console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
})();
