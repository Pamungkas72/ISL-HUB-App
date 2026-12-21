// Endpoint absen untuk layar ISL HUB dan DEPO (kontrak: docs/kesepakatan/kontrak-fungsi-absen-depo.md) + callable internal HRD/Daily Job. Aturan hanya diperiksa di sini.
const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");
const admin = require("firebase-admin");
require("./admin-ns");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { OAuth2Client } = require("google-auth-library");
const I = require("./absensi-inti");
const D = require("./absen-depo-inti");
const B = require("./absensi-bersama");

const { GalatAbsen } = D, { dokId, ts, bacaDb } = B;
const REGION = "asia-southeast2", HUB_PID = "system-marketing-bd-isl-2026", DEPO_PID = "depo-isl-1";
const ASAL = ["https://system-marketing-bd-isl-2026.web.app", "https://depo-isl-1.web.app"];
const DEPO_SA_EMAIL = defineString("DEPO_SA_EMAIL", { default: "depo-isl-1@appspot.gserviceaccount.com" });
const JADWAL_AUDIENCE = defineString("DEPO_JADWAL_AUDIENCE", { default: `https://${REGION}-${HUB_PID}.cloudfunctions.net/jadwalDepoTerima` });
const TTL_IDKLIEN_MS = 10 * 60e3, MAKS_ANGGOTA = 200;

// ---- identitas ----
const appDepo = () => getApps().find((a) => a.name === "depo") || initializeApp({ projectId: DEPO_PID }, "depo"); // app terpisah per proyek: kunci publik dan audience masing-masing
const audDari = (tok) => { try { return JSON.parse(Buffer.from(tok.split(".")[1], "base64url").toString()).aud; } catch (_) { return null; } }; // hanya memilih proyek; keabsahan diperiksa verifyIdToken
const bearer = (req) => { const m = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") || ""); if (!m) throw new GalatAbsen("TOKEN_TIDAK_VALID"); return m[1]; };
async function verifikasi(req) {
  const tok = bearer(req), aud = audDari(tok), depo = aud === DEPO_PID;
  if (!depo && aud !== HUB_PID) throw new GalatAbsen("TOKEN_TIDAK_VALID");
  try { return { sumber: depo ? "depo" : "hub", dek: await (depo ? getAuth(appDepo()) : admin.auth()).verifyIdToken(tok) }; }
  catch (e) { throw new GalatAbsen(e && e.code === "auth/id-token-expired" ? "TOKEN_KEDALUWARSA" : "TOKEN_TIDAK_VALID"); }
}
/** Identitas pemanggil + pegawai absen. Akun ISL HUB yang ditautkan HRD ke uid DEPO diperlakukan sebagai pegawai depo (satu orang satu catatan). */
async function identitas(db, req, fungsi) {
  const { sumber, dek } = await verifikasi(req), uid = dek.uid;
  if (sumber === "depo") {
    const s = await db.doc(`absensi_tautan_depo/${uid}`).get();
    if (!s.exists) throw new GalatAbsen("AKUN_BELUM_TERTAUT");
    if (s.get("status") !== "aktif") throw new GalatAbsen("AKUN_NONAKTIF");
    if (!D.peranBoleh(s.get("peran"), fungsi)) throw new GalatAbsen("PERAN_DITOLAK", { peran: s.get("peran") || null });
    return { layar: "depo", depo: true, pegawaiId: s.get("pegawaiId"), nama: s.get("nama") || "Pegawai DEPO", peran: D.normPeran(s.get("peran")), depoId: s.get("depoId"), uidDepo: uid };
  }
  const master = String(dek.email || "").toLowerCase() === B.EMAIL_MASTER, p = await db.doc(`pengguna/${uid}`).get();
  if (!master && (!p.exists || p.get("status") !== "aktif")) throw new GalatAbsen("AKUN_NONAKTIF");
  if (fungsi === "absenTimDepo" || fungsi === "absenFoto") throw new GalatAbsen("PERAN_DITOLAK", { peran: (p.exists && p.get("peran")) || null }); // layar ISL HUB memakai absenTimDepoHub
  const nama = (p.exists && p.get("nama")) || (master ? "Master" : "Karyawan");
  const t = (await db.collection("absensi_tautan_depo").where("pegawaiId", "==", uid).get()).docs.find((x) => x.get("status") === "aktif" && D.peranBoleh(x.get("peran"), "absenCatat"));
  return t ? { layar: "hub", depo: true, pegawaiId: uid, nama, peran: D.normPeran(t.get("peran")), depoId: t.get("depoId"), uidDepo: t.id } : { layar: "hub", depo: false, pegawaiId: uid, nama, peran: null, depoId: null, uidDepo: null };
}
/** Batas laju per pegawai per fungsi (jendela 60 dtk); hitungan disimpan di absensi_laju/{pegawaiId}. */
async function laju(db, pid, fungsi, now) {
  const ref = db.doc(`absensi_laju/${pid}`);
  await db.runTransaction(async (t) => {
    const r = D.langkahLaju((await t.get(ref)).get(fungsi), now, D.batasLaju(fungsi));
    if (!r.ok) throw new GalatAbsen("TERLALU_SERING", { tungguDetik: r.tungguDetik });
    t.set(ref, { [fungsi]: r.e }, { merge: true });
  });
}

// ---- pembungkus HTTP ----
const asalSah = (o) => ASAL.includes(o) || (process.env.FUNCTIONS_EMULATOR === "true" && /^http:\/\/localhost(:\d+)?$/.test(o));
function kirimGalat(res, e, nama) {
  if (res.headersSent) return;
  if (!(e instanceof GalatAbsen)) { console.error(`${nama} gagal`, e); e = new GalatAbsen("GALAT_SERVER"); } // detail tidak dibocorkan
  res.status(D.httpKode(e.kode)).json(D.galat(e.kode, e.rinci, e.message));
}
/** Header CORS; false bila permintaan sudah dijawab (preflight atau asal ditolak). Tanpa Origin (server ke server) lolos tanpa header CORS. */
function cors(req, res) {
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" });
  const o = req.get("origin");
  if (o) {
    if (!asalSah(o)) { kirimGalat(res, new GalatAbsen("ASAL_DITOLAK")); return false; }
    res.set({ "Access-Control-Allow-Origin": o, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600" });
  }
  if (req.method === "OPTIONS") { res.status(204).end(); return false; }
  return true;
}
const badan = (req) => { const b = req.body; if (!b || typeof b !== "object" || Array.isArray(b)) throw D.bidang("badan", "Badan permintaan harus JSON."); return b; };
/** o: {maks instance, metode, tanpaIdentitas, saklar}; fn({req,res,db,id,body,now}) mengembalikan data (atau menjawab sendiri). */
function http(nama, o, fn) {
  return onRequest({ region: REGION, maxInstances: o.maks || 1, invoker: "public" }, async (req, res) => {
    try {
      if (!cors(req, res)) return;
      if (req.method !== (o.metode || "POST")) throw D.bidang("metode", "Metode tidak didukung.");
      const db = admin.firestore(), now = Date.now(), id = o.tanpaIdentitas ? null : await identitas(db, req, nama);
      if (id) { await laju(db, id.pegawaiId, nama, now); if (o.saklar && !(await B.absensiAktif(db))) throw new GalatAbsen("ABSENSI_NONAKTIF"); }
      const hasil = await fn({ req, res, db, id, now, body: o.metode === "GET" ? {} : badan(req) });
      if (!res.headersSent) res.status(200).json(D.sukses(hasil));
    } catch (e) { kirimGalat(res, e, nama); }
  });
}
const jsonBersih = (x) => JSON.parse(JSON.stringify(x)); // Firestore menolak undefined

/** Percobaan ulang aman: idKlien sama dalam 10 menit mengembalikan hasil pertama. */
const refKlien = (db, pid, idKlien) => db.doc(`absensi_idklien/${pid}_${idKlien}`);
async function hasilUlang(db, pid, idKlien, fungsi, now) {
  const s = await refKlien(db, pid, idKlien).get(), d = s.exists ? s.data() : null;
  return d && d.fungsi === fungsi && now - d.dibuat < TTL_IDKLIEN_MS ? d.hasil : null;
}
const simpanHasil = (db, pid, idKlien, fungsi, hasil, now) => refKlien(db, pid, idKlien).set({ fungsi, hasil: jsonBersih(hasil), dibuat: now, kedaluwarsa: ts(now + 864e5) });

/** Jadwal shift depo untuk pegawai depo saat ini (hari ini dan kemarin untuk shift malam); null = tidak terjadwal. */
async function jadwalDepoSaya(db, id, now) {
  const tgl = I.tanggalWib(now), [h, k] = await db.getAll(db.doc(`absensi_jadwal_depo/${id.depoId}_${tgl}`), db.doc(`absensi_jadwal_depo/${id.depoId}_${I.tambahHari(tgl, -1)}`));
  const sh = (s) => { const v = s.exists ? (s.get("shifts") || {})[id.uidDepo] : null; return v === 1 || v === 2 ? v : null; };
  return D.pilihShiftDepo(tgl, sh(h), sh(k), I.menitWib(now));
}
const infoWaktu = (now) => ({ jam: new Date(now).toISOString(), jamWib: D.hhmm(I.menitWib(now)) });

// ---- fungsi untuk pegawai ----
const absenCatat = http("absenCatat", { maks: 2, saklar: true }, async ({ db, id, body, now }) => {
  if (!D.idKlienSah(body.idKlien)) throw D.bidang("idKlien");
  if (body.jenis !== "masuk" && body.jenis !== "pulang") throw D.bidang("jenis");
  if (body.awal !== undefined && typeof body.awal !== "boolean") throw D.bidang("awal");
  if (body.dinas !== undefined && (!body.dinas || typeof body.dinas !== "object" || Array.isArray(body.dinas))) throw D.bidang("dinas");
  const ulang = await hasilUlang(db, id.pegawaiId, body.idKlien, "absenCatat", now);
  if (ulang) return ulang;
  const foto = D.cekSelfie(body.foto), p = { uid: id.pegawaiId, nama: id.nama }, d = { lat: body.lat, lng: body.lng, akurasi: body.akurasi, awal: body.awal === true, dinas: body.dinas };
  const asal = { sumber: id.depo ? "depo" : "hub", layar: id.layar, depoId: id.depoId }, o = { foto, now, ...asal };
  let hasil;
  if (body.jenis === "masuk") {
    if (id.depo) { const j = await jadwalDepoSaya(db, id, now); if (!j) throw new GalatAbsen("TIDAK_TERJADWAL"); o.templateId = D.idTemplateDepo(j.shift); o.tgl = j.tgl; }
    const r = await B.catatMasuk(db, p, d, o), shift = D.shiftDariTemplate(r.templateId);
    hasil = { status: r.status, ...infoWaktu(now), zona: r.zona, terlambat: r.status === "terlambat", telatMenit: r.telatMenit, jarak: r.jarak, tanggal: r.tanggal, ...(shift ? { shift } : {}), ...(r.dinasId ? { dinasId: r.dinasId } : {}) };
  } else {
    const r = await B.catatPulang(db, p, d, o), shift = D.shiftDariTemplate(r.templateId);
    hasil = { status: r.status, ...infoWaktu(now), zona: r.zona, terlambat: false, telatMenit: 0, jarak: r.jarak, tanggal: r.tanggal, ...(shift ? { shift } : {}), pulangStatus: r.pulangStatus };
  }
  await simpanHasil(db, id.pegawaiId, body.idKlien, "absenCatat", hasil, now);
  return hasil;
});

const absenRiwayatSaya = http("absenRiwayatSaya", { maks: 2 }, async ({ db, id, body, now }) => {
  const pid = id.pegawaiId, tgl = I.tanggalWib(now), bulan = body.bulan === undefined ? tgl.slice(0, 7) : body.bulan;
  if (!D.bulanSah(bulan)) throw D.bidang("bulan");
  const [hi, kem] = await db.getAll(db.doc(`absensi/${dokId(pid, tgl)}`), db.doc(`absensi/${dokId(pid, I.tambahHari(tgl, -1))}`));
  const buka = (s) => s.exists && s.get("masuk") && !s.get("dibatalkan") ? s.data() : null;
  const hariIni = buka(hi) || (buka(kem) && !kem.get("pulang") && !kem.get("pulangStatus") ? kem.data() : null);
  const bulanDok = await db.getAll(...D.tanggalBulan(bulan).map((t) => db.doc(`absensi/${dokId(pid, t)}`)));
  const riwayat = bulanDok.filter((s) => s.exists && (s.get("masuk") || s.get("status") === "tidak_hadir")).map((s) => D.barisRiwayat(s.data())).sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
  const dinas = (await db.collection("absensi_dinas").where("uid", "==", pid).get()).docs.filter((s) => String(s.get("tanggal")).startsWith(bulan)).sort((a, b) => (a.get("tanggal") < b.get("tanggal") ? 1 : -1))
    .map((s) => ({ id: s.id, tanggal: s.get("tanggal"), namaTujuan: s.get("namaTujuan"), status: s.get("status"), catatanHrd: s.get("catatanHrd") || "" }));
  let jadwal = null;
  if (id.depo) { const j = await jadwalDepoSaya(db, id, now); if (j) { const tp = await B.ambilTemplate(db, bacaDb(db), pid, D.idTemplateDepo(j.shift)); jadwal = { shift: j.shift, mulai: tp.mulai, selesai: tp.selesai }; } }
  else { const tp = await B.ambilTemplate(db, bacaDb(db), pid); if (tp.hari.includes(I.hariIso(tgl))) jadwal = { shift: null, mulai: tp.mulai, selesai: tp.selesai }; }
  const h = hariIni ? D.barisRiwayat(hariIni) : null;
  return { hariIni: h, jadwal, bisaAbsen: !!jadwal && (!h || !h.pulang) && (await B.absensiAktif(db)), ringkasan: D.ringkasRiwayat(riwayat), riwayat, dinas };
});

const absenDinasLuarAjukan = http("absenDinasLuarAjukan", { maks: 2, saklar: true }, async ({ db, id, body, now }) => {
  if (!D.idKlienSah(body.idKlien)) throw D.bidang("idKlien");
  const ulang = await hasilUlang(db, id.pegawaiId, body.idKlien, "absenDinasLuarAjukan", now);
  if (ulang) return ulang;
  const { idKlien, lampiran, ...d } = body, lamp = D.cekLampiran(lampiran);
  const hasil = await B.ajukanDinasInti(db, { uid: id.pegawaiId, nama: id.nama }, d, lamp, { now, sumber: id.depo ? "depo" : "hub", depoId: id.depoId });
  await simpanHasil(db, id.pegawaiId, idKlien, "absenDinasLuarAjukan", hasil, now);
  return hasil;
});

// ---- tim depo (Kepala Depo, hanya baca) ----
const anggotaDepo = async (db, depoId) => (await (depoId ? db.collection("absensi_tautan_depo").where("status", "==", "aktif").where("depoId", "==", depoId) : db.collection("absensi_tautan_depo").where("status", "==", "aktif")).limit(MAKS_ANGGOTA).get()).docs
  .filter((x) => D.peranBoleh(x.get("peran"), "absenCatat")).sort((a, b) => String(a.get("nama")).localeCompare(String(b.get("nama"))));
const getAllBagi = async (db, refs) => { const o = []; for (let i = 0; i < refs.length; i += 300) o.push(...(await db.getAll(...refs.slice(i, i + 300)))); return o; };
async function dataTanggal(db, depoId, tanggal) {
  const ang = await anggotaDepo(db, depoId), dids = [...new Set(ang.map((x) => x.get("depoId")))];
  const jd = new Map(await Promise.all(dids.map(async (d) => [d, await db.doc(`absensi_jadwal_depo/${d}_${tanggal}`).get()])));
  const dok = await getAllBagi(db, ang.map((x) => db.doc(`absensi/${dokId(x.get("pegawaiId"), tanggal)}`)));
  const anggota = ang.map((x, i) => {
    const d = dok[i].exists ? dok[i].data() : null, b = d ? D.barisRiwayat(d) : null, sh = (jd.get(x.get("depoId")).get("shifts") || {})[x.id], ada = d && d.masuk && !d.dibatalkan;
    return { pegawaiId: x.get("pegawaiId"), nama: x.get("nama") || "", peran: x.get("peran"), depoId: x.get("depoId"), shift: sh === 1 || sh === 2 ? sh : (b && b.shift) || null, status: D.statusAnggota(d), telatMenit: d ? d.telatMenit || 0 : 0, masuk: b && b.masuk, pulang: b && b.pulang, _foto: { masuk: ada ? d.masuk.foto || null : null, pulang: ada && d.pulang ? d.pulang.foto || null : null } };
  });
  return { depoId: depoId || null, tanggal, anggota, ringkasan: D.ringkasTim(anggota) };
}
async function dataBulan(db, depoId, bulan) {
  const ang = await anggotaDepo(db, depoId), tgls = D.tanggalBulan(bulan);
  const dok = await getAllBagi(db, ang.flatMap((x) => tgls.map((t) => db.doc(`absensi/${dokId(x.get("pegawaiId"), t)}`))));
  return {
    depoId: depoId || null, bulan,
    anggota: ang.map((x, i) => {
      const riwayat = dok.slice(i * tgls.length, (i + 1) * tgls.length).filter((s) => s.exists && (s.get("masuk") || s.get("status") === "tidak_hadir")).map((s) => D.barisRiwayat(s.data())).sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
      return { pegawaiId: x.get("pegawaiId"), nama: x.get("nama") || "", peran: x.get("peran"), depoId: x.get("depoId"), ringkasan: D.ringkasRiwayat(riwayat), riwayat };
    }),
  };
}
/** Pilih mode dari badan: bulan -> riwayat bulan; selain itu satu tanggal. */
function modeTim(body, now) {
  if (body.bulan !== undefined) { if (!D.bulanSah(body.bulan)) throw D.bidang("bulan"); return { bulan: body.bulan }; }
  const tanggal = body.tanggal === undefined ? I.tanggalWib(now) : body.tanggal;
  if (!I.tanggalSah(tanggal)) throw D.bidang("tanggal");
  return { tanggal };
}
const tanpaFoto = (r) => ({ ...r, anggota: r.anggota.map(({ _foto, ...a }) => a) });

const absenTimDepo = http("absenTimDepo", { maks: 1 }, async ({ db, id, body, now }) => {
  const m = modeTim(body, now);
  if (m.bulan) return dataBulan(db, id.depoId, m.bulan); // hanya anggota depo pemanggil; tanpa foto
  const r = await dataTanggal(db, id.depoId, m.tanggal), batch = db.batch();
  const token = (path) => {
    if (!path) return null;
    const t = D.tokenAcak(); // 128 bit; hanya hash yang disimpan
    batch.set(db.doc(`absensi_foto_token/${D.hashToken(t)}`), { path, pemanggil: id.pegawaiId, sisa: D.FOTO_MAKS_PAKAI, kedaluwarsa: now + D.FOTO_TTL_DETIK * 1000, dibuat: now });
    return { t, kedaluwarsaDetik: D.FOTO_TTL_DETIK };
  };
  const hasil = { ...r, anggota: r.anggota.map(({ _foto, ...a }) => ({ ...a, masuk: a.masuk && { ...a.masuk, foto: token(_foto.masuk) }, pulang: a.pulang && { ...a.pulang, foto: token(_foto.pulang) } })) };
  await batch.commit();
  return hasil;
});

/** GET ?t=: satu berkas Storage bila token sah (milik pemanggil, <= 5 menit, <= 3 kali pakai). */
const absenFoto = http("absenFoto", { maks: 1, metode: "GET" }, async ({ req, res, db, id, now }) => {
  const t = req.query.t, salah = () => D.bidang("t", "Tautan foto tidak berlaku.");
  if (typeof t !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) throw salah();
  const ref = db.doc(`absensi_foto_token/${D.hashToken(t)}`);
  const path = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref), d = s.exists ? s.data() : null;
    if (!D.tokenFotoSah(d, id.pegawaiId, now) || typeof d.path !== "string" || !d.path.startsWith("absensi/") || d.path.includes("..")) throw salah();
    tx.update(ref, { sisa: d.sisa - 1 });
    return d.path;
  });
  let buf;
  try { [buf] = await admin.storage().bucket().file(path).download(); } catch (e) { if (e && e.code === 404) throw salah(); throw e; }
  res.set({ "Content-Type": "image/jpeg", "Content-Disposition": "inline", "X-Robots-Tag": "noindex" });
  res.status(200).send(buf);
});

// ---- jadwal shift dari DEPO (satu arah) ----
const klienOidc = new OAuth2Client();
/** Token OIDC Google akun layanan DEPO: penerbit, audience, kedaluwarsa, dan email akun layanan terdaftar. */
async function cekOidc(req) {
  const tok = bearer(req);
  try {
    const p = (await klienOidc.verifyIdToken({ idToken: tok, audience: JADWAL_AUDIENCE.value() })).getPayload();
    if (!p || p.email_verified !== true || String(p.email || "").toLowerCase() !== DEPO_SA_EMAIL.value().toLowerCase()) throw new GalatAbsen("TOKEN_TIDAK_VALID");
  } catch (e) { throw e instanceof GalatAbsen ? e : new GalatAbsen(/too late|expired/i.test(String(e && e.message)) ? "TOKEN_KEDALUWARSA" : "TOKEN_TIDAK_VALID"); }
}
const jadwalDepoTerima = http("jadwalDepoTerima", { maks: 1, tanpaIdentitas: true }, async ({ req, db, body, now }) => {
  await cekOidc(req);
  await laju(db, "jadwal_depo", "jadwalDepoTerima", now);
  const j = D.validasiJadwal(body), hari = D.jadwalPerHari(j), tgls = Object.keys(hari), hash = D.hashIsi(j), refs = tgls.map((t) => db.doc(`absensi_jadwal_depo/${j.depoId}_${t}`));
  return db.runTransaction(async (t) => {
    const stored = (await t.getAll(...refs)).filter((s) => s.exists).map((s) => ({ versi: s.get("versi"), hash: s.get("hash") })), r = D.putusanVersi(j, hash, stored, tgls.length);
    if (r.aksi === "lama") throw new GalatAbsen("VERSI_LAMA", { versi: r.versi });
    if (r.aksi === "baru") tgls.forEach((tg, i) => t.set(refs[i], { depoId: j.depoId, tanggal: tg, shifts: hari[tg], versi: j.versi, hash, diperbarui: ts(now) })); // timpa seluruh rentang
    return { diterima: j.entri.length, versi: j.versi, duplikat: r.aksi === "duplikat" };
  });
});

// ---- push pengingat akun depo ----
const absenTokenDaftar = http("absenTokenDaftar", { maks: 1 }, async ({ db, id, body, now }) => {
  const tok = body.token;
  if (typeof tok !== "string" || tok.length < 20 || tok.length > 4096) throw D.bidang("token");
  if (body.hapus !== undefined && typeof body.hapus !== "boolean") throw D.bidang("hapus");
  if (body.agen !== undefined && (typeof body.agen !== "string" || body.agen.length > 200)) throw D.bidang("agen");
  const ref = db.doc(`absensi_token/${id.pegawaiId}_${D.hashToken(tok)}`);
  if (body.hapus) await ref.delete(); else await ref.set({ uid: id.pegawaiId, token: tok, agen: body.agen || "", layar: id.layar === "depo" ? "depo" : "hub", diubah: ts(now) }); // layar depo: tautan klik ke alamat DEPO
  return { ok: true };
});

// ---- callable internal ISL HUB (HRD / Daily Job) ----
const opsiCall = { region: REGION, maxInstances: 1 };
const bungkus = (nama, fn) => async (req) => {
  try { return await fn(req); } catch (e) {
    if (e instanceof HttpsError) throw e;
    if (e instanceof GalatAbsen) throw new HttpsError(e.kode === "TERLALU_SERING" ? "resource-exhausted" : e.kode === "DATA_TIDAK_VALID" ? "invalid-argument" : "failed-precondition", e.message);
    console.error(`${nama} gagal`, e); throw new HttpsError("internal", "Galat di server.");
  }
};
const wajibPengurus = (p) => { if (!p.pengurus) throw new HttpsError("permission-denied", "Hanya HRD, admin, dan master."); };
const iso = (b) => (b && b.toMillis ? new Date(b.toMillis()).toISOString() : null);

/** Daftar tautan pegawai DEPO untuk halaman HRD: {tautan:[{uidDepo,pegawaiId,nama,peran,depoId,status,akunHub,dibuat,diubah}]}. */
const absenPegawaiDepoDaftar = onCall(opsiCall, bungkus("absenPegawaiDepoDaftar", async (req) => {
  const db = admin.firestore(), p = await B.pemanggil(db, req); wajibPengurus(p);
  await laju(db, p.uid, "absenPegawaiDepoDaftar", Date.now());
  const s = await db.collection("absensi_tautan_depo").limit(500).get();
  return { tautan: s.docs.map((x) => ({ uidDepo: x.id, pegawaiId: x.get("pegawaiId"), nama: x.get("nama") || "", peran: x.get("peran"), depoId: x.get("depoId"), status: x.get("status"), akunHub: !String(x.get("pegawaiId")).startsWith("depo_"), dibuat: iso(x.get("dibuat")), diubah: iso(x.get("diubah")) })) };
}));

/** Tautkan/ubah/nonaktifkan: {uidDepo, nama?, peran?, depoId?, status?:'aktif'|'nonaktif', pegawaiUid?}; baru wajib nama, peran, depoId. Hasil {uidDepo, pegawaiId}. */
const absenPegawaiDepoSimpan = onCall(opsiCall, bungkus("absenPegawaiDepoSimpan", async (req) => {
  const db = admin.firestore(), p = await B.pemanggil(db, req), d = req.data || {}; wajibPengurus(p);
  await laju(db, p.uid, "absenPegawaiDepoSimpan", Date.now());
  const bad = (m) => new HttpsError("invalid-argument", m);
  if (typeof d.uidDepo !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(d.uidDepo)) throw bad("uid DEPO tidak valid.");
  const nama = d.nama === undefined ? undefined : String(d.nama).trim(), peran = d.peran === undefined ? undefined : D.normPeran(d.peran);
  if (nama !== undefined && (!nama || nama.length > 100)) throw bad("Nama tidak valid.");
  if (d.peran !== undefined && !peran) throw bad("Peran tidak valid.");
  if (d.depoId !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(String(d.depoId))) throw bad("ID depo tidak valid.");
  if (d.status !== undefined && d.status !== "aktif" && d.status !== "nonaktif") throw bad("Status tidak valid.");
  if (d.pegawaiUid !== undefined && !/^[A-Za-z0-9_-]{1,128}$/.test(String(d.pegawaiUid))) throw bad("Akun ISL HUB tidak valid.");
  const ref = db.doc(`absensi_tautan_depo/${d.uidDepo}`), now = Date.now();
  return db.runTransaction(async (t) => {
    const s = await t.get(ref);
    let pegawaiId;
    if (s.exists) {
      pegawaiId = s.get("pegawaiId");
      if (d.pegawaiUid !== undefined && d.pegawaiUid !== pegawaiId) throw new HttpsError("already-exists", `uid-sudah-ditautkan:${s.get("nama")}`);
    } else {
      if (!nama || !peran || d.depoId === undefined) throw bad("Nama, peran, dan depo wajib diisi.");
      if (d.pegawaiUid !== undefined) { const u = await t.get(db.doc(`pengguna/${d.pegawaiUid}`)); if (!u.exists || u.get("status") !== "aktif") throw new HttpsError("failed-precondition", "akun-isl-hub-tidak-aktif"); }
      pegawaiId = d.pegawaiUid !== undefined ? d.pegawaiUid : `depo_${d.uidDepo}`;
    }
    const lain = (await t.get(db.collection("absensi_tautan_depo").where("pegawaiId", "==", pegawaiId))).docs.find((x) => x.id !== d.uidDepo);
    if (lain) throw new HttpsError("already-exists", `pegawai-sudah-ditautkan:${lain.get("nama")}`); // satu pegawaiId hanya satu uid DEPO
    const isi = { ...(nama !== undefined ? { nama } : {}), ...(peran ? { peran } : {}), ...(d.depoId !== undefined ? { depoId: String(d.depoId) } : {}), ...(d.status ? { status: d.status } : {}), diubah: ts(now), diubahOleh: p.uid };
    if (s.exists) t.update(ref, isi); else t.set(ref, { uidDepo: d.uidDepo, pegawaiId, status: "aktif", ...isi, dibuat: ts(now), dibuatOleh: p.uid });
    return { uidDepo: d.uidDepo, pegawaiId };
  });
}));

/** Tim DEPO untuk halaman Absensi HRD dan Daily Job (pengurus, atau akun aktif di kelompok Daily Job berprofil 'depo'). Bentuk sama dengan absenTimDepo tanpa foto. */
const absenTimDepoHub = onCall(opsiCall, bungkus("absenTimDepoHub", async (req) => {
  const db = admin.firestore(), p = await B.pemanggil(db, req), d = req.data || {}, now = Date.now();
  if (!p.pengurus && !(p.kelompok && (await db.doc(`dj_kelompok/${p.kelompok}`).get()).get("profil") === "depo")) throw new HttpsError("permission-denied", "Hanya HRD, admin, master, dan kelompok Tim DEPO.");
  if (d.depoId !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(String(d.depoId))) throw new HttpsError("invalid-argument", "ID depo tidak valid.");
  await laju(db, p.uid, "absenTimDepoHub", now);
  const m = modeTim(d, now), depoId = d.depoId === undefined ? null : String(d.depoId);
  return m.bulan ? dataBulan(db, depoId, m.bulan) : tanpaFoto(await dataTanggal(db, depoId, m.tanggal));
}));

module.exports = { absenCatat, absenRiwayatSaya, absenDinasLuarAjukan, absenTimDepo, absenFoto, jadwalDepoTerima, absenTokenDaftar, absenPegawaiDepoDaftar, absenPegawaiDepoSimpan, absenTimDepoHub };
