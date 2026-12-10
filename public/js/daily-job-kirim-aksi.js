// Tracking pengiriman: aturan murni tampilan dan aksi (peran, langkah berikut, jalur tulis per-path, KPI, filter, pesan WA). Diuji tests/unit/daily-job-kirim-aksi.test.mjs.
import { hariIni, selisihHari } from "./daily-job-hitung.js";
import { rinci, judulTracking, ruteTeks } from "./daily-job-tracking-hitung.js";
import * as K from "./daily-job-kirim-hitung.js";
import * as P from "./daily-job-pod.js";
import { sisaJam, levelSla } from "./daily-job-sla.js";

// Halaman publik driver/pantau dibangun PR6; ubah di sini bila jalurnya lain.
// URL berbagi dibuat lewat tautanBagi (tautan-pendek.js)
export const LANGKAH = ["tiba", "mulai", "selesai"];
export const LABEL_LK = { P: ["Tiba di pick up", "Mulai muat", "Selesai muat"], D: ["Tiba di drop", "Mulai bongkar", "Selesai bongkar"] };
export const FILTER = [["semua", "Semua"], ["Berjalan", "Berjalan"], ["Selesai", "Selesai"], ["Bermasalah", "Bermasalah"], ["Dibatalkan", "Dibatalkan"]];

/** Peran di Tracking (keputusan 53): kepala/master = head; adminKel kosong = semua anggota admin (transisi); selain itu ops. */
export function peranKirim(kel, uid, kelola) {
  if (kelola || ((kel && kel.kepala) || []).includes(uid)) return "head";
  const ak = (kel && kel.adminKel) || [];
  return !ak.length || ak.includes(uid) ? "admin" : "ops";
}
export const bolehAdmin = (p) => p === "head" || p === "admin";
/** WIB "YYYY-MM-DDTHH:mm" seperti langkah driver. */
export const stempel = (ms = Date.now()) => new Date(ms + 7 * 36e5).toISOString().slice(0, 16);

const titikDi = (r) => (r.titik || []).filter((t) => t && (t.t === "P" || t.t === "D"));
const lk = (t) => (t.langkah || {});
const selesaiTitik = (t) => !!(lk(t).selesai || t.selesai);

/** Langkah berikut: { tipe:"titik", i, k, label } | { tipe:"tahap", key, label } | { tipe:"pod", label } | null. */
export function langkahBerikut(job) {
  if (!job || job.status === "batal" || K.selesaiKirim(job)) return null;
  const r = rinci(job), jenis = K.jenisKirim(job);
  if (jenis === "distribusi") {
    const urut = [...(r.titik || []).keys()].filter((i) => r.titik[i] && (r.titik[i].t === "P" || r.titik[i].t === "D")).sort((a, b) => (r.titik[a].t === r.titik[b].t ? a - b : r.titik[a].t === "P" ? -1 : 1));
    for (const i of urut) {
      const t = r.titik[i]; if (selesaiTitik(t)) continue;
      const k = LANGKAH.findIndex((x) => !lk(t)[x]), nama = t.nama || t.kota || "";
      return { tipe: "titik", i, k, label: LABEL_LK[t.t][k] + (nama ? ": " + nama : "") };
    }
    return P.podKembali(job) ? null : { tipe: "pod", label: "POD fisik diterima" };
  }
  const { i } = K.tahapKini(job), L = K.tahapDaftar(job), n = L.length;
  if (i >= n - 1) return null;
  return i === n - 2 ? (P.podKembali(job) ? null : { tipe: "pod", label: jenis === "repo" ? "Selesai + EIR" : "POD fisik diterima" }) : { tipe: "tahap", key: L[i].k, label: L[i].n + " selesai" };
}

/** Terapkan satu langkah titik pada salinan titik (aturan sama dengan fungsi server djDriver). oleh = nama pengguna yang mewakili. */
export function terapkanLangkah(titik, i, langkah, waktu, oleh) {
  const arr = Array.isArray(titik) ? titik : [], x = arr[i];
  if (!Number.isInteger(i) || !x || (x.t !== "P" && x.t !== "D")) return { galat: "Titik tidak ditemukan." };
  const k = LANGKAH.indexOf(langkah); if (k < 0) return { galat: "Langkah tidak dikenal." };
  const l = lk(x); if (l[langkah]) return { titik: arr, sama: true };
  if (k > 0 && !l[LANGKAH[k - 1]]) return { galat: "Selesaikan langkah sebelumnya dulu." };
  const baru = { ...x, langkah: { ...l, [langkah]: waktu }, oleh: { ...(x.oleh || {}), [langkah]: oleh || "" } };
  if (langkah === "selesai") baru.selesai = waktu; // dibaca juga oleh tampilan lama
  return { titik: arr.map((t, n) => (n === i ? baru : t)) };
}

// ---- Jalur tulis: objek untuk updateDoc, dihitung dari job yang BARU dibaca ulang ----
/** Langkah titik: { jalur } atau { galat } / { sama }. */
export function jalurLangkah(job, i, langkah, waktu, oleh) {
  const h = terapkanLangkah(rinci(job).titik, i, langkah, waktu, oleh);
  return h.galat || h.sama ? h : { jalur: { "rinci.titik": h.titik } };
}
/** Tahap Trailer selesai (per kunci tahap). */
export const jalurTahap = (key, waktu) => ({ [`rinci.tahap.${key}`]: waktu });
/** Tahap empty Trailer (keputusan 33): Impor = dikembalikan, Ekspor = diambil; tanggal dicatat di rinci.tahap. */
export const kunciEmpty = (job) => ({ impor: "empty", ekspor: "ambilempty" })[K.jenisKirim(job)] || null;
export function jalurEmpty(job, waktu) {
  const k = kunciEmpty(job), t = rinci(job).tahap || {};
  if (!k) return { galat: "Hanya untuk Trailer Impor atau Ekspor." };
  return t[k] || (k === "empty" ? t.mtreturn : t.ambilmt) ? { sama: true } : jalurTahap(k, waktu);
}
export const bisaEmpty = (job) => { const h = jalurEmpty(job, ""); return !h.galat && !h.sama && job.status !== "batal" && !K.selesaiKirim(job); };
/** POD fisik diterima; status ikut Selesai bila pembayaran vendor sudah beres. */
export function jalurPodFisik(job, waktu, oleh) {
  const r = rinci(job), baru = { ...job, rinci: { ...r, pod: "kembali" } }, tgl = waktu.slice(0, 10);
  return { "rinci.podFisik": { w: waktu, oleh: oleh || "" }, "rinci.pod": "kembali", "rinci.tglPod": tgl, ...(P.selesaiOtomatis(baru) && job.status !== "batal" ? { status: "selesai", tglSelesai: tgl } : {}) };
}
/** Ubah No. DO + riwayat; null bila kosong atau sama. Judul ikut agar daftar lama tetap benar. */
export function jalurNoDo(job, noBaru, oleh, waktu) {
  const r = rinci(job), baru = String(noBaru || "").trim(); if (!baru || baru === String(r.noDo || "")) return null;
  return { "rinci.noDo": baru, "rinci.noDoRiwayat": [...(r.noDoRiwayat || []), { dari: r.noDo || "", ke: baru, oleh: oleh || "", w: waktu }], judul: judulTracking(baru, job.customer) };
}
/** Batal dengan alasan wajib (min. 3 huruf); null bila alasan kurang atau sudah batal. */
export function jalurBatal(job, alasan, oleh, waktu) {
  const a = String(alasan || "").trim(); if (a.length < 3 || job.status === "batal") return null;
  return { status: "batal", "rinci.batal": { alasan: a, oleh: oleh || "", w: waktu } };
}
/** Ringkasan kendala di rinci (dibaca masalahJob); dokumen lengkap ada di subkoleksi kendala. */
export const jalurKendala = (job, id, teks, waktu, kat = "") => ({ "rinci.kendala": [...(rinci(job).kendala || []), { id, teks: String(teks).slice(0, 200), w: waktu, selesai: false, ...(kat ? { kat: String(kat).slice(0, 60) } : {}) }] }); // kat dipakai kartu Kendala per kategori di Beranda
export const jalurKendalaSelesai = (job, id) => ({ "rinci.kendala": (rinci(job).kendala || []).map((k) => (k && k.id === id ? { ...k, selesai: true } : k)) });
/** Terapkan jalur bertitik ke salinan lokal job (updateDoc di Firestore menafsirkan titik sebagai jalur). */
export function terapkanLokal(job, jalur) {
  for (const [p, v] of Object.entries(jalur)) {
    const s = p.split("."); let o = job; s.slice(0, -1).forEach((k) => { o[k] = o[k] && typeof o[k] === "object" ? { ...o[k] } : {}; o = o[k]; }); o[s[s.length - 1]] = v;
  }
  return job;
}

// ---- SLA, perhatian, filter, KPI ----
/** { sisa (jam), level 0-3 } dari rinci.sla.batas; null bila tidak ada batas atau sudah terkirim/selesai/batal. */
export function slaJob(job, now = new Date()) {
  const b = rinci(job).sla && rinci(job).sla.batas; if (!b || job.status === "batal" || K.terkirim(job) || K.selesaiKirim(job)) return null;
  const sisa = sisaJam(b, +now); return sisa == null ? null : { sisa, level: levelSla(sisa) };
}
export const lewatSla = (job, now) => { const s = slaJob(job, now); return !!s && s.sisa <= 0; };
/** Penanda perhatian [teks, kelas]: masalah, SLA mepet, rate menunggu Head. */
export function perhatian(job, now = new Date()) {
  const a = K.masalahJob(job, now).map((m) => [m, "no"]), s = slaJob(job, now), r = rinci(job);
  if (s && s.level === 1) a.push([`SLA sisa ${Math.max(1, Math.round(s.sisa))} jam`, "w"]);
  if (r.rateStatus === "tunggu" && job.status !== "batal") a.push(["Tunggu setuju Head", "w"]);
  return a;
}
const tgl = (j) => String(j.tglSelesai || rinci(j).tglSelesai || (rinci(j).batal && rinci(j).batal.w) || j.tglMasuk || j.dibuatPada || "").slice(0, 10);
/** Bulan arsip "YYYY-MM". */
export const bulanArsip = (j) => tgl(j).slice(0, 7);
/** Data daftar: aktif (di luar arsip) menurut chip + pencarian; atau arsip menurut bulan + pencarian; hasil cari arsip ikut sebagai dariArsip saat bukan mode arsip. */
export function dataKirim(jobs, { f = "semua", arsip = false, bulan = "", q = "", ambil = 30 } = {}, now = new Date()) {
  const tglNow = hariIni(), semua = jobs || [], urut = (a, b) => (perhatian(b, now).length - perhatian(a, now).length) || String(b.tglMasuk || "").localeCompare(String(a.tglMasuk || ""));
  const cari = (j) => !q || K.cocokCari(j, q), aktif = semua.filter((j) => !K.diArsip(j, tglNow)), arsipSemua = semua.filter((j) => K.diArsip(j, tglNow));
  const dasar = aktif.filter(cari), n = { semua: dasar.length, setuju: dasar.filter((j) => rinci(j).rateStatus === "tunggu" && j.status !== "batal").length };
  FILTER.slice(1).forEach(([k]) => { n[k] = dasar.filter((j) => K.statusTurunan(j, now) === k).length; });
  const bulanList = [...new Set(arsipSemua.map(bulanArsip).filter(Boolean))].sort().reverse();
  if (arsip) {
    const l = arsipSemua.filter((j) => (!bulan || bulanArsip(j) === bulan) && cari(j)).sort((a, b) => tgl(b).localeCompare(tgl(a)));
    return { l: l.slice(0, ambil), total: l.length, n, nArsip: arsipSemua.length, bulanList, dariArsip: [] };
  }
  const l = dasar.filter((j) => (f === "semua" ? true : f === "setuju" ? rinci(j).rateStatus === "tunggu" && j.status !== "batal" : K.statusTurunan(j, now) === f)).sort(urut);
  return { l: l.slice(0, ambil), total: l.length, n, nArsip: arsipSemua.length, bulanList, dariArsip: q ? arsipSemua.filter(cari).slice(0, 20) : [] };
}
/** KPI beranda: persen tepat SLA (job berjalan yang belum lewat SLA) + angka status. */
export function hitungKpi(jobs, now = new Date()) {
  const tglNow = hariIni(), a = (jobs || []).filter((j) => !K.diArsip(j, tglNow)), st = (j) => K.statusTurunan(j, now);
  const jalan = a.filter((j) => ["Berjalan", "Bermasalah"].includes(st(j))), lewat = jalan.filter((j) => lewatSla(j, now)).length;
  return { pct: jalan.length ? Math.round(((jalan.length - lewat) / jalan.length) * 100) : 100, berjalan: a.filter((j) => st(j) === "Berjalan").length, masalah: a.filter((j) => st(j) === "Bermasalah").length, selesai: a.filter((j) => st(j) === "Selesai").length, tunggu: a.filter((j) => rinci(j).rateStatus === "tunggu" && j.status !== "batal").length, lewat: jalan.filter((j) => lewatSla(j, now)) };
}
/** Tugas hari ini: job aktif (bukan arsip) yang punya langkah berikut dan rate-nya tidak menunggu Head; yang bermasalah di atas. */
export function tugasHariIni(jobs, now = new Date()) {
  const tglNow = hariIni();
  return (jobs || []).filter((j) => !K.diArsip(j, tglNow) && rinci(j).rateStatus !== "tunggu" && langkahBerikut(j)).sort((a, b) => (perhatian(b, now).length - perhatian(a, now).length) || String(a.tglMasuk || "").localeCompare(String(b.tglMasuk || "")));
}

// ---- Pesan WA ----
/** Nomor WA ke format wa.me (62...). */
export function nomorWa(no) { const d = String(no || "").replace(/\D/g, ""); return d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("62") ? d : d.length >= 8 ? "62" + d : ""; }
export const urlWa = (no, pesan) => `https://wa.me/${nomorWa(no)}?text=${encodeURIComponent(pesan)}`;
const tglWib = (ms) => new Date(ms + 7 * 36e5).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " WIB";
/** Pesan siap kirim ke driver (sapaan, DO, plat, rute, petunjuk, tautan, masa aktif). */
export function pesanDriver(job, url, berlakuSampai, nama) {
  const r = rinci(job), n = nama || r.driver || "";
  return [`Halo${n ? " " + n : ""}, tugas pengiriman ISL${r.noDo ? " " + r.noDo : ""}.`, r.plat ? `Plat: ${r.plat}` : "", ruteTeks(job) ? `Rute: ${ruteTeks(job)}` : "", "Nyalakan lokasi, lalu buka tautan ini untuk menekan tiba, mulai, selesai, dan unggah foto:", url, berlakuSampai ? `Tautan aktif sampai ${tglWib(berlakuSampai)}.` : ""].filter(Boolean).join("\n");
}
/** Pesan pantau untuk customer: tanpa tarif/vendor/nomor driver. */
export function pesanPantau(job, url) {
  const r = rinci(job);
  return [`Halo, pantau pengiriman ${job.customer || ""}${r.noDo ? " (" + r.noDo + ")" : ""} dari PT Indo Sukses Logistik lewat tautan ini:`, url].join("\n");
}
/** Masa aktif tautan sebagai teks: "aktif · sisa N jam" / "tidak aktif". */
export function infoTautan(t, now = Date.now()) {
  if (!t || !t.token) return { aktif: false, teks: "Belum dikirim" };
  if (t.aktif === false) return { aktif: false, teks: "Dicabut" };
  const sisa = Math.floor(((+t.berlakuSampai || 0) - now) / 36e5);
  return sisa > 0 ? { aktif: true, teks: `Aktif · sisa ${sisa} jam` } : { aktif: false, teks: "Tidak aktif" };
}
export const umurHari = (tglIso, now = hariIni()) => (tglIso ? Math.max(0, selisihHari(now, String(tglIso).slice(0, 10))) : 0);
