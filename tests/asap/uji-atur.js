// Uji fokus Pengaturan Tracking (PR4) di Firebase tiruan: Ops lihat saja (semua terkunci, tanpa Simpan), Head ubah checklist BAST + kontak dokumen + bagian kritikal (hanya Hak akses terkunci; Akun tim hanya daftar),
// Admin ubah SLA/batas dana/tautan, Master menghapus (kembalikan ke bawaan); checklist baru muncul di formulir BAST, kontak baru di pratinjau SJ, masa berlaku tautan terbaca.
// HP 390 dan desktop 1280, terang dan gelap, Indonesia (BAHASA=en untuk English). Jalankan: NODE_PATH=/opt/node-tools/node_modules node tests/asap/uji-atur.js [--gambar=<folder>]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const GB = (process.argv.find((a) => a.startsWith('--gambar=')) || '').slice(9); if (GB) fs.mkdirSync(GB, { recursive: true });
let gagal = 0; const cek = (n, ok, cat = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, ok ? '' : '- ' + cat); };
const hari = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const P1 = (x = {}) => ({ t: 'P', nama: 'Gudang Cikarang', kota: 'Bekasi', ...x }), D1 = (x = {}) => ({ t: 'D', nama: 'Toko Maju Bandung', kota: 'Bandung', ...x });
const J = (id, kat, customer, r, o = {}) => [id, { kelompokId: 'k1', judul: r.noDo + ' · ' + customer, kategori: kat, customer, status: 'proses', tglMasuk: hari(-1), pic: 'Rina', rinci: { vendor: 'Internal', ...r }, ...o }];
const DJ = Object.fromEntries([
  J('j3', 'Trailer Impor', 'PT Castrol Manufacturing Indonesia', { jenis: 'impor', noDo: 'ISL-TRL-2612-0003', bl: '6476367480', tps: 'NPCT1', consignee: 'PT Castrol Gudang Cikarang', depo: 'Depo Cakung', expDo: hari(3), plat: 'B 9794 UWY', driver: 'Pak Eko', waDriver: '081234567890', tahap: { ambilkt: hari(0) + 'T06:00' }, kontainerList: [{ no: 'TEMU4707229', size: '20', tipe: 'DRY', seal: 'SL88213' }], info: { po: '4500-221', desk: 'Oli pelumas', qty: '120', kemasan: 'Drum', gw: '1450' } }),
  J('j1', 'CDD', 'PT Sinar Jaya', { jenis: 'distribusi', noDo: 'ISL-DIS-2612-0001', plat: 'B 9123 XY', driver: 'Pak Joko', waDriver: '081234567891', armada: { jenis: 'CDD', box: 'Wing box' }, posisi: { lat: -6.2, lng: 106.8, w: Date.now() - 36e5 }, barang: [{ nama: 'Minuman kemasan', qty: '80', satuan: 'Karton' }], tglKirim: hari(0), titik: [P1(), D1({ nama: 'Toko Maju' })] }),
]);
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', PNG = Buffer.from(PNG_B64, 'base64');
const DATA = () => {
  const d = { ...JSON.parse(JSON.stringify(awal)), dj_armada: {}, dj_kelompok: { k1: { nama: 'Tracking', profil: 'tracking', kepala: ['u-head'], adminKel: ['u-adm'] } }, dj_job: JSON.parse(JSON.stringify(DJ)) };
  d.pengguna = { ...d.pengguna, 'u-ops': { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu', username: 'ops', status: 'aktif', peran: 'dj', kelompokDJ: 'k1' }, 'u-head': { email: 'head@dj.isl-hub.app', nama: 'Head Tracking', username: 'head', status: 'aktif', peran: 'dj', kelompokDJ: 'k1', ttd: 'data:image/png;base64,' + PNG_B64 } };
  d.pengguna['u-admin'] = { email: 'admin@isl.test', nama: 'Admin Uji', status: 'aktif', peran: 'admin' };
  d.dok_kop = { umum: { kop: { tagline: 'Kop Uji dok_kop', alamat: 'Jl. Uji No. 1', telp: '(021) 000', email: 'uji@isl.test', web: '', npwp: '' }, cap: null, logo: null } };
  return d;
};
const AKUN = { admin: { email: 'admin@isl.test', nama: 'Admin Uji' }, master: { email: 'codcodan1@gmail.com', nama: 'Ega' }, ops: { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu' }, head: { email: 'head@dj.isl-hub.app', nama: 'Head Tracking' } };
const tunggu = (p, ms = 300) => p.waitForTimeout(ms), klik = (p, s) => p.evaluate((x) => { const e = document.querySelector(x); if (e) { e.click(); return true; } return false; }, s);
const luapan = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const BAHASA = process.env.BAHASA || '';

async function buka(b, { tema, layar, akun }) {
  const hp = layar === 'hp', c = await b.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' }), p = await c.newPage(), galat = [];
  p.on('pageerror', (e) => galat.push(e.message.slice(0, 200))); p.on('dialog', (d) => d.accept());
  await pasang(p, PUBLIK, { awal: DATA(), email: AKUN[akun].email, nama: AKUN[akun].nama });
  await p.addInitScript(([t, bh]) => { try { localStorage.setItem('isl-tema', t); if (bh) localStorage.setItem('isl-bahasa', bh); } catch (e) {} window.__i18nCatat = new Set(); const n = {}; window.__FN = { djNomor: (d) => { n[d.jenis] = (n[d.jenis] || 0) + 1; return { nomor: (/L$/.test(d.jenis) ? 'LPCL' : 'ISL') + '/' + d.jenis.replace(/F?L?$/, '') + '/2612/' + String(n[d.jenis]).padStart(4, '0') }; } }; window.open = () => null; }, [tema === 'gelap' ? 'dark' : 'light', BAHASA]);
  await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dk-hp, #dj-root .dk-tugas, #dj-root .dk-daftar', { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dj-ingat')?.remove(); document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()); }); await tunggu(p, 800);
  return { c, p, galat };
}

const jumlah = (p, s) => p.evaluate((x) => document.querySelectorAll(x).length, s);
const atur = (p) => p.evaluate(() => JSON.parse(JSON.stringify((window.__FS.dj_atur || {}).k1 || {})));
async function ke(p, hp, sec) { // buka bagian (HP: dari daftar)
  if (hp && (await p.$('[data-at="sec"][data-x=""]'))) await klik(p, '[data-at="sec"][data-x=""]'); await tunggu(p, 150);
  await klik(p, `[data-at="sec"][data-x="${sec}"]`); await tunggu(p, 350);
}
async function masuk(p) { await klik(p, '.dj-tabs [data-v="atur"]'); await p.waitForSelector('.at', { timeout: 6000 }); await tunggu(p, 400); }
const tampilSJ = async (p, hp) => { // detail job j3 -> SJ -> pratinjau
  await klik(p, '[data-dk="tutup"]'); await tunggu(p, 300); await klik(p, '.dj-tabs [data-v="job"]'); await tunggu(p, 500);
  await klik(p, '[data-dk="buka"][data-id="j3"]'); await tunggu(p, 700); if (!hp) await p.evaluate(() => { const d = document.querySelector('.dk-menu'); if (d) d.open = true; });
  if (!(await klik(p, '[data-dk="hook"][data-v="sj"]'))) return ''; await p.waitForSelector('#sj-layar .bs-pad', { timeout: 6000 }); await tunggu(p, 700);
  await klik(p, hp ? '.bs-bar [data-sj="pv"]' : '.bs-aksi-dt [data-sj="pv"]'); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 5000 }).catch(() => {}); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]');
  await p.waitForSelector('#sj-pv .bs-pvp', { timeout: 25000 }).catch(() => {}); await tunggu(p, 700);
  const t = await p.evaluate(() => (document.querySelector('#sj-pv') || {}).innerText || ''); await klik(p, '[data-sj="pvx"]'); await tunggu(p, 200); await klik(p, '[data-sj="kembali"]'); await tunggu(p, 300);
  if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]'); await tunggu(p, 200); await klik(p, '[data-sj="kembali"]'); await tunggu(p, 400);
  return t;
};
const RUN = [
  { akun: 'ops', layar: 'hp', tema: 'terang' }, { akun: 'ops', layar: 'desktop', tema: 'gelap' },
  { akun: 'head', layar: 'desktop', tema: 'terang', alur: 1 }, { akun: 'head', layar: 'hp', tema: 'gelap' },
  { akun: 'admin', layar: 'hp', tema: 'terang' }, { akun: 'admin', layar: 'desktop', tema: 'gelap' },
  { akun: 'master', layar: 'desktop', tema: 'terang' }, { akun: 'master', layar: 'hp', tema: 'gelap', alur: 1 },
];
(async () => {
  const b = await chromium.launch();
  for (const { akun, layar, tema, alur } of RUN) {
    const id = `${akun}-${layar}-${tema}`, hp = layar === 'hp', { c, p, galat } = await buka(b, { tema, layar, akun }), ss = async (n, penuh = false) => { if (GB) await p.screenshot({ path: `${GB}/at-${id}-${n}.png`, fullPage: penuh }); };
    try {
      cek(`${id}: tab Pengaturan ada untuk peran ini`, !!(await p.$('.dj-tabs [data-v="atur"]'))); await masuk(p);
      cek(`${id}: tanpa luapan horizontal`, (await luapan(p)) <= 0, await luapan(p));
      if (hp) { cek(`${id}: HP: daftar 11 bagian, belum ada detail`, (await jumlah(p, '.at-i')) === 11 && !(await p.$('.at-kep'))); await ss('1-daftar', true); await klik(p, '[data-at="sec"][data-x="cek"]'); await tunggu(p, 300); cek(`${id}: HP: detail punya tombol ‹`, !!(await p.$('.at-kep [data-at="sec"]'))); }
      else cek(`${id}: desktop: menu kiri 11 bagian + isi kanan`, (await jumlah(p, '.at-i')) === 11 && !!(await p.$('.at-stc .at-kep')));
      const kk = await p.evaluate(() => { const k = [...document.querySelectorAll('.at .at-i, .at .at-b, .at .at-ib, .at .at-in, .at .at-chp')].filter((x) => { const r = x.getBoundingClientRect(); return r.height && r.height < 43.5; }); return k.slice(0, 3).map((x) => x.className + ':' + x.getBoundingClientRect().height).join(','); }); cek(`${id}: target sentuh >= 44px`, kk === '', kk);
      await ss('2-checklist', true);
      const kunci = (s) => p.evaluate((x) => !!document.querySelector('.at-kep .at-kn') && document.querySelectorAll('.at-in:not(:disabled)').length === 0 && !document.querySelector('[data-at="simpan"]'), s);
      if (akun === 'ops') {
        cek(`${id}: Ops: checklist terkunci (chip 🔒, input nonaktif, tanpa Simpan)`, await kunci());
        for (const s of ['kontak', 'sla', 'dana', 'bagi', 'unit', 'ingat']) { await ke(p, hp, s); cek(`${id}: Ops: ${s} terkunci`, await kunci()); }
        await ke(p, hp, 'akses'); cek(`${id}: Ops: tabel Hak akses tampil`, (await jumlah(p, '.at-tbl tbody tr')) >= 8);
        await ss('3-akses', true); await ke(p, hp, 'kontak'); await ss('4-kontak-terkunci', true);
        cek(`${id}: Ops tetap bisa membuka BAST (hak buat dokumen)`, await (async () => { await klik(p, '.dj-tabs [data-v="tugas"]'); await tunggu(p, 400); return klik(p, '[data-dk="hook"][data-v="bast"]'); })());
        await p.waitForSelector('#bs-layar .bs-pad', { timeout: 5000 }); await klik(p, '[data-bs="kembali"]');
      }
      if (akun === 'head') {
        await ke(p, hp, 'cek');
        cek(`${id}: Head: checklist bisa diubah, tanpa tombol hapus (Master)`, !!(await p.$('[data-at="simpan"]')) && !(await p.$('[data-at="del"]')));
        await p.fill('[data-at-n="0"]', 'Wiper belakang uji'); await klik(p, '[data-at="addi"][data-x="0"]'); await tunggu(p, 300);
        await p.fill('#at-na', 'Area Uji'); await klik(p, '[data-at="adda"]'); await tunggu(p, 300);
        await ss('3-cek-diubah', true);
        await klik(p, '[data-at="simpan"]'); await tunggu(p, 700);
        let a = await atur(p);
        cek(`${id}: Head: checklist CDD tersimpan di dj_atur`, !!a.cek && a.cek.cdd[0].items.includes('Wiper belakang uji') && a.cek.cdd.some((x) => x.n === 'Area Uji') && a.diubahOleh === 'u-head', JSON.stringify(a).slice(0, 300));
        for (const s of ['unit', 'sla', 'dana', 'bagi']) { await ke(p, hp, s); cek(`${id}: Head: ${s} kini bisa diubah (tanpa chip kunci)`, !(await p.$('.at-kep .at-kn')) && !!(await p.$('[data-at="simpan"]'))); }
        await ke(p, hp, 'akun'); cek(`${id}: Head: Akun tim hanya daftar (tanpa Buat akun)`, !!(await p.$('.akt')) && !(await p.$('[data-akt="buat"]')) && !(await p.$('button.akt-r')));
        await ke(p, hp, 'kontak'); await p.fill('[data-at-f="kontak.nama"]', 'Dewi Uji (Admin Tracking)'); await p.fill('[data-at-f="kontak.wa"]', '0813-9999-0000'); await p.fill('[data-at-f="kontak.email"]', 'dewi@isl.test'); await p.fill('[data-at-f="kontak.promo"]', 'Promo uji pengaturan.');
        await ss('4-kontak', true); await klik(p, '[data-at="simpan"]'); await tunggu(p, 700); a = await atur(p);
        cek(`${id}: Head: kontak dokumen tersimpan`, a.kontak && a.kontak.nama === 'Dewi Uji (Admin Tracking)' && a.kontak.wa === '0813-9999-0000' && a.kontak.email === 'dewi@isl.test', JSON.stringify(a.kontak));
        await ke(p, hp, 'kontak'); await p.fill('[data-at-f="kontak.email"]', 'bukan-email'); await klik(p, '[data-at="simpan"]'); await tunggu(p, 400);
        cek(`${id}: email salah ditolak lewat toast, data tak berubah`, /email/i.test(await p.innerText('#mr-toasts')) && (await atur(p)).kontak.email === 'dewi@isl.test');
        await ke(p, hp, 'ba'); cek(`${id}: Head: bagian Jenis BA memuat jenis bawaan + tombol buka`, (await jumlah(p, '.at-ul li')) >= 4 && !!(await p.$('[data-at="buka-ba"]')));
        if (alur) {
          await klik(p, '.dj-tabs [data-v="tugas"]'); await tunggu(p, 400); await klik(p, '[data-dk="hook"][data-v="bast"]'); await p.waitForSelector('#bs-layar .bs-pad', { timeout: 5000 }); await tunggu(p, 400);
          await klik(p, '[data-bs="baru"]'); await p.waitForSelector('.bs-np'); await tunggu(p, 400);
          for (let n = 0; n < 12 && (await klik(p, '[data-bs="area"][aria-expanded="false"]')); n++) await tunggu(p, 60);
          cek(`${id}: checklist baru muncul di formulir BAST (item + area)`, await p.evaluate(() => { const t = document.querySelector('#bs-layar').innerText; return /Wiper belakang uji/.test(t) && /Area Uji/.test(t); }));
          await ss('5-form-bast', true); await klik(p, '[data-bs="kembali"]'); await tunggu(p, 300); if (await p.$('.mr-konfirm [data-x="ok"]')) await klik(p, '.mr-konfirm [data-x="ok"]'); await tunggu(p, 200); await klik(p, '[data-bs="kembali"]'); await tunggu(p, 400);
          const t = await tampilSJ(p, hp);
          cek(`${id}: kontak baru muncul di pratinjau SJ/DO`, /Dewi Uji/.test(t) && /0813-9999-0000/.test(t) && /Promo uji pengaturan/.test(t), t.slice(-300));
        }
      }
      if (akun === 'admin') {
        await ke(p, hp, 'sla'); cek(`${id}: Admin: SLA bisa diubah`, !!(await p.$('[data-at="simpan"]')) && !(await p.$('[data-at="reset"]')));
        await p.fill('[data-at-f="sla.jam"]', '48'); await p.fill('[data-at-f="sla.target"]', '90'); await ss('3-sla', true); await klik(p, '[data-at="simpan"]'); await tunggu(p, 700);
        cek(`${id}: Admin: SLA tersimpan`, JSON.stringify((await atur(p)).sla) === JSON.stringify({ jam: 48, target: 90 }), JSON.stringify((await atur(p)).sla));
        await ke(p, hp, 'dana'); await p.fill('[data-at-f="dana.batasHead"]', '7.500.000'); await klik(p, '[data-at="simpan"]'); await tunggu(p, 700);
        cek(`${id}: Admin: batas dana 7.500.000 tersimpan`, ((await atur(p)).dana || {}).batasHead === 7500000);
        await ke(p, hp, 'dana'); cek(`${id}: nilai dana tampil berformat`, (await p.inputValue('[data-at-f="dana.batasHead"]')) === '7.500.000');
        await ke(p, hp, 'bagi'); await p.fill('[data-at-f="bagi.hari"]', '90'); await klik(p, '[data-at="simpan"]'); await tunggu(p, 700);
        cek(`${id}: Admin: masa berlaku tautan 90 hari tersimpan`, ((await atur(p)).bagi || {}).hari === 90);
        await ke(p, hp, 'sla'); await p.fill('[data-at-f="sla.target"]', '150'); await klik(p, '[data-at="simpan"]'); await tunggu(p, 400);
        cek(`${id}: angka di luar batas ditolak, nilai lama utuh`, (await atur(p)).sla.target === 90);
        await ke(p, hp, 'cek'); cek(`${id}: Admin: tanpa tombol hapus/kembalikan (hanya Master)`, !(await p.$('[data-at="del"]')) && !(await p.$('[data-at="reset"]')));
        await ke(p, hp, 'akses'); await ss('4-akses', true);
        // masa berlaku tautan dipakai saat terbit: lihat dj_dok_bagi pada alur BAST tidak diuji di sini (butuh terbit penuh); fungsi murni diuji di unit
      }
      if (akun === 'master') {
        await ke(p, hp, 'cek'); cek(`${id}: Master: tombol hapus area/item ada`, (await jumlah(p, '[data-at="del"]')) > 5);
        const n0 = await jumlah(p, '.at-ar'); await klik(p, '[data-at="del"][data-x="4,-1"]'); await tunggu(p, 300);
        cek(`${id}: Master: hapus area keluar dari daftar sebelum Simpan`, (await jumlah(p, '.at-ar')) === n0 - 1);
        await ss('3-master-hapus', true); await klik(p, '[data-at="simpan"]'); await tunggu(p, 700);
        cek(`${id}: Master: checklist tanpa area Perlengkapan tersimpan`, (await atur(p)).cek.cdd.length === 4 && !(await atur(p)).cek.cdd.some((x) => x.n === 'Perlengkapan'));
        await ke(p, hp, 'cek'); cek(`${id}: tombol Kembalikan ke bawaan muncul`, !!(await p.$('[data-at="reset"]')));
        await klik(p, '[data-at="reset"]'); await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 3000 }); await ss('4-konfirmasi'); await klik(p, '.mr-konfirm [data-x="ok"]'); await tunggu(p, 700);
        cek(`${id}: Master: checklist kembali ke bawaan (area Perlengkapan ada lagi)`, !((await atur(p)).cek || {}).cdd && (await p.evaluate(() => [...document.querySelectorAll('.at-in--b')].some((x) => x.value === 'Perlengkapan'))));
        await ke(p, hp, 'akses'); cek(`${id}: Master: semua bagian bisa diubah (tanpa 🔒 di menu)`, !hp ? (await jumlah(p, '.at-i i')) === 0 : true);
      }
      await ss('9-akhir', true);
    } catch (err) { cek(`${id}: alur`, false, String(err.message).slice(0, 300)); await ss('galat'); }
    if (BAHASA === 'en') { const miss = await p.evaluate(() => [...(window.__i18nCatat || [])]); console.log('I18N-BELUM', id, JSON.stringify(miss.filter((t) => /[a-z]{3}/i.test(t)))); }
    cek(`${id}: tanpa galat halaman`, galat.length === 0, galat.join(' ; ')); await c.close();
  }
  await b.close(); console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lulus'); process.exit(gagal ? 1 : 0);
})();
