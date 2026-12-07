// Jalankan: node tests/unit/daily-job-kirim-laporan.test.mjs. Penyaringan periode/status/subdivisi, isi 5 sheet, biaya per peran, dan render PDF.
import { createRequire } from "module"; const require = createRequire(import.meta.url); const V = "../../public/vendor/";
const { jsPDF } = require(V + "jspdf.umd.min.js"); globalThis.window = { jspdf: { jsPDF } }; globalThis.jspdf = { jsPDF }; require(V + "jspdf.plugin.autotable.min.js");
const L = await import("../../public/js/daily-job-kirim-laporan.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const now = "2026-12-06", NOW = new Date("2026-12-06T05:00:00Z"), sel = { langkah: { selesai: "2026-11-20T08:00" } };
const J = (id, kat, st, tgl, r = {}, o = {}) => ({ id, kelompokId: "k1", kategori: kat, status: st, customer: "PT " + id, judul: id, tglMasuk: tgl, pic: "Rina", rinci: { noDo: "DO-" + id, tglKirim: tgl, ...r }, ...o });
const jobs = [
  J("a", "CDD", "proses", "2026-12-01", { titik: [{ t: "P", nama: "Gudang", kota: "Bekasi" }, { t: "D", nama: "Toko", kota: "Bandung" }], rate: 1000000, vendor: "Pak Darto", biayaTambahan: [{ kat: "Tol", nom: 50000 }] }),
  J("b", "Trailer Impor", "proses", "2026-11-25", { jenis: "impor", cost: 2000000, kontainerList: [{ no: "MSKU1234565", size: "20", tipe: "DRY" }, { no: "TGBU2191513", size: "40", dg: true, seal: "S1" }], kendala: [{ id: "q1", teks: "Antre depo", w: "2026-11-26T09:00", selesai: false }], sla: { batas: "2026-11-27T10:00" } }),
  J("c", "CDD", "selesai", "2026-11-20", { pod: "kembali", tglBayar: "2026-11-22", terkirim: { w: "2026-11-21T10:00" }, sla: { batas: "2026-11-21T12:00" }, titik: [{ t: "P", ...sel }, { t: "D", ...sel }] }),
  J("d", "Fuso", "batal", "2026-11-28", { batal: { alasan: "Customer menunda", oleh: "Rina", w: "2026-11-28T10:00" } }),
  J("e", "Trailer Ekspor", "selesai", "2026-04-01", { jenis: "ekspor", pod: "kembali", tglBayar: "2026-04-05" }),
];
eq("rentang 1 bulan", L.rentangLaporan("b1", now), ["2026-11-07", now]);
eq("rentang 3 bulan", L.rentangLaporan("b3", now), ["2026-09-07", now]);
eq("rentang 1 tahun", L.rentangLaporan("t1", now), ["2025-12-07", now]);
eq("rentang valid/tidak", [L.rentangLaporan("rentang", now, "2026-01-01", "2026-02-01"), L.rentangLaporan("rentang", now, "2026-03-01", "2026-02-01")], [["2026-01-01", "2026-02-01"], null]);
eq("bulan dalam rentang (arsip)", L.bulanDalam(["2026-09-07", now]), ["2026-09", "2026-10", "2026-11", "2026-12"]);
const r3 = L.rentangLaporan("b3", now), s = (o) => L.saring(jobs, { r: r3, now: NOW, ...o });
eq("periode 3 bulan: aktif tanpa batal, tanpa job April", s({}).aktif.map((j) => j.id), ["a", "b", "c"]);
eq("batal terpisah", s({}).batal.map((j) => j.id), ["d"]);
eq("periode 1 bulan menyaring job lama", L.saring(jobs, { r: L.rentangLaporan("b1", now), now: NOW }).aktif.map((j) => j.id), ["a", "b", "c"]);
eq("rentang April memuat job arsip", L.saring(jobs, { r: ["2026-04-01", "2026-04-30"], now: NOW }).aktif.map((j) => j.id), ["e"]);
eq("status Bermasalah", s({ status: "Bermasalah" }).aktif.map((j) => j.id), ["b"]);
eq("status Selesai", s({ status: "Selesai" }).aktif.map((j) => j.id), ["c"]);
eq("status Berjalan", s({ status: "Berjalan" }).aktif.map((j) => j.id), ["a"]);
eq("status tertentu: Dibatalkan tidak ikut", s({ status: "Selesai" }).batal.length, 0);
eq("subdivisi Distribusi", s({ sub: "kecil" }).aktif.map((j) => j.id), ["a", "c"]);
eq("subdivisi Trailer", s({ sub: "besar" }).aktif.map((j) => j.id), ["b"]);
eq("duplikat arsip digabung", L.saring([...jobs, jobs[0]], { r: r3, now: NOW }).aktif.length, 3);
const k = L.hitung(s({}), true);
eq("KPI", [k.n, k.selesai, k.berjalan, k.bermasalah, k.batal, k.persenSla, k.kendala, k.kendalaBuka, k.biaya], [3, 1, 1, 1, 1, 100, 1, 1, 3050000]);
eq("biaya tersembunyi untuk Ops", L.hitung(s({}), false).biaya, null);
const lw = (boleh, o = {}) => L.lembarLaporan(s(o), { r: r3, nomor: "LAP/TRK/2612/001", boleh, dibuat: now, ...o });
const ll = lw(true);
eq("5 sheet berurutan", ll.map((x) => x[0]), ["Ringkasan", "Pengiriman", "Kontainer", "Kendala", "Dibatalkan"]);
const P = ll[1][1], kolom = P[0];
eq("Pengiriman: header + 3 baris, kolom Biaya ada", [P.length, kolom.includes("Biaya (Rp)"), kolom.some((c) => /harga jual/i.test(c))], [4, true, false]);
eq("Pengiriman: baris a", [P[1][0], P[1][4], P[1][10], P[1][kolom.indexOf("Biaya (Rp)")]], ["DO-a", "Bekasi → Bandung", "Berjalan", 1050000]);
eq("Kontainer: 2 baris, DG, seal", [ll[2][1].length, ll[2][1][2][5], ll[2][1][2][6], ll[2][1][1][2]], [3, "Ya", "S1", "MSKU1234565"]);
eq("Kendala: 1 baris belum selesai", ll[3][1].slice(1), [["DO-b", "PT b", "Antre depo", "2026-11-26 09:00", "Belum selesai"]]);
eq("Dibatalkan: alasan dan oleh", ll[4][1].slice(1), [["DO-d", "PT d", "Distribusi", "2026-11-28", "Customer menunda", "Rina", "2026-11-28 10:00"]]);
const ringkas = Object.fromEntries(ll[0][1].filter((x) => x.length === 2).map((x) => [x[0], x[1]]));
eq("Ringkasan: angka dan nomor", [ringkas["Pengiriman"], ringkas["Tepat SLA (%)"], ringkas["Biaya (Rp)"], ringkas["Nomor"]], [3, 100, 3050000, "LAP/TRK/2612/001"]);
const ln = lw(false);
eq("Ops: tanpa kolom biaya dan baris biaya di Ringkasan", [ln[1][1][0].includes("Biaya (Rp)"), ln[0][1].some((x) => String(x[0]).startsWith("Biaya"))], [false, false]);
eq("sheet kosong tetap punya header", L.lembarLaporan(L.saring([], { r: r3, now: NOW }), { r: r3 }).map((x) => x[1].length > 0), [true, true, true, true, true]);
eq("format nomor", [L.formatNomor(now, 7), L.namaBerkas("LAP/TRK/2612/007", "pdf")], ["LAP/TRK/2612/007", "laporan-pengiriman-tracking-lap-trk-2612-007.pdf"]);
for (const [nm, js] of [["kosong", []], ["3 job", jobs], ["300 job", Array.from({ length: 300 }, (_, i) => J("x" + i, i % 2 ? "CDD" : "Trailer Impor", i % 5 ? "proses" : "selesai", "2026-11-" + String(10 + (i % 15)), { pod: "kembali", tglBayar: "2026-11-30", terkirim: { w: "2026-11-21T10:00" } }))]]) {
  let ok = false, h = 0; try { const d = L.buatPdfLaporan({ jsPDF, data: L.saring(js, { r: r3, now: NOW }), r: r3, nomor: "LAP/TRK/2612/001", boleh: nm !== "3 job", now }); h = d.getNumberOfPages(); ok = h >= 1; if (process.env.PDF_OUT && nm === "3 job") require("fs").writeFileSync(process.env.PDF_OUT, Buffer.from(d.output("arraybuffer"))); } catch (e) { console.log(e.message); }
  if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", "PDF " + nm, h + " hal");
}
process.exit(gagal ? 1 : 0);
