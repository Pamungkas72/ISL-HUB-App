// Hitungan murni Beranda Tracking: periode, KPI + banding, tren mingguan, per jenis, tanggal penting (kesepakatan tracking-beranda-performa.md). Diuji tests/unit/daily-job-kirim-performa.test.mjs.
import { hariIni, selisihHari, tambahHari, awalMinggu } from "./daily-job-hitung.js";
import { rinci } from "./daily-job-tracking-hitung.js";
import * as K from "./daily-job-kirim-hitung.js";
import { biayaBersih } from "./daily-job-catat-hitung.js";
import { tugasArmada } from "./daily-job-distribusi-hitung.js";

const ms = (t) => Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(String(t)) ? t : t + "+07:00");
/** [dari, sampai] "YYYY-MM-DD" untuk hari | minggu | bulan | rentang (dari/sampai dipakai bila rentang). */
export function rentangPeriode(per, dari, sampai, now = hariIni()) {
  if (per === "hari") return [now, now];
  if (per === "minggu") return [awalMinggu(now), now];
  if (per === "rentang" && dari && sampai) return dari <= sampai ? [dari, sampai] : [sampai, dari];
  return [now.slice(0, 8) + "01", now];
}
/** Periode sebelumnya dengan panjang yang sama, tepat di depan periode ini. */
export function periodeSebelum([a, b]) { const n = selisihHari(b, a) + 1; return [tambahHari(a, -n), tambahHari(a, -1)]; }
/** Bulan "YYYY-MM" yang disentuh rentang. */
export function bulanDalam([a, b]) { const l = []; for (let y = +a.slice(0, 4), m = +a.slice(5, 7); `${y}-${String(m).padStart(2, "0")}` <= b.slice(0, 7); ) { l.push(`${y}-${String(m).padStart(2, "0")}`); if (++m > 12) { m = 1; y++; } } return l; }
export const tglKirimJob = (j) => String(rinci(j).tglKirim || j.tglMasuk || j.dibuatPada || "").slice(0, 10);
/** Bermasalah (keputusan 35): kendala pernah dilaporkan, lewat SLA (juga yang sudah terkirim terlambat), atau POD terlambat. */
export function bermasalah(j, now = new Date()) {
  const r = rinci(j), tk = r.terkirim && r.terkirim.w, b = r.sla && r.sla.batas;
  return K.masalahJob(j, now).length > 0 || (r.kendala || []).length > 0 || !!(b && tk && ms(tk) > ms(b));
}
export const tepatSla = (j) => { const r = rinci(j), tk = r.terkirim && r.terkirim.w, b = r.sla && r.sla.batas; return !(b && tk && ms(tk) > ms(b)); };
export const biayaJob = (j) => { const r = rinci(j); return (Number(r.rate || r.cost) || 0) + biayaBersih(r.biayaTambahan).reduce((a, x) => a + x.nom, 0); };
/** KPI satu periode: pengiriman (tanpa batal), tepat SLA (selesai tepat ÷ selesai), bermasalah, biaya. */
export function hitungPeriode(jobs, [a, b], now = new Date()) {
  const L = (jobs || []).filter((j) => { const t = tglKirimJob(j); return t >= a && t <= b; }), A = L.filter((j) => j.status !== "batal"), sel = A.filter((j) => K.selesaiKirim(j));
  return { L, A, n: A.length, selesai: sel.length, sla: sel.length ? Math.round((sel.filter(tepatSla).length / sel.length) * 100) : null, mas: A.filter((j) => bermasalah(j, now)).length, biaya: A.reduce((s, j) => s + biayaJob(j), 0), arsip: A.some((j) => j.dariArsip) };
}
/** Per minggu (Senin) 10 terakhir: { k: awal minggu, d: Distribusi, t: Trailer }. */
export function perMinggu(A) {
  const m = {}; A.forEach((j) => { const k = awalMinggu(tglKirimJob(j)); (m[k] = m[k] || { k, d: 0, t: 0 })[K.jenisKirim(j) === "distribusi" ? "d" : "t"]++; });
  return Object.values(m).sort((x, y) => x.k.localeCompare(y.k)).slice(-10);
}
const NAMA = { distribusi: "Distribusi", impor: "Impor", ekspor: "Ekspor", repo: "Repo", domestik: "Domestik" };
export const namaJenis = (j) => NAMA[K.jenisKirim(j)] || "Lainnya";
export function perJenis(A) { const c = {}; A.forEach((j) => { const n = namaJenis(j); c[n] = (c[n] || 0) + 1; }); return Object.entries(c).sort((x, y) => y[1] - x[1]); }
const TERPENDEK = { kir: "KIR", stnk: "STNK", pajak: "Pajak", servis: "Servis" };
/** Tanggal penting: dokumen/servis armada lewat tempo dan <= 30 hari ke depan (tugasArmada); visit sewa tidak ikut (menyusul fitur Inspeksi). */
export function tanggalPenting(armada, now = hariIni()) {
  return tugasArmada(armada, now).filter((t) => TERPENDEK[t.tipe]).map((t) => ({ jenis: TERPENDEK[t.tipe], tgl: t.tgl, sisa: t.sisa, plat: t.k.plat, kunci: t.tipe, sisaKm: t.sisaKm }))
    .sort((x, y) => (x.sisa < 0 ? -1 : 0) - (y.sisa < 0 ? -1 : 0) || String(x.tgl || "9").localeCompare(String(y.tgl || "9")) || x.sisa - y.sisa);
}
