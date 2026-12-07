// Uji hitungan Beranda Tracking: periode, banding, KPI, tanggal penting (daily-job-kirim-performa.js).
import test from "node:test";
import assert from "node:assert/strict";
import * as PF from "../../public/js/daily-job-kirim-performa.js";

const J = (id, tgl, r = {}, o = {}) => ({ id, kelompokId: "k1", status: "proses", tglMasuk: tgl, rinci: { jenis: "distribusi", tglKirim: tgl, ...r }, ...o });
test("rentang periode + sebelumnya sama panjang", () => {
  assert.deepEqual(PF.rentangPeriode("hari", "", "", "2026-12-05"), ["2026-12-05", "2026-12-05"]);
  assert.deepEqual(PF.rentangPeriode("minggu", "", "", "2026-12-05"), ["2026-11-30", "2026-12-05"]);
  assert.deepEqual(PF.rentangPeriode("bulan", "", "", "2026-12-05"), ["2026-12-01", "2026-12-05"]);
  assert.deepEqual(PF.periodeSebelum(["2026-12-01", "2026-12-05"]), ["2026-11-26", "2026-11-30"]);
  assert.deepEqual(PF.bulanDalam(["2026-11-20", "2027-01-02"]), ["2026-11", "2026-12", "2027-01"]);
});
test("KPI: batal tidak dihitung, bermasalah, biaya, tepat SLA tanpa selesai = null", () => {
  const l = [J("a", "2026-12-02", { rate: 1000000, biayaTambahan: [{ kat: "Tol", nom: 50000 }], kendala: [{ id: "x", teks: "ban", selesai: true }] }), J("b", "2026-12-03", {}, { status: "batal" }), J("c", "2026-11-20")];
  const h = PF.hitungPeriode(l, ["2026-12-01", "2026-12-05"], new Date("2026-12-05T03:00:00Z"));
  assert.equal(h.n, 1); assert.equal(h.mas, 1); assert.equal(h.biaya, 1050000); assert.equal(h.sla, null); // belum ada yang selesai: tampil "–", bukan 0%
});
test("per jenis + per minggu", () => {
  const A = [J("a", "2026-12-02"), J("b", "2026-12-03"), J("c", "2026-12-03", { jenis: "impor" })];
  assert.deepEqual(PF.perJenis(A), [["Distribusi", 2], ["Impor", 1]]);
  assert.deepEqual(PF.perMinggu(A), [{ k: "2026-11-30", d: 2, t: 1 }]);
});
test("tanggal penting: lewat tempo di depan, di luar 30 hari tidak ada", () => {
  const arm = [{ plat: "B 1 XY", kir: "2026-12-02", stnk: "2027-03-01", pajak: "2026-12-20" }];
  const l = PF.tanggalPenting(arm, "2026-12-05");
  assert.deepEqual(l.map((x) => [x.jenis, x.sisa]), [["KIR", -3], ["Pajak", 15]]);
});
