// Isi awal qt_ringkas dari qt_quotations (admin SDK). Pakai: node scripts/isi-qt-ringkas.js <kunci.json> [--kering]; atau env FIREBASE_SA_B64.
const fs = require("fs");
const { initializeApp, cert } = require("firebase-admin/app"); // API modular: berlaku di firebase-admin lama dan baru
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { ringkasQt } = require("../functions/qt-ringkas");

const kering = process.argv.includes("--kering");
const jalur = process.argv.slice(2).find((a) => !a.startsWith("--"));
const kunci = jalur ? JSON.parse(fs.readFileSync(jalur, "utf8")) : process.env.FIREBASE_SA_B64 ? JSON.parse(Buffer.from(process.env.FIREBASE_SA_B64, "base64").toString("utf8")) : null;
if (!kunci) { console.error("Beri path JSON service account atau env FIREBASE_SA_B64."); process.exit(1); }
initializeApp({ credential: cert(kunci) });
const db = getFirestore();
const kb = (o) => Buffer.byteLength(JSON.stringify(o)) / 1024;

(async () => {
  const [qs, rs] = await Promise.all([db.collection("qt_quotations").get(), db.collection("qt_ringkas").get()]);
  let ditulis = 0, dihapus = 0, kbQt = 0, kbRingkas = 0;
  const ids = new Set(qs.docs.map((d) => d.id));
  let batch = db.batch(), n = 0;
  const lunas = async () => { if (n && !kering) await batch.commit(); batch = db.batch(); n = 0; };
  for (const d of qs.docs) {
    const r = ringkasQt(d.data());
    kbQt += kb(d.data()); kbRingkas += kb(r);
    if (!kering) batch.set(db.doc("qt_ringkas/" + d.id), { ...r, diubahServer: FieldValue.serverTimestamp() });
    ditulis++; if (++n >= 400) await lunas();
  }
  for (const d of rs.docs) if (!ids.has(d.id)) { if (!kering) batch.delete(d.ref); dihapus++; if (++n >= 400) await lunas(); }
  await lunas();
  console.log(`${kering ? "[KERING] " : ""}dibaca ${qs.size}, ditulis ${ditulis}, dihapus ${dihapus}; ukuran ringkas ${kbRingkas.toFixed(0)} KB vs quotation ${kbQt.toFixed(0)} KB`);
})().catch((e) => { console.error(e); process.exit(1); });
