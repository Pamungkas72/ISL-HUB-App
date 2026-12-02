// Uji "Ingatkan PIC" di daftar Daily Job (HP geser kiri, desktop ikon): izin, WA (wa.me), Email/Notif lewat callable, jeda 30 menit, galat.
// Jalankan: node tests/asap/uji-dj-ingatkan.js [hp|desktop]. Data dari audit-daily-job.js tidak dipakai ulang; hanya Firebase tiruan dan data-contoh.
const { chromium } = require('playwright');
const path = require('path');
const { pasang } = require('../audit/firebase-tiruan.js'); const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const HP = process.argv[2] !== 'desktop', gagal = [], cek = (k, m) => { if (!k) gagal.push(m); };
const hari = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const J = (id, pic, st, t) => [id, { kelompokId: 'k1', judul: 'Job ' + id, kategori: 'Quotation', pic, customer: 'PT X', status: st, tglMasuk: hari(-5), tglTarget: hari(t), tglSelesai: st === 'selesai' ? hari(t) : null, bobot: 2, file: [], tautan: [], catatan: [] }];
const DJ = Object.fromEntries([J('a', 'Ega', 'selesai', -2), J('c', 'Dede', 'proses', -1), J('d', 'Nadia', 'tunggu', 0), J('e', 'Fathur', 'baru', 3), J('g', 'Dede', 'proses', 2)]);
const DATA = kepala => ({ ...JSON.parse(JSON.stringify(awal)), dj_kelompok: { k1: { nama: 'Marketing dan BD', kepala } }, dj_job: DJ,
  pengguna: { ...awal.pengguna, u1: { email: 'dede@dj.isl-hub.app', nama: 'Dede', telepon: '0812-3456-7890', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' }, 'u-dede': { email: 'dede@dj.isl-hub.app', nama: 'Dede', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' }, 'u-fathur': { email: 'fathur@dj.isl-hub.app', nama: 'Fathur', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' } } });
const tunggu = (p, ms = 300) => p.waitForTimeout(ms);

async function buka(browser, email, nama, kepala) {
  const ctx = await browser.newContext({ viewport: HP ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: HP, hasTouch: HP }), p = await ctx.newPage(), err = [];
  p.on('pageerror', e => err.push(e.message));
  await pasang(p, PUBLIK, { email, nama, awal: DATA(kepala) });
  await p.addInitScript(() => {
    window.__terbuka = []; window.__tutup = 0; window.open = u => { if (u) window.__terbuka.push(u); return { opener: 1, close() { window.__tutup++; }, location: { set href(v) { window.__terbuka.push(v); } } }; }; window.__panggil = [];
    window.__FN = { djDaftarTim: { anggota: [{ uid: 'u1', nama: 'Dede', telepon: '0812-3456-7890', status: 'aktif' }, { uid: 'u3', nama: 'Fathur', telepon: '', status: 'aktif' }] },
      ingatkanPicDJ: d => { window.__panggil.push(d); if (d.jobId === 'g') throw new Error('PIC belum terhubung ke akun'); return d.jobId === 'd' && d.kanal === 'notif' ? { terkirim: false, alasan: 'belum-aktif' } : { terkirim: true, kanal: d.kanal, waktu: Date.now() }; } };
  });
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dj-chips', { timeout: 10000 }); await p.evaluate(() => document.getElementById('dj-ingat')?.remove()); await tunggu(p, 600);
  return { p, err, ctx };
}
const jml = (p, sel) => p.evaluate(s => document.querySelectorAll(s).length, sel);
const klik = (p, a, id) => p.evaluate(([a, id]) => { const b = document.querySelector(`[data-dj="${a}"][data-id="${id}"]`); if (b) b.click(); return !!b; }, [a, id]);
const toastAkhir = p => p.evaluate(() => { const t = [...document.querySelectorAll('.mr-toast__isi')]; return t.length ? t[t.length - 1].textContent : ''; });

(async () => {
  const browser = await chromium.launch();
  // 1. master: tombol ada di job belum selesai, tidak di yang selesai
  let { p, err, ctx } = await buka(browser, 'codcodan1@gmail.com', 'Ega', ['u1']);
  const per = a => jml(p, `[data-dj="ing-${a}"]`);
  cek((await per('wa')) === 4 && (await per('email')) === 4 && (await per('notif')) === 4, 'master: 4 job aktif punya WA, Email, Notif: ' + [await per('wa'), await per('email'), await per('notif')]);
  if (HP) { const w = await p.evaluate(() => { const r = document.querySelector('.dj-rw'); return [+r.dataset.wh, getComputedStyle(document.querySelector('.dj-sw--kanan .dj-sw__ing-wa')).width]; }); cek(w[0] === 248 && w[1] === '56px', 'HP: lebar panel geser kiri 3x56 + Hapus 80 = 248: ' + w); }
  else { const t = await p.evaluate(() => { const b = document.querySelector('.dj-ing__b'); return [b.dataset.tip, b.getBoundingClientRect().width, !!document.querySelector('th.dj-tb__ing')]; }); cek(/Ingatkan lewat/.test(t[0]) && t[1] > 20 && t[2], 'desktop: tombol ikon ber-tooltip dan kolom Ingatkan: ' + t); }
  // 2. WA: wa.me dengan pesan bawaan, dicatat lewat callable; tanpa nomor: toast
  await klik(p, 'ing-wa', 'c'); await tunggu(p);
  const u = await p.evaluate(() => window.__terbuka[0] || ''), teks = decodeURIComponent(u.split('?text=')[1] || '');
  cek(u.startsWith('https://wa.me/6281234567890?text='), 'WA: URL wa.me dengan nomor 62: ' + u.slice(0, 50));
  cek(/^Halo Dede, mohon segera selesaikan job "Job c" \(target .+, terlambat \d+ hari\)\. Terima kasih\. — Ega Mulya$/.test(teks), 'WA: isi pesan bawaan: ' + teks);
  cek((await p.evaluate(() => window.__panggil.map(x => x.jobId + x.kanal))).includes('cwa'), 'WA: dicatat lewat callable (kanal wa)');
  await klik(p, 'ing-wa', 'e'); await tunggu(p);
  cek((await p.evaluate(() => window.__terbuka.length)) === 1 && (await p.evaluate(() => window.__tutup)) === 1 && /Fathur belum punya nomor WhatsApp/.test(await toastAkhir(p)), 'WA tanpa nomor: tidak membuka wa.me, toast menjelaskan: ' + await toastAkhir(p));
  // 3. Email dan Notif lewat callable + toast; jeda 30 menit; notif belum aktif tidak menjeda; galat server jadi toast
  await klik(p, 'ing-email', 'c'); await tunggu(p);
  cek(/Pengingat terkirim ke Dede lewat Email\./.test(await toastAkhir(p)) && (await p.evaluate(() => window.__panggil.some(x => x.jobId === 'c' && x.kanal === 'email'))), 'Email: callable dipanggil dan toast sukses: ' + await toastAkhir(p));
  const n0 = await p.evaluate(() => window.__panggil.length); await klik(p, 'ing-email', 'c'); await tunggu(p);
  cek((await p.evaluate(() => window.__panggil.length)) === n0 && /Coba lagi 30 menit lagi/.test(await toastAkhir(p)), 'jeda: email kedua tidak memanggil server, toast jeda: ' + await toastAkhir(p));
  if (!HP) cek(await p.evaluate(() => document.querySelector('[data-dj="ing-email"][data-id="c"]').classList.contains('is-jeda')), 'desktop: tombol Email redup selama jeda');
  await klik(p, 'ing-notif', 'd'); await tunggu(p);
  cek(/Nadia belum mengaktifkan notifikasi di perangkatnya\./.test(await toastAkhir(p)), 'Notif belum aktif: toast: ' + await toastAkhir(p));
  await klik(p, 'ing-notif', 'd'); await tunggu(p);
  cek((await p.evaluate(() => window.__panggil.filter(x => x.jobId === 'd' && x.kanal === 'notif').length)) === 2, 'Notif belum aktif tidak memicu jeda (boleh diulang)');
  await klik(p, 'ing-notif', 'g'); await tunggu(p);
  cek(/PIC belum terhubung ke akun/.test(await toastAkhir(p)), 'galat server tampil sebagai toast: ' + await toastAkhir(p));
  // 4. job selesai: tidak ada tombol
  await p.evaluate(() => document.querySelector('[data-dj="st"][data-v="selesai"]').click()); await tunggu(p);
  cek((await jml(p, '[data-dj^="ing-"]')) === 0 && (await jml(p, '.dj-job2, .dj-tb tbody tr')) >= 1, 'job selesai: daftar tampil tanpa tombol Ingatkan');
  cek(err.length === 0, 'galat halaman (master): ' + err.join(' | ')); await ctx.close();
  // 5. kepala kelompok melihat tombol; anggota biasa tidak
  ({ p, err, ctx } = await buka(browser, 'dede@dj.isl-hub.app', 'Dede', ['u-dede']));
  cek((await jml(p, '[data-dj="ing-wa"]')) === 4, 'kepala divisi: tombol Ingatkan tampil: ' + await jml(p, '[data-dj="ing-wa"]')); await ctx.close();
  ({ p, err, ctx } = await buka(browser, 'fathur@dj.isl-hub.app', 'Fathur', ['u-dede']));
  cek((await jml(p, '.dj-job2, .dj-tb tbody tr')) >= 1 && (await jml(p, '[data-dj^="ing-"]')) === 0 && (await jml(p, 'th.dj-tb__ing')) === 0, 'anggota biasa: tombol dan kolom Ingatkan tersembunyi'); await ctx.close();
  await browser.close();
  console.log(gagal.length ? gagal.map(g => 'GAGAL ' + g).join('\n') : `Semua lulus (${HP ? 'HP' : 'desktop'})`); process.exit(gagal.length ? 1 : 0);
})();
