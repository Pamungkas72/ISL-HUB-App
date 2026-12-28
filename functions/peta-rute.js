// Citra peta rute (Google Static Maps) untuk PDF Rincian Uang Jalan. Kunci hanya di server; citra JPEG di-cache 30 hari (cache_peta, di bawah batas 1 MiB dokumen).
const { HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const crypto = require("crypto");
const { hitungBatas } = require("./login-cari");
const { bolehKelola, kunciBerkuota, bungkus, hitungRute, asalTujuan, galatKunci } = require("./hitung-rute");

const URL_PETA = "https://maps.googleapis.com/maps/api/staticmap", CACHE_MS = 30 * 24 * 3600 * 1000, HAPUS_MS = 90 * 24 * 3600 * 1000, BATAS_JAM = 120, MAKS_POLY = 4000, MAKS_B64 = 900000;

/** Decode polyline Google (presisi 1e5) -> [[lat,lng],...]. */
function decode(s) {
  const o = []; let i = 0, la = 0, lo = 0;
  const baca = () => { let h = 0, g = 0, b; do { b = s.charCodeAt(i++) - 63; h |= (b & 31) << g; g += 5; } while (b >= 32 && i <= s.length); return h & 1 ? ~(h >> 1) : h >> 1; };
  while (i < s.length) { la += baca(); lo += baca(); o.push([la / 1e5, lo / 1e5]); }
  return o;
}
/** Encode titik -> polyline Google. */
function encode(t) {
  let la = 0, lo = 0, r = "";
  const tulis = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { r += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } r += String.fromCharCode(v + 63); };
  t.forEach(([a, b]) => { const A = Math.round(a * 1e5), B = Math.round(b * 1e5); tulis(A - la); tulis(B - lo); la = A; lo = B; });
  return r;
}
/** Polyline terlalu panjang untuk URL: kurangi titik merata (ujung tetap) sampai muat. */
function sederhanakan(poly) {
  let t = decode(poly), p = poly;
  while (p.length > MAKS_POLY && t.length > 20) { const n = Math.floor(t.length * 0.7); t = Array.from({ length: n }, (_, k) => t[Math.round((k * (t.length - 1)) / (n - 1))]); p = encode(t); }
  return { poly: p, titik: t };
}
const kunciPeta = (p) => crypto.createHash("sha256").update(`jpg|${p}`).digest("hex").slice(0, 40);
const galatPeta = (status, msg) => {
  if (status === 403) return /key.*(invalid|not valid)/i.test(msg) ? galatKunci(status, msg) : new HttpsError("failed-precondition", "Maps Static API belum diaktifkan di Google Cloud.");
  return galatKunci(status, msg) || new HttpsError("unavailable", "Peta rute belum bisa diambil dari Google. Coba lagi sebentar lagi.");
};

/** Inti: cache dulu, lalu Static Maps. Mengembalikan { gambar (base64 JPEG), cache }. */
async function ambilPeta(db, polyline, { sekarang = Date.now(), ambil = fetch } = {}) {
  const { poly, titik } = sederhanakan(polyline); if (titik.length < 2) throw new HttpsError("invalid-argument", "Jalur rute kosong.");
  const ck = kunciPeta(poly), ref = db.doc(`cache_peta/${ck}`), c = await ref.get();
  if (c.exists && c.get("kedaluwarsa") > sekarang) return { gambar: c.get("gambar"), cache: true };
  const apiKey = await kunciBerkuota(db, sekarang), a = titik[0], b = titik[titik.length - 1], q = new URLSearchParams();
  q.set("size", "640x420"); q.set("scale", "2"); q.set("format", "jpg"); q.set("language", "id"); q.set("maptype", "roadmap");
  q.append("path", `color:0x1a73e8ff|weight:6|enc:${poly}`); q.append("markers", `color:green|label:A|${a[0].toFixed(5)},${a[1].toFixed(5)}`); q.append("markers", `color:red|label:B|${b[0].toFixed(5)},${b[1].toFixed(5)}`); q.set("key", apiKey);
  let res;
  try { res = await ambil(`${URL_PETA}?${q}`); } catch (er) { console.error(er); throw new HttpsError("unavailable", "Google Maps tidak bisa dihubungi. Coba lagi sebentar lagi."); }
  if (!res.ok) { const msg = await res.text().catch(() => ""); console.error("Google Static Maps", res.status, String(msg).slice(0, 200)); throw galatPeta(res.status, String(msg)); }
  const gambar = Buffer.from(await res.arrayBuffer()).toString("base64");
  if (gambar.length < MAKS_B64) await ref.set({ gambar, kedaluwarsa: sekarang + CACHE_MS, hapusPada: admin.firestore.Timestamp.fromMillis(sekarang + HAPUS_MS) });
  return { gambar, cache: false };
}

// Masukan: { polyline, jarakKm? } atau { asal, tujuan, asalLL?, tujuanLL? } (rute dihitung lewat hitungRute + cache_rute).
const petaRuteUJ = bungkus(async (req) => {
  const db = admin.firestore(); await bolehKelola(req, db);
  const d = req.data || {}; let poly = typeof d.polyline === "string" ? d.polyline.slice(0, 200000) : "", jarakKm = Number(d.jarakKm) > 0 ? Number(d.jarakKm) : null;
  await hitungBatas(db, `peta_${req.auth.uid}`, BATAS_JAM, Date.now(), 3600 * 1000);
  if (!poly) { const [a, t, la, lt] = asalTujuan(d), h = await hitungRute(db, a, t, { asalLL: la, tujuanLL: lt }); poly = h.polyline; jarakKm = h.jarakKm; }
  if (!poly) throw new HttpsError("not-found", "Jalur rute tidak tersedia.");
  const { gambar } = await ambilPeta(db, poly);
  return { gambar, tipe: "image/jpeg", jarakKm };
});

module.exports = { petaRuteUJ, ambilPeta, decode, encode, sederhanakan };
