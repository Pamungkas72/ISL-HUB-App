// Jalankan: node tests/unit/daily-job-catat.test.mjs
import * as C from "../../public/js/daily-job-catat-hitung.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const H = "2026-12-05", base = (o = {}) => ({ ...C.keadaanAwal(H), ...o });
const ctx = (o = {}) => ({ kelompokId: "k1", uid: "u1", nama: "Dede", hari: H, sekarang: Date.UTC(2026, 11, 5, 3, 0), noDo: "ISL-DIS-2612-0001", targetTingkat: 2, ...o });

// pemisah ribuan
eq("ribuan", [C.ribuan("4500000"), C.ribuan("4.500.000x"), C.ribuan(""), C.ribuan("007")], ["4.500.000", "4.500.000", "", "7"]);
eq("angka", [C.angka("4.500.000"), C.angka("")], [4500000, 0]);

// armada Distribusi
eq("armada box", [C.labelDs(base({ dsJenis: "CDD Long", dsBox: "Wing box" })), C.labelDs(base({ dsJenis: "Blind Van" })), C.adaBox("Blind Van")], ["CDD Long Wing box", "Blind Van", false]);
eq("kategori baru", [C.kategoriDari(base({ dsJenis: "CDE S" })), C.kategoriDari(base({ dsJenis: "CDD L" })), C.kategoriDari(base({ dsJenis: "Grandmax" })), C.kategoriDari(base({ dsJenis: "Fuso" }))], ["CDE", "CDD", "Grand Max Blind Van", "Fuso"]);
eq("armada DS", [C.JENIS_DS.join(","), C.BOX_DS.includes("Chiller") && C.BOX_DS.includes("Frozen"), C.labelDs(base({ dsJenis: "Grandmax", dsBox: "Frozen" }))], ["CDE,CDE S,CDE L,CDD S,CDD L,CDD Long,Fuso,Grandmax", true, "Grandmax Frozen"]);
eq("kategori lama", [C.kategoriDari(base({ dsJenis: "CDD Long" })), C.kategoriDari(base({ dsJenis: "Blind Van" })), C.kategoriDari(base({ sub: "Trailer", jenisTr: "Ekspor" }))], ["CDD", "Grand Max Blind Van", "Trailer Ekspor"]);
eq("satu titik", [C.satuTitik(base({ sub: "Trailer", jenisTr: "Impor" })), C.satuTitik(base({ sub: "Trailer", jenisTr: "Domestik" })), C.satuTitik(base())], [true, false, false]);

// kontainer: tempel Excel + ISO 6346
const t = C.tempelKontainer("tcnu1234567\t40\ttnk\tY\nCSQU3054383\t20\tdry\tN\n\n");
eq("tempel", t.map((x) => [x.no, x.size, x.tipe, x.dg]), [["TCNU1234567", "40", "TNK", true], ["CSQU3054383", "20", "DRY", false]]);
eq("iso", t.map((x) => C.barisKont(x).valid), [false, true]);
eq("kont salah", C.kontSalah(base({ kont: t })), 1);

// siapa boleh catat (53)
const kel = { kepala: ["h"], adminKel: ["a"] };
eq("boleh catat", [C.bolehCatat({ kelola: true, uid: "x", kelompok: kel }), C.bolehCatat({ uid: "h", kelompok: kel, anggota: true }), C.bolehCatat({ uid: "a", kelompok: kel, anggota: true }), C.bolehCatat({ uid: "o", kelompok: kel, anggota: true }), C.bolehCatat({ uid: "o", kelompok: { kepala: ["h"] }, anggota: true }), C.bolehCatat({ uid: "o", kelompok: kel, anggota: false })], [true, true, true, false, true, false]);

// baris wajib kosong
eq("kurang awal", C.kurang(base()), ["Customer", "Rute", "Unit, vendor, dan rate"]);
eq("kurang trailer", C.kurang(base({ sub: "Trailer", customer: "A", pick: ["X"], drop: ["Y"], unit: "internal" })), ["Kontainer", "Customer dan dokumen"]);
eq("kosong impor: consignee + B/L", C.kosong(base({ sub: "Trailer", customer: "A", pick: ["X"], drop: ["Y"], unit: "internal", kont: [{ no: "TCNU1234567" }] })).map((x) => [x.f, x.langkah]), [["consignee", 2], ["bl", 2]]);
eq("kosong repo: tanpa consignee/B/L", C.kosong(base({ sub: "Trailer", jenisTr: "Repo", customer: "A", pick: ["X"], drop: ["Y"], unit: "internal", kont: [{ no: "TCNU1234567" }] })), []);
eq("kosong ekspor: B/L tidak wajib", C.kosong(base({ sub: "Trailer", jenisTr: "Ekspor", customer: "A", consignee: "C", pick: ["X"], drop: ["Y"], unit: "internal", kont: [{ no: "TCNU1234567" }] })), []);
eq("kosong per langkah", [C.kosong(base()).map((x) => x.f + ":" + x.langkah), C.langkahKurang(base()), C.langkahKurang(base({ customer: "A", pick: ["X"], drop: ["Y"] })), C.langkahKurang(base({ customer: "A", pick: ["X"], drop: ["Y"] }), 2), C.langkahKurang(base({ customer: "A", pick: ["X"], drop: ["Y"], unit: "internal" }))], [["customer:1", "pick.0:1", "drop.0:1", "vendor:3", "rate:3"], 1, 3, 0, 0]);
eq("TOP tanpa rate", C.kurang(base({ customer: "A", pick: ["X"], drop: ["Y"], vendor: "V", bayar: "top" })), []);
eq("cash tanpa rate", C.kurang(base({ customer: "A", pick: ["X"], drop: ["Y"], vendor: "V", bayar: "cash" })), ["Unit, vendor, dan rate"]);
eq("DO manual kosong", C.kurang(base({ customer: "A", pick: ["X"], drop: ["Y"], unit: "internal", noManual: true })), ["No. DO"]);
eq("ringkas kosong", [C.ringkas(base()).customer, C.ringkas(base()).rute, C.ringkas(base()).unit], ["", "", ""]);
eq("ringkas rate", C.ringkas(base({ vendor: "Pak Darto", rate: "4.500.000" })).unit, "Pak Darto · Rp 4.500.000 · Cash setelah POD");
eq("ringkas tanpa rate", C.ringkas(base({ vendor: "Pak Darto" })).unit, "Pak Darto · Rate belum diisi");
eq("info skema", [C.infoSkema(base({ skema: "hybrid", dp: 70, rate: "4.500.000" })), C.infoSkema(base({ skema: "hybrid", dp: 30 })), C.infoSkema(base({ skema: "awal" }))], ["DP 70% Rp 3,2 jt · sisa Rp 1,4 jt setelah POD", "DP 30% di awal · sisa setelah POD", "Transfer penuh sebelum berangkat"]);

// Distribusi vendor cash hybrid
const ds = C.susunJob(base({ customer: " PT Sinar ", pick: ["Gudang Cikarang"], drop: ["Toko Bandung", ""], dsJenis: "CDD Long", dsBox: "Wing box", vendor: "Pak Darto", rate: "4.500.000", skema: "hybrid", dp: 70, driver: "Budi", wa: "0812", plat: "b 1234 xyz", barang: [{ nama: "Oli", qty: "10", satuan: "Dus" }, { nama: "", qty: "", satuan: "" }] }), ctx());
eq("DS kategori/judul", [ds.kategori, ds.judul, ds.customer, ds.status, ds.kelompokId], ["CDD", "ISL-DIS-2612-0001 · PT Sinar", "PT Sinar", "proses", "k1"]);
eq("DS rinci dasar", [ds.rinci.jenis, ds.rinci.sub, ds.rinci.armada, ds.rinci.bak, ds.rinci.plat, ds.rinci.tglKirim, ds.rinci.form], ["distribusi", "kecil", { jenis: "CDD Long", box: "Wing box" }, "Wing box", "B 1234 XYZ", H, 2]);
eq("DS titik", ds.rinci.titik.map((x) => [x.t, x.nama]), [["P", "Gudang Cikarang"], ["D", "Toko Bandung"]]);
eq("DS rate+termin", [ds.rinci.rate, ds.rinci.cost, ds.rinci.skema, ds.rinci.termin.map((x) => x.nominal), ds.rinci.bayar], [4500000, 4500000, { jenis: "hybrid", dp: 70 }, [3150000, 1350000], "cash"]);
eq("DS barang", ds.rinci.barang, [{ nama: "Oli", qty: "10", satuan: "Dus" }]);
eq("DS bukan field server", ["rateStatus", "rateTarifMR", "posisi", "sla"].filter((x) => x in ds.rinci), []);
eq("DS tahap siap (armada terisi)", ds.rinci.tahap, { siap: "2026-12-05T10:00" });
eq("DS tanpa Trailer", ["kontainerList", "bl", "fe", "entitas", "aju", "consignee"].filter((x) => x in ds.rinci), []);

// Blind Van: tanpa box; internal: tanpa vendor/rate
const bv = C.susunJob(base({ customer: "A", pick: ["X"], drop: ["Y"], dsJenis: "Blind Van", unit: "internal", vendor: "Sisa", rate: "1.000" }), ctx());
eq("Blind Van", [bv.kategori, bv.rinci.armada, "bak" in bv.rinci, "vendor" in bv.rinci, "rate" in bv.rinci, "bayar" in bv.rinci, "tahap" in bv.rinci], ["Grand Max Blind Van", { jenis: "Blind Van" }, false, false, false, false, false]);

// TOP: tanpa rate/termin
const top = C.susunJob(base({ customer: "A", pick: ["X"], drop: ["Y"], vendor: "PT Maju", bayar: "top", rate: "9.999" }), ctx());
eq("TOP", [top.rinci.bayar, "rate" in top.rinci, "cost" in top.rinci, "termin" in top.rinci, "skema" in top.rinci], ["top", false, false, false, false]);

// No. DO: jangan tulis kosong
const tanpaNo = C.susunJob(base({ customer: "A", pick: ["X"], drop: ["Y"], unit: "internal" }), ctx({ noDo: "" }));
eq("noDo kosong tidak ditulis", ["noDo" in tanpaNo.rinci, "noDoOto" in tanpaNo.rinci, "noDoRiwayat" in tanpaNo.rinci, tanpaNo.judul], [false, false, false, "A"]);
const man = C.susunJob(base({ customer: "A", pick: ["X"], drop: ["Y"], unit: "internal" }), ctx({ noDo: "SJ-77", riwayat: [C.riwayatNoDo("", "SJ-77", "Dede", "t")] }));
eq("noDo manual + riwayat", [man.rinci.noDo, man.rinci.noDoRiwayat], ["SJ-77", [{ dari: "", ke: "SJ-77", oleh: "Dede", w: "t" }]]);
eq("riwayat sama", C.riwayatNoDo("A", "A", "x", "t"), null);

// Trailer Impor: FCL, kontainer per B/L
const tr = C.susunJob(base({ sub: "Trailer", jenisTr: "Impor", customer: "PT Castrol", pick: ["Tj Priok"], drop: ["Cikarang"], consignee: "PT Castrol", bl: "6474918640", tps: "NPCT1", kont: t, sasis: "Lainnya", sasisX: "Gooseneck", vendor: "V", bayar: "cash", rate: "2.000.000", skema: "awal", info: { po: "PO1", inv: "", desk: "", qty: "", kemasan: "", gw: "" } }), ctx({ noDo: "ISL-TRL-2612-0002" }));
eq("TR dasar", [tr.kategori, tr.rinci.jenis, tr.rinci.sub, tr.rinci.fe, tr.rinci.armada, tr.rinci.sasis, tr.rinci.bl, tr.rinci.tps, tr.rinci.kontainer, tr.rinci.ukuran], ["Trailer Impor", "impor", "besar", "FCL", "Trailer tronton", "Gooseneck", "6474918640", "NPCT1", "TCNU1234567", "40"]);
eq("TR kontainerList", tr.rinci.kontainerList, [{ no: "TCNU1234567", size: "40", tipe: "TNK", dg: true }, { no: "CSQU3054383", size: "20", tipe: "DRY" }]);
eq("TR info/termin", [tr.rinci.info, tr.rinci.termin], [{ po: "PO1" }, [{ ke: 1, persen: 100, nominal: 2000000, saat: "awal" }]]);
const dom = C.susunJob(base({ sub: "Trailer", jenisTr: "Domestik", customer: "A", pick: ["A"], drop: ["B", "C", "D"], consignee: "X", kont: t, unit: "internal" }), ctx());
eq("Domestik multi tujuan", [dom.rinci.tujuan, dom.rinci.tujuanLain], ["B", ["C", "D"]]);

// Repo: F/E MTY, tanpa B/L, AJU, TPS, dan data barang; entitas + biaya tambahan
const repo = C.susunJob(base({ sub: "Trailer", jenisTr: "Repo", fe: "MTY", customer: "CUSTA", pick: ["Depo A"], drop: ["Depo B"], consignee: "PT Pemilik", bl: "BL1", aju: "AJU1", tps: "KOJA", entitas: "LIANI", kont: [{ no: "TCNU1234567", seal: "", size: "40 OQ", tipe: "FLT", dg: false }], unit: "internal", info: { po: "PO9", inv: "", desk: "Barang", qty: "3", kemasan: "", gw: "100" }, biaya: [{ kat: "LOLO", nom: "150.000" }, { kat: "Parkir", nom: "50.000" }, { kat: "Parkir", nom: "9" }, { kat: "Asing", nom: "1" }, { kat: "Repair", nom: "" }] }), ctx());
eq("Repo rinci", [repo.kategori, repo.rinci.jenis, repo.rinci.fe, repo.rinci.entitas, repo.rinci.bl, repo.rinci.tps, repo.rinci.aju, repo.rinci.info, repo.rinci.kontainerList[0].size, repo.rinci.biayaTambahan], ["Trailer Repo", "repo", "MTY", "LIANI", undefined, undefined, undefined, { po: "PO9" }, "40 OQ", [{ kat: "LOLO", nom: 150000 }, { kat: "Parkir", nom: 50000 }, { kat: "Asing", nom: 1 }]]);
eq("judul biaya", [C.judulBiaya(repo.rinci.biayaTambahan.map((b) => ({ ...b }))), C.judulBiaya([]), C.judulBiaya([{ kat: "LOLO", nom: "" }])], ["3 biaya · Rp 200.001", "", ""]);
const ekp = C.susunJob(base({ sub: "Trailer", jenisTr: "Ekspor", customer: "A", pick: ["X"], drop: ["Y"], consignee: "C", aju: " 123 ", kont: t, unit: "internal", doPel: "DO1", expDo: "2026-12-20" }), ctx());
eq("Ekspor: AJU, entitas bawaan ISL, DO pelayaran", [ekp.rinci.aju, ekp.rinci.entitas, ekp.rinci.fe, ekp.rinci.doPelayaran, ekp.rinci.expDo, "biayaTambahan" in ekp.rinci], ["123", "ISL", "FCL", "DO1", "2026-12-20", false]);
eq("tempel 40 OQ", C.tempelKontainer("TCNU1234567\t40 OQ\tflt\tN")[0].size, "40 OQ");
eq("ringkas dokumen", [C.ringkas(base({ sub: "Trailer", customer: "CUSTA", consignee: "PT X", bl: "B1" })).dokumen, C.ringkas(base({ sub: "Trailer" })).dokumen], ["CUSTA · PT X · ISL · B/L B1 · FCL", ""]);

// kategori biaya per lini, nama bebas, usulan nama baru
eq("kategori bawaan", [C.kategoriBiaya(null, "trailer").length, C.kategoriBiaya({}, "distribusi")[0], C.kategoriBiaya({ kategoriBiaya: { trailer: ["X"] } }, "trailer"), C.kategoriBiaya({ kategoriBiaya: { trailer: ["X"] } }, "distribusi").length, C.jenisBiaya(base()), C.jenisBiaya(base({ sub: "Trailer" }))], [10, "TKBM / B. Bongkar", ["X"], 7, "distribusi", "trailer"]);
eq("kategori baru", [C.kategoriBaru(["LOLO", "Tol"], [{ kat: "lolo", nom: "1" }, { kat: "Kuli", nom: "5.000" }, { kat: " kuli ", nom: "2" }, { kat: "Nol", nom: "" }]), C.kategoriBaru(["LOLO"], [{ kat: "LOLO", nom: "1" }])], [["LOLO", "Tol", "Kuli"], null]);
eq("biaya maks 12 baris, nama maks 40", [C.biayaBersih(Array.from({ length: 15 }, (_, i) => ({ kat: "K" + i, nom: "1" }))).length, C.biayaBersih([{ kat: "x".repeat(60), nom: "1" }])[0].kat.length], [12, 40]);
const dsb = C.susunJob(base({ customer: "A", pick: ["X"], drop: ["Y"], unit: "internal", biaya: [{ kat: "Tol", nom: "75.000" }] }), ctx());
eq("Distribusi punya biaya tambahan", dsb.rinci.biayaTambahan, [{ kat: "Tol", nom: 75000 }]);

// target tiba: tanpa zona SLA = tanggal muat
eq("target tanpa zona", ds.tglTarget >= H, true);

// jalur ubah: hanya kunci yang berbeda, per jalur "rinci.x"
const j2 = { ...ds, rinci: { ...ds.rinci, plat: "D 1 A", rate: 5000000 } };
eq("biayaBersih tahan bentuk rusak (bukan list, baris null/teks)", [C.biayaBersih("x"), C.biayaBersih({}), C.biayaBersih([null, "a", 5, { kat: "A", nom: "2" }])], [[], [], [{ kat: "A", nom: 2 }]]);
eq("jalurUbah: biaya dikosongkan tetap tertulis []", [C.jalurUbah({ rinci: { biayaTambahan: [{ kat: "A", nom: 1 }] } }, { rinci: {} })["rinci.biayaTambahan"], C.jalurUbah({ rinci: {} }, { rinci: {} })["rinci.biayaTambahan"]], [[], undefined]);
eq("jalurUbah", Object.entries(C.jalurUbah(ds, j2)).sort(), [["rinci.plat", "D 1 A"], ["rinci.rate", 5000000]]);

console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
