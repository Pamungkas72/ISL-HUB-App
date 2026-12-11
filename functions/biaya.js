// Biaya sistem: saldo prabayar Google Cloud. Budget (Pub/Sub) -> biaya, Cloud Monitoring -> pemakaian, notifikasi saat status naik. Koleksi biaya_* hanya ditulis di sini (rules menutup klien).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onMessagePublished } = require("firebase-functions/v2/pubsub");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
require("./admin-ns");
const { FieldPath } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { getApp } = require("firebase-admin/app");
const { TOKEN_MATI } = require("./dailyjob");
const I = require("./biaya-inti");
const { tanggalWib, tambahHari } = require("./absensi-inti");

const RESEND_API_KEY = defineSecret("RESEND_API_KEY");
const BATAS_SESI_DETIK = 87000; // 24 jam 10 menit, sama dengan sesiBerlaku() di rules
const EMAIL_MASTER = "codcodan1@gmail.com", REGION = "asia-southeast2", URL_APP = "https://system-marketing-bd-isl-2026.web.app/app.html#pengaturan/biaya";
const opsi = { region: REGION, maxInstances: 1, secrets: [RESEND_API_KEY] };
const jadwal = (schedule) => ({ schedule, timeZone: "Asia/Jakarta", region: REGION, maxInstances: 1, secrets: [RESEND_API_KEY] });
const rp = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");
const NAMA_STATUS = { aman: "Aman", waspada: "Waspada", bahaya: "Bahaya" };
const input = (fn) => { try { return fn(); } catch (e) { throw e instanceof I.GalatInput ? new HttpsError("invalid-argument", e.message) : e; } };

/** Pemanggil callable: master (email) atau admin aktif; selain itu permission-denied. */
async function pemanggilKelola(db, req) {
  if (!req.auth || Date.now() / 1000 - req.auth.token.auth_time > BATAS_SESI_DETIK) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const uid = req.auth.uid, master = String(req.auth.token.email || "").toLowerCase() === EMAIL_MASTER;
  const p = await db.doc(`pengguna/${uid}`).get();
  if (!master && !(p.exists && p.get("status") === "aktif" && p.get("peran") === "admin")) throw new HttpsError("permission-denied", "Hanya master dan admin.");
  return { uid, nama: (p.exists && p.get("nama")) || "Master" };
}

/** Penerima notifikasi: master + admin aktif. */
async function penerima(db) {
  const [a, m] = await Promise.all([db.collection("pengguna").where("peran", "==", "admin").get(), db.collection("pengguna").where("email", "==", EMAIL_MASTER).get()]);
  const dok = [...a.docs, ...m.docs].filter((d) => d.get("status") === "aktif");
  return { uids: [...new Set([...dok.map((d) => d.id), ...m.docs.map((d) => d.id)])], // master selalu menerima push, apa pun statusnya emails: [...new Set([EMAIL_MASTER, ...dok.map((d) => String(d.get("email") || "").toLowerCase()).filter(Boolean)])] };
}
async function kirimPush(db, uids, m) {
  try {
    const dok = [];
    for (let i = 0; i < uids.length; i += 10) for (const k of ["absensi_token", "dj_token"]) dok.push(...(await db.collection(k).where("uid", "in", uids.slice(i, i + 10)).get()).docs);
    const token = [...new Set(dok.map((d) => d.get("token")))]; if (!token.length) return;
    const r = await admin.messaging().sendEachForMulticast({ tokens: token, data: { title: m.title, body: m.body, tag: "biaya-sistem", url: "app.html#pengaturan/biaya" }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
    await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? Promise.all(dok.filter((d) => d.get("token") === token[i]).map((d) => d.ref.delete())) : null)));
  } catch (e) { console.error("push biaya gagal", e.message); }
}
async function kirimEmail(emails, subjek, teks) {
  try {
    const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND_API_KEY.value()}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: "ISL Hub <notifikasi@notif.islogistik.id>", to: emails, subject: subjek, text: teks }) });
    if (!res.ok) console.error("email biaya gagal", res.status, String(await res.text()).slice(0, 200));
  } catch (e) { console.error("email biaya gagal", e.message); }
}
/** Pesan per jenis keputusan; kegagalan kirim tidak boleh menggagalkan pembaruan data. */
async function beritahu(db, jenis, r) {
  const st = NAMA_STATUS[r.status], habis = r.tglHabis ? `Perkiraan habis ${r.tglHabis}.` : "";
  const m = jenis === "aman" ? { title: "Saldo kembali aman", body: `Sisa saldo Google Cloud ${rp(r.sisa)}.` } : { title: `Saldo Google Cloud: ${st}`, body: `Sisa ${rp(r.sisa)}. ${habis}`.trim() };
  try {
    const p = await penerima(db);
    await Promise.all([kirimPush(db, p.uids, m), kirimEmail(p.emails, `[ISL Hub] Saldo Google Cloud: ${jenis === "aman" ? "Kembali aman" : st}`, `${m.title}\n\n${m.body}\n\nBuka: ${URL_APP}`)]);
  } catch (e) { console.error("notifikasi biaya gagal", e.message); }
}

const ref = (db, p) => db.doc(`biaya_sistem/${p}`);
/** Baca dasar dalam transaksi: kumulatif, ringkas, harian 49 hari terakhir (grafik 42 + rata 7), semua top up. */
async function muat(db, t, hariIni) {
  const [kum, ring, har, top] = await Promise.all([t.get(ref(db, "kumulatif")), t.get(ref(db, "ringkas")),
    t.get(db.collection("biaya_harian").where(FieldPath.documentId(), ">=", tambahHari(hariIni, -(I.GRAFIK_HARI + 7)))), t.get(db.collection("biaya_topup"))]);
  const harian = {}; har.docs.forEach((d) => { harian[d.id] = d.get("total") || 0; });
  return { kum: kum.exists ? kum.data() : { bulan: null, biayaBulanTerakhir: 0, total: 0 }, ring: ring.exists ? ring.data() : {}, harian, topups: top.docs.map((d) => ({ tgl: d.get("tgl"), nominal: d.get("nominal"), dibuat: d.get("dibuat") || 0 })) };
}
/** Hitung ulang ringkas dan keputusan notifikasi, tulis ke biaya_sistem/ringkas. Mengembalikan keputusan untuk dikirim setelah transaksi. */
function tulisRingkas(db, t, { kum, ring, harian, topups }, { hariIni, nowMs, harianCek, awal: awalBaru, mataUang, budgetDiterima }) {
  const awal = awalBaru || { saldoAwal: ring.saldoAwal ?? null, saldoAwalTgl: ring.saldoAwalTgl, saldoAwalOleh: ring.saldoAwalOleh, totalAwal: kum.totalAwal || 0 };
  const r = I.hitungRingkas({ awal, total: kum.total, harian, topups, biayaBulan: kum.biayaBulanTerakhir, hariIni, sebelum: ring.status });
  const k = I.keputusanNotif({ status: r.status, statusTerkirim: ring.statusTerkirim, statusTerkirimPada: ring.statusTerkirimPada, terkirimPerStatus: ring.terkirimPerStatus, nowMs, harian: harianCek });
  const mu = mataUang || ring.mataUang || "IDR", pem = ring.pemakaian || {};
  const data = { ...r, bulan: kum.bulan, mataUang: mu, pemakaian: pem, porsi: I.porsiLayanan(pem, r.biayaBulan, mu), grafik: I.grafikSaldo({ awal, harian, topups, hariIni }), topupTerakhir: I.topupTerakhir(topups) };
  if (budgetDiterima) data.budgetDiterima = budgetDiterima;
  if (k.statusBaru) { data.statusTerkirim = k.statusBaru; if (k.kirim) { data.statusTerkirimPada = nowMs; data.terkirimPerStatus = { [r.status]: nowMs }; } }
  t.set(ref(db, "ringkas"), data, { merge: true });
  return { ...k, ringkas: r };
}

/** Notifikasi Budget Google Cloud (Pub/Sub topik biaya-budget): tambah delta biaya, tulis harian, hitung ulang status. */
const biayaBudget = onMessagePublished({ topic: "biaya-budget", region: REGION, maxInstances: 1, secrets: [RESEND_API_KEY] }, async (ev) => {
  const db = admin.firestore(), nowMs = Date.now(), hariIni = tanggalWib(nowMs);
  let payload; try { payload = ev.data.message.json; } catch (e) { console.error("payload Budget bukan JSON"); return; }
  try { I.deltaBiaya(payload, {}); } catch (e) { console.error(e.message); return; } // payload rusak: jangan diulang Pub/Sub
  const hasil = await db.runTransaction(async (t) => {
    const s = await muat(db, t, hariIni), dl = I.deltaBiaya(payload, s.kum); // biaya per bulan hanya naik: pesan ulang/terlambat tidak dobel
    const kum = { ...s.kum, bulan: dl.bulanKini, biayaBulanTerakhir: dl.biayaBulanKini, perBulan: dl.perBulan, total: (s.kum.total || 0) + dl.delta };
    if (dl.awal) { s.harian = I.sebarAwal(dl.biayaBulan, dl.bulan, hariIni); for (const [tgl, total] of Object.entries(s.harian)) t.set(db.doc(`biaya_harian/${tgl}`), { total }); } // pesan pertama: sebar rata agar rata 7 hari tidak melonjak
    else { s.harian[hariIni] = kum.total; t.set(db.doc(`biaya_harian/${hariIni}`), { total: kum.total }); }
    t.set(ref(db, "kumulatif"), kum, { merge: true });
    return tulisRingkas(db, t, { ...s, kum }, { hariIni, nowMs, mataUang: dl.mataUang, budgetDiterima: nowMs });
  });
  if (hasil.kirim) await beritahu(db, hasil.jenis, hasil.ringkas);
});

const MET = { baca: "firestore.googleapis.com/document/read_count", tulis: "firestore.googleapis.com/document/write_count", hapus: "firestore.googleapis.com/document/delete_count", panggilan: "run.googleapis.com/request_count", storage: "storage.googleapis.com/storage/total_bytes", hosting: "firebasehosting.googleapis.com/network/sent_bytes_count" };
const GB = 1024 ** 3;
async function ambilMetrik(proyek, token, tipe, mode, awal, akhir) {
  const q = new URLSearchParams({ filter: `metric.type="${tipe}"`, "interval.startTime": new Date(awal).toISOString(), "interval.endTime": new Date(akhir).toISOString(),
    "aggregation.alignmentPeriod": "86400s", "aggregation.perSeriesAligner": mode === "terakhir" ? "ALIGN_MAX" : "ALIGN_SUM", "aggregation.crossSeriesReducer": "REDUCE_SUM", view: "FULL" });
  const res = await fetch(`https://monitoring.googleapis.com/v3/projects/${proyek}/timeSeries?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`${tipe} ${res.status}`);
  return I.jumlahDeret(await res.json(), mode);
}
/** Pemakaian bulan berjalan dari Cloud Monitoring tiap 6 jam; metrik yang gagal dilewati. */
const biayaPemakaian = onSchedule({ ...jadwal("every 6 hours"), secrets: [] }, async () => {
  const db = admin.firestore(), nowMs = Date.now(), proyek = process.env.GCLOUD_PROJECT || getApp().options.projectId;
  let token; try { token = (await getApp().options.credential.getAccessToken()).access_token; } catch (e) { console.error("token Monitoring gagal", e.message); return; }
  const awal = Date.parse(tanggalWib(nowMs).slice(0, 7) + "-01T00:00:00+07:00"), rencana = [
    ["firestore.baca", MET.baca, "total", 1], ["firestore.tulis", MET.tulis, "total", 1], ["firestore.hapus", MET.hapus, "total", 1],
    ["fungsi.panggilan", MET.panggilan, "total", 1], ["storage.gb", MET.storage, "terakhir", 1 / GB], ["hosting.gb", MET.hosting, "total", 1 / GB]];
  const upd = {};
  await Promise.all(rencana.map(async ([kunci, tipe, mode, skala]) => { try { upd[kunci] = Math.round((await ambilMetrik(proyek, token, tipe, mode, awal, nowMs)) * skala * 1000) / 1000; } catch (e) { console.error("metrik dilewati:", e.message); } }));
  if (!Object.keys(upd).length) return;
  const rr = ref(db, "ringkas"), s = await rr.get(), gabung = { ...(s.get("pemakaian") || {}) };
  for (const [k, v] of Object.entries(upd)) { const [a, b] = k.split("."); gabung[a] = { ...(gabung[a] || {}), [b]: v }; }
  await rr.set({ pemakaian: gabung, porsi: I.porsiLayanan(gabung, s.get("biayaBulan") || 0, s.get("mataUang")), pemakaianDiperbarui: nowMs }, { merge: true });
});

/** Pengecekan harian 08.00 WIB: hitung ulang status (hari berganti) dan ulangi notifikasi selama Bahaya. */
const biayaCekHarian = onSchedule(jadwal("0 8 * * *"), async () => {
  const db = admin.firestore(), nowMs = Date.now(), hariIni = tanggalWib(nowMs);
  const hasil = await db.runTransaction(async (t) => { const s = await muat(db, t, hariIni); return tulisRingkas(db, t, s, { hariIni, nowMs, harianCek: true }); });
  if (hasil.kirim) await beritahu(db, hasil.jenis, hasil.ringkas);
});

/** Set saldo awal: biaya sejak awal dan top up dihitung dari titik ini. */
const biayaAturSaldo = onCall(opsi, async (req) => {
  const db = admin.firestore(), p = await pemanggilKelola(db, req), nowMs = Date.now(), hariIni = tanggalWib(nowMs), d = input(() => I.validasiSaldoAwal(req.data, nowMs));
  const hasil = await db.runTransaction(async (t) => {
    const s = await muat(db, t, hariIni), awal = { saldoAwal: d.nominal, saldoAwalTgl: d.tgl, saldoAwalOleh: p.nama, totalAwal: s.kum.total || 0 };
    t.set(ref(db, "kumulatif"), { ...s.kum, totalAwal: awal.totalAwal }, { merge: true });
    t.set(db.collection("biaya_log").doc(), { jenis: "saldo-awal", nominal: d.nominal, tgl: d.tgl, sebelum: { saldoAwal: s.ring.saldoAwal ?? null, saldoAwalTgl: s.ring.saldoAwalTgl || null }, oleh: p.uid, olehNama: p.nama, dibuat: nowMs });
    return tulisRingkas(db, t, { ...s, kum: { ...s.kum, totalAwal: awal.totalAwal } }, { hariIni, nowMs, awal });
  });
  if (hasil.kirim) await beritahu(db, hasil.jenis, hasil.ringkas);
  return { status: hasil.ringkas.status, sisa: hasil.ringkas.sisa };
});

/** Catat top up (nominal >= Rp 10.000; bukti opsional di Storage milik pemanggil). */
const biayaCatatTopup = onCall(opsi, async (req) => {
  const db = admin.firestore(), p = await pemanggilKelola(db, req), nowMs = Date.now(), hariIni = tanggalWib(nowMs), d = input(() => I.validasiTopup(req.data, p.uid, nowMs));
  if (d.bukti && !(await getStorage().bucket().file(d.bukti).exists())[0]) throw new HttpsError("invalid-argument", "Bukti tidak ditemukan.");
  const id = db.collection("biaya_topup").doc().id;
  const hasil = await db.runTransaction(async (t) => {
    const s = await muat(db, t, hariIni), baru = { tgl: d.tgl, nominal: d.nominal, bukti: d.bukti, oleh: p.uid, olehNama: p.nama, dibuat: nowMs };
    t.set(db.doc(`biaya_topup/${id}`), baru);
    t.set(db.collection("biaya_log").doc(), { jenis: "topup", nominal: d.nominal, tgl: d.tgl, topupId: id, oleh: p.uid, olehNama: p.nama, dibuat: nowMs });
    return tulisRingkas(db, t, { ...s, topups: [...s.topups, { tgl: d.tgl, nominal: d.nominal, dibuat: nowMs }] }, { hariIni, nowMs });
  });
  if (hasil.kirim) await beritahu(db, hasil.jenis, hasil.ringkas);
  return { id, status: hasil.ringkas.status, sisa: hasil.ringkas.sisa };
});

module.exports = { biayaBudget, biayaPemakaian, biayaCekHarian, biayaAturSaldo, biayaCatatTopup };
