// Uji username saat daftar (index.html) dan ubah sendiri di Pengaturan, dengan Firebase tiruan dan callable tiruan (__FN).
// Jalankan: node tests/asap/uji-username-daftar.js [hp|desktop]
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js'); const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const HP = process.argv[2] !== 'desktop';
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', (HP ? 'hp ' : 'desktop ') + n, ok ? '' : '- ' + cat); };
const tunggu = (p, ms = 300) => p.waitForTimeout(ms);
const ukuran = HP ? { width: 390, height: 844 } : { width: 1280, height: 800 };

async function konteks(browser, { email, bahasa = 'id', daftar }) {
  const ctx = await browser.newContext({ viewport: ukuran, isMobile: HP, hasTouch: HP }), p = await ctx.newPage(), err = [];
  p.on('pageerror', (e) => err.push(e.message));
  await pasang(p, PUBLIK, { email: email || 'x@isl.test', awal: daftar ? awal : { ...awal, pengguna: { ...awal.pengguna, 'u-sari': { email, nama: 'Sari', peran: 'sales', status: 'aktif', kodeSales: 'SLS-09' } } }, bahasa });
  await p.addInitScript(() => {
    if (document.location.pathname.endsWith('index.html') || document.location.pathname === '/') window.__USER = null; window.__panggil = [];
    window.__FN = {
      cekUsernameDaftar: (d) => { window.__panggil.push(['cek', d.username]); return d.username === 'budi' ? { tersedia: false, saran: 'budi2' } : { tersedia: true, saran: '' }; },
      aturUsernameSaya: (d) => { window.__panggil.push(['atur', d.username]); if (d.username === 'sudahada') throw Object.assign(new Error('x'), { code: 'functions/already-exists' }); return { username: d.username || 'otomatis.dari.email' }; },
    };
  });
  return { ctx, p, err };
}
const isi = (p, sel, v) => p.fill(sel, v);
const lihat = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.classList.contains('hidden') && e.offsetParent !== null; }, sel);
const panggil = (p) => p.evaluate(() => window.__panggil);

(async () => {
  const browser = await chromium.launch();
  // 1. form daftar
  let { p, err } = await konteks(browser, { email: null, daftar: true });
  await p.goto('http://isl.test/index.html'); await tunggu(p, 1200);
  await p.click('#tog-daftar'); await tunggu(p);
  const urut = await p.evaluate(() => [...document.querySelectorAll('#daftar-form input')].map((i) => i.id).filter((i) => i !== 'df-pass'));
  cek('urutan isian: nama, email, username, WA', JSON.stringify(urut) === JSON.stringify(['df-nama', 'df-email', 'df-user', 'df-wa']), urut.join());
  cek('label "Username (opsional)"', (await p.textContent('label[for=df-user]')) === 'Username (opsional)');
  cek('teks bantu WA', /Untuk notifikasi WhatsApp/.test(await p.textContent('#daftar-form')));
  cek('placeholder awal tanpa email', (await p.getAttribute('#df-user', 'placeholder')) === 'username');
  await isi(p, '#df-email', 'Budi.Santoso@gmail.com');
  cek('placeholder mengikuti email', (await p.getAttribute('#df-user', 'placeholder')) === 'budi.santoso');
  cek('hint memuat username otomatis', /Kosongkan untuk memakai budi\.santoso \(dari email\)\. Bisa diubah nanti di Pengaturan\./.test(await p.textContent('#df-user-bantu')), await p.textContent('#df-user-bantu'));
  await isi(p, '#df-email', 'ab@x.com');
  cek('placeholder pendek diisi (ab0)', (await p.getAttribute('#df-user', 'placeholder')) === 'ab0');
  await isi(p, '#df-email', 'budi.santoso@gmail.com');
  // username terpakai: galat inline saat keluar dari isian
  await isi(p, '#df-user', 'budi'); await p.press('#df-user', 'Tab'); await tunggu(p, 500);
  const ge = await p.textContent('#df-user-err');
  cek('terpakai: galat inline + saran', (await lihat(p, '#df-user-err')) && /sudah dipakai\. Coba budi2/.test(ge), ge);
  cek('galat inline role=alert di bawah isian', await p.evaluate(() => { const e = document.getElementById('df-user-err'); return e.getAttribute('role') === 'alert' && e.previousElementSibling.id === 'df-user'; }));
  await isi(p, '#df-user', 'BUDI!'); await p.press('#df-user', 'Tab'); await tunggu(p, 300);
  cek('format salah: galat tanpa panggil server', /3-30 karakter/.test(await p.textContent('#df-user-err')) && !(await panggil(p)).some((c) => c[1] === 'budi!'));
  await isi(p, '#df-user', '081234567890'); await p.press('#df-user', 'Tab'); await tunggu(p, 300);
  cek('hanya angka (terbaca nomor telepon) ditolak', /Tidak boleh hanya angka/.test(await p.textContent('#df-user-err')) && !(await panggil(p)).some((c) => c[1] === '081234567890'));
  await isi(p, '#df-user', 'budi.baru'); await tunggu(p, 100);
  cek('mengetik menghapus galat', !(await lihat(p, '#df-user-err')));
  // kirim dengan username terpakai: tidak lanjut
  await isi(p, '#df-user', 'budi'); await p.press('#df-user', 'Tab'); await tunggu(p, 300);
  await isi(p, '#df-nama', 'Budi Santoso'); await isi(p, '#df-wa', '0812 3456 7890'); await isi(p, '#df-pass', 'rahasia1');
  await p.evaluate(() => document.getElementById('df-user-err').classList.add('hidden')); // meniru galat yang sudah hilang otomatis
  await p.click('#df-submit'); await tunggu(p, 600);
  cek('terpakai: kirim ulang menampilkan lagi galat username', await lihat(p, '#df-user-err'));
  cek('terpakai: pendaftaran tidak jalan', !(await panggil(p)).some((c) => c[0] === 'atur') && !(await p.$('.ip-lapis')));
  // username kosong: otomatis lewat callable setelah daftar
  await isi(p, '#df-user', ''); await p.evaluate(() => { window.__AUTH.currentUser = { uid: 'u-baru', email: 'budi.santoso@gmail.com', displayName: 'Budi Santoso' }; });
  await p.click('#df-submit'); await p.waitForSelector('.ip-lapis', { timeout: 5000 }).catch(() => {});
  const c1 = await panggil(p);
  cek('kosong: aturUsernameSaya dipanggil dengan username kosong', c1.some((c) => c[0] === 'atur' && c[1] === ''), JSON.stringify(c1));
  cek('pop-up pendaftaran terkirim', !!(await p.$('.ip-lapis')));
  cek('pop-up menampilkan username akhir', /Username Anda:\s*otomatis\.dari\.email/.test(await p.textContent('#daftar-user')), await p.textContent('#daftar-user'));
  cek('profil menunggu tersimpan dengan telepon 62', await p.evaluate(() => { const d = window.__FS && window.__FS.pengguna && window.__FS.pengguna['u-baru']; return (d && d.status === 'menunggu' && d.telepon === '6281234567890'); }));
  cek('tanpa pageerror (form)', err.length === 0, err.join('|'));
  const lebar = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  cek('tanpa overflow horizontal', lebar <= 0, String(lebar));
  await p.context().close();

  // 2. username diisi sendiri, bebas
  ({ p, err } = await konteks(browser, { email: null, daftar: true }));
  await p.goto('http://isl.test/index.html'); await tunggu(p, 1200); await p.click('#tog-daftar');
  await isi(p, '#df-nama', 'Sari Dewi'); await isi(p, '#df-email', 'sari@x.com'); await isi(p, '#df-user', 'sari.dewi'); await isi(p, '#df-wa', '081234567890'); await isi(p, '#df-pass', 'rahasia1');
  await p.evaluate(() => { window.__AUTH.currentUser = { uid: 'u-sari2', email: 'sari@x.com', displayName: 'Sari Dewi' }; });
  await p.click('#df-submit'); await p.waitForSelector('.ip-lapis', { timeout: 5000 }).catch(() => {});
  const c2 = await panggil(p);
  cek('pop-up memuat username pilihan', /sari\.dewi/.test(await p.textContent('#daftar-user')));
  cek('diisi: cek saat submit lalu atur dengan username itu', c2.some((c) => c[0] === 'cek' && c[1] === 'sari.dewi') && c2.some((c) => c[0] === 'atur' && c[1] === 'sari.dewi'), JSON.stringify(c2));
  await p.context().close();

  // 3. English
  ({ p, err } = await konteks(browser, { email: null, daftar: true, bahasa: 'en' }));
  await p.goto('http://isl.test/index.html'); await tunggu(p, 1200); await p.click('#tog-daftar'); await isi(p, '#df-email', 'budi.santoso@gmail.com'); await tunggu(p, 300);
  const en = await p.evaluate(() => document.getElementById('daftar-form').innerText);
  cek('English: label, hint, WA', /Username \(optional\)/.test(en) && /Leave empty to use\s+budi\.santoso\s+\(from your email\)\. You can change it later in Settings\./.test(en.replace(/\n/g, ' ')) && /For WhatsApp notifications/.test(en), en);
  await isi(p, '#df-user', 'budi'); await p.press('#df-user', 'Tab'); await tunggu(p, 400);
  cek('English: galat terpakai', /Username is already taken\. Try budi2\./.test(await p.textContent('#df-user-err')), await p.textContent('#df-user-err'));
  await p.context().close();

  // 4. Pengaturan: ubah username sendiri (sales)
  ({ p, err } = await konteks(browser, { email: 'sari@isl.test', daftar: false }));
  await p.goto('http://isl.test/app.html#pengaturan', { waitUntil: 'load' }); await tunggu(p, 2500);
  await p.evaluate(() => { document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); const b = document.querySelector('[data-st=bag][data-v=umum]'); if (b) b.click(); }); await tunggu(p, 500);
  cek('Pengaturan: isian username ada di Akun saya', !!(await p.$('#st-user')) && /Simpan username/.test(await p.textContent('[data-st=username-saya]')));
  await isi(p, '#st-user', 'X!'); await p.click('[data-st=username-saya]'); await tunggu(p, 300);
  cek('Pengaturan: format salah ditolak tanpa server', !(await panggil(p)).some((c) => c[0] === 'atur') && /3-30 karakter/.test(await p.evaluate(() => document.getElementById('mr-toasts').innerText)));
  await isi(p, '#st-user', '081234567890'); await p.click('[data-st=username-saya]'); await tunggu(p, 300);
  cek('Pengaturan: hanya angka ditolak tanpa server', !(await panggil(p)).some((c) => c[0] === 'atur') && /Tidak boleh hanya angka/.test(await p.evaluate(() => document.getElementById('mr-toasts').innerText)));
  await isi(p, '#st-user', 'sudahada'); await p.click('[data-st=username-saya]'); await tunggu(p, 500);
  cek('Pengaturan: terpakai -> pesan', /Username sudah dipakai/.test(await p.evaluate(() => document.getElementById('mr-toasts').innerText)));
  await isi(p, '#st-user', 'Sari.Baru'); await p.click('[data-st=username-saya]'); await tunggu(p, 600);
  cek('Pengaturan: berhasil dan nilai tetap tampil', (await panggil(p)).some((c) => c[0] === 'atur' && c[1] === 'sari.baru') && (await p.inputValue('#st-user')) === 'sari.baru', await p.inputValue('#st-user'));
  const lebar2 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  cek('Pengaturan: tanpa overflow horizontal', lebar2 <= 0, String(lebar2));
  cek('tanpa pageerror (Pengaturan)', err.length === 0, err.join('|'));
  await browser.close();
  process.exit(gagal ? 1 : 0);
})();
