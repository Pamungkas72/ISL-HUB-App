// Uji asap absen WiFi + lembur (HP, id dan en) dan tab pengurus (desktop). Server ditiru lewat window.__FN.
// Jalankan: NODE_PATH=<node_modules berisi playwright> node tests/asap/uji-absen-wifi.js
const { chromium, devices } = require('playwright');
const path = require('path'), assert = require('assert');
const { pasang } = require('../audit/firebase-tiruan.js');
const { awal } = require('../audit/data-contoh.js');
const PUBLIK = path.join(__dirname, '..', '..', 'public') + path.sep, OUT = process.env.AUDIT_OUT;
const ID = /\b(yang|dan|untuk|dengan|dari|belum|sudah|lembur|hadir|jaringan|kantor|pulang|masuk|pekerjaan|lampiran|daftarkan|setujui|tolak|simpan|hapus|catatan|pengajuan|karyawan|ditugaskan|kembali|lanjut|kirim|hari)\b/i;
// akhir pekan (WIB) tidak ada jadwal absen: jam uji dimundurkan ke hari kerja terakhir
let kini = new Date();
while (/Sat|Sun/.test(kini.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Jakarta' }))) kini = new Date(kini - 864e5);
const tgl = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(kini);
const data = (email, doc, lain) => ({ ...JSON.parse(JSON.stringify(awal)), pengguna: { ['u-' + email.split('@')[0]]: { email, ...doc } }, pengaturan: { fitur: { absensi: true } }, ...lain });
const TIRU = (perangkat) => {
  window.__panggil = [];
  window.__FN = {
    absensiKaryawan: () => [],
    absenKantor: (d) => { window.__panggil.push(d); return d.aksi === 'status' ? { jaringanAda: true, jaringan: 'Lantai 2', perangkat, penugas: ['Sari Contoh'] } : { ok: true }; },
    absensiWifiAdmin: (d) => { window.__panggil.push(d); return { ipSaya: '203.0.113.5', jaringan: [{ id: 'lantai-1', nama: 'Lantai 1', cocok: true, diubah: '2026-12-28T00:00:00Z' }], perangkat: [{ uid: 'u-x', nama: 'Dimas', agen: 'Android', minta: 'Android' }] }; },
  };
};
(async () => {
  const b = await chromium.launch();
  const buka = async (opsi, { email, doc, lain, bahasa, perangkat = 'ok', hash }) => {
    const c = await b.newContext({ ...opsi, permissions: ['geolocation'], geolocation: { latitude: -6.2, longitude: 106.8, accuracy: 10 } }), p = await c.newPage(), galat = [];
    await p.clock.setSystemTime(kini);
    p.on('pageerror', (e) => galat.push(e.message));
    await pasang(p, PUBLIK, { email, bahasa, awal: data(email, doc, lain) });
    await p.addInitScript(TIRU, perangkat);
    // http://isl.test bukan konteks aman, jadi GPS ditiru
    await p.addInitScript(() => Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 10 } }) } }));
    await p.goto('http://isl.test/app.html' + hash); await p.waitForTimeout(2500);
    await p.evaluate(() => document.querySelectorAll('.ip-lapis').forEach((x) => x.remove()));
    return { p, galat, teks: (s) => p.locator(s).innerText(), c };
  };
  const hp = devices['Pixel 7'], kar = { email: 'kar@isl.test', doc: { nama: 'Kar', peran: 'sales', status: 'aktif' }, hash: '#absen' };
  const periksa = async (x, nama, bahasa) => {
    const t = await x.teks('#modul-absen');
    if (bahasa === 'en') { const sisa = t.split('\n').filter((s) => ID.test(s) && !/Kantor \d\d\./.test(s)); assert.deepStrictEqual(sisa, [], nama + ' belum diterjemahkan'); }
    assert.strictEqual(await x.p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, nama + ' melebar');
    if (OUT) await x.p.screenshot({ path: `${OUT}${nama}-${bahasa}.png` });
    assert.deepStrictEqual(x.galat, [], nama);
  };
  for (const bahasa of ['id', 'en']) {
    let x = await buka(hp, { ...kar, bahasa, perangkat: 'belum' });
    await x.p.waitForSelector('[data-aw="daftar"]'); await periksa(x, 'daftar', bahasa); await x.c.close();

    x = await buka(hp, { ...kar, bahasa });
    await x.p.waitForFunction(() => window.__panggil.some((d) => d.aksi === 'masuk'), null, { timeout: 8000 }).catch(async () => { console.log(JSON.stringify(await x.p.evaluate(() => window.__panggil)).slice(0, 600), (await x.teks('#modul-absen')).slice(0, 600), x.galat); process.exit(1); });
    const m = await x.p.evaluate(() => window.__panggil.find((d) => d.aksi === 'masuk'));
    assert.match(m.perangkat, /^[a-f0-9]{64}$/); assert.strictEqual(m.lat, -6.2); await x.c.close();

    const absensi = { [`u-kar_${tgl}`]: { uid: 'u-kar', tanggal: tgl, status: 'tepat', templateId: 'kantor', masuk: { jam: tgl + 'T08:47:00+07:00' }, pulang: null, lemburMulai: tgl + 'T17:00:00+07:00' } };
    x = await buka(hp, { ...kar, bahasa, lain: { absensi } });
    await x.p.click('[data-aw="wizard"]'); await x.p.fill('#abl-kerja', 'rekap dokumen'); await x.p.click('[data-aw="inisiatif"]');
    assert.strictEqual(await x.p.inputValue('#abl-tugas'), 'Inisiatif sendiri');
    await x.p.fill('#abl-tugas', 'Pak Bos'); await periksa(x, 'lembur1', bahasa);
    await x.p.click('[data-aw="lanjut"]'); await periksa(x, 'lembur2', bahasa); await x.p.click('[data-aw="lanjut"]'); await periksa(x, 'lembur3', bahasa);
    await x.p.click('[data-aw="kirim"]'); await x.p.waitForFunction(() => window.__panggil.some((d) => d.aksi === 'lembur'));
    const l = await x.p.evaluate(() => window.__panggil.find((d) => d.aksi === 'lembur'));
    assert.deepStrictEqual([l.pekerjaan, l.penugas, l.lampiran], ['rekap dokumen', 'Pak Bos', []]); await x.c.close();

    const lembur = { l1: { uid: 'u-x', nama: 'Dimas', tanggal: tgl, pekerjaan: 'rekap', penugas: 'Sari', lampiran: [], mulai: tgl + 'T17:00:00+07:00', pulang: tgl + 'T19:45:00+07:00', menit: 165, susulan: false, wifi: 'Lantai 2', diZona: true, status: 'menunggu' } };
    for (const tab of ['lembur', 'wifi']) {
      x = await buka({ viewport: { width: 1280, height: 800 } }, { email: 'codcodan1@gmail.com', doc: { nama: 'Ega', peran: 'admin', status: 'aktif' }, bahasa, lain: { absensi_lembur: lembur }, hash: '#absensi/' + tab });
      await x.p.waitForSelector(tab === 'lembur' ? '[data-aa="w-setuju"]' : '[data-aa="w-daftar"]');
      const t = await x.teks('#modul-absensi .aa-wgrid');
      if (bahasa === 'en') assert.deepStrictEqual(t.split('\n').filter((s) => ID.test(s) && !/^(Lantai|rekap)/.test(s)), [], tab + ' belum diterjemahkan');
      if (OUT) await x.p.screenshot({ path: `${OUT}${tab}-${bahasa}.png` });
      assert.deepStrictEqual(x.galat, [], tab); await x.c.close();
    }
    console.log('LULUS', bahasa);
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
