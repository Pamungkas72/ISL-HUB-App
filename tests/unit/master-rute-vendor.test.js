// Jalankan: node tests/unit/master-rute-vendor.test.js (Firestore, push, dan wilayah tiruan kecil)
const Module = require("module"), asli = Module._load, push = [];
const toko = new Map(), ts = (ms) => ({ toMillis: () => ms });
const snap = (p) => ({ id: p.split("/").pop(), exists: toko.has(p), data: () => toko.get(p), get: (f) => (toko.get(p) || {})[f], ref: ref(p) });
const ref = (p) => ({ get: async () => snap(p), set: async (d) => { toko.set(p, JSON.parse(JSON.stringify(d))); }, delete: async () => { toko.delete(p); }, create: async (d) => { if (toko.has(p)) throw Object.assign(new Error("ada"), { code: 6 }); toko.set(p, d); } });
const db = { doc: ref, collection: (n) => ({ doc: (id) => ref(`${n}/${id}`), get: async () => ({ docs: [...toko.keys()].filter((k) => k.startsWith(n + "/") && !k.slice(n.length + 1).includes("/")).map(snap) }) }) };
Module._load = function (req, ...r) {
  if (req === "firebase-functions/v2/firestore") return { onDocumentWritten: (o, f) => f };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, f) => f };
  if (req === "./admin-ns") return {};
  if (req === "firebase-admin") return { firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => "TS" } }), messaging: () => ({ sendEachForMulticast: async (m) => { push.push(m); return { responses: m.tokens.map(() => ({ success: true })) }; } }) };
  return asli.call(this, req, ...r);
};
const { _uji: M } = require("../../functions/master-rute-vendor.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const wilayah = [{ kode: "31.74", nama: "Kota Administrasi Jakarta Selatan" }, { kode: "31.71", nama: "Kota Administrasi Jakarta Pusat" }, { kode: "32.75", nama: "Kota Bekasi" }, { kode: "32.16", nama: "Kabupaten Bekasi" }, { kode: "35.78", nama: "Kota Surabaya" }, { kode: "33.74", nama: "Kota Semarang" }, { kode: "33.22", nama: "Kabupaten Semarang" }];
const opsi = { wilayah, sekarang: 1000 }, JOB = "j1", OK = (v, a, t, u) => `mr_tarif_vendor_ok/${v}__${a}__${t}__${u}`;
const trailer = (o = {}) => ({ kategori: "Trailer Impor", status: "selesai", customer: "PT Uji", tglMasuk: "2026-12-01", ...o, rinci: { jenis: "impor", vendor: "CV Maju Jaya", cost: 3000000, bayar: "top", asal: "Jakarta Selatan", tujuan: "Surabaya", ukuran: "40", tglKirim: "2026-12-02", noDo: "DO-1", ...o.rinci } });
const distribusi = (o = {}) => ({ kategori: "CDD", status: "selesai", customer: "PT Dist", tglMasuk: "2026-12-01", ...o, rinci: { vendor: "PT Sinar", cost: 900000, jenisArmada: "CDD", titik: [{ t: "P", nama: "Gudang A", kota: "Kota Bekasi" }, { t: "D", nama: "Toko B", kota: "Jkt Pusat" }, { t: "D", nama: "Toko C", kota: "Kota Semarang" }], tglKirim: "2026-12-03", ...o.rinci } });
const bersih = () => { toko.clear(); push.length = 0; toko.set("pengguna/um", { email: "codcodan1@gmail.com", status: "aktif" }); toko.set("pengguna/ua", { email: "admin@isl.test", peran: "admin", status: "aktif" }); toko.set("pengguna/us", { email: "sales@isl.test", peran: "sales", status: "aktif" }); toko.set("pengguna/ux", { email: "x@dj.isl-hub.app", peran: "admin", status: "nonaktif" });
  toko.set("dj_token/um_1", { uid: "um", token: "T-M", diubah: ts(1) }); toko.set("dj_token/ua_1", { uid: "ua", token: "T-A", diubah: ts(1) }); toko.set("dj_token/us_1", { uid: "us", token: "T-S", diubah: ts(1) }); };
const rec = () => toko.get(`mr_tarif_vendor/${JOB}`), emailTarif = () => toko.get(`dj_email/tarif_${JOB}`);
(async () => {
  eq("normKota: singkatan dan jenis", [M.normKota("Kota Adm. Jkt Selatan"), M.normKota("Kab. Bekasi"), M.normKota("Kabupaten Bekasi")], ["kota-jakarta-selatan", "kab-bekasi", "kab-bekasi"]);
  eq("cariKode: persis, jenis, ambigu, contains unik", [M.cariKode("Jakarta Selatan", wilayah), M.cariKode("kota bekasi", wilayah), M.cariKode("Bekasi", wilayah), M.cariKode("Surabaya Jatim", wilayah), M.cariKode("Semarang", wilayah), M.cariKode("Jakarta", wilayah)], ["31.74", "32.75", null, "35.78", null, null]);
  eq("kualifikasi: unit, divisi, rute", [M.kualifikasi(trailer()).unit, M.kualifikasi(trailer({ rinci: { ukuran: "20" } })).unit, M.kualifikasi(trailer({ rinci: { ukuran: "40HC" } })).unit, M.kualifikasi(distribusi()).divisi, M.kualifikasi(distribusi()).tujuanTeks, M.kualifikasi(distribusi({ rinci: { jenisArmada: "Grand Max Blind Van" } })).unit], ["tt", "te", "tt", "distribusi", "Kota Semarang", "bv"]);
  eq("unit lain", ["Blind Van", "CDE", "Fuso", "Tronton"].map((j) => M.unitDari("distribusi", { rinci: { jenisArmada: j } })), ["bv", "cde", "fu", "tr"]);

  bersih(); await M.proses(db, JOB, trailer(), opsi);
  eq("job selesai berkualifikasi dicatat", [rec().unit, rec().asalKode, rec().tujuanKode, rec().divisi, rec().bayar, rec().vendorNorm, rec().noDo, rec().status, rec().cost, rec().tgl], ["tt", "31.74", "35.78", "trailer", "top", "majujaya", "DO-1", "ok", 3000000, "2026-12-02"]);
  eq("pengiriman pertama membuat tarif terkonfirmasi tanpa notifikasi", [toko.get(OK("majujaya", "31.74", "35.78", "tt")), push.length, !!emailTarif()], [{ cost: 3000000, tgl: "2026-12-02", jobId: JOB }, 0, false]);
  const okKey = OK("majujaya", "31.74", "35.78", "tt");

  const KN2 = M.kunciNotif(okKey.split("/")[1], 3300000), EM2 = `dj_email/tarif_${KN2}`;
  await M.proses(db, "j2", trailer({ rinci: { cost: 3300000 } }), opsi);
  const r2 = toko.get("mr_tarif_vendor/j2");
  eq("cost lebih tinggi: perlu-cek dengan naik", [r2.status, r2.naik], ["perlu-cek", { lama: 3000000, selisih: 300000, persen: 10 }]);
  eq("tepat satu push (hanya master dan admin) dan satu email", [push.length, push[0].tokens.sort(), push[0].data.tag, toko.get(EM2).kepada.sort(), toko.get(EM2).tahap], [1, ["T-A", "T-M"], "tarif-" + KN2, ["admin@isl.test", "codcodan1@gmail.com"], "tarif-naik"]);
  eq("subjek dan isi email", [toko.get(EM2).subjek, /Tarif lama: Rp3\.000\.000/.test(toko.get(EM2).isi), /app\.html#master-rate/.test(toko.get(EM2).isi), /DO-1/.test(toko.get(EM2).isi)], ["Tarif vendor naik: CV Maju Jaya · Jakarta Selatan → Surabaya · Trailer 40'", true, true, true]);
  eq("tarif terkonfirmasi tidak turun/naik otomatis", toko.get(okKey).cost, 3000000);
  await M.proses(db, "j2", { ...trailer({ rinci: { cost: 3300000 } }), judul: "diubah" }, opsi);
  eq("tulis ulang job sama: tidak kirim ulang", push.length, 1);
  toko.set("mr_tarif_vendor/j2", { ...toko.get("mr_tarif_vendor/j2"), status: "dikecualikan", alasan: "salah input" });
  await M.proses(db, "j2", trailer({ rinci: { cost: 3300000 } }), opsi);
  eq("status dari master dipertahankan saat cost sama", [toko.get("mr_tarif_vendor/j2").status, toko.get("mr_tarif_vendor/j2").alasan], ["dikecualikan", "salah input"]);
  await M.proses(db, "j2", trailer({ rinci: { cost: 3400000 } }), opsi);
  eq("cost berubah: dihitung ulang, tanpa notifikasi kedua", [toko.get("mr_tarif_vendor/j2").status, toko.get("mr_tarif_vendor/j2").naik.selisih, push.length], ["perlu-cek", 400000, 1]);

  await M.proses(db, "j2b", trailer({ rinci: { cost: 3300000 } }), opsi); await M.proses(db, "j2c", trailer({ rinci: { cost: 3300000 } }), opsi);
  eq("job lain di cost naik yang sama: tanpa push/email tambahan, tetap perlu-cek", [push.length, [...toko.keys()].filter((k) => k.startsWith("dj_email/tarif_")).length, toko.get("mr_tarif_vendor/j2b").status], [1, 1, "perlu-cek"]);
  await M.proses(db, "j2d", trailer({ rinci: { cost: 3500000 } }), opsi);
  eq("cost naik berbeda: notifikasi baru", [push.length, [...toko.keys()].filter((k) => k.startsWith("dj_email/tarif_")).length], [2, 2]);
  await M.proses(db, "j3", trailer({ rinci: { cost: 2800000 } }), opsi); await M.proses(db, "j4", trailer({ rinci: { cost: 3000000 } }), opsi);
  eq("lebih rendah atau sama: ok tanpa notifikasi", [toko.get("mr_tarif_vendor/j3").status, toko.get("mr_tarif_vendor/j3").naik, toko.get("mr_tarif_vendor/j4").status, push.length, !!toko.get("dj_email/tarif_j3")], ["ok", null, "ok", 2, false]);

  await M.proses(db, JOB, null, opsi);
  eq("job dihapus: catatan dihapus", !!rec(), false);
  await M.proses(db, "j3", trailer({ status: "proses", rinci: { cost: 2800000 } }), opsi);
  eq("tidak lagi selesai: catatan dihapus", !!toko.get("mr_tarif_vendor/j3"), false);

  bersih();
  for (const [n, j] of [["internal", trailer({ rinci: { vendor: "Internal" } })], ["tanpa vendor", trailer({ rinci: { vendor: "" } })], ["belum selesai", trailer({ status: "proses" })], ["cost 0", trailer({ rinci: { cost: 0 } })], ["impor Excel", trailer({ diimpor: true })], ["divisi lain", { kategori: "Marketing", status: "selesai", rinci: { vendor: "X", cost: 5 } }]]) { await M.proses(db, JOB, j, opsi); eq("tidak dicatat: " + n, [!!rec(), push.length], [false, 0]); }

  bersih(); await M.proses(db, JOB, trailer({ rinci: { tujuan: "Kota Antah Berantah" } }), opsi);
  eq("kota tak dikenali: kode null, tanpa ok dan notifikasi", [rec().tujuanKode, rec().asalKode, rec().status, [...toko.keys()].some((k) => k.startsWith("mr_tarif_vendor_ok/")), push.length], [null, "31.74", "ok", false, 0]);
  toko.set("mr_peta_kota/kota-antah-berantah", { kode: "33.74" }); toko.set("mr_peta_kota/jakarta", { kode: "31.71" });
  await M.proses(db, JOB, trailer({ rinci: { tujuan: "Kota Antah Berantah" } }), opsi);
  eq("mr_peta_kota dipakai", [rec().tujuanKode, [...toko.keys()].some((k) => k.startsWith("mr_tarif_vendor_ok/"))], ["33.74", true]);
  await M.proses(db, "j5", trailer({ rinci: { asal: "Jakarta", tujuan: "Surabaya" } }), opsi);
  eq("peta untuk teks ambigu (Jakarta)", toko.get("mr_tarif_vendor/j5").asalKode, "31.71");
  eq("distribusi: asal P pertama, tujuan D terakhir, unit dari jenisArmada", await (async () => { await M.proses(db, "j7", distribusi(), opsi); const r = toko.get("mr_tarif_vendor/j7"); return [r.asalKode, r.tujuanKode, r.unit, r.divisi, r.bayar]; })(), ["32.75", "33.74", "cdd", "distribusi", "cash"]);
  bersih(); toko.set("pengguna/ub", { email: "b@isl.test", peran: "admin", status: "aktif", akses: { mr: 0 } }); toko.set("pengguna/uc", { email: "c@isl.test", peran: "admin", status: "aktif", akses: { mr: 1 } }); toko.set("dj_token/ub_1", { uid: "ub", token: "T-B", diubah: ts(1) });
  await M.proses(db, JOB, trailer(), opsi); await M.proses(db, "k2", trailer({ rinci: { cost: 3300000 } }), opsi);
  eq("penerima: admin akses Master Rate 0 tidak dapat, akses Lihat dapat", [push[0].tokens.sort(), toko.get(`dj_email/tarif_${M.kunciNotif("majujaya__31.74__35.78__tt", 3300000)}`).kepada.sort()], [["T-A", "T-M"], ["admin@isl.test", "c@isl.test", "codcodan1@gmail.com"]]);
  // balapan: job lain membuat tarif terkonfirmasi persis setelah kita membaca "kosong"; create() gagal, dibaca ulang, lalu dibandingkan sebagai kenaikan
  bersih(); const kOk = OK("majujaya", "31.74", "35.78", "tt").split("/")[1], doAsli = db.doc; let sekali = true;
  db.doc = (pt) => { const r = doAsli(pt); if (pt === "mr_tarif_vendor_ok/" + kOk && sekali) return { ...r, get: async () => { if (!sekali) return r.get(); sekali = false; const x = snap(pt); toko.set(pt, { cost: 3000000, tgl: "2026-12-01", jobId: "pertama" }); return { ...x, exists: false, data: () => undefined }; } }; return r; };
  await M.proses(db, "k1", trailer({ rinci: { cost: 3300000 } }), opsi); db.doc = doAsli;
  eq("balapan baseline: baseline pertama bertahan, job kedua perlu-cek + 1 notifikasi", [toko.get("mr_tarif_vendor_ok/" + kOk).cost, toko.get("mr_tarif_vendor/k1").status, push.length], [3000000, "perlu-cek", 1]);
  console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS"); process.exit(gagal ? 1 : 0);
})();
