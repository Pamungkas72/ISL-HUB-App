// Tangkapan + uji fungsi layar Absensi karyawan (HP 390x844 dan desktop 1280x800, tema terang dan gelap) dengan Firebase tiruan.
// Jalankan: NODE_PATH=$(npm root -g) node tests/audit/tangkap-absensi-karyawan.js [--en] [--layar=hp|desktop] [--tema=terang|gelap] [--fungsi]
// Keluaran: /tmp/claude-0/s/623565462828/scratchpad/tangkap/abs-<layar>-<hp|dt>-<tema>.png. --en menulis teks yang belum diterjemahkan.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const OUT = process.env.TANGKAP_OUT || '/tmp/claude-0/s/623565462828/scratchpad/tangkap/'; fs.mkdirSync(OUT, { recursive: true });
const argv = process.argv.slice(2), EN = argv.includes('--en'), FUNGSI = argv.includes('--fungsi');
const pilih = (k, semua) => { const a = argv.find(x => x.startsWith('--' + k + '=')); return a ? [a.split('=')[1]] : semua; };
const LAYAR = pilih('layar', ['hp', 'desktop']), TEMA = pilih('tema', ['terang', 'gelap']);
const tunggu = (p, ms = 400) => p.waitForTimeout(ms);
// getUserMedia dan GPS butuh secure context: http://localhost dianggap aman, jadi berkas public/ juga disajikan di sana (pasang() hanya melayani isl.test).
const BASE = 'http://localhost';
const sajikan = (page) => page.route(BASE + '/**', r => {
  const tipe = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp' };
  let q = new URL(r.request().url()).pathname; if (q === '/') q = '/index.html'; const f = path.join(PUBLIK, q);
  if (!f.startsWith(PUBLIK) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: tipe[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
});
const UID = 'u-codcodan1', HARI = '2026-12-14'; // Senin; waktu dikunci 08.57 WIB
const ZONA = { lat: -6.1214, lng: 106.8833 }, LUAR = { lat: -6.3069, lng: 107.1715 };

// data absensi minimum (tambahan di atas data-contoh): satu zona, template Kantor, riwayat bulan berjalan, dua dinas
const jam = (tgl, hm) => `${tgl}T${hm}:00+07:00`;
const dok = (tgl, st, m, p, telat = 0, x = {}) => ({ uid: UID, nama: 'Ega', tanggal: tgl, templateId: 'kantor', status: st, telatMenit: telat, pulangStatus: p ? 'normal' : null, dinasId: null, bebasTelat: false, dibatalkan: false, masuk: { jam: jam(tgl, m), lat: ZONA.lat, lng: ZONA.lng, akurasi: 12, zonaId: st === 'dinas' ? null : 'zk', jarak: 30, foto: '' }, pulang: p ? { jam: jam(tgl, p), lat: ZONA.lat, lng: ZONA.lng, akurasi: 14, zonaId: 'zk', jarak: 28, foto: '' } : null, ...x });
const DATA = () => {
  const d = JSON.parse(JSON.stringify(awal));
  d.pengaturan = { fitur: { absensi: true } }; // saklar Absensi aktif (Pengaturan › Fitur aplikasi)
  d.absensi_zona = { zk: { nama: 'Kantor Pusat', ...ZONA, radius: 100 } };
  d.absensi_template = { kantor: { nama: 'Kantor', mulai: '09:00', selesai: '17:00', hari: [1, 2, 3, 4, 5], zonaIds: ['zk'], bebasLokasi: false } };
  d.absensi = {};
  [['2026-12-01', 'tepat', '08:49', '17:02'], ['2026-12-02', 'tepat', '08:55', '17:10'], ['2026-12-03', 'terlambat', '09:22', '17:05', 22], ['2026-12-04', 'tepat', '08:40', '16:58'], ['2026-12-07', 'tepat', '08:52', '17:01'], ['2026-12-08', 'tepat', '08:55', '17:10'], ['2026-12-09', 'dinas', '08:40', '16:58'], ['2026-12-10', 'terlambat', '09:22', '17:05', 22], ['2026-12-11', 'tepat', '08:49', '17:02']]
    .forEach(([t, s, m, p, l]) => { d.absensi[`${UID}_${t}`] = dok(t, s, m, p, l); });
  d.absensi_dinas = { d1: { uid: UID, nama: 'Ega', tanggal: '2026-12-17', jenisTujuan: 'customer', namaTujuan: 'CV Sinar Abadi', status: 'disetujui', otomatis: false }, d2: { uid: UID, nama: 'Ega', tanggal: '2026-12-15', jenisTujuan: 'customer', namaTujuan: 'PT Maju Jaya', status: 'menunggu', otomatis: false } };
  return d;
};

// pengganti Cloud Function: menulis ke data tiruan seperti server (cek zona, jam 08.57)
const MOCK = ({ HARI, UID, ZONA }) => {
  const S = () => (window.__FS = window.__FS || JSON.parse(JSON.stringify(window.__FS_AWAL || {})));
  const jarak = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const gal = (kode, rinci) => { throw { ok: false, kode, pesan: kode, rinci }; };
  window.__panggilan = [];
  const _f = window.fetch; window.fetch = async (u, o) => { // /api/absen/* dijawab tiruan
    const m = String(u).match(/\/api\/absen\/(\w+)$/); if (!m) return _f(u, o); const b = JSON.parse(o.body), n = m[1] === 'absenCatat' ? (b.jenis === 'pulang' ? 'absenPulang' : 'absenMasuk') : m[1];
    try { return new Response(JSON.stringify({ ok: true, data: await window.__FN[n](b) })); } catch (x) { return new Response(JSON.stringify(x && x.kode ? x : { ok: false, kode: 'GALAT_SERVER' }), { status: 422 }); }
  };
  window.__FN = {
    geocodeAlamat: async d => ({ alamatFormat: d.lat > -6.2 ? 'Jl. Medan Merdeka Timur 8, Jakarta Pusat' : 'Jl. Industri Selatan 5, Cikarang' }),
    absenMasuk: async d => {
      window.__panggilan.push(['absenMasuk', d]); const s = S(); s.absensi = s.absensi || {};
      if (d.akurasi > 100) gal('AKURASI_BURUK', { akurasi: d.akurasi });
      if (!/^[A-Za-z0-9+\/]+=*$/.test(d.foto || '')) gal('FOTO_TIDAK_VALID'); // foto base64 di badan
      const luar = jarak(d, ZONA) > 100, dinas = (Object.values(s.absensi_dinas || {}).find(x => x.uid === UID && x.tanggal === HARI && x.status !== 'ditolak'));
      if (luar && !dinas && !d.dinas) gal('DI_LUAR_ZONA', { jarak: Math.round(jarak(d, ZONA)), zona: 'Kantor Pusat' });
      if (luar && !dinas && d.dinas) { s.absensi_dinas = s.absensi_dinas || {}; s.absensi_dinas['dn1'] = { uid: UID, nama: 'Ega', tanggal: HARI, namaTujuan: d.dinas.namaTujuan, status: 'menunggu' }; }
      s.absensi[`${UID}_${HARI}`] = { uid: UID, nama: 'Ega', tanggal: HARI, templateId: 'kantor', status: luar ? 'dinas' : 'tepat', telatMenit: 0, pulangStatus: null, dibatalkan: false, bebasTelat: false, dinasId: luar ? 'dn1' : null, masuk: { jam: HARI + 'T08:57:00+07:00', lat: d.lat, lng: d.lng, akurasi: d.akurasi, zonaId: luar ? null : 'zk', jarak: 30, foto: d.foto }, pulang: null };
      return {};
    },
    absenPulang: async d => {
      window.__panggilan.push(['absenPulang', d]); const s = S(), k = `${UID}_${HARI}`;
      if (!/^[A-Za-z0-9+\/]+=*$/.test(d.foto || '')) gal('FOTO_TIDAK_VALID');
      if (!d.awal) gal('PULANG_AWAL', { selesai: '17:00' });
      s.absensi[k] = { ...s.absensi[k], pulangStatus: 'awal', pulang: { jam: HARI + 'T12:30:00+07:00', lat: d.lat, lng: d.lng, akurasi: d.akurasi, foto: d.foto } }; return {};
    },
    absenDinasLuarAjukan: async d => { window.__panggilan.push(['absenDinasLuarAjukan', d]); const s = S(); s.absensi_dinas = s.absensi_dinas || {}; s.absensi_dinas['dn' + Date.now()] = { uid: UID, nama: 'Ega', status: 'menunggu', ...d }; return { id: 'x' }; },
  };
};

const kumpulTeks = () => { // teks UI Bahasa Indonesia yang belum punya terjemahan (sama dengan uji-i18n)
  const LEWATI = '[data-no-i18n],script,style,textarea,noscript,.isl-host,.isl-page', T = new Set(), w = document.createTreeWalker(document.documentElement, 5, { acceptNode: x => x.nodeType === 1 && x.matches(LEWATI) ? 2 : 1 });
  let x = document.documentElement; const tr = window.ISLBahasa && window.ISLBahasa.terjemah; const catat = window.__i18nCatat; window.__i18nCatat = null;
  do { if (x.nodeType === 3) { const t = x.nodeValue.trim().replace(/\s+/g, ' '); if (t) T.add(t); } else for (const a of ['placeholder', 'title', 'aria-label']) { const v = x.getAttribute && x.getAttribute(a); if (v && v.trim()) T.add(v.trim()); } } while ((x = w.nextNode()));
  window.__i18nCatat = catat; return [...T].filter(t => !tr || tr(t) === t);
};

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const gagal = [], belum = new Set(); let jml = 0;
  for (const layar of LAYAR) for (const tema of TEMA) {
    const hp = layar === 'hp', sfx = `${hp ? 'hp' : 'dt'}-${tema}`;
    const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light', locale: EN ? 'en-US' : 'id-ID', timezoneId: 'Asia/Jakarta', permissions: ['camera', 'geolocation'], geolocation: { latitude: ZONA.lat + 0.0003, longitude: ZONA.lng + 0.0001, accuracy: 12 } });
    const p = await ctx.newPage(), galat = []; p.on('pageerror', e => galat.push('PAGE ' + e.message.slice(0, 160))); p.on('console', m => { if (m.type() === 'error' && !/tile|ERR_|404|favicon|Failed to load resource/.test(m.text())) galat.push('CONSOLE ' + m.text().slice(0, 160)); });
    await p.clock.setFixedTime(new Date(`${HARI}T08:57:00+07:00`)); // sebelum pasang(): lastLoginAt tiruan ikut waktu tetap, sesi tidak dianggap kedaluwarsa
    await pasang(p, PUBLIK, { awal: DATA(), bahasa: EN ? 'en' : 'id' }); await sajikan(p);
    await p.route('https://tile.openstreetmap.org/**', r => r.abort());
    await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); localStorage.setItem('abs-tawar:u-codcodan1', '1'); } catch (e) {} }, tema);
    await p.addInitScript(MOCK, { HARI, UID, ZONA }); if (EN) await p.addInitScript(() => { window.__i18nCatat = new Set(); });
    const foto = async nama => { await p.screenshot({ path: `${OUT}abs-${nama}-${sfx}.png`, fullPage: true }); jml++; if (EN) (await p.evaluate(kumpulTeks)).forEach(t => belum.add(t)); };
    const ke = async h => { await p.evaluate(x => { location.hash = x; }, h); await tunggu(p, 900); };
    const ambil = async () => { await p.waitForSelector('[data-k="ambil"]:not([disabled])'); await p.click('[data-k="ambil"]'); await p.waitForSelector('.abs-kam__hasil:not([hidden])'); };
    const geo = async (lat, lng, acc = 12) => { await ctx.setGeolocation({ latitude: lat, longitude: lng, accuracy: acc }); };
    const modul = async () => { // kontainer #modul-absen dipasang pembangun wiring; bila belum ada, dipasang di sini
      await p.evaluate(async uid => {
        let k = document.getElementById('modul-absen');
        if (!k) { if (!document.querySelector('link[href*="absensi.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/absensi.css'; document.head.appendChild(l); } k = document.createElement('div'); k.id = 'modul-absen'; k.className = 'app-content'; document.querySelector('.app-main').appendChild(k); }
        document.querySelectorAll('.app-content').forEach(x => x.classList.toggle('hidden', x !== k)); k.classList.remove('hidden');
        if (!window.__absMulai) { window.__absMulai = true; window.__ISL = window.__ISL || {}; const m = await import('/js/absensi-karyawan.js'); window.__mulai = () => m.mulaiAbsen(window.__USER, { nama: 'Ega' }); }
        await window.__mulai();
      }, UID); await tunggu(p, 1200);
    };
    try {
      await p.goto(BASE + '/app.html#beranda'); await p.waitForSelector('.abs-bd', { timeout: 15000 }); await tunggu(p, 900);
      await foto('beranda');
      // di zona
      await p.evaluate(() => { location.hash = '#absen'; }); await modul(); await p.waitForSelector('.abs-status--ok', { timeout: 10000 }); await ambil(); await tunggu(p, 500); await foto('zona');
      // luar zona + formulir terisi
      await geo(LUAR.lat, LUAR.lng); await p.click('[data-abs="lokasi"]'); await p.waitForSelector('#abs-dinas:not([hidden]) #abf-tujuan', { timeout: 10000 }); await tunggu(p, 1200);
      await p.fill('#abf-tujuan', 'PT Maju Jaya'); await p.fill('#abf-kontak', 'Pak Hendra'); await p.fill('#abf-hp', '0812 3456 7890'); await p.fill('#abf-butuh', 'Survei muatan dan negosiasi rate'); await p.fill('#abf-alasan', 'Customer minta survei langsung ke gudang sebelum kontrak bulan Januari.');
      await tunggu(p, 900); await foto('luar');
      // Kehadiran saya
      await ke('#absen/saya'); await modul(); await p.waitForSelector('.abs-kpi', { timeout: 10000 }); await tunggu(p, 1000); await foto('saya');
      if (FUNGSI && tema === 'terang') { // tarik data saya: PDF dan Excel benar-benar terunduh
        await ke('#absen/saya'); await modul(); await p.waitForSelector('.abs-kpi'); await p.waitForFunction(() => window.jspdf && window.jspdf.jsPDF.API.autoTable && window.XLSX && window.PdfAksen, null, { timeout: 15000 });
        for (const j of ['pdf', 'excel']) { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click(`[data-abs="${j}"]`)]); const f = d.suggestedFilename(); if (!f.startsWith('kehadiran-saya-2026-12-01_2026-12-14.')) gagal.push(`${sfx}: nama unduhan ${f}`); if (j === 'pdf') { await d.saveAs(OUT + 'abs-kehadiran-saya.pdf'); } }
      }
      // izin lokasi ditolak
      const c2 = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light', locale: 'id-ID', timezoneId: 'Asia/Jakarta', permissions: [] });
      const q = await c2.newPage(); await q.clock.setFixedTime(new Date(`${HARI}T08:57:00+07:00`)); await pasang(q, PUBLIK, { awal: DATA() }); await sajikan(q); await q.route('https://tile.openstreetmap.org/**', r => r.abort()); await q.addInitScript(t => { try { localStorage.setItem('isl-tema', t); localStorage.setItem('abs-tawar:u-codcodan1', '1'); } catch (e) {} }, tema); await q.addInitScript(MOCK, { HARI, UID, ZONA });
      await q.addInitScript(() => { navigator.geolocation.getCurrentPosition = (ok, err) => setTimeout(() => err({ code: 1 }), 50); });
      await q.goto(BASE + '/app.html#beranda'); await q.waitForSelector('.abs-bd', { timeout: 15000 });
      await q.evaluate(async uid => { let k = document.getElementById('modul-absen'); if (!k) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/absensi.css'; document.head.appendChild(l); k = document.createElement('div'); k.id = 'modul-absen'; k.className = 'app-content'; document.querySelector('.app-main').appendChild(k); } document.querySelectorAll('.app-content').forEach(x => x.classList.toggle('hidden', x !== k)); location.hash = '#absen'; const m = await import('/js/absensi-karyawan.js'); await m.mulaiAbsen(window.__USER, { nama: 'Ega' }); }, UID);
      await q.waitForSelector('.abs-status--bahaya', { timeout: 8000 }); await tunggu(q, 1200); await q.screenshot({ path: `${OUT}abs-izin-${sfx}.png`, fullPage: true }); jml++; await c2.close();

      if (FUNGSI && tema === 'terang') { // alur lengkap: di zona -> masuk -> pulang awal; luar zona dengan dinas; ajukan
        await ctx.setGeolocation({ latitude: ZONA.lat, longitude: ZONA.lng, accuracy: 150 }); await ke('#absen'); await modul(); await p.waitForSelector('.abs-status--warn'); await ambil(); await tunggu(p, 400);
        const mati = await p.evaluate(() => document.getElementById('abs-kirim').disabled); if (!mati) gagal.push(`${sfx}: tombol kirim harus nonaktif saat akurasi 150 m`);
        await geo(ZONA.lat, ZONA.lng, 15); await p.click('[data-abs="lokasi"]'); await p.waitForSelector('.abs-status--ok'); await p.click('#abs-kirim'); await p.waitForSelector('.abs-tercatat', { timeout: 8000 });
        const t1 = await p.textContent('.abs-besar'); if (t1.trim() !== '08.57') gagal.push(`${sfx}: jam masuk ${t1}`);
        await p.click('[data-abs="mulai-pulang"]'); await p.waitForSelector('#abs-kirim'); await p.waitForSelector('.abs-status--ok'); await ambil(); await p.click('#abs-kirim'); await p.waitForSelector('.mr-konfirm', { timeout: 6000 }); await foto('konfirmasi-pulang-awal'); await p.click('.mr-konfirm [data-x="ok"]'); await p.waitForSelector('.abs-tiga', { timeout: 8000 });
        const log = await p.evaluate(() => window.__panggilan.map(x => x[0] + (x[1].awal ? ':awal' : ''))); if (log.join() !== 'absenMasuk,absenPulang,absenPulang:awal') gagal.push(`${sfx}: urutan panggilan ${log.join()}`);
        // luar zona tanpa formulir lengkap: validasi; lalu kirim dengan formulir
        await p.evaluate(() => { delete window.__FS.absensi['u-codcodan1_2026-12-14']; window.__panggilan = []; }); await geo(LUAR.lat, LUAR.lng); await ke('#absen/x'); await ke('#absen'); await modul(); await p.waitForSelector('#abf-tujuan'); await ambil(); await p.click('#abs-kirim'); await tunggu(p, 500);
        const g = await p.evaluate(() => { const e = document.querySelector('.abs-galat'); return e && !e.hidden ? e.textContent : ''; }); if (!g) gagal.push(`${sfx}: validasi formulir dinas tidak muncul`); await foto('validasi-dinas');
        await p.fill('#abf-tujuan', 'PT Maju Jaya'); await p.fill('#abf-kontak', 'Pak Hendra'); await p.fill('#abf-hp', '0812 3456 7890'); await p.fill('#abf-alamat', 'Jl. Industri Selatan 5'); await p.fill('#abf-butuh', 'Survei'); await p.fill('#abf-alasan', 'Survei gudang'); await p.click('#abs-kirim'); await p.waitForSelector('.abs-tercatat--info', { timeout: 8000 });
        const d = await p.evaluate(() => window.__panggilan[0]); if (!d || !d[1].dinas || d[1].dinas.namaTujuan !== 'PT Maju Jaya' || !d[1].dinas.lat) gagal.push(`${sfx}: payload dinas salah ${JSON.stringify(d)}`);
        await ke('#absen/ajukan'); await modul(); await p.waitForSelector('#abf-tanggal'); await p.fill('#abf-tanggal', '2026-12-30'); await p.click('[data-abs="kirim-ajuan"]'); await tunggu(p, 300); const g2 = await p.evaluate(() => document.querySelector('.abs-galat').textContent); if (!/7 hari/.test(g2)) gagal.push(`${sfx}: batas 7 hari tidak diperiksa (${g2})`);
        await foto('ajukan');
      }
    } catch (er) { gagal.push(`${sfx}: ${String(er.message).split('\n').slice(0, 9).join(' | ').slice(0, 900)}`); try { await p.screenshot({ path: `${OUT}abs-GAGAL-${sfx}.png` }); } catch (_) {} }
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0); if (ov > 1) gagal.push(`${sfx}: overflow horizontal ${ov}px`);
    galat.forEach(x => gagal.push(`${sfx}: ${x}`)); await ctx.close();
  }
  await browser.close();
  if (EN) { fs.writeFileSync(OUT + 'belum-diterjemahkan.txt', [...belum].sort().join('\n')); console.log('Teks belum diterjemahkan:', belum.size); }
  console.log(`Tangkapan: ${jml} berkas di ${OUT}`);
  if (gagal.length) { console.log('GAGAL:\n' + gagal.join('\n')); process.exit(1); } else console.log('OK');
})();
