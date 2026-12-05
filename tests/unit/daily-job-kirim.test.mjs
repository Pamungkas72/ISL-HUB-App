// Jalankan: node tests/unit/daily-job-kirim.test.mjs
import * as K from "../../public/js/daily-job-kirim-hitung.js";
import { cekIso6346, digitCek } from "../../public/js/daily-job-iso6346.js";
import { batasJam, levelSla, sisaJam } from "../../public/js/daily-job-sla.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const dis = (r = {}, o = {}) => ({ kategori: "CDD", status: "baru", customer: "PT Sinar Jaya", rinci: { vendor: "Pak Darto", bayar: "cash", ...r }, ...o });
const trl = (jenis, tahap = {}, r = {}, o = {}) => ({ kategori: "Trailer " + { impor: "Impor", ekspor: "Ekspor", repo: "Repo", domestik: "Domestik" }[jenis], status: "baru", rinci: { jenis, tahap, ...r }, ...o });
const P1 = { t: "P", nama: "Gudang A", kota: "Bekasi" }, D1 = { t: "D", nama: "Toko B", kota: "Bandung" }, sel = { langkah: { tiba: "a", mulai: "b", selesai: "c" } };

// tahapDaftar
const nama = (j) => K.tahapDaftar(j).map((t) => t.n).join(">");
eq("tahap Distribusi 6", nama(dis()), "Order diterima>Pick up>Perjalanan>Bongkar>POD kembali>Selesai");
eq("tahap Impor 7", nama(trl("impor")), "Order diterima>Ambil kontainer>Perjalanan>Bongkar>Kembali empty>POD kembali>Selesai");
eq("tahap Ekspor 7", nama(trl("ekspor")), "Order diterima>Ambil empty>Stuffing>Perjalanan>Gate-in pelabuhan>POD kembali>Selesai");
eq("tahap Repo dan Domestik 6", [K.tahapDaftar(trl("repo")).length, K.tahapDaftar(trl("domestik")).length], [6, 6]);
eq("jenis dari kategori saat rinci.jenis kosong", K.jenisKirim({ kategori: "Trailer Ekspor", rinci: {} }), "ekspor");
eq("ikon tahap ada", K.tahapDaftar(dis()).every((t) => t.ik && t.k), true);

// tahapKini Distribusi
const st = (j) => { const k = K.tahapKini(j); return k.i + ":" + k.st.join(",") ; };
eq("Distribusi baru: Pick up berjalan", st(dis({ titik: [P1, D1] })), "1:d,c,,,,");
eq("Distribusi pick up selesai: Perjalanan", st(dis({ titik: [{ ...P1, ...sel }, D1] })), "2:d,d,c,,,");
eq("Distribusi pick up selesai lama (selesai ISO)", K.tahapKini(dis({ titik: [{ ...P1, selesai: "2026-12-01" }, D1] })).i, 2);
eq("Distribusi drop mulai: Bongkar", K.tahapKini(dis({ titik: [{ ...P1, ...sel }, { ...D1, langkah: { tiba: "x" } }] })).i, 3);
eq("Distribusi semua titik selesai: menunggu POD", st(dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }] })), "4:d,d,d,d,c,");
eq("Distribusi ditandai terkirim otomatis", K.tahapKini(dis({ titik: [P1, D1], terkirim: { oleh: "auto" } })).i, 4);
eq("Distribusi POD kembali, vendor cash belum bayar: Selesai berjalan", K.tahapKini(dis({ titik: [P1, D1], pod: "kembali" })).i, 5);
eq("Distribusi POD kembali + lunas = semua selesai", st(dis({ titik: [P1, D1], pod: "kembali", tglBayar: "2026-12-03" })), "6:d,d,d,d,d,d");
eq("Distribusi dibatalkan: tanpa tahap berjalan", K.tahapKini(dis({ titik: [P1, D1] }, { status: "batal" })).st.includes("c"), false);

// tahapKini Trailer + pemetaan tahap lama
eq("Impor baru", st(trl("impor")), "1:d,c,,,,,");
eq("Impor pickup lama = ambil kontainer", K.tahapKini(trl("impor", { siap: "t", pickup: "t" })).i, 2);
eq("Impor ambilkt baru", K.tahapKini(trl("impor", { siap: "t", ambilkt: "t" })).i, 2);
eq("Impor mtreturn lama = empty", st(trl("impor", { siap: "t", pickup: "t", jalan: "t", bongkar: "t", mtreturn: "t" })), "5:d,d,d,d,d,c,");
eq("Impor empty baru sama dengan mtreturn", K.tahapKini(trl("impor", { siap: "t", ambilkt: "t", jalan: "t", bongkar: "t", empty: "t" })).i, 5);
eq("Ekspor ambilmt lama = ambil empty", K.tahapKini(trl("ekspor", { siap: "t", ambilmt: "t" })).i, 2);
eq("Ekspor sampai gate-in: POD berjalan", K.tahapKini(trl("ekspor", { siap: "t", ambilempty: "t", stuffing: "t", jalan: "t", gatein: "t" })).i, 5);
eq("tahap Repo", K.tahapDaftar(trl("repo")).map((x) => x.k + ":" + x.n), ["siap:Order diterima", "ambilkt:Ambil kontainer", "jalan:Jalan", "grounded:Tiba di tujuan", "pod:Selesai + EIR", "selesai:Selesai"]);
eq("Repo ambilkt baru", K.tahapKini(trl("repo", { siap: "t", ambilkt: "t" })).i, 2);
eq("Repo grounded", K.tahapKini(trl("repo", { siap: "t", pickup: "t", jalan: "t", grounded: "t" })).i, 4);
eq("Trailer POD kembali + lunas: selesai", K.tahapKini(trl("domestik", {}, { pod: "kembali", tglBayar: "2026-12-03" })).i, 6);

// statusTurunan
const now = new Date("2026-12-05T03:00:00Z");
eq("status Berjalan", K.statusTurunan(dis({ titik: [P1, D1] }), now), "Berjalan");
eq("status Dibatalkan", K.statusTurunan(dis({}, { status: "batal" }), now), "Dibatalkan");
eq("status Selesai", K.statusTurunan(dis({ pod: "kembali", tglBayar: "2026-12-03" }), now), "Selesai");
eq("status Bermasalah: kendala terbuka", K.statusTurunan(dis({ kendala: [{ jenis: "Ban pecah" }] }), now), "Bermasalah");
eq("kendala selesai tidak dihitung", K.statusTurunan(dis({ kendala: [{ jenis: "Ban pecah", selesai: true }] }), now), "Berjalan");
eq("status Bermasalah: lewat SLA", K.masalahJob(dis({ titik: [P1, D1], sla: { batas: "2026-12-05T08:00" } }), now), ["Lewat SLA"]);
eq("belum lewat SLA", K.masalahJob(dis({ titik: [P1, D1], sla: { batas: "2026-12-05T11:00" } }), now), []);
eq("status Bermasalah: POD terlambat 3 hari", K.masalahJob(dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }], terkirim: { w: "2026-12-02T09:00" } }), now), ["POD terlambat"]);
eq("POD terlambat belum 3 hari", K.masalahJob(dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }], terkirim: { w: "2026-12-03T09:00" } }), now), []);
eq("dibatalkan tidak bermasalah", K.masalahJob(dis({ kendala: [{}] }, { status: "batal" }), now), []);

// kontainerList, armadaLabel
eq("kontainerList baru", K.kontainerList({ kontainerList: [{ no: "TEMU4707229", size: "20", tipe: "DRY", dg: 1, seal: "S1" }] }), [{ no: "TEMU4707229", size: "20", tipe: "DRY", dg: true, seal: "S1" }]);
eq("kontainerList dari string lama", K.kontainerList({ kontainer: " TEMU4707229 ", ukuran: "40" }), [{ no: "TEMU4707229", size: "40", tipe: "", dg: false, seal: "" }]);
eq("kontainerList kosong", [K.kontainerList({}), K.kontainerList(null)], [[], []]);
eq("armadaLabel", [K.armadaLabel({ armada: { jenis: "CDD Long", box: "Wing box" } }), K.armadaLabel({ armada: { jenis: "Blind Van", box: "Box dry" } }), K.armadaLabel({ armada: { jenis: "Fuso" } }), K.armadaLabel({ jenisArmada: "CDD" }), K.armadaLabel({})], ["CDD Long Wing box", "Blind Van", "Fuso", "CDD", ""]);
eq("konstanta armada", [K.JENIS_DS.length, K.BOX_DS.length, K.JENIS_DS[7]], [8, 7, "Grandmax"]);

// terminHitung
eq("termin awal", K.terminHitung(4500000, "awal"), [{ ke: 1, persen: 100, nominal: 4500000, saat: "awal" }]);
eq("termin pod", K.terminHitung(4500000, "pod"), [{ ke: 1, persen: 100, nominal: 4500000, saat: "pod" }]);
eq("termin hybrid 70/30", K.terminHitung(4500000, "hybrid", 70), [{ ke: 1, persen: 70, nominal: 3150000, saat: "awal" }, { ke: 2, persen: 30, nominal: 1350000, saat: "pod" }]);
eq("termin hybrid objek, jumlah tetap utuh", K.terminHitung(1000001, { jenis: "hybrid", dp: 50 }).reduce((a, t) => a + t.nominal, 0), 1000001);
eq("termin hybrid dp dibatasi 5-95", [K.terminHitung(100, "hybrid", 99)[0].persen, K.terminHitung(100, "hybrid", 1)[0].persen], [95, 5]);

// nomorDo
eq("nomorDo", [K.nomorDo("DIS", "2612", 1), K.nomorDo("TRL", "2612", 123)], ["ISL-DIS-2612-0001", "ISL-TRL-2612-0123"]);

// cocokCari
const cari = dis({ noDo: "ISL-DIS-2612-0007", plat: "B 9123 KJT", driver: "Udin", vendor: "CV Cepat Jaya", rate: 4500000, titik: [P1, D1], armada: { jenis: "CDD", box: "Box dry" } });
eq("cari customer", K.cocokCari(cari, "sinar jaya"), true);
eq("cari urutan bebas + huruf besar", K.cocokCari(cari, "BANDUNG sinar"), true);
eq("cari nopol keluar dan forwarder (impor Excel)", [K.cocokCari({ customer: "X", rinci: { jenis: "impor", platKeluar: "B9296UFY", forwarder: "BDPI" } }, "b9296ufy"), K.cocokCari({ customer: "X", rinci: { forwarder: "BDPI" } }, "bdpi")], [true, true]);
eq("cari plat tanpa spasi persis", K.cocokCari(cari, "b 9123"), true);
eq("cari DO", K.cocokCari(cari, "0007"), true);
eq("cari rate dengan titik ribuan", K.cocokCari(cari, "4.500.000"), true);
eq("cari vendor + driver", K.cocokCari(cari, "cepat udin"), true);
eq("cari tak cocok", K.cocokCari(cari, "sinar surabaya"), false);
eq("cari kosong cocok semua", K.cocokCari(cari, "  "), true);
eq("cari kontainer Trailer", K.cocokCari(trl("impor", {}, { kontainerList: [{ no: "TEMU4707229", size: "20", tipe: "DRY" }] }), "temu4707229 dry"), true);

// diArsip
eq("arsip: ditandai", K.diArsip({ arsip: true, rinci: {} }, "2026-12-05"), true);
eq("arsip: selesai 31 hari", K.diArsip(dis({ pod: "kembali", tglBayar: "2026-11-01" }, { tglSelesai: "2026-11-04" }), "2026-12-05"), true);
eq("arsip: selesai tepat 30 hari belum", K.diArsip(dis({ pod: "kembali", tglBayar: "2026-11-01" }, { tglSelesai: "2026-11-05" }), "2026-12-05"), false);
eq("arsip: dibatalkan >30 hari", K.diArsip(dis({ batal: { w: "2026-10-01T10:00" } }, { status: "batal" }), "2026-12-05"), true);
eq("arsip: berjalan lama tetap aktif", K.diArsip(dis({}, { tglMasuk: "2026-01-01" }), "2026-12-05"), false);

// ISO 6346
eq("ISO 6346 valid", ["CSQU3054383", "TEMU4707229", "utcu 4736314", "TGBU-2191513"].map(cekIso6346), [true, true, true, true]);
eq("ISO 6346 salah digit/format", ["CSQU3054384", "CSQU305438", "CSQX3054383", "1234567890A", "", null].map(cekIso6346), [false, false, false, false, false, false]);
eq("digit cek", [digitCek("CSQU305438"), digitCek("xx")], [3, -1]);

// SLA jam dan level
const wib = (t) => new Date(t + 7 * 36e5).toISOString().slice(0, 16);
eq("batasJam 24 jam Jumat -> Sabtu", wib(batasJam("2026-12-04T10:00", 24)), "2026-12-05T10:00");
eq("batasJam melewati Minggu", wib(batasJam("2026-12-05T10:00", 24)), "2026-12-07T10:00");
eq("batasJam jam kerja 08-17", wib(batasJam("2026-12-05T16:00", 10, { dari: 8, sampai: 17 })), "2026-12-07T17:00");
eq("batasJam mulai Minggu", wib(batasJam("2026-12-06T10:00", 5)), "2026-12-07T05:00");
eq("batasJam masukan salah", [batasJam("bukan tanggal", 5), batasJam("2026-12-04T10:00", -1), batasJam("2026-12-04T10:00", 5, { dari: 9, sampai: 9 })], [null, null, null]);
eq("sisaJam", sisaJam(batasJam("2026-12-04T10:00", 24), "2026-12-05T08:00"), 2);
eq("levelSla", [levelSla(10), levelSla(4.01), levelSla(4), levelSla(0.5), levelSla(0), levelSla(-5), levelSla(-24), levelSla(-30), levelSla(null), levelSla(-9, 9)], [0, 0, 1, 1, 2, 2, 3, 3, 0, 3]);
process.exit(gagal ? 1 : 0);
