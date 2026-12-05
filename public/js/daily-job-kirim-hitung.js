// Tracking pengiriman (Distribusi + Trailer): aturan murni tahap berikon, status turunan, termin, cari, arsip. Diuji tests/unit/daily-job-kirim.test.mjs.
import { hariIni, selisihHari } from "./daily-job-hitung.js";
import { rinci, jenisDariKategori, subdivisiDari } from "./daily-job-tracking-hitung.js";
import * as P from "./daily-job-pod.js";

// Armada form Catat order (5 Des 2026); data lama (CDE Long, Tronton, Blind Van) tetap terbaca lewat armadaLabel.
export const JENIS_DS = ["CDE", "CDE S", "CDE L", "CDD S", "CDD L", "CDD Long", "Fuso", "Grandmax"];
export const BOX_DS = ["Box dry", "Chiller", "Frozen", "Reefer", "Wing box", "Bak", "Losbak"];

const T = (k, ik, n) => ({ k, ik, n });
const ORDER = T("siap", "📋", "Order diterima"), POD = T("pod", "📄", "POD kembali"), SEL = T("selesai", "🏁", "Selesai");
const PICK = T("pickup", "📦", "Pick up"), JLN = T("jalan", "🚚", "Perjalanan"), BGK = T("bongkar", "📥", "Bongkar");
// Tahap per jenis (keputusan 33); Repo: Ambil kontainer → Jalan → Tiba di tujuan ("grounded", kunci lama) → Selesai + EIR.
const DAFTAR = {
  distribusi: [ORDER, PICK, JLN, BGK, POD, SEL],
  impor: [ORDER, T("ambilkt", "🏗️", "Ambil kontainer"), JLN, BGK, T("empty", "🔲", "Kembali empty"), POD, SEL],
  ekspor: [ORDER, T("ambilempty", "🔲", "Ambil empty"), T("stuffing", "📦", "Stuffing"), JLN, T("gatein", "⚓", "Gate-in pelabuhan"), POD, SEL],
  repo: [ORDER, T("ambilkt", "🏗️", "Ambil kontainer"), T("jalan", "🚚", "Jalan"), T("grounded", "📍", "Tiba di tujuan"), { ...POD, n: "Selesai + EIR" }, SEL],
  domestik: [ORDER, PICK, JLN, BGK, POD, SEL],
};
// Kunci tahap Trailer lama yang dipetakan ke yang baru.
const LAMA = { mtreturn: "empty", ambilmt: "ambilempty" };

/** Jenis daftar tahap: "distribusi" atau jenis Trailer (impor/ekspor/repo/domestik); Trailer tanpa jenis dianggap impor. */
export function jenisKirim(job) {
  const j = job || {}, x = rinci(j).jenis || jenisDariKategori(j.kategori);
  if (x !== "distribusi" && DAFTAR[x]) return x;
  return subdivisiDari(j.kategori) === "besar" ? "impor" : "distribusi";
}
/** Tahap berikon: [{ k, ik, n }]; Distribusi/Repo/Domestik 6, Impor/Ekspor 7, terakhir selalu Selesai. */
export const tahapDaftar = (job) => DAFTAR[jenisKirim(job)].map((x) => ({ ...x }));

const langkah = (t) => (t && t.langkah) || {};
const titikSelesai = (t) => !!(langkah(t).selesai || t.selesai);
const titikMulai = (t) => titikSelesai(t) || !!(langkah(t).tiba || langkah(t).mulai);
const titikDi = (r, x) => (r.titik || []).filter((t) => t && t.t === x);
/** Terkirim: semua titik selesai, atau ditandai (otomatis/driver) lewat rinci.terkirim. */
export function terkirim(job) {
  const r = rinci(job), t = (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D"));
  return !!r.terkirim || (t.length > 0 && t.every(titikSelesai));
}
/** Selesai = status selesai, atau POD kembali dan pembayaran vendor beres. */
export const selesaiKirim = (job) => !!job && job.status !== "batal" && (job.status === "selesai" || P.selesaiOtomatis(job));
// Waktu tahap Trailer; kunci lama (dan pickup lama pada Impor) dibaca sebagai kunci baru.
function tglTahap(r, k, jenis) {
  const m = r.tahap || {}; if (m[k]) return m[k];
  for (const [lama, baru] of Object.entries(LAMA)) if (baru === k && m[lama]) return m[lama];
  return (jenis === "impor" || jenis === "repo") && k === "ambilkt" ? m.pickup || "" : "";
}

/** Tahap berjalan: { i, st }. st per tahap: "d" selesai, "c" berjalan, "" belum; i = jumlah tahap bila semua selesai. */
export function tahapKini(job) {
  const j = job || {}, r = rinci(j), jenis = jenisKirim(j), L = DAFTAR[jenis], n = L.length;
  let i;
  if (selesaiKirim(j)) i = n;
  else if (P.podKembali(j)) i = n - 1;
  else if (jenis === "distribusi") {
    const p = titikDi(r, "P"), d = titikDi(r, "D");
    i = terkirim(j) ? n - 2 : d.some(titikMulai) ? 3 : p.length && p.every(titikSelesai) ? 2 : 1;
  } else { i = 1; while (i < n - 2 && tglTahap(r, L[i].k, jenis)) i++; if (i === n - 2 && tglTahap(r, "pod", jenis)) i++; }
  return { i, st: L.map((_, k) => (k < i ? "d" : k === i && j.status !== "batal" ? "c" : "")) };
}

const ms = (t) => Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(String(t)) ? t : t + "+07:00");
/** Penyebab Bermasalah: "Kendala" (rinci.kendala[] belum selesai), "Lewat SLA" (rinci.sla.batas), "POD terlambat" (terkirim >= 3 hari, POD belum kembali). */
export function masalahJob(job, now = new Date()) {
  const j = job || {}, r = rinci(j), a = [];
  if (j.status === "batal") return a;
  if ((r.kendala || []).some((k) => k && !k.selesai)) a.push("Kendala");
  if (!terkirim(j) && r.sla && r.sla.batas && ms(r.sla.batas) < +now) a.push("Lewat SLA");
  const tk = r.terkirim && r.terkirim.w;
  if (terkirim(j) && !P.podKembali(j) && tk && selisihHari(hariIni(new Date(+now)), String(tk).slice(0, 10)) >= 3) a.push("POD terlambat");
  return a;
}
/** Status turunan: "Dibatalkan" > "Selesai" > "Bermasalah" > "Berjalan". */
export const statusTurunan = (job, now = new Date()) => (job && job.status === "batal" ? "Dibatalkan" : selesaiKirim(job) ? "Selesai" : masalahJob(job, now).length ? "Bermasalah" : "Berjalan");

/** Daftar kontainer { no, size, tipe, dg, seal }: dari kontainerList, atau string kontainer lama jadi 1 baris. */
export function kontainerList(rn) {
  const r = rn || {}, h = (x) => ({ no: String(x.no || "").trim(), size: String(x.size || ""), tipe: String(x.tipe || ""), dg: !!x.dg, seal: String(x.seal || "") });
  if (Array.isArray(r.kontainerList) && r.kontainerList.length) return r.kontainerList.map(h);
  const s = String(r.kontainer || "").trim(); return s ? [h({ no: s, size: r.ukuran })] : [];
}
/** Label armada Distribusi: "CDD Long Wing box"; Blind Van tanpa box. Data lama berupa teks tetap terbaca. */
export function armadaLabel(rn) {
  const r = rn || {}, a = r.armada;
  if (!a || typeof a !== "object") return String(a || r.jenisArmada || "").trim();
  return [a.jenis, a.jenis === "Blind Van" ? "" : a.box].filter(Boolean).join(" ");
}

/** Termin rate vendor cash: skema "awal" | "pod" | "hybrid" (dp = persen di awal, 5-95) atau objek { jenis, dp }. */
export function terminHitung(rate, skema, dp = 70) {
  const s = skema && typeof skema === "object" ? skema : { jenis: skema, dp }, n = Math.max(0, Math.round(+rate) || 0);
  if (s.jenis === "hybrid") {
    const p = Math.min(95, Math.max(5, Math.round(+s.dp) || 70)), a = Math.round(n * p / 100);
    return [{ ke: 1, persen: p, nominal: a, saat: "awal" }, { ke: 2, persen: 100 - p, nominal: n - a, saat: "pod" }];
  }
  return [{ ke: 1, persen: 100, nominal: n, saat: s.jenis === "awal" ? "awal" : "pod" }];
}

/** Nomor DO otomatis: ISL-DIS-2612-0001 (prefix DIS|TRL, yymm, urutan per bulan). */
export const nomorDo = (prefix, yymm, n) => `ISL-${prefix}-${yymm}-${String(n).padStart(4, "0")}`;

const norm = (t) => String(t ?? "").toLowerCase().replace(/(\d)\.(?=\d{3}\b)/g, "$1").replace(/\s+/g, " ").trim();
/** Cari luas: semua kata (urutan bebas, tanpa beda huruf) ada di customer, DO, rute, kontainer, plat, driver, vendor, dll; angka dengan/tanpa titik ribuan. */
export function cocokCari(job, q) {
  const kata = norm(q).split(" ").filter(Boolean); if (!kata.length) return true;
  const j = job || {}, r = rinci(j), t = (r.titik || []).flatMap((x) => [x.nama, x.kota]);
  const h = norm([j.customer, j.judul, j.kategori, r.noDo, r.noDoOto, ...(r.dokNomor || []).map((x) => x && x.no), r.bl, r.consignee, r.tps, r.plat, r.platKeluar, r.forwarder, r.driver, r.vendor, r.waDriver, r.asal, r.tujuan, ...(r.tujuanLain || []), ...t, r.rate, ...kontainerList(r).flatMap((k) => [k.no, k.size, k.tipe, k.dg ? "dg" : ""]), armadaLabel(r)].join(" "));
  return kata.every((w) => h.includes(w));
}

/** Masuk arsip: ditandai arsip, atau selesai/dibatalkan lebih dari 30 hari (keputusan 51). */
export function diArsip(job, now = hariIni()) {
  const j = job || {}; if (j.arsip === true) return true;
  const r = rinci(j); if (!(j.status === "batal" || selesaiKirim(j))) return false;
  const tgl = String(j.tglSelesai || r.tglSelesai || (r.batal && r.batal.w) || "").slice(0, 10);
  return !!tgl && selisihHari(now, tgl) > 30;
}
