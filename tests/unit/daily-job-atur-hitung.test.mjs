// Jalankan: node tests/unit/daily-job-atur-hitung.test.mjs
import * as H from "../../public/js/daily-job-atur-hitung.js";
import * as B from "../../public/js/daily-job-bast-hitung.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `- ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };

eq("peran master", H.peranAtur({ master: true, kelola: true }), "Master");
eq("peran admin", H.peranAtur({ kelola: true }), "Admin");
eq("peran kepala", H.peranAtur({ kepala: true }), "Head");
eq("peran anggota = Ops", H.peranAtur({}), "Ops");
eq("lihat saja selalu Ops", H.peranAtur({ master: true, lihatSaja: true }), "Ops");
eq("Head tidak boleh bagian Admin", [H.bisa("Head", "Admin"), H.bisa("Head", "Head"), H.bisa("Ops", "Head"), H.bisa("Admin", "Master")], [false, true, false, false]);
// Admin Tracking (uid eksplisit di adminKel) setara Head untuk Pengaturan Tracking, kecuali Hak akses (Master) dan Akun tim (Admin)
eq("peran Admin Tracking", H.peranAtur({ adminKel: true }), "Admin Tracking");
eq("kepala menang atas adminKel", H.peranAtur({ kepala: true, adminKel: true }), "Head");
eq("admin aplikasi menang atas adminKel", H.peranAtur({ kelola: true, adminKel: true }), "Admin");
eq("lihat saja tetap Ops walau adminKel", H.peranAtur({ adminKel: true, lihatSaja: true }), "Ops");
eq("Admin Tracking boleh semua bagian selain akun dan akses", H.SEC.filter((s) => H.bisa("Admin Tracking", s[3])).map((s) => s[0]), ["cek", "ba", "ingat", "unit", "sla", "dana", "kontak", "nomor", "bagi"]);
eq("Head sama dengan Admin Tracking", H.SEC.filter((s) => H.bisa("Head", s[3])).map((s) => s[0]), H.SEC.filter((s) => H.bisa("Admin Tracking", s[3])).map((s) => s[0]));
eq("Ops tidak boleh bagian apa pun", H.SEC.filter((s) => H.bisa("Ops", s[3])).length, 0);
eq("hanya Admin dan Master mengurus Akun tim", [H.bisa("Head", "Admin"), H.bisa("Admin", H.bagianDari("akun")[3]), H.bisa("Master", H.bagianDari("akun")[3])], [false, true, true]);
eq("label kunci Head menyebut Admin Tracking", H.labelKunci("Head"), "Head, Admin Tracking, Admin, Master");
// nilai dan periksa
eq("nilai bawaan batas dana", H.nilai({}, "dana", "batasHead"), 5000000);
eq("nilai tersimpan", H.nilai({ sla: { jam: 48 } }, "sla", "jam"), 48);
eq("nilai tak sah jatuh ke bawaan", H.nilai({ sla: { jam: "x" } }, "sla", "jam"), 24);
eq("periksa angka berformat", H.periksa("dana", "batasHead", "7.500.000"), { v: 7500000 });
eq("periksa di luar batas", !!H.periksa("sla", "target", "150").err, true);
eq("periksa kosong", !!H.periksa("bagi", "hari", " ").err, true);
eq("periksa email salah", !!H.periksa("kontak", "email", "bukan").err, true);
eq("periksa email kosong boleh", H.periksa("kontak", "email", ""), { v: "" });
eq("periksa wa salah", !!H.periksa("kontak", "wa", "abc").err, true);
eq("periksa bagian sla", H.periksaBagian("sla", { jam: "48", target: "90" }), { map: { jam: 48, target: 90 } });
eq("masa tautan bawaan 365 hari", H.masaBagiMs({}), 365 * 864e5);
eq("masa tautan 90 hari", H.masaBagiMs({ bagi: { hari: 90 } }), 90 * 864e5);
// checklist
eq("cek efektif bawaan", H.cekEfektif({}, "cdd").map((a) => a.n), B.templateArea("cdd").map((a) => a.n));
eq("cek efektif kustom", H.cekEfektif({ cek: { cdd: [{ n: "A", items: ["x"] }] } }, "cdd"), [{ n: "A", items: ["x"] }]);
eq("cek kustom jenis lain tetap bawaan", H.cekKustom({ cek: { cdd: [{ n: "A", items: ["x"] }] } }, "van"), false);
eq("periksa cek kosong", !!H.periksaCek([]).err, true);
eq("periksa cek area tanpa item", !!H.periksaCek([{ n: "A", items: [" "] }]).err, true);
eq("periksa cek rapikan", H.periksaCek([{ n: " A ", items: [" x ", ""] }]), { v: [{ n: "A", items: ["x"] }] });
eq("buatAreas pakai kustom", B.buatAreas("cdd", { cdd: [{ n: "A", items: ["x", "y"] }] }).map((a) => [a.n, a.items.map((i) => i.n)]), [["A", ["x", "y"]]]);
eq("buatAreas tanpa kustom = bawaan", B.buatAreas("cdd").length, B.templateArea("cdd").length);
eq("buatAreas kustom unit lain diabaikan", B.buatAreas("van", { cdd: [{ n: "A", items: ["x"] }] }).length, B.templateArea("van").length);
eq("dokBaru memakai checklist kelompok", B.dokBaru("k1", { unit: "cdd" }, { cdd: [{ n: "A", items: ["x"] }] }).areas.map((a) => a.n), ["A"]);
// matriks
const m = Object.fromEntries(H.matriksAkses());
eq("matriks SLA: Ops lihat, Admin Tracking dan Head ubah, Master ubah+hapus", [m["SLA dan target"].Ops, m["SLA dan target"]["Admin Tracking"], m["SLA dan target"].Head, m["SLA dan target"].Master], ["Lihat", "Ubah", "Ubah", "Ubah · Hapus"]);
eq("matriks Akun tim: hanya Admin dan Master ubah", [m["Akun tim (buat akun, jabatan)"].Head, m["Akun tim (buat akun, jabatan)"]["Admin Tracking"], m["Akun tim (buat akun, jabatan)"].Admin], ["Lihat", "Lihat", "Ubah"]);
eq("matriks kontak: Head ubah", m["Kontak di dokumen"].Head, "Ubah");
eq("matriks hak akses: hanya Master ubah", [m["Hak akses"].Head, m["Hak akses"].Admin, m["Hak akses"].Master], ["Lihat", "Lihat", "Ubah"]);
console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
