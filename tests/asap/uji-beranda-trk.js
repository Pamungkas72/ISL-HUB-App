// Uji fokus Beranda Tracking desain A (Head/Admin/Master) dan Ops, di Firebase tiruan: HP 390 dan desktop 1280, terang dan gelap, English.
// Data dasar: tests/asap/data-kirim.js; di sini hanya ditambah riwayat mingguan, kendala berkategori, dokumen, dana, armada dan pengaturan SLA.
// Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-beranda-trk.js [--gambar]  (tangkapan: BERANDA_OUT atau scratchpad)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { hari, DJ, DATA } = require('./data-kirim.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep, GAMBAR = process.argv.includes('--gambar');
const OUT = (process.env.BERANDA_OUT || '/tmp/claude-0/s/160341970712/scratchpad/bangun') + path.sep; if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const tunggu = (p, ms = 400) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);

// Tambahan minimal: 12 pengiriman selesai di minggu-minggu lalu (tren dan SLA), kendala berkategori, dokumen, dana, armada, target SLA.
const riwayat = Object.fromEntries(Array.from({ length: 12 }, (_, i) => { const t = hari(-6 - i * 5), tepat = i % 4 !== 0; return ['h' + i, { kelompokId: 'k1', judul: 'H' + i, kategori: i % 3 ? 'CDD' : 'Trailer Impor', customer: ['PT Mitra Sejahtera', 'CV Berkah Pangan', 'PT Nusantara Retail'][i % 3], status: 'selesai', tglMasuk: t, tglSelesai: t, pic: 'Rina', rinci: { jenis: i % 3 ? 'distribusi' : 'impor', noDo: 'DO-H' + i, vendor: 'Internal', plat: 'B 9123 XY', tglKirim: t, rate: 1500000, pod: 'kembali', tglBayar: t, titik: [{ t: 'P', nama: 'G', kota: 'Bekasi' }, { t: 'D', nama: 'T', kota: 'Bandung' }], sla: { batas: t + 'T12:00' }, terkirim: { w: t + (tepat ? 'T10:00' : 'T15:00') }, ...(i === 1 ? { kendala: [{ id: 'q1', teks: 'Ban bocor', w: t + 'T09:00', selesai: true, kat: 'Ban atau mesin' }, { id: 'q2', teks: 'Macet', w: t + 'T09:30', selesai: true, kat: 'Macet atau jalan tutup' }] } : {}) } }]; }));
const tm = (n) => new Date(Date.now() + n * 864e5).toISOString();
const EKS = () => { const d = DATA(); d.dj_job = { ...JSON.parse(JSON.stringify(DJ)), ...riwayat };
  d.dj_job.j3.rinci.kendala = [{ id: 'k1', teks: 'Antre bongkar', w: hari(0) + 'T08:00', selesai: false, kat: 'Dokumen atau antrean pelabuhan' }];
  d.dj_armada.a2 = { kelompokId: 'k1', plat: 'B 9123 XY', jenisArmada: 'CDD', kir: hari(300), stnk: hari(300), pajak: hari(300) };
  d.dj_atur = { k1: { sla: { target: 90 } } };
  d.dj_dok = { d1: { kelompokId: 'k1', jenis: 'bast', status: 'terbit', terbit: tm(-1) }, d2: { kelompokId: 'k1', jenis: 'ba', status: 'terbit', terbit: tm(-2) }, d3: { kelompokId: 'k1', jenis: 'sj', status: 'terbit', terbit: tm(0) }, d4: { kelompokId: 'k1', jenis: 'sj', status: 'draf', terbit: null } };
  d.dj_dana = { n1: { kelompokId: 'k1', oleh: 'u-ops', status: 'tunggu', jenis: 'permintaan', nominal: 500000, dibuat: tm(-1) }, n2: { kelompokId: 'k1', oleh: 'u-ops', status: 'tunggu', jenis: 'reimburse', nominal: 250000, dibuat: tm(-1) }, n3: { kelompokId: 'k1', oleh: 'u-ops', status: 'disetujui', jenis: 'reimburse', nominal: 90000, dibuat: tm(-3) } };
  d.pengguna['u-adm'] = { email: 'adm@isl.test', nama: 'Rina Admin', status: 'aktif', peran: 'dj', kelompokDJ: 'k1', akses: { mr: 0, qt: 0, cu: 0, dj: 2, lg: 0 } };
  return d; };

async function buka(b, { tema, layar, email = 'codcodan1@gmail.com', bahasa = 'id' }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light', acceptDownloads: true }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 160) + (process.env.DEBUG_ERR ? ' ' + String(e.stack).split('\n').slice(1, 3).join(' ') : '')));
  await pasang(p, PUBLIK, { awal: EKS(), email, bahasa });
  await p.addInitScript((t) => { try { localStorage.setItem('isl-tema', t); } catch (e) {} window.__FN = { djNomor: (d) => ({ nomor: 'ISL-' + (d.jenis || 'DIS') + '-2612-0099' }) }; }, tema);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .kb, #dj-root .dk-tugas', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 1200);
  return { c, p, galat };
}
const foto = async (p, nama) => { if (GAMBAR) await p.screenshot({ path: `${OUT}kb-${nama}.png`, fullPage: true }); };
const ukur = (p) => p.evaluate(() => {
  const R = (el) => el.getBoundingClientRect(), kp = [...document.querySelectorAll('.kb-kpi')], satu = (el) => R(el).height < parseFloat(getComputedStyle(el).fontSize) * 1.9;
  const baris = (sel) => { const m = {}; document.querySelectorAll(sel).forEach((el) => { const y = Math.round(R(el).top); (m[y] = m[y] || []).push(el); }); return Object.values(m); };
  const sama = (l) => l.every((g) => g.every((el) => Math.abs(R(el).height - R(g[0]).height) < 1.5));
  return {
    kpi: kp.map((x) => [x.querySelector('.kb-v').textContent, x.querySelector('.kb-l').textContent, x.querySelector('.kb-d').textContent.replace(/\s+/g, ' ').trim()]),
    kpiSeragam: new Set(kp.map((x) => Math.round(R(x).height))).size === 1 && baris('.kb-kpi').every((g) => g.every((el) => Math.abs(R(el).width - R(g[0]).width) < 1.5)),
    kpiSatuBaris: kp.every((x) => [...x.children].every(satu)),
    kartuJob: [...document.querySelectorAll('.kb-job')].length, jobSeragam: new Set([...document.querySelectorAll('.kb-job')].map((x) => Math.round(R(x).height))).size === 1,
    barisSama: sama(baris('.kb-g1 > .kb-card')) && sama(baris('.kb-g2 > .kb-card')) && sama(baris('.kb-g3 > .kb-card')) && sama(baris('.kb-g4 > .kb-card')),
    overflowX: document.documentElement.scrollWidth - innerWidth, tombolKecil: [...document.querySelectorAll('.kb button, .kb select, .kb input')].filter((x) => R(x).width && R(x).height < 36).length,
    kecilHp: innerWidth < 500 ? [...document.querySelectorAll('.kb button, .kb select, .kb input')].filter((x) => R(x).width && R(x).height < 43.5).map((x) => x.className + ':' + Math.round(R(x).height)).join(',') : '',
    svg: [...document.querySelectorAll('.kb-svg')].length, batang: document.querySelectorAll('.kb-svg .kb-bar').length, garisSla: !!document.querySelector('.kb-svg line.tg'), targetTeks: (document.querySelector('.kb-svg line.tg + text') || {}).textContent,
    donut: !!document.querySelector('.kb-donut circle'), judulKartu: [...document.querySelectorAll('.kb-card h3')].map((x) => x.textContent.trim()),
    dok: [...document.querySelectorAll('.kb-mini b')].map((x) => x.textContent), dana: (document.querySelector('.kb-big') || {}).textContent, chipDana: [...document.querySelectorAll('.kb-chips .kb-chip')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
    tarik: [...document.querySelectorAll('.kb-tarik button')].map((x) => x.textContent.trim()), skor: [...document.querySelectorAll('.kb-sk')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
    armada: (document.querySelector('.kb-stk') || {}).childElementCount, penting: document.querySelectorAll('.kb-li[data-dk="ke-armada"]').length,
    tooltipUkur: !!document.querySelector('.kb-bar[data-kb-tip]'), kendala: [...document.querySelectorAll('.kb-card')].filter((c) => /Kendala per kategori|Issues by category/.test(c.querySelector('h3').textContent)).map((c) => c.innerText.replace(/\s+/g, ' ')).join(''),
    aksiBast: !!document.querySelector('[data-dk="hook"][data-v="bast"]'),
  };
});

(async () => {
  const b = await chromium.launch();
  for (const tema of ['terang', 'gelap']) for (const layar of ['hp', 'desktop']) {
    const id = `${layar}-${tema}`, hp = layar === 'hp', fokus = tema === 'terang';
    const { c, p, galat } = await buka(b, { tema, layar }); const u = await ukur(p);
    cek(`${id}: Head melihat Beranda desain A dengan 13 kartu`, u.judulKartu.length === 13 && u.kpi.length === 6, JSON.stringify(u.judulKartu));
    cek(`${id}: 6 KPI berlabel benar`, u.kpi.map((x) => x[1]).join('|') === 'Pengiriman|Tepat SLA|Bermasalah|Biaya|Biaya / pengiriman|Armada jalan', JSON.stringify(u.kpi));
    cek(`${id}: KPI sama tinggi dan lebar, angka/label/perubahan satu baris`, u.kpiSeragam && u.kpiSatuBaris, JSON.stringify(u));
    cek(`${id}: kartu Perlu langkah sama tinggi, kartu sebaris sama tinggi`, u.kartuJob >= 2 && u.jobSeragam && u.barisSama, `${u.kartuJob} ${u.jobSeragam} ${u.barisSama}`);
    cek(`${id}: tanpa overflow horizontal, target sentuh >=36px${hp ? ' (HP >=44)' : ''}`, u.overflowX <= 0 && u.tombolKecil === 0 && (!hp || !u.kecilHp), `${u.overflowX} ${u.tombolKecil} ${u.kecilHp}`);
    cek(`${id}: grafik tren + SLA (target 90 dari dj_atur), donut status, hover`, u.svg >= 2 && u.batang === 10 && u.garisSla && u.targetTeks === '90%' && u.donut && u.tooltipUkur, JSON.stringify([u.svg, u.batang, u.targetTeks]));
    cek(`${id}: dokumen terbit 1/1/1, dana 2 pengajuan (1 permintaan, 1 reimburse), Tarik laporan 3 unduhan`, u.dok.join(',') === '1,1,1' && /^2/.test(u.dana) && /1 Permintaan dana/.test(u.chipDana.join('|')) && /1 Reimburse/.test(u.chipDana.join('|')) && u.tarik.filter((x) => /Unduh Excel|Unduh PDF|Tarik data CSV/.test(x)).length === 3, JSON.stringify([u.dok, u.dana, u.chipDana, u.tarik]));
    cek(`${id}: skor tim 4 peran, armada 3 segmen, tanggal penting, kendala ber-kategori, pintu BAST`, u.skor.length === 4 && u.armada >= 1 && u.penting >= 1 && /Dokumen atau antrean pelabuhan/.test(u.kendala) && u.aksiBast, JSON.stringify([u.skor, u.armada, u.penting, u.kendala]));
    await tunggu(p, 900); await foto(p, id);
    // filter periode mengubah angka
    const n0 = u.kpi[0][0]; await klik(p, '.kb-seg [data-v="hari"]'); await tunggu(p, 500);
    const uh = await ukur(p); cek(`${id}: filter Hari ini mengubah Pengiriman (${n0} -> ${uh.kpi[0][0]}) dan tetap 6 KPI seragam`, uh.kpi[0][0] !== n0 && uh.kpiSeragam, JSON.stringify(uh.kpi));
    await klik(p, '.kb-seg [data-v="rentang"]'); await tunggu(p, 400);
    cek(`${id}: Rentang menampilkan dua tanggal`, await p.evaluate(() => document.querySelectorAll('.kb-rg input[type=date]').length === 2));
    await klik(p, '.kb-seg [data-v="bulan"]'); await tunggu(p, 400);
    if (fokus) {
      // unduhan Excel, PDF, CSV memicu berkas
      for (const [v, ekt] of [['xl', 'xlsx'], ['pdf', 'pdf'], ['csv', 'csv']]) {
        const dl = p.waitForEvent('download', { timeout: 20000 }).catch(() => null); await klik(p, `.kb-tarik [data-ber="unduh"][data-v="${v}"]`); const f = await dl;
        cek(`${id}: unduh ${ekt} terpicu`, !!f && f.suggestedFilename().endsWith('.' + ekt), f ? f.suggestedFilename() : 'tidak ada unduhan'); await tunggu(p, 500);
      }
      cek(`${id}: riwayat unduhan tampil`, /Terakhir diunduh/.test(await p.evaluate(() => (document.querySelector('.kb-tarik') || {}).innerText || '')));
      await p.evaluate(() => { window.__hk = []; }); await klik(p, '[data-ber="arsip"]'); await tunggu(p, 300);
      cek(`${id}: Lihat arsip membuka 3 jenis dokumen`, (await p.evaluate(() => document.querySelectorAll('#mr-layer [data-ber="arsip-buka"]').length)) === 3);
      await klik(p, '#mr-layer [data-aksi="tutup-layer"]'); await tunggu(p, 200);
      await klik(p, '.kb-job [data-dk="lanjut"]'); await tunggu(p, 600);
      cek(`${id}: Langkah berikut tertulis ke job`, await p.evaluate(() => Object.keys(window.__FS.dj_job || {}).some((k) => /^(j1|j2|j3|j4)$/.test(k)) && JSON.stringify(window.__FS.dj_job).includes('rinci.')));
    }
    cek(`${id}: tanpa pageerror`, galat.length === 0, galat.join(' | '));
    await c.close();
  }
  // English: tidak ada teks Indonesia tersisa di Beranda
  for (const layar of ['hp', 'desktop']) {
    const { c, p, galat } = await buka(b, { tema: 'terang', layar, bahasa: 'en' }); await tunggu(p, 600);
    const t = await p.evaluate(() => (document.querySelector('.kb') || {}).innerText || '');
    const sisa = t.match(/\b(Pengiriman|Perlu langkah|Tanggal penting|Unduh|menunggu|Kendala|Utilisasi|Skor tim|Dokumen terbit|Pengajuan|Bulan ini|Hari ini|Minggu ini|periode|armada|pengajuan|bulan lalu|belum|Tarik|Lihat|Buka|Langkah berikut|Jalan|Siap|Servis|Tepat SLA|Memuat|Terakhir|diunduh|Semua)\b/g);
    cek(`en-${layar}: Beranda tanpa teks Indonesia`, t.length > 200 && !sisa, JSON.stringify([...new Set(sisa || [])]) + ' ' + t.slice(0, 120));
    await foto(p, `en-${layar}`); cek(`en-${layar}: tanpa pageerror`, galat.length === 0, galat.join(' | ')); await c.close();
  }
  // Ops tetap Tugas hari ini (tanpa Beranda desain A), ubin BAST/BA; Admin melihat Beranda desain A
  for (const layar of ['hp', 'desktop']) {
    const { c, p } = await buka(b, { tema: 'terang', layar, email: 'ops@isl.test' });
    cek(`ops-${layar}: Tugas hari ini + BAST/BA, tanpa Beranda desain A`, await p.evaluate(() => !!document.querySelector('.dk-tugas .dk-tg') && !document.querySelector('.kb') && !!document.querySelector('.dk-bast [data-v="bast"]')), await teks0(p));
    await c.close();
    const a = await buka(b, { tema: 'terang', layar, email: 'adm@isl.test' }); await tunggu(a.p, 500);
    cek(`admin-${layar}: Beranda desain A`, await a.p.evaluate(() => document.querySelectorAll('.kb-kpi').length === 6), await teks0(a.p)); await foto(a.p, `admin-${layar}`); await a.c.close();
  }
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
async function teks0(p) { return (await p.evaluate(() => (document.querySelector('#dj-root') || {}).innerText || '')).slice(0, 160); }
