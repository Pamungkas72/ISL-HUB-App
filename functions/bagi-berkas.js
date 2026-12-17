// Callable tanpa login: isi berkas tautan publik /j/ dan /b/ setelah token dicek (aktif, belum kedaluwarsa) dan batas laju. Berkas tidak lagi dibuka lewat tautan unduh permanen.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const crypto = require("crypto");
const I = require("./bagi-berkas-inti");
const { daftarBatas } = require("./dailyjob-tautan-inti");
const { hitungBatas, ipDari } = require("./login-cari");

const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 32);
const PESAN = { "tidak-ada": "Tautan tidak ditemukan.", dicabut: "Tautan sudah dicabut.", kedaluwarsa: "Tautan sudah tidak aktif." };

exports.djBagiBerkas = onCall({ region: "asia-southeast2", maxInstances: 20, memory: "512MiB" }, async (req) => {
  try {
    const d = req.data || {}, jenis = d.jenis, token = String(d.token || "").slice(0, 100), db = admin.firestore(), now = Date.now();
    if (!I.KOLEKSI[jenis]) throw new HttpsError("invalid-argument", "Permintaan tidak valid.");
    for (const [k, b] of daftarBatas(hash, token, ipDari(req), false)) await hitungBatas(db, k, b);
    const s = I.tokenSah(token) ? await db.doc(`${I.KOLEKSI[jenis]}/${token}`).get() : null, t = s && s.exists ? s.data() : null, alasan = I.cekBagi(t, now);
    if (alasan) throw new HttpsError("permission-denied", PESAN[alasan], { alasan });
    const x = I.sasaran(jenis, t, Number(d.i)); if (!x) throw new HttpsError("not-found", "Berkas tidak ditemukan.");
    const file = admin.storage().bucket().file(x.path), [ada] = await file.exists(); if (!ada) throw new HttpsError("not-found", "Berkas tidak ditemukan.");
    const [meta] = await file.getMetadata(); if (Number(meta.size) > I.MAKS) throw new HttpsError("failed-precondition", "Berkas terlalu besar untuk dibuka di sini.");
    const [buf] = await file.download();
    return { nama: x.nama, tipe: meta.contentType || x.tipe, ukuran: buf.length, data: buf.toString("base64") };
  } catch (er) { if (er instanceof HttpsError) throw er; console.error(er); throw new HttpsError("internal", "Terjadi galat di server. Coba lagi."); }
});
