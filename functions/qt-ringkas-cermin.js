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
