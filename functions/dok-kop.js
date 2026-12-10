// Cermin kop dan cap dokumen (qt_pengaturan/utama) ke dok_kop/umum supaya akun Daily Job saja bisa mencetak BAST berkop tanpa membaca pengaturan quotation.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
require("./admin-ns");
const { cerminKop } = require("./dok-kop-inti");

exports.cerminKopDokumen = onDocumentWritten({ document: "qt_pengaturan/utama", region: "asia-southeast2" }, async (ev) => {
  const sesudah = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null; if (!sesudah) return null;
  await admin.firestore().doc("dok_kop/umum").set({ ...cerminKop(sesudah), diubah: admin.firestore.FieldValue.serverTimestamp() });
  return null;
});
