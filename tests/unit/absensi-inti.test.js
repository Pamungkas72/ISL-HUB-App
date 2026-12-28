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
// foto: nama unik per percobaan, milik pemanggil, jenis dan tanggal dokumen cocok
const f = (u, t, j, ms = "1765440000000") => `absensi/${u}/${t}/${j}-${ms}.jpg`;
assert.ok(I.fotoSah(f("u1", "2026-12-11", "masuk"), "u1", "masuk", "2026-12-11"));
assert.ok(I.fotoSah(f("u1", "2026-12-11", "pulang", "1765440000"), "u1", "pulang", "2026-12-11"));
assert.ok(!I.fotoSah(f("u2", "2026-12-11", "masuk"), "u1", "masuk", "2026-12-11"));
assert.ok(!I.fotoSah(f("u1", "2026-12-11", "pulang"), "u1", "masuk", "2026-12-11"));
assert.ok(!I.fotoSah(f("u1", "2026-12-10", "masuk"), "u1", "masuk", "2026-12-11")); // tanggal salah
assert.ok(!I.fotoSah("absensi/u1/2026-12-11/masuk.jpg", "u1", "masuk", "2026-12-11")); // nama lama tanpa epoch
assert.ok(!I.fotoSah("absensi/u1/2026-12-11/masuk-ulang.jpg", "u1", "masuk", "2026-12-11"));
assert.ok(!I.fotoSah("absensi/u1/../u2/2026-12-11/masuk-1765440000000.jpg", "u1", "masuk", "2026-12-11"));
assert.ok(!I.fotoSah(null, "u1", "masuk", "2026-12-11"));
// foto segar: <= 15 menit, bukan dari masa depan
const sk = Date.UTC(2026, 11, 11, 3, 0);
assert.ok(I.fotoSegar(sk - 15 * 60e3, sk) && !I.fotoSegar(sk - 15 * 60e3 - 1, sk) && !I.fotoSegar(sk + 61e3, sk) && !I.fotoSegar(NaN, sk));
// shift lewat tengah malam: masuk 00:30 WIB sebelum selesai 06:00 milik kemarin; telat dihitung terhadap mulai kemarin
const n0030 = Date.UTC(2026, 11, 11, 17, 30), n2230 = Date.UTC(2026, 11, 11, 15, 30), n0630 = Date.UTC(2026, 11, 11, 23, 30);
assert.strictEqual(I.tanggalDokMasuk(n0030, malam), "2026-12-11"); // 00:30 WIB 12 Des -> dokumen 11 Des
assert.strictEqual(I.tanggalDokMasuk(n2230, malam), "2026-12-11");
assert.strictEqual(I.tanggalDokMasuk(n0630, malam), "2026-12-12"); // 06:30 WIB 12 Des sudah lewat selesai
assert.strictEqual(I.tanggalDokMasuk(n0030, tpl), "2026-12-12"); // shift biasa tidak bergeser
assert.strictEqual(I.menitMasukDok(n0030, "2026-12-11"), 30 + 1440);
assert.strictEqual(I.menitMasukDok(n2230, "2026-12-11"), 22 * 60 + 30);
assert.deepStrictEqual(I.statusMasuk(I.menitMasukDok(n0030, "2026-12-11"), "22:00", 15, false), { status: "terlambat", telatMenit: 150 });
assert.deepStrictEqual(I.statusMasuk(I.menitMasukDok(n2230, "2026-12-11"), "22:00", 15, false), { status: "terlambat", telatMenit: 30 });
// dinas setelah 14.00 WIB di hari H disetujui otomatis; sebelumnya menunggu; hari depan menunggu
const h13 = Date.UTC(2026, 11, 11, 6, 59), h14 = Date.UTC(2026, 11, 11, 7, 0);
assert.ok(!I.langsungSetuju("2026-12-11", h13) && I.langsungSetuju("2026-12-11", h14) && !I.langsungSetuju("2026-12-12", h14) && I.langsungSetuju("2026-12-10", h13));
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
// dinas-ditolak dan absenPulang ditegakkan di absensi.js (butuh Firestore); batas pulang malam diuji lewat batasPulangMs di atas
console.log("absensi-inti: lulus");
// saklar Absensi: hanya true yang aktif; cache 60 detik
assert.strictEqual(I.saklarAbsensi({ absensi: true }), true);
for (const v of [undefined, null, {}, { absensi: false }, { absensi: "true" }, { absensi: 1 }]) assert.strictEqual(I.saklarAbsensi(v), false);
assert.strictEqual(I.cacheMasihBerlaku(null, 1000, 60e3), false);
assert.strictEqual(I.cacheMasihBerlaku({ v: true, t: 1000 }, 60999, 60e3), true);
assert.strictEqual(I.cacheMasihBerlaku({ v: true, t: 1000 }, 61000, 60e3), false);
// jaringan kantor: IPv4 utuh, IPv6 /64, privat ditolak; XFF depan (buatan klien) diabaikan
assert.strictEqual(I.kunciJaringan("203.0.113.5"), "203.0.113.5");
assert.strictEqual(I.kunciJaringan("::ffff:203.0.113.5"), "203.0.113.5");
assert.strictEqual(I.kunciJaringan("2001:db8:1:2:aaaa::1"), I.kunciJaringan("2001:0db8:0001:0002:bbbb:cccc:dddd:eeee"));
assert.notStrictEqual(I.kunciJaringan("2001:db8:1:3::1"), I.kunciJaringan("2001:db8:1:2::1"));
for (const v of ["192.168.1.4", "10.0.0.2", "172.20.0.1", "127.0.0.1", "::1", "fd00::1", "", "abc"]) assert.strictEqual(I.kunciJaringan(v), null, v);
assert.strictEqual(I.ipKlien({ rawRequest: { ip: "203.0.113.5", headers: { "x-forwarded-for": "203.0.113.5, 198.51.100.7" } } }), "198.51.100.7");
assert.strictEqual(I.terlaluPagi(419, "09:00"), true);
assert.strictEqual(I.terlaluPagi(420, "09:00"), false);
assert.strictEqual(I.batasLemburMs("2026-12-28", tpl), I.msWib("2026-12-29", 5 * 60));
assert.deepStrictEqual(I.validasiLembur({ pekerjaan: "rekap", penugas: "Inisiatif sendiri" }, "u1"), { pekerjaan: "rekap", penugas: "Inisiatif sendiri", lampiran: [] });
assert.throws(() => I.validasiLembur({ pekerjaan: "rekap", penugas: "" }, "u1"), I.GalatInput);
assert.throws(() => I.validasiLembur({ pekerjaan: "x", penugas: "y", lampiran: ["absensi_lembur/u2/a/b.pdf"] }, "u1"), I.GalatInput);
