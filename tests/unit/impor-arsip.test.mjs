// Jalankan: node tests/unit/impor-arsip.test.mjs (susunan dokumen impor Excel Trailer harus terbaca benar oleh model Tracking di aplikasi)
import { createRequire } from "node:module";
import * as K from "../../public/js/daily-job-kirim-hitung.js";
import { dataKirim } from "../../public/js/daily-job-kirim-aksi.js";
import { subdivisiDari, jenisDariKategori } from "../../public/js/daily-job-tracking-hitung.js";
import { existsSync } from "node:fs";
// Data asli terenkripsi (repo publik): uji hanya jalan bila JSON hasil dekripsi ada di lokal.
const DATA = new URL("../../scripts/impor-arsip/psa-bdp-2026-12-04.json", import.meta.url);
if (!existsSync(DATA)) { console.log("LEWATI: data impor terenkripsi, JSON tidak ada"); process.exit(0); }
const { idJob, susunDok, periksa } = createRequire(import.meta.url)("../../scripts/impor-arsip/impor.js"), { sumber, job } = createRequire(import.meta.url)("../../scripts/impor-arsip/psa-bdp-2026-12-04.json");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const dok = job.map((x) => ({ id: idJob(x), ...susunDok(x, "k1", sumber) })), arsip = dok.filter((d) => d.arsip), aktif = dok.filter((d) => !d.arsip);
eq("jumlah: 644 job = 608 arsip + 36 aktif", [dok.length, arsip.length, aktif.length], [644, 608, 36]);
eq("data lolos pemeriksaan, ID unik", [periksa(job), new Set(dok.map((d) => d.id)).size], [[], 644]);
eq("kategori Trailer Impor, subdivisi besar", [subdivisiDari(dok[0].kategori), jenisDariKategori(dok[0].kategori), K.jenisKirim(dok[0])], ["besar", "impor", "impor"]);
eq("arsip: selesai, masuk arsip, tidak ada yang aktif ikut arsip", [arsip.every((d) => d.status === "selesai" && K.selesaiKirim(d) && K.diArsip(d)), aktif.some((d) => K.diArsip(d))], [true, false]);
const a = aktif[0], tk = K.tahapKini(a);
eq("aktif: status Berjalan, tahap berikut = Kembali empty", [K.statusTurunan(a), K.tahapDaftar(a)[tk.i].n], ["Berjalan", "Kembali empty"]);
eq("aktif: tahap d/c/belum", tk.st.join("|"), "d|d|d|d|c||");
eq("arsip: semua tahap selesai", K.tahapKini(arsip[0]).st.join(""), "ddddddd");
const dgSatu = dok.find((d) => d.rinci.kontainerList[0].dg), ecolab = dok.find((d) => /ECOLAB/.test(d.customer)), isl = dok.find((d) => d.rinci.vendor === "Internal");
eq("kontainer: DG dan ukuran/tipe", [K.kontainerList(dgSatu.rinci)[0].dg, K.kontainerList(arsip[0].rinci)[0]], [true, { no: arsip[0].rinci.kontainer, size: "20", tipe: "TNK", dg: false, seal: "" }]);
eq("customer bersih (tanpa \\xa0 / spasi ganda)", dok.every((d) => d.customer === d.customer.replace(/\s+/g, " ").trim() && !/\xa0|PT\.\S/.test(d.customer)), true);
eq("cari: kontainer, B/L, customer, nopol masuk dan keluar", [K.cocokCari(arsip[0], arsip[0].rinci.kontainer), K.cocokCari(arsip[0], arsip[0].rinci.bl), K.cocokCari(arsip[0], "pertamina lubricants"), K.cocokCari(arsip[0], arsip[0].rinci.plat), K.cocokCari(arsip[0], arsip[0].rinci.platKeluar)], [true, true, true, true, true]);
eq("unit ISL = Internal, VENDOR/VENODR/VEDNOR = Vendor (TOP)", [isl.rinci.vendor, isl.rinci.bayar, dok.find((d) => d.rinci.vendor === "Vendor").rinci.bayar, dok.filter((d) => d.rinci.vendor === "Internal").length], ["Internal", undefined, "top", 7]);
eq("tanpa email/notifikasi: tanda impor, emailCust off, tanpa rate/sla/tglTarget", dok.every((d) => d.impor.sumber === sumber && d.diimpor && d.rinci.emailCust === false && !d.rinci.rate && !d.rinci.sla && d.tglTarget === null && d.rinci.rateStatus === undefined), true);
const D = dataKirim(dok, { f: "semua", ambil: 1000 }), A = dataKirim(dok, { arsip: true, ambil: 1000 }), C = dataKirim(dok, { q: arsip[0].rinci.kontainer });
eq("daftar aktif 36, arsip 608, cari arsip masuk 'Dari arsip'", [D.total, A.total, C.dariArsip.length >= 1, C.total], [36, 608, true, 0]);
eq("bulan arsip tersedia (Mei sampai Des 2026)", [A.bulanList[A.bulanList.length - 1], A.bulanList[0]], ["2026-05", "2026-12"]);
eq("ID tetap dan deterministik", idJob(job[0]), "imp-psa-UTCU4736314-20260513");
process.exit(gagal ? 1 : 0);
