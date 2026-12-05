// Pemicu dj_dana: push ke kepala kelompok (pengajuan baru atau dibalas) dan ke pengaju (ditanya, disetujui, ditolak). Isi pesan: dailyjob-dana-inti.js.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
require("./admin-ns");
const { tokenTerbaru, TOKEN_MATI } = require("./dailyjob");
const { pesanDana } = require("./dailyjob-dana-inti");

/** Kirim ke semua perangkat akun aktif; token mati dibersihkan. Gagal kirim tidak menggagalkan pemicu. */
async function kirim(db, m) {
  const tok = await db.collection("dj_token").where("uid", "==", m.uid).get(); if (tok.empty) return;
  const { tetap } = tokenTerbaru(tok.docs);
  const r = await admin.messaging().sendEachForMulticast({ tokens: tetap.map((d) => d.get("token")), data: { title: m.title, body: m.body, tag: m.tag, url: "app.html#dailyjob" }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
  await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? tetap[i].ref.delete() : null)));
}

exports.notifDanaDJ = onDocumentWritten({ document: "dj_dana/{id}", region: "asia-southeast2" }, async (ev) => {
  const sesudah = ev.data.after.exists ? { id: ev.params.id, ...ev.data.after.data() } : null, sebelum = ev.data.before.exists ? ev.data.before.data() : null;
  if (!sesudah) return;
  const db = admin.firestore(), kel = await db.doc(`dj_kelompok/${sesudah.kelompokId}`).get();
  const pesan = pesanDana(sebelum, sesudah, kel.exists ? kel.get("kepala") : []);
  await Promise.all(pesan.map((m) => kirim(db, m).catch((er) => console.error("notifDanaDJ", er))));
});
