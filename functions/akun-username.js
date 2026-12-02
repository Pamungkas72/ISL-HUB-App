// Ganti username akun: kunci login dj_login/u_<username> dipindah dan daftar alias akun diperbarui (dipakai ubahAkun).
const { HttpsError } = require("firebase-functions/v2/https");
const U = require("./dailyjob-akun-util");

/** Ganti username satu akun; kunci lama dihapus, kunci baru dipesan (unik di pengguna dan dj_login). Mengembalikan username baku ("" = dihapus). */
async function gantiUsername(db, F, { uid, lama, baru, email, alias }) {
  const u = U.normalUsername(baru); if (u === (lama || "")) return u;
  if (u && !U.usernameValid(u)) throw new HttpsError("invalid-argument", "Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, strip. Tidak boleh hanya angka.");
  const kLama = lama ? `u_${lama}` : "", kBaru = u ? `u_${u}` : "", milik = alias || [];
  if (u) {
    const pakai = (await db.collection("pengguna").where("username", "==", u).get()).docs.some((x) => x.id !== uid);
    if (pakai) throw new HttpsError("already-exists", "Username sudah dipakai.");
    await db.runTransaction(async (t) => {
      const s = await t.get(db.doc(`dj_login/${kBaru}`));
      if (U.kunciBentrok([kBaru], [s.exists], milik)) throw new HttpsError("already-exists", "Username sudah dipakai.");
      t.set(db.doc(`dj_login/${kBaru}`), { email }); // publik: hanya email
    });
  }
  if (kLama) await db.doc(`dj_login/${kLama}`).delete().catch(() => {});
  const aliasBaru = [...milik.filter((k) => k !== kLama), ...(kBaru && !milik.includes(kBaru) ? [kBaru] : [])];
  await db.doc(`pengguna/${uid}`).update({ username: u || F.delete(), alias: aliasBaru });
  return u;
}
module.exports = { gantiUsername };
