// Daily Job Tracking: tautan driver/pantau tanpa login (djTautan, djDriver, djPantau) dan penomoran dokumen (djNomor). Logika murni: dailyjob-tautan-inti.js.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { getStorage } = require("firebase-admin/storage");
require("./admin-ns");
const crypto = require("crypto");
const I = require("./dailyjob-tautan-inti");
const { hitungBatas, ipDari } = require("./login-cari");

const REGION = "asia-southeast2", EMAIL_MASTER = "codcodan1@gmail.com";
const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 32);
const FV = () => admin.firestore.FieldValue;
const PESAN = { "tidak-ada": "Tautan tidak ditemukan. Minta tautan baru ke tim Tracking.", dicabut: "Tautan sudah dicabut. Hubungi tim Tracking.", kedaluwarsa: "Tautan sudah tidak aktif. Hubungi tim Tracking." };
// Galat tak terduga tidak dibocorkan ke klien tanpa login; hanya dicatat di log fungsi.
const jelas = (opsi, fn) => onCall({ region: REGION, ...opsi }, async (req) => { try { return await fn(req); } catch (er) { if (er instanceof HttpsError) throw er; console.error(er); throw new HttpsError("internal", "Terjadi galat di server. Coba lagi."); } });

async function muatJob(db, jobId) {
  const s = await db.doc(`dj_job/${jobId}`).get(); if (!s.exists) throw new HttpsError("not-found", "Pengiriman tidak ditemukan.");
  return { ref: s.ref, job: s.data() };
}
// Kontak WA admin Tracking untuk tombol "Hubungi admin" di halaman pantau: adminKel dulu, lalu kepala; pengguna aktif pertama yang punya nomor (field telepon).
async function kontakAdmin(db, kel) {
  for (const uid of [...(kel.adminKel || []), ...(kel.kepala || [])].slice(0, 10)) {
    const p = await db.doc(`pengguna/${uid}`).get(), no = p.exists && p.get("status") === "aktif" ? I.nomorWa(p.get("telepon")) : ""; if (no) return no;
  }
  return "";
}
const ringkas = (t) => ({ token: t.token, berlakuSampai: t.berlakuSampai, aktif: t.aktif, jenis: t.jenis });

// adminKel kosong = transisi: anggota aktif kelompok dianggap Admin Tracking
// admin sistem (peran admin aktif) boleh kelola semua kelompok, seperti isKelola() di rules
const profilKel = async (db, uid, kel) => { const p = await db.doc(`pengguna/${uid}`).get(), aktif = p.exists && p.get("status") === "aktif"; return { anggota: aktif && p.get("kelompokDJ") === kel, admin: aktif && p.get("peran") === "admin" }; };

// ---- Admin Tracking / kepala kelompok: buat, perpanjang, cabut tautan ----
exports.djTautan = jelas({}, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const d = req.data || {}, jobId = String(d.jobId || "").slice(0, 200), aksi = d.aksi, jenis = d.jenis;
  if (!jobId || !["buat", "perpanjang", "cabut"].includes(aksi) || !["driver", "pantau"].includes(jenis)) throw new HttpsError("invalid-argument", "Permintaan tidak valid.");
  const db = admin.firestore(); await hitungBatas(db, `uid_${req.auth.uid}`, 120);
  const { ref, job } = await muatJob(db, jobId), kel = await db.doc(`dj_kelompok/${job.kelompokId || "-"}`).get();
  if (!kel.exists || kel.get("profil") !== "tracking") throw new HttpsError("failed-precondition", "Pengiriman ini bukan milik kelompok Tracking.");
  const pk = String(req.auth.token.email || "").toLowerCase() === EMAIL_MASTER ? { admin: true } : await profilKel(db, req.auth.uid, kel.id);
  if (!pk.admin && !I.bolehKelola(req.auth.uid, kel.data(), pk.anggota) && !(aksi === "buat" && pk.anggota)) throw new HttpsError("permission-denied", "Hanya Admin Tracking atau kepala kelompok."); // Ops boleh membagikan tautan (prototipe), perpanjang/cabut tidak
  const now = Date.now(), kunci = jenis === "driver" ? "tautanDriver" : "pantau", lama = ((job.rinci || {})[kunci] || {}).token;
  const ls = lama ? await db.doc(`dj_tautan/${lama}`).get() : null, ld = ls && ls.exists ? ls.data() : null, snap = jenis === "driver" ? I.snapshotDriver(job) : I.snapshotPantau(job, aksi === "cabut" ? "" : await kontakAdmin(db, kel.data()));
  const tulisJob = (o) => ref.update(Object.fromEntries(Object.entries(o).map(([k, v]) => [`rinci.${kunci}.${k}`, v]))); // titik-jalur: tidak menimpa isian lain di tautanDriver
  if (aksi === "cabut") {
    if (!ld) throw new HttpsError("not-found", "Belum ada tautan.");
    await ls.ref.update({ aktif: false }); await tulisJob({ aktif: false }); return { ...ringkas({ ...ld, aktif: false }) };
  }
  if (aksi === "perpanjang") {
    if (!ld || !ld.aktif) throw new HttpsError("failed-precondition", "Tautan belum ada atau sudah dicabut. Buat tautan baru.");
    const baru = I.berlakuPerpanjang(ld.berlakuSampai, now); await ls.ref.update({ berlakuSampai: baru, snapshot: snap }); await tulisJob({ berlakuSampai: baru });
    return ringkas({ ...ld, berlakuSampai: baru });
  }
  if (ld && I.cekTautan(ld, jenis, now) === "") { await ls.ref.update({ snapshot: snap }); return ringkas(ld); } // masih aktif: pakai yang sama
  const t = { token: I.tokenBaru(), jenis, jobId, kelompokId: job.kelompokId, aktif: true, berlakuSampai: jenis === "driver" ? I.berlakuAwal(job, now, kel.get("sla")) : I.terkirim(job) ? now + I.HARI : I.berlakuPantau(now), dibuat: now, dibuatOleh: req.auth.uid, snapshot: snap };
  await db.doc(`dj_tautan/${t.token}`).create(t);
  if (ld && ld.aktif) await ls.ref.update({ aktif: false }); // token lama diganti
  await tulisJob({ token: t.token, berlakuSampai: t.berlakuSampai, aktif: true, dibuat: now, dibuka: FV().delete() });
  return ringkas(t);
});

// ---- Tanpa login: validasi token, batas laju, lalu aksi ----
async function bukaTautan(req, jenis, unggah) {
  const d = req.data || {}, token = String(d.token || "").slice(0, 100), db = admin.firestore(), now = Date.now();
  for (const [k, b] of I.daftarBatas(hash, token, ipDari(req), unggah)) await hitungBatas(db, k, b); // IP lebih dulu: tebakan token memakai jatah IP
  const s = I.tokenValid(token) ? await db.doc(`dj_tautan/${token}`).get() : null, t = s && s.exists ? s.data() : null, alasan = I.cekTautan(t, jenis, now);
  if (alasan) throw new HttpsError("permission-denied", PESAN[alasan], { alasan });
  return { db, now, d, tref: s.ref, t, ...(await muatJob(db, t.jobId)) };
}
const simpanFoto = async (job, jobId, now, mime, b64) => {
  const f = I.periksaFoto(mime, b64); if (!f.ok) throw new HttpsError("invalid-argument", f.alasan);
  const path = `dailyjob/${job.kelompokId}/driver/${jobId}/${now}_${crypto.randomBytes(4).toString("hex")}.${f.ext}`;
  await getStorage().bucket().file(path).save(f.buf, { contentType: mime, resumable: false });
  return path;
};
const rinciOf = (job) => job.rinci || {};

exports.djDriver = jelas({ maxInstances: 20 }, async (req) => {
  const aksi = String((req.data && req.data.aksi) || ""), AKSI = ["lihat", "langkah", "posisi", "foto", "dok", "live", "pod", "kendala"];
  if (!AKSI.includes(aksi)) throw new HttpsError("invalid-argument", "Aksi tidak dikenal.");
  const { db, now, d, tref, t, ref, job } = await bukaTautan(req, "driver", ["foto", "dok", "pod", "kendala"].includes(aksi)), jobId = t.jobId, r = rinciOf(job);
  if (job.status === "batal") throw new HttpsError("permission-denied", "Pengiriman ini dibatalkan. Hubungi tim Tracking.", { alasan: "dibatalkan" });
  const pos = I.koordinat(d.lat, d.lng);
  if (aksi === "lihat") {
    if (!(r.tautanDriver && r.tautanDriver.dibuka)) { await ref.update({ "rinci.tautanDriver.dibuka": now }); await tref.update({ dibuka: now }); }
    return { ok: true, berlakuSampai: t.berlakuSampai, snapshot: I.snapshotDriver(job), posisiW: (r.posisi || {}).w || null };
  }
  if (aksi === "langkah") {
    const i = Number(d.titik), kel = d.langkah === "selesai" && job.kelompokId ? await db.doc(`dj_kelompok/${job.kelompokId}`).get() : null;
    const baru = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref), rr = rinciOf(s.data()), h = I.terapkanLangkah(rr.titik, i, d.langkah, I.stempelWib(now));
      if (h.galat) throw new HttpsError("failed-precondition", h.galat);
      let sla = null;
      if (!h.sama) {
        const up = { "rinci.titik": h.titik, ...(pos ? { "rinci.posisi": { ...pos, w: now } } : {}) };
        // muat terakhir selesai: batas SLA zona jadi masa aktif tautan driver (kesepakatan 29)
        sla = d.langkah === "selesai" && I.muatTerakhir(h.titik, i) ? I.hitungSla(h.titik, kel && kel.exists ? kel.get("sla") : null, now) : null;
        if (sla) { const bs = Date.parse(sla.batas); up["rinci.sla"] = sla; up["rinci.tautanDriver.berlakuSampai"] = bs; tx.update(tref, { berlakuSampai: bs }); }
        tx.update(ref, up);
      }
      return { ...s.data(), rinci: { ...rr, titik: h.titik, ...(sla ? { sla } : {}) }, berlakuSampai: sla ? Date.parse(sla.batas) : undefined };
    });
    return { ok: true, snapshot: I.snapshotDriver(baru), ...(baru.berlakuSampai ? { berlakuSampai: baru.berlakuSampai } : {}) };
  }
  if (aksi === "posisi") {
    if (!pos) throw new HttpsError("invalid-argument", "Lokasi tidak valid.");
    if (!I.posisiBoleh((r.posisi || {}).w, now)) return { ok: true, dicatat: false };
    await ref.update({ "rinci.posisi": { ...pos, w: now } }); await ref.collection("posisi").add({ ...pos, w: now });
    return { ok: true, dicatat: true };
  }
  if (aksi === "foto") {
    if ((r.fotoDriver || []).length >= 60) throw new HttpsError("resource-exhausted", "Jumlah foto sudah mencapai batas. Hubungi tim Tracking.");
    const path = await simpanFoto(job, jobId, now, d.mime, d.data), i = Number(d.titik);
    await ref.update({ "rinci.fotoDriver": FV().arrayUnion({ path, w: now, titik: Number.isInteger(i) ? i : null, ket: I.teks(d.ket, 120) }) });
    return { ok: true, path };
  }
  if (aksi === "dok") { // dokumentasi selesai muat/bongkar: foto surat jalan + jumlah/kemasan/segel (kesepakatan 17, 19)
    const i = Number(d.titik), p = I.periksaDok(d); if (p.galat) throw new HttpsError("invalid-argument", p.galat);
    const cek = I.terapkanDok(rinciOf(job).titik, i, p.meta, d.data ? { path: "", w: now } : null); if (cek.galat) throw new HttpsError("failed-precondition", cek.galat); // periksa dulu agar tidak ada foto yatim
    const path = d.data ? await simpanFoto(job, jobId, now, d.mime, d.data) : null; // tanpa foto: hanya ubah isian
    const baru = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref), rr = rinciOf(s.data()), h = I.terapkanDok(rr.titik, i, p.meta, path ? { path, w: now } : null);
      if (h.galat) throw new HttpsError("failed-precondition", h.galat);
      tx.update(ref, { "rinci.titik": h.titik, ...(pos ? { "rinci.posisi": { ...pos, w: now } } : {}) });
      return { ...s.data(), rinci: { ...rr, titik: h.titik } };
    });
    return { ok: true, snapshot: I.snapshotDriver(baru) };
  }
  if (aksi === "live") { // tautan Share Live Google Maps yang ditempel driver (kesepakatan 17, 20)
    const url = I.urlLive(d.url); if (!url) throw new HttpsError("invalid-argument", "Tautan tidak dikenali. Salin tautan dari Google Maps.");
    await ref.update({ "rinci.liveMaps": { url, w: now } });
    return { ok: true, snapshot: I.snapshotDriver({ ...job, rinci: { ...r, liveMaps: { url, w: now } } }) };
  }
  if (aksi === "pod") {
    const cara = d.cara === "ekspedisi" ? "ekspedisi" : d.cara === "antar" ? "antar" : "", ekspedisi = I.teks(d.ekspedisi, 60).trim(), resi = I.teks(d.resi, 60).trim();
    if (!cara) throw new HttpsError("invalid-argument", "Pilih cara kirim POD asli.");
    if (cara === "ekspedisi" && (!ekspedisi || !resi)) throw new HttpsError("invalid-argument", "Isi nama ekspedisi dan nomor resi.");
    if ((r.podFoto || []).length >= 20) throw new HttpsError("resource-exhausted", "Jumlah foto POD sudah mencapai batas. Hubungi tim Tracking.");
    const path = await simpanFoto(job, jobId, now, d.mime, d.data), minta = I.bisaLunas(r) && d.mintaLunas !== false; // bawaan aktif untuk vendor Hybrid
    await ref.update({ "rinci.podFoto": FV().arrayUnion({ path, w: now }), "rinci.podKirim.cara": cara, "rinci.podKirim.ekspedisi": ekspedisi, "rinci.podKirim.resi": resi, "rinci.podKirim.penerima": I.teks(d.penerima, 80).trim(), "rinci.podKirim.tgl": I.stempelWib(now).slice(0, 10), "rinci.podKirim.mintaLunas": minta, "rinci.podDriver": { w: now } });
    if (minta) await db.runTransaction(async (tx) => { const s = await tx.get(ref), tm = I.terminDiminta(rinciOf(s.data()).termin); if (tm) tx.update(ref, { "rinci.termin": tm }); });
    return { ok: true, path };
  }
  const isi = I.teks(d.teks, 500).trim(); // kendala
  if (isi.length < 3) throw new HttpsError("invalid-argument", "Tulis kendalanya (minimal 3 huruf).");
  if ((await ref.collection("kendala").count().get()).data().count >= 100) throw new HttpsError("resource-exhausted", "Jumlah laporan kendala sudah mencapai batas. Hubungi tim Tracking.");
  const foto = d.data ? await simpanFoto(job, jobId, now, d.mime, d.data) : null;
  await ref.collection("kendala").add({ teks: isi, foto, ...(pos || {}), w: now, status: "buka", dari: "driver", driver: I.teks(r.driver, 80) });
  return { ok: true };
});

// ---- Pantau customer: snapshot tanpa tarif dan posisi terakhir ----
exports.djPantau = jelas({ maxInstances: 20 }, async (req) => {
  const { t, job } = await bukaTautan(req, "pantau", false), p = (job.rinci || {}).posisi;
  return { ok: true, berlakuSampai: t.berlakuSampai, snapshot: t.snapshot || I.snapshotPantau(job), posisi: p && Number.isFinite(p.lat) ? { lat: p.lat, lng: p.lng, w: p.w || null, maps: `https://www.google.com/maps?q=${p.lat},${p.lng}` } : null };
});

// ---- Nomor dokumen berurut per bulan per kelompok: ISL-DIS-2612-0001 ----
exports.djNomor = jelas({}, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const d = req.data || {}, kel = String(d.kelompokId || "").slice(0, 200), jenis = d.jenis;
  if (!kel || !I.JENIS_NOMOR.includes(jenis)) throw new HttpsError("invalid-argument", "Kelompok dan jenis nomor wajib valid.");
  const db = admin.firestore(); await hitungBatas(db, `uid_${req.auth.uid}`, 120);
  const [p, k] = await Promise.all([db.doc(`pengguna/${req.auth.uid}`).get(), db.doc(`dj_kelompok/${kel}`).get()]);
  if (!k.exists) throw new HttpsError("not-found", "Kelompok tidak ditemukan.");
  const master = String(req.auth.token.email || "").toLowerCase() === EMAIL_MASTER, anggota = p.get("status") === "aktif" && (p.get("peran") === "admin" || p.get("kelompokDJ") === kel);
  if (!master && !anggota) throw new HttpsError("permission-denied", "Bukan anggota kelompok ini.");
  const yymm = I.yymmWib(Date.now()), ref = db.doc(`dj_nomor/${kel}_${jenis}_${yymm}`);
  const n = await db.runTransaction(async (tx) => { const s = await tx.get(ref), n = (s.exists ? s.data().n : 0) + 1; tx.set(ref, { n, kelompokId: kel, jenis, yymm }); return n; });
  return { nomor: I.nomorDok(jenis, yymm, n), n };
});
