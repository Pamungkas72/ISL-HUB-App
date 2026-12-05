// Pemicu dj_job kelompok Tracking: (1) snapshot tautan driver/pantau ikut berubah, (2) rate baru dibandingkan Master Rate dan diberi rateStatus. Logika murni: dailyjob-tautan-inti.js.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
require("./admin-ns");
const I = require("./dailyjob-tautan-inti");
const { tarifTerkonfirmasi } = require("./master-rute-vendor");

const REGION = "asia-southeast2", CACHE_MS = 60 * 1000;
const cacheKel = new Map(); // id kelompok -> { w, kel }; profil jarang berubah, hemat baca tiap tulis job
async function kelompok(db, id) {
  const c = cacheKel.get(id), now = Date.now(); if (c && now - c.w < CACHE_MS) return c.kel;
  const s = await db.doc(`dj_kelompok/${id}`).get(), kel = s.exists ? s.data() : null; cacheKel.set(id, { w: now, kel }); return kel;
}
const SNAP = { driver: I.snapshotDriver, pantau: (job, t) => I.snapshotPantau(job, ((t && t.snapshot) || {}).kontakAdmin) }; // kontak admin dipertahankan dari tautan

/** Perbarui snapshot tautan aktif; tautan job batal dimatikan; pantau dipendekkan ke terkirim + 1 hari saat Terkirim (kesepakatan 31). Tulis hanya bila ada yang berubah. */
async function segarkanTautan(db, id, sebelum, sesudah) {
  const batal = sesudah.status === "batal" && !(sebelum && sebelum.status === "batal"), baruTerkirim = I.terkirim(sesudah) && !I.terkirim(sebelum);
  if (!batal && !baruTerkirim && I.sama(SNAP.driver(sebelum), SNAP.driver(sesudah)) && I.sama(SNAP.pantau(sebelum), SNAP.pantau(sesudah))) return; // tidak ada yang terlihat berubah (mis. posisi saja)
  const s = await db.collection("dj_tautan").where("jobId", "==", id).where("aktif", "==", true).get(), now = Date.now();
  await Promise.all(s.docs.map(async (d) => {
    const t = d.data(), snap = SNAP[t.jenis] ? SNAP[t.jenis](sesudah, t) : null;
    if (batal) return d.ref.update({ aktif: false });
    const akhir = baruTerkirim && t.jenis === "pantau" ? Math.min(t.berlakuSampai, now + I.HARI) : null, ubah = { ...(snap && !I.sama(t.snapshot, snap) ? { snapshot: snap } : {}), ...(akhir ? { berlakuSampai: akhir } : {}) };
    if (!Object.keys(ubah).length) return null;
    await d.ref.update(ubah);
    if (akhir) await db.doc(`dj_job/${id}`).update({ "rinci.pantau.berlakuSampai": akhir });
  }));
}
/** Rate baru: bandingkan dengan Master Rate, lalu tulis rateStatus (transaksi: tidak menimpa keputusan yang sudah ada, dan tulisan kedua tidak memicu apa-apa). */
async function prosesRate(db, id, sebelum, sesudah) {
  if (!I.perluRate(sebelum, sesudah)) return;
  const kel = await kelompok(db, sesudah.kelompokId), tarif = await tarifTerkonfirmasi(db, sesudah).catch((er) => { console.error(er); return null; });
  const putus = I.putusanRate(!!kel && (kel.kepala || []).includes(sesudah.dibuatOleh), tarif), ref = db.doc(`dj_job/${id}`);
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref), r = s.exists ? (s.data().rinci || {}) : null;
    if (r && !r.rateStatus && I.angka(r.rate) === I.angka(sesudah.rinci.rate)) tx.update(ref, { "rinci.rateStatus": putus.rateStatus, "rinci.rateTarifMR": putus.rateTarifMR });
  });
}

exports.kirimDariJobTracking = onDocumentWritten({ document: "dj_job/{id}", region: REGION }, async (ev) => {
  const sesudah = ev.data.after.exists ? ev.data.after.data() : null, sebelum = ev.data.before.exists ? ev.data.before.data() : null;
  if (!sesudah || !sesudah.rinci || sesudah.impor) return; // dihapus, tanpa rinci, atau hasil impor Excel (tanpa tautan/rate)
  const db = admin.firestore(), kel = await kelompok(db, sesudah.kelompokId);
  if (!kel || kel.profil !== "tracking") return;
  await segarkanTautan(db, ev.params.id, sebelum, sesudah);
  await prosesRate(db, ev.params.id, sebelum, sesudah);
});
exports._uji = { segarkanTautan, prosesRate };
