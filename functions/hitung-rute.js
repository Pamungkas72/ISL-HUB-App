// Jarak dan tol rute untuk Kalkulator Uang Jalan lewat Google Routes API. Kunci API hanya di server (pengaturan_server/google); hasil di-cache 30 hari (cache_rute).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const crypto = require("crypto");
const { hitungBatas } = require("./login-cari");

const { adalahMaster, wajibSesi, wajibMaster } = require("./sesi");
const URL_ROUTES = "https://routes.googleapis.com/directions/v2:computeRoutes";
const MASK = "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.travelAdvisory.tollInfo,routes.legs.travelAdvisory.tollInfo";
const CACHE_MS = 30 * 24 * 3600 * 1000, BATAS_JAM = 60, JAM_MS = 3600 * 1000, PLAFON_HARIAN = 2000;
const norm = (t) => String(t || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 200);
const kunciCache = (a, t) => crypto.createHash("sha256").update(`${norm(a)}|${norm(t)}`).digest("hex").slice(0, 40);

/** Jumlah tarif tol IDR dari satu tollInfo; null bila tidak ada atau tanpa harga rupiah. */
function tolDari(info) {
  const h = info && Array.isArray(info.estimatedPrice) ? info.estimatedPrice.filter((x) => x && x.currencyCode === "IDR") : [];
  return h.length ? Math.round(h.reduce((a, x) => a + Number(x.units || 0) + Number(x.nanos || 0) / 1e9, 0)) : null;
}
/** Rute pertama respons Google -> { jarakKm (sekali jalan), durasiMenit, tolGol1, polyline }. */
function ringkasRute(r) {
  const rute = r && r.routes && r.routes[0];
  if (!rute || !(rute.distanceMeters > 0)) throw new HttpsError("not-found", "Google tidak menemukan rute untuk asal dan tujuan ini. Periksa penulisan lokasi.");
  // tanpa tollInfo sama sekali = rute bebas tol (0); tollInfo tanpa harga IDR = tarif tidak diketahui (null)
  const t0 = rute.travelAdvisory && rute.travelAdvisory.tollInfo, tl = (rute.legs || []).map((x) => x.travelAdvisory && x.travelAdvisory.tollInfo).filter(Boolean);
  let tol = tolDari(t0);
  if (tol === null) { const l = tl.map(tolDari).filter((x) => x !== null); if (l.length) tol = l.reduce((a, b) => a + b, 0); else if (!t0 && !tl.length) tol = 0; }
  return { jarakKm: Math.round(rute.distanceMeters / 100) / 10, durasiMenit: Math.round(parseInt(String(rute.duration || "0"), 10) / 60), tolGol1: tol, polyline: (rute.polyline && rute.polyline.encodedPolyline) || "", sumber: "google" };
}
const ll = (v) => (v && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)) && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 ? { lat: Number(v.lat), lng: Number(v.lng) } : null);
const titik = (t, p) => (p ? `ll:${p.lat.toFixed(4)},${p.lng.toFixed(4)}` : t);
/** Asal/tujuan: teks (atau "Asal → Tujuan" di asal) dan/atau koordinat asalLL/tujuanLL {lat,lng} dari pin. Mengembalikan [asal, tujuan, asalLL, tujuanLL]. */
function asalTujuan(d) {
  d = d || {}; let a = String(d.asal || "").trim(), t = String(d.tujuan || "").trim(); const la = ll(d.asalLL), lt = ll(d.tujuanLL);
  if (a && !t && !lt) { const m = a.split(/\s*(?:→|->)\s*/); a = (m[0] || "").trim(); t = m.slice(1).join(" ").trim(); }
  if ((!a && !la) || (!t && !lt)) throw new HttpsError("invalid-argument", "Isi asal dan tujuan rute.");
  return [a.slice(0, 200), t.slice(0, 200), la, lt];
}
async function bolehKelola(req, db) {
  const a = wajibSesi(req);
  if (adalahMaster(a.token)) return;
  const p = await db.doc(`pengguna/${a.uid}`).get();
  if (!(p.get("peran") === "admin" && p.get("status") === "aktif") || (p.get("akses") || {}).mr === 0) throw new HttpsError("permission-denied", "Hanya master dan admin.");
}

/** Galat HTTP dari Google (Routes/Geocoding) -> HttpsError ramah; null bila bukan salah satu kasus ini. */
function galatKunci(status, msg = "", detail = []) {
  const ditolak = (Array.isArray(detail) ? detail : []).some((d) => d && d.reason === "API_KEY_INVALID") || /API key not valid|key.*invalid|invalid.*key/i.test(msg);
  if (ditolak) return new HttpsError("failed-precondition", "Kunci Google Maps ditolak. Periksa kunci di Pengaturan.");
  if (status === 403) return new HttpsError("failed-precondition", "Routes API/Geocoding API belum diaktifkan di Google Cloud.");
  if (status === 429) return new HttpsError("resource-exhausted", "Batas permintaan Google tercapai. Coba lagi nanti.");
  return null;
}

/** Kunci Google dari pengaturan_server/google; galat ramah bila kosong. */
async function bacaKunci(db) {
  const k = await db.doc("pengaturan_server/google").get(), apiKey = String((k.exists && k.get("apiKey")) || "").trim();
  if (!apiKey) throw new HttpsError("failed-precondition", "Kunci Google Maps belum diisi di Pengaturan");
  return apiKey;
}

/** Kunci untuk satu panggilan berbayar: dihitung ke plafon harian (hari WIB) semua akun, supaya akun yang dibajak tidak menghabiskan saldo Google. */
async function kunciBerkuota(db, sekarang = Date.now()) {
  const apiKey = await bacaKunci(db), ref = db.doc(`batas_login/gmaps_semua_${new Date(sekarang + 7 * JAM_MS).toISOString().slice(0, 10)}`), s = await ref.get();
  if (s.exists && Number(s.get("n")) >= PLAFON_HARIAN) throw new HttpsError("resource-exhausted", "Batas harian Google Maps tercapai. Coba lagi besok.");
  // Penambahan atomik, bukan transaksi: Master Rute memanggil paralel dan transaksi pada satu dokumen saling menunggu. Kelebihan beberapa panggilan bisa diterima.
  await ref.set({ n: admin.firestore.FieldValue.increment(1), hapusPada: admin.firestore.Timestamp.fromMillis(sekarang + 48 * JAM_MS) }, { merge: true });
  return apiKey;
}

/** Inti: cache dulu, lalu Google. `lewatCache` (uji kunci) selalu ke Google dan tidak menyimpan cache. */
async function hitungRute(db, asal, tujuan, { asalLL = null, tujuanLL = null, sekarang = Date.now(), ambil = fetch, lewatCache = false } = {}) {
  const ck = kunciCache(titik(asal, asalLL), titik(tujuan, tujuanLL)), ref = db.doc(`cache_rute/${ck}`), c = lewatCache ? { exists: false } : await ref.get();
  if (c.exists && c.get("kedaluwarsa") > sekarang) return { ...c.get("hasil"), cache: true };
  const apiKey = await kunciBerkuota(db, sekarang);
  let res;
  try {
    res = await ambil(URL_ROUTES, { method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": MASK },
      body: JSON.stringify({ origin: asalLL ? { location: { latLng: { latitude: asalLL.lat, longitude: asalLL.lng } } } : { address: asal }, destination: tujuanLL ? { location: { latLng: { latitude: tujuanLL.lat, longitude: tujuanLL.lng } } } : { address: tujuan }, travelMode: "DRIVE", extraComputations: ["TOLLS"], routeModifiers: { vehicleInfo: { emissionType: "DIESEL" } }, languageCode: "id-ID", regionCode: "ID" }) });
  } catch (er) { console.error(er); throw new HttpsError("unavailable", "Google Maps tidak bisa dihubungi. Coba lagi sebentar lagi."); }
  if (!res.ok) {
    const j = await res.json().catch(() => ({})), msg = (j.error && j.error.message) || "";
    console.error("Google Routes", res.status, msg);
    const gk = galatKunci(res.status, msg, j.error && j.error.details); if (gk) throw gk;
    if (res.status === 400 || res.status === 404) throw new HttpsError("not-found", "Google tidak menemukan rute untuk asal dan tujuan ini. Periksa penulisan lokasi.");
    if (res.status === 401) throw new HttpsError("failed-precondition", "Kunci Google Maps ditolak. Periksa kunci di Pengaturan.");
    throw new HttpsError("unavailable", "Google Maps sedang bermasalah. Coba lagi sebentar lagi.");
  }
  const hasil = ringkasRute(await res.json());
  if (!lewatCache) await ref.set({ hasil, kedaluwarsa: sekarang + CACHE_MS, hapusPada: admin.firestore.Timestamp.fromMillis(sekarang + CACHE_MS), asal: norm(titik(asal, asalLL)), tujuan: norm(titik(tujuan, tujuanLL)) });
  return { ...hasil, cache: false };
}

const bungkus = (fn, opsi = {}) => onCall({ region: "asia-southeast2", ...opsi }, async (req) => { try { return await fn(req); } catch (er) { if (er instanceof HttpsError) throw er; console.error("hitung-rute", er && er.code, er && er.message); throw new HttpsError("internal", "Layanan rute sedang bermasalah. Coba lagi."); } });

const hitungRuteUJ = bungkus(async (req) => {
  const db = admin.firestore(); await bolehKelola(req, db);
  const [asal, tujuan, asalLL, tujuanLL] = asalTujuan(req.data);
  await hitungBatas(db, `rute_${req.auth.uid}`, BATAS_JAM, Date.now(), JAM_MS);
  return hitungRute(db, asal, tujuan, { asalLL, tujuanLL });
});
// Master menguji kunci: rute tetap Cikarang -> Tanjung Priok, selalu langsung ke Google (tanpa cache).
const ujiKunciGoogle = bungkus(async (req) => {
  const db = admin.firestore(); wajibMaster(req);
  await hitungBatas(db, `rute_${req.auth.uid}`, BATAS_JAM, Date.now(), JAM_MS);
  const h = await hitungRute(db, "Cikarang, Bekasi", "Pelabuhan Tanjung Priok, Jakarta", { lewatCache: true });
  return { ...h, petaAktif: await petaStatikAktif(db) };
});
/** Peta kecil 1x1 untuk memastikan Maps Static API aktif; true/false (null bila tak bisa dipastikan). */
async function petaStatikAktif(db) {
  try { const k = await bacaKunci(db), r = await fetch(`https://maps.googleapis.com/maps/api/staticmap?center=-6.1,106.8&zoom=1&size=1x1&key=${encodeURIComponent(k)}`); return r.ok ? true : r.status === 403 ? false : null; } catch (er) { console.error(er); return null; }
}
// Status kunci tanpa pernah mengirim kuncinya ke klien.
const statusKunciGoogle = bungkus(async (req) => {
  wajibMaster(req);
  const s = await admin.firestore().doc("pengaturan_server/google").get(), t = s.exists ? s.get("diubahPada") : null;
  return { ada: !!(s.exists && String(s.get("apiKey") || "").trim()), diubahOleh: (s.exists && s.get("diubahOleh")) || null, diubahPada: t && typeof t.toDate === "function" ? t.toDate().toISOString() : null };
});

module.exports = { galatKunci, bungkus, bolehKelola, bacaKunci, kunciBerkuota, hitungRuteUJ, ujiKunciGoogle, statusKunciGoogle, hitungRute, ringkasRute, tolDari, asalTujuan, kunciCache };
