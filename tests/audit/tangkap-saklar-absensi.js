// Tangkapan + uji saklar Absensi (Pengaturan > Fitur aplikasi) di aplikasi ASLI dengan Firebase tiruan; data-contoh.js tidak diubah.
// Jalankan: NODE_PATH=$(npm root -g) node tests/audit/tangkap-saklar-absensi.js [--en] [--layar=hp|desktop] [--tema=terang|gelap]
// Keluaran: AUDIT_OUT (bawaan /tmp/claude-0/s/623565462828/scratchpad/tangkap-saklar/). --en: gagal bila ada teks Indonesia tersisa di Pengaturan > Fitur aplikasi.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('./firebase-tiruan.js');
const { awal: dasar } = require('./data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const argv = process.argv.slice(2), EN = argv.includes('--en');
const pilih = (k, semua) => { const a = argv.find(x => x.startsWith('--' + k + '='));  return a ? [a.split('=')[1]] : semua; };
const LAYAR = pilih('layar', ['hp', 'desktop']), TEMA = pilih('tema', ['terang', 'gelap']);
const OUT = process.env.AUDIT_OUT || '/tmp/claude-0/s/623565462828/scratchpad/tangkap-saklar/'; fs.mkdirSync(OUT, { recursive: true });
const tunggu = (p, ms = 500) => p.waitForTimeout(ms);
const hasil = []; const cek = (n, ok, c = '') => { hasil.push(ok); console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + c); };
const BELUM = new Set();

const data = (fitur) => {
  const a = JSON.parse(JSON.stringify(dasar));
  a.pengguna = { 'u-codcodan1': { nama: 'Ega Mulya', peran: 'master', status: 'aktif', email: 'codcodan1@gmail.com' }, 'u-sales': { nama: 'Sari Sales', peran: 'sales', status: 'aktif', email: 'sales@isl.test', kodeSales: 'SAR' }, 'u-dj': { nama: 'Dina DJ', peran: 'dj', status: 'aktif', email: 'dj@isl.test' } };
  if (fitur !== undefined) a.pengaturan = { fitur: { absensi: fitur, diubah: new Date('2026-12-12T02:12:00Z').toISOString(), diubahOleh: 'u-codcodan1', diubahOlehNama: 'Ega Mulya' } };
  return a;
};
async function buka(browser, c, { email = 'codcodan1@gmail.com', nama = 'Ega', fitur, hash = '#beranda', halaman = 'app.html', tanpaUser = false }) {
  const hp = c.l === 'hp';
  const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: c.t === 'gelap' ? 'dark' : 'light', locale: EN ? 'en-US' : 'id-ID', timezoneId: 'Asia/Jakarta' });
  const p = await ctx.newPage(), galat = []; p.on('pageerror', e => galat.push('PAGE ' + e.message.slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/tile|ERR_|404|favicon|Failed to load resource/.test(m.text())) galat.push('KONSOL ' + m.text().slice(0, 160)); });
  await pasang(p, PUBLIK, { email, nama, awal: data(fitur), bahasa: EN ? 'en' : 'id' });
  await p.route('https://tile.openstreetmap.org/**', r => r.abort());
  await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} }, c.t);
  if (tanpaUser) await p.addInitScript(() => { window.__USER = null; });
  if (EN) await p.addInitScript(() => { window.__i18nCatat = new Set(); });
  await p.goto('http://isl.test/' + halaman + hash);
  return { ctx, p, galat };
}
const foto = (p, n, c) => p.screenshot({ path: `${OUT}${n}-${c.l}-${c.t}${EN ? '-en' : ''}.png`, fullPage: true });
const teksBelum = (p) => p.evaluate(() => { // teks Indonesia yang belum diterjemahkan di kartu Fitur aplikasi, dialog, dan toast
  const tr = window.ISLBahasa && window.ISLBahasa.terjemah, out = new Set(), catat = window.__i18nCatat; window.__i18nCatat = null;
  for (const r of document.querySelectorAll('#fi-root, .mr-konfirm, #mr-toasts')) { const w = document.createTreeWalker(r, 5, { acceptNode: x => x.nodeType === 1 && x.matches('[data-no-i18n]') ? 2 : 1 }); let x; while ((x = w.nextNode())) { if (x.nodeType === 3) { const t = x.nodeValue.trim().replace(/\s+/g, ' '); if (t && /[a-z]/i.test(t) && tr && tr(t) === t && /\b(absensi|fitur|karyawan|nyalakan|matikan|diubah|aktifkan|nonaktif|disembunyikan|pengingat|tombol|tersimpan|hanya|untuk|dan|atau|dengan|sedang|kapan)\b/i.test(t)) out.add(t); } } }
  window.__i18nCatat = catat; return [...out];
});

(async () => {
  const browser = await chromium.launch();
  for (const l of LAYAR) for (const t of TEMA) {
    const c = { l, t }, id = `[${l}/${t}${EN ? '/en' : ''}]`;
    try {
      // 1-3. Pengaturan > Fitur aplikasi: nonaktif -> nyalakan (dialog) -> aktif -> matikan
      { const { ctx, p, galat } = await buka(browser, c, { hash: '#pengaturan/fitur' }); // dokumen belum ada = nonaktif
        await p.waitForSelector('[data-fi="absensi"]:not([disabled])', { timeout: 15000 }); await tunggu(p);
        const sw = () => p.getAttribute('[data-fi="absensi"]', 'aria-checked'), chip = () => p.textContent('.fi-chip');
        cek(`${id} awal nonaktif (role=switch, aria-checked=false, chip Nonaktif)`, (await sw()) === 'false' && (await p.getAttribute('[data-fi="absensi"]', 'role')) === 'switch' && /^(Nonaktif|Inactive)$/.test((await chip()).trim()), await chip());
        const kotak = await p.locator('[data-fi="absensi"]').boundingBox(); cek(`${id} area sentuh saklar >= 44px`, kotak.width >= 44 && kotak.height >= 44, JSON.stringify(kotak));
        cek(`${id} tanpa teks "Terakhir diubah" saat belum pernah diubah`, !(await p.locator('.fi-akhir').count()));
        await foto(p, 'fitur-nonaktif', c); if (EN) (await teksBelum(p)).forEach(x => BELUM.add(x));
        await p.click('[data-fi="absensi"]'); await p.waitForSelector('.mr-konfirm'); await tunggu(p, 300);
        cek(`${id} dialog konfirmasi muncul sebelum disimpan`, /Aktifkan Absensi\?|Turn on Attendance\?/.test(await p.textContent('.mr-konfirm')) && !(await p.evaluate(() => (window.__FS.pengaturan || {}).fitur)));
        await foto(p, 'fitur-dialog', c); if (EN) (await teksBelum(p)).forEach(x => BELUM.add(x));
        await p.click('.mr-konfirm [data-x="ok"]'); await p.waitForFunction(() => document.querySelector('[data-fi="absensi"]')?.getAttribute('aria-checked') === 'true'); await tunggu(p, 400);
        const dok = await p.evaluate(() => window.__FS.pengaturan.fitur);
        cek(`${id} tersimpan: absensi true, diubahOleh uid, diubahOlehNama nama (bukan email)`, dok.absensi === true && dok.diubahOleh === 'u-codcodan1' && dok.diubahOlehNama === 'Ega Mulya' && !/@/.test(JSON.stringify(dok)), JSON.stringify(dok));
        cek(`${id} chip Aktif + "Terakhir diubah <nama> · <tanggal> <jam>"`, /^(Aktif|Active)$/.test((await chip()).trim()) && /Ega Mulya · \d{1,2} \w{3,4} \d{4} \d{2}[.:]\d{2}$/.test((await p.textContent('.fi-akhir')).trim().replace(/\s+/g, ' ')), await p.textContent('.fi-akhir').catch(() => ''));
        await foto(p, 'fitur-aktif', c); if (EN) (await teksBelum(p)).forEach(x => BELUM.add(x));
        await p.click('[data-fi="absensi"]'); await p.waitForFunction(() => document.querySelector('[data-fi="absensi"]')?.getAttribute('aria-checked') === 'false'); await tunggu(p, 200);
        cek(`${id} dimatikan langsung (tanpa dialog), tersimpan false`, !(await p.locator('.mr-konfirm').count()) && (await p.evaluate(() => window.__FS.pengaturan.fitur.absensi)) === false);
        if (EN) (await teksBelum(p)).forEach(x => BELUM.add(x));
        cek(`${id} tanpa overflow horizontal`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1);
        cek(`${id} tanpa galat halaman/konsol (Pengaturan)`, !galat.length, galat.join(' | ')); await ctx.close(); }

      if (EN) continue; // sisanya perilaku, bukan teks
      // 4. Beranda: tanpa kartu Absen saat nonaktif, dengan kartu saat aktif
      for (const f of [false, true]) { const { ctx, p, galat } = await buka(browser, c, { fitur: f, hash: '#beranda' });
        await p.waitForSelector('#bd-root .bd-top', { timeout: 15000 }); await tunggu(p, 1800);
        const ada = await p.locator('.abs-bd').count(); cek(`${id} Beranda ${f ? 'aktif: kartu Absen tampil' : 'nonaktif: tanpa kartu Absen'}`, f ? ada === 1 : ada === 0, 'kartu=' + ada); await foto(p, 'beranda-' + (f ? 'aktif' : 'nonaktif'), c);
        cek(`${id} Beranda ${f ? 'aktif' : 'nonaktif'}: tanpa galat`, !galat.length, galat.join(' | ')); await ctx.close(); }
      // 5. #absen diarahkan saat nonaktif; tetap terbuka saat aktif
      { const { ctx, p } = await buka(browser, c, { fitur: false, hash: '#absen' }); await p.waitForFunction(() => location.hash === '#beranda', null, { timeout: 15000 }).catch(() => {}); await tunggu(p, 400);
        cek(`${id} #absen nonaktif -> #beranda + toast`, (await p.evaluate(() => location.hash)) === '#beranda' && /Absensi sedang nonaktif\./.test(await p.textContent('#mr-toasts').catch(() => '')), await p.evaluate(() => location.hash)); await ctx.close(); }
      { const { ctx, p } = await buka(browser, c, { fitur: true, hash: '#absen' }); await tunggu(p, 1500); cek(`${id} #absen aktif tetap di #absen`, (await p.evaluate(() => location.hash)) === '#absen'); await ctx.close(); }
      // 6. Halaman pengurus Absensi: banner saat nonaktif, tanpa banner saat aktif
      for (const f of [false, true]) { const { ctx, p } = await buka(browser, c, { fitur: f, hash: '#absensi' }); await p.waitForSelector('.aa', { timeout: 15000 }); await tunggu(p, 1500);
        const b = await p.locator('#modul-absensi .mr-banner', { hasText: 'Absensi nonaktif' }).count(); cek(`${id} halaman pengurus ${f ? 'aktif: tanpa banner' : 'nonaktif: banner info'}`, f ? b === 0 : b === 1, 'banner=' + b); if (!f) await foto(p, 'pengurus-banner', c); await ctx.close(); }
      // 7. Peran sales tidak melihat Fitur aplikasi (menu maupun tautan langsung)
      { const { ctx, p } = await buka(browser, c, { email: 'sales@isl.test', nama: 'Sari', fitur: true, hash: '#pengaturan/fitur' }); await p.waitForSelector('#st-root', { timeout: 15000 }); await tunggu(p, 1200);
        const tx = await p.textContent('#st-root'); cek(`${id} sales: tanpa bagian Fitur aplikasi`, !/Fitur aplikasi/.test(tx) && !(await p.locator('#fi-root, [data-fi="absensi"]').count())); await ctx.close(); }
      // 8. Halaman login: tombol "Absen hari ini" tersembunyi bawaan, muncul hanya bila aktif
      for (const f of [false, true]) { const { ctx, p } = await buka(browser, c, { fitur: f, halaman: 'index.html', hash: '', tanpaUser: true }); await p.waitForSelector('#btn-submit', { timeout: 15000 }); await tunggu(p, 1200);
        const v = await p.locator('#btn-absen').isVisible(); cek(`${id} login ${f ? 'aktif: tombol Absen hari ini tampil' : 'nonaktif: tombol tersembunyi'}`, v === f); if (!f) await foto(p, 'login-nonaktif', c); await ctx.close(); }
      // 9. Anggota Daily Job (peran dj): tombol topbar dan rute #absen
      for (const f of [false, true]) { const { ctx, p } = await buka(browser, c, { email: 'dj@isl.test', nama: 'Dina', fitur: f, hash: '#dailyjob' }); await p.waitForSelector('.app-topbar', { timeout: 15000 }); await tunggu(p, 1800);
        const n = await p.locator('#btn-absen-dj').count(); cek(`${id} anggota DJ ${f ? 'aktif: tombol Absen di topbar' : 'nonaktif: tanpa tombol Absen'}`, f ? n === 1 : n === 0, 'tombol=' + n);
        if (!f) { await p.evaluate(() => { location.hash = '#absen'; }); await tunggu(p, 1200); cek(`${id} anggota DJ nonaktif: #absen -> #dailyjob + toast`, (await p.evaluate(() => location.hash)) === '#dailyjob' && /Absensi sedang nonaktif\./.test(await p.textContent('#mr-toasts').catch(() => ''))); }
        await ctx.close(); }
    } catch (er) { cek(`${id} skenario selesai tanpa pengecualian`, false, String(er.message).split('\n').slice(0, 6).join(' | ').slice(0, 700)); }
  }
  await browser.close();
  if (EN) { const b = [...BELUM]; cek(`mode English: tanpa teks Indonesia tersisa (${b.length})`, b.length === 0, b.join(' || ')); }
  const gagal = hasil.filter(x => !x).length; console.log(`\nSelesai: ${hasil.length - gagal}/${hasil.length} lulus. Gambar: ${OUT}`); process.exit(gagal ? 1 : 0);
})();
