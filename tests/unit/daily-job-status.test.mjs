// Jalankan: node tests/unit/daily-job-status.test.mjs
import * as S from "../../public/js/daily-job-status.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const J = (rinci = {}, o = {}) => ({ status: "proses", rinci: { vendor: "X", ...rinci }, ...o });
eq("belum jalan dan di lapangan: Dikirim", [S.otomatis(J(), "belum"), S.otomatis(J(), "jalan")], ["dikirim", "dikirim"]);
eq("terkirim tanpa resi: Diterima; dengan resi: Menunggu POD", [S.otomatis(J(), "pod"), S.otomatis(J({ podKirim: { resi: "R" } }), "pod")], ["diterima", "pod"]);
eq("cash resi ada belum bayar: Menunggu POD; POD kembali belum bayar: Menunggu bayar", [S.otomatis(J({ podKirim: { resi: "R" } }), "bayar"), S.otomatis(J({ pod: "kembali" }), "bayar")], ["pod", "bayar"]);
eq("selesai, tertunda, batal", [S.otomatis(J(), "selesai"), S.otomatis(J({}, { status: "tunggu" }), "jalan"), S.otomatis(J({}, { status: "batal" }), "jalan")], ["selesai", "tunggu", "batal"]);
eq("koreksi manual menimpa, kecuali selesai/batal/tertunda", [S.status(J({ statusManual: "diterima" }), "jalan"), S.status(J({ statusManual: "diterima" }, { status: "tunggu" }), "jalan"), S.status(J({ statusManual: "pod" }), "selesai")], ["diterima", "tunggu", "selesai"]);
eq("form: nilai dan simpan", [S.nilaiForm(J()), S.nilaiForm(J({ statusManual: "pod" })), S.nilaiForm(J({}, { status: "batal" })), S.dariForm(""), S.dariForm("diterima"), S.dariForm("tunggu")], ["", "pod", "batal", { status: "proses", statusManual: null }, { status: "proses", statusManual: "diterima" }, { status: "tunggu", statusManual: null }]);
process.exit(gagal ? 1 : 0);
