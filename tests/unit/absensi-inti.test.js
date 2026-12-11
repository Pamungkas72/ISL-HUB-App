// Jalankan: node tests/unit/absensi-inti.test.js (fungsi murni absensi; tanpa Firebase)
const assert = require("assert");
const I = require("../../functions/absensi-inti.js");
const tpl = { mulai: "09:00", selesai: "17:00" }, malam = { mulai: "22:00", selesai: "06:00" };

// jarak: 0,001 derajat lintang ~ 111 m
assert.ok(Math.abs(I.jarakM(-6.2, 106.8, -6.201, 106.8) - 111.2) < 1);
assert.strictEqual(Math.round(I.jarakM(1, 1, 1, 1)), 0);
// zona: dalam radius dan terdekat
const zona = [{ id: "a", nama: "A", lat: -6.2, lng: 106.8, radius: 100 }, { id: "b", nama: "B", lat: -6.3, lng: 106.8, radius: 50 }];
assert.strictEqual(I.cekZona(-6.2005, 106.8, zona).dalam.id, "a");
const luar = I.cekZona(-6.21, 106.8, zona);
assert.strictEqual(luar.dalam, null); assert.strictEqual(luar.terdekat.id, "a"); assert.ok(luar.terdekat.jarak > 1000);
assert.strictEqual(I.cekZona(1, 1, []).terdekat, null);
// tanggal WIB: 17:30 UTC = 00:30 WIB hari berikutnya
const utc = Date.UTC(2026, 11, 11, 17, 30);
assert.strictEqual(I.tanggalWib(utc), "2026-12-12"); assert.strictEqual(I.menitWib(utc), 30);
assert.strictEqual(I.hariIso("2026-12-11"), 5); assert.strictEqual(I.hariIso("2026-12-13"), 7);
assert.strictEqual(I.tambahHari("2026-12-31", 1), "2027-01-01");
assert.strictEqual(I.hhmmKeMenit("09:30"), 570); assert.strictEqual(I.hhmmKeMenit("24:00"), null); assert.strictEqual(I.hhmmKeMenit("9:00"), null);
assert.ok(I.tanggalSah("2026-02-28") && !I.tanggalSah("2026-02-30") && !I.tanggalSah("2026-2-3"));
// status telat: toleransi 15 menit, telatMenit dari jam mulai
assert.deepStrictEqual(I.statusMasuk(9 * 60 + 15, "09:00", 15, false), { status: "tepat", telatMenit: 0 });
assert.deepStrictEqual(I.statusMasuk(9 * 60 + 16, "09:00", 15, false), { status: "terlambat", telatMenit: 16 });
assert.deepStrictEqual(I.statusMasuk(8 * 60, "09:00", 15, false), { status: "tepat", telatMenit: 0 });
assert.deepStrictEqual(I.statusMasuk(11 * 60, "09:00", 15, true), { status: "tepat", telatMenit: 0 }); // bebasTelat
// jam selesai dan batas pulang
assert.strictEqual(I.selesaiMs("2026-12-11", tpl), Date.UTC(2026, 11, 11, 10, 0));
assert.strictEqual(I.selesaiMs("2026-12-11", malam), Date.UTC(2026, 11, 11, 23, 0));
assert.strictEqual(I.batasPulangMs("2026-12-11", tpl), Date.UTC(2026, 11, 11, 17, 0)); // 00:00 WIB 12 Des
assert.strictEqual(I.batasPulangMs("2026-12-11", malam), Date.UTC(2026, 11, 12, 5, 0)); // 06:00 + 6 jam WIB
// pengingat: selesai -> 1, +30 menit -> 2, lainnya 0
const s = I.selesaiMs("2026-12-11", tpl);
assert.deepStrictEqual([-1, 0, 1799e3, 1800e3, 3599e3, 3600e3].map((d) => I.noPengingat(s + d, s)), [0, 1, 1, 2, 2, 0]);
// foto: path harus milik pemanggil dan jenis yang benar
assert.ok(I.fotoSah("absensi/u1/2026-12-11/masuk.jpg", "u1", "masuk"));
assert.ok(!I.fotoSah("absensi/u2/2026-12-11/masuk.jpg", "u1", "masuk"));
assert.ok(!I.fotoSah("absensi/u1/2026-12-11/pulang.jpg", "u1", "masuk"));
assert.ok(!I.fotoSah("absensi/u1/../u2/2026-12-11/masuk.jpg", "u1", "masuk"));
// validasi dinas
const hari = "2026-12-11", ok = { jenisTujuan: "customer", namaTujuan: "PT A", kontakNama: "Budi", kontakHp: "0812-3456", alamat: "Jl. X", lat: -6.2, lng: 106.8, kebutuhan: "Survei", alasan: "Meeting", lampiran: ["absensi_dinas/u1/abc12345/a.jpg"] };
assert.strictEqual(I.validasiDinas(ok, "u1", hari).tanggal, hari);
assert.strictEqual(I.validasiDinas({ ...ok, tanggal: "2026-12-18" }, "u1", hari).tanggal, "2026-12-18");
const gagal = (d, u = "u1") => assert.throws(() => I.validasiDinas(d, u, hari), I.GalatInput);
gagal({ ...ok, tanggal: "2026-12-19" }); gagal({ ...ok, tanggal: "2026-12-10" }); gagal({ ...ok, tanggal: "bukan" });
gagal({ ...ok, jenisTujuan: "x" }); gagal({ ...ok, namaTujuan: "  " }); gagal({ ...ok, alasan: "a".repeat(501) });
gagal({ ...ok, lat: NaN }); gagal({ ...ok, lat: 91 }); gagal({ ...ok, lng: "1" }); gagal({ ...ok, kontakHp: "abc" });
gagal({ ...ok, lampiran: ["absensi_dinas/u2/x/a.jpg"] }); gagal({ ...ok, lampiran: ["absensi_dinas/u1/../u2/a.jpg"] }); gagal({ ...ok, lampiran: Array(6).fill("absensi_dinas/u1/x/a.jpg") });
gagal({ ...ok, id: "pendek" }); gagal(null);
console.log("absensi-inti: lulus");
