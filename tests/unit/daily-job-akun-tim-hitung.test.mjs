// Jalankan: node tests/unit/daily-job-akun-tim-hitung.test.mjs
import * as A from "../../public/js/daily-job-akun-tim-hitung.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `- ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const tr = { profil: "tracking", kepala: ["u1"], adminKel: ["u3"] }, mk = { profil: "marketing", kepala: ["u1"], adminKel: ["u3"] };
const ang = [{ uid: "u1", nama: "Andi", email: "a@x.id" }, { uid: "u2", nama: "Budi", email: "b@x.id" }, { uid: "u3", nama: "Citra" }, { uid: "u4", nama: "Dedi", akses: { dj: 1 } }];
// jabatan dihitung: kepala > admin > lihat > ops
eq("jabatan Tracking", ang.map((a) => A.jabatanDari(a, tr)), ["kepala", "ops", "admin", "lihat"]);
eq("adminKel diabaikan di kelompok non-Tracking", A.jabatanDari(ang[2], mk), "ops");
eq("kepala yang juga adminKel tetap kepala", A.jabatanDari(ang[0], { ...tr, adminKel: ["u1"] }), "kepala");
eq("kepala yang akses.dj 1 tetap kepala", A.jabatanDari({ uid: "u1", akses: { dj: 1 } }, tr), "kepala");
eq("bentuk datar dj:1 (djDaftarTim)", A.jabatanDari({ uid: "x", dj: 1 }, tr), "lihat");
// opsi dan label
eq("opsi Tracking", A.opsiJabatan(tr).map((o) => o.k), ["ops", "admin", "kepala", "lihat"]);
eq("opsi lain tanpa Admin Tracking", A.opsiJabatan(mk).map((o) => o.n), ["Anggota", "Kepala divisi", "Lihat saja"]);
eq("label chip", [A.labelJabatan(tr, "ops"), A.labelJabatan(tr, "kepala"), A.labelJabatan(mk, "ops"), A.labelJabatan(mk, "kepala")], ["Ops", "Head", "Anggota", "Kepala divisi"]);
eq("ringkas ubah", A.ringkasUbah(tr, "ops", "admin"), "Ops → Admin Tracking");
// kepala lama untuk peringatan
eq("kepala lain bila memilih orang lain", A.kepalaLain(tr, ang, "u2").nama, "Andi");
eq("tak ada kepala lain bila target sendiri kepala", A.kepalaLain(tr, ang, "u1"), null);
eq("kepala kosong", A.kepalaLain({ profil: "tracking", kepala: [] }, ang, "u2"), null);
eq("kepala di luar daftar tetap dikenali", A.kepalaLain({ kepala: ["zz"] }, ang, "u2").uid, "zz");
// urutan: kepala dulu
eq("kepala di urutan pertama", A.urutAnggota([ang[3], ang[1], ang[0]], tr).map((a) => a.nama), ["Andi", "Budi", "Dedi"]);
// adminKel kosong hanya catatan Tracking
eq("catatan admin kosong", [A.adminKosong({ profil: "tracking", adminKel: [] }), A.adminKosong({ profil: "tracking" }), A.adminKosong(tr), A.adminKosong({ profil: "marketing", adminKel: [] })], [true, true, false, false]);
// rolling
eq("pilih Head: kepala tunggal, lepas dari adminKel", A.terapkanJabatan(tr, "u3", "kepala"), { kepala: ["u3"], adminKel: [] });
eq("Ops → Admin Tracking menambah adminKel", A.terapkanJabatan(tr, "u2", "admin"), { kepala: ["u1"], adminKel: ["u3", "u2"] });
eq("keluar dari Head melepas kepala", A.terapkanJabatan(tr, "u1", "ops"), { kepala: [], adminKel: ["u3"] });
eq("keluar dari Admin Tracking melepas adminKel", A.terapkanJabatan(tr, "u3", "lihat"), { kepala: ["u1"], adminKel: [] });
eq("admin tidak berlaku di non-Tracking", A.terapkanJabatan(mk, "u2", "admin").adminKel, ["u3"]);
eq("tidak menggandakan adminKel", A.terapkanJabatan(tr, "u3", "admin").adminKel, ["u3"]);
// validasi
eq("email kosong", A.galatEmail("", ang), "Isi email.");
eq("email salah format", A.galatEmail("eko@", ang), "Tulis alamat email yang benar.");
eq("email terpakai (tak peka huruf besar)", A.galatEmail(" B@X.ID ", ang), "Email ini sudah dipakai akun Budi.");
eq("email sah", A.galatEmail("eko@x.id", ang), "");
eq("nama pendek", !!A.galatNama("A"), true); eq("nama sah", A.galatNama("Eko Prasetyo"), "");
eq("wa kosong boleh", A.galatWa(""), ""); eq("wa sah", A.galatWa("0812 3456 7890"), ""); eq("wa salah", !!A.galatWa("abc"), true);
eq("inisial", [A.inisial("budi"), A.inisial("")], ["B", "?"]);
console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
