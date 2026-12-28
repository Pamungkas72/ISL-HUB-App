// Geocoding Google untuk titik peta Lokasi dan pin rute: alamat -> {lat,lng,alamatFormat}, atau {lat,lng} -> {alamatFormat, kawasan}. Kunci sama dengan hitungRuteUJ; cache 90 hari (cache_geocode).
const { HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const crypto = require("crypto");
const { hitungBatas } = require("./login-cari");
const { bungkus, bolehKelola, kunciBerkuota, galatKunci } = require("./hitung-rute");

const URL_GEO = "https://maps.googleapis.com/maps/api/geocode/json", CACHE_MS = 90 * 24 * 3600 * 1000, BATAS_JAM = 120, JAM_MS = 3600 * 1000;
const norm = (t) => String(t || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 300);
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 40);
const lokal = (r) => { const k = (r.address_components || []).filter((c) => (c.types || []).some((t) => ["administrative_area_level_3", "administrative_area_level_2", "locality", "sublocality_level_1"].includes(t))).map((c) => c.long_name); return [...new Set(k)].slice(0, 2).join(", "); };

/** Satu permintaan: { alamat } atau { lat, lng }. Hasil di-cache per kunci yang dinormalisasi (koordinat dibulatkan 5 desimal ~1 m). */
async function geocode(db, d, { sekarang = Date.now(), ambil = fetch } = {}) {
  const balik = !!d && (d.lat !== undefined || d.lng !== undefined), lat = Number(d && d.lat), lng = Number(d && d.lng), alamat = String((d && d.alamat) || "").trim().slice(0, 300);
  if (balik ? !(d.lat !== null && d.lng !== null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) : !alamat) throw new HttpsError("invalid-argument", balik ? "Koordinat tidak valid." : "Isi alamat dulu.");
  const kunciC = balik ? `ll:${lat.toFixed(5)},${lng.toFixed(5)}` : `a:${norm(alamat)}`, ref = db.doc(`cache_geocode/${hash(kunciC)}`), c = await ref.get();
  if (c.exists && c.get("kedaluwarsa") > sekarang) return { ...c.get("hasil"), cache: true };
  const apiKey = await kunciBerkuota(db, sekarang), q = new URLSearchParams(balik ? { latlng: `${lat},${lng}` } : { address: alamat, region: "id" });
  q.set("language", "id"); if (balik) q.set("region", "id"); q.set("key", apiKey);
  let res, j;
  try { res = await ambil(`${URL_GEO}?${q}`); j = await res.json(); } catch (er) { console.error(er); throw new HttpsError("unavailable", "Google Maps tidak bisa dihubungi. Coba lagi sebentar lagi."); }
  if (j.status === "ZERO_RESULTS") throw new HttpsError("not-found", balik ? "Google tidak menemukan alamat untuk titik ini." : "Google tidak menemukan titik untuk alamat ini. Lengkapi alamat (jalan, kota) atau geser pin manual.");
  if (j.status === "OVER_QUERY_LIMIT" || res.status === 429) throw galatKunci(429);
  if (j.status === "REQUEST_DENIED") { console.error("Geocoding", j.status, j.error_message); throw galatKunci(403, j.error_message); }
  if (j.status !== "OK" || !j.results || !j.results[0]) { console.error("Geocoding", j.status); throw new HttpsError("unavailable", "Google Maps sedang bermasalah. Coba lagi sebentar lagi."); }
  const r = j.results[0], loc = r.geometry && r.geometry.location, hasil = balik ? { alamatFormat: r.formatted_address, kawasan: lokal(r) } : { lat: loc.lat, lng: loc.lng, alamatFormat: r.formatted_address };
  await ref.set({ hasil, kedaluwarsa: sekarang + CACHE_MS, hapusPada: admin.firestore.Timestamp.fromMillis(sekarang + CACHE_MS) });
  return { ...hasil, cache: false };
}

const geocodeAlamat = bungkus(async (req) => {
  const db = admin.firestore(); await bolehKelola(req, db);
  await hitungBatas(db, `geo_${req.auth.uid}`, BATAS_JAM, Date.now(), JAM_MS);
  return geocode(db, req.data);
});
module.exports = { geocodeAlamat, geocode };
