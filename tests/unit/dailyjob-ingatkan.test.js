// Jalankan: node tests/unit/dailyjob-ingatkan.test.js. Pengingat PIC Daily Job: izin, pencarian akun PIC, batas 30 menit, notifikasi tanpa token, email masuk antrean.
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const DB = {}, kirim = [], dihapus = [], antre = []; let pakaiN = 0;
const dok = (kol, id) => { const d = DB[kol] && DB[kol][id]; return { id, exists: d !== undefined, get: (k) => (d || {})[k], data: () => d, ref: { update: async (u) => { for (const [k, v] of Object.entries(u)) { const [a, b] = k.split("."); if (b) (d[a] = d[a] || {})[b] = v; else d[k] = v; } }, delete: async () => dihapus.push(`${kol}/${id}`) } }; };
const fs = { runTransaction: async (fn) => fn({ get: async (r) => r.get(), update: (r, u) => r.update(u) }), doc: (p) => { const [k, i] = p.split("/"); return { get: async () => dok(k, i), update: async (u) => dok(k, i).ref.update(u) }; },
  collection: (k) => ({ where: (f, _, v) => ({ get: async () => ({ docs: Object.keys(DB[k] || {}).filter((i) => DB[k][i][f] === v).map((i) => dok(k, i)) }) }), doc: (id) => ({ create: async (x) => { antre.push([id, x]); (DB[k] = DB[k] || {})[id] = x; } }), add: async (x) => { (DB[k] = DB[k] || {})["a" + Object.keys(DB[k] || {}).length] = x; } }) };
let respons = (m) => m.tokens.map(() => ({ success: true }));
Module._load = function (req, ...r) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, f) => f, HttpsError };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, f) => f };
  if (req === "firebase-admin") return { firestore: () => fs, messaging: () => ({ sendEachForMulticast: async (m) => { kirim.push(m); return { responses: respons(m) }; } }) };
  return asli.call(this, req, ...r);
};
require("../../functions/notif-kuota-jalan").pakaiHari = async () => ({ n: pakaiN, batas: 100 });
const { ingatkan, ingatkanPicDJ, keterangan, pesan, emailPic } = require("../../functions/dailyjob-ingatkan.js");
const ts = (ms) => ({ toMillis: () => ms });
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const NOW = Date.parse("2026-12-02T03:00:00Z"); // 10.00 WIB
const reset = () => {
  DB.pengguna = { kep: { nama: "Dede", status: "aktif", kelompokDJ: "kA" }, kepB: { nama: "Budi", status: "aktif", kelompokDJ: "kB" }, ang: { nama: "Tia", status: "aktif", kelompokDJ: "kA" }, adm: { nama: "Adi", status: "aktif", peran: "admin" },
    nadia: { nama: "Nadia", status: "aktif", kelompokDJ: "kA", emailKontak: "nadia@mail.id", email: "nadia@dj.isl-hub.app" }, off: { nama: "Nadia", status: "nonaktif", kelompokDJ: "kA" }, mst: { nama: "Ega Mulya", email: "codcodan1@gmail.com", status: "aktif" } };
  DB.dj_kelompok = { kA: { kepala: ["kep"] }, kB: { kepala: ["kepB"] } };
  DB.dj_job = { j1: { kelompokId: "kA", judul: "Quotation PT X", pic: " nadia ", status: "proses", tglTarget: "2026-11-30" }, j2: { kelompokId: "kA", judul: "Selesai", pic: "Nadia", status: "selesai" }, j3: { kelompokId: "kA", judul: "PIC hantu", pic: "Hantu", status: "baru" }, j4: { kelompokId: "kA", judul: "Dari master", pic: "Ega Mulya", status: "tunggu", tglTarget: "2026-12-10" } };
  DB.dj_token = {}; DB.dj_job.j1.pengingatTerakhir = undefined; kirim.length = antre.length = dihapus.length = 0; pakaiN = 0; respons = (m) => m.tokens.map(() => ({ success: true }));
};
const mintaUid = (uid, email = "x@mail.id", auth_time = NOW / 1000 - 100) => ({ auth: { uid, token: { email, auth_time } } });
const coba = async (uid, d, now = NOW, email) => { try { return await ingatkan({ ...mintaUid(uid, email), data: d }, now); } catch (e) { return e.code; } };
(async () => {
  reset();
  eq("tanpa login ditolak", await ingatkan({ data: { jobId: "j1", kanal: "email" } }, NOW).catch((e) => e.code), "unauthenticated");
  eq("kanal tidak dikenal ditolak", await coba("kep", { jobId: "j1", kanal: "sms" }), "invalid-argument");
  eq("anggota biasa ditolak", await coba("ang", { jobId: "j1", kanal: "email" }), "permission-denied");
  eq("kepala kelompok lain ditolak", await coba("kepB", { jobId: "j1", kanal: "email" }), "permission-denied");
  eq("job tidak ada", await coba("kep", { jobId: "zz", kanal: "email" }), "not-found");
  eq("job selesai ditolak", await coba("kep", { jobId: "j2", kanal: "email" }), "failed-precondition");
  eq("PIC tanpa akun: PIC belum terhubung ke akun", await ingatkan({ ...mintaUid("kep"), data: { jobId: "j3", kanal: "email" } }, NOW).catch((e) => [e.code, e.message]), ["failed-precondition", "PIC belum terhubung ke akun"]);
  eq("kepala kelompok sama: email masuk antrean", [await coba("kep", { jobId: "j1", kanal: "email" }), antre.length], [{ terkirim: true, kanal: "email", waktu: NOW }, 1]);
  const [kunci, a] = antre[0] || [];
  eq("antrean: tahap pengingat, ke email kontak, kunci unik", [a.tahap, a.kepada, a.status, a.subjek, kunci.startsWith("ingat_j1_")], ["pengingat", ["nadia@mail.id"], "antre", "Pengingat job: Quotation PT X", true]);
  eq("isi email: nama PIC, judul, terlambat 2 hari, nama pengirim", a.isi, 'Halo Nadia, mohon segera selesaikan job "Quotation PT X" (target 30 Nov 2026, terlambat 2 hari). Terima kasih. — Dede');
  eq("aktivitas dicatat dan waktu terakhir disimpan", [Object.values(DB["dj_job/j1/aktivitas"] || {}).map((x) => [x.jenis, x.kanal, x.oleh, x.uid]), DB.dj_job.j1.pengingatTerakhir], [[["pengingat", "email", "Dede", "kep"]], { email: NOW }]);
  eq("email kedua dalam 30 menit ditolak", await ingatkan({ ...mintaUid("kep"), data: { jobId: "j1", kanal: "email" } }, NOW + 10 * 60e3).catch((e) => [e.code, e.message]), ["resource-exhausted", "Pengingat lewat Email untuk job ini baru dikirim. Coba lagi 20 menit lagi."]);
  eq("kanal lain tidak terhambat jeda email (wa)", (await coba("kep", { jobId: "j1", kanal: "wa" }, NOW + 60e3)).terkirim, true);
  eq("setelah 30 menit boleh lagi", (await coba("kep", { jobId: "j1", kanal: "email" }, NOW + 31 * 60e3)).terkirim, true);
  reset(); eq("admin boleh", (await coba("adm", { jobId: "j1", kanal: "email" })).terkirim, true);
  reset(); eq("master boleh (tanpa profil kelompok)", (await coba("mst", { jobId: "j1", kanal: "email" }, NOW, "codcodan1@gmail.com")).terkirim, true);
  eq("master sebagai PIC (bukan anggota kelompok) ditemukan", (await coba("kep", { jobId: "j4", kanal: "wa" })).terkirim, true);
  reset(); pakaiN = 70; eq("kuota harian >= 70%: jatah customer, tidak masuk antrean, jeda tidak terpakai", [await ingatkan({ ...mintaUid("kep"), data: { jobId: "j1", kanal: "email" } }, NOW).catch((e) => [e.code, /disisihkan untuk customer/.test(e.message)]), antre.length, DB.dj_job.j1.pengingatTerakhir], [["resource-exhausted", true], 0, undefined]);
  reset(); pakaiN = 69; eq("kuota 69%: masih boleh", (await coba("kep", { jobId: "j1", kanal: "email" })).terkirim, true);
  reset(); DB.dj_email = Object.fromEntries(Array.from({ length: 20 }, (_, i) => ["x" + i, { olehUid: "kep", tahap: "pengingat", dibuat: NOW - 3600e3 }])); eq("batas 20 email pengingat per pengirim per hari", await coba("kep", { jobId: "j1", kanal: "email" }), "resource-exhausted");
  DB.dj_email = Object.fromEntries(Array.from({ length: 20 }, (_, i) => ["y" + i, { olehUid: "kep", tahap: "pengingat", dibuat: NOW - 30 * 3600e3 }])); eq("pengingat kemarin tidak dihitung", (await coba("kep", { jobId: "j1", kanal: "email" })).terkirim, true);
  reset(); DB.dj_job.j1.pengingatTerakhir = { email: NOW + 99 * 3600e3 }; eq("jeda masa depan (disusupi) diabaikan", (await coba("kep", { jobId: "j1", kanal: "email" })).terkirim, true);
  reset(); DB.pengguna.nadia2 = { nama: "NADIA", status: "aktif", kelompokDJ: "kA" }; eq("nama PIC ganda ditolak", await ingatkan({ ...mintaUid("kep"), data: { jobId: "j1", kanal: "notif" } }, NOW).catch((e) => [e.code, e.message]), ["failed-precondition", "Nama PIC ganda di kelompok ini; samakan nama akun di Akun & akses"]);
  DB.pengguna.nadia2.status = "nonaktif"; eq("nama sama tetapi nonaktif tidak membuat ganda", (await coba("kep", { jobId: "j1", kanal: "wa" })).terkirim, true);
  reset(); DB.pengguna.kep.akses = { dj: 1 }; eq("kepala akses lihat saja ditolak", await coba("kep", { jobId: "j1", kanal: "email" }), "permission-denied");
  DB.pengguna.kep.akses = { dj: 2 }; eq("kepala akses kelola boleh", (await coba("kep", { jobId: "j1", kanal: "wa" })).terkirim, true);
  reset(); DB.dj_kelompok.kA.kepala = ["kepB"]; DB.pengguna.kepB.kelompokDJ = "kB"; eq("kepala tercatat tetapi bukan anggota kelompok ditolak", await coba("kepB", { jobId: "j1", kanal: "email" }), "permission-denied");
  reset(); eq("sesi usang ditolak", await ingatkan({ ...mintaUid("kep", "x@mail.id", NOW / 1000 - 90000), data: { jobId: "j1", kanal: "email" } }, NOW).catch((e) => e.code), "unauthenticated");
  reset(); eq("email: reply-to ke pengirim dan olehUid tercatat", (await coba("kep", { jobId: "j1", kanal: "email" })) && [antre[0][1].olehUid, antre[0][1].balasKe], ["kep", null]);
  reset(); DB.pengguna.kep.emailKontak = "dede@mail.id"; await coba("kep", { jobId: "j1", kanal: "email" }); eq("balasKe memakai email kontak pengirim", antre[0][1].balasKe, "dede@mail.id");
  reset(); DB.pengguna.nadia.emailKontak = ""; eq("PIC tanpa email nyata (hanya email sintetis) ditolak", await coba("kep", { jobId: "j1", kanal: "email" }), "failed-precondition");
  reset(); eq("notif tanpa token: belum-aktif, tidak dicatat", [await coba("kep", { jobId: "j1", kanal: "notif" }), kirim.length, DB.dj_job.j1.pengingatTerakhir], [{ terkirim: false, alasan: "belum-aktif" }, 0, { notif: 0 }]);
  DB.dj_token = { t1: { uid: "nadia", token: "A", diubah: ts(1) }, t2: { uid: "nadia", token: "B", diubah: ts(2) }, t3: { uid: "nadia", token: "A", diubah: ts(0) } };
  eq("notif dengan token: terkirim, token ganda dibuang", [(await coba("kep", { jobId: "j1", kanal: "notif" })).terkirim, kirim[0].tokens, dihapus.length], [true, ["A", "B"], 1]);
  eq("payload notif: judul, tag, url, prioritas tinggi", [kirim[0].data.title, kirim[0].data.tag, kirim[0].data.url, kirim[0].webpush.headers.Urgency, /Dari Dede/.test(kirim[0].data.body)], ["Pengingat job", "ingat-j1", "app.html#dailyjob", "high", true]);
  reset(); DB.dj_token = { t1: { uid: "nadia", token: "A", diubah: ts(1) } }; respons = () => [{ success: false, error: { code: "messaging/registration-token-not-registered" } }];
  eq("token mati: belum-aktif dan token dihapus", [await coba("kep", { jobId: "j1", kanal: "notif" }), dihapus.includes("dj_token/t1")], [{ terkirim: false, alasan: "belum-aktif" }, true]);
  eq("keterangan: terlambat dan status", [keterangan({ tglTarget: "2026-11-30" }, NOW), keterangan({ tglTarget: "2026-12-10", status: "tunggu" }, NOW), pesan({ judul: "J", status: "baru" }, "Nia", "Dede", NOW)], ["terlambat 2 hari", "tertunda", 'Halo Nia, mohon segera selesaikan job "J" (target belum ada, dikerjakan). Terima kasih. — Dede']);
  eq("emailPic: kontak, lalu email login nyata", [emailPic({ get: (k) => ({ emailKontak: "", email: "a@b.id" })[k] }), emailPic({ get: (k) => ({ email: "u@dj.isl-hub.app" })[k] })], ["a@b.id", ""]);
  const Q = require("../../functions/notif-kuota-jalan"), h0 = Q.pakaiHari; Q.pakaiHari = async () => { throw new Error("boom"); }; reset(); console.error = () => {};
  // fungsi terekspor memakai jam sungguhan, jadi sesi harus relatif ke sekarang
  eq("galat tak terduga menjadi HttpsError internal", await ingatkanPicDJ({ ...mintaUid("kep", undefined, Date.now() / 1000 - 100), data: { jobId: "j1", kanal: "email" } }).catch((e) => [e instanceof HttpsError, e.code]), [true, "internal"]); Q.pakaiHari = h0;
  console.log(gagal ? `${gagal} GAGAL` : "Semua lulus"); process.exit(gagal ? 1 : 0);
})();
