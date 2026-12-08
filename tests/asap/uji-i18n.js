// Uji bahasa English (public/js/i18n.js + i18n-en.js): menjalankan ADEGAN audit-tema di aplikasi asli (Firebase tiruan, data-contoh) dengan bahasa en.
// Gagal bila masih ada kata Indonesia umum di luar data-no-i18n dan data contoh, ada overflow horizontal (HP 390 dan desktop 1280, terang dan gelap), atau pageerror.
// Opsi: [hp|desktop] [terang|gelap] (default semua), --id (pembanding mode Indonesia, tanpa uji kata), --dump=berkas (simpan teks yang belum diterjemahkan), --gambar.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-i18n.js
process.env.BAHASA = process.argv.includes('--id') ? 'id' : 'en';
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const { ADEGAN, tunggu, pindah, tutupLapisan } = require('../audit/audit-tema.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep;
const argv = process.argv.slice(2), EN = process.env.BAHASA === 'en';
const LAYAR = ['hp', 'desktop'].filter(l => !argv.some(a => /^(hp|desktop)$/.test(a)) || argv.includes(l));
const TEMA = ['terang', 'gelap'].filter(t => !argv.some(a => /^(terang|gelap)$/.test(a)) || argv.includes(t));
const DUMP = (argv.find(a => a.startsWith('--dump=')) || '').slice(7), OUT = process.env.AUDIT_OUT || '/tmp/audit/';
const SARING = (argv.find(a => a.startsWith('--adegan=')) || '').slice(9);

// kata Indonesia umum (huruf kecil, kata utuh); kata yang sama di English (total, status, data, detail, menu, order...) sengaja tidak ada
const ID = new RegExp('\\b(' + `mingguan harian bulanan lainnya tambahan pertama kedua pihak harus bahwa sebagai seluruh waktu penagihan pengiriman yang dan atau untuk dengan dari ke di ini itu anda akan sudah belum tidak bisa harus pada dalam oleh saat jika bila karena agar semua setiap baru lama lihat buka tutup simpan batal tambah ubah hapus cari pilih kembali lanjut selesai mulai terima kirim unduh unggah muat gagal berhasil isi kosong daftar tarif harga modal biaya jumlah tanggal nomor nama alamat catatan keterangan pengaturan kelompok laporan rincian armada kendaraan rute tujuan asal jarak tahun bulan minggu hari kemarin besok sekarang waktu masih juga hanya lebih kurang telah sedang perlu silakan mohon berikut terakhir pertama lengkap wajib aktif nonaktif terkirim disetujui ditolak draf menunggu berjalan kategori lokasi profil akun sandi keluar masuk peran pemilik divisi cadangan pembersihan satuan ukuran berat sewa layanan penawaran syarat ketentuan pembayaran lini bisnis perusahaan kontrak pihak berakhir mulai selesai tempat peserta tugas tenggat topik sebelum sesudah antara lagi atau pun serta bagi tanpa melalui lewat sampai hingga seluruh beberapa banyak sedikit kosong penuh ada tersedia gunakan pakai ganti pindah salin tempel cetak bagikan kunjungi tampilkan sembunyikan tampil ringkas ringkasan rekap pekerjaan kerja pesan peringatan galat salah benar contoh angka teks bahasa tema terang gelap perangkat`.split(/\s+/).join('|') + ')\\b', 'i');

// semua teks string di data-contoh (nama customer, vendor, rute, lini, satuan, kontrak...) dianggap data pengguna: boleh tetap Indonesia
const DATA = new Set();
(function jalan(o) { if (typeof o === 'string') { if (o.length >= 3) DATA.add(o.toLowerCase()); } else if (Array.isArray(o)) o.forEach(jalan); else if (o && typeof o === 'object') Object.values(o).forEach(jalan); })(awal);
const DATA_URUT = [...DATA].sort((a, b) => b.length - a.length);
const tanpaData = t => { let s = t.toLowerCase().replace(/draf-\d+/g, ' '); for (const d of DATA_URUT) if (s.includes(d)) s = s.split(d).join(' '); return s; };

const KUMPUL = () => {
  const catat = window.__i18nCatat; window.__i18nCatat = null; // terjemah() di bawah tidak boleh mencemari catatan kata yang belum ada di kamus
  const LEWATI = '[data-no-i18n],script,style,textarea,noscript,.isl-host,.isl-page', out = [], T = new Set();
  const w = document.createTreeWalker(document.documentElement, 5, { acceptNode: x => x.nodeType === 1 && x.matches(LEWATI) ? 2 : 1 });
  let x = document.documentElement;
  do {
    if (x.nodeType === 3) { const t = x.nodeValue.trim(); if (t) T.add(t.replace(/\s+/g, ' ')); }
    else { for (const a of ['placeholder', 'title', 'aria-label', 'data-tip']) { const v = x.getAttribute(a); if (v && v.trim()) T.add(v.trim().replace(/\s+/g, ' ')); } if (x.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(x.type) && x.value) T.add(x.value.trim()); }
  } while ((x = w.nextNode()));
  const tr = window.ISLBahasa && window.ISLBahasa.terjemah;
  T.forEach(t => out.push({ t, belum: tr ? tr(t) === t : true }));
  window.__i18nCatat = catat;
  return { teks: out, lebar: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

// Adegan tambahan: Uang Jalan tahap 2 (Integrasi, panel Rute, solar dan golongan, titik peta Lokasi). Pola buka sama dengan uji-integrasi, uji-uj-kalkulator, uji-uj-master, uji-lokasi-titik.
const kode = v => { v = Math.round(v * 1e5); v = v < 0 ? ~(v << 1) : v << 1; let o = ''; while (v >= 32) { o += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return o + String.fromCharCode(v + 63); };
const poly = t => { let a = 0, b = 0, o = ''; for (const [x, y] of t) { o += kode(x - a) + kode(y - b); a = x; b = y; } return o; };
const MOCK_FN = pl => { window.__nPin = 0; window.__galatFn = ''; const gal = () => { if (window.__galatFn) { const e = new Error(window.__galatFn); e.code = 'functions/not-found'; throw e; } };
  window.__FN = { statusKunciGoogle: () => ({ ada: localStorage.getItem('kunci-ada') === '1', diubahOleh: 'Ega Mulya', diubahPada: '2026-12-01T03:00:00.000Z' }), ujiKunciGoogle: () => { gal(); return { jarakKm: 58.9, durasiMenit: 80, tolGol1: 92500 }; },
    hitungRuteUJ: async () => { gal(); return { jarakKm: 58.9, durasiMenit: 80, tolGol1: 92500, polyline: pl, sumber: 'google' }; },
    geocodeAlamat: async d => { gal(); return d.lat !== undefined ? { alamatFormat: 'Jl. Pin Uji ' + (++window.__nPin) } : { lat: -6.1043, lng: 106.9572, alamatFormat: 'Jl. Marunda Makmur 8, Jakarta Utara' }; } }; };
const { klikMR } = require('./bantu-mr.js');
const klk = (p, sel) => klikMR(p, sel);
const isiIn = (p, sel, v) => p.evaluate(({ sel, v }) => { const i = document.querySelector(sel); if (i) { i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } }, { sel, v });
const klikPin = async (p, peta, pin) => { const b = await p.evaluate(({ peta, pin }) => { const m = document.querySelector(peta).getBoundingClientRect(), r = document.querySelector(pin), q = r ? r.getBoundingClientRect() : null; return { mx: m.x, my: m.y, mw: m.width, mh: m.height, px: q ? q.x + q.width / 2 : m.x + m.width / 2, py: q ? q.y + q.height / 2 : m.y + m.height / 2 }; }, { peta, pin }); await p.mouse.click(Math.min(b.mx + b.mw - 10, b.px + 40), Math.min(b.my + b.mh - 10, b.py + 30)); await tunggu(p, 1800); };
const GALAT_FN = ['Google tidak menemukan rute untuk asal dan tujuan ini. Periksa penulisan lokasi.', 'Isi asal dan tujuan rute.', 'Masuk dulu.', 'Hanya master dan admin.', 'Hanya master.', 'Kunci Google Maps belum diisi di Pengaturan', 'Google Maps tidak bisa dihubungi. Coba lagi sebentar lagi.', 'Kunci Google Maps ditolak. Periksa kunci dan pastikan Routes API aktif.', 'Kunci Google Maps ditolak. Periksa kunci di Pengaturan.', 'Layanan rute sedang bermasalah. Coba lagi.', 'Routes API/Geocoding API belum diaktifkan di Google Cloud.', 'Batas permintaan Google tercapai. Coba lagi nanti.', 'Kunci Google Maps ditolak. Periksa kunci dan pastikan Geocoding API aktif.', 'Google Maps sedang bermasalah. Coba lagi sebentar lagi.', 'Koordinat tidak valid.', 'Isi alamat dulu.', 'Google tidak menemukan alamat untuk titik ini.', 'Google tidak menemukan titik untuk alamat ini. Lengkapi alamat (jalan, kota) atau geser pin manual.'];
const ADEGAN_UJ2 = [
  ['integrasi: status, simpan kunci, uji kunci', async (p, periksa) => {
    await pindah(p, 'pengaturan'); await tunggu(p, 800); await klk(p, '[data-st="bag"][data-v="integrasi"]'); await tunggu(p, 700); await periksa('integrasi: awal');
    await isiIn(p, '#in-kunci', 'AIzaSyUjiKunci-1234567890abcdefghijk'); await klk(p, '[data-in="simpan"]'); await tunggu(p, 1200); await periksa('integrasi: setelah simpan');
    await p.evaluate(() => localStorage.setItem('kunci-ada', '1')); await klk(p, '[data-st="bag-kembali"]'); await tunggu(p, 300); await klk(p, '[data-st="bag"][data-v="integrasi"]'); await tunggu(p, 800); await periksa('integrasi: tersimpan');
    await klk(p, '[data-in="uji"]'); await tunggu(p, 900); await periksa('integrasi: hasil uji');
    for (const g of GALAT_FN) { await p.evaluate(m => { window.__galatFn = m; }, g); await klk(p, '[data-in="uji"]'); await tunggu(p, 500); await periksa('integrasi: galat ' + g.slice(0, 20)); }
    await p.evaluate(() => { window.__galatFn = ''; localStorage.removeItem('kunci-ada'); }); return 'sudah';
  }],
  ['pengaturan: tanda tangan email', async (p, periksa) => {
    await pindah(p, 'pengaturan'); await tunggu(p, 800); await klk(p, '[data-st="bag"][data-v="ttd"]'); await tunggu(p, 800); await periksa('ttd: awal');
    await isiIn(p, '[data-ttd-f="email"]', 'salah'); await klk(p, '[data-ttd="simpan"]'); await tunggu(p, 400); await periksa('ttd: email tidak valid');
    await isiIn(p, '[data-ttd-f="email"]', 'budi@isl.test'); await klk(p, '[data-ttd="simpan"]'); await tunggu(p, 800); await periksa('ttd: tersimpan');
    await klk(p, '[data-ttd="bawaan"]'); await tunggu(p, 300); await periksa('ttd: bawaan'); return 'sudah';
  }],
  ['MOM: editor 3 langkah dan lembar Bagian', async (p, periksa) => {
    await pindah(p, 'legal'); await tunggu(p, 600); await klk(p, '[data-lg-tab="mom"]'); await klk(p, '[data-lg="fab"]'); await tunggu(p, 500);
    await isiIn(p, '[data-f="judul"]', 'Rapat uji'); await periksa('mom: siapkan');
    await klk(p, '[data-mm="mulai-rapat"]'); await tunggu(p, 400); await klk(p, '.mm-tengah [data-mm="tugas+"]'); await tunggu(p, 300); await periksa('mom: rapat');
    await klk(p, '[data-mm="bagian"]'); await tunggu(p, 300); await periksa('mom: lembar Bagian');
    for (const b of ['pimpinan', 'jabatan', 'tidakHadir', 'waktu', 'keputusan', 'tenggat', 'tindakLanjut', 'capaian', 'berikut', 'ttdLain', 'foto']) await klk(p, `.mm-sheet [data-mm-bg="${b}"]`);
    await klk(p, '.mm-sheet [data-mm="sheet-x"]'); await tunggu(p, 300); await periksa('mom: rapat dengan bagian menyala');
    await klk(p, '[data-mm-lk="tinjau"]'); await tunggu(p, 500); await periksa('mom: tinjau dan bagikan'); return 'sudah';
  }],
  ['uang jalan: panel Rute (kalkulator)', async (p, periksa) => {
    await pindah(p, 'master-rate'); await tunggu(p, 800); await klk(p, '[data-aksi="tab"][data-v="uj"]'); await tunggu(p, 600); await klk(p, '[data-aksi="uj-sub"][data-v="kalkulator"]'); await tunggu(p, 600);
    const id = await p.evaluate(() => (document.querySelector('[data-kc="rute"]') || {}).dataset.r); if (!id) throw new Error('baris kalkulator tidak ada');
    await isiIn(p, `[data-kc="rute"][data-r="${id}"]`, 'Cikarang → Tg. Priok'); await isiIn(p, `[data-kc="jarak"][data-r="${id}"]`, '120'); await klk(p, '[data-aksi="uj-k-aktif"][data-i="0"]'); await tunggu(p, 300); await periksa('kalkulator uang jalan');
    const buka = async () => { await klk(p, `[data-aksi="uj-k-rute"][data-r="${id}"]`); await tunggu(p, 600); };
    await buka(); await periksa('panel Rute: awal'); await klk(p, '#ujr-hitung'); await tunggu(p, 2500); await periksa('panel Rute: hasil');
    await klikPin(p, '#ujr-peta', '.pp-pin--tujuan'); await isiIn(p, '#ujr-tujuan', 'Gate 3 Priok (manual)'); await klikPin(p, '#ujr-peta', '.pp-pin--tujuan'); await periksa('panel Rute: saran alamat pin');
    for (const g of GALAT_FN) { await p.evaluate(m => { window.__galatFn = m; }, g); await klk(p, '#ujr-hitung'); await tunggu(p, 500); await periksa('panel Rute: galat ' + g.slice(0, 20)); }
    await p.evaluate(() => { window.__galatFn = ''; }); await klk(p, '#ujr-hitung'); await tunggu(p, 2000); await klk(p, '#ujr-terapkan'); await tunggu(p, 600); await periksa('kalkulator: jarak dan tol otomatis');
    return 'sudah';
  }],
  ['uang jalan: master, solar dan golongan', async (p, periksa) => {
    await pindah(p, 'master-rate'); await tunggu(p, 800); await klk(p, '[data-aksi="tab"][data-v="uj"]'); await tunggu(p, 600); await klk(p, '[data-aksi="uj-sub"][data-v="master"]'); await tunggu(p, 500); await periksa('uang jalan: master kosong');
    await klk(p, '[data-aksi="uj-tambah"]'); await tunggu(p, 500); await periksa('uang jalan: formulir'); await tutupLapisan(p);
    await klk(p, '[data-aksi="uj-peng"]'); await tunggu(p, 500); await isiIn(p, '#ujs-harga', '7.000'); await tunggu(p, 300); await periksa('uang jalan: pengaturan solar dan golongan'); await p.evaluate(() => { const e = document.querySelector('.mr-panel'); if (e) e.scrollTop = e.scrollHeight; }); await periksa('uang jalan: pengaturan (bawah)'); return 'sudah';
  }],
  ['master rute: Tarif vendor dan Daftar harga (label sumber)', async (p, periksa) => {
    // data disuntik di adegan (kecil): 3 catatan Tarif vendor (normal, perlu cek, kota belum dikenali) + satu lokasi bertitik untuk Daftar harga
    await p.evaluate(() => { const h = new Date().toISOString().slice(0, 10), d = { vendor: 'CV Uji Trans', vendorNorm: 'ujitrans', asalTeks: 'Cikarang', asalKode: '32.16', tujuanTeks: 'Kota Semarang', tujuanKode: '33.74', unit: 'cdd', cost: 2000000, tgl: h, noDo: 'DO-1', customer: 'PT Uji', divisi: 'distribusi', bayar: 'cash', status: 'ok', naik: null, alasan: '' };
      const FS = window.__FS = window.__FS || {}; FS.mr_tarif_vendor = { j1: { ...d, jobId: 'j1' }, j2: { ...d, jobId: 'j2', cost: 2300000, status: 'perlu-cek', naik: { lama: 2000000, selisih: 300000, persen: 15 } }, j3: { ...d, jobId: 'j3', tujuanTeks: 'Kota Antah', tujuanKode: null, unit: 'tt', divisi: 'trailer' } }; FS.mr_tarif_vendor_ok = {}; FS.mr_peta_kota = {};
      FS.profil_fasilitas = { pf1: { nama: 'Depo Uji', jenis: 'depo', status: 'tersedia', koordinat: { lat: -6.3269, lng: 107.137, mapsUrl: '' }, fotos: [], lampiran: [], fasilitas: {} } };
      window.__FN = { ...(window.__FN || {}), hitungJarakMR: d => ({ hasil: d.tujuan.map(t => ({ kode: t.kode, jarakKm: 425, tolPerGol: { I: 100000 }, tolPerArmada: { bv: 1e5, cde: 1e5, cdd: 15e4, fu: 15e4, tr: 2e5, te: 25e4, tt: 25e4 }, sumberTol: 'tabel', tolPerkiraan: false, penyeberangan: [], sumber: 'google' })) }) }; });
    await pindah(p, 'master-rate'); await tunggu(p, 900); await klk(p, '[data-aksi="tab"][data-v="uj"]'); await tunggu(p, 700); await klk(p, '[data-aksi="uj-sub"][data-v="vendor"]'); await tunggu(p, 1800); await periksa('tarif vendor: daftar');
    await klk(p, '[data-aksi="uj-v-cekchip"]'); await tunggu(p, 400); await periksa('tarif vendor: filter perlu cek'); await klk(p, '[data-aksi="uj-v-cekchip"]'); await tunggu(p, 300);
    await klk(p, '[data-aksi="uj-v-detail"]'); await tunggu(p, 600); await periksa('tarif vendor: riwayat'); await tutupLapisan(p);
    await klk(p, '[data-aksi="uj-v-tolak"]'); await tunggu(p, 500); await periksa('tarif vendor: bukan kenaikan'); await tutupLapisan(p);
    await klk(p, '[data-aksi="uj-v-petakan"]'); await tunggu(p, 500); await periksa('tarif vendor: petakan'); await tutupLapisan(p);
    await klk(p, '[data-aksi="uj-sub"][data-v="harga"]'); await tunggu(p, 1500);
    await p.evaluate(() => { const i = document.querySelector('input[data-mrh="zona"][data-v="Jawa Tengah & DIY"]'); if (i && !i.checked) i.click(); }); await tunggu(p, 2500); await isiIn(p, 'input[data-mrh="cari"]', 'Kota Semarang'); await tunggu(p, 2500); await periksa('daftar harga: sumber');
    await klk(p, 'button.mrh-src'); await tunggu(p, 500); await periksa('daftar harga: rincian 3 kandidat'); return 'sudah';
  }],
  ['lokasi: titik peta, isi titik semua', async (p, periksa) => {
    await pindah(p, 'master-rate'); await tunggu(p, 800); await klk(p, '[data-aksi="tab"][data-v="lokasi"]'); await tunggu(p, 700);
    const form = async () => { await klk(p, '[data-aksi="lokasi-tambah"]'); await tunggu(p, 700); await klk(p, '[data-ptahap="lokasi"]'); await tunggu(p, 500); };
    await form(); await isiIn(p, '#p-nama', 'Depo Uji Marunda'); await isiIn(p, '#p-alamat', 'Jl. Marunda Makmur 8, Jakarta Utara'); await periksa('lokasi: form tanpa titik'); await klk(p, '#p-cari-titik'); await tunggu(p, 2200); await periksa('lokasi: titik ditemukan');
    await isiIn(p, '#p-alamat', 'Jl. Marunda Makmur 8 (gerbang belakang)'); await klikPin(p, '#p-peta-mini', '#p-peta-mini .pp-pin'); await periksa('lokasi: saran alamat pin');
    for (const g of GALAT_FN) { await p.evaluate(m => { window.__galatFn = m; }, g); await klk(p, '#p-cari-titik'); await tunggu(p, 500); await periksa('lokasi: galat ' + g.slice(0, 20)); }
    await p.evaluate(() => { window.__galatFn = ''; }); await klk(p, '#p-simpan'); await tunggu(p, 2000); await periksa('lokasi: setelah simpan');
    await p.evaluate(() => { window.__galatFn = 'Google tidak menemukan titik untuk alamat ini. Lengkapi alamat (jalan, kota) atau geser pin manual.'; }); await form(); await isiIn(p, '#p-nama', 'Depo No Point'); await isiIn(p, '#p-alamat', 'Unknown address'); await klk(p, '#p-simpan'); await tunggu(p, 2000); await periksa('lokasi: geocode gagal');
    await p.evaluate(() => { window.__galatFn = ''; }); await tunggu(p, 300); await periksa('lokasi: tombol isi titik semua'); await klk(p, '[data-aksi="pf-isi-titik"]'); await tunggu(p, 700); await periksa('lokasi: mengisi titik'); await tunggu(p, 2500); await periksa('lokasi: selesai isi titik'); return 'sudah';
  }],
];

(async () => {
  const browser = await chromium.launch(), gagal = [], belum = new Map(), ket = [];
  const cek = (ok, pesan) => { if (!ok) gagal.push(pesan); };
  for (const layar of LAYAR) for (const tema of TEMA) {
    const hp = layar === 'hp', ctx = await browser.newContext({ viewport: hp ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: hp, hasTouch: hp, colorScheme: tema === 'gelap' ? 'dark' : 'light' });
    const p = await ctx.newPage(), galat = [], kombinasi = `${layar}/${tema}`;
    p.on('pageerror', e => galat.push(e.message.slice(0, 140)));
    await pasang(p, PUBLIK, { awal, bahasa: process.env.BAHASA });
    await p.addInitScript(() => { window.__i18nCatat = new Set(); });
    await p.addInitScript(MOCK_FN, poly([[-6.3, 107.15], [-6.22, 107.0], [-6.1, 106.88]]));
    await p.addInitScript(({ t, b }) => { try { localStorage.setItem('isl-tema', t); localStorage.setItem('isl-bahasa', b); } catch (e) {} }, { t: tema, b: process.env.BAHASA });
    const periksa = async label => {
      const r = await p.evaluate(KUMPUL);
      for (const t of await p.evaluate(() => [...window.__i18nCatat])) if (DUMP && /[a-z]{2}/i.test(t)) { const e = belum.get(t) || new Set(); e.add(label); belum.set(t, e); }
      if (r.lebar > 1) cek(false, `[${kombinasi}] overflow horizontal ${r.lebar}px: ${label}`);
      for (const { t, belum: b } of r.teks) {
        if (!/[a-z]{2}/i.test(t)) continue;
        if (EN && b && ID.test(tanpaData(t))) { const k = t; const e = belum.get('!' + k) || new Set(); e.add(`${kombinasi} ${label}`); belum.set('!' + k, e); }
      }
    };
    // halaman masuk (index.html): sebelum login
    const anon = await ctx.newPage(); await anon.addInitScript(() => { window.__i18nCatat = new Set(); }); anon.on('pageerror', e => galat.push('index: ' + e.message.slice(0, 140)));
    await pasang(anon, PUBLIK, { awal, bahasa: process.env.BAHASA }); await anon.addInitScript(({ b }) => { try { localStorage.setItem('isl-bahasa', b); } catch (e) {} window.__USER = null; }, { b: process.env.BAHASA });
    await anon.goto('http://isl.test/index.html'); await tunggu(anon, 1200);
    { for (const t of await anon.evaluate(() => [...window.__i18nCatat])) if (DUMP && /[a-z]{2}/i.test(t)) { const e = belum.get(t) || new Set(); e.add('index'); belum.set(t, e); } const r = await anon.evaluate(KUMPUL); cek(r.lebar <= 1, `[${kombinasi}] overflow horizontal ${r.lebar}px: index.html`); for (const { t, belum: b } of r.teks) { if (!/[a-z]{2}/i.test(t)) continue; if (EN && b && ID.test(tanpaData(t))) { const e = belum.get('!' + t) || new Set(); e.add(`${kombinasi} index`); belum.set('!' + t, e); } } }
    await anon.close();
    await p.goto('http://isl.test/app.html#beranda'); await tunggu(p, 2500);
    cek(await p.evaluate(() => document.documentElement.lang) === (EN ? 'en' : 'id'), `[${kombinasi}] atribut lang salah`);
    for (const [nama, fn] of [...ADEGAN, ...ADEGAN_UJ2]) {
      if (SARING && !nama.includes(SARING)) continue;
      let r; try { await tutupLapisan(p); r = await fn(p, periksa); } catch (e) { cek(false, `[${kombinasi}] adegan gagal: ${nama}: ${String(e.message).slice(0, 80)}`); continue; }
      if (r !== 'sudah') await periksa(nama);
    }
    galat.forEach(g => cek(false, `[${kombinasi}] pageerror: ${g}`));
    await ctx.close();
  }
  // kinerja: waktu render Master Rate (dari muat halaman sampai tab terlihat), median 5 kali, id lawan en
  if (EN && !SARING) {
    const ukur = async b => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), w = [];
      for (let i = 0; i < 5; i++) { const p = await ctx.newPage(); await pasang(p, PUBLIK, { awal, bahasa: b }); await p.addInitScript(x => { try { localStorage.setItem('isl-bahasa', x); } catch (e) {} }, b); const t0 = Date.now(); await p.goto('http://isl.test/app.html#master-rate'); await p.waitForSelector('[data-aksi="tab"]', { state: 'attached', timeout: 15000 }); w.push(Date.now() - t0); await p.close(); }
      await ctx.close(); return w.sort((a, c) => a - c)[2];
    };
    const wid = await ukur('id'), wen = await ukur('en');
    ket.push(`Kinerja Master Rate (median 5x): id ${wid} ms, en ${wen} ms`);
    cek(wen <= wid * 1.5 + 200, `kinerja en terlalu lambat: id ${wid} ms, en ${wen} ms`);
  }
  for (const [k, v] of belum) if (k[0] === '!') cek(false, `kata Indonesia belum diterjemahkan: "${k.slice(1, 160)}"  <- ${[...v].slice(0, 2).join('; ')}`);
  if (DUMP) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(DUMP, [...belum].filter(([k]) => k[0] !== '!').map(([k, v]) => `${k}\t${[...v][0]}`).join('\n')); }
  ket.forEach(k => console.log(k));
  gagal.forEach(g => console.log('GAGAL', g));
  console.log(gagal.length ? `Uji i18n GAGAL: ${gagal.length} temuan` : `Uji i18n LULUS (${EN ? 'en' : 'id'})`);
  await browser.close(); process.exit(gagal.length ? 1 : 0);
})();
