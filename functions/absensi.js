// Absensi karyawan: persetujuan dinas luar, daftar karyawan, dan fungsi terjadwal. Absen masuk/pulang/dinas lewat absen-depo.js (inti bersama: absensi-bersama.js). Koleksi absensi* hanya ditulis server.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
require("./admin-ns");
const I = require("./absensi-inti");
const D = require("./absen-depo-inti");
const B = require("./absensi-bersama");
const { EMAIL_MASTER, KANTOR, absensiAktif, dokId, ts, input, pemanggil, ambilTemplate, templatePerId, kirimPush, tglId } = B;

const opsi = { region: "asia-southeast2", maxInstances: 2 }; // kecil: kuota CPU project hampir habis
const jadwal = (schedule) => ({ schedule, timeZone: "Asia/Jakarta", region: "asia-southeast2", maxInstances: 1 });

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
  const iso = (b) => (b && b.toMillis ? new Date(b.toMillis()).toISOString() : null);
  const [peng, tl] = await Promise.all([db.collection("pengguna").where("status", "==", "aktif").get(), db.collection("absensi_tautan_depo").where("status", "==", "aktif").get()]);
  const depo = new Map(tl.docs.filter((x) => D.peranBoleh(x.get("peran"), "absenCatat")).map((x) => [x.get("pegawaiId"), x]));
  const hub = peng.docs.filter((x) => x.get("peran")).map((x) => {
    const t = depo.get(x.id); depo.delete(x.id); // satu orang satu catatan: akun ISL HUB yang tertaut ke DEPO tampil sekali, ditandai depo
    return { uid: x.id, nama: String(x.get("nama") || x.get("displayName") || "").trim(), jabatan: x.get("jabatan") || (x.get("akses") && x.get("akses").jabatan) || "", status: x.get("status"), peran: x.get("peran"), dibuat: iso(x.get("dibuat")), ...(t ? { sumber: "depo", kelompok: "depo", depoId: t.get("depoId"), peranDepo: t.get("peran") } : {}) };
  });
  const dariDepo = [...depo.values()].map((x) => ({ uid: x.get("pegawaiId"), nama: x.get("nama") || "", jabatan: x.get("peran"), status: "aktif", peran: x.get("peran"), dibuat: iso(x.get("dibuat")), sumber: "depo", kelompok: "depo", depoId: x.get("depoId"), peranDepo: x.get("peran") }));
  return [...hub, ...dariDepo];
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
    .filter((x) => x.get("masuk") && !x.get("pulang") && !x.get("dibatalkan"));
  const perlu = [];
  for (const x of dokumen) {
    const id = x.get("templateId") || KANTOR.id;
    const no = I.noPengingat(now, I.selesaiMs(x.get("tanggal"), await templatePerId(db, cache, id)));
    if (no) perlu.push(x.get("uid"));
  }
  if (perlu.length) await kirimPush(db, [...new Set(perlu)], { title: "Jangan lupa absen pulang", body: "Jam kerja sudah selesai. Buka Absen untuk absen pulang.", tag: "absensi-pulang", url: "app.html#absen" });
});

/** 06.00 WIB: tutup hari kemarin (tidak absen pulang; hari kerja tanpa masuk = tidak hadir). */
const absenTutupHari = onSchedule(jadwal("0 6 * * *"), async () => {
  const db = admin.firestore(); if (!(await absensiAktif(db))) return;
  const now = Date.now(), kemarin = I.tambahHari(I.tanggalWib(now), -1), cache = new Map();
  const tplDari = (id) => templatePerId(db, cache, id);
  // kemarin dan lusa: shift lewat tengah malam baru lewat batasnya (selesai + 6 jam) setelah lari 06.00 berikutnya
  for (const tgl of [I.tambahHari(kemarin, -1), kemarin]) {
    for (const x of (await db.collection("absensi").where("tanggal", "==", tgl).get()).docs) {
      const lewat = () => tplDari(x.get("templateId") || KANTOR.id).then((tp) => now >= I.batasPulangMs(tgl, tp));
      // dinas ditolak dan tidak absen ulang: hari itu tidak hadir (data masuk lama disimpan terpisah)
      if (x.get("dibatalkan")) { if (await lewat()) await x.ref.update({ status: "tidak_hadir", dibatalkan: false, masukDibatalkan: x.get("masuk"), masuk: null, pulang: null, pulangStatus: null, telatMenit: 0 }); continue; }
      if (!x.get("masuk") || x.get("pulang") || x.get("pulangStatus")) continue;
      if (await lewat()) await x.ref.update({ pulangStatus: "tidak_absen" });
    }
  }
  const hari = I.hariIso(kemarin), akhir = I.msWib(I.tambahHari(kemarin, 1), 0);
  const [peng, pn, ada, tl] = await Promise.all([db.collection("pengguna").where("status", "==", "aktif").get(), db.collection("absensi_penugasan").get(), db.collection("absensi").where("tanggal", "==", kemarin).get(), db.collection("absensi_tautan_depo").where("status", "==", "aktif").get()]);
  const tugas = new Map(pn.docs.map((x) => [x.id, x.get("templateId")])), sudah = new Set(ada.docs.map((x) => x.get("uid")));
  const depo = tl.docs.filter((x) => D.peranBoleh(x.get("peran"), "absenCatat")), pegawaiDepo = new Set(depo.map((x) => x.get("pegawaiId")));
  for (const u of peng.docs) {
    const dibuat = u.get("dibuat"), ms = dibuat && dibuat.toMillis ? dibuat.toMillis() : 0;
    if (pegawaiDepo.has(u.id)) continue; // pegawai tertaut DEPO mengikuti jadwal depo (di bawah), bukan template kantor
    if (sudah.has(u.id) || String(u.get("email") || "").toLowerCase() === EMAIL_MASTER || (ms && ms >= akhir)) continue;
    const tid = tugas.get(u.id) || KANTOR.id, tpl = await tplDari(tid);
    if (!tpl.hari.includes(hari)) continue;
    await db.doc(`absensi/${dokId(u.id, kemarin)}`).create({ uid: u.id, nama: u.get("nama") || "Karyawan", tanggal: kemarin, templateId: tpl.id, masuk: null, pulang: null, status: "tidak_hadir", telatMenit: 0, pulangStatus: null, dinasId: null, bebasTelat: false, dibatalkan: false }).catch((e) => { if (e.code !== 6) throw e; });
  }
  // pegawai DEPO: hanya hari yang ada shift di jadwal depo yang dihitung; hari tanpa shift tidak dihitung
  const jd = new Map();
  for (const x of depo) {
    const pid = x.get("pegawaiId"), did = x.get("depoId"), dibuat = x.get("dibuat"), ms = dibuat && dibuat.toMillis ? dibuat.toMillis() : 0;
    if (sudah.has(pid) || (ms && ms >= akhir)) continue;
    if (!jd.has(did)) jd.set(did, await db.doc(`absensi_jadwal_depo/${did}_${kemarin}`).get());
    const shift = ((jd.get(did).get("shifts") || {})[x.id]);
    if (shift !== 1 && shift !== 2) continue;
    await db.doc(`absensi/${dokId(pid, kemarin)}`).create({ uid: pid, nama: x.get("nama") || "Pegawai DEPO", tanggal: kemarin, templateId: D.idTemplateDepo(shift), masuk: null, pulang: null, status: "tidak_hadir", telatMenit: 0, pulangStatus: null, dinasId: null, bebasTelat: false, dibatalkan: false, sumber: "depo", layar: "depo", depoId: did }).catch((e) => { if (e.code !== 6) throw e; });
  }
});

module.exports = { putuskanDinas, absensiKaryawan, absenSetujuOtomatis, absenPengingat, absenTutupHari };
