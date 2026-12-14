// Peringatan galat hilang sendiri setelah 10/15/30 detik di semua halaman dan fitur (js/galat-otomatis.js). Di tes memakai 400 ms.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-galat-otomatis.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const PUBLIK = path.join(__dirname, '..', '..', 'public');
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };

// 1. Setiap halaman HTML (kecuali pengalih) wajib memuat skrip ini, supaya fitur dan halaman baru ikut aturan 10 detik.
fs.readdirSync(PUBLIK).filter((f) => f.endsWith('.html')).forEach((f) => {
  const h = fs.readFileSync(path.join(PUBLIK, f), 'utf8');
  if (h.includes('location.replace')) return; // halaman pengalih
  cek(`${f} memuat galat-otomatis.js`, h.includes('js/galat-otomatis.js'));
  cek(`${f} memuat sentry.js`, h.includes('js/sentry.js')); // pemantau galat produksi
  cek(`${f} memuat i18n.js`, h.includes('js/i18n.js')); // bahasa tampilan id/en
  cek(`${f} memuat animasi-progres.js`, h.includes('js/animasi-progres.js')); // animasi indikator persen
});

// 2. Muat data harus andal (aturan pemilik 14 Des 2026): hanya firebase-config.js yang membuat Firestore (deteksi long-polling), dan muat data login mencoba ulang otomatis.
(() => {
  const js = path.join(PUBLIK, 'js');
  const pakaiLangsung = fs.readdirSync(js).filter((f) => f.endsWith('.js') && f !== 'firebase-config.js' && /\b(getFirestore|initializeFirestore)\(/.test(fs.readFileSync(path.join(js, f), 'utf8')));
  cek('Firestore hanya dibuat di firebase-config.js', !pakaiLangsung.length, pakaiLangsung.join(', '));
  cek('firebase-config.js mendeteksi long-polling', /experimentalAutoDetectLongPolling:\s*true/.test(fs.readFileSync(path.join(js, 'firebase-config.js'), 'utf8')));
  cek('app-boot.js mencoba ulang muat data otomatis', /for \(let ke = 1; ke <= 2/.test(fs.readFileSync(path.join(js, 'app-boot.js'), 'utf8')));
})();

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<body><style>.hidden{display:none}</style><div id="w"></div></body>');
  await p.evaluate(() => { window.__GALAT_MS = 400; });
  await p.addScriptTag({ path: path.join(PUBLIK, 'js', 'galat-otomatis.js') });
  const tunggu = (ms) => p.waitForTimeout(ms);
  const tampil = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }, sel);
  const tambah = (html) => p.evaluate((h) => { document.getElementById('w').insertAdjacentHTML('beforeend', h); }, html);

  // .mr-galat yang dimunculkan lewat atribut hidden (pola form dan panel)
  await tambah('<p class="mr-galat" id="g1" hidden></p>');
  await p.evaluate(() => { const e = document.getElementById('g1'); e.textContent = 'Gagal menyimpan'; e.hidden = false; });
  await tunggu(150); cek('galat form tampil dulu', await tampil('#g1'));
  await tunggu(500); cek('galat form hilang sendiri', !(await tampil('#g1')));
  // pesan baru di elemen yang sama tampil lagi dan menghitung ulang
  await p.evaluate(() => { const e = document.getElementById('g1'); e.textContent = 'Gagal lagi'; e.hidden = false; });
  await tunggu(150); cek('galat baru tampil lagi', await tampil('#g1'));
  await tunggu(300); await p.evaluate(() => { document.getElementById('g1').textContent = 'Gagal ketiga'; });
  await tunggu(300); cek('hitungan ulang saat isi berganti', await tampil('#g1'));
  await tunggu(400); cek('hilang setelah hitungan ulang', !(await tampil('#g1')));

  // banner biasa 10 detik (400 ms di tes), banner penting 15 detik (600 ms), banner dengan tautan aksi tetap, banner dengan tombol X sendiri tetap hilang
  await tambah('<div class="mr-banner" id="b1">Info biasa</div><div class="mr-banner mr-banner--peringatan" id="b2">Peringatan penting</div><div class="mr-banner" id="b3">Ada <a href="#x">tautan</a></div><div class="mr-banner" id="b4">Dengan X <button class="qt-banner-x" aria-label="Tutup">x</button></div><div class="mr-banner" id="b5" data-tetap>Tetap</div>');
  await tunggu(500); cek('banner biasa hilang sendiri', !(await tampil('#b1'))); cek('banner penting masih tampil sebelum 15 detik', await tampil('#b2'));
  cek('banner dengan X sendiri ikut hilang', !(await tampil('#b4')));
  await tunggu(300); cek('banner penting hilang setelahnya', !(await tampil('#b2')));
  cek('banner bertautan aksi masih tampil sebelum 30 detik', await tampil('#b3')); cek('data-tetap tidak dihilangkan', await tampil('#b5'));

  // toast kegagalan dihapus
  await tambah('<div class="mr-toast mr-toast--bahaya" id="t1"><div class="mr-toast__isi">Ditolak server</div><button class="mr-toast__x">x</button></div>');
  await tunggu(600); cek('toast kegagalan hilang sendiri', (await p.$('#t1')) === null);

  // pola login (class hidden)
  await tambah('<div class="login-error hidden" id="l1"></div>');
  await p.evaluate(() => { const e = document.getElementById('l1'); e.textContent = 'Sandi salah'; e.classList.remove('hidden'); });
  await tunggu(150); cek('galat login tampil', await tampil('#l1'));
  await tunggu(500); cek('galat login hilang sendiri', !(await tampil('#l1')));
  await p.evaluate(() => { const e = document.getElementById('l1'); e.textContent = 'Email tidak terdaftar'; e.classList.remove('hidden'); });
  await tunggu(150); cek('galat login berikutnya tampil lagi', await tampil('#l1'));

  // penanda untuk fitur masa depan
  await tambah('<div role="alert" id="r1">Kendala baru</div><div data-galat id="r2">Kendala lain</div><div class="galat-otomatis" id="r3">Satu lagi</div>');
  await tunggu(150); cek('role=alert tampil dulu', await tampil('#r1'));
  await tunggu(500);
  cek('role=alert hilang sendiri', !(await tampil('#r1')));
  cek('data-galat hilang sendiri', !(await tampil('#r2')));
  cek('class galat-otomatis hilang sendiri', !(await tampil('#r3')));

  // pesan dengan tombol aksi tetap tampil; teks biasa tidak disentuh
  await tambah('<div class="mr-galat" id="a1">Data gagal dimuat <button>Coba lagi</button></div><p id="n1">Catatan biasa</p>');
  await tunggu(700);
  cek('galat bertombol aksi masih tampil setelah waktu biasa', await tampil('#a1'));
  await tunggu(700);
  cek('galat bertombol aksi hilang setelah 3x waktu (30 dtk)', !(await tampil('#a1'))); cek('banner bertautan aksi ikut hilang', !(await tampil('#b3')));
  cek('teks biasa tidak disentuh', await tampil('#n1'));

  // banner sinkron: jenis gagal hilang, jenis lain tidak dihitung dengan timer lama
  await tambah('<div id="sk" data-galat>Gagal memperbarui</div>');
  await tunggu(150); await p.evaluate(() => { const e = document.getElementById('sk'); e.removeAttribute('data-galat'); e.textContent = 'Memperbarui…'; });
  await tunggu(600); cek('banner yang berganti jenis tidak ikut disembunyikan', await tampil('#sk'));

  await b.close();
  console.log(gagal ? `${gagal} gagal` : 'semua lulus'); process.exit(gagal ? 1 : 0);
})();
