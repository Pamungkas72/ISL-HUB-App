// Jalankan: node tests/unit/berlaku-tarif.test.mjs (aturan murni masa berlaku tarif dan validasi 3 bulan)
import { berlakuSampai, tarifPerluVerifikasi, ATURAN_PENGINGAT } from "../../public/js/pengingat.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };
const S = "2026-12-01", t = {}, f = (v) => { const r = berlakuSampai(t, v, { sekarang: S }); return [r.tgl, r.status]; };
eq("tanpa penawaran: akhir tahun, segera (30 hari = ok)", f({}), ["2026-12-31", "ok"]);
eq("akhir tahun <= 14 hari: segera", [berlakuSampai(t, null, { sekarang: "2026-12-20" }).status, berlakuSampai(t, null, { sekarang: "2026-12-20" }).sisa], ["segera", 11]);
eq("penawaran terbaru <= hari ini dipakai", f({ penawaran: [{ tanggal: "2026-01-01", berlakuSampai: "2026-06-30" }, { tanggal: "2026-09-01", berlakuSampai: "2027-03-31" }] }), ["2027-03-31", "ok"]);
eq("penawaran terbaru lewat: kedaluwarsa", f({ penawaran: [{ tanggal: "2026-03-01", berlakuSampai: "2026-08-31" }] }), ["2026-08-31", "kedaluwarsa"]);
eq("penawaran bertanggal masa depan diabaikan", f({ penawaran: [{ tanggal: "2027-01-01", berlakuSampai: "2027-12-31" }] }), ["2026-12-31", "ok"]);
eq("penawaran tanpa berlakuSampai diabaikan", f({ penawaran: [{ tanggal: "2026-11-01" }] }), ["2026-12-31", "ok"]);
eq("batas 14 hari: segera", f({ penawaran: [{ tanggal: "2026-11-01", berlakuSampai: "2026-12-15" }] }), ["2026-12-15", "segera"]);
eq("hari ini = berlakuSampai: segera, bukan kedaluwarsa", f({ penawaran: [{ tanggal: "2026-11-01", berlakuSampai: S }] }), [S, "segera"]);
eq("validasi ulang 90 hari", ATURAN_PENGINGAT.verifikasiHari, 90);
const tr = (d) => tarifPerluVerifikasi([{ id: "a", vendorId: "v", diverifikasiPada: d }], [], { sekarang: S }).length;
eq("4 bulan lalu perlu validasi", tr("2026-08-01"), 1); eq("2 bulan lalu belum", tr("2026-10-01"), 0);
process.exit(gagal ? 1 : 0);
