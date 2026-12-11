// Pemicu: job Tracking dengan vendor baru dan rekening bayar baru dari Daily Job masuk ke master vendor (draf, profil belum diisi) dan vendor_rahasia.
const { onDocumentWritten, onDocumentCreated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const V = require("./dailyjob-vendor");
const REGION = "asia-southeast2";

/** Pastikan vendor ada di master; kembalikan id-nya. */
async function pastikanVendor(db, nama) {
  const daftar = (await db.collection("vendor").get()).docs.map((d) => ({ id: d.id, ...d.data() })), ada = V.cariVendor(nama, daftar);
  if (ada) return ada.id;
  const id = V.idBaru(nama, daftar), st = admin.firestore.FieldValue.serverTimestamp();
  await db.collection("vendor").doc(id).create({ ...V.vendorDraf(nama), dibuatPada: st, diperbaruiPada: st, diubahServer: st, diperbaruiOleh: "daily-job" }).catch((err) => { if (err.code !== 6) throw err; });
  return id;
}
exports.vendorDariJobTracking = onDocumentWritten({ document: "dj_job/{id}", region: REGION }, async (ev) => {
  const sesudah = ev.data.after.exists ? ev.data.after.data() : null, nama = V.namaVendorJob(sesudah); if (!nama) return;
  const sebelum = ev.data.before.exists ? ev.data.before.data() : null; if (sebelum && V.namaVendorJob(sebelum) === nama) return; // hanya saat vendor baru atau berganti
  await pastikanVendor(admin.firestore(), nama);
});
exports.rekeningVendorDariTracking = onDocumentCreated({ document: "dj_vendor_rek/{id}", region: REGION }, async (ev) => {
  const rek = ev.data.data(), db = admin.firestore(); if (!rek || !rek.vendor || !V.digit(rek.noRekening)) return;
  const id = await pastikanVendor(db, rek.vendor), ref = db.collection("vendor_rahasia").doc(id), s = await ref.get(), lama = s.exists ? s.data().rekening : [];
  const baru = V.gabungRekening(lama, rek); if (baru !== lama) await ref.set({ rekening: baru, diperbaruiPada: admin.firestore.FieldValue.serverTimestamp(), diperbaruiOleh: "daily-job" }, { merge: true });
});
