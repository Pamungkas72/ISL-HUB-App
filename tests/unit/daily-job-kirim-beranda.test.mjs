// Uji hitungan Beranda Tracking desain A (daily-job-kirim-beranda-hitung.js) + CSV laporan.
import test from "node:test";
import assert from "node:assert/strict";
import * as B from "../../public/js/daily-job-kirim-beranda-hitung.js";

const J = (id, tgl, r = {}, o = {}) => ({ id, kelompokId: "k1", status: "proses", customer: "PT A", tglMasuk: tgl, rinci: { jenis: "distribusi", tglKirim: tgl, ...r }, ...o });
const NOW = new Date("2026-12-09T03:00:00Z"); // Rabu

test("banding: arah, persen, poin, nada", () => {
  assert.deepEqual(B.banding(10, 8), { arah: "naik", teks: "25%", sat: "", nada: "baik" });
  assert.equal(B.banding(3, 1, { naikBuruk: true }).nada, "buruk");
  assert.equal(B.banding(100, 50, { warn: true }).nada, "warn");
  const p = B.banding(93.6, 95, { sat: "poin" }); assert.equal(p.teks, "1,4"); assert.equal(p.nada, "buruk");
  assert.equal(B.banding(null, 5).arah, "na"); assert.equal(B.banding(5, 0).arah, "na"); assert.equal(B.banding(4, 4).arah, "sama");
});
test("targetSla: dari atur, bawaan 95", () => {
  assert.equal(B.targetSla({ sla: { target: 90 } }), 90);
  assert.equal(B.targetSla(null), 95); assert.equal(B.targetSla({ sla: { target: 0 } }), 95);
});
test("rpJt", () => {
  assert.equal(B.rpJt(2.84e9), "Rp 2,84 M"); assert.equal(B.rpJt(2.21e6), "Rp 2,21 jt");
});
test("kpiBeranda: biaya null bila tanpa biaya, armada jalan = plat unik aktif", () => {
  const arm = [{ plat: "B 1 XY" }, { plat: "B 2 XY" }, { plat: "B 3 XY", aktif: false }];
  const l = [J("a", "2026-12-08", { plat: "b1xy" }), J("b", "2026-12-09", { plat: "B 1 XY" }), J("c", "2026-12-09", { plat: "B 3 XY" })];
  const k = B.kpiBeranda(l, ["2026-12-07", "2026-12-09"], arm, NOW);
  assert.equal(k.n[0], 3); assert.equal(k.biaya[0], null); assert.equal(k.perKirim[0], null);
  assert.deepEqual([k.armada.x, k.armada.y], [1, 2]);
  const k2 = B.kpiBeranda([J("a", "2026-12-08", { rate: 1000000 })], ["2026-12-07", "2026-12-09"], arm, NOW);
  assert.equal(k2.biaya[0], 1000000); assert.equal(k2.perKirim[0], 1000000);
});
test("trenMinggu: 10 minggu berurutan, minggu kosong tetap ada", () => {
  const t = B.trenMinggu([J("a", "2026-12-08"), J("b", "2026-12-01", { jenis: "impor" })], "2026-12-09", 10);
  assert.equal(t.length, 10); assert.equal(t[9].k, "2026-12-07"); assert.equal(t[0].k, "2026-10-05");
  assert.deepEqual([t[9].d, t[8].t, t[5].d + t[5].t], [1, 1, 0]);
  for (let i = 1; i < 10; i++) assert.equal((Date.parse(t[i].k) - Date.parse(t[i - 1].k)) / 864e5, 7);
});
test("statusAktif: batal tidak dihitung, menunggu rate terpisah", () => {
  const s = B.statusAktif([J("a", "2026-12-09"), J("b", "2026-12-09", { rateStatus: "tunggu" }), J("c", "2026-12-09", {}, { status: "batal" })], NOW);
  assert.equal(s.Menunggu, 1); assert.equal(s.Berjalan + s.Bermasalah, 1); assert.equal(s.Selesai, 0);
});
test("perJenisBeranda: Distribusi single/multi, Trailer per jenis", () => {
  const p = B.perJenisBeranda([J("a", "2026-12-09"), J("b", "2026-12-09", { jenis: "impor" }), J("c", "2026-12-09", { jenis: "repo" })]);
  assert.equal(p.nD, 1); assert.equal(p.nT, 2); assert.deepEqual(p.trailer.map((x) => x[0]), ["Impor", "Ekspor", "Domestik", "Repo"]);
  assert.deepEqual(p.distribusi.map((x) => x[0]), ["Single drop", "Multi drop"]);
});
test("topCustomer: urut jumlah lalu nama, maks n", () => {
  const A = [J("a", "x", {}, { customer: "B" }), J("b", "x", {}, { customer: "A" }), J("c", "x", {}, { customer: "B" })];
  assert.deepEqual(B.topCustomer(A, 1), [["B", 2]]); assert.deepEqual(B.topCustomer(A).map((x) => x[0]), ["B", "A"]);
});
test("utilisasiArmada: jalan/servis/siap", () => {
  const arm = [{ plat: "B 1 XY" }, { plat: "B 2 XY" }];
  const u = B.utilisasiArmada(arm, [J("a", "2026-12-09", { plat: "B 1 XY" })], NOW);
  assert.equal(u.total, 2); assert.equal(u.jalan + u.servis + u.siap, 2);
  assert.equal(B.utilisasiArmada([], [], NOW).pct, null);
});
test("kendalaKategori: tanpa kat = Lainnya", () => {
  const k = B.kendalaKategori([J("a", "x", { kendala: [{ kat: "Ban" }, { teks: "x" }, { kat: "Ban" }] })]);
  assert.equal(k.total, 3); assert.deepEqual(k.baris[0], ["Ban", 2]); assert.deepEqual(k.baris[1], ["Lainnya", 1]);
});
test("dokumenTerbit: hanya terbit dalam rentang, draf dihitung terpisah", () => {
  const d = [{ jenis: "bast", status: "terbit", terbit: Date.parse("2026-12-08T05:00:00Z") }, { jenis: "ba", status: "terbit", terbit: Date.parse("2026-11-01T05:00:00Z") }, { jenis: "sj", status: "draf" }];
  assert.deepEqual(B.dokumenTerbit(d, ["2026-12-01", "2026-12-09"]), { bast: 1, ba: 0, sj: 0, draf: 1 });
});
test("danaMenunggu + skorPeran", () => {
  const d = B.danaMenunggu([{ status: "tunggu", jenis: "permintaan", nominal: 500 }, { status: "tunggu", jenis: "reimburse", nominal: 250 }, { status: "setuju", nominal: 9 }]);
  assert.deepEqual(d, { n: 2, total: 750, permintaan: 1, reimburse: 1 });
  assert.deepEqual(B.skorPeran({ Head: [{ skor: 80 }, { skor: 100 }], Ops: [{ skor: null }] }), [["Admin", null], ["Head", 90], ["Ops", null], ["Driver", null]]);
});
