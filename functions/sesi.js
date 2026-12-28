// Satu pintu pemeriksaan sesi dan master untuk semua callable; sama dengan sesiBerlaku() dan isMaster() di firestore.rules.
const { HttpsError } = require("firebase-functions/v2/https");
const EMAIL_MASTER = "codcodan1@gmail.com", BATAS_SESI_DETIK = 87000; // 24 jam 10 menit

/** Master: penanda klaim `master` (hanya bisa dipasang server) atau email master. Email dilepas setelah pemilik memastikan klaimnya aktif. */
const adalahMaster = (token) => !!token && (token.master === true || String(token.email || "").toLowerCase() === EMAIL_MASTER);
/** Login dengan sesi yang masih berlaku; mengembalikan req.auth. auth_time kosong dianggap kedaluwarsa. */
function wajibSesi(req) {
  const a = req.auth; if (!a || !(Date.now() / 1000 - a.token.auth_time <= BATAS_SESI_DETIK)) throw new HttpsError("unauthenticated", "Masuk dulu.");
  return a;
}
function wajibMaster(req) {
  const a = wajibSesi(req); if (!adalahMaster(a.token)) throw new HttpsError("permission-denied", "Hanya master.");
  return a;
}
module.exports = { EMAIL_MASTER, adalahMaster, wajibSesi, wajibMaster };
