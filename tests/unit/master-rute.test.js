// Jalankan: node tests/unit/master-rute.test.js (Google dan Firestore tiruan; fixture kecil)
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, m) { super(m); this.code = code; } }
const toko = new Map(), snap = (p) => ({ exists: toko.has(p), data: () => toko.get(p), get: (f) => (toko.get(p) || {})[f] });
const db = { doc: (p) => ({ p, get: async () => snap(p), set: async (d) => { toko.set(p, d); } }), runTransaction: async () => false };
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { onCall: (o, f) => f || o, HttpsError } : req === "firebase-admin" ? { firestore: Object.assign(() => db, { FieldValue: { increment: (v) => v }, Timestamp: { fromMillis: (ms) => ({ ms }) } }) } : req === "./admin-ns" ? {} : req === "./login-cari" ? { hitungBatas: async () => {} } : asli.call(this, req, ...r); };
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
const opsi = { ambil, wilayah, ferries, tarifTol: [], sekarang: 1000 };
const asalJkt = { lat: -6.2, lng: 106.8, nama: "Jakarta" };
(async () => {
  eq("tanpa kunci: estimasi, tol null", await (async () => { const r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "J2", lat: -7.3, lng: 112.7, pulau: "Jawa" }] }, opsi)).hasil[0]; return [r.sumber, r.tolPerGol, r.penyeberangan, r.jarakKm > 700 && r.jarakKm < 1000, panggilan.length]; })(), ["estimasi", null, [], true, 0]);
  toko.set("pengaturan_server/google", { apiKey: "K" });
  let r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "J2", lat: -7.3, lng: 112.7, pulau: "Jawa" }] }, opsi)).hasil[0];
  eq("satu pulau: 1 ruas Google", [r.sumber, r.jarakKm, r.tolPerGol, r.penyeberangan, panggilan.length], ["google", 100, { I: 10000, II: 15000, III: 15000, IV: 20000, V: 20000 }, [], 1]);
  panggilan = [];
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "S2", lat: -3.3, lng: 104.7, pulau: "Sumatera" }] }, opsi)).hasil[0];
  eq("Jawa-Sumatera: 2 ruas darat, laut tidak dihitung", [r.jarakKm, r.tolPerGol.I, r.penyeberangan, panggilan.length], [200, 20000, ["merak-bakauheni"], 2]);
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
  eq("bukan admin ditolak", await kode(M.hitungJarakMR({ auth: { uid: "u1", token: { email: "a@b.c", auth_time: Date.now() / 1000 } }, data: {} })), "permission-denied");
  // tabel tol: ruas Jakarta(-6.2,106.8) -> Cikampek(-6.4,107.45); ruas di luar koridor/arah tidak ikut
  const tabel = [
    { id: "a", tarif: { I: 1000, II: 1500, III: 1500, IV: 2000, V: 2000 }, latDari: -6.25, lngDari: 106.9, latKe: -6.3, lngKe: 107.1 },
    { id: "b", tarif: { I: 3000, II: 4500, III: 4500, IV: 6000, V: 6000 }, latDari: -6.3, lngDari: 107.1, latKe: -6.4, lngKe: 107.45 },
    { id: "jauh", tarif: { I: 9999, II: 9999, III: 9999, IV: 9999, V: 9999 }, latDari: -7.0, lngDari: 107.0, latKe: -7.2, lngKe: 107.3 },
    { id: "lewat", tarif: { I: 7777, II: 7777, III: 7777, IV: 7777, V: 7777 }, latDari: -6.4, lngDari: 107.45, latKe: -6.5, lngKe: 108.2 },
  ];
  eq("estimasi tabel: hanya ruas di antara asal dan tujuan", M.estimasiTolTabel({ lat: -6.2, lng: 106.8 }, { lat: -6.4, lng: 107.45 }, tabel), { I: 4000, II: 6000, III: 6000, IV: 8000, V: 8000 });
  eq("tabel kosong: null", M.estimasiTolTabel({ lat: 0, lng: 0 }, { lat: 1, lng: 1 }, []), null);
  eq("golongan tipe unit", [M.GOL_TIPE.bv, M.GOL_TIPE.cdd, M.GOL_TIPE.tr, M.GOL_TIPE.te, M.GOL_TIPE.tt], ["I", "II", "III", "IV", "V"]);
  const G = [[-6.25, 106.9], [-6.3, 107.1], [-6.35, 107.3], [-6.4, 107.45]], ruas = (id, kor, km, tarif, ekstra = {}, i = 0) => ({ id, koridor: kor, panjangKm: km, tarif, latDari: G[i][0], lngDari: G[i][1], latKe: G[i + 1][0], lngKe: G[i + 1][1], ...ekstra }); // rantai gerbang searah asal -> tujuan
  const tbN = { ruas: [ruas("p1", "K", 10, { I: 10000, II: 15000, III: 15000, IV: 20000, V: 20000 }), ruas("p2", "K", 30, { I: 40000, II: 60000, III: 60000, IV: 80000, V: 80000 }, {}, 1), ruas("n", "K", 20, null, {}, 2), ruas("lain", "L", 10, { I: 99999, II: 99999, III: 99999, IV: 99999, V: 99999 }, { latDari: -9, latKe: -9.1 })] };
  const inf = {};
  eq("tarif null: rata-rata/km koridor sama x panjang, bulat Rp500; ditandai", [M.estimasiTolTabel({ lat: -6.2, lng: 106.8 }, { lat: -6.4, lng: 107.45 }, tbN, inf), inf.perkiraan], [{ I: 10000 + 40000 + 25000, II: 15000 + 60000 + 37500, III: 15000 + 60000 + 37500, IV: 20000 + 80000 + 50000, V: 20000 + 80000 + 50000 }, ["n"]]);
  { const tb0 = { ruas: tbN.ruas.map((r) => (r.id === "n" ? { ...r, tarif: { I: 0, II: 0, III: 0, IV: 0, V: 0 } } : r)) }, i0 = {}, a = M.estimasiTolTabel({ lat: -6.2, lng: 106.8 }, { lat: -6.4, lng: 107.45 }, tb0, i0), b = M.estimasiTolTabel({ lat: -6.2, lng: 106.8 }, { lat: -6.4, lng: 107.45 }, tbN, {});
    eq("tarif 0 (isi awal Firestore) diperlakukan seperti null", [a, i0.perkiraan.includes("n")], [b, true]); }
  const inf2 = {}, t2 = M.estimasiTolTabel({ lat: -6.2, lng: 106.8 }, { lat: -6.4, lng: 107.45 }, [ruas("s", "K", 5, { I: 7000, II: 7000, III: 7000, IV: 7000, V: 7000 }, { sumber: "perkiraan" })], inf2);
  eq("sumber perkiraan dipakai dan ditandai", [t2.I, inf2.perkiraan], [7000, ["s"]]);
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "N1", lat: -6.41, lng: 107.46, pulau: "Jawa" }] }, { ...opsi, ambil: async () => ({ ok: false, status: 500, json: async () => ({}) }), tarifTol: tbN })).hasil[0];
  eq("hasil membawa tolPerkiraan", [r.tolPerkiraan, r.tolRuasPerkiraan], [true, ["n"]]);
  toko.clear(); toko.set("pengaturan_server/google", { apiKey: "K" });
  const bebas = async (u, o) => ({ ok: true, status: 200, json: async () => ({ routes: [{ distanceMeters: 70000, duration: "60s", travelAdvisory: { tollInfo: {} } }] }) }); // tol tanpa harga IDR
  r = (await M.hitungJarak(db, { asal: asalJkt, armada: ["bv", "tt", "zz"], tujuan: [{ kode: "T1", lat: -6.4, lng: 107.45, pulau: "Jawa" }] }, { ...opsi, ambil: bebas, tarifTol: tabel })).hasil[0];
  eq("tol Google tak tersedia: pakai tabel, per tipe unit", [r.sumber, r.sumberTol, r.tolPerGol.III, r.tolPerArmada], ["google", "tabel", 6000, { bv: 4000, tt: 8000 }]);
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "T2", lat: -6.401, lng: 107.451, pulau: "Jawa" }] }, { ...opsi, ambil: async () => ({ ok: false, status: 500, json: async () => ({}) }), tarifTol: tabel })).hasil[0];
  eq("Google gagal: jarak estimasi, tol tabel", [r.sumber, r.sumberTol, r.tolPerGol.I], ["estimasi", "tabel", 4000]);
  r = (await M.hitungJarak(db, { asal: asalJkt, tujuan: [{ kode: "T3", lat: -6.4, lng: 107.45, pulau: "Jawa" }] }, { ...opsi, ambil: bebas, tarifTol: [] })).hasil[0];
  eq("tanpa tabel dan tanpa tol Google: tol null", [r.tolPerGol, r.sumberTol], [null, null]);
  // data nyata: tol jalur terpendek (gol I, sekali jalan) dari Jakarta Utara
  const W = require("../../public/data/wilayah-kabkota.json"), TT = require("../../public/data/tarif-tol.json"), PY = require("../../public/data/penyeberangan.json");
  const cari = (n) => W.find((x) => x.nama === n), jkt = cari("Kota Administrasi Jakarta Utara") || W.find((x) => /Jakarta Utara/.test(x.nama));
  const tolI = (n) => M.estimasiTolTabel(jkt, cari(n), TT).I, nilai = Object.fromEntries(["Kota Bogor", "Kota Bandung", "Kota Semarang", "Kota Surabaya"].map((n) => [n, tolI(n)]));
  console.log("tol gol I dari Jakarta Utara:", JSON.stringify(nilai));
  eq("tol Bogor 5k-60k (Jagorawi prorata)", nilai["Kota Bogor"] >= 5000 && nilai["Kota Bogor"] <= 60000, true);
  eq("tol Bandung 80k-200k", nilai["Kota Bandung"] >= 80000 && nilai["Kota Bandung"] <= 200000, true);
  eq("tol Semarang < Surabaya", nilai["Kota Semarang"] < nilai["Kota Surabaya"], true);
  eq("tol Surabaya 300k-1,2jt", nilai["Kota Surabaya"] >= 300000 && nilai["Kota Surabaya"] <= 1200000, true);
  // rantai penyeberangan dengan pulau rinci: tidak pernah melewati leg laut diam-diam
  toko.clear();
  const optNyata = { ambil, wilayah: W, ferries: PY, tarifTol: TT, sekarang: 1000 }, hit = async (n) => (await M.hitungJarak(db, { asal: jkt, tujuan: [{ kode: cari(n).kode, lat: 0, lng: 0, pulau: "Jawa" }] }, optNyata)).hasil[0];
  const rr = {}; for (const n of ["Kota Pangkal Pinang", "Kota Batam", "Kabupaten Sumbawa", "Kota Kupang", "Kota Ternate", "Kota Mataram", "Kabupaten Manggarai Barat", "Kota Ambon"]) { const h = await hit(n); rr[n] = [h.penyeberangan, h.jarakKm, h.tolPerGol && h.tolPerGol.I, h.catatan || null]; }
  console.log("rantai:", JSON.stringify(rr));
  eq("Pangkal Pinang: Merak + Tg Kalian", rr["Kota Pangkal Pinang"].slice(0, 1), [["merak-bakauheni", "tanjung-kalian-tanjung-api-api"]]);
  eq("Sumbawa: Merak, Ketapang, Padangbai, Kayangan", rr["Kabupaten Sumbawa"][0], ["ketapang-gilimanuk", "padangbai-lembar", "kayangan-pototano"]);
  eq("Manggarai Barat: sampai Sape-Labuan Bajo", rr["Kabupaten Manggarai Barat"][0].slice(-1), ["sape-labuan-bajo"]);
  eq("Ternate: lewat Bitung-Ternate (Jawa-Sulawesi dulu)", rr["Kota Ternate"][0].slice(-1), ["bitung-ternate"]);
  eq("Ambon: tanpa lintasan, tanpa harga", [rr["Kota Ambon"][1], rr["Kota Ambon"][2], rr["Kota Ambon"][3]], [null, null, "tanpa-lintasan"]);
  eq("Batam dan Kupang: tanpa lintasan (tak ada leg laut diam-diam)", [rr["Kota Batam"][3], rr["Kota Kupang"][3]], ["tanpa-lintasan", "tanpa-lintasan"]);
  r = (await M.hitungJarak(db, { asal: jkt, armada: ["bv"], tujuan: [{ kode: "31.72", lat: 0, lng: 0 }] }, optNyata)).hasil[0];
  eq("kode dikenal: koordinat klien diabaikan", r.jarakKm < 50, true);
  process.exit(gagal ? 1 : 0);
})();
