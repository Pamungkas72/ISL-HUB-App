// Prototipe "cermin": tiap lembar A4 = gambar dari jalur PDF aplikasi (renderDokFit + html2canvas), jadi sama di semua perangkat.
// Area bening di atas gambar (kop, tabel, S&K, dst.) menjadi jangkar komentar. Cermin hanya berisi yang sesuai aplikasi; usulan desain ditaruh di kanvas (CERMIN_OPSI=<berkas> untuk memotretnya).
// Pakai: NODE_PATH=/opt/node22/lib/node_modules node buat-cermin.js <folderKeluaran> [tanggal YYYY-MM-DD]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const cp = require('child_process');
const R = path.join(__dirname, '..', '..', '..', '..', 'public') + path.sep;
const [, , OUT, TGL = new Date().toISOString().slice(0, 10)] = process.argv;

/* isian contoh per lini (diambil dari uji asap); `s` = state form, `e` = quotation */
const ISI = [
  ['depo', 'Depo Container', 'depo', `Object.values(s.rows).forEach((rows, bi) => rows.forEach((r, i) => { r.h20 = 40000 + (bi * 7 + i) * 15000; r.h40 = r.h20 + 25000; }));`],
  ['cc', 'Customs Clearance', 'customs_clearance', `for (let i = 0; i < 31; i++) s.pilih['b' + i] = { jual: 100000 + i * 17000 };`],
  ['trailer', 'Trucking Trailer', 'trucking_trailer', `const T = (rute, h20, h40, bnt, ket) => ({ g: rute, rute, h20, h40, bnt, ket }); s.off = {};
    s.rows[0] = [T('Cakung, Jakarta Timur', 1350000, 1700000, '', ''), T('Cikarang, Bekasi', 1900000, 2350000, '', ''), { ...T('Cibitung, Bekasi', 1600000, 2000000, '', ''), hd: 'tronton' }, T('Cibitung, Bekasi', 1850000, 2300000, 'Flatbed', ''), T('Cileungsi, Bogor', 2100000, 2600000, '', '')];
    s.rows[1] = [T('Depo Marunda → Tanjung Priok', 750000, 950000, '', ''), T('Depo Cakung → Tanjung Priok', 900000, 1150000, '', '')];
    s.rows[2] = [{ ...T('Jakarta - Semarang', 11900000, 14500000, '', ''), drop: ['Surabaya', 'Malang'] }, T('Jakarta → Medan', 14500000, 17500000, '', 'via Tol Trans Sumatera')];`],
  ['distribusi', 'Trucking Distribusi', 'distribusi_kecil', `const B = (asal, tujuan, h, x) => ({ asal, tujuan, service: 'Reguler', tkbm: '', asuransi: '', h, ket: '', ...x });
    s.bodies.boxdry.rows = [B('Cikarang', 'Bogor', { CDE: 650000, CDD: 850000 }), B('Cikarang', 'Bandung', { CDE: 1250000, CDD: 1600000 }, { service: 'Express' }), B('Cikarang', 'Semarang', { CDE: 2900000, CDD: 3600000 }, { drop: ['Tegal', 'Pekalongan'], tkbm: 'Termasuk' })]; s.dropTarif = 150000;`],
  ['unit-lepas', 'Sewa Unit: lepas kunci', 'sewa_unit', `s.rows[0] = [{ tipe: 'CDD Long', tahun: '2023', model: 'Box', tarif: 14500000, deposit: 30000000, jumlah: '2', ket: '' }, { tipe: 'Wing box', tahun: '2022', model: 'Tronton', tarif: 32000000, deposit: 65000000, jumlah: '1', ket: '' }];`],
  ['unit-ops', 'Sewa Unit: driver + operasional', 'sewa_unit', `s.opsi.tipeSewa = 'operasional'; s.opsi.zona1 = 'Kalijati'; s.opsi.zona2 = 'Wanasari'; s.rows[0] = [{ tipe: 'CDD Long', tahun: '2023', model: 'Box', tarif: 22000000, driver: 6000000, jumlah: '2', ket: '' }];
    s.rows[1] = [{ rute: 'Port Patimban – GD VF Subang – Depo Retur Patimban', z1: 850000, z2: 900000 }, { rute: 'GD Cikarang – Port Tanjung Priok', z1: 650000, z2: 700000 }];`],
  ['gudang-cold', 'Gudang: Cold', 'gudang', `Object.assign(s, GUDANG, { tipe: 'cold', cool: true, room: true, bundel: true, minon: true, rmin: '6', dep: true, dm: 'min', pecah: true, hand: 'rton', kecil: true, wsat: 'karton', foto: FOTO(4) });`],
  ['gudang-dry', 'Gudang: Dry', 'gudang', `Object.assign(s, GUDANG, { tipe: 'dry', rak: 'floor', hand: 'pallet', foto: [] });`],
  ['plb', 'Gudang PLB', 'gudang_plb', `Object.assign(s, PLB, { foto: FOTO(4) });`],
  ['container', 'Sewa Container Empty', 'sewa_container_empty', `s.rows[0] = [['Dry standard', '20 ft', 35000, 210000, 750000, 'Kondisi cargo worthy'], ['Dry standard', '40 ft', 50000, 300000, 1100000, ''], ['Reefer', '20 ft', 250000, 1500000, 5500000, 'Termasuk genset']].map(([tipe, ukuran, harian, mingguan, bulanan, ket]) => ({ tipe, ukuran, harian, mingguan, bulanan, ket }));`],
  ['openyard', 'Open Yard', 'open_yard', `s.spek.nama = 'Open Yard Cikarang 1'; s.rows[0].jual = 45000; s.rows[1].on = true; s.rows[1].jual = 2500000; s.rows[2].on = true; s.luasSewa = '5000';`],
  ['ff', 'Freight Forwarding', 'freight_forwarding', `s.info = { ...s.info, pol: 'Shanghai (PVG)', pod: 'Jakarta (CGK)', commodity: 'Spare part', berat: '850', volume: '4.2', delivery: 'Cikarang' }; s.kurs.USD = { ref: 16200, modal: 16300, bumper: 500 };
    s.items.forEach(it => { if (/Per KG/i.test(it.satuan)) it.qty = 850; });`],
  ['bebas', 'Format bebas layanan', '', `e.baris = [['depo', 'Depo', 'LOLO FULL', 'per kontainer', 2, 150000], ['customs_clearance', 'Customs Clearance', 'PIB', 'per dokumen', 1, 500000]].map(([liniKey, liniNama, item, satuan, qty, jual], i) => ({ id: 'b' + i, jenis: 'rate', urut: i, liniKey, liniNama, item, itemEn: '', deskripsi: '', satuan, qty, jual, modal: 0 })); e.tipe = 'satuan'; e.judul = 'Penawaran Harga';`]
];
const PRA = `
const GUDANG = { spek: { nama: 'Gudang Marunda', alamat: 'Kawasan Pergudangan Marunda Center, Blok B No. 12, Cilincing', kota: 'Jakarta Utara' }, t: { cool: 22000, chill: 30000, frozen: 650000, room: 48000000, rack: 8000, floor: 6500, hGab: 65000, hIn: 35000, hOut: 35000, label: 1500, wrap: 15000, pack: 4500, pick: 3000, kit: 2500 } };
const PLB = { ver: 3, spek: { nama: 'Gudang PLB Marunda', alamat: 'Kawasan Berikat Marunda Center, Blok B No. 12, Cilincing', kota: 'Jakarta Utara' }, luas: 2000, masa: 6, dm: 'bln', depBln: 2, depNom: null, tr: '14', tj: 45, sak: { b: 1, d: 1, e: 1, f: 1, g: 1, h: 1, ft: 1, ot: 1, mb: 1, md: 1, dp: 1, dg: 1, sab: 0 },
  t: { bcIn: 1250000, bcOut: 1250000, eseal: 150000, cc20a: 450000, cc20b: 300000, cc40a: 700000, cc40b: 450000, lclA: 600000, lclB: 250000, h20: 650000, h40: 950000, hIn: 85000, hOut: 75000, lolo20: 90000, lolo40: 120000, move: 60000, sInH: 12000, sInB: 300000, sOutH: 8000, sOutB: 200000, sCInH: 10000, sCInB: 250000, sCOutH: 6000, sCOutB: 160000, tpIn20: 750000, tpIn40: 950000, tpOut20: 750000, tpOut40: 950000, plIn20: 900000, plIn40: 1150000, lartas: 1500000, surv: 1200000, insp: 750000, inv: 2500000, fisik: 750000, mutasi: 500000, otK: 350000, otL: 400000 } };
const FOTO = n => Array.from({ length: n }, (_, i) => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#c9d8e8'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#35506e'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('Foto contoh ' + (i + 1), 200, 158); return { src: c.toDataURL('image/png'), judul: 'Foto ' + (i + 1), ket: 'Area ' + (i + 1) }; });
`;

(async () => {
  const browser = await chromium.launch(); const p = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  const err = []; p.on('pageerror', e => err.push(e.message));
  const css = [...fs.readFileSync(R + 'app.html', 'utf8').matchAll(/href="css\/([\w-]+)\.css/g)].map(x => fs.readFileSync(R + 'css/' + x[1] + '.css', 'utf8')).join('\n');
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${css}</style><div id="sinkron-banner"></div><nav id="app-nav"></nav><div id="cu-root" class="hidden"></div><div id="qt-root"></div><div id="mr-layer"></div><div id="lp-root" class="hidden"></div><div id="lr-root" class="hidden"></div><div id="toasts"></div>`);
  await p.evaluate(tgl => {
    const profil = { uid: 'u', email: 'marketing@isl.test', nama: 'Marketing ISL', peran: 'master', status: 'aktif', sembunyi: {} };
    window.__ISL_PROFIL = profil; window.__islSimpanProfil = async () => {};
    window.__ISL = { email: profil.email, master: true, kelola: true, admin: false, sales: false, uid: 'u', peran: 'master', nama: profil.nama, hariIni: () => tgl, tulis: async k => { k(); }, unggahBlob: async () => '', diagnosa: async () => [], buatLini: async () => {}, simpanMarkupLini: async () => {}, tarifTambah: async () => ({}), navAktif: () => {} };
    window.__islMR = { tarif: [], vendor: [], lini: [], satuan: [], ref: {}, user: { email: profil.email } };
    window.__ISL_DATA = { customers: [{ id: 'c1', nama: 'PT Sinar Makmur Abadi', status: 'aktif', kontak: [], legalitas: [], alamat: 'Jl. Raya Cakung Cilincing No. 12, Jakarta Utara' }], rates: [], paket: [], orders: [], counters: [], layanan: [], quotations: [], templates: [], riwayat: [], pengaturan: null };
  }, TGL);
  await p.addScriptTag({ content: fs.readFileSync(R + 'vendor/docx.iife.js', 'utf8') });
  for (const f of ['vendor/html2canvas.min.js', 'js/harga-standar.js', 'js/logo.js', 'js/formulir-lini.js', 'js/sales.js', 'js/dok-inti.js', 'js/app-core.js']) await p.addScriptTag({ content: fs.readFileSync(R + f, 'utf8') });
  await p.waitForTimeout(500);

  const OPSI = process.env.CERMIN_OPSI ? require(path.resolve(process.env.CERMIN_OPSI)) : [];  /* hanya untuk memotret usulan desain (kanvas); cermin yang diterbitkan tanpa ini */
  const daftar = ISI.flatMap(x => [x, ...OPSI.filter(o => o.dari === x[0]).map(o => [o.id, o.nama, x[2], x[3], o])]);
  fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  const hasil = [];
  for (const [id, nama, lini, isi, opsi] of daftar) for (const bhs of opsi ? ['id'] : ['id', 'en']) {
    const r = await p.evaluate(async ({ lini, isi, pra, bhs, tgl, opsi }) => {
      window.__qt._Q.edit = null; window.__qt.baru('c1'); const e = window.__qt._Q.edit;
      /* FF mengambil tarif dari quotation disetujui; contoh riwayat ditiru hanya untuk FF */
      const asli = window.__qt._jualSetujui; let n = 0; if (lini === 'freight_forwarding') window.__qt._jualSetujui = () => 750000 + (n++ % 9) * 250000;
      if (lini) window.ISLFL.terapkanAwal(e, lini);
      Object.assign(e, { customerNama: 'PT Sinar Makmur Abadi', customerId: 'c1', picNama: 'Budi Santoso', berlakuSampai: tgl.slice(0, 4) + '-12-31' });
      if (bhs === 'en') e.bahasa = 'en';
      new Function('e', 's', pra + isi)(e, e.formLini && e.formLini.s); if (lini) window.ISLFL.sinkron(e);
      const h = await window.__qt._renderFit(window.__qt._R.bangunModel(e, window.__islCU.S.customers[0]), window.__qt._aset(), { watermark: '' });
      await window.ISLDokInti.tungguGambar(h.host);
      if (opsi) new Function('host', opsi)(h.host);
      const AREA = [['.isl-kopA,.isl-kop2', 'Kop surat'], ['.q2-pl', 'Pita layanan'], ['.isl-hd', 'Judul surat'], ['.q2-kp', 'Kepala surat'], ['.q2-info:not(.dp-info)', 'Chip info'], ['table,.op-blok', 'Tabel'], ['.isl-flcat,.terb,.isl-fn', 'Catatan'], ['.isl-tnc,.isl-sk', 'Syarat dan ketentuan'], ['.isl-ttd', 'Tanda tangan'], ['.isl-glamp', 'Lampiran foto'], ['.isl-foot', 'Kaki halaman']];
      const lembar = [];
      for (const pg of h.pages) {
        const dasar = pg.getBoundingClientRect(), area = [];
        AREA.forEach(([sel, label]) => pg.querySelectorAll(sel).forEach(el => { const k = el.getBoundingClientRect(); if (k.height > 4) area.push({ label, x: (k.left - dasar.left) / 794, y: (k.top - dasar.top) / 1123, w: k.width / 794, h: k.height / 1123 }); }));
        const luap = (b => b ? b.scrollHeight - b.clientHeight : 0)(pg.querySelector('.isl-body'));
        const cv = await window.html2canvas(pg, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, windowWidth: 794, scrollX: 0, scrollY: 0 });
        lembar.push({ img: cv.toDataURL('image/jpeg', 0.9), area, luap });
      }
      h.host.remove(); window.__qt._jualSetujui = asli; return lembar;
    }, { lini, isi, pra: PRA, bhs, tgl: TGL, opsi: opsi ? opsi.ubah : '' });
    r.forEach((l, i) => { l.file = `img/${id}-${bhs}-${i + 1}.jpg`; fs.writeFileSync(path.join(OUT, l.file), Buffer.from(l.img.split(',')[1], 'base64')); if (l.luap > 2) console.log('PERIKSA luapan', id, bhs, i + 1, l.luap); });
    hasil.push({ id, nama, bhs, lembar: r }); console.log(id, bhs, r.length, 'lembar');
  }
  await browser.close();
  if (err.length) throw new Error('Galat JS: ' + err.join(' | '));

  const lini = [...new Map(hasil.map(h => [h.id, h.nama]))], pc = v => (v * 100).toFixed(2) + '%';
  const isiHtml = hasil.map(h => `<section class="cm-dok" id="d-${h.id}-${h.bhs}" hidden>${h.lembar.map((l, i) => `<figure class="cm-lbr"><img loading="lazy" src="${l.file}" alt="${h.nama} lembar ${i + 1}">${l.area.map((a, j) => `<div class="cm-area" id="${h.id}-${h.bhs}-${i + 1}-${j + 1}" data-nama="${a.label}" title="${a.label}" style="left:${pc(a.x)};top:${pc(a.y)};width:${pc(a.w)};height:${pc(a.h)}"><span>${h.nama} · lembar ${i + 1} · ${a.label}</span></div>`).join('')}</figure>`).join('')}</section>`).join('\n');
  let ver = ''; try { ver = cp.execFileSync('git', ['rev-parse', '--short', 'origin/main'], { cwd: __dirname }).toString().trim(); } catch (e) { /* tanpa git */ }
  fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Cermin PDF quotation ISL</title>
<meta name="claude:search" content="Lembar A4 quotation semua lini bisnis, sama dengan hasil aplikasi, untuk dikomentari satu per satu. Pilih lini dan bahasa, lalu beri komentar pada bagian yang ingin diubah.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{margin:0;background:#5b6675;font-family:system-ui,sans-serif}
.cm-bar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;background:#0f1b2d;color:#fff;font:600 13px/1.3 system-ui,sans-serif}
.cm-bar select,.cm-bar button{font:inherit;border:1px solid #47566e;border-radius:8px;background:#1b2a42;color:#fff;padding:7px 10px;min-height:36px}
.cm-bar select{max-width:100%}
.cm-bar button[aria-pressed="true"]{background:#f59e0b;border-color:#f59e0b;color:#111}
.cm-bar button:disabled{opacity:.4}
.cm-bar .cm-v{margin-left:auto;font-weight:400;font-size:11px;opacity:.75}
.cm-dok[hidden]{display:none}
.cm-lbr{position:relative;width:min(794px,calc(100% - 12px));margin:14px auto;box-shadow:0 6px 24px rgba(0,0,0,.35);background:#fff}
.cm-lbr img{display:block;width:100%;height:auto;aspect-ratio:794/1123}
.cm-area{position:absolute;border-radius:4px}
.cm-area:hover{outline:2px dashed #f59e0b}
.cm-area span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
</style></head><body>
<nav class="cm-bar" data-no-i18n><select id="cm-lini" aria-label="Lini bisnis">${lini.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>
<button type="button" id="cm-prev" aria-label="Lini sebelumnya">‹</button><button type="button" id="cm-next" aria-label="Lini berikutnya">›</button>
<button type="button" data-bhs="id">ID</button><button type="button" data-bhs="en">EN</button><span class="cm-v">Sama dengan aplikasi · ${ver} · ${TGL} · data contoh</span></nav>
<main>
${isiHtml}
</main>
<script>
(() => {
  const sel = document.getElementById('cm-lini'), tbl = [...document.querySelectorAll('[data-bhs]')];
  let bhs = 'id';
  const ada = b => !!document.getElementById('d-' + sel.value + '-' + b);
  const tampil = () => { const b = ada(bhs) ? bhs : 'id'; document.querySelectorAll('.cm-dok').forEach(d => { d.hidden = d.id !== 'd-' + sel.value + '-' + b; }); tbl.forEach(t => { t.setAttribute('aria-pressed', t.dataset.bhs === b); t.disabled = !ada(t.dataset.bhs); }); history.replaceState(null, '', '#' + sel.value + '-' + b); };
  const dariHash = () => { const m = location.hash.slice(1).match(/^(.*)-(id|en)$/); if (m && [...sel.options].some(o => o.value === m[1])) { sel.value = m[1]; bhs = m[2]; } tampil(); };
  const geser = d => { sel.selectedIndex = (sel.selectedIndex + d + sel.options.length) % sel.options.length; tampil(); scrollTo(0, 0); };
  sel.addEventListener('change', () => { tampil(); scrollTo(0, 0); });
  document.getElementById('cm-prev').addEventListener('click', () => geser(-1)); document.getElementById('cm-next').addEventListener('click', () => geser(1));
  tbl.forEach(b => b.addEventListener('click', () => { bhs = b.dataset.bhs; tampil(); }));
  addEventListener('hashchange', dariHash); dariHash();
})();
</script></body></html>
`);
  console.log('selesai:', OUT, 'lembar', hasil.reduce((n, h) => n + h.lembar.length, 0));
})();
