// Jalankan: node tests/unit/daily-job-rekening.test.mjs
const g = globalThis; g.document = g.document || {}; // ui.js tidak dipakai di sini selain e()
import * as R from "../../public/js/daily-job-rekening.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
eq("id rekening: abaikan CV, huruf, format nomor", [R.idRek("CV Karya Trans", "123-456 7"), R.idRek("karya trans", "1234567")], ["karyatrans_1234567", "karyatrans_1234567"]);
const semua = [{ id: "karyatrans_111", kunciVendor: "karyatrans", bank: "BCA", noRekening: "111", namaPemilik: "A" }, { id: "lain_222", kunciVendor: "lain", noRekening: "222" }];
eq("daftar per vendor", R.daftar(semua, "CV Karya Trans").map((r) => r.id), ["karyatrans_111"]);
eq("rekening baru", [R.rekBaru(semua, "CV Karya Trans", "111"), R.rekBaru(semua, "CV Karya Trans", "999"), R.rekBaru(semua, "CV Karya Trans", "")], [false, true, false]);
eq("dokumen", (({ kunciVendor, vendor, bank, noRekening }) => [kunciVendor, vendor, bank, noRekening])(R.dokumen("kt", " CV Karya Trans ", { bank: "BCA", noRekening: " 222 ", namaPemilik: "B" }, "u1")), ["karyatrans", "CV Karya Trans", "BCA", "222"]);
const h = R.htmlRekening(semua, "CV Karya Trans", null); eq("html: ada pilihan terdaftar dan tiga isian", [h.includes('id="djp-rek"'), h.includes('id="djp-bank"'), h.includes('id="djp-norek"'), h.includes('id="djp-nama"'), R.htmlRekening([], "X", null).includes('id="djp-rek"')], [true, true, true, true, false]);
process.exit(gagal ? 1 : 0);
