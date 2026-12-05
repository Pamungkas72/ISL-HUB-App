// Uji e2e halaman publik driver.html dan pantau.html: callable djDriver/djPantau ditiru lewat intercept fetch ke endpoint functions (SDK Firebase asli dipakai).
// Alur: lihat -> lokasi -> langkah -> foto -> POD -> kendala, layar tautan tidak aktif, pantau; tangkapan HP+desktop terang+gelap.
// Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-driver.js
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const PUBLIK = path.join(__dirname, '..', '..', 'public'), TANGKAP = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'tangkapan');
fs.mkdirSync(TANGKAP, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const TOKEN = 'a'.repeat(32), T_MATI = 'b'.repeat(32), T_CABUT = 'c'.repeat(32), T_PANTAU = 'd'.repeat(32);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((q, r) => {
  const f = path.join(PUBLIK, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(PUBLIK) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});

// Status job tiruan di "server": dua titik (muat Cikarang, bongkar Bandung).
const baru = () => ({ posisi: null, log: [], titik: [{ t: 'P', nama: 'Gudang Cikarang', kota: 'Cikarang', alamat: 'Jl. Industri 5' }, { t: 'D', nama: 'PT Sinar Jaya', kota: 'Bandung', alamat: 'Jl. Soekarno Hatta 10' }] });
let J = baru();
const snapDriver = () => ({ customer: 'PT Sinar Jaya', noDo: 'DO-2412', jenis: 'distribusi', tglKirim: '2026-12-05', driver: 'Asep', plat: 'B 9021 KJT', tahap: {}, armada: { jenis: 'CDD', box: 'Box dry' }, pengurus: { nama: '', wa: '' }, titik: J.titik.map((x) => ({ ...x, tiba: x.langkah?.tiba || null, mulai: x.langkah?.mulai || null, selesai: x.langkah?.selesai || null })), barang: [], kontainer: [] });
const galatFn = (alasan, pesan) => ({ status: 403, body: { error: { message: pesan, status: 'PERMISSION_DENIED', details: { alasan } } } });
const MATI = { [T_MATI]: galatFn('kedaluwarsa', 'Tautan sudah tidak aktif. Hubungi tim Tracking.'), [T_CABUT]: galatFn('dicabut', 'Tautan sudah dicabut. Hubungi tim Tracking.') };

function tiru(d, nama) {
  if (MATI[d.token]) return MATI[d.token];
  if (nama === 'djPantau') {
    const sel = J.titik.every((x) => x.langkah?.selesai);
    return { status: 200, body: { result: { ok: true, berlakuSampai: Date.now() + 864e5, snapshot: { customer: 'PT Sinar Jaya', noDo: 'DO-2412', jenis: 'distribusi', status: 'berjalan', tglKirim: '2026-12-05', driver: 'Asep', plat: 'B 9021 KJT', tahap: {}, titik: snapDriver().titik.map(({ t, nama, kota, tiba, mulai, selesai }) => ({ t, nama, kota, tiba, mulai, selesai })) }, posisi: J.posisi && { ...J.posisi, w: Date.UTC(2026, 11, 5, 2, 40), maps: `https://www.google.com/maps?q=${J.posisi.lat},${J.posisi.lng}` }, sel } } };
  }
  J.log.push(d);
  if (d.lat != null) J.posisi = { lat: d.lat, lng: d.lng };
  if (d.aksi === 'lihat') return { status: 200, body: { result: { ok: true, berlakuSampai: Date.now() + 30 * 36e5, snapshot: snapDriver() } } };
  if (d.aksi === 'langkah') {
    const x = J.titik[d.titik], l = (x.langkah = x.langkah || {}), w = '2026-12-05T09:40';
    if (d.langkah !== 'tiba' && !l[d.langkah === 'mulai' ? 'tiba' : 'mulai']) return { status: 400, body: { error: { message: 'Tekan Mulai dulu.', status: 'FAILED_PRECONDITION' } } };
    l[d.langkah] = w; return { status: 200, body: { result: { ok: true, snapshot: snapDriver() } } };
  }
  return { status: 200, body: { result: { ok: true, dicatat: true, path: 'x.jpg' } } };
}

// JPEG acak besar (>1 MB) dibuat di browser agar kompresi klien teruji.
const fotoBesar = (p) => p.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 2600; const x = c.getContext('2d'), im = x.createImageData(2600, 2600); for (let i = 0; i < im.data.length; i++) im.data[i] = i % 4 === 3 ? 255 : (Math.random() * 256) | 0; x.putImageData(im, 0, 0); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)); return Array.from(new Uint8Array(await b.arrayBuffer())); }).then((a) => Buffer.from(a));

async function halaman(browser, port, { lebar, tinggi, skema, bahasa }) {
  const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi }, colorScheme: skema, geolocation: { latitude: -6.3, longitude: 107.15 }, permissions: ['geolocation'], serviceWorkers: 'block', locale: 'id-ID' });
  if (bahasa) await ctx.addInitScript((b) => localStorage.setItem('isl-bahasa', b), bahasa);
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.route(/cloudfunctions\.net\/(djDriver|djPantau)/, async (rt) => {
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }, req = rt.request();
    if (req.method() === 'OPTIONS') return rt.fulfill({ status: 204, headers: h });
    const r = tiru(req.postDataJSON().data, req.url().split('/').pop());
    rt.fulfill({ status: r.status, headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify(r.body) });
  });
  return { ctx, p };
}
const teks = (p) => p.evaluate(() => document.body.innerText);
const tombol = (p, t) => p.getByRole('button', { name: t });

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, url = (f, t) => `http://127.0.0.1:${port}/${f}?t=${t}`, browser = await chromium.launch();

  // CSP dan Permissions-Policy: callable (cloudfunctions/run.app) boleh, lokasi boleh untuk halaman sendiri.
  for (const f of ['firebase.json', 'public/_headers']) { const h = fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'); cek(`${f}: CSP mengizinkan functions`, /connect-src[^;]*cloudfunctions\.net[^;]*run\.app/.test(h)); cek(`${f}: lokasi diizinkan untuk halaman sendiri`, h.includes('geolocation=(self)')); }

  // ---- HP terang: alur penuh ----
  const { ctx, p } = await halaman(browser, port, { lebar: 390, tinggi: 844, skema: 'light' });
  await p.goto(url('driver.html', TOKEN)); await p.waitForSelector('.dr-judul');
  let t = await teks(p);
  cek('sapaan, DO, rute', /Halo Asep/.test(t) && /DO-2412 · B 9021 KJT/.test(t) && /Cikarang → Bandung/.test(t));
  cek('tahap berikon 6', (await p.locator('.dr-tahap__i').count()) === 6 && (await p.locator('.dr-tahap__i.is-kini').count()) === 1);
  cek('masa aktif tampil', /Tautan aktif · sisa/.test(t));
  cek('lokasi wajib: belum ada tombol langkah', /Langkah 1: nyalakan lokasi/.test(t) && (await p.locator('[data-a="langkah"]').count()) === 0);
  await p.screenshot({ path: path.join(TANGKAP, 'pr6-driver-hp-terang-lokasi.png'), fullPage: true });

  await p.clock.install(); // timer 5 menit dikendalikan tes
  await p.getByRole('button', { name: /Nyalakan lokasi/ }).click(); await p.waitForSelector('[data-a="langkah"]');
  cek('posisi dikirim setelah lokasi aktif', J.log.some((d) => d.aksi === 'posisi' && Math.abs(d.lat + 6.3) < 1e-3 && Math.abs(d.lng - 107.15) < 1e-3));
  cek('tombol Saya sudah tiba + tautan Maps tanpa kunci API', /Saya sudah tiba/.test(await teks(p)) && (await p.locator('a[href^="https://www.google.com/maps/dir/?api=1&destination="]').count()) === 1 && (await p.locator('a[href^="https://www.google.com/maps?q=-6.3,107.15"]').count()) === 1);

  const n0 = J.log.filter((d) => d.aksi === 'posisi').length;
  await p.clock.fastForward(5 * 60 * 1000 + 100); await p.waitForTimeout(400);
  cek('posisi dikirim lagi tiap 5 menit', J.log.filter((d) => d.aksi === 'posisi').length === n0 + 1, 'jumlah ' + J.log.filter((d) => d.aksi === 'posisi').length);

  await p.click('[data-a="langkah"]'); await p.waitForFunction(() => /Mulai muat/.test(document.body.innerText));
  const la = J.log.find((d) => d.aksi === 'langkah');
  cek('langkah tiba terkirim dengan titik dan lokasi', la && la.titik === 0 && la.langkah === 'tiba' && typeof la.lat === 'number');
  await p.click('[data-a="langkah"]'); await p.waitForFunction(() => /Foto surat jalan muat/.test(document.body.innerText));
  cek('selesai butuh foto dulu', (await p.locator('[data-a="langkah"]').count()) === 0 && (await p.locator('[data-a="foto"]').count()) === 1);

  const foto = await fotoBesar(p); cek('bahan uji foto > 1 MB', foto.length > 1.2e6, String(foto.length));
  const unggah = async (sel) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(sel)]); await fc.setFiles({ name: 'f.jpg', mimeType: 'image/jpeg', buffer: foto }); };
  await unggah('[data-a="foto"]'); await p.waitForSelector('[data-a="langkah"]');
  const fd = J.log.find((d) => d.aksi === 'foto'), buf = Buffer.from(fd.data, 'base64');
  cek('foto dikompres ke JPEG ≤ 1 MB', fd.mime === 'image/jpeg' && buf.length <= 1048576 && buf[0] === 0xff && buf[1] === 0xd8, 'ukuran ' + buf.length);
  cek('foto membawa titik, ket, lokasi', fd.titik === 0 && fd.ket === 'muat' && typeof fd.lat === 'number');
  await p.click('[data-a="langkah"]'); await p.waitForFunction(() => /Titik\s*2\/2/.test(document.body.innerText));
  cek('titik 1 selesai, pindah ke titik 2', /PT Sinar Jaya/.test(await teks(p)) && J.titik[0].langkah.selesai);
  await p.screenshot({ path: path.join(TANGKAP, 'pr6-driver-hp-terang-langkah.png'), fullPage: true });

  for (const k of ['tiba', 'mulai']) await p.click('[data-a="langkah"]').then(() => p.waitForTimeout(500));
  await unggah('[data-a="foto"]'); await p.waitForSelector('[data-a="langkah"]'); await p.click('[data-a="langkah"]');
  await p.waitForFunction(() => /Barang sudah diterima/.test(document.body.innerText));
  cek('semua titik selesai: tombol Foto POD', (await p.locator('[data-a="pod"]').count()) === 1);

  // Lapor kendala
  await p.click('[data-a="kendala"]'); await p.fill('#kd-t', 'ab'); await p.click('#kd-ok');
  cek('kendala < 3 huruf ditolak di klien', /minimal 3 huruf/.test(await p.locator('#kd-g').innerText()) && !J.log.some((d) => d.aksi === 'kendala'));
  await p.fill('#kd-t', 'Ban bocor di tol Cipularang'); await p.click('#kd-ok'); await p.waitForFunction(() => /Laporan terkirim/.test(document.body.innerText));
  const kd = J.log.find((d) => d.aksi === 'kendala'); cek('kendala terkirim dengan teks dan lokasi', kd && kd.teks === 'Ban bocor di tol Cipularang' && typeof kd.lat === 'number');

  // POD
  await p.click('[data-a="pod"]'); await p.waitForSelector('#pd-ok');
  await p.click('#pd-ok'); cek('POD tanpa foto ditolak', /Foto POD bertanda tangan wajib/.test(await p.locator('#pd-g').innerText()));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#pd-f')]); await fc.setFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: foto });
  cek('Distribusi: bawaan lewat ekspedisi', (await p.inputValue('#pd-c')) === 'ekspedisi');
  await p.click('#pd-ok'); cek('ekspedisi tanpa resi ditolak', /nomor resi/.test(await p.locator('#pd-g').innerText()));
  await p.screenshot({ path: path.join(TANGKAP, 'pr6-driver-hp-terang-pod.png') });
  await p.fill('#pd-en', 'JNE'); await p.fill('#pd-r', 'JNE0123456789'); await p.fill('#pd-p', 'Bu Rina'); await p.click('#pd-ok');
  await p.waitForFunction(() => /Pengiriman terkirim/.test(document.body.innerText));
  const pd = J.log.find((d) => d.aksi === 'pod'); cek('POD terkirim: foto, cara, ekspedisi, resi, penerima', pd && pd.cara === 'ekspedisi' && pd.ekspedisi === 'JNE' && pd.resi === 'JNE0123456789' && pd.penerima === 'Bu Rina' && Buffer.from(pd.data, 'base64').length <= 1048576);
  cek('layar akhir tanpa tombol langkah/kendala', (await p.locator('[data-a="langkah"],[data-a="kendala"],[data-a="pod"]').count()) === 0);
  await p.reload(); await p.waitForSelector('.dr-judul'); cek('setelah muat ulang POD tetap tercatat (perangkat)', /Pengiriman terkirim/.test(await teks(p)));
  cek('tanpa galat JS', p.errors.length === 0, p.errors.join('|'));
  await ctx.close();

  // ---- layar tidak aktif ----
  for (const [tk, isi, nama] of [[T_MATI, /Batas waktu pengiriman sudah lewat/, 'kedaluwarsa'], [T_CABUT, /sudah dicabut/, 'dicabut'], ['zzz', /tidak ditemukan/, 'token tidak valid']]) {
    const { ctx: c, p: q } = await halaman(browser, port, { lebar: 390, tinggi: 844, skema: 'light' });
    await q.goto(url('driver.html', tk)); await q.waitForSelector('.dr-pesan'); const x = await teks(q);
    cek(`driver ${nama}: Tautan sudah tidak aktif`, /Tautan sudah tidak aktif/.test(x) && isi.test(x));
    if (nama === 'kedaluwarsa') await q.screenshot({ path: path.join(TANGKAP, 'pr6-driver-hp-terang-mati.png') });
    await c.close();
  }

  // ---- pantau ----
  J = baru(); J.posisi = { lat: -6.5, lng: 107.4 }; J.titik[0].langkah = { tiba: '2026-12-05T08:00', mulai: '2026-12-05T08:10', selesai: '2026-12-05T08:50' };
  const { ctx: cp, p: pp } = await halaman(browser, port, { lebar: 390, tinggi: 844, skema: 'light' });
  await pp.goto(url('pantau.html', T_PANTAU)); await pp.waitForSelector('.dr-judul'); t = await teks(pp);
  cek('pantau: DO, status, tahap, titik', /DO-2412/.test(t) && /Dalam perjalanan/.test(t) && (await pp.locator('.dr-tahap__i').count()) === 6 && /Gudang Cikarang/.test(t) && /Bandung/.test(t));
  const a = await pp.locator('a:has-text("Google Maps")'); cek('pantau: tombol Google Maps dari tautan maps', (await a.getAttribute('href')) === 'https://www.google.com/maps?q=-6.5,107.4' && (await a.getAttribute('target')) === '_blank');
  cek('pantau: tanpa peta tersemat, tarif, atau nomor driver', (await pp.locator('iframe,canvas,.leaflet-container').count()) === 0 && !/Rp|tarif rate|08\d{8}/i.test(t.replace(/Tarif, vendor/, '')));
  await pp.screenshot({ path: path.join(TANGKAP, 'pr6-pantau-hp-terang.png'), fullPage: true });
  cek('pantau tanpa galat JS', pp.errors.length === 0, pp.errors.join('|')); await cp.close();
  const { ctx: cm, p: pm } = await halaman(browser, port, { lebar: 390, tinggi: 844, skema: 'light' });
  await pm.goto(url('pantau.html', T_MATI)); await pm.waitForSelector('.dr-pesan'); cek('pantau kedaluwarsa: layar tidak aktif', /Tautan sudah tidak aktif/.test(await teks(pm))); await cm.close();

  // ---- English ----
  const { ctx: ce, p: pe } = await halaman(browser, port, { lebar: 390, tinggi: 844, skema: 'light', bahasa: 'en' });
  await pe.goto(url('driver.html', TOKEN)); await pe.waitForSelector('.dr-judul'); await pe.waitForTimeout(500); t = await teks(pe);
  cek('English: sapaan, lokasi, tahap', /Hello/.test(t) && /Step 1: turn on location/.test(t) && /Order received/.test(t) && !/Langkah 1|Nyalakan|Tautan aktif|Perjalanan/.test(t), t.slice(0, 300));
  await ce.close();

  // ---- tangkapan HP + desktop, terang + gelap (driver pertengahan alur, pantau) ----
  J = baru(); J.titik[0].langkah = { tiba: '2026-12-05T08:00', mulai: '2026-12-05T08:10', selesai: '2026-12-05T08:50' }; J.titik[1].langkah = { tiba: '2026-12-05T09:30' }; J.posisi = { lat: -6.9, lng: 107.6 };
  for (const [nm, lebar, tinggi] of [['hp', 390, 844], ['desktop', 1280, 800]]) for (const skema of ['light', 'dark']) {
    const { ctx: c, p: q } = await halaman(browser, port, { lebar, tinggi, skema }), lab = skema === 'light' ? 'terang' : 'gelap';
    await q.goto(url('driver.html', TOKEN)); await q.waitForSelector('.dr-judul'); await q.click('[data-a="lokasi"]'); await q.waitForSelector('[data-a="langkah"]');
    cek(`${nm} ${lab}: tanpa overflow horizontal`, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await q.screenshot({ path: path.join(TANGKAP, `pr6-driver-${nm}-${lab}.png`), fullPage: true });
    await q.goto(url('pantau.html', T_PANTAU)); await q.waitForSelector('.dr-judul'); await q.screenshot({ path: path.join(TANGKAP, `pr6-pantau-${nm}-${lab}.png`), fullPage: true });
    cek(`${nm} ${lab}: pantau tanpa overflow`, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await c.close();
  }
  await browser.close(); server.close();
  console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
