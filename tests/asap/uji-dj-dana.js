// Uji tab Dana Daily Job (pengajuan dana, PR7) di aplikasi asli dengan Firebase tiruan: daftar kepala dan pengaju, Tanya/Jawab/Tolak/Setujui, formulir baris ketuk.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-dj-dana.js [hp|desktop] [terang|gelap] [--gambar] [--en]
// --gambar menyimpan tangkapan ke docs/kesepakatan/tangkapan/pr7-*.png; --en memeriksa teks yang belum diterjemahkan.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js'); const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const argv = process.argv.slice(2), GAMBAR = argv.includes('--gambar'), EN = argv.includes('--en');
const LAYAR = ['hp', 'desktop'].filter(l => !argv.some(a => /^(hp|desktop)$/.test(a)) || argv.includes(l)), TEMA = ['terang', 'gelap'].filter(t => !argv.some(a => /^(terang|gelap)$/.test(a)) || argv.includes(t));
const OUT = path.join(__dirname, '..', '..', 'docs', 'kesepakatan', 'tangkapan') + path.sep; if (GAMBAR) fs.mkdirSync(OUT, { recursive: true });
const hari = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), tunggu = (p, ms = 300) => p.waitForTimeout(ms);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const dana = (o) => ({ kelompokId: 'kt', status: 'tunggu', putaran: 0, diskusi: [], jenis: 'permintaan', kategori: 'Solar tambahan', nominal: 350000, oleh: 'u-ops', olehNama: 'Ops Satu', olehUsername: 'ops', tgl: hari(-1), dibayarKe: { nama: 'SPBU Cikarang', bank: 'BCA', rek: '1234567890' }, keterangan: 'Isi solar armada', nota: [], notaMenyusul: true, dibuat: Date.now() - 36e5, ...o });
const DATA = () => ({
  ...JSON.parse(JSON.stringify(awal)),
  dj_kelompok: { kt: { nama: 'Tracking', profil: 'tracking', kepala: ['u-kepala'] }, k1: { nama: 'Marketing dan BD', profil: 'marketing', kepala: [] } },
  pengguna: { ...awal.pengguna, 'u-kepala': { email: 'kepala@dj.isl-hub.app', nama: 'Dewi Kepala', username: 'kepala', status: 'aktif', peran: 'dj', kelompokDJ: 'kt' }, 'u-ops': { email: 'ops@dj.isl-hub.app', nama: 'Ops Satu', username: 'ops', status: 'aktif', peran: 'dj', kelompokDJ: 'kt' } },
  dj_job: { j1: { kelompokId: 'kt', judul: 'ISL-DIS-2612-0021', kategori: 'CDD', customer: 'PT Sinar Jaya', pic: 'Ops Satu', status: 'proses', tglMasuk: hari(-2), tglTarget: hari(2), bobot: 2, file: [], tautan: [], catatan: [] } },
  dj_armada: { a1: { kelompokId: 'kt', plat: 'B 9123 KJT', jenisArmada: 'CDD' } },
  dj_dana: {
    d1: dana({ kategori: 'Solar tambahan', nominal: 350000, dibuat: Date.now() - 36e5 }),
    d2: dana({ kategori: 'TKBM / buruh', nominal: 600000, status: 'ditanya', putaran: 1, jobId: 'j1', jobLabel: 'ISL-DIS-2612-0021 · PT Sinar Jaya', diskusi: [{ oleh: 'u-kepala', nama: 'Dewi Kepala', jenis: 'tanya', teks: 'Berapa orang buruhnya? Mohon lampirkan nota.', w: Date.now() - 18e5 }], dibuat: Date.now() - 72e5 }),
    d3: dana({ kategori: 'Tol tambahan', nominal: 185000, status: 'disetujui', jenis: 'reimburse', plat: 'B 9123 KJT', nota: [{ nama: 'nota-tol.png', path: 'dailyjob/kt/dana/u-ops/d3/n.png', url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }], notaMenyusul: false, dibuat: Date.now() - 864e5 }),
    d4: dana({ kategori: 'Ban', nominal: 1250000, status: 'ditolak', oleh: 'u-ops2', olehNama: 'Ops Dua', olehUsername: 'ops2', putus: { alasan: 'Ban belum perlu diganti, servis dulu.', oleh: 'u-kepala', nama: 'Dewi Kepala', w: Date.now() - 6e5 }, dibuat: Date.now() - 2 * 864e5 }),
    d5: dana({ kategori: 'Parkir / retribusi', nominal: 50000, oleh: 'u-ops2', olehNama: 'Ops Dua', olehUsername: 'ops2', untuk: 'Kantor Cikarang', dibuat: Date.now() - 12e5 }),
    d6: dana({ kategori: 'Inap / menginap', nominal: 450000, putaran: 2, untuk: 'Driver Pak Joko', diskusi: [{ oleh: 'u-kepala', nama: 'Dewi Kepala', jenis: 'tanya', teks: 'Inap di mana?', w: 1 }, { oleh: 'u-ops', nama: 'Ops Satu', jenis: 'jawab', teks: 'Di Brebes, hujan deras.', w: 2 }, { oleh: 'u-kepala', nama: 'Dewi Kepala', jenis: 'tanya', teks: 'Ada nota hotel?', w: 3 }, { oleh: 'u-ops', nama: 'Ops Satu', jenis: 'jawab', teks: 'Ada, terlampir.', w: 4 }], dibuat: Date.now() - 5 * 36e5 }),
  },
});
const gagal = [], cek = (k, m) => { if (!k) gagal.push(m); };
const fs0 = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__FS.dj_dana)));
const klik = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) { e.click(); return true; } return false; }, sel);
const isi = (p, sel, v) => p.evaluate(({ sel, v }) => { const i = document.querySelector(sel); if (!i) return false; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; }, { sel, v });
const ada = (p, sel) => p.evaluate(s => !!document.querySelector(s), sel);
const tekslah = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' ').trim()), sel);

/** Teks yang dicari penerjemah tetapi tidak ada di kamus (dicatat i18n.js lewat window.__i18nCatat); kategori bawaan, nama, dan data contoh adalah isian pengguna. */
const DATA_OK = /Parkir|Solar tambahan|TKBM|Inap|Tol tambahan|^Ban|Armada B 9123|Kantor Cikarang|Driver Pak Joko|ISL-DIS|PT Sinar|Ops (Satu|Dua)|Dewi|SPBU|Toko Ban|karaoke|^[–\-] ·|^\d|^Rp |^[^a-zA-Z]+$|^@|^BCA|Isi solar|(Mohon lampirkan|Tidak ada kegiatan|Di Brebes|Ada nota|Ada, terlampir)|^\(\d/i;
async function belumDiterjemah(p, label) {
  const l = await p.evaluate(() => [...(window.__i18nCatat || [])]); await p.evaluate(() => window.__i18nCatat.clear());
  l.filter(t => !DATA_OK.test(t)).forEach(t => gagal.push(`[en] ${label}: belum diterjemahkan "${t}"`));
}

async function jalan(browser, layar, tema) {
  const hp = layar === 'hp', tag = `${layar}-${tema}`, galatHal = [];
  const foto = async (p, nama) => { if (GAMBAR) await p.screenshot({ path: `${OUT}pr7-${nama}-${tag}.png` }); };
  const baru = async (email, nama) => {
    const ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' });
    const p = await ctx.newPage(); p.on('pageerror', e => galatHal.push(email + ': ' + e.message.slice(0, 160)));
    await pasang(p, PUBLIK, { awal: DATA(), email, nama, bahasa: EN ? 'en' : 'id' });
    await p.addInitScript(t => { try { localStorage.setItem('isl-tema', t); } catch (e) {} window.__i18nCatat = new Set(); }, tema === 'gelap' ? 'gelap' : 'terang');
    await p.goto('http://isl.test/app.html#dailyjob'); await p.waitForSelector('#dj-root .dj-tabs', { timeout: 10000 }); await p.evaluate(() => document.getElementById('dj-ingat')?.remove()); await tunggu(p, 600);
    await p.evaluate(() => window.__i18nCatat && window.__i18nCatat.clear()); await klik(p, '[data-dj="tab"][data-v="dana"]'); await p.waitForSelector('.dn-g, .dn-kosong-k, .dj-alert', { timeout: 6000 }); await tunggu(p, 300);
    return p;
  };
  const bukaBaris = async (p, k) => { await klik(p, `[data-dj="dn-baris"][data-v="${k}"]`); await tunggu(p, 250); };
  const selesaiEd = async (p) => { if (hp && await ada(p, '#dn-sub')) { await klik(p, '[data-dj="dn-sub-ok"]'); await tunggu(p, 250); } };
  const bukaDok = async (p, id) => { await klik(p, `[data-dj="dn-buka"][data-id="${id}"]`); await tunggu(p, 350); };
  const panel = (p) => p.evaluate(() => { const e = document.querySelector('#dn-sheet .dn-sheet__isi, .dn-pn'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
  const toastTeks = (p) => p.evaluate(() => [...document.querySelectorAll('.mr-toast, .toast, [role="status"]')].map(e => e.textContent).join('|'));

  /* ===== kepala kelompok ===== */
  let p = await baru('kepala@dj.isl-hub.app', 'Dewi Kepala');
  const g = await tekslah(p, '.dn-g__h');
  cek(/Perlu tindakan 3/.test(g[0] || '') || EN, `[${tag}] kepala: kelompok pertama Perlu tindakan berisi 3 (dapat: ${g.join(' | ')})`);
  cek(g.length === 4, `[${tag}] kepala: 4 kelompok (Perlu tindakan, Proses, Selesai, Ditolak): ${g.join(' | ')}`);
  cek((await tekslah(p, '.dj-ttl'))[0] === (EN ? 'Fund requests' : 'Pengajuan dana'), `[${tag}] kepala: judul Pengajuan dana`);
  if (EN) await belumDiterjemah(p, `${tag} kepala daftar`);
  await foto(p, 'daftar-kepala');
  await bukaDok(p, 'd1');
  cek(await ada(p, hp ? '#dn-sheet.dn-sheet--panel' : '.dn-pn'), `[${tag}] kepala: panel/lembar terbuka`);
  const btn = await tekslah(p, '.dn-aksi .mr-btn');
  cek(btn.length === 3 && /^(Setujui|Approve)/.test(btn[0]) && /^(Tanya|Ask)/.test(btn[1]) && /^(Tolak|Reject)/.test(btn[2]), `[${tag}] kepala: tombol Setujui, Tanya (2×), Tolak: ${btn.join(' | ')}`);
  if (EN) await belumDiterjemah(p, `${tag} kepala panel`);
  await foto(p, 'panel-kepala');
  // Tanya: komentar wajib
  await klik(p, '[data-dj="dn-aksi"][data-v="tanya"]'); await tunggu(p, 250); await foto(p, 'tanya-kepala');
  await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 300);
  cek((await fs0(p)).d1.status === 'tunggu', `[${tag}] kepala: Tanya tanpa komentar ditolak`);
  await isi(p, '#dn-teks', 'Mohon lampirkan nota solar.'); await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 500);
  let d = await fs0(p);
  cek(d.d1.status === 'ditanya' && d.d1.putaran === 1 && d.d1.diskusi.length === 1 && d.d1.diskusi[0].oleh === 'u-kepala' && d.d1.diskusi[0].jenis === 'tanya', `[${tag}] kepala: Tanya mengubah ke ditanya, putaran 1, diskusi oleh kepala: ${JSON.stringify(d.d1.status)}`);
  // Tolak: alasan wajib (d5)
  await bukaDok(p, 'd5'); await klik(p, '[data-dj="dn-aksi"][data-v="tolak"]'); await tunggu(p, 200);
  await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 300);
  cek((await fs0(p)).d5.status === 'tunggu', `[${tag}] kepala: Tolak tanpa alasan ditolak`);
  await isi(p, '#dn-teks', 'Tidak ada kegiatan di kantor.'); await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 500);
  d = await fs0(p); cek(d.d5.status === 'ditolak' && d.d5.putus && d.d5.putus.alasan === 'Tidak ada kegiatan di kantor.', `[${tag}] kepala: Tolak menyimpan putus.alasan`);
  // putaran 2: tanpa tombol Tanya, lalu Setujui
  await bukaDok(p, 'd6'); const b6 = await tekslah(p, '.dn-aksi .mr-btn');
  cek(b6.length === 2 && !b6.some(t => /^(Tanya|Ask)/.test(t)), `[${tag}] kepala: putaran 2 tanpa Tanya: ${b6.join(' | ')}`);
  await foto(p, 'panel-diskusi');
  await klik(p, '[data-dj="dn-setuju"]'); await tunggu(p, 500);
  cek((await fs0(p)).d6.status === 'disetujui', `[${tag}] kepala: Setujui`);
  // Formulir: kepala = langsung disetujui
  await klik(p, '[data-dj="dn-baru"]'); await tunggu(p, 500);
  cek(await ada(p, '#dn-sheet.dn-sheet--form'), `[${tag}] form: terbuka`);
  if (EN) await belumDiterjemah(p, `${tag} form`);
  await foto(p, 'form-kosong');
  await klik(p, '[data-dj="dn-kirim"]'); await tunggu(p, 400);
  cek(await ada(p, hp ? '#dn-sub' : '.dn-br.is-buka .dn-ed'), `[${tag}] form: Ajukan saat kosong membuka kolom pertama yang kurang`);
  await foto(p, 'form-editor-kategori');
  await isi(p, '[data-dn-f="katQ"]', 'karaoke'); await tunggu(p, 200);
  cek(await ada(p, '[data-dj="dn-kat-baru"]'), `[${tag}] form: ketikan tanpa kecocokan menawarkan + Usulkan`);
  await klik(p, '[data-dj="dn-kat-baru"]'); await tunggu(p, 250);
  await bukaBaris(p, 'untuk'); await klik(p, '[data-dj="dn-tipe"][data-v="armada"]'); await isi(p, '[data-dn-f="plat"]', 'B 9123 KJT'); await selesaiEd(p);
  await bukaBaris(p, 'nominal'); await isi(p, '[data-dn-f="nominal"]', '1.250.000'); await selesaiEd(p);
  await bukaBaris(p, 'bayar'); await isi(p, '[data-dn-f="nama"]', 'Toko Ban Jaya'); await isi(p, '[data-dn-f="bank"]', 'BCA'); await isi(p, '[data-dn-f="rek"]', '9988776655'); await selesaiEd(p);
  cek(/Siap diajukan|Ready to submit/.test((await tekslah(p, '#dn-bar-s'))[0] || ''), `[${tag}] form: bilah bawah Siap diajukan: ${(await tekslah(p, '#dn-bar-s'))[0]}`);
  await foto(p, 'form-isi');
  const sebelum = Object.keys(await fs0(p)).length;
  await klik(p, '[data-dj="dn-kirim"]'); await tunggu(p, 800);
  d = await fs0(p); const baru1 = Object.values(d).find(x => x.kategori === 'karaoke');
  cek(Object.keys(d).length === sebelum + 1 && baru1 && baru1.status === 'disetujui' && baru1.oleh === 'u-kepala' && baru1.kelompokId === 'kt' && baru1.putaran === 0 && baru1.diskusi.length === 0 && baru1.nominal === 1250000 && baru1.katBaru === true && baru1.plat === 'B 9123 KJT' && baru1.dibayarKe.rek === '9988776655' && !('putus' in baru1), `[${tag}] form: dokumen kepala langsung disetujui, katBaru, tanpa putus: ${JSON.stringify(baru1)}`);
  cek(!(await ada(p, '#dn-sheet')), `[${tag}] form: tertutup setelah kirim`);
  await foto(p, 'daftar-setelah-kirim');
  await p.context().close();

  /* ===== pengaju (anggota biasa) ===== */
  p = await baru('ops@dj.isl-hub.app', 'Ops Satu');
  cek((await tekslah(p, '.dj-ttl'))[0] === (EN ? 'My requests' : 'Pengajuan saya'), `[${tag}] pengaju: judul Pengajuan saya`);
  const ids = await p.evaluate(() => [...document.querySelectorAll('.dn-r')].map(e => e.dataset.id).sort().join());
  cek(ids === 'd1,d2,d3,d6', `[${tag}] pengaju: hanya pengajuan sendiri (d1,d2,d3,d6): ${ids}`);
  cek((await tekslah(p, '.dn-g__h'))[0].startsWith(EN ? 'Needs action' : 'Perlu tindakan') && (await p.evaluate(() => document.querySelector('.dn-g .dn-r').dataset.id)) === 'd2', `[${tag}] pengaju: Perlu tindakan = yang ditanya (d2)`);
  await foto(p, 'daftar-pengaju');
  await bukaDok(p, 'd2');
  const ba = await tekslah(p, '.dn-aksi .mr-btn'); cek(ba.length === 1 && /^(Jawab|Reply)/.test(ba[0]), `[${tag}] pengaju: ditanya hanya punya Jawab: ${ba.join('|')}`);
  await foto(p, 'panel-pengaju');
  await klik(p, '[data-dj="dn-aksi"][data-v="jawab"]'); await tunggu(p, 250); await foto(p, 'jawab-pengaju');
  await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 300); cek((await fs0(p)).d2.status === 'ditanya', `[${tag}] pengaju: Jawab kosong ditolak`);
  await isi(p, '#dn-teks', '6 orang buruh, nota terlampir.'); await klik(p, '[data-dj="dn-aksi-ok"]'); await tunggu(p, 600);
  d = await fs0(p); cek(d.d2.status === 'tunggu' && d.d2.putaran === 1 && d.d2.diskusi.length === 2 && d.d2.diskusi[1].oleh === 'u-ops' && d.d2.diskusi[1].jenis === 'jawab', `[${tag}] pengaju: Jawab kembali ke tunggu, diskusi oleh pengaju`);
  // d1 (tunggu): pengaju hanya bisa kirim nota/catatan
  await bukaDok(p, 'd1'); const b1 = await tekslah(p, '.dn-aksi .mr-btn'); cek(b1.length === 1 && /nota|receipt/i.test(b1[0]), `[${tag}] pengaju: tunggu hanya Kirim nota atau catatan: ${b1.join('|')}`);
  // Reimburse tanpa nota ditolak; dengan nota terkirim
  await klik(p, '[data-dj="dn-tutup"]'); await klik(p, '[data-dj="dn-baru"]'); await tunggu(p, 500);
  await klik(p, '[data-dj="dn-jenis"][data-v="reimburse"]'); await tunggu(p, 200);
  await bukaBaris(p, 'kat'); await klik(p, '[data-dj="dn-kat"][data-v="Solar tambahan"]'); await tunggu(p, 250);
  await bukaBaris(p, 'untuk'); await isi(p, '[data-dn-f="jobId"]', 'j1'); await selesaiEd(p);
  await bukaBaris(p, 'nominal'); await isi(p, '[data-dn-f="nominal"]', '275000'); await selesaiEd(p);
  await bukaBaris(p, 'bayar'); await isi(p, '[data-dn-f="nama"]', 'SPBU Cikarang'); await isi(p, '[data-dn-f="bank"]', 'Mandiri'); await isi(p, '[data-dn-f="rek"]', '1122334455'); await selesaiEd(p);
  const n0 = Object.keys(await fs0(p)).length; await klik(p, '[data-dj="dn-kirim"]'); await tunggu(p, 500);
  cek(Object.keys(await fs0(p)).length === n0 && await ada(p, hp ? '#dn-sub' : '.dn-br.is-buka .dn-ed'), `[${tag}] form: Reimburse tanpa foto nota tidak terkirim, membuka baris Foto nota`);
  await foto(p, 'form-reimburse-nota');
  await p.setInputFiles('[data-dn-f="nota"]', { name: 'nota.png', mimeType: 'image/png', buffer: PNG }); await tunggu(p, 300); await selesaiEd(p);
  await klik(p, '[data-dj="dn-kirim"]'); await tunggu(p, 1200);
  d = await fs0(p); const r1 = Object.values(d).find(x => x.nominal === 275000);
  cek(r1 && r1.status === 'tunggu' && r1.jenis === 'reimburse' && r1.jobId === 'j1' && r1.nota.length === 1 && /^dailyjob\/kt\/dana\/u-ops\/dn/.test(r1.nota[0].path) && r1.oleh === 'u-ops' && !r1.notaMenyusul, `[${tag}] form: Reimburse + nota terkirim, status tunggu: ${JSON.stringify(r1)}`);
  await foto(p, 'daftar-pengaju-setelah');
  await p.context().close();
  return galatHal;
}

(async () => {
  const browser = await chromium.launch(); let galat = [];
  for (const l of LAYAR) for (const t of TEMA) { try { galat = galat.concat(await jalan(browser, l, t)); } catch (e) { gagal.push(`[${l}-${t}] pengecualian: ${String(e.message).split('\n')[0]}`); } }
  await browser.close();
  galat.forEach(g => gagal.push('pageerror ' + g));
  console.log(gagal.length ? gagal.map(g => 'GAGAL ' + g).join('\n') : `Semua lulus (${LAYAR.join(',')} × ${TEMA.join(',')}${EN ? ', English' : ''})`);
  process.exit(gagal.length ? 1 : 0);
})();
