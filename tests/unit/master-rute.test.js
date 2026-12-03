// Jalankan: node tests/unit/master-rute.test.js (Google dan Firestore tiruan; fixture kecil)
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, m) { super(m); this.code = code; } }
const toko = new Map(), snap = (p) => ({ exists: toko.has(p), data: () => toko.get(p), get: (f) => (toko.get(p) || {})[f] });
const db = { doc: (p) => ({ p, get: async () => snap(p), set: async (d) => { toko.set(p, d); } }), runTransaction: async () => false };
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { onCall: (o, f) => f || o, HttpsError } : req === "firebase-admin" ? { firestore: Object.assign(() => db, { Timestamp: { fromMillis: (ms) => ({ ms }) } }) } : req === "./admin-ns" ? {} : req === "./login-cari" ? { hitungBatas: async () => {} } : asli.call(this, req, ...r); };
const M = require("../../functions/master-rute.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const kode = async (p) => { try { await p; return "ok"; } catch (e) { return e.code; } };
const wilayah = [
  { kode: "J1", pulau: "Jawa", lat: -6.2, lng: 106.8 }, { kode: "J2", pulau: "Jawa", lat: -7.3, lng: 112.7 }, { kode: "J3", pulau: "Jawa", lat: -6.1, lng: 106.15 }, { kode: "J4", pulau: "Jawa", lat: -8.2, lng: 114.35 },
  { kode: "S1", pulau: "Sumatera", lat: -5.9, lng: 105.7 }, { kode: "S2", pulau: "Sumatera", lat: -3.3, lng: 104.7 },
  { kode: "B1", pulau: "Bali", lat: -8.2, lng: 114.5 }, { kode: "B2", pulau: "Bali", lat: -8.65, lng: 115.2 },
];
const ferries = [
  { id: "merak-bakauheni", latAsal: -5.93, lngAsal: 106.01, latTujuan: -5.865, lngTujuan: 105.742 },
  { id: "ketapang-gilimanuk", latAsal: -8.145, lngAsal: 114.405, latTujuan: -8.165, lngTujuan: 114.438 },
];
const jawab = (m, tol) => ({ ok: true, status: 200, json: async () => ({ routes: [{ distanceMeters: m, duration: "60s", ...(tol ? { travelAdvisory: { tollInfo: { estimatedPrice: [{ currencyCode: "IDR", units: String(tol) }] } } } : {}) }] }) });
let panggilan = [];
const ambil = async (u, o) => { panggilan.push(JSON.parse(o.body)); return jawab(100000, 10000); }; // 100 km, tol 10.000 per ruas
const opsi = { ambil, wilayah, ferries, sekarang: 1000 };
const asalJkt = { lat: -6.2, lng: 106.8, nama: "Jakarta" };
(async () => {
  eq("tanpa kunci: estimasi, tol null", await (async () => { const r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "J2", lat: -7.3, lng: 112.7, pulau: "Jawa" }] }, opsi)).hasil[0]; return [r.sumber, r.tolPerGol, r.penyeberangan, r.jarakKm > 700 && r.jarakKm < 1000, panggilan.length]; })(), ["estimasi", null, [], true, 0]);
  toko.set("pengaturan_server/google", { apiKey: "K" });
  let r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "J2", lat: -7.3, lng: 112.7, pulau: "Jawa" }] }, opsi)).hasil[0];
  eq("satu pulau: 1 ruas Google", [r.sumber, r.jarakKm, r.tolPerGol, r.penyeberangan, panggilan.length], ["google", 100, { 1: 10000, 2: 15000, 3: 20000 }, [], 1]);
  panggilan = [];
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "S2", lat: -3.3, lng: 104.7, pulau: "Sumatera" }] }, opsi)).hasil[0];
  eq("Jawa-Sumatera: 2 ruas darat, laut tidak dihitung", [r.jarakKm, r.tolPerGol[1], r.penyeberangan, panggilan.length], [200, 20000, ["merak-bakauheni"], 2]);
  eq("ruas: asal->Merak, Bakauheni->tujuan", [panggilan[0].destination.location.latLng, panggilan[1].origin.location.latLng], [{ latitude: -5.93, longitude: 106.01 }, { latitude: -5.865, longitude: 105.742 }]);
  panggilan = [];
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "B2", lat: -8.65, lng: 115.2, pulau: "Bali" }] }, opsi)).hasil[0];
  eq("Jawa-Bali: Ketapang-Gilimanuk", [r.penyeberangan, r.jarakKm, panggilan.length], [["ketapang-gilimanuk"], 200, 2]);
  const n = panggilan.length;
  r = (await M.hitungJarak(db, { asal: { ...asalJkt, lat: -6.2004 }, tujuan: [{ kode: "B2", lat: -8.65, lng: 115.2, pulau: "Bali" }] }, opsi)).hasil[0];
  eq("cache mr_jarak (asal dibulatkan 3 desimal)", [r.cache, panggilan.length === n], [true, true]);
  eq("Google gagal: estimasi", (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "X", lat: -7, lng: 110, pulau: "Jawa" }] }, { ...opsi, ambil: async () => ({ ok: false, status: 500, json: async () => ({}) }) })).hasil[0].sumber, "estimasi");
  eq("lebih dari 50 tujuan ditolak", await kode(M.hitungJarak(db, { asal: asalJkt, tujuan: Array.from({ length: 51 }, (_, i) => ({ kode: "k" + i, lat: 1, lng: 1 })) }, opsi)), "invalid-argument");
  eq("tanpa login ditolak", await kode(M.hitungJarakMR({ data: {} })), "unauthenticated");
  toko.set("pengguna/u1", { peran: "sales", status: "aktif" });
  eq("bukan admin ditolak", await kode(M.hitungJarakMR({ auth: { uid: "u1", token: { email: "a@b.c" } }, data: {} })), "permission-denied");
  process.exit(gagal ? 1 : 0);
})();
