// Notifikasi push Daily Job: tiap 09.00, 14.00, 17.00 WIB, hanya Senin sampai Jumat. Penerima: akun aktif yang mengaktifkan notifikasi di perangkatnya.
// Anggota menerima ringkasan kelompoknya; master dan admin menerima semua kelompok.
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
const { bangunPesan } = require("./dailyjob-pesan");
const { pesanTracking } = require("./dailyjob-tracking-pesan");

const EMAIL_MASTER = "codcodan1@gmail.com";
const TOKEN_MATI = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"];

/** Satu token perangkat hanya milik satu akun: bila token sama terdaftar di beberapa akun, pakai yang paling baru diperbarui. */
const waktu = (d) => { const t = d.get("diubah"); return t && t.toMillis ? t.toMillis() : 0; };
function tokenTerbaru(docs) {
  const per = new Map(), usang = [];
  for (const d of docs) { const k = d.get("token"), l = per.get(k); if (!l) per.set(k, d); else if (waktu(d) > waktu(l)) { usang.push(l); per.set(k, d); } else usang.push(d); }
  return { tetap: [...per.values()], usang };
}
exports.tokenTerbaru = tokenTerbaru; exports.TOKEN_MATI = TOKEN_MATI;

exports.notifDailyJob = onSchedule({ schedule: "0 9,14,17 * * 1-5", timeZone: "Asia/Jakarta", region: "asia-southeast2" }, async (ev) => {
  const db = admin.firestore(), sekarang = ev.scheduleTime ? new Date(ev.scheduleTime) : new Date();
  const [tok, peng, js, ar] = await Promise.all([db.collection("dj_token").get(), db.collection("pengguna").get(), db.collection("dj_job").get(), db.collection("dj_armada").get().catch(() => ({ docs: [] }))]);
  const akun = new Map(peng.docs.map((d) => [d.id, d.data()])), jobs = js.docs.map((d) => d.data()), armada = ar.docs.map((d) => d.data());
  const perUid = new Map(), { tetap, usang } = tokenTerbaru(tok.docs);
  await Promise.all(usang.map((d) => d.ref.delete())); // perangkat yang sama dipakai akun lain: hanya akun terakhir yang menerima
  tetap.forEach((d) => { const u = d.get("uid"); (perUid.get(u) || perUid.set(u, []).get(u)).push(d); });
  for (const [uid, dokumen] of perUid) {
    const p = akun.get(uid);
    if (!p || p.status !== "aktif") { await Promise.all(dokumen.map((d) => d.ref.delete())); continue; } // akun sudah tidak aktif
    const semua = String(p.email || "").toLowerCase() === EMAIL_MASTER || p.peran === "admin";
    if (!semua && !p.kelompokDJ) continue;
    const lingkup = semua ? jobs : jobs.filter((j) => j.kelompokId === p.kelompokDJ);
    const armadaLingkup = semua ? armada : armada.filter((k) => k.kelompokId === p.kelompokDJ);
    for (const m of [...bangunPesan(lingkup, sekarang), ...pesanTracking(lingkup, armadaLingkup, sekarang)]) {
      const r = await admin.messaging().sendEachForMulticast({ tokens: dokumen.map((d) => d.get("token")), data: { title: m.title, body: m.body, tag: m.tag, url: "app.html#dailyjob" }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
      await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? dokumen[i].ref.delete() : null)));
    }
  }
});
