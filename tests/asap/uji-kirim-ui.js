// Uji fokus Tracking PR5 (beranda HP, daftar, arsip, tugas hari ini, detail, aksi) di Firebase tiruan, HP dan desktop, terang dan gelap.
// Data pengiriman diisi di sini saja (data-contoh.js tidak punya Tracking). Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-kirim-ui.js [--gambar]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep, OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'tangkapan') + path.sep, GAMBAR = process.argv.includes('--gambar');
if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const hari = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), jam = (n) => new Date(Date.now() + n * 36e5).toISOString();
const sel = { langkah: { tiba: hari(0) + 'T07:10', mulai: hari(0) + 'T07:30', selesai: hari(0) + 'T08:05' } };
const P1 = (x = {}) => ({ t: 'P', nama: 'Gudang Cikarang', kota: 'Bekasi', ...x }), D1 = (x = {}) => ({ t: 'D', nama: 'Toko Maju Bandung', kota: 'Bandung', ...x });
const J = (id, kat, st, customer, r, o = {}) => [id, { kelompokId: 'k1', judul: (r.noDo || id) + ' · ' + customer, kategori: kat, customer, status: st, tglMasuk: hari(-1), pic: 'Rina', rinci: { vendor: 'Internal', ...r }, ...o }];
const DJ = Object.fromEntries([
  J('j1', 'CDD', 'proses', 'PT Sinar Jaya', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0001', plat: 'B 9123 XY', driver: 'Pak Joko', waDriver: '081234567890', titik: [P1(), D1()], sla: { batas: jam(3) }, armada: { jenis: 'CDD', box: 'Wing box' }, tglKirim: hari(0) }),
  J('j2', 'Fuso', 'proses', 'CV Mitra Pangan', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0002', plat: 'D 8811 AB', driver: 'Bu Ratna', vendor: 'Pak Darto', bayar: 'cash', rate: 4500000, rateStatus: 'tunggu', sla: { batas: jam(-2) }, skema: { jenis: 'hybrid', dp: 70 }, titik: [P1({ ...sel }), D1({ langkah: { tiba: hari(0) + 'T10:00' } })], tglKirim: hari(0) }),
  J('j3', 'Trailer Impor', 'proses', 'PT Castrol Manufacturing Indonesia', { jenis: 'impor', noDo: 'ISL-TRL-2612-0003', bl: '6476367480', tps: 'NPCT1', consignee: 'PT Castrol', plat: 'B 9794 UWY', driver: 'Pak Eko', tahap: { ambilkt: hari(0) + 'T06:00' }, kontainerList: [{ no: 'TEMU4707229', size: '20', tipe: 'DRY' }, { no: 'UTCU4736314', size: '20', tipe: 'TNK', dg: true }], titik: [P1({ nama: 'NPCT1', kota: 'Jakarta Utara' }), D1({ nama: 'Gudang Castrol', kota: 'Cikarang' })], kendala: [{ id: 'kd1', teks: 'Antrean gate panjang', w: hari(0) + 'T09:00', selesai: false }] }),
  J('j4', 'Trailer Ekspor', 'proses', 'PT Ekspor Prima', { jenis: 'ekspor', noDo: 'ISL-TRL-2612-0004', plat: 'B 9001 TT', driver: 'Pak Dedi', tahap: {}, kontainerList: [{ no: 'MSKU1234565', size: '40', tipe: 'DRY' }], titik: [P1(), D1({ nama: 'Pelabuhan', kota: 'Jakarta Utara' })] }),
  J('j5', 'CDD', 'selesai', 'PT Selesai Baik', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0005', pod: 'kembali', tglPod: hari(-2), tglBayar: hari(-2), titik: [P1({ ...sel }), D1({ ...sel })] }, { tglSelesai: hari(-2) }),
  J('j6', 'CDD', 'batal', 'PT Batal Order', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0006', titik: [P1(), D1()], batal: { alasan: 'Customer menunda', oleh: 'Rina', w: hari(-1) + 'T10:00' } }),
  J('j7', 'CDD', 'selesai', 'PT Lama Selesai', { jenis: 'distribusi', noDo: 'ISL-DIS-2610-0007', pod: 'kembali', tglBayar: hari(-70), titik: [P1({ ...sel }), D1({ ...sel })] }, { tglSelesai: hari(-70), tglMasuk: hari(-75) }),
  J('j8', 'Trailer Impor', 'selesai', 'PT Arsip Excel', { jenis: 'impor', noDo: 'DJA1473140', kontainerList: [{ no: 'TGBU2191513', size: '20', tipe: 'DRY' }] }, { arsip: true, tglMasuk: '2026-05-14', tglSelesai: '2026-05-14' }),
]);
const DATA = () => ({ ...JSON.parse(JSON.stringify(awal)), dj_armada: { a1: { kelompokId: 'k1', plat: 'B 9104 XY', jenisArmada: 'CDD', kir: hari(-3), stnk: hari(400), pajak: hari(10), servis: { tglBerikut: hari(2), kmBerikut: 10000, odo: 9580 } } }, dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: [], adminKel: ['u-adm'] } }, pengguna: { ...awal.pengguna, 'u-ops': { email: 'ops@isl.test', nama: 'Dewi Ops', status: 'aktif', peran: 'dj', kelompokDJ: 'k1', akses: { mr: 0, qt: 0, cu: 0, dj: 2, lg: 0 } } }, dj_job: DJ });
const tunggu = (p, ms = 400) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const dok = (p, id) => p.evaluate((i) => (window.__FS.dj_job || {})[i], id);

async function buka(b, { tema, layar, email = 'codcodan1@gmail.com' }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 160)));
  await pasang(p, PUBLIK, { awal: DATA(), email });
  await p.addInitScript((t) => { try { localStorage.setItem('isl-tema', t); } catch (e) {} window.__FN = { djNomor: (d) => ({ nomor: 'ISL-' + (d.jenis || 'DIS') + '-2612-0099' }), djTautan: (d) => ({ token: 'tok' + d.jenis + 'x'.repeat(28), berlakuSampai: Date.now() + 36e5 * 40, aktif: true, jenis: d.jenis }) }; window.__buka = []; window.open = (u) => { window.__buka.push(u); return null; }; }, tema);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-daftar, #dj-root .dk-hp, #dj-root .dk-tugas', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 900);
  return { c, p, galat };
}
const foto = async (p, nama, awalan = 'pr5') => { if (GAMBAR && awalan === 'formc' && !/^1-galat/.test(nama)) await p.evaluate(() => document.querySelectorAll('.mr-toast').forEach((x) => x.remove())); // tanpa toast sisa langkah sebelumnya
  if (GAMBAR) await p.screenshot({ path: `${OUT}${awalan}-${nama}.png` }); };
const teks = (p, s) => p.evaluate((x) => (document.querySelector(x) || {}).innerText || '', s);

(async () => {
  const b = await chromium.launch();
  for (const tema of ['terang', 'gelap']) for (const layar of ['hp', 'desktop']) {
    const id = `${layar}-${tema}`, hp = layar === 'hp', fokus = tema === 'terang';
    const { c, p, galat } = await buka(b, { tema, layar });
    // tab awal: admin/Head = Beranda (HP dan desktop)
    const tab = await teks(p, '.dj-tabs .is-aktif');
    cek(`${id}: tab awal`, /Beranda/.test(tab), tab);
    cek(`${id}: tab Performa lama tidak ada`, !(await p.evaluate(() => !!document.querySelector('.dj-tabs [data-v="performa"]'))));
    {
      const bt = await p.evaluate(() => ({ ring: !!document.querySelector('.dk-ring[data-animasi-persen]'), pct: (document.querySelector('.dk-ring b') || {}).textContent, kartu: document.querySelectorAll('.dk-cd').length, qa: [...document.querySelectorAll('.dk-qa button')].map((x) => x.textContent.trim()) }));
      cek(`${id}: beranda cincin SLA + kartu langkah + aksi cepat`, bt.ring && bt.pct === '75%' && bt.kartu >= 2 && (!hp || bt.qa.some((x) => /Catat order/.test(x))), JSON.stringify(bt));
      const pf = await p.evaluate(() => ({ kp: [...document.querySelectorAll('.dk-kp > div span')].map((x) => x.textContent), mini: document.querySelectorAll('.dk-mini button').length, agenda: document.querySelectorAll('.dk-ag').length, seg: [...document.querySelectorAll('.dk-seg button')].map((x) => x.textContent), menu: (document.querySelector('.dk-pbtn') || {}).textContent, lap: !!document.querySelector('[data-dk="laporan"]') }));
      cek(`${id}: beranda 4 kartu Hari ini + Performa 4 KPI + Tanggal penting + segmen + menu periode + Laporan`, pf.mini === 4 && pf.kp.join('|') === 'Pengiriman|Tepat SLA|Bermasalah|Biaya (cost)' && pf.agenda === 3 && pf.seg.join('|') === 'Data pengiriman|Tim tracking' && /Bulan ini/.test(pf.menu) && pf.lap, JSON.stringify(pf));
      await klik(p, '[data-dk="per-menu"]'); await tunggu(p, 200);
      cek(`${id}: menu periode 4 pilihan`, (await p.evaluate(() => [...document.querySelectorAll('.dk-pmn__l button')].map((x) => x.textContent.trim()).join('|'))) === 'Hari ini|Minggu ini|Bulan ini|Rentang tanggal…');
      await klik(p, '[data-dk="per"][data-v="hari"]'); await tunggu(p, 200);
      cek(`${id}: pilih Hari ini mengganti judul`, /Hari ini/.test(await teks(p, '.dk-pbtn')));
      await klik(p, '[data-dk="seg"][data-v="tim"]'); await tunggu(p, 300);
      cek(`${id}: segmen Tim tracking tampil`, !!(await p.evaluate(() => document.querySelector('.dkt-chip, .dk-perf .dk-kosong'))));
      await klik(p, '[data-dk="seg"][data-v="kirim"]'); await klik(p, '[data-dk="per-menu"]'); await klik(p, '[data-dk="per"][data-v="bulan"]'); await tunggu(p, 200);
      cek(`${id}: kembali ke Bulan ini`, /Bulan ini/.test(await teks(p, '.dk-pbtn')));
      await tunggu(p, 1000); await foto(p, `beranda-${id}`);
      await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 500);
    }
    // daftar
    const d = await p.evaluate(() => ({ chips: [...document.querySelectorAll('.dk-fc')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), baris: document.querySelectorAll('#dj-root .dk-it').length, ikon: document.querySelectorAll('#dj-root .dk-it .dk-ik i').length, kontainer: !!document.querySelector('.dk-trk svg') }));
    cek(`${id}: chip filter + arsip`, d.chips.join('|') === 'Semua 6|Berjalan 2|Selesai 1|Bermasalah 2|Dibatalkan 1|Tunggu setuju 1|🗄 Arsip', d.chips.join('|'));
    cek(`${id}: daftar 6 baris, ikon tahap, ikon kontainer Trailer`, d.baris === 6 && d.ikon >= 30 && d.kontainer, JSON.stringify(d));
    await foto(p, `daftar-${id}`);
    if (fokus) {
      await klik(p, '.dk-fc[data-v="Bermasalah"]'); await tunggu(p, 300);
      cek(`${id}: filter Bermasalah = Trailer ber-kendala`, (await p.evaluate(() => [...document.querySelectorAll('#dj-root .dk-it b')].map((x) => x.textContent))).some((t) => /Castrol/.test(t)));
      await klik(p, '.dk-fc[data-v="semua"]'); await tunggu(p, 200);
    }
    // arsip + cari
    await klik(p, '.dk-fc--arsip'); await tunggu(p, 500);
    const ar = await p.evaluate(() => ({ n: document.querySelectorAll('#dj-root .dk-it--arsip').length, bln: !!document.querySelector('.dk-bln select'), aktifTersembunyi: ![...document.querySelectorAll('#dj-root .dk-it b')].some((x) => /Sinar Jaya/.test(x.textContent)) }));
    cek(`${id}: arsip hanya baca, bulan terbaru 1 baris, filter bulan`, ar.n === 1 && ar.bln && ar.aktifTersembunyi, JSON.stringify(ar));
    await foto(p, `arsip-${id}`);
    if (fokus) {
      await klik(p, '.dk-fc--arsip'); await tunggu(p, 200);
      await p.fill('#dj-cari', 'TGBU2191513'); await tunggu(p, 500);
      cek(`${id}: cari kontainer menampilkan "Dari arsip"`, /Dari arsip/.test(await teks(p, '#dj-root')) && (await p.evaluate(() => document.querySelectorAll('#dj-root .dk-it--arsip').length)) === 1);
      await p.fill('#dj-cari', ''); await tunggu(p, 300);
    } else { await klik(p, '.dk-fc--arsip'); await tunggu(p, 300); }
    // detail
    await p.evaluate(() => [...document.querySelectorAll('#dj-root .dk-it')].find((x) => /Sinar Jaya/.test(x.textContent)).click()); await tunggu(p, 700);
    const dt = await p.evaluate(() => ({ tile: [...document.querySelectorAll('.dk-qat button, .dk-menu button')].map((x) => x.textContent.trim()), maju: (document.querySelector('.dk-maju') || {}).textContent, batal: !!document.querySelector('.dk-batal'), hp: !!document.querySelector('.dk-dt--hp'), dk: !!document.querySelector('.dk-dt--dk'), kolom: document.querySelectorAll('.dk-kol > div').length }));
    cek(`${id}: detail ${hp ? 'HP (A)' : 'desktop (C)'} + tombol maju`, (hp ? dt.hp : dt.dk && dt.kolom === 3) && /Tiba di pick up/.test(dt.maju || '') && dt.batal, JSON.stringify(dt));
    await foto(p, `detail-${id}`);
    if (fokus) {
      // langkah titik: tulis per jalur (rinci.titik), bukan rinci utuh
      await klik(p, '.dk-maju'); await tunggu(p, 600);
      const f1 = await dok(p, 'j1');
      cek(`${id}: langkah ditulis per jalur "rinci.titik"`, !!f1['rinci.titik'] && f1['rinci.titik'][0].langkah.tiba && /^Ega/.test(f1['rinci.titik'][0].oleh.tiba) && f1.rinci.titik[0].langkah === undefined, JSON.stringify(f1['rinci.titik'] && f1['rinci.titik'][0]));
      cek(`${id}: tombol maju berganti ke Mulai muat`, /Mulai muat/.test(await teks(p, '.dk-maju')));
      // ubah No. DO
      await klik(p, hp ? '.dk-qat button[data-dk="ubah-do"]' : '.dk-menu button[data-dk="ubah-do"]'); await tunggu(p, 100);
      if (!hp) { await p.evaluate(() => document.querySelector('.dk-menu').setAttribute('open', '')); await klik(p, '.dk-menu button[data-dk="ubah-do"]'); }
      await tunggu(p, 400); await p.fill('#dk-do', 'ISL-DIS-2612-0099'); await klik(p, '[data-dk="ubah-do-simpan"]'); await tunggu(p, 600);
      const f2 = await dok(p, 'j1');
      cek(`${id}: ubah No. DO + riwayat per jalur`, f2['rinci.noDo'] === 'ISL-DIS-2612-0099' && f2['rinci.noDoRiwayat'][0].dari === 'ISL-DIS-2612-0001' && /^Ega/.test(f2['rinci.noDoRiwayat'][0].oleh), JSON.stringify(f2['rinci.noDoRiwayat']));
      // lapor kendala (subkoleksi + ringkasan rinci)
      await klik(p, hp ? '.dk-qat button[data-dk="kendala"]' : '.dk-menu button[data-dk="kendala"]');
      if (!hp) { await p.evaluate(() => document.querySelector('.dk-menu').setAttribute('open', '')); await klik(p, '.dk-menu button[data-dk="kendala"]'); }
      await tunggu(p, 400); await p.fill('#dk-kt', 'Ban depan bocor di tol'); await klik(p, '[data-dk="kendala-simpan"]'); await tunggu(p, 700);
      const kd = await p.evaluate(() => Object.values(window.__FS['dj_job/j1/kendala'] || {}));
      cek(`${id}: kendala masuk subkoleksi`, kd.length === 1 && kd[0].status === 'buka' && kd[0].dari === 'ops', JSON.stringify(kd));
      cek(`${id}: kendala tampil di detail dan job jadi Bermasalah`, /Ban depan bocor/.test(await teks(p, '#dj-root')) && /Bermasalah/.test(await teks(p, '.dk-chips, .dk-hero2')));
      // tautan driver (callable) + pesan WA
      await klik(p, hp ? '.dk-qat button[data-dk="tautan"][data-v="driver"]' : '.dk-menu button[data-dk="tautan"][data-v="driver"]');
      if (!hp) { await p.evaluate(() => document.querySelector('.dk-menu').setAttribute('open', '')); await klik(p, '.dk-menu button[data-dk="tautan"][data-v="driver"]'); }
      await p.waitForSelector('[data-dk="wa-kirim"]', { timeout: 5000 }); await foto(p, `tautan-${id}`);
      await klik(p, '[data-dk="wa-kirim"]'); await tunggu(p, 600);
      const wa = await p.evaluate(() => window.__buka[0] || '');
      cek(`${id}: WhatsApp terbuka dengan nomor 62 dan pesan memuat tautan, tanpa rate`, /^https:\/\/wa\.me\/6281234567890\?text=/.test(wa) && /isl\.test%2Fd%2Ftokdriver/.test(wa) && !/rate|5\.000|4500/i.test(decodeURIComponent(wa)), wa.slice(0, 160));
      const f3 = await dok(p, 'j1'); cek(`${id}: status terkirim ditulis per jalur`, !!f3['rinci.tautanDriver.terkirim'], Object.keys(f3).join(','));
      const sh = await p.evaluate(() => ({ drv: !!document.querySelector('#dk-wa-d'), urusBtn: !!document.querySelector('[data-dk="urus-buka"]'), urusSembunyi: !!(document.querySelector('#dk-urus') || {}).hidden, salin: !!document.querySelector('[data-dk="salin"]'), cabut: !!document.querySelector('[data-dk="cabut"]') }));
      cek(`${id}: lembar Bagikan: baris Driver, "+ Kirim juga ke pengurus" (pengurus tersembunyi), Salin tautan`, sh.drv && sh.urusBtn && sh.urusSembunyi && sh.salin && sh.cabut, JSON.stringify(sh));
      await klik(p, '[data-dk="urus-buka"]'); await p.fill('#dk-un', 'Pak Eko'); await p.fill('#dk-wa-u', '081299990000'); await klik(p, '[data-dk="wa-kirim"][data-p="u"]'); await tunggu(p, 600);
      const wb = await p.evaluate(() => window.__buka[1] || ''), f3b = await dok(p, 'j1');
      cek(`${id}: kirim ke pengurus: wa.me nomor pengurus, status + nama pengurus per jalur`, /^https:\/\/wa\.me\/6281299990000\?text=/.test(wb) && !!f3b['rinci.tautanDriver.terkirimUrus'] && f3b['rinci.pengurus.nama'] === 'Pak Eko' && f3b['rinci.pengurus.wa'] === '081299990000', wb.slice(0, 80) + JSON.stringify(f3b));
      await klik(p, '[data-aksi="tutup-layer"]'); await tunggu(p, 200);
      cek(`${id}: detail: baris Lokasi live "Belum dikirim driver"`, /Lokasi live Belum dikirim driver/.test((await teks(p, '#dj-root')).replace(/\s+/g, ' ')));
      // batal: alasan wajib
      await p.evaluate(() => { const m = document.querySelector('.dk-menu'); if (m) m.setAttribute('open', ''); });
      await klik(p, '.dk-batal'); await tunggu(p, 400); await klik(p, '[data-dk="batal-simpan"]'); await tunggu(p, 300);
      cek(`${id}: batal tanpa alasan ditolak`, (await dok(p, 'j1')).status === 'proses');
      await p.fill('#dk-ba', 'Customer membatalkan order'); await klik(p, '[data-dk="batal-simpan"]'); await tunggu(p, 700);
      const f4 = await dok(p, 'j1'); cek(`${id}: batal tersimpan dengan alasan`, f4.status === 'batal' && f4['rinci.batal'].alasan === 'Customer membatalkan order', JSON.stringify(f4['rinci.batal']));
      // Trailer: tahap berikut + POD fisik
      await klik(p, '[data-dk="tutup"]'); await tunggu(p, 300);
      await p.evaluate(() => [...document.querySelectorAll('#dj-root .dk-it')].find((x) => /Castrol/.test(x.textContent)).click()); await tunggu(p, 600);
      cek(`${id}: Trailer Impor: maju = Perjalanan selesai`, /Perjalanan selesai/.test(await teks(p, '.dk-maju')), await teks(p, '.dk-maju'));
      await klik(p, '.dk-maju'); await tunggu(p, 500); const f5 = await dok(p, 'j3'); cek(`${id}: tahap Trailer per jalur`, !!f5['rinci.tahap.jalan'], Object.keys(f5).join(','));
    }
    if (tema === 'terang' && hp) {
      await klik(p, '[data-dk="tutup"]'); await tunggu(p, 300);
    }
    cek(`${id}: tanpa galat halaman`, !galat.length, galat.join(' | '));
    await c.close();
  }
  // Catat order model C (4 langkah): validasi per langkah, indikator bisa diketuk, Distribusi lalu Trailer Repo + biaya tambahan, detail
  for (const tema of ['terang', 'gelap']) for (const layar of ['hp', 'desktop']) {
    const id = `catat-${layar}-${tema}`, { c, p, galat } = await buka(b, { tema, layar }), sat = () => p.evaluate(() => ({ lg: (document.querySelector('.ct-lg__i.on') || {}).textContent, salah: [...document.querySelectorAll('#ct .ct-salah')].filter((x) => x.offsetParent).length, lnj: !document.querySelector('#ct-lnj').hidden, simpan: !document.querySelector('#ct-simpan').hidden, kbl: document.querySelector('#ct-kbl').textContent, sub: document.querySelector('#ct-subjudul').textContent }));
    const isi = (k, v) => p.evaluate(([k, v]) => { const el = [...document.querySelectorAll(`#ct [data-k="${k}"]`)].find((x) => x.offsetParent); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v]);
    await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 300);
    await p.evaluate(() => (window.__FS.dj_job_sebelum = Object.keys(window.__FS.dj_job)));
    if (!(await klik(p, '[data-dk="qa-catat"]'))) await klik(p, '[data-dj="baru"]'); await p.waitForSelector('#ct', { timeout: 4000 }).catch(() => {}); await tunggu(p, 400);
    let t = await sat();
    cek(`${id}: langkah 1, Batal di kiri, Lanjut di kanan, 4 indikator`, /^1/.test(t.lg) && t.kbl === 'Batal' && t.lnj && !t.simpan && (await p.evaluate(() => document.querySelectorAll('.ct-lg__i').length)) === 4 && /jenis order/.test(t.sub), JSON.stringify(t));
    await foto(p, `1-${id}`, 'formc');
    await klik(p, '#ct-lnj'); await tunggu(p, 200); t = await sat();
    cek(`${id}: Lanjut dengan isian wajib kosong tidak pindah, isian ditandai`, /^1/.test(t.lg) && t.salah === 3, JSON.stringify(t));
    await foto(p, `1-galat-${id}`, 'formc');
    await isi('customer', 'PT Sinar Jaya'); await isi('pick.0', 'Gudang Cikarang'); await isi('drop.0', 'Toko Bandung'); t = await sat();
    cek(`${id}: isian terisi melepas tanda merah`, t.salah === 0, JSON.stringify(t));
    await klik(p, '#ct-lnj'); await tunggu(p, 200); t = await sat();
    cek(`${id}: Lanjut pindah ke langkah 2, tombol Kembali`, /^2/.test(t.lg) && t.kbl === 'Kembali' && /muatan/.test(t.sub), JSON.stringify(t));
    await klik(p, '.ct-lg__i:nth-child(4)'); await tunggu(p, 200); t = await sat();
    cek(`${id}: ketuk indikator 4 berhenti di langkah 3 (vendor/rate kosong), ditandai`, /^3/.test(t.lg) && t.salah === 2, JSON.stringify(t));
    await isi('vendor', 'Pak Darto'); await isi('rate', '1800000'); await klik(p, '#ct-lnj'); await tunggu(p, 200); t = await sat();
    cek(`${id}: langkah 4 = ringkasan + Simpan, tanpa Lanjut`, /^4/.test(t.lg) && t.simpan && !t.lnj && (await p.evaluate(() => document.querySelectorAll('.ct-rg').length)) >= 7, JSON.stringify(t));
    await foto(p, `4-${id}`, 'formc');
    await klik(p, '.ct-lg__i:nth-child(1)'); await tunggu(p, 200); await klik(p, '[data-ct="set"][data-v="Trailer"]'); await tunggu(p, 200);
    await klik(p, '[data-ct="set"][data-k="jenisTr"][data-v="Repo"]'); await tunggu(p, 200);
    cek(`${id}: Repo mengganti label rute`, /Tujuan \(depo/.test(await teks(p, '#ct-b-rute')), await teks(p, '#ct-b-rute'));
    await isi('pick.0', 'Depo MT A'); await isi('drop.0', 'Gudang Cikarang'); await klik(p, '#ct-lnj'); await tunggu(p, 200);
    cek(`${id}: Repo langkah 2: kontainer wajib; Customer dan dokumen`, /^2/.test((await sat()).lg) && /Repo: kontainer kosong/.test(await teks(p, '#ct-b-kontainer')), (await sat()).lg);
    await klik(p, '#ct-lnj'); await tunggu(p, 200); t = await sat();
    cek(`${id}: Lanjut di langkah 2 menandai kontainer (customer sudah terisi dari langkah Distribusi)`, /^2/.test(t.lg) && t.salah === 1, JSON.stringify(t));
    const dk = await p.evaluate(() => ({ bl: !!document.querySelector('#ct [data-k="bl"]'), aju: !!document.querySelector('#ct [data-k="aju"]'), tps: !!document.querySelector('#ct [data-k="tps"]'), fe: (document.querySelector('#ct-b-dokumen .is-aktif[data-k="fe"]') || {}).textContent, ent: (document.querySelector('#ct-b-dokumen .is-aktif[data-k="entitas"]') || {}).textContent, size: [...document.querySelectorAll('#ct select[data-k="kont.0.size"] option')].map((x) => x.textContent).join(), tipe: [...document.querySelectorAll('#ct select[data-k="kont.0.tipe"] option')].map((x) => x.textContent).join() }));
    cek(`${id}: Repo menyembunyikan B/L, AJU, TPS; F/E MTY, entitas ISL, size dan type baru`, !dk.bl && !dk.aju && !dk.tps && dk.fe === 'MTY' && dk.ent === 'ISL' && dk.size === '20,40,40 OQ' && dk.tipe === 'DRY,TNK,RF,FLT', JSON.stringify(dk));
    await foto(p, `2-repo-${id}`, 'formc');
    await isi('customer', 'CUSTA'); await isi('kont.0.no', 'TEMU4707229'); await klik(p, '[data-ct="set"][data-k="entitas"][data-v="LIANI"]'); await klik(p, '#ct-lnj'); await tunggu(p, 200); t = await sat();
    cek(`${id}: langkah 3 setelah langkah 2 lengkap`, /^3/.test(t.lg), JSON.stringify(t));
    await klik(p, '[data-ct="set"][data-k="unit"][data-v="internal"]'); await tunggu(p, 200);
    await klik(p, '#ct-r-biaya .ct-h'); await tunggu(p, 200); await klik(p, '[data-bi-kat="LOLO"]'); await klik(p, '[data-bi-kat="Parkir"]'); 
    await p.evaluate(() => { document.querySelectorAll('#ct [data-bi]').forEach((el, i) => { el.value = i ? '50000' : '150000'; el.dispatchEvent(new Event('input', { bubbles: true })); }); }); await tunggu(p, 200);
    await klik(p, '[data-bi-lain]'); await p.fill('[data-bi-nama]', 'Kuli'); await p.fill('[data-bi-nom2]', '25000'); await klik(p, '[data-bi-ok]'); await tunggu(p, 200);
    cek(`${id}: judul kartu biaya "n biaya · Rp total" + Kategori lain`, /3 biaya · Rp 225\.000/.test(await teks(p, '#ct-r-biaya .ct-r')) && /Rp 225\.000/.test(await teks(p, '[data-bi-total]')), await teks(p, '#ct-r-biaya .ct-r'));
    await foto(p, `3-biaya-${id}`, 'formc');
    await klik(p, '#ct-lnj'); await tunggu(p, 200); await klik(p, '#ct-simpan'); await tunggu(p, 900);
    const rp = await p.evaluate(() => { const l = Object.values(window.__FS.dj_job).filter((x) => x.customer === 'CUSTA'); return l[0] || null; });
    cek(`${id}: Repo tersimpan: kategori, F/E, entitas, biaya tambahan, tanpa B/L`, !!rp && rp.kategori === 'Trailer Repo' && rp.rinci.jenis === 'repo' && rp.rinci.fe === 'MTY' && rp.rinci.entitas === 'LIANI' && JSON.stringify(rp.rinci.biayaTambahan) === JSON.stringify([{ kat: 'LOLO', nom: 150000 }, { kat: 'Parkir', nom: 50000 }, { kat: 'Kuli', nom: 25000 }]) && !rp.rinci.bl && rp.rinci.kontainerList[0].no === 'TEMU4707229', JSON.stringify(rp && rp.rinci));
    await tunggu(p, 500); await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 300);
    await p.evaluate(() => [...document.querySelectorAll('#dj-root .dk-it')].find((x) => /CUSTA/.test(x.textContent)).click()); await tunggu(p, 700);
    const dt = await p.evaluate(() => ({ bt: (document.querySelector('.dk-bt') || {}).innerText || '', ubah: !!document.querySelector('[data-dk="biaya"]'), eir: /EIR/.test(document.querySelector('.dk-tl').innerText), shipment: false }));
    cek(`${id}: detail: kartu Biaya memuat biaya tambahan + tombol Ubah, tahap Repo berlabel EIR`, /LOLO/.test(dt.bt) && /3 biaya · Rp 225\.000/.test(dt.bt) && dt.ubah && dt.eir, JSON.stringify(dt));
    await foto(p, `detail-${id}`, 'formc');
    await klik(p, '[data-dk="biaya"]'); await tunggu(p, 400);
    await p.evaluate(() => { const el = document.querySelector('#dk-bi [data-bi="0"]'); el.value = '175000'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await klik(p, '[data-dk="biaya-simpan"]'); await tunggu(p, 600);
    const ub = await p.evaluate(() => Object.values(window.__FS.dj_job).find((x) => x.customer === 'CUSTA'));
    cek(`${id}: ubah biaya tambahan ditulis per jalur rinci.biayaTambahan`, JSON.stringify(ub['rinci.biayaTambahan']) === JSON.stringify([{ kat: 'LOLO', nom: 175000 }, { kat: 'Parkir', nom: 50000 }, { kat: 'Kuli', nom: 25000 }]), JSON.stringify(ub['rinci.biayaTambahan']));
    const kb = await p.evaluate(() => (window.__FS.dj_kelompok.k1 || {}).kategoriBiaya || null);
    cek(`${id}: nama baru masuk dj_kelompok.kategoriBiaya.trailer (daftar lengkap); distribusi tetap bawaan`, !!kb && kb.trailer.length === 11 && kb.trailer[10] === 'Kuli' && kb.trailer[0] === 'LOLO' && kb.distribusi.length === 7, JSON.stringify(kb));
    // Pengaturan kelompok: kelola daftar kategori biaya (tambah, naik, hapus)
    await klik(p, '.dj-tabs [data-v="kelompok"]'); await tunggu(p, 400); await klik(p, '[data-dj="subkel"][data-v="kpi"]'); await tunggu(p, 500);
    const n0 = await p.evaluate(() => document.querySelectorAll('[data-kb-kel] .kb-lini:first-of-type .kb-baris span:first-child').length);
    await p.fill('[data-kb-nama="trailer"]', 'Timbang'); await klik(p, '[data-kb="tambah"][data-j="trailer"]'); await tunggu(p, 500);
    const kb2 = await p.evaluate(() => window.__FS.dj_kelompok.k1.kategoriBiaya);
    cek(`${id}: Pengaturan menambah kategori biaya Trailer`, n0 > 0 && kb2.trailer[kb2.trailer.length - 1] === 'Timbang' && kb2.trailer.length === 12, JSON.stringify(kb2 && kb2.trailer));
    await klik(p, '[data-kb="hapus"][data-j="trailer"][data-i="11"]'); await tunggu(p, 500);
    cek(`${id}: Pengaturan menghapus kategori`, (await p.evaluate(() => window.__FS.dj_kelompok.k1.kategoriBiaya.trailer.length)) === 11);
    await foto(p, `pengaturan-${id}`, 'formc');
    cek(`${id}: tanpa galat halaman`, !galat.length, galat.join(' | '));
    await c.close();
  }
  // Ops (tugas hari ini): HP dan desktop
  for (const layar of ['hp', 'desktop']) {
    const { c, p, galat } = await buka(b, { tema: 'terang', layar, email: 'ops@isl.test' });
    const id = 'ops-' + layar, tab = await teks(p, '.dj-tabs .is-aktif');
    cek(`${id}: tab awal Tugas hari ini`, /Tugas hari ini/.test(tab), tab);
    const t = await p.evaluate(() => ({ kartu: document.querySelectorAll('.dk-tg').length, besar: document.querySelectorAll('.dk-btn--big').length, fab: !!document.querySelector('.fab--job'), cadangan: /Mode cadangan/.test(document.body.innerText), batalTile: !!document.querySelector('.dk-batal') }));
    cek(`${id}: kartu tugas + tombol langkah, tanpa FAB Catat order, tanpa mode cadangan`, t.kartu === 3 && t.besar === 3 && !t.fab && !t.cadangan, JSON.stringify(t));
    await foto(p, `tugas-${id}`);
    await klik(p, '.dk-tg [data-dk="buka"]'); await tunggu(p, 600);
    cek(`${id}: Ops tidak punya Batalkan / Ubah No. DO`, !(await p.evaluate(() => !!document.querySelector('.dk-batal, [data-dk="ubah-do"]'))));
    await klik(p, '[data-dk="tutup"]'); await tunggu(p, 300);
    cek(`${id}: kembali ke tab Tugas hari ini`, /Tugas hari ini/.test(await teks(p, '.dj-tabs .is-aktif')));
    cek(`${id}: tanpa galat halaman`, !galat.length, galat.join(' | '));
    await c.close();
  }
  // desktop terang: tugas hari ini sebagai cadangan (Head)
  { const { c, p } = await buka(b, { tema: 'terang', layar: 'desktop' }); await tunggu(p, 500); cek('desktop head: tab Beranda (bukan Tugas hari ini) dengan Perlu langkah', /Beranda/.test(await teks(p, '.dj-tabs .is-aktif')) && /Perlu langkah/.test(await teks(p, '#dj-root'))); await foto(p, 'tugas-head-desktop-terang'); await c.close(); }
  await b.close();
  console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
