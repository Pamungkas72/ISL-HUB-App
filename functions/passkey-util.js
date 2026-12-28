// Fungsi murni passkey (dipisah agar bisa diuji tanpa Firebase dan tidak ikut diekspor sebagai fungsi).
const { EMAIL_MASTER, adalahMaster } = require("./sesi");
const HOST_BAWAAN = ["system-marketing-bd-isl-2026.web.app", "system-marketing-bd-isl-2026.firebaseapp.com", "localhost"];

/** Origin diizinkan bila hostname ada di daftar bawaan atau env PASSKEY_DOMAIN (dipisah koma); kembalikan { origin, rpID } atau null. */
function originDiizinkan(origin, env = process.env.PASSKEY_DOMAIN) {
  let u; try { u = new URL(String(origin || "")); } catch { return null; }
  const host = u.hostname.toLowerCase(), ekstra = String(env || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (![...HOST_BAWAAN, ...ekstra].includes(host)) return null;
  if (u.protocol !== "https:" && host !== "localhost") return null;
  return { origin: u.origin, rpID: host };
}
/** Hak mengelola passkey akun lain: master, atau admin aktif untuk akun yang bukan master/admin. profil dan sasaran = data pengguna/{uid} atau null (akun tanpa profil hanya diurus master). */
const bolehKelolaLain = (token, profil, sasaran) => adalahMaster(token) || !!(profil && profil.peran === "admin" && profil.status === "aktif"
  && sasaran && !["master", "admin"].includes(sasaran.peran) && String(sasaran.email || "").toLowerCase() !== EMAIL_MASTER);

module.exports = { originDiizinkan, bolehKelolaLain, EMAIL_MASTER };
