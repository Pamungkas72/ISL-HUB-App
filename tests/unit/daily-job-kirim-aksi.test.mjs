// Jalankan: node tests/unit/daily-job-kirim-aksi.test.mjs
import * as A from "../../public/js/daily-job-kirim-aksi.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const dis = (r = {}, o = {}) => ({ id: "j1", kategori: "CDD", status: "proses", customer: "PT Sinar Jaya", tglMasuk: "2026-12-01", rinci: { jenis: "distribusi", vendor: "Pak Darto", bayar: "cash", ...r }, ...o });
const P1 = { t: "P", nama: "Gudang A", kota: "Bekasi" }, D1 = { t: "D", nama: "Toko B", kota: "Bandung" }, sel = { langkah: { tiba: "a", mulai: "b", selesai: "c" } };
const trl = (tahap = {}, r = {}, o = {}) => ({ id: "t1", kategori: "Trailer Impor", status: "proses", customer: "PT X", rinci: { jenis: "impor", tahap, vendor: "Internal", ...r }, ...o });

// peran
eq("peran kepala", A.peranKirim({ kepala: ["u1"], adminKel: ["u2"] }, "u1", false), "head");
eq("peran master", A.peranKirim({ kepala: [] }, "x", true), "head");
eq("peran admin terdaftar", A.peranKirim({ adminKel: ["u2"] }, "u2", false), "admin");
eq("peran ops bila adminKel terisi", A.peranKirim({ adminKel: ["u2"] }, "u3", false), "ops");
eq("adminKel kosong: semua admin", A.peranKirim({ adminKel: [] }, "u3", false), "admin");

// langkah berikut
eq("distribusi: tiba di pick up", A.langkahBerikut(dis({ titik: [P1, D1] })).label, "Tiba di pick up: Gudang A");
eq("distribusi: mulai muat", A.langkahBerikut(dis({ titik: [{ ...P1, langkah: { tiba: "a" } }, D1] })).label, "Mulai muat: Gudang A");
eq("distribusi: pindah ke drop", A.langkahBerikut(dis({ titik: [{ ...P1, ...sel }, D1] })).label, "Tiba di drop: Toko B");
eq("distribusi: pick up dulu walau drop di depan array", A.langkahBerikut(dis({ titik: [D1, P1] })).i, 1);
eq("distribusi: semua selesai -> POD", A.langkahBerikut(dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }] })).tipe, "pod");
eq("batal: tanpa langkah", A.langkahBerikut(dis({ titik: [P1, D1] }, { status: "batal" })), null);
eq("impor baru: ambil kontainer", A.langkahBerikut(trl()).key, "ambilkt");
eq("impor: tahap lama pickup dibaca ambilkt, berikut perjalanan", A.langkahBerikut(trl({ pickup: "2026-12-01T08:00" })).key, "jalan");
eq("impor: sampai empty -> POD", A.langkahBerikut(trl({ ambilkt: "a", jalan: "b", bongkar: "c", empty: "d" })).tipe, "pod");

// jalur langkah
const j0 = dis({ titik: [P1, D1] });
const h1 = A.jalurLangkah(j0, 0, "tiba", "2026-12-05T09:00", "Rina");
eq("jalur langkah tiba", [Object.keys(h1.jalur), h1.jalur["rinci.titik"][0].langkah.tiba, h1.jalur["rinci.titik"][0].oleh.tiba], [["rinci.titik"], "2026-12-05T09:00", "Rina"]);
eq("jalur langkah: lompat ditolak", !!A.jalurLangkah(j0, 0, "selesai", "x", "R").galat, true);
eq("jalur langkah: ulang = sama", !!A.jalurLangkah(A.terapkanLokal({ ...j0 }, h1.jalur), 0, "tiba", "y", "R").sama, true);
eq("jalur langkah selesai mengisi selesai lama", A.terapkanLangkah([{ ...P1, langkah: { tiba: "a", mulai: "b" } }], 0, "selesai", "z").titik[0].selesai, "z");
eq("jalur tahap", A.jalurTahap("ambilkt", "w"), { "rinci.tahap.ambilkt": "w" });

// Repo: langkah terakhir berlabel Selesai + EIR
eq("langkah Repo", [A.langkahBerikut(trl({ siap: "t", ambilkt: "t", jalan: "t", grounded: "t" }, { jenis: "repo" }, { kategori: "Trailer Repo" })), A.langkahBerikut(trl({ siap: "t" }, { jenis: "repo" }, { kategori: "Trailer Repo" })).label], [{ tipe: "pod", label: "Selesai + EIR" }, "Ambil kontainer selesai"]);
// POD fisik, No. DO, batal, kendala
eq("POD fisik internal -> selesai", A.jalurPodFisik(dis({ vendor: "Internal" }), "2026-12-05T10:00", "Rina").status, "selesai");
eq("POD fisik vendor cash belum lunas: tidak selesai", A.jalurPodFisik(dis(), "2026-12-05T10:00", "Rina").status, undefined);
eq("POD fisik vendor cash lunas -> selesai", A.jalurPodFisik(dis({ tglBayar: "2026-12-04" }), "2026-12-05T10:00", "Rina").status, "selesai");
const d1 = A.jalurNoDo(dis({ noDo: "ISL-DIS-2612-0001" }), " ISL-DIS-2612-0009 ", "Rina", "2026-12-05T10:00");
eq("No. DO riwayat", [d1["rinci.noDo"], d1["rinci.noDoRiwayat"]], ["ISL-DIS-2612-0009", [{ dari: "ISL-DIS-2612-0001", ke: "ISL-DIS-2612-0009", oleh: "Rina", w: "2026-12-05T10:00" }]]);
eq("No. DO riwayat menambah, tidak menimpa", A.jalurNoDo(dis({ noDo: "B", noDoRiwayat: [{ dari: "A", ke: "B" }] }), "C", "R", "w")["rinci.noDoRiwayat"].length, 2);
eq("No. DO sama/kosong = null", [A.jalurNoDo(dis({ noDo: "A" }), "A", "R", "w"), A.jalurNoDo(dis(), "  ", "R", "w")], [null, null]);
eq("No. DO judul ikut", A.jalurNoDo(dis(), "ISL-X", "R", "w").judul, "ISL-X · PT Sinar Jaya");
eq("batal wajib alasan", [A.jalurBatal(dis(), "ab", "R", "w"), A.jalurBatal(dis(), "Customer batal", "R", "w").status], [null, "batal"]);
eq("batal ulang = null", A.jalurBatal(dis({}, { status: "batal" }), "alasan", "R", "w"), null);
const kj = A.jalurKendala(dis({ kendala: [{ id: "a", selesai: true }] }), "b", "Ban bocor", "w");
eq("kendala ditambah", kj["rinci.kendala"].map((k) => k.id), ["a", "b"]);
eq("kendala selesai", A.jalurKendalaSelesai(dis({ kendala: [{ id: "a" }, { id: "b" }] }), "b")["rinci.kendala"].map((k) => !!k.selesai), [false, true]);
const lokal = A.terapkanLokal({ rinci: { a: 1, tahap: { x: 1 } } }, { "rinci.tahap.y": 2, status: "batal" });
eq("terapkanLokal jalur bertitik", [lokal.rinci.tahap, lokal.rinci.a, lokal.status], [{ x: 1, y: 2 }, 1, "batal"]);

// filter, KPI, SLA
const now = new Date("2026-12-05T10:00:00+07:00"), sla = (b) => ({ sla: { batas: b } });
const J = [
  dis({ titik: [P1, D1] }, { id: "a", tglMasuk: "2026-12-04" }),
  dis({ titik: [P1, D1], ...sla("2026-12-05T08:00+07:00") }, { id: "b" }),
  dis({ titik: [P1, D1], kendala: [{ id: "k", selesai: false }] }, { id: "c" }),
  dis({}, { id: "d", status: "batal" }),
  dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }], pod: "kembali", tglBayar: "2026-12-03", tglPod: "2026-12-03" }, { id: "e", status: "selesai", tglSelesai: "2026-12-03" }),
  dis({}, { id: "f", status: "selesai", tglSelesai: "2026-10-01" }),
  dis({}, { id: "g", arsip: true, tglMasuk: "2025-05-01", customer: "PT Lama" }),
];
const D = A.dataKirim(J, {}, now);
eq("aktif tanpa arsip: 5 job", D.total, 5);
eq("hitung chip", [D.n.semua, D.n.Berjalan, D.n.Bermasalah, D.n.Selesai, D.n.Dibatalkan], [5, 1, 2, 1, 1]);
eq("arsip: 2 job (impor + selesai >30 hari)", D.nArsip, 2);
eq("urut: bermasalah di atas", D.l.slice(0, 2).map((j) => j.id).sort(), ["b", "c"]);
eq("filter Bermasalah", A.dataKirim(J, { f: "Bermasalah" }, now).l.map((j) => j.id).sort(), ["b", "c"]);
eq("mode arsip hanya arsip", A.dataKirim(J, { arsip: true }, now).l.map((j) => j.id).sort(), ["f", "g"]);
eq("arsip filter bulan", A.dataKirim(J, { arsip: true, bulan: "2025-05" }, now).l.map((j) => j.id), ["g"]);
eq("cari: hasil arsip terpisah", [A.dataKirim(J, { q: "PT Lama" }, now).l.length, A.dataKirim(J, { q: "PT Lama" }, now).dariArsip.map((j) => j.id)], [0, ["g"]]);
eq("tanpa cari: tidak ada dariArsip", A.dataKirim(J, {}, now).dariArsip.length, 0);
const kp = A.hitungKpi(J, now);
eq("KPI: 3 berjalan/bermasalah, 1 lewat SLA -> 67%", [kp.pct, kp.berjalan, kp.masalah, kp.selesai, kp.lewat.map((j) => j.id)], [67, 1, 2, 1, ["b"]]);
eq("KPI tanpa job aktif 100%", A.hitungKpi([], now).pct, 100);
eq("SLA terkirim = null", A.slaJob(dis({ titik: [{ ...P1, ...sel }, { ...D1, ...sel }], ...sla("2026-12-01T00:00+07:00") }), now), null);
eq("perhatian SLA mepet", A.perhatian(dis({ titik: [P1, D1], ...sla("2026-12-05T12:00+07:00") }), now)[0][0], "SLA sisa 2 jam");
eq("perhatian tunggu setuju", A.perhatian(dis({ rateStatus: "tunggu" }), now)[0][0], "Tunggu setuju Head");
eq("tugas hari ini: tanpa batal/selesai/arsip/menunggu setuju", A.tugasHariIni([...J, dis({ titik: [P1], rateStatus: "tunggu" }, { id: "h" })], now).map((j) => j.id).sort(), ["a", "b", "c"]);

// WA
eq("nomor 08 jadi 62", A.nomorWa("0812-3456 789"), "628123456789");
eq("nomor sudah 62", A.nomorWa("+62 812 3456"), "628123456");
eq("nomor kosong/pendek", [A.nomorWa(""), A.nomorWa("12")], ["", ""]);
const pj = dis({ noDo: "ISL-DIS-2612-0001", plat: "B 9999 XX", driver: "Pak Joko", titik: [P1, D1], rate: 5000000 });
const pesan = A.pesanDriver(pj, "https://x/driver.html?t=abc", Date.parse("2026-12-06T00:00:00Z"), "");
eq("pesan driver memuat sapaan, DO, plat, rute, tautan, masa aktif", ["Halo Pak Joko", "ISL-DIS-2612-0001", "B 9999 XX", "Bekasi → Bandung", "driver.html?t=abc", "Tautan aktif sampai"].every((s) => pesan.includes(s)), true);
eq("pesan driver tanpa rate", /5000000|5\.000\.000/.test(pesan), false);
eq("pesan pantau tanpa driver/rate", /Joko|5000000/.test(A.pesanPantau(pj, "https://x/pantau.html?t=z")), false);
eq("urlWa terenkode", A.urlWa("0812", "a b\nc").endsWith("text=a%20b%0Ac"), true);
eq("info tautan", [A.infoTautan(null).aktif, A.infoTautan({ token: "t", aktif: true, berlakuSampai: Date.now() + 5 * 36e5 + 1000 }).teks, A.infoTautan({ token: "t", aktif: true, berlakuSampai: 1 }).aktif], [false, "Aktif · sisa 5 jam", false]);
console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
