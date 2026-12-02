// Jalankan: node tests/unit/uang-jalan-master.test.mjs
import { hitung, kunciUJ, namaRute, rasioAwal, rincianSingkat, ARMADA_BARU, adaTrailer, hitungGrid, pecahRute, semuaArmada, templateDariBaris, teksRingkas, normKode, armadaDari, jenisDari, namaTambahan } from "../../public/js/uang-jalan-hitung.js";
import { tolAuto, golArmada, faktorGol, tolDipakai, jarakPP, durasiTeks, decodePolyline } from "../../public/js/uang-jalan-hitung.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const dasar = { jarak: "210", rasio: "5", solar: "6.800", tol: "135.000", mel: "50.000", digaji: true, bulat: 1000 };
const a = hitung({ ...dasar, opsi: { helper: "150.000", asuransi: "25.000", insentif: "100.000" } });
eq("BBM = 210/5 x 6.800", [a.liter, a.bbm], [42, 285600]);
eq("driver digaji: insentif diabaikan, subtotal, pembulatan, total", [a.subtotal, a.pembulatan, a.total, a.manual], [645600, 400, 646000, false]);
const b = hitung({ ...dasar, rasio: "4", tol: "135.000", mel: "75.000", digaji: false, opsi: { tkbm: "120.000", insentif: "100.000" } });
eq("driver tidak digaji: insentif dihitung (Fuso)", [b.bbm, b.subtotal, b.total, b.baris.map((x) => x.k)], [357000, 787000, 787000, ["bbm", "tol", "mel", "tkbm", "insentif"]]);
eq("angka manual menimpa total, hitungTotal tetap terlihat", [hitung({ ...dasar, manual: "700.000" }).total, hitung({ ...dasar, manual: "700.000" }).manual, hitung({ ...dasar, manual: "700.000" }).hitungTotal], [700000, true, 471000]);
eq("tanpa pembulatan", hitung({ ...dasar, bulat: 0 }).total, 470600);
eq("rasio desimal koma", hitung({ ...dasar, rasio: "2,5" }).bbm, Math.round(84 * 6800));
eq("jarak atau rasio kosong: BBM 0, tidak error", [hitung({ ...dasar, jarak: "" }).bbm, hitung({ ...dasar, rasio: "0" }).bbm], [0, 0]);
eq("komponen lain ikut total, nominal 0 diabaikan", hitung({ ...dasar, bulat: 0, lain: [{ nama: "Uang parkir", v: "10.000" }, { nama: "Kosong", v: "0" }] }).baris.map((x) => x.n), ["BBM", "Tol", "Biaya mel", "Uang parkir"]);
eq("kunci dan nama rute", [kunciUJ("Cikarang", "Subang ", "cdd"), namaRute(" Cikarang", "Subang ")], ["cikarang__subang__cdd", "Cikarang → Subang"]);
eq("rasio bawaan dan override pengaturan", [rasioAwal("cdd"), rasioAwal("cdd", { rasio: { cdd: 5.5 } }), rasioAwal("zzz")], [5, 5.5, 0]);
eq("rincian singkat", rincianSingkat(a), "BBM 285.600 · Tol 135.000 · Mel 50.000 · Helper, Asuransi");
// tahap 1: armada, kode project, grid kalkulator
eq("armada baru: trailer = kepala truk, lama tidak jadi pilihan", [ARMADA_BARU.length, armadaDari("te").rasio, armadaDari("tt").rasio, armadaDari("t20").nama, adaTrailer("te"), adaTrailer("t40"), adaTrailer("cdd")], [9, 3, 2.5, "Trailer 20ft (lama)", true, true, false]);
eq("kode project masuk kunci; UMUM/kosong = kunci lama", [kunciUJ("Cikarang", "Subang", "cdd", "prj-ind01"), kunciUJ("Cikarang", "Subang", "cdd", "UMUM"), kunciUJ("Cikarang", "Subang", "cdd"), normKode(" prj ind01 ")], ["cikarang__subang__cdd__prj_ind01", "cikarang__subang__cdd", "cikarang__subang__cdd", "PRJ-IND01"]);
const peng = { solar: 6800, bulat: 1000, rasio: {} }, kol = [{ id: "k1", nama: "Parkir" }, { id: "k2", nama: "" }];
const g = { kode: "PRJ-IND01", rute: "Cikarang → Tg. Priok", armada: "cdd", kontainer: "", jarak: "120", solar: "", rasio: "", mel: "150.000", insentif: "250.000", tol: "185.000", x: { k1: "50.000", k2: "9.999" } };
const hg = hitungGrid(g, kol, peng, null);
eq("grid: BBM 120/5 x 6.800 = 163.200, insentif dihitung, kolom tambahan ikut, kolom tanpa judul diabaikan", [hg.bbm, hg.total, hg.baris.map((x) => x.n)], [163200, 798000, ["BBM", "Tol", "Biaya mel", "Insentif driver", "Parkir"]]);
eq("grid: rasio template menggantikan rasio armada, isian baris menggantikan template", [hitungGrid(g, kol, peng, { rasio: { cdd: 4 } }).bbm, hitungGrid({ ...g, rasio: "6" }, kol, peng, { rasio: { cdd: 4 } }).bbm], [204000, 136000]);
eq("pecah rute", [pecahRute("Cikarang → Subang"), pecahRute("A - B"), pecahRute("Bekasi")], [{ pickup: "Cikarang", tujuan: "Subang" }, { pickup: "A", tujuan: "B" }, { pickup: "Bekasi", tujuan: "" }]);
const s9 = semuaArmada({ ...g, kontainer: "20" }, (i) => "n" + i, peng);
eq("hitung semua armada: satu salinan per armada, rasio ikut armada, kontainer hanya trailer, asal tercentang", [s9.length, s9.map((r) => hitungGrid(r, kol, peng, null).bbm).slice(0, 4), s9.filter((r) => r.kontainer).map((r) => r.armada), s9.filter((r) => r.pilih).map((r) => r.armada)], [9, [81600, 116571, 136000, 163200], ["te", "tt"], ["cdd"]]);
eq("template dari baris", templateDariBaris({ ...g, rasio: "5,5" }, kol, "Indofood"), { kode: "PRJ-IND01", nama: "Indofood", rasio: { cdd: 5.5 }, komponen: { mel: 150000, insentif: 250000, tol: 185000 }, kolomTambahan: [{ nama: "Parkir", nominal: 50000 }] });
eq("teks ringkas memuat kode, BBM liter x solar, total", /PRJ-IND01 \| Cikarang → Tg\. Priok[\s\S]*BBM \(24 L × Rp6\.800\): Rp163\.200[\s\S]*Total: Rp798\.000/.test(teksRingkas([g], kol, peng)), true);
// jenis tarif
eq("murni: insentif, kolom tambahan, opsional diabaikan; additional dihitung", [hitungGrid({ ...g, jenis: "murni" }, kol, peng, null).total, hitungGrid({ ...g, jenis: "additional" }, kol, peng, null).total, hitung({ ...dasar, jenis: "murni", opsi: { helper: "150.000" }, lain: [{ nama: "X", v: "5.000" }] }).subtotal], [498000, 798000, 470600]);
eq("label jenis: murni, additional dari isi, impor dari penanda", [jenisDari({ opsi: {} }), jenisDari({ opsi: { tkbm: 1 }, lain: [] }), namaTambahan({ rincian: false, tambahan: { tkbm: true, asuransi: true, insentif: false } }), jenisDari({ jenis: "murni", opsi: { tkbm: 1 } })], ["murni", "additional", ["TKBM", "Asuransi"], "murni"]);
// jarak & tol otomatis: golongan, faktor, polyline
eq("golongan bawaan: CDE Gol I, CDD Gol II, Tronton Gol III", [golArmada("cde"), golArmada("cdd"), golArmada("tr")], [1, 2, 3]);
eq("faktor bawaan I x1, II x1,5, III x1,5, IV x2, V x2", [1, 2, 3, 4, 5].map((g) => faktorGol(g)), [1, 1.5, 1.5, 2, 2]);
eq("golongan dan faktor bisa diubah di pengaturan", [golArmada("cdd", { golongan: { cdd: 4 } }), faktorGol(4, { faktorGol: { 4: 2.5 } })], [4, 2.5]);
eq("tol dipakai = tol Gol I x faktor x 2 (CDD: 92.500 x 1,5 x 2)", tolDipakai(92500, "cdd"), 277500);
eq("tol dipakai: Blind Van x1 x2, dengan faktor kustom", [tolDipakai(92500, "bv"), tolDipakai(100000, "tr", { faktorGol: { 3: 2 } })], [185000, 400000]);
eq("tol dipakai: rute bebas tol (0) tetap 0", [tolDipakai(0, "cdd"), tolDipakai(0, "tr")], [0, 0]);
{ const a = { ...g, at: true, tolGol1: 92500, tol: "185.000" }, sm = semuaArmada(a, (i) => "t" + i, peng);
  eq("tol auto ikut golongan armada: bv x1, cdd x1,5, tronton x1,5 (PP x2), label auto tetap", [sm.find((r) => r.armada === "bv").tol, sm.find((r) => r.armada === "cdd").tol, sm.find((r) => r.armada === "tr").tol, sm.every((r) => r.at)], ["185.000", "277.500", "277.500", true]);
  eq("tolAuto: manual (at false) tidak disentuh; tanpa tolGol1 label auto dilepas; 0 tetap 0", [tolAuto({ at: false, tol: "5" }, "cdd", peng), tolAuto({ at: true, tol: "5" }, "cdd", peng), tolAuto({ at: true, tolGol1: 0 }, "tr", peng)], [{}, { at: false }, { tol: "0", at: true }]); }
eq("tol dipakai null bila Google tidak memberi tarif", [tolDipakai(null, "cdd"), tolDipakai(undefined, "cdd")], [null, null]);
eq("jarak PP = 2 x sekali jalan dibulatkan; durasi", [jarakPP(58.9), jarakPP(0), durasiTeks(80), durasiTeks(45)], [118, 0, "1 j 20 m", "45 m"]);
eq("decode polyline Google (contoh dokumentasi)", decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@"), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
eq("decode polyline kosong", decodePolyline(""), []);
process.exit(gagal ? 1 : 0);
