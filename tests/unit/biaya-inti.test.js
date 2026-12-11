// Jalankan: node tests/unit/biaya-inti.test.js (fungsi murni Biaya sistem; tanpa Firebase)
const assert = require("assert");
const I = require("../../functions/biaya-inti.js");
const gagal = (fn) => assert.throws(fn, I.GalatInput);

// delta Budget: bulan sama, bulan baru, negatif -> 0
const kum = { bulan: "2026-12", biayaBulanTerakhir: 100000, total: 500000 };
let d = I.deltaBiaya({ costAmount: 130000, costIntervalStart: "2026-12-01T08:00:00Z", currencyCode: "IDR" }, kum);
assert.strictEqual(d.delta, 30000); assert.strictEqual(d.bulan, "2026-12");
assert.strictEqual(I.deltaBiaya({ costAmount: 90000, costIntervalStart: "2026-12-01T08:00:00Z" }, kum).delta, 0);
d = I.deltaBiaya({ costAmount: 25000, costIntervalStart: "2027-01-01T08:00:00Z" }, kum);
assert.strictEqual(d.delta, 25000); assert.strictEqual(d.mataUang, "IDR");
assert.strictEqual(I.deltaBiaya({ costAmount: 5, costIntervalStart: "2026-12-01T08:00:00Z" }, { bulan: null }).delta, 5);
// pesan lama/terlambat/ulang tidak dobel: perBulan hanya naik, bulan hanya maju, pangkas 3 bulan
let k2 = { bulan: "2026-12", biayaBulanTerakhir: 130000, perBulan: { "2026-11": 400000, "2026-12": 130000 }, total: 530000 };
d = I.deltaBiaya({ costAmount: 100000, costIntervalStart: "2026-12-01T08:00:00Z" }, k2); assert.strictEqual(d.delta, 0); assert.strictEqual(d.biayaBulan, 130000); assert.strictEqual(d.perBulan["2026-12"], 130000);
d = I.deltaBiaya({ costAmount: 130000, costIntervalStart: "2026-12-01T08:00:00Z" }, k2); assert.strictEqual(d.delta, 0); // ulang persis
d = I.deltaBiaya({ costAmount: 420000, costIntervalStart: "2026-11-01T08:00:00Z" }, k2); // bulan lalu terlambat: hanya selisihnya, bulan tidak mundur
assert.strictEqual(d.delta, 20000); assert.strictEqual(d.bulanKini, "2026-12"); assert.strictEqual(d.biayaBulanKini, 130000); assert.strictEqual(d.perBulan["2026-11"], 420000);
d = I.deltaBiaya({ costAmount: 10, costIntervalStart: "2027-01-01T08:00:00Z" }, { ...k2, perBulan: { "2026-10": 1, "2026-11": 2, "2026-12": 3 } });
assert.deepStrictEqual(Object.keys(d.perBulan), ["2026-11", "2026-12", "2027-01"]); assert.strictEqual(d.bulanKini, "2027-01");
assert.strictEqual(I.deltaBiaya({ costAmount: 1, costIntervalStart: "2026-12-01" }, {}).awal, true); assert.strictEqual(I.deltaBiaya({ costAmount: 1, costIntervalStart: "2026-12-01" }, k2).awal, false);
// pesan pertama: sebar rata hari 1..hari ini; rata 7 hari = biaya per hari (bukan lonjakan)
const sb = I.sebarAwal(1100000, "2026-12", "2026-12-11");
assert.strictEqual(Object.keys(sb).length, 11); assert.strictEqual(sb["2026-12-11"], 1100000); assert.strictEqual(sb["2026-12-01"], 100000);
assert.ok(Math.abs(I.rataHarian(sb, "2026-12-11") - 100000) < 1);
assert.deepStrictEqual(I.sebarAwal(500, "2026-11", "2026-12-11"), { "2026-12-11": 500 });
gagal(() => I.deltaBiaya({ costAmount: "x", costIntervalStart: "2026-12-01" }, kum)); gagal(() => I.deltaBiaya({ costAmount: -1, costIntervalStart: "2026-12-01" }, kum)); gagal(() => I.deltaBiaya(null, kum)); gagal(() => I.deltaBiaya({ costAmount: 1, costIntervalStart: "" }, kum));

// rata 7 hari dari biaya_harian dan prakiraan habis
const har = { "2026-12-01": 100000, "2026-12-04": 150000, "2026-12-11": 780000 };
assert.strictEqual(I.totalPada(har, "2026-12-05"), 150000); assert.strictEqual(I.totalPada(har, "2026-11-30"), 0);
assert.strictEqual(I.rataHarian(har, "2026-12-11"), (780000 - 150000) / 7);
assert.strictEqual(I.rataHarian({}, "2026-12-11"), 0);
assert.deepStrictEqual(I.prakiraHabis(900000, 90000, "2026-12-11"), { hariHabis: 10, tglHabis: "2026-12-21" });
assert.deepStrictEqual(I.prakiraHabis(100, 0, "2026-12-11"), { hariHabis: null, tglHabis: null });
assert.deepStrictEqual(I.prakiraHabis(-5, 10, "2026-12-11"), { hariHabis: 0, tglHabis: "2026-12-11" });

// status: batas 14 / 7 hari, 10% acuan, kosong
const st = (sisa, hariHabis, acuan = 1000000, saldoAwal = 1) => I.statusSaldo({ saldoAwal, sisa, hariHabis, acuan });
assert.strictEqual(st(0, null, 0, null), "kosong");
assert.strictEqual(st(900000, 14), "aman"); assert.strictEqual(st(900000, null), "aman");
assert.strictEqual(st(900000, 13), "waspada"); assert.strictEqual(st(900000, 7), "waspada");
assert.strictEqual(st(900000, 6), "bahaya"); assert.strictEqual(st(99999, 60), "bahaya"); assert.strictEqual(st(100000, 60), "aman");
assert.strictEqual(st(0, 0), "bahaya");
// histeresis turun: Bahaya->Waspada butuh >= 8 hari dan >= 12% acuan; Waspada->Aman butuh >= 15 hari
const sb2 = (sisa, h, sebelum) => I.statusSaldo({ saldoAwal: 1, sisa, hariHabis: h, acuan: 1000000, sebelum });
assert.strictEqual(sb2(900000, 7, "bahaya"), "bahaya"); assert.strictEqual(sb2(900000, 8, "bahaya"), "waspada"); assert.strictEqual(sb2(110000, 20, "bahaya"), "bahaya"); assert.strictEqual(sb2(120000, 20, "bahaya"), "aman");
assert.strictEqual(sb2(900000, 14, "waspada"), "waspada"); assert.strictEqual(sb2(900000, 15, "waspada"), "aman"); assert.strictEqual(sb2(900000, null, "waspada"), "aman");
assert.strictEqual(sb2(900000, 14, "bahaya"), "waspada"); assert.strictEqual(sb2(900000, 14, "aman"), "aman"); assert.strictEqual(sb2(900000, 6, "aman"), "bahaya");
assert.strictEqual(sb2(900000, 13, "bahaya"), "waspada");
// acuan = top up terakhir (>= tgl saldo awal) atau saldo awal
assert.strictEqual(I.acuanSaldo(500000, "2026-12-01", []), 500000);
assert.strictEqual(I.acuanSaldo(500000, "2026-12-01", [{ tgl: "2026-12-05", nominal: 300000 }, { tgl: "2026-12-09", nominal: 700000 }, { tgl: "2026-11-20", nominal: 1 }]), 700000);

// keputusan notifikasi
const kp = (status, statusTerkirim, extra) => I.keputusanNotif({ status, statusTerkirim, nowMs: Date.UTC(2026, 11, 11, 1), ...extra });
assert.deepStrictEqual(kp("waspada", "aman"), { kirim: true, jenis: "naik", statusBaru: "waspada" });
assert.strictEqual(kp("waspada", undefined).jenis, "naik"); assert.strictEqual(kp("bahaya", "waspada").jenis, "naik");
assert.strictEqual(kp("aman", undefined).kirim, false); assert.strictEqual(kp("aman", "aman").statusBaru, null);
assert.strictEqual(kp("waspada", "waspada").kirim, false); assert.strictEqual(kp("bahaya", "bahaya").kirim, false); // tanpa pengecekan harian
const lalu = Date.UTC(2026, 11, 10, 1), hariIni = Date.UTC(2026, 11, 11, 0, 30);
assert.strictEqual(kp("bahaya", "bahaya", { harian: true, statusTerkirimPada: lalu }).jenis, "ulang");
assert.strictEqual(kp("bahaya", "bahaya", { harian: true, statusTerkirimPada: hariIni }).kirim, false); // sudah dikirim hari ini
assert.strictEqual(kp("waspada", "waspada", { harian: true, statusTerkirimPada: lalu }).kirim, false);
assert.deepStrictEqual(kp("aman", "bahaya"), { kirim: true, jenis: "aman", statusBaru: "aman" });
assert.strictEqual(kp("aman", "waspada").jenis, "aman");
assert.deepStrictEqual(kp("waspada", "bahaya"), { kirim: false, jenis: null, statusBaru: "waspada" }); // turun: dicatat, tidak dikirim
assert.strictEqual(kp("kosong", "bahaya").kirim, false);
// anti-spam: naik ke status yang sama tidak dikirim lagi pada hari WIB yang sama (ayunan), tapi dikirim lagi esok hari
const per = { bahaya: hariIni }, esok = Date.UTC(2026, 11, 12, 1);
assert.deepStrictEqual(kp("bahaya", "waspada", { terkirimPerStatus: per }), { kirim: false, jenis: null, statusBaru: "bahaya" });
assert.strictEqual(I.keputusanNotif({ status: "bahaya", statusTerkirim: "waspada", terkirimPerStatus: per, nowMs: esok }).jenis, "naik");
assert.strictEqual(kp("aman", "waspada", { terkirimPerStatus: { aman: hariIni } }).kirim, false);
assert.strictEqual(kp("bahaya", "waspada", { terkirimPerStatus: { waspada: hariIni } }).jenis, "naik"); // status lain boleh

// porsi per layanan: jumlah = total biaya bulan
const pem = { firestore: { baca: 5e6, tulis: 1e6, hapus: 1e5 }, fungsi: { panggilan: 2e6 }, storage: { gb: 10 }, hosting: { gb: 5 } };
let p = I.porsiLayanan(pem, 50000, "IDR");
assert.strictEqual(Object.values(p).reduce((a, b) => a + b, 0), 50000); assert.strictEqual(p.lainnya, 0); assert.ok(p.firestore > p.hosting);
p = I.porsiLayanan({ fungsi: { panggilan: 1e6 } }, 1000000, "IDR");
assert.strictEqual(p.fungsi, 6600); assert.strictEqual(p.lainnya, 1000000 - 6600); assert.strictEqual(p.firestore, 0);
assert.deepStrictEqual(I.porsiLayanan(null, 0), { firestore: 0, fungsi: 0, storage: 0, hosting: 0, lainnya: 0 });
// deret Cloud Monitoring
const ts = { timeSeries: [{ points: [{ interval: { endTime: "2026-12-02T00:00:00Z" }, value: { int64Value: "7" } }, { interval: { endTime: "2026-12-01T00:00:00Z" }, value: { int64Value: "3" } }] }, { points: [{ interval: { endTime: "2026-12-01T00:00:00Z" }, value: { doubleValue: 2.5 } }] }] };
assert.strictEqual(I.jumlahDeret(ts, "total"), 12.5); assert.strictEqual(I.jumlahDeret(ts, "terakhir"), 9.5); assert.strictEqual(I.jumlahDeret({}, "total"), 0);

// ringkas, grafik, top up terakhir
const awal = { saldoAwal: 1000000, saldoAwalTgl: "2026-12-01", saldoAwalOleh: "Master", totalAwal: 100000 };
const tops = [{ tgl: "2026-12-05", nominal: 500000, dibuat: 1 }, { tgl: "2026-11-20", nominal: 999, dibuat: 2 }];
const h2 = { "2026-12-01": 100000, "2026-12-04": 200000, "2026-12-11": 940000 };
const r = I.hitungRingkas({ awal, total: 940000, harian: h2, topups: tops, biayaBulan: 840000, hariIni: "2026-12-11" });
assert.strictEqual(r.totalTopup, 500000); assert.strictEqual(r.biayaSejakAwal, 840000); assert.strictEqual(r.sisa, 660000);
assert.strictEqual(r.rataHarian, (940000 - 200000) / 7); assert.strictEqual(r.hariHabis, 6); assert.strictEqual(r.tglHabis, "2026-12-17");
assert.strictEqual(r.acuan, 500000); assert.strictEqual(r.status, "bahaya");
assert.strictEqual(I.hitungRingkas({ awal: { saldoAwal: null }, total: 5, harian: {}, topups: [], biayaBulan: 5, hariIni: "2026-12-11" }).status, "kosong");
const g = I.grafikSaldo({ awal, harian: h2, topups: tops, hariIni: "2026-12-11" });
assert.strictEqual(g.length, 11); assert.deepStrictEqual(g[0], { tgl: "2026-12-01", saldo: 1000000 }); assert.deepStrictEqual(g[g.length - 1], { tgl: "2026-12-11", saldo: 660000 });
assert.strictEqual(g.find((x) => x.tgl === "2026-12-05").saldo, 1000000 + 500000 - 100000);
assert.strictEqual(I.grafikSaldo({ awal: { saldoAwal: 1, saldoAwalTgl: "2026-01-01", totalAwal: 0 }, harian: {}, topups: [], hariIni: "2026-12-11" }).length, I.GRAFIK_HARI);
assert.deepStrictEqual(I.grafikSaldo({ awal: {}, harian: {}, topups: [], hariIni: "2026-12-11" }), []);
const banyak = Array.from({ length: 12 }, (_, i) => ({ tgl: `2026-12-${String(i + 1).padStart(2, "0")}`, nominal: 10000 + i }));
assert.strictEqual(I.topupTerakhir(banyak).length, 10); assert.deepStrictEqual(I.topupTerakhir(banyak)[0], { tgl: "2026-12-12", nominal: 10011 });

// validasi top up dan saldo awal (hari ini WIB = 2026-12-11)
const now = Date.UTC(2026, 11, 11, 3), U = "u1";
assert.deepStrictEqual(I.validasiTopup({ tgl: "2026-12-11", nominal: 10000 }, U, now), { tgl: "2026-12-11", nominal: 10000, bukti: null });
gagal(() => I.validasiTopup({ tgl: "2026-12-12", nominal: 50000 }, U, now)); // maks hari ini WIB
gagal(() => I.validasiTopup({ tgl: "2026-12-11", nominal: 9999 }, U, now)); gagal(() => I.validasiTopup({ tgl: "2026-12-11" }, U, now)); gagal(() => I.validasiTopup({ tgl: "2026-12-11", nominal: 12000.5 }, U, now));
gagal(() => I.validasiTopup({ tgl: "2026-12-11", nominal: "50000" }, U, now)); gagal(() => I.validasiTopup({ tgl: "11-12-2026", nominal: 50000 }, U, now)); gagal(() => I.validasiTopup({ tgl: "2026-02-30", nominal: 50000 }, U, now)); gagal(() => I.validasiTopup(null, U, now));
for (const f of ["a.jpg", "b.jpeg", "c.png", "d.webp", "e-1_2.pdf"]) assert.strictEqual(I.validasiTopup({ tgl: "2026-12-11", nominal: 10000, bukti: `biaya_topup/u1/${f}` }, U, now).bukti, `biaya_topup/u1/${f}`);
for (const b of ["biaya_topup/u2/a.jpg", "biaya_topup/u1/a.gif", "biaya_topup/u1/B.JPG", "biaya_topup/u1/../u2/a.jpg", "biaya_topup/u1/x/a.jpg", "absensi/u1/a.jpg", "biaya_topup/u1/a..jpg", "biaya_topup/u1/.jpg"]) gagal(() => I.validasiTopup({ tgl: "2026-12-11", nominal: 10000, bukti: b }, U, now));
assert.deepStrictEqual(I.validasiSaldoAwal({ tgl: "2026-12-01", nominal: 2000000 }, now), { tgl: "2026-12-01", nominal: 2000000 });
gagal(() => I.validasiSaldoAwal({ tgl: "2026-12-01", nominal: -1 }, now)); gagal(() => I.validasiSaldoAwal({ tgl: "2027-01-01", nominal: 1 }, now)); gagal(() => I.validasiSaldoAwal({ tgl: "2026-12-12", nominal: 1 }, now));
// data Budget terlambat > 48 jam
assert.ok(!I.budgetTerlambat(now - 47 * 3600e3, now) && I.budgetTerlambat(now - 49 * 3600e3, now) && !I.budgetTerlambat(null, now));
console.log("biaya-inti: lulus");
