// Jalankan: node tests/unit/daily-job-kirim-tim.test.js (skor Tim tracking: rata-rata, indikator "–", hak lihat, Ops pembina)
const T = require("../../public/js/daily-job-kirim-tim.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const NOW = Date.parse("2026-12-05T10:00:00+07:00"), W = (s) => Date.parse(s + "+07:00"), rentang = [new Date("2026-12-01T00:00:00+07:00"), new Date("2026-12-06T00:00:00+07:00")];
const titik = (op, foto) => [{ t: "P", nama: "Gdg", langkah: { tiba: "2026-12-02T08:00", mulai: "2026-12-02T08:10", selesai: "2026-12-02T09:00" }, oleh: op ? { selesai: op } : {}, dok: { foto: foto ? [{ jenis: "sj" }] : [] } }, { t: "D", nama: "Toko", langkah: { tiba: "2026-12-02T14:00", selesai: "2026-12-02T15:00" }, dok: { foto: foto ? [{ jenis: "sj" }] : [] } }];
const job = (o = {}, r = {}) => ({ customer: "PT A", status: "berjalan", dibuatOleh: "uA", rinci: { noDo: "D1", tglKirim: "2026-12-02", driver: "Joko", plat: "B 1 X", titik: titik("Doni", true), tautanDriver: { dibuat: W("2026-12-02T07:00"), dibuka: W("2026-12-02T07:30") }, liveMaps: { url: "https://maps.app.goo.gl/x" }, terkirim: { w: "2026-12-02T15:00" }, podDriver: { w: W("2026-12-03T09:00") }, podFisik: { w: "2026-12-03T10:00" }, ...r }, ...o });
const peng = [{ uid: "uA", nama: "Ega", peran: "admin" }, { uid: "uH", nama: "Budi", peran: "head" }, { uid: "uD", nama: "Doni", peran: "ops" }, { uid: "uG", nama: "Agus", peran: "ops" }];
const ctx = (extra = {}) => ({ jobs: [job()], peran: "head", uid: "uH", pengguna: peng, rentang, now: NOW, ...extra });

const h = T.hitung(ctx());
eq("Admin semua baik = 100", h.semua.Admin[0].ind, [100, 100, 100]);
eq("skor = rata-rata", h.semua.Admin[0].skor, 100);
eq("Driver semua baik", h.semua.Driver[0].ind, [100, 100, 100, 100]);
eq("Ops pembina = Doni (oleh langkah)", h.semua.Driver[0].pembina, "Doni");
eq("Ops: hanya kepatuhan terhitung", h.semua.Ops.find((x) => x.nama === "Doni").ind, [null, null, 100]);
eq("Head tanpa dana: semua null, skor null", [h.semua.Head[0].ind, h.semua.Head[0].skor], [[null, null, null], null]);

// "–" tidak dihitung ke rata-rata; rata-rata campuran
const j2 = job({}, { titik: titik("Doni", false), liveMaps: undefined }); // foto 1 dari 2 titik ada? titik D tanpa foto -> 0/2; live tidak ada
const d2 = T.hitung(ctx({ jobs: [j2] })).semua.Driver[0];
eq("foto 0%, live 0%", d2.ind, [100, 0, 0, 100]); eq("skor driver 50", d2.skor, 50);
eq("Ops: rata-rata dari driver binaan", T.hitung(ctx({ jobs: [job(), j2] })).semua.Ops.find((x) => x.nama === "Doni").ind[2], 75);
// Admin: order tidak lengkap, tautan dibuat setelah tiba, POD telat
const j3 = job({}, { plat: "", tautanDriver: { dibuat: W("2026-12-02T09:30") }, podFisik: { w: "2026-12-09T10:00" } });
eq("Admin: tidak lengkap/telat/POD >1 hari kerja", T.hitung(ctx({ jobs: [j3] })).semua.Admin[0].ind, [0, 0, 0]);
// Dana opsional
eq("Head dari dana: 1 dari 2 <=4 jam", T.hitung(ctx({ dana: [{ status: "disetujui", dibuat: 1, diubah: 3 * 36e5 }, { status: "disetujui", dibuat: 1, diubah: 9 * 36e5 }] })).semua.Head[0].ind, [50, null, null]);
// Tanpa jejak sama sekali
eq("driver tanpa tautan: semua null", T.hitung(ctx({ jobs: [job({}, { tautanDriver: undefined })] })).semua.Driver[0].ind, [null, null, null, null]);

// Hak lihat
const lihat = (peran, uid, jobs = [job()]) => { const l = T.hitung(ctx({ peran, uid, jobs })).lihat; return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map((x) => x.nama)])); };
eq("Head melihat semua", lihat("head", "uH"), { Admin: ["Ega"], Head: ["Budi"], Ops: ["Doni", "Agus"], Driver: ["Joko"] });
eq("Admin hanya sendiri", lihat("admin", "uA"), { Admin: ["Ega"], Head: [], Ops: [], Driver: [] });
eq("Admin lain tidak melihat Ega", lihat("admin", "uX").Admin, []);
eq("Ops pembina: sendiri + binaan", lihat("ops", "uD"), { Admin: [], Head: [], Ops: ["Doni"], Driver: ["Joko"] });
eq("Ops lain: tanpa binaan", lihat("ops", "uG"), { Admin: [], Head: [], Ops: ["Agus"], Driver: [] });
eq("Driver/peran lain tidak melihat", lihat("driver", "uA"), { Admin: [], Head: [], Ops: [], Driver: [] });
// Edukasi ulang: hanya driver skor <70 pada hak lihat
const rendah = [j2, job({}, { driver: "Udin", titik: titik("Agus", false), liveMaps: undefined })];
eq("edukasi driver <70", T.hitung(ctx({ jobs: rendah })).edukasi.map((x) => x.nama), ["Joko", "Udin"]); 
eq("edukasi untuk Ops pembina saja", T.hitung(ctx({ jobs: rendah, peran: "ops", uid: "uG" })).edukasi.map((x) => x.nama), ["Udin"]);
// Rentang dan batal
eq("job di luar rentang/batal tidak dihitung", T.hitung(ctx({ jobs: [job({}, { tglKirim: "2026-11-01" }), job({ status: "batal" })] })).jumlahJob, 0);
// HTML
eq("html kosong", /dkt-kosong/.test(T.html(ctx({ jobs: [], pengguna: [] }))), true);
const out = T.html(ctx({ jobs: rendah }));
eq("html: banner role=alert", /role="alert"[^>]*>.*Udin/.test(out), true);
eq("html: kartu seragam (Admin 1 + Head 1 + Ops 2 + Driver 2)", (out.match(/dkt-kartu/g) || []).length, 6);
eq("html: nama dilepas aman", /<script/.test(T.html(ctx({ jobs: [job({}, { driver: "<script>" })] }))), false);
console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
