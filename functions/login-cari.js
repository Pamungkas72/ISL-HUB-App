// Pemetaan identitas login (username / telepon / email kontak) -> email login, tanpa membuka dj_login ke publik. Dibatasi per IP dan per identitas.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");
const U = require("./dailyjob-akun-util");

const BATAS = 10, JENDELA_MS = 10 * 60 * 1000, MIN_MS = 350; // 10 permintaan / 10 menit; respons minimal 350 ms agar waktu seragam
const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 32);
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
// IP klien: rawRequest.ip (dipasang proxy tepercaya); cadangan = entri TERAKHIR x-forwarded-for (ditambah proxy Google), bukan yang pertama (bisa dipalsukan klien).
const ipDari = (req) => { const r = req.rawRequest || {}, x = String((r.headers && r.headers["x-forwarded-for"]) || "").split(",").map((v) => v.trim()).filter(Boolean); return String(r.ip || x[x.length - 1] || "?"); };

/** Hitung satu permintaan pada batas_login/{kunci}; lempar resource-exhausted bila lewat batas. Dokumen punya `kedaluwarsa` (cocok untuk TTL Firestore). */
async function hitungBatas(db, kunci, batas = BATAS, sekarang = Date.now(), jendela = JENDELA_MS) {
  const ref = db.doc(`batas_login/${kunci}`);
  const lewat = await db.runTransaction(async (t) => {
    const s = await t.get(ref), d = s.exists ? s.data() : null, aktif = d && d.kedaluwarsa > sekarang;
    const n = aktif ? d.n + 1 : 1;
    const kd = aktif ? d.kedaluwarsa : sekarang + jendela;
    t.set(ref, { n, kedaluwarsa: kd, hapusPada: admin.firestore.Timestamp.fromMillis(kd) }); // hapusPada: kolom TTL Firestore
    return n > batas;
  });
  if (lewat) throw new HttpsError("resource-exhausted", "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");
}

const cariLogin = onCall({ region: "asia-southeast2" }, async (req) => {
  const mulai = Date.now(), t = String((req.data && req.data.identitas) || "").trim().slice(0, 200);
  if (!t) throw new HttpsError("invalid-argument", "Isi email, username, atau nomor telepon.");
  const db = admin.firestore(), kunci = U.kunciLogin(t);
  await hitungBatas(db, `ip_${hash(ipDari(req))}`);
  await hitungBatas(db, `id_${hash(kunci)}`);
  let email = null;
  try { const s = await db.doc(`dj_login/${kunci}`).get(); if (s.exists) email = String(s.get("email") || "") || null; } catch (er) { console.error(er); }
  if (!email && t.includes("@")) email = t; // email biasa tanpa alias: dicoba langsung sebagai email
  const sisa = MIN_MS - (Date.now() - mulai); if (sisa > 0) await jeda(sisa);
  return { email }; // null = tidak ada; klien memperlakukannya sama dengan kata sandi salah
});

// Cek ketersediaan username saat kepala/admin mengubah akun (pengganti baca dj_login langsung). Wajib login.
const cekUsernameDj = onCall({ region: "asia-southeast2" }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const u = U.normalUsername(req.data && req.data.username), db = admin.firestore();
  if (!U.usernameValid(u)) throw new HttpsError("invalid-argument", "Username tidak valid.");
  await hitungBatas(db, `uid_${req.auth.uid}`, 120);
  return { ada: (await db.doc(`dj_login/u_${u}`).get()).exists };
});

module.exports = { cariLogin, cekUsernameDj, hitungBatas, ipDari };
