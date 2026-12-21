// Inti absensi bersama (satu jalur tulis) untuk absensi.js dan absen-depo.js: template, zona, foto, absen masuk/pulang, dinas luar. Bukan ekspor fungsi.
const { HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const { tokenTerbaru, TOKEN_MATI } = require("./dailyjob");
const I = require("./absensi-inti");
const D = require("./absen-depo-inti");

const EMAIL_MASTER = "codcodan1@gmail.com";
const KANTOR = { id: "kantor", nama: "Kantor", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: false, semuaZona: true };
const TOLERANSI_AWAL = 15;
const GalatAbsen = D.GalatAbsen;

let cacheAktif = null; // {v, t}: saklar pengaturan/fitur.absensi, dibaca ulang tiap 60 detik per instance
/** Saklar Absensi (Pengaturan › Fitur aplikasi); dokumen/field tidak ada = nonaktif. */
async function absensiAktif(db) {
  const now = Date.now();
  if (I.cacheMasihBerlaku(cacheAktif, now, 60e3)) return cacheAktif.v;
  const v = I.saklarAbsensi((await db.doc("pengaturan/fitur").get()).data());
  cacheAktif = { v, t: now };
  return v;
}
const wajibAktif = async (db) => { if (!(await absensiAktif(db))) throw new HttpsError("failed-precondition", "Absensi sedang nonaktif."); };

const wajibLogin = (req) => { if (!req.auth) throw new HttpsError("unauthenticated", "Masuk dulu."); return req.auth.uid; };
const dokId = (uid, tgl) => `${uid}_${tgl}`;
const ts = (ms) => admin.firestore.Timestamp.fromMillis(ms);
const bacaDb = (db) => ({ get: (x) => x.get(), getAll: (...r) => db.getAll(...r) }); // antarmuka mirip transaksi untuk bacaan di luar transaksi
const input = (fn) => { try { return fn(); } catch (e) { throw e instanceof I.GalatInput ? new HttpsError("invalid-argument", e.message) : e; } };
const inputAbsen = (fn) => { try { return fn(); } catch (e) { throw D.dariInput(e); } };

/** Pemanggil callable: akun aktif (master tanpa dokumen tetap sah). pengurus = master, admin, atau hrd aktif. */
async function pemanggil(db, req) {
  const uid = wajibLogin(req), master = String(req.auth.token.email || "").toLowerCase() === EMAIL_MASTER;
  const p = await db.doc(`pengguna/${uid}`).get();
  if (!master && (!p.exists || p.get("status") !== "aktif")) throw new HttpsError("permission-denied", "Akun tidak aktif.");
  const peran = p.exists ? p.get("peran") : null;
  return { uid, nama: (p.exists && p.get("nama")) || (master ? "Master" : "Karyawan"), pengurus: master || peran === "admin" || peran === "hrd", kelompok: (p.exists && p.get("kelompokDJ")) || null };
}
const templateDari = (id, d) => ({ id, nama: d.nama || id, mulai: d.mulai, selesai: d.selesai, hari: Array.isArray(d.hari) ? d.hari : [1, 2, 3, 4, 5], zonaIds: Array.isArray(d.zonaIds) ? d.zonaIds : [], bebasLokasi: !!d.bebasLokasi });
const templateSah = (t) => I.hhmmKeMenit(t.mulai) !== null && I.hhmmKeMenit(t.selesai) !== null;
async function ambilToleransi(db, t) { const s = await t.get(db.doc("pengaturan/absensi")); const v = s.exists ? s.get("toleransi") : null; return typeof v === "number" && v >= 0 ? v : TOLERANSI_AWAL; }
async function ambilTemplate(db, t, uid, idPaksa) {
  let id = idPaksa;
  if (!id) { const pn = await t.get(db.doc(`absensi_penugasan/${uid}`)); id = (pn.exists && pn.get("templateId")) || KANTOR.id; }
  const s = await t.get(db.doc(`absensi_template/${id}`));
  if (s.exists && templateSah(s.data())) return D.shiftDariTemplate(id) ? { ...templateDari(id, s.data()), hari: D.templateDepoBawaan(id).hari } : templateDari(id, s.data()); // jadwal DEPO yang menentukan hari kerja
  if (D.templateDepoBawaan(id)) return D.templateDepoBawaan(id); // HRD belum mengatur template depo
  if (id === KANTOR.id) return KANTOR; // bawaan bila belum disimpan
  return idPaksa ? KANTOR : ambilTemplate(db, t, uid, KANTOR.id);
}
/** Template per id untuk fungsi terjadwal (dengan cache per proses). */
async function templatePerId(db, cache, id) { if (!cache.has(id)) cache.set(id, await ambilTemplate(db, bacaDb(db), "-", id)); return cache.get(id); }
async function ambilZona(db, t, tpl) {
  const ids = tpl.zonaIds.slice(0, 30); // getAll() tanpa argumen melempar galat: template tanpa zona = tidak ada zona
  const snap = tpl.semuaZona ? (await t.get(db.collection("absensi_zona"))).docs : ids.length ? (await t.getAll(...ids.map((z) => db.doc(`absensi_zona/${z}`)))).filter((s) => s.exists) : [];
  return snap.map((s) => ({ id: s.id, nama: s.get("nama") || s.id, lat: s.get("lat"), lng: s.get("lng"), radius: s.get("radius") })).filter((z) => typeof z.lat === "number" && typeof z.lng === "number" && typeof z.radius === "number");
}

/** Kirim push FCM (token absensi_token) ke daftar uid; gagal tidak boleh menggagalkan proses utama. */
const ALAMAT_DEPO_ABSEN = "https://depo-isl-1.web.app/absen";
async function kirimPush(db, uids, m) {
  try {
    const tokens = [];
    for (let i = 0; i < uids.length; i += 10) tokens.push(...(await db.collection("absensi_token").where("uid", "in", uids.slice(i, i + 10)).get()).docs);
    if (!tokens.length) return;
    const { tetap, usang } = tokenTerbaru(tokens);
    await Promise.all(usang.map((d) => d.ref.delete()));
    // tautan klik: relatif ISL HUB, tetapi token layar DEPO diarahkan ke alamat DEPO (service worker DEPO tidak mengenal app.html)
    const kirim = (arr, url) => (arr.length ? admin.messaging().sendEachForMulticast({ tokens: arr.map((d) => d.get("token")), data: { title: m.title, body: m.body, tag: m.tag, url }, webpush: { headers: { Urgency: "high", TTL: "7200" } } }) : { responses: [] });
    const dep = tetap.filter((d) => d.get("layar") === "depo"), hub = tetap.filter((d) => d.get("layar") !== "depo");
    const [rh, rd] = await Promise.all([kirim(hub, m.url), kirim(dep, ALAMAT_DEPO_ABSEN)]);
    const r = { responses: [...rh.responses, ...rd.responses] }, tetapUrut = [...hub, ...dep];
    await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? tetapUrut[i].ref.delete() : null)));
  } catch (e) { console.error("kirimPush absensi gagal", e.message); }
}
/** Uid pengurus aktif (master, admin, hrd) selain yang dikecualikan. */
async function uidPengurus(db, kecuali) {
  const [a, h, m] = await Promise.all(["admin", "hrd"].map((p) => db.collection("pengguna").where("peran", "==", p).get()).concat(db.collection("pengguna").where("email", "==", EMAIL_MASTER).get()));
  return [...new Set([...a.docs, ...h.docs, ...m.docs].filter((d) => d.get("status") === "aktif" && d.id !== kecuali).map((d) => d.id))];
}
const tglId = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** Dokumen dinas baru; hari H diajukan setelah 14.00 WIB (atau hari yang sudah lewat) langsung disetujui otomatis. asal = {sumber, depoId}. */
const dokDinas = (p, d, nowMs, asal = {}) => {
  const oto = I.langsungSetuju(d.tanggal, nowMs);
  return { uid: p.uid, nama: p.nama, tanggal: d.tanggal, jenisTujuan: d.jenisTujuan, namaTujuan: d.namaTujuan, kontakNama: d.kontakNama, kontakHp: d.kontakHp, alamat: d.alamat, lat: d.lat, lng: d.lng, kebutuhan: d.kebutuhan, alasan: d.alasan, lampiran: d.lampiran, status: oto ? "disetujui" : "menunggu", otomatis: oto, catatanHrd: "", diputusOleh: null, diputusPada: oto ? ts(nowMs) : null, dibuat: ts(nowMs), sumber: asal.sumber || "hub", depoId: asal.depoId || null };
};
/** Semua dinas uid pada tanggal; status disaring di memori agar tanpa indeks gabungan. */
async function dinasTanggal(db, t, uid, tgl) { return (await t.get(db.collection("absensi_dinas").where("uid", "==", uid).where("tanggal", "==", tgl))).docs; }
const aktif = (docs) => docs.find((d) => ["menunggu", "disetujui"].includes(d.get("status"))) || null;
const titik = (d, nowMs, zona, jarak, foto) => ({ jam: ts(nowMs), lat: d.lat, lng: d.lng, akurasi: d.akurasi, zonaId: zona ? zona.id : null, zonaNama: zona ? zona.nama : null, jarak, foto });
function cekTitik(d) {
  inputAbsen(() => { I.koordinat(d.lat, d.lng); });
  if (typeof d.akurasi !== "number" || !(d.akurasi >= 0)) throw D.bidang("akurasi", "Akurasi lokasi tidak valid.");
  if (d.akurasi > I.MAKS_AKURASI) throw new GalatAbsen("AKURASI_BURUK", { akurasi: d.akurasi });
}
/** Simpan selfie lewat Admin SDK (tidak pernah publik); nama unik per percobaan dan sama dengan pola fotoSah. */
async function simpanFoto(uid, tgl, jenis, now, buf) {
  const path = `absensi/${uid}/${tgl}/${jenis}-${now}.jpg`;
  await admin.storage().bucket().file(path).save(buf, { contentType: "image/jpeg", resumable: false });
  return path;
}
async function simpanLampiran(uid, id, l) {
  const path = `absensi_dinas/${uid}/${id}/${l.nama}`;
  await admin.storage().bucket().file(path).save(l.buf, { contentType: l.mime, resumable: false });
  return path;
}

/**
 * Absen masuk (satu jalur untuk layar ISL HUB dan DEPO). p={uid,nama}; d={lat,lng,akurasi,dinas?}; o={foto:Buffer, now, sumber, layar, depoId?, templateId?, tgl?}
 * (templateId/tgl diisi untuk pegawai DEPO dari jadwal depo). Galat: GalatAbsen berkode.
 */
async function catatMasuk(db, p, d, o) {
  cekTitik(d);
  const uid = p.uid, now = o.now, tpl = await ambilTemplate(db, bacaDb(db), uid, o.templateId), tgl = o.tgl || I.tanggalDokMasuk(now, tpl), menit = I.menitMasukDok(now, tgl);
  const dinasBaru = d.dinas ? inputAbsen(() => I.validasiDinas({ ...d.dinas, tanggal: tgl, id: undefined, lampiran: undefined }, uid, tgl)) : null; // absen dinas selalu untuk tanggal dokumen
  const hasil = await db.runTransaction(async (t) => {
    const ref = db.doc(`absensi/${dokId(uid, tgl)}`), ada = await t.get(ref);
    if (ada.exists && !ada.get("dibatalkan")) throw new GalatAbsen("SUDAH_MASUK", { tanggal: tgl });
    const toleransi = await ambilToleransi(db, t);
    if (!tpl.hari.includes(I.hariIso(tgl))) throw new GalatAbsen("TIDAK_TERJADWAL");
    const bebasTelat = !!(ada.exists && ada.get("dibatalkan")); // absen ulang setelah dinas ditolak di hari H: tidak dihitung terlambat
    const zona = tpl.bebasLokasi ? [] : await ambilZona(db, t, tpl), c = I.cekZona(d.lat, d.lng, zona);
    let status, telatMenit = 0, dinasId = null, dinasRef = null, dinasData = null, z = null, jarak = 0;
    if (tpl.bebasLokasi || c.dalam) {
      ({ status, telatMenit } = I.statusMasuk(menit, tpl.mulai, toleransi, bebasTelat)); z = c.dalam; jarak = c.dalam ? c.dalam.jarak : 0;
    } else {
      jarak = c.terdekat ? c.terdekat.jarak : 0;
      const semua = await dinasTanggal(db, t, uid, tgl), dn = aktif(semua);
      if (dn) { dinasId = dn.id; }
      else if (semua.some((x) => x.get("status") === "ditolak")) throw new GalatAbsen("DINAS_DITOLAK"); // tidak bisa diakali dengan formulir baru
      else if (dinasBaru) { dinasRef = db.collection("absensi_dinas").doc(); dinasId = dinasRef.id; dinasData = dokDinas(p, dinasBaru, now, o); }
      else throw new GalatAbsen("DI_LUAR_ZONA", { jarak, zona: c.terdekat ? c.terdekat.nama : null });
      status = "dinas";
    }
    const foto = await simpanFoto(uid, tgl, "masuk", now, o.foto); // setelah semua pemeriksaan lolos agar tidak menyisakan berkas yatim
    if (dinasRef) t.set(dinasRef, dinasData);
    t.set(ref, { uid, nama: p.nama, tanggal: tgl, templateId: tpl.id, masuk: titik(d, now, z, jarak, foto), pulang: null, status, telatMenit, pulangStatus: null, dinasId, bebasTelat, dibatalkan: false, sumber: o.sumber || "hub", layar: o.layar || "hub", depoId: o.depoId || null });
    return { status, telatMenit, dinasId, dinasBaru: !!dinasRef, zona: z ? z.nama : null, jarak, tanggal: tgl };
  });
  if (hasil.dinasBaru) kirimPush(db, await uidPengurus(db, uid), { title: "Dinas luar baru", body: `${p.nama} mengajukan dinas luar ${tglId(tgl)}.`, tag: "absensi-dinas", url: "app.html#absensi" });
  return { ...hasil, templateId: tpl.id };
}

/** Absen pulang: dokumen hari ini atau kemarin (shift malam) yang sudah masuk dan belum pulang. o={foto:Buffer, now}. */
async function catatPulang(db, p, d, o) {
  cekTitik(d);
  const uid = p.uid, now = o.now, tgl = I.tanggalWib(now);
  return db.runTransaction(async (t) => {
    const refs = [tgl, I.tambahHari(tgl, -1)].map((x) => db.doc(`absensi/${dokId(uid, x)}`)), ada = (await t.getAll(...refs)).filter((x) => x.exists && x.get("masuk") && !x.get("dibatalkan"));
    if (!ada.length) throw new GalatAbsen("BELUM_MASUK");
    const s = ada.find((x) => !x.get("pulang"));
    if (!s) throw new GalatAbsen("SUDAH_PULANG");
    const tpl = await ambilTemplate(db, t, uid, s.get("templateId")), tglDok = s.get("tanggal"), awal = now < I.selesaiMs(tglDok, tpl);
    // lewat batas (selesai + 6 jam untuk shift malam, atau akhir hari) atau sudah ditutup "tidak_absen": jangan ditimpa
    if (s.get("pulangStatus") === "tidak_absen" || now >= I.batasPulangMs(tglDok, tpl)) throw new GalatAbsen("BATAS_PULANG_LEWAT");
    if (awal && d.awal !== true) throw new GalatAbsen("PULANG_AWAL", { selesai: tpl.selesai });
    const zona = tpl.bebasLokasi ? [] : await ambilZona(db, t, tpl), c = I.cekZona(d.lat, d.lng, zona), jarak = c.dalam ? c.dalam.jarak : (c.terdekat ? c.terdekat.jarak : 0);
    const foto = await simpanFoto(uid, tglDok, "pulang", now, o.foto), pulangStatus = awal ? "awal" : "normal";
    t.update(s.ref, { pulang: titik(d, now, c.dalam, jarak, foto), pulangStatus });
    return { pulangStatus, tanggal: tglDok, status: s.get("status"), zona: c.dalam ? c.dalam.nama : null, jarak, templateId: s.get("templateId") || null };
  });
}

/** Ajukan dinas luar (lampiran = hasil D.cekLampiran). Kembalikan {id, status, otomatis}. */
async function ajukanDinasInti(db, p, d, lamp, o) {
  const uid = p.uid, now = o.now, tgl = I.tanggalWib(now);
  const dn = inputAbsen(() => I.validasiDinas({ ...d, id: undefined, lampiran: undefined }, uid, tgl));
  if (aktif(await dinasTanggal(db, bacaDb(db), uid, dn.tanggal))) throw new GalatAbsen("DINAS_SUDAH_ADA"); // cek murah sebelum mengunggah lampiran
  const ref = db.collection("absensi_dinas").doc();
  dn.lampiran = await Promise.all(lamp.map((l) => simpanLampiran(uid, ref.id, l)));
  const dok = dokDinas(p, dn, now, o);
  await db.runTransaction(async (t) => {
    if (aktif(await dinasTanggal(db, t, uid, dn.tanggal))) throw new GalatAbsen("DINAS_SUDAH_ADA");
    t.set(ref, dok);
  });
  kirimPush(db, await uidPengurus(db, uid), { title: "Dinas luar baru", body: `${p.nama} mengajukan dinas luar ${tglId(dn.tanggal)}.`, tag: "absensi-dinas", url: "app.html#absensi" });
  return { id: ref.id, status: dok.status, otomatis: dok.otomatis };
}

module.exports = { EMAIL_MASTER, KANTOR, absensiAktif, wajibAktif, wajibLogin, dokId, ts, bacaDb, input, pemanggil, templateDari, templateSah, ambilTemplate, templatePerId, kirimPush, uidPengurus, tglId, aktif, catatMasuk, catatPulang, ajukanDinasInti };
