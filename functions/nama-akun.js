// Direktori nama akun pusat (nama_akun/{uid}): satu nama per akun di semua halaman. Hanya ditulis server (Admin SDK).
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { tulisUlangNama } = require("./nama-akun-tulis");

const EMAIL_MASTER = "codcodan1@gmail.com"; // sama dengan isMaster() di firestore.rules
const NAMA_MASTER = "Ega Mulya Pamungkas"; // hanya nama awal bila dokumen pengguna master belum punya nama
const OPSI = { region: "asia-southeast2" };
const db = () => admin.firestore();
const baris = (x) => ({ nama: String(x.nama || "").trim(), username: String(x.username || ""), email: String(x.email || "").toLowerCase(), peran: x.peran ?? null });
const sama = (a, b) => ["nama", "username", "email", "peran"].every((k) => (a[k] ?? null) === (b[k] ?? null));

// Setiap perubahan pengguna/{uid}: salin ke direktori, sales_publik, Auth; bila nama berganti, tulis ulang catatan Daily Job yang hanya menyimpan nama.
exports.sinkronNamaAkun = onDocumentWritten({ document: "pengguna/{uid}", ...OPSI }, async (ev) => {
  const uid = ev.params.uid, sesudah = ev.data.after.exists ? ev.data.after.data() : null, sebelum = ev.data.before.exists ? ev.data.before.data() : null;
  if (!sesudah) { await db().doc(`nama_akun/${uid}`).delete().catch(() => {}); return; }
  const b = baris(sesudah); if (sebelum && sama(baris(sebelum), b)) return;
  await db().doc(`nama_akun/${uid}`).set(b);
  if (!b.nama) return;
  const sp = await db().doc(`sales_publik/${uid}`).get();
  if (sp.exists && sp.get("nama") !== b.nama) await sp.ref.update({ nama: b.nama });
  await admin.auth().updateUser(uid, { displayName: b.nama }).catch(() => {});
  const lama = sebelum ? String(sebelum.nama || "").trim() : "";
  if (!lama || lama === b.nama) return;
  const r = await tulisUlangNama(db(), { uid, dari: lama, ke: b.nama, kelompok: sesudah.kelompokDJ || null });
  await db().collection("pengguna_log").add({ uid, email: b.email, aksi: "ganti_nama", dari: { nama: lama }, ke: { nama: b.nama, dokumen: r.jumlah, ...(r.lewat ? { lewat: r.lewat } : {}) }, oleh: "sistem", waktu: admin.firestore.FieldValue.serverTimestamp() });
});

/** Isi nama_akun dari semua pengguna (sekali jalan, aman diulang). Akun master dibuatkan dokumen pengguna bila belum ada. Hanya master. */
exports.isiNamaAkun = onCall(OPSI, async (req) => {
  const a = req.auth;
  if (!a || String(a.token.email || "").toLowerCase() !== EMAIL_MASTER) throw new HttpsError("permission-denied", "Hanya master.");
  const ref = db().doc(`pengguna/${a.uid}`), m = await ref.get();
  if (!m.exists) await ref.set({ email: EMAIL_MASTER, nama: NAMA_MASTER, peran: "master", status: "aktif" });
  else if (!String(m.get("nama") || "").trim()) await ref.update({ nama: NAMA_MASTER });
  const s = await db().collection("pengguna").get(); let n = 0;
  for (let i = 0; i < s.docs.length; i += 400) { const bt = db().batch(); s.docs.slice(i, i + 400).forEach((x) => { const d = x.data(); bt.set(db().doc(`nama_akun/${x.id}`), baris(x.id === a.uid && !String(d.nama || "").trim() ? { ...d, nama: NAMA_MASTER } : d)); n++; }); await bt.commit(); }
  return { jumlah: n };
});
