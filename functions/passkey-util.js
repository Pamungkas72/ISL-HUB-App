// Fungsi murni passkey (dipisah agar bisa diuji tanpa Firebase dan tidak ikut diekspor sebagai fungsi).
const EMAIL_MASTER = "codcodan1@gmail.com"; // sama dengan EMAIL_MASTER di index.js dan isMaster() di firestore.rules
const HOST_BAWAAN = ["system-marketing-bd-isl-2026.web.app", "system-marketing-bd-isl-2026.firebaseapp.com", "localhost"];

/** Origin diizinkan bila hostname ada di daftar bawaan atau env PASSKEY_DOMAIN (dipisah koma); kembalikan { origin, rpID } atau null. */
function originDiizinkan(origin, env = process.env.PASSKEY_DOMAIN) {
  let u; try { u = new URL(String(origin || "")); } catch { return null; }
  const host = u.hostname.toLowerCase(), ekstra = String(env || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (![...HOST_BAWAAN, ...ekstra].includes(host)) return null;
  if (u.protocol !== "https:" && host !== "localhost") return null;
  return { origin: u.origin, rpID: host };
}
/** Hak mengelola passkey akun lain: master (email) atau admin aktif. profil = data pengguna/{uid} atau null. */
const bolehKelolaLain = (email, profil) => String(email || "").toLowerCase() === EMAIL_MASTER || !!(profil && profil.peran === "admin" && profil.status === "aktif");

module.exports = { originDiizinkan, bolehKelolaLain, EMAIL_MASTER };
