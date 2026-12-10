// Uji cermin kop dokumen (functions/dok-kop.js): hanya kop, cap, logo yang dicerminkan; TTD dan tarif tidak.
const assert = require("assert");
const { cerminKop } = require("../../functions/dok-kop-inti");
const h = cerminKop({ kop: { tagline: "T" }, aset: { ttd: "data:image/png;base64,AAA", cap: "data:image/png;base64,BBB", logo: "javascript:x" }, tarifMin: { a: 1 } });
assert.deepStrictEqual(h, { kop: { tagline: "T" }, cap: "data:image/png;base64,BBB", logo: null });
assert.deepStrictEqual(cerminKop(null), { kop: {}, cap: null, logo: null });
console.log("ok dok-kop");
