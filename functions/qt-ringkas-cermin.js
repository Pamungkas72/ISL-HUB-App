// Cadangan ringkas quotation: penulis di luar klien (skrip, tab lama) tetap menghasilkan qt_ringkas/{id}.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const { isDeepStrictEqual } = require("util");
require("./admin-ns");
const { ringkasQt } = require("./qt-ringkas");

// Baca ulang quotation terkini di transaksi (bukan snapshot event) supaya event terlambat/tidak berurutan tidak menimpa dengan versi lama atau membuat ringkas yatim.
exports.cerminRingkasQt = onDocumentWritten({ document: "qt_quotations/{id}", region: "asia-southeast2" }, async (ev) => {
  const db = admin.firestore();
  const qRef = db.doc("qt_quotations/" + ev.params.id), rRef = db.doc("qt_ringkas/" + ev.params.id);
  await db.runTransaction(async (t) => {
    const [q, r] = await Promise.all([t.get(qRef), t.get(rRef)]);
    if (!q.exists) { if (r.exists) t.delete(rRef); return; }
    const baru = ringkasQt(q.data());
    if (r.exists) { const { diubahServer, ...isi } = r.data(); if (isDeepStrictEqual(isi, baru)) return; } // hindari tulis sia-sia
    t.set(rRef, { ...baru, diubahServer: admin.firestore.FieldValue.serverTimestamp() });
  });
  return null;
});

// Isi/rekonsiliasi semua qt_ringkas sekali jalan; dipanggil otomatis oleh klien master/admin saat jumlah ringkas ≠ quotation (kunci service account sesi hanya bisa baca).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const EMAIL_MASTER = "codcodan1@gmail.com"; // sama dengan isMaster() di firestore.rules
exports.isiRingkasQt = onCall({ region: "asia-southeast2", timeoutSeconds: 300 }, async (req) => {
  const db = admin.firestore(), a = req.auth;
  if (!a) throw new HttpsError("unauthenticated", "Masuk dulu.");
  if (String(a.token.email || "").toLowerCase() !== EMAIL_MASTER) {
    const p = await db.doc(`pengguna/${a.uid}`).get();
    if (!p.exists || p.get("status") !== "aktif" || p.get("peran") !== "admin") throw new HttpsError("permission-denied", "Hanya master atau admin.");
  }
  const [qs, rs] = await Promise.all([db.collection("qt_quotations").get(), db.collection("qt_ringkas").get()]);
  const lama = new Map(rs.docs.map((d) => { const { diubahServer, ...isi } = d.data(); return [d.id, isi]; }));
  let b = db.batch(), n = 0, ditulis = 0, dihapus = 0;
  const lunas = async () => { if (n) await b.commit(); b = db.batch(); n = 0; };
  for (const d of qs.docs) {
    const baru = ringkasQt(d.data());
    if (lama.has(d.id) && isDeepStrictEqual(lama.get(d.id), baru)) continue;
    b.set(db.doc("qt_ringkas/" + d.id), { ...baru, diubahServer: admin.firestore.FieldValue.serverTimestamp() }); ditulis++;
    if (++n >= 400) await lunas();
  }
  const ada = new Set(qs.docs.map((d) => d.id));
  for (const id of lama.keys()) if (!ada.has(id)) { b.delete(db.doc("qt_ringkas/" + id)); dihapus++; if (++n >= 400) await lunas(); }
  await lunas();
  return { quotation: qs.size, ditulis, dihapus };
});
