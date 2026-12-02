// Tes Master Rate dengan akun ADMIN, desktop 1280x900 dan HP 390x844. Menulis data berawalan "UJI" lalu membersihkannya di finally.
// Produksi: node tests/e2e/master-rate-uji.js (butuh UJI_EMAIL, UJI_PASSWORD). Lokal: LOKAL=1 (app di public/ + Firebase tiruan, akun admin non-master).
// Ringkasan: HASIL_DIR/ringkasan-master-rate.json = {langkah:[{nama, layar, lulus, catatan}], sisa, galat}. Exit 1 bila ada langkah gagal.
const { chromium } = require('playwright');
const fs = require('fs');
const { LOKAL, BASE, halaman, masuk } = require('./lokal.js');

const email = process.env.UJI_EMAIL, pass = process.env.UJI_PASSWORD, out = process.env.HASIL_DIR || 'hasil';
if (!LOKAL && (!email || !pass)) { console.error('Secret UJI_EMAIL dan UJI_PASSWORD belum diisi di GitHub.'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
const ID_V = 'uji-vendor-e2e', NAMA_V = 'UJI Vendor E2E'; let NAMA_TARIF = 'UJI Layanan E2E ' + stamp; const KODE_UJ = 'UJI-E2E', RUTE_UJ = 'UJI Asal → UJI Tujuan';
const LAYAR = [['desktop', { viewport: { width: 1280, height: 900 }, locale: 'id-ID' }], ['hp', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'id-ID' }]];
const langkah = [], galat = [], sisa = [];
const T = (p, ms = 600) => p.waitForTimeout(ms);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const klik = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('tidak ada: ' + s); e.click(); }, sel); // klik lewat DOM: tombol HP bisa tersembunyi di geser
const ada = (p, sel) => p.evaluate((s) => !!document.querySelector(s), sel);
const lihat = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.offsetParent !== null), sel);
const tunggu = async (p, fn, arg, ms = 15000) => { for (let t = 0; t < ms; t += 400) { if (await p.evaluate(fn, arg)) return true; await T(p, 400); } return false; };
const wajib = (ok, pesan) => { if (!ok) throw new Error(pesan); };

async function tutupLapisan(p) {
  for (let i = 0; i < 4; i++) {
    const n = await p.evaluate(() => { let c = 0; document.querySelectorAll('.mr-konfirm [data-x="batal"]').forEach((b) => { b.click(); c++; }); document.querySelectorAll('.mr-sheet__x, [data-aksi="tutup-layer"]').forEach((b) => { if (b.offsetParent !== null || b.classList.contains('mr-sheet__x')) { b.click(); c++; } }); return c; });
    if (!n) break; await T(p, 350);
  }
}
async function L(p, layar, nama, fn) {
  let lulus = false, catatan = '';
  try { catatan = (await fn()) || ''; lulus = true; } catch (e) { catatan = String(e.message).split('\n')[0].slice(0, 300); }
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth).catch(() => 0);
  if (lulus && ov > 1) { lulus = false; catatan += ` overflow horizontal ${ov}px`; }
  await p.screenshot({ path: `${out}/mr-${layar}-${slug(nama)}.png` }).catch(() => {});
  langkah.push({ nama, layar, lulus, catatan });
  console.log(`${lulus ? 'LULUS' : 'GAGAL'} [${layar}] ${nama}${catatan ? ' - ' + catatan : ''}`);
  await tutupLapisan(p).catch(() => {});
}
async function bukaMR(p, tab) {
  await p.evaluate(() => { if (location.hash !== '#master-rate') location.hash = '#master-rate'; });
  await p.waitForSelector('[data-aksi="tab"][data-v="tarif"]', { timeout: 60000 });
  if (tab) { await klik(p, `[data-aksi="tab"][data-v="${tab}"]`); await T(p, 900); }
}
const isiInput = async (p, sel, v) => { const l = p.locator(sel + ':visible').first(); await l.fill(String(v)); await l.dispatchEvent('change'); };
const konfirmasiOk = async (p) => { await p.waitForSelector('.mr-konfirm [data-x="ok"]', { timeout: 10000 }); const k = await p.$('.mr-konfirm [data-x="ketik"]'); if (k) await k.fill('HAPUS'); await p.click('.mr-konfirm [data-x="ok"]'); await T(p, 2500); };
const master = (p) => p.evaluate(() => !!(window.__ISL && window.__ISL.master));

// ---------- data uji: vendor, dibuat bila belum ada, dipulihkan di akhir ----------
const awalVendor = {};
async function siapkanVendor(p) {
  const r = await p.evaluate(async ({ id, nama }) => {
    const DB = await import('/js/db.js'); const { vendor } = await DB.muatSemua(); const v = vendor.find((x) => x.id === id);
    const ubah = { aktif: true, liniBisnis: ['customs_clearance'], status: 'terverifikasi' };
    if (v) { await DB.simpanVendor(id, ubah, { baru: false, oleh: 'uji' }); return { ada: true, awal: { aktif: v.aktif, liniBisnis: v.liniBisnis || [], status: v.status || 'terverifikasi', keahlian: v.keahlian || [], wilayah: v.wilayah || [], ringkasan: v.ringkasan || '' } }; }
    await DB.simpanVendor(id, { nama, namaLengkap: '', pic: [], legalitas: [], tnc: [], keahlian: [], wilayah: [], ringkasan: '', ...ubah }, { baru: true, oleh: 'uji' });
    return { ada: false, awal: { aktif: false, liniBisnis: [], status: 'draf', keahlian: [], wilayah: [], ringkasan: '' } };
  }, { id: ID_V, nama: NAMA_V });
  Object.assign(awalVendor, r.awal); awalVendor.baru = !r.ada;
  return r.ada;
}
const pulihkanVendor = (p) => p.evaluate(async ({ id, awal }) => { const { baru, ...f } = awal; await (await import('/js/db.js')).simpanVendor(id, f, { baru: false, oleh: 'uji' }); }, { id: ID_V, awal: awalVendor });

// ---------- form tarif (desktop: satu halaman; HP: tiga langkah) ----------
async function isiTarif(p, nama, modal) {
  for (let i = 0; i < 5; i++) {
    for (const [sel, v] of [['#t-nama', nama], ['#t-modal', modal]]) if (await lihat(p, sel)) await isiInput(p, sel, v);
    if (await p.evaluate(() => { const s = document.querySelector('#t-simpan'); return s && s.offsetParent !== null && !s.disabled; })) break;
    if (await lihat(p, '#t-lanjut')) await klik(p, '#t-lanjut');
    await T(p, 500);
  }
}
async function simpanTarifForm(p) {
  wajib(await tunggu(p, () => { const s = document.querySelector('#t-simpan'); return s && !s.disabled; }, null, 8000), 'tombol Tambah item tetap nonaktif (isian wajib belum lengkap)');
  await klik(p, '#t-simpan');
}

// ---------- pembersihan ----------
async function bersihkanTarifUji(p) {
  await bukaMR(p, 'tarif');
  await isiInput(p, '#mr-cari-bar', 'UJI'); await T(p, 900);
  const adaMaster = await master(p);
  for (let putaran = 0; putaran < 12; putaran++) {
    const k = await p.evaluate(() => { const a = [...document.querySelectorAll('[data-aksi="edit"][data-k]')].find((b) => { const r = b.closest('tr, article, .mr-m-sw, .mr-m-row') || b.parentElement; return /UJI/.test(r.textContent) && !r.querySelector('.mr-tag--mati') && !/Nonaktif/.test(r.className); }); return a ? a.dataset.k : ''; });
    if (!k) break;
    await klik(p, `[data-aksi="edit"][data-k="${k}"]`); await p.waitForSelector('#f-aktif', { timeout: 15000 });
    const nama = await p.inputValue('#f-nama');
    if (!/UJI/.test(nama)) { await tutupLapisan(p); sisa.push(`tarif "${nama}" cocok kata UJI tetapi bukan data uji, dilewati`); break; }
    if (adaMaster) { await klik(p, '#f-hapus'); await konfirmasiOk(p); }
    else { await p.selectOption('#f-aktif', { label: 'Nonaktif' }); await klik(p, '#f-simpan'); await T(p, 3000); sisa.push(`tarif "${nama}" dinonaktifkan (admin tidak bisa hapus permanen)`); }
    await tutupLapisan(p); await T(p, 700);
  }
  await isiInput(p, '#mr-cari-bar', '');
}
async function bersihkanUJ(p) {
  await bukaMR(p, 'uj'); await klik(p, '[data-aksi="uj-sub"][data-v="master"]'); await T(p, 700);
  if (await lihat(p, '#uj-cari')) await isiInput(p, '#uj-cari', KODE_UJ);
  await T(p, 700);
  const k = await p.evaluate((rute) => { const b = [...document.querySelectorAll('[data-aksi="uj-buka"]')].find((x) => (x.closest('tr, article, .ujm-g, div') || x).textContent.includes(rute)); return b ? b.dataset.k : ''; }, 'UJI Asal');
  if (!k) return;
  if (!(await master(p))) { sisa.push(`uang jalan ${KODE_UJ} (${RUTE_UJ}) tidak dihapus: hapus uang jalan hanya master. Dipakai ulang tiap tes (kunci sama), dan tarif sinkronnya ikut dinonaktifkan`); return; }
  await klik(p, `[data-aksi="uj-buka"][data-k="${k}"]`); await p.waitForSelector('[data-aksi="uj-ubah"]', { timeout: 10000 }); await klik(p, '[data-aksi="uj-ubah"]');
  await p.waitForSelector('[data-ujt="hapus"]', { timeout: 10000 }); await klik(p, '[data-ujt="hapus"]'); await konfirmasiOk(p);
}

// ---------- suite per layar ----------
async function suite(p, layar, hp) {
  NAMA_TARIF = 'UJI Layanan E2E ' + stamp + ' ' + layar; // admin hanya menonaktifkan: nama sama antar layar = kunci tarif bentrok
  const nilaiDepo = {};
  await L(p, layar, 'Topbar menampilkan nama, bukan email', async () => {
    await bukaMR(p);
    const t = await p.evaluate(() => (document.getElementById('user-email') || {}).textContent || '');
    wajib(t.trim() && !t.includes('@'), `teks topbar "${t.trim()}"`); return t.trim();
  });

  // ===== TARIF =====
  await L(p, layar, 'Tarif: toolbar Cari, Filter, menu titik tiga', async () => {
    await bukaMR(p, 'tarif');
    wajib(await lihat(p, '#mr-cari-bar'), 'kolom Cari tidak tampil');
    if (hp) wajib((await lihat(p, '[data-aksi="m-filter"]')) && (await lihat(p, '[data-aksi="m-menu"]')), 'tombol Filter/menu HP tidak tampil');
    else wajib((await lihat(p, '#mr-filter > summary')) && (await lihat(p, '.mr-alat--menu > summary')), 'Filter/menu titik tiga tidak tampil');
  });
  await L(p, layar, 'Tarif: cari memfilter lalu kembali', async () => {
    await isiInput(p, '#mr-cari-bar', 'zzzqqq'); await T(p, 900);
    wajib(await ada(p, '.mr-kosong'), 'pencarian tanpa hasil tidak menampilkan keadaan kosong');
    await isiInput(p, '#mr-cari-bar', ''); await T(p, 900);
    wajib(!(await ada(p, '.mr-kosong')), 'daftar tidak kembali setelah cari dikosongkan');
  });
  await L(p, layar, 'Tarif: panel Filter, badge, chip aktif bisa dihapus', async () => {
    if (!hp) {
      await klik(p, '#mr-filter > summary'); await T(p, 300);
      wajib((await lihat(p, '#mr-f-lini')) && (await lihat(p, '#mr-f-vendor')), 'panel Filter tanpa pilihan lini/vendor');
      const info = await p.evaluate(() => ({ prh: !!document.querySelector('.mr-prh'), nilai: [...document.querySelectorAll('#mr-f-lini option')].map((o) => o.value).filter((v) => v && v !== 'semua' && v !== '__belum__') }));
      wajib(info.nilai.length, 'tidak ada lini untuk difilter');
      await p.selectOption('#mr-f-lini', info.nilai.includes('depo') ? 'depo' : info.nilai[0]); await T(p, 800);
      wajib(await ada(p, '.mr-bar__n'), 'badge angka filter tidak muncul');
      wajib((await p.textContent('.mr-bar__n')).trim() === '1', 'badge bukan 1');
      wajib(await lihat(p, '[data-aksi="chip-hapus"][data-v="lini"]'), 'chip filter lini tidak tampil');
      await klik(p, '[data-aksi="chip-hapus"][data-v="lini"]'); await T(p, 800);
      wajib(!(await ada(p, '[data-aksi="chip-hapus"]')) && !(await ada(p, '.mr-bar__n')), 'chip/badge tidak hilang setelah dihapus');
      return info.prh ? 'ada bagian Perlu perhatian' : 'tanpa bagian Perlu perhatian (data bersih)';
    }
    await klik(p, '[data-aksi="m-filter"]'); await T(p, 500);
    wajib(await lihat(p, '[data-aksi="m-pick"][data-v="lini"]') && await lihat(p, '[data-aksi="m-pick"][data-v="vendor"]'), 'sheet Filter tanpa pilihan lini/vendor');
    await klik(p, '[data-aksi="m-pick"][data-v="lini"]'); await T(p, 400);
    const v = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-aksi="m-set-lini"]')].find((x) => x.dataset.v !== 'semua'); return b ? b.dataset.v : ''; });
    wajib(v, 'tidak ada lini untuk difilter'); await klik(p, `[data-aksi="m-set-lini"][data-v="${v}"]`); await T(p, 600);
    await klik(p, '.mr-btn[data-aksi="m-tutup"]'); await T(p, 700);
    wajib(await ada(p, '.mr-m-ib.is-aktif[data-aksi="m-filter"]'), 'tombol Filter HP tidak menandai filter aktif');
    await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); await klik(p, '[data-aksi="m-freset"]'); await T(p, 700);
    await tutupLapisan(p);
    wajib(!(await ada(p, '.mr-m-ib.is-aktif[data-aksi="m-filter"]')) || (await ada(p, '.mr-m-bdg')), 'filter tidak terhapus');
    return 'HP: filter lewat sheet, hapus lewat tombol Hapus filter';
  });
  await L(p, layar, 'Tarif: menu titik tiga (Kelompok/Daftar, Lipat semua, Laporan, Bandingkan)', async () => {
    const buka = async () => { await klik(p, hp ? '[data-aksi="m-menu"]' : '.mr-alat--menu > summary'); await T(p, 400); };
    await buka();
    for (const s of hp ? ['[data-aksi="m-view"][data-v="daftar"]', '[data-aksi="m-view"][data-v="bandingkan"]', '[data-aksi="grup-semua"]', '[data-aksi="laporan"]'] : ['[data-aksi="view"][data-v="kelompok"]', '[data-aksi="view"][data-v="daftar"]', '[data-aksi="view"][data-v="bandingkan"]', '[data-aksi="grup-semua"]', '[data-aksi="laporan"]']) wajib(await lihat(p, s), 'menu tanpa ' + s);
    await klik(p, hp ? '[data-aksi="m-view"][data-v="daftar"]' : '[data-aksi="view"][data-v="daftar"]'); await T(p, 700);
    wajib(!(await ada(p, '.mr-grup, .mr-m-grup')), 'tampilan Daftar masih berkelompok');
    await tutupLapisan(p); await buka(); await klik(p, hp ? '[data-aksi="m-view"][data-v="kelompok"]' : '[data-aksi="view"][data-v="kelompok"]').catch(() => {}); await T(p, 700);
    if (hp) { await tutupLapisan(p); await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); await klik(p, '[data-aksi="m-view"][data-v="kelompok"]'); await T(p, 500); await tutupLapisan(p); }
    wajib(await ada(p, '[data-aksi="grup"]'), 'tampilan Kelompok tidak kembali');
    if (!hp) await buka(); else { await tutupLapisan(p); await klik(p, '[data-aksi="m-menu"]'); await T(p, 400); }
    const n0 = await p.evaluate(() => document.querySelectorAll('[data-aksi="edit-cepat"]').length);
    await klik(p, '[data-aksi="grup-semua"]'); await T(p, 600); await tutupLapisan(p);
    const n1 = await p.evaluate(() => document.querySelectorAll('[data-aksi="edit-cepat"]').length);
    wajib(n1 < n0, `Lipat semua tidak mengurangi baris (${n0} -> ${n1})`);
    await klik(p, hp ? '[data-aksi="m-menu"]' : '.mr-alat--menu > summary'); await T(p, 400); await klik(p, '[data-aksi="grup-semua"]'); await T(p, 600); await tutupLapisan(p);
    await buka(); await klik(p, '[data-aksi="laporan"]'); await T(p, 1500);
    wajib(await lihat(p, '#mr-layer.is-open, .mr-panel, .mr-sheet.is-buka'), 'panel Laporan tidak terbuka'); return `baris ${n0} -> ${n1} saat dilipat`;
  });
  await L(p, layar, 'Tarif: zebra baris, kolom Diperbarui tanpa email, lencana masa berlaku', async () => {
    await bukaMR(p, 'tarif'); await tutupLapisan(p);
    const r = await p.evaluate((hp) => {
      const utama = document.getElementById('app-main') || document.querySelector('main') || document.body;
      const eff = (e) => { const c = getComputedStyle(e.querySelector('td') || e).backgroundColor; return c === 'rgba(0, 0, 0, 0)' ? getComputedStyle(e).backgroundColor : c; }, bg = eff;
      let zebra = null;
      if (!hp) for (const tb of document.querySelectorAll('table.mr-table--grup tbody')) { const rows = [...tb.querySelectorAll('tr[data-k]')]; if (rows.length >= 2) { zebra = bg(rows[0]) !== bg(rows[1]); break; } }
      const sel = [...document.querySelectorAll('.mr-td-upd')];
      return { zebra, email: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(utama.textContent), upd: sel.length, tanpaMasa: sel.filter((e) => !/Berlaku s\.d\./.test(e.textContent)).length, lencana: sel.flatMap((e) => [...e.querySelectorAll('.mr-tag')].map((t) => t.textContent.trim())) };
    }, hp);
    wajib(!r.email, 'ada alamat email tampil di daftar tarif');
    if (!hp) { wajib(r.upd > 0, 'tidak ada sel Diperbarui'); wajib(r.tanpaMasa === 0, 'ada sel tanpa "Berlaku s.d."'); wajib(r.zebra !== false, 'baris berurutan berlatar sama (zebra)'); }
    wajib(r.lencana.every((t) => /^(Kedaluwarsa|Habis \d+ hr lagi)$/.test(t)), 'teks lencana tak dikenal: ' + r.lencana.join(','));
    return `zebra=${r.zebra === null ? 'tak diperiksa (HP/1 baris per kelompok)' : r.zebra}; lencana=${r.lencana.length}`;
  });
  await L(p, layar, 'Tarif: Tambah item, kolom lokasi hanya untuk depo (bukan jasa)', async () => {
    await klik(p, '[data-aksi="tambah"]'); await p.waitForSelector('#t-lini', { timeout: 15000 });
    await p.selectOption('#t-lini', 'customs_clearance'); await T(p, 600);
    wajib(await ada(p, '#t-nama') && !(await ada(p, '#t-lokasi')), 'lini jasa (customs_clearance) masih menampilkan lokasi');
    await p.selectOption('#t-lini', 'depo'); await T(p, 600);
    wajib(await ada(p, '#t-lokasi'), 'lini depo tidak menampilkan lokasi');
  });
  await L(p, layar, 'Tarif: Bandingkan vendor satu lini tanpa galat', async () => {
    const n = galat.length;
    await klik(p, hp ? '[data-aksi="m-menu"]' : '.mr-alat--menu > summary'); await T(p, 400);
    await klik(p, hp ? '[data-aksi="m-view"][data-v="bandingkan"]' : '[data-aksi="view"][data-v="bandingkan"]'); await T(p, 800); await tutupLapisan(p);
    wajib(await ada(p, '.bd-pilih, .bd-kartu, .bd-hp, .mr-kosong'), 'tampilan Bandingkan kosong');
    const lini = await p.evaluate(() => { const b = document.querySelector('[data-aksi="bd-lini"][data-v="depo"]') || document.querySelector('[data-aksi="bd-lini"]'); return b ? b.dataset.v : ''; });
    wajib(lini, 'tidak ada lini ber-tarif untuk dibandingkan'); await klik(p, `[data-aksi="bd-lini"][data-v="${lini}"]`); await T(p, 1000);
    wajib(await ada(p, '.bd-cat'), 'matriks perbandingan tidak tampil');
    wajib(galat.length === n, 'ada pageerror saat Bandingkan');
    // kembalikan: tampilan Kelompok dan filter lini dihapus
    await klik(p, hp ? '[data-aksi="m-menu"]' : '.mr-alat--menu > summary'); await T(p, 400);
    await klik(p, hp ? '[data-aksi="m-view"][data-v="kelompok"]' : '[data-aksi="view"][data-v="kelompok"]').catch(() => {}); await T(p, 600); await tutupLapisan(p);
    if (hp) { await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); await klik(p, '[data-aksi="m-view"][data-v="kelompok"]'); await klik(p, '[data-aksi="m-freset"]'); await T(p, 600); await tutupLapisan(p); }
    else if (await ada(p, '[data-aksi="chip-hapus"]')) { await klik(p, '[data-aksi="chip-hapus"]'); await T(p, 600); }
    return 'lini ' + lini;
  });

  // ===== VENDOR =====
  await L(p, layar, 'Vendor: toolbar Filter dan pencarian wilayah (Sumatera)', async () => {
    const n = galat.length;
    await bukaMR(p, 'vendor');
    wajib(await lihat(p, '#mr-v-cari'), 'pencarian vendor tidak tampil');
    if (hp) { await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); wajib(await lihat(p, '[data-aksi="m-vstatus"]'), 'sheet Filter vendor tanpa status'); await klik(p, '[data-aksi="m-vstatus"][data-v="aktif"]'); await T(p, 500); await klik(p, '[data-aksi="m-freset"]'); await tutupLapisan(p); }
    else { wajib(await lihat(p, '#mr-filter > summary, details.mr-alat--filter > summary'), 'tombol Filter vendor tidak tampil'); await klik(p, 'details.mr-alat--filter > summary'); await T(p, 300); wajib(await lihat(p, '[data-aksi="m-vstatus"]'), 'panel Filter tanpa status'); await klik(p, '[data-aksi="m-vstatus"][data-v="aktif"]'); await T(p, 500); await klik(p, '[data-aksi="m-vstatus"][data-v="semua"]'); await T(p, 400); }
    await isiInput(p, '#mr-v-cari', 'Sumatera'); await T(p, 900);
    await isiInput(p, '#mr-v-cari', ''); await T(p, 600);
    wajib(galat.length === n, 'pageerror saat mencari wilayah');
  });
  await L(p, layar, 'Vendor: zebra baris', async () => {
    await bukaMR(p, 'vendor'); await tutupLapisan(p);
    const r = await p.evaluate((hp) => { const rows = [...document.querySelectorAll(hp ? '.mr-m-vr' : 'table tbody tr')].filter((e) => e.offsetParent !== null); if (rows.length < 2) return null; const bg = (e) => { const cs = getComputedStyle(hp ? e.querySelector('.mr-m-vr__isi') || e : e.querySelector('td') || e), c = cs.backgroundColor + cs.backgroundImage; return c === 'rgba(0, 0, 0, 0)none' ? getComputedStyle(e).backgroundColor : c; }; return bg(rows[0]) !== bg(rows[1]); }, hp);
    wajib(r !== false, 'baris vendor berurutan berlatar sama'); return r === null ? 'kurang dari 2 vendor' : '';
  });
  await L(p, layar, 'Vendor: profil UJI, tahap Tarif, Tambah tarif (vendor terkunci), profil terbuka lagi', async () => {
    await bukaMR(p, 'vendor'); await isiInput(p, '#mr-v-cari', NAMA_V); await T(p, 900);
    wajib(await ada(p, `[data-aksi="vendor-edit"][data-k="${ID_V}"]`), 'vendor UJI tidak muncul di daftar');
    await klik(p, `[data-aksi="vendor-edit"][data-k="${ID_V}"]`); await p.waitForSelector('[data-vtahap="tarif"]', { timeout: 15000 });
    await klik(p, '[data-vtahap="tarif"]'); await T(p, 500);
    wajib(await lihat(p, '[data-vt-tambah]'), 'tahap Tarif tanpa tombol Tambah tarif');
    await klik(p, '[data-vt-tambah]'); await p.waitForSelector('#t-nama', { timeout: 15000 });
    wajib((await p.textContent('.vt-kunci')).includes(NAMA_V), 'vendor tidak terkunci ke vendor UJI');
    await isiTarif(p, NAMA_TARIF, '12345'); await simpanTarifForm(p);
    wajib(await tunggu(p, () => !!document.querySelector('[data-vtahap="tarif"]') && !document.querySelector('#t-nama'), null, 25000), 'profil vendor tidak terbuka lagi setelah simpan tarif');
    await klik(p, '[data-vtahap="tarif"]'); await T(p, 600);
    wajib(await p.evaluate((n) => [...document.querySelectorAll('.vt-tarif')].some((e) => e.textContent.includes(n)), NAMA_TARIF), 'tarif UJI tidak muncul di tahap Tarif');
    await tutupLapisan(p);
  });
  await L(p, layar, 'Vendor: ringkasan profil (keahlian, wilayah, ringkasan) tersimpan', async () => {
    await bukaMR(p, 'vendor'); await isiInput(p, '#mr-v-cari', NAMA_V); await T(p, 900);
    await klik(p, `[data-aksi="vendor-edit"][data-k="${ID_V}"]`); await p.waitForSelector('#v-ringkas', { timeout: 15000 });
    await klik(p, '[data-ahli="Trucking"]:not(.is-aktif)').catch(() => {});
    const w = p.locator('#v-wil-baru'); await w.fill('Sumatera'); await w.press('Enter');
    await p.fill('#v-ringkas', 'UJI ringkasan E2E ' + stamp);
    await klik(p, '#v-simpan'); await T(p, 4000); await tutupLapisan(p); await T(p, 500);
    await isiInput(p, '#mr-v-cari', NAMA_V); await T(p, 800);
    await klik(p, `[data-aksi="vendor-edit"][data-k="${ID_V}"]`); await p.waitForSelector('#v-ringkas', { timeout: 15000 });
    const r = await p.evaluate(() => ({ ring: document.querySelector('#v-ringkas').value, ahli: !!document.querySelector('[data-ahli="Trucking"].is-aktif'), wil: document.querySelector('#v-wil').textContent }));
    wajib(r.ring === 'UJI ringkasan E2E ' + stamp, 'ringkasan tidak tersimpan'); wajib(r.ahli, 'keahlian Trucking tidak tersimpan'); wajib(/Sumatera/.test(r.wil), 'wilayah tidak tersimpan');
    await tutupLapisan(p);
  });

  // ===== LINI BISNIS =====
  await L(p, layar, 'Lini Bisnis: panel lini menampilkan Kategori layanan (tidak disimpan)', async () => {
    await bukaMR(p, 'lini');
    const id = await p.evaluate(() => { const b = document.querySelector('[data-aksi="lini-edit"][data-k="depo"]') || document.querySelector('[data-aksi="lini-edit"][data-k]'); return b ? b.dataset.k : ''; });
    wajib(id, 'tidak ada lini untuk dibuka'); await klik(p, `[data-aksi="lini-edit"][data-k="${id}"]`); await p.waitForSelector('#kt', { timeout: 15000 });
    wajib(/Kategori layanan/.test(await p.textContent('#kt')), 'bagian Kategori layanan tidak tampil');
  });

  // ===== LOKASI =====
  await L(p, layar, 'Lokasi: galeri, peta (Leaflet + atribusi OSM), ringkasan', async () => {
    await bukaMR(p, 'lokasi'); await T(p, 800);
    wajib(await ada(p, '.mr-gal-grid .mr-gal'), 'galeri kartu lokasi tidak tampil');
    await klik(p, '[data-aksi="pf-mode"][data-v="peta"]'); await T(p, 800);
    wajib(await tunggu(p, () => !!window.L && !!document.querySelector('.leaflet-container'), null, 25000), 'Leaflet tidak termuat / peta tidak terbuka');
    wajib(await tunggu(p, () => /OpenStreetMap/.test((document.querySelector('.leaflet-control-attribution') || {}).textContent || ''), null, 8000), 'atribusi OpenStreetMap tidak tampil');
    if (hp) { await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); await klik(p, '[data-aksi="m-lmode"][data-v="ringkas"]'); await T(p, 500); await tutupLapisan(p); }
    else { await klik(p, '[data-aksi="pf-mode"][data-v="ringkas"]'); }
    await T(p, 800); wajib(await ada(p, '.mr-pf-rk'), 'tampilan Ringkasan tidak tampil');
    if (hp) { await klik(p, '[data-aksi="m-filter"]'); await T(p, 400); await klik(p, '[data-aksi="m-lmode"][data-v="galeri"]'); await T(p, 400); await tutupLapisan(p); } else await klik(p, '[data-aksi="pf-mode"][data-v="galeri"]');
  });

  // ===== UANG JALAN =====
  await L(p, layar, 'Uang Jalan: Master berupa matriks (kolom Mobil kecil/besar)', async () => {
    await bukaMR(p, 'uj'); await klik(p, '[data-aksi="uj-sub"][data-v="master"]'); await T(p, 900);
    wajib(await lihat(p, '.ujk-sub'), 'sub-tab Master/Kalkulator tidak tampil');
    return 'header diperiksa setelah baris UJI ditambahkan';
  });
  await L(p, layar, 'Uang Jalan: Kalkulator isi baris UJI, total terhitung, tambahkan ke master', async () => {
    await klik(p, '[data-aksi="uj-sub"][data-v="kalkulator"]'); await p.waitForSelector('[data-cel="kode"]', { timeout: 15000 });
    const kd = p.locator('[data-cel="kode"]:visible').first(); await kd.fill(KODE_UJ); await kd.press('Tab'); await T(p, 800); // blur kode menggambar ulang kalkulator (template project)
    await isiInput(p, '[data-cel="rute"]', RUTE_UJ);
    await isiInput(p, '[data-cel="jarak"]', '100'); await isiInput(p, '[data-cel="rasio"]', '5'); await T(p, 700);
    const total = await p.evaluate(() => { const e = document.querySelector('.ujk-sr--t b') || document.querySelector('[data-tot]'); return e ? +e.textContent.replace(/\D/g, '') : 0; });
    wajib(total > 0, 'total tidak terhitung (' + total + ')');
    wajib(await p.evaluate(() => { const b = document.querySelector('[data-aksi="uj-k-master"]'); return b && !b.disabled; }), 'tombol Tambahkan ke master nonaktif');
    await klik(p, '[data-aksi="uj-k-master"]'); await konfirmasiOk(p); await T(p, 2000);
    await klik(p, '[data-aksi="uj-sub"][data-v="master"]'); await T(p, 900);
    if (await lihat(p, '#uj-cari')) { await isiInput(p, '#uj-cari', KODE_UJ); await T(p, 800); }
    const m = await p.evaluate(() => document.body.innerText);
    wajib(/UJI Asal/.test(m), 'baris UJI tidak muncul di master');
    if (!hp) wajib(/mobil kecil/i.test(m) && /mobil besar/i.test(m), 'header Mobil kecil/Mobil besar tidak tampil'); // HP: kartu per rute (tanpa header matriks)
    return 'total Rp' + total;
  });
  await L(p, layar, 'Uang Jalan: buka Rincian baris UJI', async () => {
    const k = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-aksi="uj-buka"]')].find((x) => /UJI/.test((x.closest('tr, article, .ujm-g') || x.parentElement).textContent)) || document.querySelector('[data-aksi="uj-buka"]'); return b ? b.dataset.k : ''; });
    wajib(k, 'tidak ada sel untuk dibuka'); await klik(p, `[data-aksi="uj-buka"][data-k="${k}"]`); await T(p, 800);
    wajib(/Rincian uang jalan/.test(await p.evaluate(() => (document.querySelector('#mr-layer') || document.body).innerText)), 'panel Rincian tidak terbuka');
  });
  await L(p, layar, 'Uang Jalan: Unduh template menghasilkan .xlsx', async () => {
    if (await lihat(p, '#uj-cari')) await isiInput(p, '#uj-cari', '');
    await klik(p, hp ? '[data-aksi="m-menu"]' : 'summary.mr-bar__ib'); await T(p, 400);
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), klik(p, '[data-aksi="uj-templat"]')]);
    wajib(/\.xlsx$/i.test(d.suggestedFilename()), 'nama unduhan: ' + d.suggestedFilename());
    const b = fs.readFileSync(await d.path()); wajib(b.slice(0, 2).toString() === 'PK', 'isi bukan zip xlsx'); return d.suggestedFilename();
  });
  await L(p, layar, 'Uang Jalan: PDF kalkulator menghasilkan unduhan %PDF', async () => {
    await klik(p, '[data-aksi="uj-sub"][data-v="kalkulator"]'); await T(p, 700);
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), klik(p, '[data-aksi="uj-k-pdf"]')]);
    const b = fs.readFileSync(await d.path()); wajib(b.slice(0, 4).toString() === '%PDF', 'awalan berkas: ' + b.slice(0, 8).toString()); return d.suggestedFilename();
  });

  // ===== QUOTATION =====
  await L(p, layar, 'Quotation: baris layanan depo, Rekomendasi vendor tertutup lalu terbuka', async () => {
    const nm = await p.evaluate(async () => { const { tarif } = await (await import('/js/db.js')).muatSemua(); const t = tarif.find((x) => x.liniBisnisId === 'depo' && x.aktif !== false); return t ? (t.layananNama || t.layanan) : ''; });
    wajib(nm, 'tidak ada tarif depo untuk dicocokkan'); nilaiDepo.nama = nm;
    await p.evaluate(() => { location.hash = '#quotation'; }); await p.waitForSelector('[data-qt="baru"], [data-qt="m-tambah"]', { state: 'attached', timeout: 60000 }); // HP: FAB m-tambah membuka sheet berisi "Quotation baru"
    if (await ada(p, '[data-qt="m-tambah"]')) { await klik(p, '[data-qt="m-tambah"]'); await T(p, 600); }
    await klik(p, '[data-qt="baru"]');
    await p.waitForSelector('[data-qt="baru-format"][data-fmt=""]', { state: 'attached', timeout: 15000 }); await klik(p, '[data-qt="baru-format"][data-fmt=""]');
    await p.waitForSelector('[data-qt="tambah-bebas"]', { state: 'attached', timeout: 15000 }); await p.locator('[data-qt="tambah-bebas"]:visible').first().click(); await T(p, 600);
    const cust = p.locator('input[placeholder^="Pilih customer"]:visible').first(); if (await cust.count()) await cust.fill('UJI Customer E2E (tidak disimpan)');
    await isiInput(p, '.qg-row [data-r="lini"]', 'Depo Container');
    const it = p.locator('.qg-row [data-r="item"]:visible').first(); await it.click(); await it.fill(nm); await it.dispatchEvent('change'); await T(p, 1200);
    wajib(await ada(p, '.qg-rek [data-rek-buka]'), 'tombol Rekomendasi vendor tidak muncul');
    wajib(/Rekomendasi vendor \(\d+\)/.test(await p.textContent('.qg-rek [data-rek-buka]')), 'label tombol tidak memuat jumlah');
    wajib(!(await ada(p, '.qg-rek .rv-baris')), 'daftar rekomendasi tidak tertutup bawaan');
    await klik(p, '.qg-rek [data-rek-buka]'); await T(p, 500);
    wajib(await ada(p, '.qg-rek .rv-baris'), 'daftar rekomendasi tidak tampil setelah diklik');
    await p.screenshot({ path: `${out}/mr-${layar}-quotation-rekomendasi-terbuka.png` }).catch(() => {});
    // draf tidak disimpan: tidak ada yang perlu dihapus
    await p.evaluate(() => { const Q = window.__qt && window.__qt._Q; if (Q) { Q.edit = null; Q.kotor = false; Q.view = 'list'; window.__qt.gambar(); } });
    return 'draf UJI hanya di memori (tidak disimpan)';
  });
}

(async () => {
  const b = await chromium.launch();
  for (const [layar, opsi] of LAYAR.filter(([n]) => !process.env.LAYAR_UJI || process.env.LAYAR_UJI === n)) { // LAYAR_UJI=desktop|hp: satu layar saja (debug)
    const hp = layar === 'hp';
    const p = await halaman(b, opsi, (awal) => { // lokal: vendor UJI dan satu fasilitas ber-koordinat disebar (data tiruan tidak dimuat ulang antarhalaman)
      awal.vendor[ID_V] = { nama: NAMA_V, namaLengkap: '', aktif: true, status: 'terverifikasi', liniBisnis: ['customs_clearance'], pic: [], legalitas: [], tnc: [], keahlian: [], wilayah: [], ringkasan: '' };
      awal.profil_fasilitas = { 'uji-lok-e2e': { nama: 'UJI Lokasi E2E', jenis: 'depo', status: 'draf', pemilik: 'mitra', vendorId: '', kawasan: 'UJI Kawasan', alamat: 'UJI Alamat', maps: '-6.1100, 106.8800', fasilitas: {}, pic: {}, fotos: [], lampiran: [] } };
    });
    p.on('pageerror', (e) => galat.push(`[${layar}] PAGE ${e.message}`));
    try {
      await masuk(p, email, pass);
      await L(p, layar, 'Login sebagai admin (bukan master)', async () => {
        wajib(await tunggu(p, () => !!(window.__ISL && window.__ISL.admin), null, 30000), 'peran bukan admin'); wajib(!(await master(p)), 'akun uji ternyata master');
      });
      await p.evaluate(() => { location.hash = '#beranda'; });
      let ada = false;
      await L(p, layar, 'Data uji: vendor UJI siap', async () => { ada = await siapkanVendor(p); return ada ? 'vendor UJI sudah ada, dipakai ulang' : 'vendor UJI dibuat'; });
      if (!LOKAL) { await p.goto(BASE + '/app.html#master-rate', { waitUntil: 'load' }); await T(p, 3000); } // muat ulang supaya data baru terbaca
      await suite(p, layar, hp);
    } catch (e) {
      langkah.push({ nama: 'alur tes', layar, lulus: false, catatan: String(e.message).split('\n')[0] }); console.log('GAGAL alur tes - ' + e.message);
      await p.screenshot({ path: `${out}/mr-${layar}-galat.png` }).catch(() => {});
    } finally {
      await tutupLapisan(p).catch(() => {});
      for (const [nama, fn] of [['bersihkan tarif UJI', () => bersihkanTarifUji(p)], ['bersihkan uang jalan UJI', () => bersihkanUJ(p)], ['pulihkan vendor UJI', () => pulihkanVendor(p)]]) {
        try { await fn(); } catch (e) { sisa.push(`${layar}: ${nama} gagal: ${String(e.message).split('\n')[0]}`); }
      }
      await p.context().close();
    }
  }
  langkah.push({ nama: 'Tanpa pageerror', layar: 'semua', lulus: galat.length === 0, catatan: galat.slice(0, 3).join(' | ') });
  console.log(galat.length ? 'GAGAL pageerror: ' + galat.slice(0, 3).join(' | ') : 'LULUS tanpa pageerror');
  const gagal = langkah.filter((x) => !x.lulus).length;
  fs.writeFileSync(`${out}/ringkasan-master-rate.json`, JSON.stringify({ langkah, sisa: [...new Set(sisa)], galat }, null, 2));
  console.log(`Selesai: ${langkah.length - gagal} lulus, ${gagal} gagal. Sisa data: ${sisa.length ? [...new Set(sisa)].join(' ; ') : 'tidak ada'}`);
  await b.close();
  process.exit(gagal ? 1 : 0);
})();
