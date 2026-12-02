// Ingatkan PIC job Daily Job (callable ingatkanPicDJ): email lewat antrean dj_email, notifikasi push (FCM), atau hanya dicatat (WhatsApp dibuka klien).
// Pemanggil sah: master, admin, atau kepala divisi kelompok job. Job + kanal yang sama paling cepat tiap 30 menit. Diuji tests/unit/dailyjob-ingatkan.test.js.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { tokenTerbaru, TOKEN_MATI } = require("./dailyjob");
const Q = require("./notif-kuota-jalan");
const U = require("./dailyjob-akun-util");

const EMAIL_MASTER = "codcodan1@gmail.com", NAMA_MASTER = "Ega Mulya", JEDA_MS = 30 * 60e3;
const KANAL = { wa: "WhatsApp", email: "Email", notif: "Notifikasi" }, STATUS = { baru: "dikerjakan", proses: "dikerjakan", tunggu: "tertunda" };
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
const hariJakarta = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(ms));
const tglId = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** Keterangan posisi job: "terlambat N hari", status, atau "tanpa target". */
function keterangan(job, now) {
  const t = job.tglTarget, hari = hariJakarta(now);
  if (t && t < hari) { const n = Math.round((Date.parse(hari) - Date.parse(t)) / 864e5); return `terlambat ${n} hari`; }
  return STATUS[job.status] || "belum selesai";
}
/** Pesan bawaan (sama dengan yang dikirim klien lewat WhatsApp). */
const pesan = (job, picNama, pengirim, now) => `Halo ${picNama}, mohon segera selesaikan job "${job.judul}" (target ${job.tglTarget ? tglId(job.tglTarget) : "belum ada"}, ${keterangan(job, now)}). Terima kasih. — ${pengirim}`;

const BATAS_SESI_DETIK = 87000, SISA_CUSTOMER = 0.7, BATAS_EMAIL_HARIAN = 20; // email pengingat berhenti di 70% kuota harian (30% untuk customer); maksimal 20 per pengirim per hari
const email_sah = (x) => U.emailValid(x) && !String(x).toLowerCase().endsWith("@" + U.DOMAIN);
const GANDA = "Nama PIC ganda di kelompok ini; samakan nama akun di Akun & akses";

/** Pemanggil: sesi masih baru (seperti dailyjob-akun.js), akun aktif, dan akses Daily Job bukan lihat saja. */
async function pemanggil(db, req, now) {
  const a = req.auth; if (!a || (now / 1000 - a.token.auth_time) > BATAS_SESI_DETIK) throw new HttpsError("unauthenticated", "Masuk dulu.");
  const master = String(a.token.email || "").toLowerCase() === EMAIL_MASTER, p = await db.doc(`pengguna/${a.uid}`).get();
  if (!master) {
    if (!p.exists || p.get("status") !== "aktif") throw new HttpsError("permission-denied", "Akun tidak aktif.");
    const dj = (p.get("akses") || {}).dj; if (dj !== undefined && dj < 2) throw new HttpsError("permission-denied", "Akses Daily Job akun ini lihat saja.");
  }
  const kontak = (p.exists && [p.get("emailKontak"), p.get("email")].find(email_sah)) || (master ? a.token.email : "") || "";
  return { uid: a.uid, master, admin: !master && p.get("peran") === "admin", kelompok: (p.exists && p.get("kelompokDJ")) || null, email: kontak, nama: (p.exists && (p.get("nama") || p.get("username"))) || (master ? "Master" : "Atasan") };
}
/** Akun PIC: anggota aktif kelompok job dengan nama sama, atau pemilik (master) yang bisa jadi PIC di semua kelompok. Nama ganda ditolak. */
async function cariPic(db, job) {
  const n = norm(job.pic), s = await db.collection("pengguna").where("kelompokDJ", "==", job.kelompokId || "-").get();
  let cocok = s.docs.filter((x) => x.get("status") === "aktif" && norm(x.get("nama")) === n);
  if (!cocok.length) cocok = (await db.collection("pengguna").where("email", "==", EMAIL_MASTER).get()).docs.filter((x) => norm(x.get("nama") || NAMA_MASTER) === n);
  if (cocok.length > 1) throw new HttpsError("failed-precondition", GANDA);
  return cocok[0] || null;
}
/** Email tujuan: email kontak, lalu email login bila bukan email sintetis akun divisi. */
const emailPic = (p) => [p.get("emailKontak"), p.get("email")].map((x) => String(x || "").trim()).find(email_sah) || "";

/** Syarat email pengingat: jatah customer 30% kuota harian dan batas harian per pengirim. */
async function periksaEmail(db, c, now) {
  const { n, batas } = await Q.pakaiHari(now);
  if (n >= batas * SISA_CUSTOMER) throw new HttpsError("resource-exhausted", "Kuota email hari ini disisihkan untuk customer; pakai WA atau Notifikasi");
  const awal = Date.parse(hariJakarta(now) + "T00:00:00+07:00"), pakai = (await db.collection("dj_email").where("olehUid", "==", c.uid).get()).docs.filter((x) => x.get("tahap") === "pengingat" && (x.get("dibuat") || 0) >= awal).length;
  if (pakai >= BATAS_EMAIL_HARIAN) throw new HttpsError("resource-exhausted", `Batas ${BATAS_EMAIL_HARIAN} email pengingat per hari sudah tercapai; pakai WA atau Notifikasi`);
}
async function kirimEmail(db, jobId, job, pic, c, now) {
  const ke = emailPic(pic); if (!ke) throw new HttpsError("failed-precondition", `${job.pic} belum punya alamat email di Akun & akses.`);
  await periksaEmail(db, c, now);
  return { ke };
}
async function antreEmail(db, jobId, job, pic, c, ke, now) {
  const kunci = `ingat_${jobId}_${now}`, subjek = `Pengingat job: ${job.judul}`.replace(/\s+/g, " ").slice(0, 200);
  await db.collection("dj_email").doc(kunci).create({ kunci, jobRef: jobId, kelompokId: job.kelompokId || null, tahap: "pengingat", olehUid: c.uid, balasKe: c.email || null, customer: job.customer || "", ke, kepada: [ke], subjek, isi: pesan(job, String(pic.get("nama") || job.pic).trim(), c.nama, now), status: "antre", kirimPada: now, dibuat: now });
  return { terkirim: true };
}
async function kirimNotif(db, jobId, job, pic, pengirim, now) {
  const { tetap, usang } = tokenTerbaru((await db.collection("dj_token").where("uid", "==", pic.id).get()).docs);
  await Promise.all(usang.map((d) => d.ref.delete()));
  if (!tetap.length) return { terkirim: false, alasan: "belum-aktif" };
  const kt = keterangan(job, now), r = await admin.messaging().sendEachForMulticast({ tokens: tetap.map((d) => d.get("token")), data: { title: "Pengingat job", body: `${job.judul} (target ${job.tglTarget ? tglId(job.tglTarget) : "belum ada"}, ${kt}). Dari ${pengirim}`, tag: `ingat-${jobId}`, url: "app.html#dailyjob" }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
  const mati = r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? tetap[i] : null)).filter(Boolean);
  await Promise.all(mati.map((d) => d.ref.delete()));
  return r.responses.some((x) => x.success) ? { terkirim: true } : { terkirim: false, alasan: mati.length === tetap.length ? "belum-aktif" : "gagal" };
}
/** Klaim jeda secara atomik (transaksi): cek lalu catat waktu sekarang sebelum mengirim. Mengembalikan nilai lama untuk dipulihkan bila gagal. Nilai masa depan (disusupi) dianggap 0. */
async function klaimJeda(db, ref, kanal, now) {
  return db.runTransaction(async (t) => {
    const lalu0 = +((((await t.get(ref)).get("pengingatTerakhir")) || {})[kanal]) || 0, lalu = lalu0 > now ? 0 : lalu0;
    if (now - lalu < JEDA_MS) throw new HttpsError("resource-exhausted", `Pengingat lewat ${KANAL[kanal]} untuk job ini baru dikirim. Coba lagi ${Math.ceil((JEDA_MS - (now - lalu)) / 60e3)} menit lagi.`);
    t.update(ref, { [`pengingatTerakhir.${kanal}`]: now }); return lalu;
  });
}

/** Inti callable (dipisah supaya bisa diuji). */
async function ingatkan(req, now = Date.now()) {
  const db = admin.firestore(), d = req.data || {}, jobId = String(d.jobId || ""), kanal = String(d.kanal || "");
  if (!jobId || !KANAL[kanal]) throw new HttpsError("invalid-argument", "Job dan kanal pengingat wajib diisi.");
  const c = await pemanggil(db, req, now), ref = db.doc(`dj_job/${jobId}`), js = await ref.get();
  if (!js.exists) throw new HttpsError("not-found", "Job tidak ditemukan.");
  const job = js.data();
  if (!c.master && !c.admin && !(c.kelompok === job.kelompokId && ((await db.doc(`dj_kelompok/${job.kelompokId || "-"}`).get()).get("kepala") || []).includes(c.uid))) throw new HttpsError("permission-denied", "Hanya master, admin, atau kepala divisi kelompok ini yang boleh mengingatkan PIC.");
  if (job.status === "selesai" || job.status === "batal") throw new HttpsError("failed-precondition", "Job ini sudah selesai atau dibatalkan.");
  if (!norm(job.pic)) throw new HttpsError("failed-precondition", "Job ini belum punya PIC.");
  const pic = await cariPic(db, job); if (!pic) throw new HttpsError("failed-precondition", "PIC belum terhubung ke akun");
  const em = kanal === "email" ? await kirimEmail(db, jobId, job, pic, c, now) : null;
  const lalu = await klaimJeda(db, ref, kanal, now), pulih = () => ref.update({ [`pengingatTerakhir.${kanal}`]: lalu }).catch(() => {});
  let r;
  try { r = kanal === "email" ? await antreEmail(db, jobId, job, pic, c, em.ke, now) : kanal === "notif" ? await kirimNotif(db, jobId, job, pic, c.nama, now) : { terkirim: true }; } catch (er) { await pulih(); throw er; }
  if (!r.terkirim) { await pulih(); return r; } // tidak terkirim: jeda tidak terpakai
  await db.collection(`dj_job/${jobId}/aktivitas`).add({ jenis: "pengingat", kanal, oleh: c.nama, uid: c.uid, waktu: now });
  return { ...r, kanal, waktu: now };
}

exports.ingatkan = ingatkan; exports.keterangan = keterangan; exports.pesan = pesan; exports.emailPic = emailPic;
exports.ingatkanPicDJ = onCall({ region: "asia-southeast2" }, async (req) => { try { return await ingatkan(req); } catch (er) { if (er instanceof HttpsError) throw er; console.error(er); throw new HttpsError("internal", "Pengingat belum bisa dikirim. Coba lagi sebentar lagi."); } });
