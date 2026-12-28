// Jalankan: node tests/unit/notif-kelompok.test.js. Notifikasi push Daily Job hanya ke akun kelompoknya; perangkat yang dipakai bergantian hanya menerima untuk akun terakhir.
const Module = require("module"), asli = Module._load, kirim = [];
const ts = (ms) => ({ toMillis: () => ms });
const dok = (id, d, hapus) => ({ id, get: (k) => d[k], data: () => d, ref: { delete: async () => hapus.push(id) } });
const hapus = [], koleksi = {};
Module._load = function (req, ...r) {
  if (req === "firebase-functions/v2/https") return { HttpsError: Error };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, f) => f };
  if (req === "firebase-admin") return { firestore: () => ({ collection: (n) => ({ get: async () => ({ docs: koleksi[n] || [] }) }) }), messaging: () => ({ sendEachForMulticast: async (m) => { kirim.push(m); return { responses: m.tokens.map(() => ({ success: true })) }; } }) };
  return asli.call(this, req, ...r);
};
const { notifDailyJob, tokenTerbaru } = require("../../functions/dailyjob.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
(async () => {
  const P = (id, d) => dok(id, d, hapus);
  koleksi.pengguna = [P("ua", { status: "aktif", kelompokDJ: "kA" }), P("ub", { status: "aktif", kelompokDJ: "kB" }), P("uc", { status: "aktif" }), P("ux", { status: "nonaktif", kelompokDJ: "kA" })];
  koleksi.dj_job = [P("j1", { kelompokId: "kA", judul: "Job A", status: "baru", tglTarget: "2026-12-01" }), P("j2", { kelompokId: "kB", judul: "Job B", status: "baru", tglTarget: "2026-12-01" }), P("j3", { kelompokId: "kB", judul: "Job B2", status: "baru", tglTarget: "2026-12-01" })];
  koleksi.dj_token = [
    P("ua_1", { uid: "ua", token: "HP-A", diubah: ts(100) }),
    P("ub_1", { uid: "ub", token: "HP-B", diubah: ts(100) }),
    P("ua_2", { uid: "ua", token: "HP-BERSAMA", diubah: ts(100) }), // HP dipakai A lalu B
    P("ub_2", { uid: "ub", token: "HP-BERSAMA", diubah: ts(200) }),
    P("uc_1", { uid: "uc", token: "HP-C", diubah: ts(100) }), // tanpa kelompok
    P("ux_1", { uid: "ux", token: "HP-X", diubah: ts(100) }), // nonaktif
  ];
  await notifDailyJob({ scheduleTime: "2026-12-02T02:00:00Z" }); // Rabu 09.00 WIB
  const ke = (t) => kirim.filter((m) => m.tokens.includes(t)).map((m) => m.data.body).join(" | ");
  eq("token sama di dua akun: yang lama dihapus", tokenTerbaru(koleksi.dj_token).usang.map((d) => d.id), ["ua_2"]);
  eq("HP bersama tidak lagi menerima notifikasi kelompok A", kirim.some((m) => m.tokens.includes("HP-BERSAMA") && /1 terlambat/.test(m.data.body)), false);
  eq("HP bersama menerima kelompok B (akun terakhir)", /2 terlambat/.test(ke("HP-BERSAMA")), true);
  eq("anggota A hanya menghitung job kelompok A", /1 terlambat/.test(ke("HP-A")) && !/2 terlambat/.test(ke("HP-A")), true);
  eq("anggota B hanya menghitung job kelompok B", /2 terlambat/.test(ke("HP-B")), true);
  eq("akun tanpa kelompok tidak menerima", ke("HP-C"), "");
  eq("akun nonaktif tidak menerima dan tokennya dihapus", [ke("HP-X"), hapus.includes("ux_1")], ["", true]);
  console.log(gagal ? `${gagal} GAGAL` : "Semua lulus"); process.exit(gagal ? 1 : 0);
})();
