// Jalankan: node tests/unit/impor-arsip.test.mjs (dokumen impor Excel DATABASE TRUCKING harus terbaca benar oleh model Tracking di aplikasi)
import { createRequire } from "node:module";
import * as K from "../../public/js/daily-job-kirim-hitung.js";
import { dataKirim, bulanArsip } from "../../public/js/daily-job-kirim-aksi.js";
import { subdivisiDari, jenisDariKategori } from "../../public/js/daily-job-tracking-hitung.js";
import { existsSync } from "node:fs";
// Data asli terenkripsi (repo publik): uji hanya jalan bila JSON hasil dekripsi ada di lokal; tanpa data asli tertulis di sini.
const DATA = new URL("../../scripts/impor-arsip/database-trucking.json", import.meta.url);
if (!existsSync(DATA)) { console.log("LEWATI: data impor terenkripsi, JSON tidak ada"); process.exit(0); }
const req = createRequire(import.meta.url), { idJob, susunDok, periksa } = req("../../scripts/impor-arsip/impor.js"), { sumber, job } = req("../../scripts/impor-arsip/database-trucking.json");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const dok = job.map((x) => ({ id: idJob(x), ...susunDok(x, "k1", sumber) })), bt = dok.filter((d) => d.status === "batal"), sl = dok.filter((d) => d.status === "selesai");
const dis = dok.filter((d) => d.rinci.jenis === "distribusi"), tr = dok.filter((d) => d.rinci.jenis !== "distribusi");
eq("data lolos pemeriksaan, ID unik", [periksa(job), new Set(dok.map((d) => d.id)).size], [[], job.length]);
eq("semua arsip: selesai atau batal, tanda impor, tanpa email/notifikasi/rate pemicu", dok.every((d) => d.arsip === true && (d.status === "selesai" || d.status === "batal") && d.diimpor && d.impor.sumber === sumber && d.rinci.emailCust === false && d.tglTarget === null && !d.rinci.sla && d.rinci.rateStatus === undefined), true);
eq("terbaca model: selesai = Selesai, batal = Dibatalkan, semua masuk arsip", [sl.every((d) => K.selesaiKirim(d) && K.statusTurunan(d) === "Selesai" && K.diArsip(d)), bt.every((d) => K.statusTurunan(d) === "Dibatalkan" && K.diArsip(d) && d.rinci.batal.alasan.length >= 3)], [true, true]);
eq("kategori sesuai jenis: Trailer (4 jenis) atau Distribusi", [tr.every((d) => subdivisiDari(d.kategori) === "besar" && jenisDariKategori(d.kategori) === d.rinci.jenis && K.jenisKirim(d) === d.rinci.jenis), dis.every((d) => subdivisiDari(d.kategori) === "kecil" && K.jenisKirim(d) === "distribusi")], [true, true]);
eq("selesai: semua tahap selesai", sl.every((d) => K.tahapKini(d).st.every((s) => s === "d")), true);
eq("tanpa harga jual/tagihan ke customer; biaya tambahan {kat, nom>0}", [dok.every((d) => d.rinci.hargaJual === undefined && d.rinci.jual === undefined), dok.every((d) => (d.rinci.biayaTambahan || []).every((b) => b.kat && b.nom > 0))], [true, true]);
eq("vendor ISL = Internal (tanpa bayar), lainnya TOP", dok.every((d) => (d.rinci.vendor === "Internal") === (d.rinci.bayar === undefined)), true);
eq("Trailer: kontainer terbaca; Distribusi: armada terbaca", [tr.filter((d) => d.rinci.kontainer).every((d) => K.kontainerList(d.rinci)[0].no === d.rinci.kontainer), dis.filter((d) => d.rinci.armada).every((d) => K.armadaLabel(d.rinci).length > 0)], [true, true]);
const a = tr.find((d) => d.rinci.kontainer && d.customer !== "-") || dok[0];
eq("cari: kontainer, customer, nopol", [K.cocokCari(a, a.rinci.kontainer || a.judul), K.cocokCari(a, a.customer.split(" ")[0]), !a.rinci.plat || K.cocokCari(a, a.rinci.plat)], [true, true, true]);
const A = dataKirim(dok, { arsip: true, ambil: 100000 }), D = dataKirim(dok, { f: "semua", ambil: 100000 });
eq("daftar aktif kosong, Arsip memuat semua, ada filter bulan", [D.total, A.total, A.bulanList.length > 0], [0, dok.length, true]);
eq("bentuk dj_arsip: field bulan YYYY-MM dari tglKirim, sama dengan bulan arsip aplikasi", dok.every((d) => /^\d{4}-\d{2}$/.test(d.bulan) && d.bulan === d.rinci.tglKirim.slice(0, 7) && d.bulan === bulanArsip(d)), true);
eq("ID tetap dan deterministik", /^imp-trk-[0-9a-f]{10}$/.test(idJob(job[0])) && dok.every((d) => d.id === idJob(job[dok.indexOf(d)])), true);
process.exit(gagal ? 1 : 0);
