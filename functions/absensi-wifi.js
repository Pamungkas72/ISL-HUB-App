// Absen lewat jaringan kantor dan lembur (docs/kesepakatan/absensi-wifi.md). Satu callable karyawan + satu pengurus agar kuota CPU region tidak habis.
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");
const I = require("./absensi-inti");
const { hitungBatas } = require("./login-cari");
const { opsi, pemanggil, wajibAktif, ambilTemplate, ambilToleransi, ambilZona, bacaDb, cekTitik, kirimPush, uidPengurus, dokId, ts, input, batasDok, tglId } = require("./absensi").bantu;

const gagal = (pesan) => new HttpsError("failed-precondition", pesan);
const salah = (pesan) => new HttpsError("invalid-argument", pesan);
const hashHp = (t) => (typeof t === "string" && /^[a-f0-9]{64}$/.test(t) ? crypto.createHash("sha256").update(t).digest("hex") : null);
const PUSH_URL = { karyawan: "app.html#absen", pengurus: "app.html#absensi/lembur" };

/** Nama jaringan kantor yang cocok dengan IP pemanggil; ada = sudah ada jaringan terdaftar. */
async function jaringan(db, req) {
  const s = await db.collection("absensi_jaringan").get(), k = I.kunciJaringan(I.ipKlien(req));
  const c = k && s.docs.find((d) => d.get("kunci") === k);
  return { ada: !s.empty, nama: c ? c.get("nama") : null };
}
async function statusHp(db, uid, hash) {
  const s = await db.doc(`absensi_perangkat/${uid}`).get();
  if (!s.exists || !s.get("hash")) return "belum";
  if (hash && s.get("hash") === hash) return "ok";
  return s.get("minta") && s.get("minta").hash === hash ? "menunggu" : "lain";
}
/** Daftar HP pertama langsung aktif; HP lain menunggu persetujuan pengurus. Satu HP tidak boleh dipakai dua akun. */
async function daftarHp(db, p, d) {
  const hash = hashHp(d.perangkat); if (!hash) throw salah("Perangkat tidak dikenali.");
  const agen = String(d.agen || "").slice(0, 120), ref = db.doc(`absensi_perangkat/${p.uid}`);
  const hasil = await db.runTransaction(async (t) => {
    const [lain, s] = await Promise.all([t.get(db.collection("absensi_perangkat").where("hash", "==", hash)), t.get(ref)]);
    if (lain.docs.some((x) => x.id !== p.uid)) throw gagal("HP ini sudah terdaftar untuk karyawan lain.");
    if (!s.exists || !s.get("hash")) { t.set(ref, { uid: p.uid, nama: p.nama, hash, agen, sejak: ts(Date.now()), minta: null }); return "ok"; }
    if (s.get("hash") === hash) return "ok";
    t.update(ref, { minta: { hash, agen, pada: ts(Date.now()) } });
    return "menunggu";
  });
  if (hasil === "menunggu") await kirimPush(db, await uidPengurus(db, p.uid), { title: "Permintaan ganti HP", body: `${p.nama} meminta ganti HP absen.`, tag: "absensi-hp", url: "app.html#absensi/wifi" });
  return { perangkat: hasil };
}

/** Dokumen absen yang masih terbuka (hari ini atau kemarin untuk shift/lembur lewat tengah malam). */
async function dokTerbuka(db, t, uid, now) {
  const tgl = I.tanggalWib(now), snap = await t.getAll(...[tgl, I.tambahHari(tgl, -1)].map((x) => db.doc(`absensi/${dokId(uid, x)}`)));
  for (const s of snap) {
    if (!s.exists || !s.get("masuk") || s.get("pulang") || s.get("dibatalkan") || s.get("pulangStatus") === "tidak_absen") continue;
    const tpl = await ambilTemplate(db, t, uid, s.get("templateId"));
    if (now < batasDok(s, tpl)) return { s, tpl };
  }
  throw gagal("Belum absen masuk.");
}
/** Posisi terhadap zona jadwal. */
async function posisi(db, t, tpl, d) {
  const zona = tpl.bebasLokasi ? [] : await ambilZona(db, t, tpl), c = I.cekZona(d.lat, d.lng, zona);
  return { dalam: tpl.bebasLokasi || !!c.dalam, zona: c.dalam, jarak: c.dalam ? c.dalam.jarak : c.terdekat ? c.terdekat.jarak : 0 };
}
const titik = (d, now, pos, wifi) => ({ jam: ts(now), lat: d.lat, lng: d.lng, akurasi: d.akurasi, zonaId: pos.zona ? pos.zona.id : null, jarak: pos.jarak, foto: null, wifi });
const baru = (p, tgl, tpl, masuk, lain) => ({ uid: p.uid, nama: p.nama, tanggal: tgl, templateId: tpl.id, masuk, pulang: null, status: "tepat", telatMenit: 0, pulangStatus: null, dinasId: null, bebasTelat: false, dibatalkan: false, ...lain });

/** masuk, pulang, mulai: wajib HP terdaftar + jaringan kantor + GPS di zona. */
async function diKantor(db, p, d, aksi, wifi) {
  if (!wifi) throw gagal("di-luar-jaringan");
  const now = Date.now();
  return db.runTransaction(async (t) => {
    if (aksi === "masuk") {
      const tpl = await ambilTemplate(db, t, p.uid), tgl = I.tanggalDokMasuk(now, tpl), ref = db.doc(`absensi/${dokId(p.uid, tgl)}`), ada = await t.get(ref);
      if (ada.exists && !ada.get("dibatalkan")) throw new HttpsError("already-exists", "Sudah absen masuk hari ini.");
      if (!tpl.hari.includes(I.hariIso(tgl))) throw gagal("libur");
      if (I.terlaluPagi(I.menitMasukDok(now, tgl), tpl.mulai)) throw gagal("terlalu-pagi");
      const toleransi = await ambilToleransi(db, t), pos = await posisi(db, t, tpl, d);
      if (!pos.dalam) throw gagal("di-luar-zona");
      const bebasTelat = ada.exists && !!ada.get("dibatalkan"), st = I.statusMasuk(I.menitMasukDok(now, tgl), tpl.mulai, toleransi, bebasTelat);
      t.set(ref, baru(p, tgl, tpl, titik(d, now, pos, wifi), { ...st, bebasTelat }));
      return { ...st, tanggal: tgl };
    }
    if (aksi === "pulang") {
      const { s, tpl } = await dokTerbuka(db, t, p.uid, now);
      if (s.get("lemburMulai")) throw gagal("lembur-berjalan");
      const awal = now < I.selesaiMs(s.get("tanggal"), tpl);
      if (awal && d.awal !== true) throw gagal("pulang-awal");
      const pos = await posisi(db, t, tpl, d); if (!pos.dalam) throw gagal("di-luar-zona");
      t.update(s.ref, { pulang: titik(d, now, pos, wifi), pulangStatus: awal ? "awal" : "normal" });
      return { tanggal: s.get("tanggal") };
    }
    // mulai lembur: absen yang masih terbuka ditandai dulu (termasuk shift malam); tanpa itu, hari libur membuat absen baru
    const a = await dokTerbuka(db, t, p.uid, now).catch((e) => { if (e.message === "Belum absen masuk.") return null; throw e; });
    if (a) {
      if (!(await posisi(db, t, a.tpl, d)).dalam) throw gagal("di-luar-zona");
      if (a.s.get("status") !== "lembur" && now < I.selesaiMs(a.s.get("tanggal"), a.tpl)) throw gagal("Lembur bisa dimulai setelah jam kerja selesai.");
      if (!a.s.get("lemburMulai")) t.update(a.s.ref, { lemburMulai: ts(now) });
      return { tanggal: a.s.get("tanggal") };
    }
    const tpl = await ambilTemplate(db, t, p.uid), tgl = I.tanggalWib(now);
    if (tpl.hari.includes(I.hariIso(tgl))) throw gagal("Belum absen masuk.");
    const pos = await posisi(db, t, tpl, d);
    if (!pos.dalam) throw gagal("di-luar-zona");
    const ref = db.doc(`absensi/${dokId(p.uid, tgl)}`);
    if ((await t.get(ref)).exists) throw new HttpsError("already-exists", "Sudah ada absen hari ini.");
    t.set(ref, baru(p, tgl, tpl, titik(d, now, pos, wifi), { status: "lembur", lemburMulai: ts(now) }));
    return { tanggal: tgl };
  });
}

/** Tutup lembur: sekarang (jam server) atau susulan (jam diisi karyawan, baru berlaku setelah disetujui). */
async function kirimLembur(db, p, d, susulan, wifi) {
  const isi = input(() => I.validasiLembur(d, p.uid)), now = Date.now();
  if (!susulan) cekTitik(d);
  const alasan = susulan ? input(() => I.str(d.alasan, "Alasan susulan")) : "";
  if (susulan && (!I.tanggalSah(d.tanggal) || d.tanggal < I.tambahHari(I.tanggalWib(now), -7) || I.hhmmKeMenit(d.jam) === null)) throw salah("Tanggal atau jam susulan tidak valid (paling lama 7 hari).");
  const tanggal = await db.runTransaction(async (t) => {
    let s, tpl;
    if (susulan) {
      s = await t.get(db.doc(`absensi/${dokId(p.uid, d.tanggal)}`));
      if (!s.exists || !s.get("lemburMulai") || s.get("pulang")) throw gagal("Tidak ada lembur yang perlu disusulkan pada tanggal itu.");
      tpl = await ambilTemplate(db, t, p.uid, s.get("templateId"));
      if (now < batasDok(s, tpl) && s.get("pulangStatus") !== "tidak_absen") throw gagal("Lembur ini masih berjalan. Tutup dengan absen pulang.");
    } else ({ s, tpl } = await dokTerbuka(db, t, p.uid, now));
    if (!s.get("lemburMulai")) throw gagal("Mulai lembur dulu.");
    const tgl = s.get("tanggal"), ref = db.doc(`absensi_lembur/${dokId(p.uid, tgl)}`), ada = await t.get(ref);
    if (ada.exists && ada.get("status") !== "ditolak") throw new HttpsError("already-exists", "Lembur tanggal itu sudah dikirim.");
    // lembur dihitung dari jadwal selesai; hari libur dari saat mulai
    const libur = s.get("status") === "lembur", mulai = libur ? s.get("masuk").jam.toMillis() : I.selesaiMs(tgl, tpl);
    let pulang = now;
    if (susulan) {
      pulang = I.msWib(tgl, I.hhmmKeMenit(d.jam)); if (pulang <= mulai) pulang += 864e5;
      if (pulang > now || pulang > I.batasLemburMs(tgl, tpl)) throw salah("Jam pulang susulan di luar rentang lembur.");
    }
    const pos = susulan ? null : await posisi(db, t, tpl, d);
    t.set(ref, { uid: p.uid, nama: p.nama, tanggal: tgl, ...isi, mulai: ts(mulai), pulang: ts(pulang), menit: Math.max(0, Math.round((pulang - mulai) / 60e3)), susulan, alasanSusulan: alasan, wifi: susulan ? null : wifi, diZona: pos ? pos.dalam : null, status: "menunggu", catatanHrd: "", diputusOleh: null, diputusPada: null, dibuat: ts(now) });
    t.update(s.ref, susulan ? { lembur: "menunggu" } : { lembur: "menunggu", pulang: titik(d, now, pos, wifi), pulangStatus: "normal" });
    return tgl;
  });
  await kirimPush(db, await uidPengurus(db, p.uid), { title: "Pengajuan lembur", body: `${p.nama} mengajukan lembur ${tglId(tanggal)}.`, tag: "absensi-lembur", url: PUSH_URL.pengurus });
  return { tanggal };
}

const absenKantor = onCall(opsi, async (req) => {
  const db = admin.firestore(); await wajibAktif(db);
  const p = await pemanggil(db, req), d = req.data || {};
  await hitungBatas(db, `uid_absen_${p.uid}`, 90);
  const j = await jaringan(db, req);
  if (d.aksi === "status") {
    const [perangkat, orang] = await Promise.all([statusHp(db, p.uid, hashHp(d.perangkat)), db.collection("pengguna").where("status", "==", "aktif").get()]);
    // nama saja (tanpa email/peran) untuk saran "Ditugaskan oleh"
    return { jaringanAda: j.ada, jaringan: j.nama, perangkat, penugas: orang.docs.filter((x) => x.id !== p.uid && x.get("peran")).map((x) => String(x.get("nama") || "").trim()).filter(Boolean).sort() };
  }
  if (d.aksi === "daftar") return daftarHp(db, p, d);
  if ((await statusHp(db, p.uid, hashHp(d.perangkat))) !== "ok") throw gagal("hp-belum-terdaftar");
  if (d.aksi === "susulan") return kirimLembur(db, p, d, true, null);
  if (d.aksi === "lembur") return kirimLembur(db, p, d, false, j.nama);
  if (!["masuk", "pulang", "mulai"].includes(d.aksi)) throw salah("Aksi tidak dikenal.");
  cekTitik(d);
  return diKantor(db, p, d, d.aksi, j.nama);
});

const idSah = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v);

const absensiWifiAdmin = onCall(opsi, async (req) => {
  const db = admin.firestore(), p = await pemanggil(db, req), d = req.data || {};
  if (!p.pengurus) throw new HttpsError("permission-denied", "Hanya HRD, admin, dan master.");
  const ip = I.ipKlien(req), kunci = I.kunciJaringan(ip), now = Date.now();
  if (d.aksi === "lihat") {
    const [j, h] = await Promise.all([db.collection("absensi_jaringan").get(), db.collection("absensi_perangkat").get()]);
    return {
      ipSaya: ip,
      jaringan: j.docs.map((x) => ({ id: x.id, nama: x.get("nama"), cocok: !!kunci && x.get("kunci") === kunci, diubah: x.get("diubah").toDate().toISOString() })),
      perangkat: h.docs.map((x) => ({ uid: x.id, nama: x.get("nama"), agen: x.get("agen"), minta: x.get("minta") ? x.get("minta").agen : null })), // hash tidak pernah dikirim ke klien
    };
  }
  if (d.aksi === "daftarJaringan") {
    const nama = input(() => I.str(d.nama, "Nama jaringan")).slice(0, 40), id = nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!id) throw salah("Nama jaringan tidak valid.");
    if (!kunci) throw gagal("Alamat internet tidak terbaca. Coba lagi dari WiFi kantor.");
    await db.doc(`absensi_jaringan/${id}`).set({ nama, kunci, oleh: p.uid, diubah: ts(now) });
    return { ok: true };
  }
  if (d.aksi === "hapusJaringan") {
    if (!idSah(d.id)) throw salah("Data tidak valid.");
    await db.doc(`absensi_jaringan/${d.id}`).delete(); return { ok: true };
  }
  if (d.aksi === "perangkat") {
    if (!idSah(d.uid) || !["setuju", "tolak", "lepas"].includes(d.putusan)) throw salah("Data tidak valid.");
    if (d.uid === p.uid) throw new HttpsError("permission-denied", "HP sendiri diputus orang lain.");
    const ref = db.doc(`absensi_perangkat/${d.uid}`);
    await db.runTransaction(async (t) => {
      const s = await t.get(ref); if (!s.exists) throw new HttpsError("not-found", "Perangkat tidak ditemukan.");
      const m = s.get("minta");
      if (d.putusan === "lepas") return t.delete(ref);
      if (!m) throw gagal("Tidak ada permintaan ganti HP.");
      // HP yang diminta bisa sudah didaftarkan orang lain sambil menunggu
      if (d.putusan === "setuju" && (await t.get(db.collection("absensi_perangkat").where("hash", "==", m.hash))).docs.some((x) => x.id !== d.uid)) throw gagal("HP ini sudah terdaftar untuk karyawan lain.");
      t.update(ref, d.putusan === "setuju" ? { hash: m.hash, agen: m.agen, sejak: ts(now), minta: null } : { minta: null });
    });
    return { ok: true };
  }
  if (d.aksi === "lembur") {
    if (!idSah(d.id) || typeof d.setuju !== "boolean") throw salah("Data keputusan tidak valid.");
    const catatan = input(() => I.str(d.catatan, "Catatan", !d.setuju));
    const ref = db.doc(`absensi_lembur/${d.id}`);
    const l = await db.runTransaction(async (t) => {
      const s = await t.get(ref);
      if (!s.exists) throw new HttpsError("not-found", "Pengajuan tidak ditemukan.");
      if (s.get("uid") === p.uid) throw new HttpsError("permission-denied", "Pengajuan sendiri diputus orang lain.");
      if (s.get("status") !== "menunggu") throw gagal("Pengajuan sudah diputus.");
      const aref = db.doc(`absensi/${dokId(s.get("uid"), s.get("tanggal"))}`), a = await t.get(aref), status = d.setuju ? "disetujui" : "ditolak";
      t.update(ref, { status, catatanHrd: catatan, diputusOleh: p.uid, diputusPada: ts(now) });
      // susulan yang disetujui baru mengisi jam pulang
      if (a.exists) t.update(aref, { lembur: status, ...(d.setuju && s.get("susulan") ? { pulang: { jam: s.get("pulang"), lat: null, lng: null, akurasi: null, zonaId: null, jarak: 0, foto: null, wifi: null }, pulangStatus: "normal" } : {}) });
      return s.data();
    });
    await kirimPush(db, [l.uid], { title: d.setuju ? "Lembur disetujui" : "Lembur ditolak", body: d.setuju ? `Lembur ${tglId(l.tanggal)} disetujui.` : `Lembur ${tglId(l.tanggal)} ditolak: ${catatan}`.slice(0, 200), tag: "absensi-lembur-putus", url: PUSH_URL.karyawan });
    return { ok: true };
  }
  throw salah("Aksi tidak dikenal.");
});

module.exports = { absenKantor, absensiWifiAdmin };
