// Username akun saat daftar dan di Pengaturan: turunan dari email, cek ketersediaan (publik, dibatasi), dan atur username sendiri.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const U = require("./dailyjob-akun-util");
const { gantiUsername } = require("./akun-username");
const { hitungBatas, ipDari } = require("./login-cari");
const crypto = require("crypto");
const EMAIL_MASTER = "codcodan1@gmail.com", NAMA_MASTER = "Ega Mulya Pamungkas", BATAS_HARIAN = 3000; // sama dengan index.js dan nama-akun.js

/** Username otomatis dari bagian email sebelum "@": huruf kecil, karakter tak valid jadi titik, titik beruntun diringkas, maks 30, min 3. */
function turunkanUsername(email) {
  let s = U.normalUsername(String(email || "").split("@")[0]).replace(/[^a-z0-9._-]/g, ".").replace(/\.{2,}/g, ".").replace(/^[._-]+|[._-]+$/g, "").slice(0, 30).replace(/[._-]+$/, "");
  if (!s) s = "user";
  if (/^[0-9.-]+$/.test(s)) s = ("u" + s).slice(0, 30); // hanya angka dibaca sebagai nomor telepon saat login (kunciLogin)
  while (s.length < 3) s += "0";
  return s;
}
/** Dasar + angka 2,3,... sampai `ada` (async) menyatakan bebas; hasil tetap maks 30 karakter. */
async function cariBebas(dasar, ada) {
  for (let n = 1; n < 1000; n++) {
    const akhiran = n === 1 ? "" : String(n), c = dasar.slice(0, 30 - akhiran.length) + akhiran;
    if (!(await ada(c))) return c;
  }
  throw new HttpsError("resource-exhausted", "Username otomatis gagal dibuat. Isi username sendiri.");
}
/** Username terpakai akun lain bila ada di pengguna.username atau kunci dj_login u_<username> (kecuali milik uid ini). */
const terpakai = (db, uid) => async (u) => {
  const [p, k] = await Promise.all([db.collection("pengguna").where("username", "==", u).get(), db.doc(`dj_login/u_${u}`).get()]);
  return p.docs.some((x) => x.id !== uid) || (k.exists && !(await milikUid(db, uid, u)));
};
const milikUid = async (db, uid, u) => { if (!uid) return false; const s = await db.doc(`pengguna/${uid}`).get(); return s.exists && (s.get("alias") || []).includes(`u_${u}`); };

// Sebelum daftar (belum login): cek username. Hanya {tersedia, saran}; dibatasi per IP.
const cekUsernameDaftar = onCall({ region: "asia-southeast2" }, async (req) => {
  const u = U.normalUsername(req.data && req.data.username), db = admin.firestore();
  if (!U.usernameValid(u)) throw new HttpsError("invalid-argument", "Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, strip. Tidak boleh hanya angka.");
  await hitungBatas(db, `un_${crypto.createHash("sha256").update(ipDari(req)).digest("hex").slice(0, 32)}`, 30);
  await hitungBatas(db, `un_semua_${new Date().toISOString().slice(0, 10)}`, BATAS_HARIAN, Date.now(), 24 * 60 * 60 * 1000); // batas harian seluruh pemanggil (IP bisa dipalsukan)
  const ada = terpakai(db, null);
  if (!(await ada(u))) return { tersedia: true, saran: "" };
  return { tersedia: false, saran: await cariBebas(u, ada) };
});

// Setelah daftar atau dari Pengaturan: pemilik akun menetapkan usernamenya (kosong = otomatis dari email).
// Akun menunggu persetujuan boleh menetapkan sekali; akun nonaktif atau ditolak tidak. Email profil harus sama dengan email token.
const aturUsernameSaya = onCall({ region: "asia-southeast2" }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const db = admin.firestore(), uid = req.auth.uid, emailToken = String(req.auth.token.email || "").toLowerCase();
  await hitungBatas(db, `uid_un_${uid}`, 20);
  const ref = db.doc(`pengguna/${uid}`);
  let s = await ref.get();
  if (!s.exists && emailToken === EMAIL_MASTER) { await ref.set({ email: EMAIL_MASTER, nama: NAMA_MASTER, peran: "master", status: "aktif" }); s = await ref.get(); } // sama dengan isiNamaAkun
  if (!s.exists) throw new HttpsError("not-found", "Profil akun belum ada. Muat ulang lalu coba lagi.");
  if (!emailToken || String(s.get("email") || "").toLowerCase() !== emailToken) throw new HttpsError("permission-denied", "Email profil tidak cocok dengan akun yang masuk.");
  const status = s.get("status"), lama = s.get("username") || "";
  if (status !== "aktif" && status !== "menunggu") throw new HttpsError("permission-denied", "Akun ini tidak bisa mengubah username.");
  let u = U.normalUsername(req.data && req.data.username);
  if (!u && lama) return { username: lama }; // sudah punya: kosong tidak menghapus
  if (status === "menunggu" && lama) throw new HttpsError("failed-precondition", "Username bisa diubah setelah akun disetujui.");
  if (!u) u = await cariBebas(turunkanUsername(emailToken), terpakai(db, uid));
  const hasil = await gantiUsername(db, admin.firestore.FieldValue, { uid, lama, baru: u, email: emailToken, alias: s.get("alias") || [] });
  return { username: hasil };
});

module.exports = { turunkanUsername, cariBebas, cekUsernameDaftar, aturUsernameSaya };
