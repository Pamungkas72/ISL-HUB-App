// Jalankan: node tests/unit/login-cari.test.js (Firestore tiruan; batas percobaan cariLogin)
// CI tidak memasang dependensi functions: tiruan modul Firebase secukupnya (pola notif-kuota.test.js)
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { onCall: (o, f) => f || o, HttpsError } : req === "firebase-admin" ? { firestore: Object.assign(() => ({}), { Timestamp: { fromMillis: (ms) => ({ ms }) } }), auth: () => ({}) } : asli.call(this, req, ...r); };
const { hitungBatas, ipDari } = require("../../functions/login-cari.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const simpan = {}, db = { doc: (k) => k, runTransaction: async (fn) => fn({ get: async (k) => ({ exists: k in simpan, data: () => simpan[k] }), set: (k, v) => { simpan[k] = v; } }) };
(async () => {
  const coba = async (k, t) => { try { await hitungBatas(db, k, 3, t); return "ok"; } catch (e) { return e.code; } };
  eq("3 permintaan lolos, ke-4 ditolak", [await coba("a", 1000), await coba("a", 1001), await coba("a", 1002), await coba("a", 1003)], ["ok", "ok", "ok", "resource-exhausted"]);
  eq("kunci lain tidak terpengaruh", await coba("b", 1004), "ok");
  eq("lewat jendela 10 menit, hitungan mulai ulang", await coba("a", 1000 + 10 * 60 * 1000 + 5), "ok");
  eq("dokumen batas memuat hapusPada (Timestamp) untuk TTL", simpan["batas_login/a"].hapusPada.ms === simpan["batas_login/a"].kedaluwarsa, true);
  eq("IP: rawRequest.ip didahulukan dari x-forwarded-for (klien bisa memalsukan yang pertama)", ipDari({ rawRequest: { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" }, ip: "9.9.9.9" } }), "9.9.9.9");
  eq("IP cadangan: entri terakhir x-forwarded-for", ipDari({ rawRequest: { headers: { "x-forwarded-for": "6.6.6.6, 1.2.3.4" } } }), "1.2.3.4");
  eq("IP dari rawRequest.ip", ipDari({ rawRequest: { headers: {}, ip: "9.9.9.9" } }), "9.9.9.9");
  process.exit(gagal ? 1 : 0);
})();
