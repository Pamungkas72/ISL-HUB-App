// Cadangan ringkas quotation: penulis di luar klien (skrip, tab lama) tetap menghasilkan qt_ringkas/{id}.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const { isDeepStrictEqual } = require("util");
require("./admin-ns");
const { ringkasQt } = require("./qt-ringkas");

exports.cerminRingkasQt = onDocumentWritten({ document: "qt_quotations/{id}", region: "asia-southeast2" }, async (ev) => {
  const ref = admin.firestore().doc("qt_ringkas/" + ev.params.id);
  const sesudah = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  if (!sesudah) { await ref.delete(); return null; }
  const baru = ringkasQt(sesudah);
  const lama = await ref.get();
  if (lama.exists) { const { diubahServer, ...isi } = lama.data(); if (isDeepStrictEqual(isi, baru)) return null; } // hindari tulis sia-sia
  await ref.set({ ...baru, diubahServer: admin.firestore.FieldValue.serverTimestamp() });
  return null;
});
