// Login passkey (WebAuthn): daftar, masuk, daftar perangkat, dan cabut. Koleksi passkey dan passkey_tantangan hanya diakses server (rules menutup klien).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");
const SW = require("@simplewebauthn/server");
const { hitungBatas, ipDari } = require("./login-cari");
const { originDiizinkan, bolehKelolaLain } = require("./passkey-util");
const { wajibSesi } = require("./sesi");

const MAKS_PASSKEY = 5, KADALUWARSA_MS = 5 * 60 * 1000, BATAS_IP = 20, JENDELA_IP_MS = 10 * 60 * 1000;
const opsi = { region: "asia-southeast2", maxInstances: 2, invoker: "public" }; // kecil: kuota CPU; invoker eksplisit agar izin publik terpasang ulang saat deploy
const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex").slice(0, 32);

const asalDari = (req) => {
  const h = (req.rawRequest && req.rawRequest.headers) || {}, a = originDiizinkan(h.origin);
  if (!a) throw new HttpsError("failed-precondition", "Domain tidak diizinkan.");
  return a;
};

const adaHak = async (req, uid) => {
  const [p, s] = await Promise.all([req.auth.uid, uid].map((u) => admin.firestore().doc(`pengguna/${u}`).get()));
  return bolehKelolaLain(req.auth.token, p.exists ? p.data() : null, s.exists ? s.data() : null);
};
const wajibLogin = (req) => wajibSesi(req).uid;
const iso = (t) => (t && t.toDate ? t.toDate().toISOString() : null);
const b64 = (u8) => Buffer.from(u8).toString("base64url");
const dariB64 = (s) => new Uint8Array(Buffer.from(String(s), "base64url"));

async function simpanTantangan(db, { tantangan, uid, jenis, asal }) {
  const id = crypto.randomBytes(18).toString("base64url"), kd = Date.now() + KADALUWARSA_MS;
  await db.doc(`passkey_tantangan/${id}`).set({ tantangan, uid: uid || null, jenis, rpID: asal.rpID, origin: asal.origin, kedaluwarsa: kd, hapusPada: admin.firestore.Timestamp.fromMillis(kd) });
  return id;
}
// Ambil lalu hapus tantangan (sekali pakai) dalam satu transaksi.
async function pakaiTantangan(db, id, jenis) {
  const ref = db.doc(`passkey_tantangan/${String(id || "")}`);
  const d = await db.runTransaction(async (t) => { const s = await t.get(ref); if (s.exists) t.delete(ref); return s.exists ? s.data() : null; });
  if (!d || d.jenis !== jenis || d.kedaluwarsa < Date.now()) throw new HttpsError("deadline-exceeded", "Permintaan kedaluwarsa. Ulangi.");
  return d;
}

const passkeyDaftarMulai = onCall(opsi, async (req) => {
  const uid = wajibLogin(req), asal = asalDari(req), db = admin.firestore();
  await hitungBatas(db, `pk_uid_${uid}`, BATAS_IP, Date.now(), JENDELA_IP_MS);
  const ada = await db.collection("passkey").where("uid", "==", uid).get();
  if (ada.size >= MAKS_PASSKEY) throw new HttpsError("resource-exhausted", "Maksimal 5 perangkat. Hapus salah satu di Pengaturan.");
  const profil = await db.doc(`pengguna/${uid}`).get(), email = String(req.auth.token.email || uid);
  const o = await SW.generateRegistrationOptions({
    rpName: "ISL Hub", rpID: asal.rpID, userID: new TextEncoder().encode(uid), userName: email, userDisplayName: String(profil.get("nama") || email),
    attestationType: "none", excludeCredentials: ada.docs.map((d) => ({ id: d.id, transports: d.get("transports") || undefined })),
    authenticatorSelection: { residentKey: "required", userVerification: "required", authenticatorAttachment: "platform" },
  });
  await simpanTantangan(db, { tantangan: o.challenge, uid, jenis: "daftar", asal });
  return { opsi: o };
});

const passkeyDaftarSelesai = onCall(opsi, async (req) => {
  const uid = wajibLogin(req), asal = asalDari(req), db = admin.firestore(), d = req.data || {};
  if (!d.respons || !d.respons.response) throw new HttpsError("invalid-argument", "Data pendaftaran tidak lengkap.");
  const ada = await db.collection("passkey").where("uid", "==", uid).get();
  if (ada.size >= MAKS_PASSKEY) throw new HttpsError("resource-exhausted", "Maksimal 5 perangkat. Hapus salah satu di Pengaturan.");
  // Tantangan daftar milik uid ini: cari lewat challenge di clientDataJSON.
  let tantangan;
  try { tantangan = JSON.parse(Buffer.from(d.respons.response.clientDataJSON, "base64url").toString()).challenge; } catch { throw new HttpsError("invalid-argument", "Data pendaftaran tidak valid."); }
  const q = await db.collection("passkey_tantangan").where("tantangan", "==", tantangan).where("uid", "==", uid).limit(1).get();
  if (q.empty) throw new HttpsError("deadline-exceeded", "Permintaan kedaluwarsa. Ulangi.");
  const t = await pakaiTantangan(db, q.docs[0].id, "daftar");
  if (t.origin !== asal.origin) throw new HttpsError("failed-precondition", "Domain tidak diizinkan.");
  let v;
  try { v = await SW.verifyRegistrationResponse({ response: d.respons, expectedChallenge: t.tantangan, expectedOrigin: t.origin, expectedRPID: t.rpID, requireUserVerification: true }); }
  catch (er) { console.error(er); throw new HttpsError("invalid-argument", "Pendaftaran biometrik tidak valid. Coba lagi."); }
  if (!v.verified) throw new HttpsError("invalid-argument", "Pendaftaran biometrik tidak valid. Coba lagi.");
  const c = v.registrationInfo.credential, nama = String(d.nama || "").trim().slice(0, 60) || "Perangkat";
  await db.doc(`passkey/${c.id}`).set({ uid, kunciPublik: b64(c.publicKey), counter: c.counter, transports: c.transports || [], rpID: t.rpID, nama, dibuat: admin.firestore.FieldValue.serverTimestamp(), terakhir: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true, id: c.id };
});

const passkeyMasukMulai = onCall(opsi, async (req) => {
  const asal = asalDari(req), db = admin.firestore();
  await hitungBatas(db, `pk_ip_${hash(ipDari(req))}`, BATAS_IP, Date.now(), JENDELA_IP_MS);
  const o = await SW.generateAuthenticationOptions({ rpID: asal.rpID, allowCredentials: [], userVerification: "required" });
  const tantanganId = await simpanTantangan(db, { tantangan: o.challenge, uid: null, jenis: "masuk", asal });
  return { opsi: o, tantanganId };
});

// Nama baru: layanan lama passkeyMasukSelesai kehilangan izin publik (Firebase hanya memasangnya saat fungsi dibuat); nama lama tetap diekspor agar deploy tanpa --force tidak menghapus fungsi.
const passkeyMasukVerifikasi = onCall(opsi, async (req) => {
  const asal = asalDari(req), db = admin.firestore(), d = req.data || {}, r = d.respons;
  await hitungBatas(db, `pk_ip_${hash(ipDari(req))}`, BATAS_IP, Date.now(), JENDELA_IP_MS);
  if (!r || !r.id || !r.response) throw new HttpsError("invalid-argument", "Data masuk tidak lengkap.");
  const t = await pakaiTantangan(db, d.tantanganId, "masuk");
  const ref = db.doc(`passkey/${String(r.id)}`), s = await ref.get();
  if (!s.exists) throw new HttpsError("not-found", "passkey-dicabut");
  const p = s.data();
  if (p.rpID !== t.rpID || t.origin !== asal.origin) throw new HttpsError("failed-precondition", "Domain tidak diizinkan.");
  let v;
  try { v = await SW.verifyAuthenticationResponse({ response: r, expectedChallenge: t.tantangan, expectedOrigin: t.origin, expectedRPID: t.rpID, requireUserVerification: true, credential: { id: s.id, publicKey: dariB64(p.kunciPublik), counter: p.counter || 0, transports: p.transports || undefined } }); }
  catch (er) { console.error(er); throw new HttpsError("unauthenticated", "Biometrik tidak dikenali. Coba lagi atau masuk dengan kata sandi."); }
  if (!v.verified) throw new HttpsError("unauthenticated", "Biometrik tidak dikenali. Coba lagi atau masuk dengan kata sandi.");
  let aktif = true;
  try { const u = await admin.auth().getUser(p.uid); aktif = !u.disabled; } catch { aktif = false; }
  const prof = aktif ? await db.doc(`pengguna/${p.uid}`).get() : null;
  if (!aktif || (prof.exists && prof.get("status") === "nonaktif")) throw new HttpsError("permission-denied", "Akun tidak aktif.");
  await ref.update({ counter: v.authenticationInfo.newCounter, terakhir: admin.firestore.FieldValue.serverTimestamp() });
  return { token: await admin.auth().createCustomToken(p.uid) };
});

const passkeyDaftarSaya = onCall(opsi, async (req) => {
  const me = wajibLogin(req), uid = String((req.data && req.data.uid) || "") || me;
  if (uid !== me && !(await adaHak(req, uid))) throw new HttpsError("permission-denied", "Tidak berhak melihat perangkat akun lain.");
  const q = await admin.firestore().collection("passkey").where("uid", "==", uid).get();
  const daftar = q.docs.map((x) => ({ id: x.id, nama: x.get("nama") || "Perangkat", dibuat: iso(x.get("dibuat")), terakhir: iso(x.get("terakhir")) }));
  daftar.sort((a, b) => String(b.terakhir || "").localeCompare(String(a.terakhir || "")));
  return { daftar };
});

const passkeyHapus = onCall(opsi, async (req) => {
  const me = wajibLogin(req), db = admin.firestore(), d = req.data || {}, id = String(d.id || ""), uidT = String(d.uid || "");
  if (!id && !uidT) throw new HttpsError("invalid-argument", "Pilih perangkat yang akan dihapus.");
  let refs, uid;
  if (id) {
    const s = await db.doc(`passkey/${id}`).get();
    if (!s.exists) return { ok: true, jumlah: 0 };
    uid = s.get("uid");
    if (uid !== me && !(await adaHak(req, uid))) throw new HttpsError("permission-denied", "Tidak berhak menghapus perangkat ini.");
    refs = [s.ref];
  } else {
    uid = uidT;
    if (uid !== me && !(await adaHak(req, uid))) throw new HttpsError("permission-denied", "Hanya master atau admin yang boleh mencabut perangkat akun lain.");
    refs = (await db.collection("passkey").where("uid", "==", uid).get()).docs.map((x) => x.ref);
  }
  const b = db.batch(); refs.forEach((r) => b.delete(r)); await b.commit();
  if (refs.length) await db.collection("pengguna_log").add({ uid, email: null, aksi: "cabut-passkey", dari: { jumlah: refs.length }, ke: null, oleh: req.auth.token.email || me, waktu: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true, jumlah: refs.length };
});

module.exports = { passkeyDaftarMulai, passkeyDaftarSelesai, passkeyMasukMulai, passkeyMasukVerifikasi, passkeyMasukSelesai: passkeyMasukVerifikasi, passkeyDaftarSaya, passkeyHapus };
