// Hitungan murni Beranda Tracking desain A (Head/Admin/Master): KPI + banding, tren 10 minggu, status, per jenis, top customer, armada, kendala, dokumen, dana.
// Memakai ulang daily-job-kirim-performa.js (periode, hitungPeriode, tanggalPenting) dan daily-job-kirim-hitung.js; tidak ada DOM/Firebase. Diuji tests/unit/daily-job-kirim-beranda.test.mjs.
import { hariIni, tambahHari, awalMinggu } from "./daily-job-hitung.js";
import { rinci } from "./daily-job-tracking-hitung.js";
import * as K from "./daily-job-kirim-hitung.js";
import * as PF from "./daily-job-kirim-performa.js";
import { servisDue, kodePola } from "./daily-job-distribusi-hitung.js";
import { ms } from "./daily-job-dana-hitung.js";

export const PERIODE = [["hari", "Hari ini"], ["minggu", "Minggu ini"], ["bulan", "Bulan ini"], ["rentang", "Rentang"]];
export const SUFIKS = { hari: "vs kemarin", minggu: "vs minggu lalu", bulan: "vs bulan lalu", rentang: "vs periode lalu" };
export const TARGET_BAWAAN = 95, MINGGU_TREN = 10;
export const plat = (s) => String(s || "").replace(/\s+/g, "").toUpperCase();
const tglWib = (m) => new Date(m + 7 * 36e5).toISOString().slice(0, 10);

/** Banding angka: { arah: naik|turun|sama|na, teks "8,2%" | "1,4" | "3", sat: "" | "poin" | "unit", nada: baik|buruk|warn|netral }. buruk = arah naik dianggap buruk (Bermasalah); warn = naik hanya diberi peringatan (Biaya). */
export function banding(x, y, { sat = "%", naikBuruk = false, warn = false } = {}) {
  if (x == null || y == null) return { arah: "na", teks: "", sat: "", nada: "netral" };
  const d = x - y; if (!d) return { arah: "sama", teks: "", sat: "", nada: "netral" };
  if (sat === "%" && !y) return { arah: "na", teks: "", sat: "", nada: "netral" };
  const v = sat === "%" ? Math.abs((d / y) * 100) : Math.abs(d), naik = d > 0, t = (Math.round(v * 10) / 10).toString().replace(".", ",");
  const nada = naik ? (naikBuruk ? "buruk" : warn ? "warn" : "baik") : naikBuruk || warn ? "baik" : "buruk";
  return { arah: naik ? "naik" : "turun", teks: sat === "%" ? t + "%" : t, sat: sat === "%" ? "" : sat, nada };
}

/** Target Tepat SLA (%) dari dj_atur.sla.target; bawaan 95. */
export const targetSla = (atur) => { const v = atur && atur.sla && atur.sla.target; return typeof v === "number" && v >= 1 && v <= 100 ? v : TARGET_BAWAAN; };

/** Enam KPI satu periode + pembanding periode sebelumnya. Nilai tanpa sumber data = null (ditampilkan "–"). */
export function kpiBeranda(jobs, r, armada, now = new Date()) {
  const h = PF.hitungPeriode(jobs, r, now), p = PF.hitungPeriode(jobs, PF.periodeSebelum(r), now);
  const arm = (armada || []).filter((k) => k.aktif !== false), set = new Set(arm.map((k) => plat(k.plat)));
  const jalan = (A) => new Set(A.map((j) => plat(rinci(j).plat)).filter((x) => set.has(x))).size, ada = (A) => A.some((j) => PF.biayaJob(j) > 0);
  const bi = ada(h.A) ? h.biaya : null, bp = ada(p.A) ? p.biaya : null;
  return { n: [h.n, p.n], sla: [h.sla, p.sla], mas: [h.mas, p.mas], biaya: [bi, bp], perKirim: [bi != null && h.n ? Math.round(bi / h.n) : null, bp != null && p.n ? Math.round(bp / p.n) : null], armada: { x: jalan(h.A), y: arm.length, px: jalan(p.A) }, arsip: h.arsip || p.arsip, A: h.A };
}

/** 10 minggu (Senin) berakhir minggu ini: { k: awal minggu, d: Distribusi, t: Trailer, sla: % tepat SLA | null, sel: jumlah selesai }. Minggu kosong tetap ada. */
export function trenMinggu(jobs, now = hariIni(), n = MINGGU_TREN) {
  const akhir = awalMinggu(now), per = {}, tgl = (j) => PF.tglKirimJob(j);
  for (let i = n - 1; i >= 0; i--) { const k = tambahHari(akhir, -7 * i); per[k] = { k, d: 0, t: 0, sel: 0, tepat: 0 }; }
  (jobs || []).forEach((j) => {
    if (j.status === "batal") return; const w = per[awalMinggu(tgl(j) || "1970-01-05")]; if (!w) return;
    w[K.jenisKirim(j) === "distribusi" ? "d" : "t"]++;
    if (K.selesaiKirim(j)) { w.sel++; if (PF.tepatSla(j)) w.tepat++; }
  });
  return Object.values(per).map((w) => ({ k: w.k, d: w.d, t: w.t, sel: w.sel, sla: w.sel ? Math.round((w.tepat / w.sel) * 100) : null }));
}
/** Rentang tanggal yang dibaca tren (untuk memuat arsip). */
export const rentangTren = (now = hariIni(), n = MINGGU_TREN) => [tambahHari(awalMinggu(now), -7 * (n - 1)), now];

/** Status job aktif sekarang (terpisah, tanpa tumpang tindih): Menunggu (rate belum disetujui Head) > Bermasalah > Berjalan; Selesai hanya yang selesai hari ini. */
export function statusAktif(jobs, now = new Date(), tglNow = hariIni(new Date(+now))) {
  const o = { Berjalan: 0, Menunggu: 0, Selesai: 0, Bermasalah: 0 };
  (jobs || []).forEach((j) => {
    if (j.status === "batal" || j.dariArsip) return; const st = K.statusTurunan(j, now), r = rinci(j);
    if (st === "Selesai") { if (String(j.tglSelesai || r.tglSelesai || r.tglPod || "").slice(0, 10) === tglNow) o.Selesai++; }
    else if (r.rateStatus === "tunggu") o.Menunggu++;
    else if (st === "Bermasalah") o.Bermasalah++; else o.Berjalan++;
  });
  return o;
}

const DIST = [["Single drop", "Single drop"], ["Multi drop", "Multi drop"]], TRL = [["impor", "Impor"], ["ekspor", "Ekspor"], ["domestik", "Domestik"], ["repo", "Repo"]];
/** Pengiriman per jenis: Distribusi = single/multi drop (dari jumlah titik drop), Trailer = Impor/Ekspor/Domestik/Repo. Selalu semua baris (0 bila kosong). */
export function perJenisBeranda(A) {
  const d = Object.fromEntries(DIST.map(([k]) => [k, 0])), t = Object.fromEntries(TRL.map(([k]) => [k, 0]));
  (A || []).forEach((j) => { const z = K.jenisKirim(j); if (z === "distribusi") d[/-n$/.test(kodePola(j)) ? "Multi drop" : "Single drop"]++; else if (t[z] != null) t[z]++; });
  const baris = (m, daftar) => daftar.map(([k, l]) => [l, m[k]]);
  return { distribusi: baris(d, DIST), trailer: baris(t, TRL), nD: Object.values(d).reduce((a, b) => a + b, 0), nT: Object.values(t).reduce((a, b) => a + b, 0) };
}

/** Top-n customer menurut jumlah pengiriman. */
export function topCustomer(A, n = 5) {
  const m = new Map(); (A || []).forEach((j) => { const c = String(j.customer || j.judul || "").trim() || "–"; m.set(c, (m.get(c) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

/** Utilisasi armada sekarang: Jalan (ada pengiriman Berjalan/Bermasalah), Servis (jatuh tempo/lewat, tidak jalan), Siap (sisanya). */
export function utilisasiArmada(armada, jobs, now = new Date(), tglNow = hariIni(new Date(+now))) {
  const arm = (armada || []).filter((k) => k.aktif !== false), pakai = new Set();
  (jobs || []).forEach((j) => { if (j.status === "batal" || j.dariArsip) return; const st = K.statusTurunan(j, now); if ((st === "Berjalan" || st === "Bermasalah") && rinci(j).plat) pakai.add(plat(rinci(j).plat)); });
  let jalan = 0, servis = 0;
  arm.forEach((k) => { if (pakai.has(plat(k.plat))) jalan++; else { const s = servisDue(k, tglNow); if (s && s.sisa <= 0) servis++; } });
  return { jalan, servis, siap: arm.length - jalan - servis, total: arm.length, pct: arm.length ? Math.round((jalan / arm.length) * 100) : null };
}

/** Kendala per kategori (rinci.kendala[].kat; data lama tanpa kategori = "Lainnya"), terbanyak dulu. */
export function kendalaKategori(A, n = 5) {
  const m = new Map(); let total = 0;
  (A || []).forEach((j) => (rinci(j).kendala || []).filter(Boolean).forEach((q) => { const k = String(q.kat || "").trim() || "Lainnya"; m.set(k, (m.get(k) || 0) + 1); total++; }));
  return { baris: [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n), total };
}

/** Dokumen terbit (dj_dok status terbit, tanggal terbit dalam rentang) per jenis, plus draf belum terbit. */
export function dokumenTerbit(dok, [a, b]) {
  const o = { bast: 0, ba: 0, sj: 0, draf: 0 };
  (dok || []).forEach((d) => {
    if (d.status === "draf") { o.draf++; return; }
    if (d.status !== "terbit" || o[d.jenis] == null) return;
    const w = ms(d.terbit || d.dibuat); const t = w ? tglWib(w) : ""; if (t >= a && t <= b) o[d.jenis]++;
  });
  return o;
}

/** Pengajuan dana yang menunggu keputusan kepala (status "tunggu"): jumlah, total nominal, per jenis. */
export function danaMenunggu(dana) {
  const l = (dana || []).filter((p) => p.status === "tunggu");
  return { n: l.length, total: l.reduce((s, p) => s + (Number(p.nominal) || 0), 0), permintaan: l.filter((p) => p.jenis === "permintaan").length, reimburse: l.filter((p) => p.jenis === "reimburse").length };
}

/** Skor tim per peran (rata-rata skor orang di peran itu, dari window.DJKTim.hitung(...).semua); null = belum ada jejak. */
export function skorPeran(semua) {
  return ["Admin", "Head", "Ops", "Driver"].map((p) => { const v = ((semua || {})[p] || []).map((x) => x.skor).filter((x) => x != null); return [p, v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null]; });
}

const des = (n, d) => String(+n.toFixed(d)).replace(".", ",");
/** Rupiah ringkas: "Rp 2,84 M", "Rp 2,21 jt", "Rp 850.000". */
export const rpJt = (v) => (v >= 1e9 ? `Rp ${des(v / 1e9, 2)} M` : v >= 1e6 ? `Rp ${des(v / 1e6, v >= 1e8 ? 0 : 2)} jt` : `Rp ${Math.round(v).toLocaleString("id-ID")}`);
