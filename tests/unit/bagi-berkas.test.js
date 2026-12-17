// Jalankan: node tests/unit/bagi-berkas.test.js (logika murni berkas tautan publik /j/ dan /b/, temuan #16)
const assert = require("assert");
const I = require("../../functions/bagi-berkas-inti");
const U = (p) => `https://firebasestorage.googleapis.com/v0/b/${I.BUCKET}/o/${encodeURIComponent(p)}?alt=media&token=abc-123`;
const now = 1e12, aktif = { aktif: true, berlakuSampai: now + 1, kelompokId: "k1" };

assert.strictEqual(I.pathDariUrl(U("dailyjob/k1/j1/a.pdf")), "dailyjob/k1/j1/a.pdf");
assert.strictEqual(I.pathDariUrl("https://firebasestorage.googleapis.com/v0/b/bucket-lain/o/dailyjob%2Fk1%2Fa.pdf?alt=media"), "");
assert.strictEqual(I.pathDariUrl("https://evil.test/v0/b/" + I.BUCKET + "/o/x"), "");
assert.strictEqual(I.pathDariUrl("bukan url"), "");

assert.ok(I.pathBoleh("dailyjob/k1/j1/a.pdf", "k1"));
assert.ok(!I.pathBoleh("dailyjob/k2/j1/a.pdf", "k1"), "kelompok lain");
assert.ok(!I.pathBoleh("dailyjob/k1/dana/u/n.jpg", "k1"), "nota dana");
assert.ok(!I.pathBoleh("dailyjob/k1/../rahasia/x", "k1"), "naik folder");
assert.ok(!I.pathBoleh("rahasia/ttd.png", "k1"));
assert.ok(!I.pathBoleh("dailyjob/k1/a", "k1/.."));

assert.strictEqual(I.cekBagi(null, now), "tidak-ada");
assert.strictEqual(I.cekBagi({ ...aktif, aktif: false }, now), "dicabut");
assert.strictEqual(I.cekBagi({ ...aktif, aktif: "true" }, now), "dicabut");
assert.strictEqual(I.cekBagi({ ...aktif, berlakuSampai: now }, now), "kedaluwarsa");
assert.strictEqual(I.cekBagi(aktif, now), "");

const job = { ...aktif, snapshot: { file: [{ nama: "a.pdf", path: "dailyjob/k1/j1/a.pdf", tipe: "application/pdf" }, { nama: "lama.jpg", url: U("dailyjob/k1/j1/lama.jpg") }, { nama: "x", path: "rahasia/x" }] } };
assert.deepStrictEqual(I.sasaran("j", job, 0), { path: "dailyjob/k1/j1/a.pdf", nama: "a.pdf", tipe: "application/pdf" });
assert.strictEqual(I.sasaran("j", job, 1).path, "dailyjob/k1/j1/lama.jpg", "tautan lama: path dari URL");
assert.strictEqual(I.sasaran("j", job, 2), null);
assert.strictEqual(I.sasaran("j", job, 9), null);
assert.strictEqual(I.sasaran("j", job, -1), null);
assert.strictEqual(I.sasaran("b", { ...aktif, pdfPath: "dailyjob/k1/dok/d1/bast.pdf", no: "ISL/BAST/2612/0001" }, 0).nama, "ISL_BAST_2612_0001.pdf");
assert.strictEqual(I.sasaran("b", { ...aktif, pdfUrl: U("dailyjob/k1/dok/d1/b.pdf") }).path, "dailyjob/k1/dok/d1/b.pdf");
assert.strictEqual(I.sasaran("b", { ...aktif, pdfUrl: "https://evil.test/x.pdf" }), null);
assert.ok(I.tokenSah("abcdefghij0123456789_-") && !I.tokenSah("pendek") && !I.tokenSah("a/b".repeat(8)));
console.log("bagi-berkas: semua lolos");
