// Absensi karyawan: absen masuk/pulang (jam server, zona GPS), dinas luar, dan fungsi terjadwal. Koleksi absensi* hanya ditulis di sini (rules menutup klien).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
require("./admin-ns");
const { tokenTerbaru, TOKEN_MATI } = require("./dailyjob");
const I = require("./absensi-inti");

const EMAIL_MASTER = "codcodan1@gmail.com";
// yang memulai lembur diberi waktu lebih panjang untuk pulang
const batasDok = (s, tpl) => (s.get("lemburMulai") ? I.batasLemburMs : I.batasPulangMs)(s.get("tanggal"), tpl);
const opsi = { region: "asia-southeast2", maxInstances: 2 }; // kecil: kuota CPU region project hampir habis
const jadwal = (schedule) => ({ schedule, timeZone: "Asia/Jakarta", region: "asia-southeast2", maxInstances: 1 });
const KANTOR = { id: "kantor", nama: "Kantor", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: false, semuaZona: true };
const TOLERANSI_AWAL = 15;

const PESAN_NONAKTIF = "Absensi sedang nonaktif.";
let cacheAktif = null; // {v, t}: saklar pengaturan/fitur.absensi, dibaca ulang tiap 60 detik per instance
/** Saklar Absensi (Pengaturan › Fitur aplikasi); dokumen/field tidak ada = nonaktif. */
async function absensiAktif(db) {
  const now = Date.now();
  if (I.cacheMasihBerlaku(cacheAktif, now, 60e3)) return cacheAktif.v;
  const v = I.saklarAbsensi((await db.doc("pengaturan/fitur").get()).data());
  cacheAktif = { v, t: now };
  return v;
}
const wajibAktif = async (db) => { if (!(await absensiAktif(db))) throw new HttpsError("failed-precondition", PESAN_NONAKTIF); };

const wajibLogin = (req) => { if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu."); return req.auth.uid; };
const dokId = (uid, tgl) => `${uid}_${tgl}`;
const ts = (ms) => admin.firestore.Timestamp.fromMillis(ms);
const bacaDb = (db) => ({ get: (x) => x.get(), getAll: (...r) => db.getAll(...r) }); // antarmuka mirip transaksi untuk bacaan di luar transaksi
const input = (fn) => { try { return fn(); } catch (e) { throw e instanceof I.GalatInput ? new HttpsError("invalid-argument", e.message) : e; } };

/** Pemanggil: akun aktif (master tanpa dokumen tetap sah). pengurus = master, admin, atau hrd aktif. */
async function pemanggil(db, req) {
  const uid = wajibLogin(req), master = String(req.auth.token.email || "").toLowerCase() === EMAIL_MASTER;
  const p = await db.doc(`pengguna/${uid}`).get();
  if (!master && (!p.exists || p.get("status") !== "aktif")) throw new HttpsError("permission-denied", "Akun tidak aktif.");
  const peran = p.exists ? p.get("peran") : null;
  return { uid, nama: (p.exists && p.get("nama")) || (master ? "Master" : "Karyawan"), pengurus: master || peran === "admin" || peran === "hrd" };
}
const templateDari = (id, d) => ({ id, nama: d.nama || id, mulai: d.mulai, selesai: d.selesai, hari: Array.isArray(d.hari) ? d.hari : [1, 2, 3, 4, 5], zonaIds: Array.isArray(d.zonaIds) ? d.zonaIds : [], bebasLokasi: !!d.bebasLokasi });
const templateSah = (t) => I.hhmmKeMenit(t.mulai) !== null && I.hhmmKeMenit(t.selesai) !== null;
async function ambilToleransi(db, t) { const s = await t.get(db.doc("pengaturan/absensi")); const v = s.exists ? s.get("toleransi") : null; return typeof v === "number" && v >= 0 ? v : TOLERANSI_AWAL; }
async function ambilTemplate(db, t, uid, idPaksa) {
  let id = idPaksa;
  if (!id) { const pn = await t.get(db.doc(`absensi_penugasan/${uid}`)); id = (pn.exists && pn.get("templateId")) || KANTOR.id; }
  const s = await t.get(db.doc(`absensi_template/${id}`));
  if (s.exists && templateSah(s.data())) return templateDari(id, s.data());
  if (id === KANTOR.id) return KANTOR; // bawaan bila belum disimpan
  return idPaksa ? KANTOR : ambilTemplate(db, t, uid, KANTOR.id);
}
async function ambilZona(db, t, tpl) {
  const ids = tpl.zonaIds.slice(0, 30); // getAll() tanpa argumen melempar galat: template tanpa zona = tidak ada zona
  const snap = tpl.semuaZona ? (await t.get(db.collection("absensi_zona"))).docs : ids.length ? (await t.getAll(...ids.map((z) => db.doc(`absensi_zona/${z}`)))).filter((s) => s.exists) : [];
  return snap.map((s) => ({ id: s.id, nama: s.get("nama") || s.id, lat: s.get("lat"), lng: s.get("lng"), radius: s.get("radius") })).filter((z) => typeof z.lat === "number" && typeof z.lng === "number" && typeof z.radius === "number");
}

/** Kirim push FCM (token absensi_token) ke daftar uid; gagal tidak boleh menggagalkan proses utama. */
async function kirimPush(db, uids, m) {
  try {
    const tokens = [];
    for (let i = 0; i < uids.length; i += 10) tokens.push(...(await db.collection("absensi_token").where("uid", "in", uids.slice(i, i + 10)).get()).docs);
    if (!tokens.length) return;
    const { tetap, usang } = tokenTerbaru(tokens);
    await Promise.all(usang.map((d) => d.ref.delete()));
    const r = await admin.messaging().sendEachForMulticast({ tokens: tetap.map((d) => d.get("token")), data: { title: m.title, body: m.body, tag: m.tag, url: m.url }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
    await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? tetap[i].ref.delete() : null)));
  } catch (e) { console.error("kirimPush absensi gagal", e.message); }
}
/** Uid pengurus aktif (master, admin, hrd) selain yang dikecualikan. */
async function uidPengurus(db, kecuali) {
  const [a, h, m] = await Promise.all(["admin", "hrd"].map((p) => db.collection("pengguna").where("peran", "==", p).get()).concat(db.collection("pengguna").where("email", "==", EMAIL_MASTER).get()));
  return [...new Set([...a.docs, ...h.docs, ...m.docs].filter((d) => d.get("status") === "aktif" && d.id !== kecuali).map((d) => d.id))];
}
const tglId = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** Dokumen dinas baru; hari H diajukan setelah 14.00 WIB (atau hari yang sudah lewat) langsung disetujui otomatis. */
const dokDinas = (p, d, nowMs) => {
  const oto = I.langsungSetuju(d.tanggal, nowMs);
  return { uid: p.uid, nama: p.nama, tanggal: d.tanggal, jenisTujuan: d.jenisTujuan, namaTujuan: d.namaTujuan, kontakNama: d.kontakNama, kontakHp: d.kontakHp, alamat: d.alamat, lat: d.lat, lng: d.lng, kebutuhan: d.kebutuhan, alasan: d.alasan, lampiran: d.lampiran, status: oto ? "disetujui" : "menunggu", otomatis: oto, catatanHrd: "", diputusOleh: null, diputusPada: oto ? ts(nowMs) : null, dibuat: ts(nowMs) };
};
/** Semua dinas uid pada tanggal; status disaring di memori agar tanpa indeks gabungan. */
async function dinasTanggal(db, t, uid, tgl) { return (await t.get(db.collection("absensi_dinas").where("uid", "==", uid).where("tanggal", "==", tgl))).docs; }
const aktif = (docs) => docs.find((d) => ["menunggu", "disetujui"].includes(d.get("status"))) || null;
const titik = (d, nowMs, zona, jarak, foto) => ({ jam: ts(nowMs), lat: d.lat, lng: d.lng, akurasi: d.akurasi, zonaId: zona ? zona.id : null, jarak, foto });
function cekTitik(d) {
  input(() => { I.koordinat(d.lat, d.lng); });
  if (typeof d.akurasi !== "number" || !(d.akurasi >= 0)) throw new HttpsError("invalid-argument", "Akurasi lokasi tidak valid.");
  if (d.akurasi > I.MAKS_AKURASI) throw new HttpsError("failed-precondition", "akurasi");
}
/** Foto harus bernama sah untuk tanggal dokumen, benar-benar ada di Storage, dan dibuat <= 15 menit lalu. */
async function cekFoto(foto, uid, jenis, tgl, nowMs) {
  const salah = new HttpsError("invalid-argument", "Foto tidak valid.");
  if (!I.fotoSah(foto, uid, jenis, tgl)) throw salah;
  const f = admin.storage().bucket().file(foto);
  const [ada] = await f.exists(); if (!ada) throw salah;
  const [m] = await f.getMetadata(); if (!I.fotoSegar(Date.parse(m.timeCreated), nowMs)) throw salah;
}

const absenMasuk = onCall(opsi, async (req) => {
  const db = admin.firestore(); await wajibAktif(db);
  const p = await pemanggil(db, req), d = req.data || {}, uid = p.uid;
  cekTitik(d);
  const now = Date.now(), tpl = await ambilTemplate(db, bacaDb(db), uid), tgl = I.tanggalDokMasuk(now, tpl), menit = I.menitMasukDok(now, tgl);
  await cekFoto(d.foto, uid, "masuk", tgl, now);
  const dinasBaru = d.dinas ? input(() => I.validasiDinas({ ...d.dinas, tanggal: tgl }, uid, tgl)) : null; // absen dinas selalu untuk tanggal dokumen
  const hasil = await db.runTransaction(async (t) => {
    const ref = db.doc(`absensi/${dokId(uid, tgl)}`), ada = await t.get(ref);
    if (ada.exists && !ada.get("dibatalkan")) throw new HttpsError("already-exists", "Sudah absen masuk hari ini.");
    const toleransi = await ambilToleransi(db, t);
    if (!tpl.hari.includes(I.hariIso(tgl))) throw new HttpsError("failed-precondition", "libur");
    if (I.terlaluPagi(menit, tpl.mulai)) throw new HttpsError("failed-precondition", "terlalu-pagi");
    const bebasTelat = !!(ada.exists && ada.get("dibatalkan")); // absen ulang setelah dinas ditolak di hari H: tidak dihitung terlambat
    const zona = tpl.bebasLokasi ? [] : await ambilZona(db, t, tpl), c = I.cekZona(d.lat, d.lng, zona);
    let status, telatMenit = 0, dinasId = null, dinasRef = null, dinasData = null, z = null, jarak = 0;
    if (tpl.bebasLokasi || c.dalam) {
      ({ status, telatMenit } = I.statusMasuk(menit, tpl.mulai, toleransi, bebasTelat)); z = c.dalam; jarak = c.dalam ? c.dalam.jarak : 0;
    } else {
      jarak = c.terdekat ? c.terdekat.jarak : 0;
      const semua = await dinasTanggal(db, t, uid, tgl), dn = aktif(semua);
      if (dn) { dinasId = dn.id; }
      else if (semua.some((x) => x.get("status") === "ditolak")) throw new HttpsError("failed-precondition", "dinas-ditolak"); // tidak bisa diakali dengan formulir baru
      else if (dinasBaru) {
        dinasRef = dinasBaru.id ? db.doc(`absensi_dinas/${dinasBaru.id}`) : db.collection("absensi_dinas").doc();
        if (dinasBaru.id && (await t.get(dinasRef)).exists) throw new HttpsError("already-exists", "ID pengajuan sudah dipakai.");
        dinasId = dinasRef.id; dinasData = dokDinas(p, dinasBaru, now);
      } else throw new HttpsError("failed-precondition", "perlu-dinas", { jarak, zona: c.terdekat ? c.terdekat.nama : null });
      status = "dinas";
    }
    if (dinasRef) t.set(dinasRef, dinasData);
    t.set(ref, { uid, nama: p.nama, tanggal: tgl, templateId: tpl.id, masuk: titik(d, now, z, jarak, d.foto), pulang: null, status, telatMenit, pulangStatus: null, dinasId, bebasTelat, dibatalkan: false });
    return { status, telatMenit, dinasId, dinasBaru: !!dinasRef, zona: z ? z.nama : null, jarak, tanggal: tgl };
  });
  if (hasil.dinasBaru) kirimPush(db, await uidPengurus(db, uid), { title: "Dinas luar baru", body: `${p.nama} mengajukan dinas luar ${tglId(tgl)}.`, tag: "absensi-dinas", url: "app.html#absensi" });
  return { status: hasil.status, telatMenit: hasil.telatMenit, dinasId: hasil.dinasId, zona: hasil.zona, jarak: hasil.jarak, tanggal: hasil.tanggal };
});

const absenPulang = onCall(opsi, async (req) => {
  const db = admin.firestore(); await wajibAktif(db);
  const p = await pemanggil(db, req), d = req.data || {}, uid = p.uid;
  cekTitik(d);
  const now = Date.now(), tgl = I.tanggalWib(now);
  return db.runTransaction(async (t) => {
    // dokumen hari ini atau kemarin (shift lewat tengah malam): ambil yang sudah masuk dan belum pulang
    const refs = [tgl, I.tambahHari(tgl, -1)].map((x) => db.doc(`absensi/${dokId(uid, x)}`)), ada = (await t.getAll(...refs)).filter((x) => x.exists && x.get("masuk") && !x.get("dibatalkan"));
    if (!ada.length) throw new HttpsError("failed-precondition", "Belum absen masuk.");
    const s = ada.find((x) => !x.get("pulang"));
    if (!s) throw new HttpsError("already-exists", "Sudah absen pulang.");
    const tpl = await ambilTemplate(db, t, uid, s.get("templateId")), tglDok = s.get("tanggal"), awal = now < I.selesaiMs(tglDok, tpl);
    // lewat batas (selesai + 6 jam untuk shift malam, atau akhir hari) atau sudah ditutup "tidak_absen": jangan ditimpa
    if (s.get("pulangStatus") === "tidak_absen" || now >= batasDok(s, tpl)) throw new HttpsError("failed-precondition", "Batas absen pulang sudah lewat.");
    // pulang biasa akan menghapus kesempatan mengajukan lembur
    if (s.get("lemburMulai")) throw new HttpsError("failed-precondition", "lembur-berjalan");
    if (awal && d.awal !== true) throw new HttpsError("failed-precondition", "pulang-awal");
    await cekFoto(d.foto, uid, "pulang", tglDok, now);
    const zona = tpl.bebasLokasi ? [] : await ambilZona(db, t, tpl), c = I.cekZona(d.lat, d.lng, zona);
    const pulangStatus = awal ? "awal" : "normal";
    t.update(s.ref, { pulang: titik(d, now, c.dalam, c.dalam ? c.dalam.jarak : (c.terdekat ? c.terdekat.jarak : 0), d.foto), pulangStatus });
    return { pulangStatus, tanggal: tglDok };
  });
});

const ajukanDinas = onCall(opsi, async (req) => {
  const db = admin.firestore(); await wajibAktif(db);
  const p = await pemanggil(db, req), now = Date.now(), tgl = I.tanggalWib(now);
  const dn = input(() => I.validasiDinas(req.data, p.uid, tgl));
  const ref = dn.id ? db.doc(`absensi_dinas/${dn.id}`) : db.collection("absensi_dinas").doc();
  await db.runTransaction(async (t) => {
    if (aktif(await dinasTanggal(db, t, p.uid, dn.tanggal))) throw new HttpsError("already-exists", "Sudah ada dinas luar aktif di tanggal itu.");
    if (dn.id && (await t.get(ref)).exists) throw new HttpsError("already-exists", "ID pengajuan sudah dipakai.");
    t.set(ref, dokDinas(p, dn, now));
  });
  kirimPush(db, await uidPengurus(db, p.uid), { title: "Dinas luar baru", body: `${p.nama} mengajukan dinas luar ${tglId(dn.tanggal)}.`, tag: "absensi-dinas", url: "app.html#absensi" });
  return { id: ref.id };
});

const putuskanDinas = onCall(opsi, async (req) => {
  const db = admin.firestore(), p = await pemanggil(db, req), d = req.data || {};
  if (!p.pengurus) throw new HttpsError("permission-denied", "Hanya HRD, admin, dan master.");
  if (typeof d.id !== "string" || !/^[A-Za-z0-9_-]{1,60}$/.test(d.id) || typeof d.setuju !== "boolean") throw new HttpsError("invalid-argument", "Data keputusan tidak valid.");
  const catatan = input(() => I.str(d.catatan, "Catatan", !d.setuju));
  if (!d.setuju && !catatan) throw new HttpsError("invalid-argument", "Catatan wajib diisi saat menolak.");
  const now = Date.now(), tgl = I.tanggalWib(now), ref = db.doc(`absensi_dinas/${d.id}`);
  const dn = await db.runTransaction(async (t) => {
    const s = await t.get(ref);
    if (!s.exists) throw new HttpsError("not-found", "Pengajuan tidak ditemukan.");
    if (s.get("uid") === p.uid) throw new HttpsError("permission-denied", "Pengajuan sendiri diputus orang lain.");
    if (s.get("status") !== "menunggu") throw new HttpsError("failed-precondition", "Pengajuan sudah diputus.");
    const abs = !d.setuju ? await t.get(db.doc(`absensi/${dokId(s.get("uid"), s.get("tanggal"))}`)) : null;
    const tpl = abs && abs.exists && abs.get("dinasId") === d.id && !abs.get("dibatalkan") && !abs.get("pulang") ? await ambilTemplate(db, t, s.get("uid"), abs.get("templateId")) : null;
    t.update(ref, { status: d.setuju ? "disetujui" : "ditolak", catatanHrd: catatan, diputusOleh: p.uid, diputusPada: ts(now), otomatis: false });
    // ditolak saat absen dinas belum pulang dan masih jam kerja: batalkan absen (absen ulang diizinkan, tidak terlambat); selain itu hanya status dinas
    if (tpl && now < I.selesaiMs(abs.get("tanggal"), tpl)) t.update(abs.ref, { dibatalkan: true, bebasTelat: true });
    return s.data();
  });
  kirimPush(db, [dn.uid], { title: d.setuju ? "Dinas luar disetujui" : "Dinas luar ditolak", body: d.setuju ? `Dinas luar ${tglId(dn.tanggal)} disetujui.` : `Dinas luar ${tglId(dn.tanggal)} ditolak: ${catatan}`.slice(0, 200), tag: "absensi-dinas-putus", url: "app.html#absen" });
  return { ok: true };
});

/** Daftar akun aktif untuk halaman pengurus (nama, jabatan, peran, tanggal dibuat); tanpa email. HRD tidak boleh membaca koleksi pengguna langsung. */
const absensiKaryawan = onCall(opsi, async (req) => {
  const db = admin.firestore(), p = await pemanggil(db, req);
  if (!p.pengurus) throw new HttpsError("permission-denied", "Hanya HRD, admin, dan master.");
  return (await db.collection("pengguna").where("status", "==", "aktif").get()).docs.filter((x) => x.get("peran")).map((x) => {
    const b = x.get("dibuat");
    return { uid: x.id, nama: String(x.get("nama") || x.get("displayName") || "").trim(), jabatan: x.get("jabatan") || (x.get("akses") && x.get("akses").jabatan) || "", status: x.get("status"), peran: x.get("peran"), dibuat: b && b.toMillis ? new Date(b.toMillis()).toISOString() : null };
  });
});

/** 14.00 WIB: pengajuan dinas hari ini yang belum ditanggapi disetujui otomatis. */
const absenSetujuOtomatis = onSchedule(jadwal("0 14 * * *"), async () => {
  const db = admin.firestore(); if (!(await absensiAktif(db))) return;
  const now = Date.now(), tgl = I.tanggalWib(now);
  const s = (await db.collection("absensi_dinas").where("tanggal", "==", tgl).get()).docs.filter((x) => x.get("status") === "menunggu");
  await Promise.all(s.map((x) => x.ref.update({ status: "disetujui", otomatis: true, diputusOleh: null, diputusPada: ts(now) })));
  await Promise.all(s.map((x) => kirimPush(db, [x.get("uid")], { title: "Dinas luar disetujui", body: `Dinas luar ${tglId(tgl)} disetujui otomatis.`, tag: "absensi-dinas-putus", url: "app.html#absen" })));
});

/** Tiap 30 menit: yang sudah masuk tetapi belum pulang diingatkan pada jam selesai dan +30 menit. */
const absenPengingat = onSchedule(jadwal("*/30 * * * *"), async () => {
  const db = admin.firestore(); if (!(await absensiAktif(db))) return;
  const now = Date.now(), tgl = I.tanggalWib(now), cache = new Map();
  const dokumen = [...(await db.collection("absensi").where("tanggal", "==", tgl).get()).docs, ...(await db.collection("absensi").where("tanggal", "==", I.tambahHari(tgl, -1)).get()).docs]
    .filter((x) => x.get("masuk") && !x.get("pulang") && !x.get("dibatalkan") && !x.get("lemburMulai"));
  const perlu = [];
  for (const x of dokumen) {
    const id = x.get("templateId") || KANTOR.id;
    if (!cache.has(id)) { const s = await db.doc(`absensi_template/${id}`).get(); cache.set(id, s.exists && templateSah(s.data()) ? templateDari(id, s.data()) : KANTOR); }
    const no = I.noPengingat(now, I.selesaiMs(x.get("tanggal"), cache.get(id)));
    if (no) perlu.push(x.get("uid"));
  }
  if (perlu.length) await kirimPush(db, [...new Set(perlu)], { title: "Jangan lupa absen pulang", body: "Jam kerja sudah selesai. Buka Absen untuk pulang atau mulai lembur.", tag: "absensi-pulang", url: "app.html#absen" });
});

/** 06.00 WIB: tutup hari kemarin (tidak absen pulang; hari kerja tanpa masuk = tidak hadir). */
const absenTutupHari = onSchedule(jadwal("0 6 * * *"), async () => {
  const db = admin.firestore(); if (!(await absensiAktif(db))) return;
  const now = Date.now(), kemarin = I.tambahHari(I.tanggalWib(now), -1), cache = new Map();
  const tplDari = async (id) => { if (!cache.has(id)) { const s = await db.doc(`absensi_template/${id}`).get(); cache.set(id, s.exists && templateSah(s.data()) ? templateDari(id, s.data()) : KANTOR); } return cache.get(id); };
  // kemarin dan lusa: shift lewat tengah malam baru lewat batasnya (selesai + 6 jam) setelah lari 06.00 berikutnya
  for (const tgl of [I.tambahHari(kemarin, -1), kemarin]) {
    for (const x of (await db.collection("absensi").where("tanggal", "==", tgl).get()).docs) {
      const lewat = () => tplDari(x.get("templateId") || KANTOR.id).then((tp) => now >= batasDok(x, tp));
      // dinas ditolak dan tidak absen ulang: hari itu tidak hadir (data masuk lama disimpan terpisah)
      if (x.get("dibatalkan")) { if (await lewat()) await x.ref.update({ status: "tidak_hadir", dibatalkan: false, masukDibatalkan: x.get("masuk"), masuk: null, pulang: null, pulangStatus: null, telatMenit: 0 }); continue; }
      if (!x.get("masuk") || x.get("pulang") || x.get("pulangStatus")) continue;
      if (await lewat()) await x.ref.update({ pulangStatus: "tidak_absen" });
    }
  }
  const hari = I.hariIso(kemarin), akhir = I.msWib(I.tambahHari(kemarin, 1), 0);
  const [peng, pn, ada] = await Promise.all([db.collection("pengguna").where("status", "==", "aktif").get(), db.collection("absensi_penugasan").get(), db.collection("absensi").where("tanggal", "==", kemarin).get()]);
  const tugas = new Map(pn.docs.map((x) => [x.id, x.get("templateId")])), sudah = new Set(ada.docs.map((x) => x.get("uid")));
  for (const u of peng.docs) {
    const dibuat = u.get("dibuat"), ms = dibuat && dibuat.toMillis ? dibuat.toMillis() : 0;
    if (sudah.has(u.id) || String(u.get("email") || "").toLowerCase() === EMAIL_MASTER || (ms && ms >= akhir)) continue;
    const tid = tugas.get(u.id) || KANTOR.id, tpl = await tplDari(tid);
    if (!tpl.hari.includes(hari)) continue;
    await db.doc(`absensi/${dokId(u.id, kemarin)}`).create({ uid: u.id, nama: u.get("nama") || "Karyawan", tanggal: kemarin, templateId: tpl.id, masuk: null, pulang: null, status: "tidak_hadir", telatMenit: 0, pulangStatus: null, dinasId: null, bebasTelat: false, dibatalkan: false }).catch((e) => { if (e.code !== 6) throw e; });
  }
});

module.exports = { absenMasuk, absenPulang, ajukanDinas, putuskanDinas, absensiKaryawan, absenSetujuOtomatis, absenPengingat, absenTutupHari };
// dipakai absensi-wifi.js; non-enumerable supaya index.js tidak mengekspornya sebagai fungsi
Object.defineProperty(module.exports, "bantu", { value: { opsi, KANTOR, pemanggil, wajibAktif, ambilTemplate, ambilToleransi, ambilZona, bacaDb, cekTitik, kirimPush, uidPengurus, dokId, ts, input, batasDok, tglId } });
