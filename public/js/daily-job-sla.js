// Target tiba (SLA) Tracking menurut zona tujuan, hari kerja Senin–Sabtu (aturan pemilik, 29 Nov 2026). Diuji tests/unit/daily-job-sla.test.mjs.
import { tambahHari } from "./daily-job-hitung.js";

/** Zona bawaan: hari kerja default dan kota yang dikenali (huruf kecil). Kota lain ditambah kepala/master di Pengaturan (sla.kota). */
export const ZONA = [
  { k: "jabodetabek", n: "Jabodetabek", hari: 1, kota: ["jakarta", "bogor", "depok", "tangerang", "tangsel", "tangerang selatan", "bekasi", "cikarang", "serpong", "bsd", "cibubur", "cileungsi", "cibinong", "citeureup", "sentul", "karawaci", "balaraja", "jabodetabek"] },
  { k: "jabar", n: "Jawa Barat", hari: 1, kota: ["bandung", "cimahi", "cirebon", "karawang", "purwakarta", "subang", "sukabumi", "cianjur", "garut", "tasikmalaya", "ciamis", "indramayu", "majalengka", "kuningan", "sumedang", "banjar", "padalarang", "cikampek", "jawa barat", "jabar"] },
  { k: "jateng", n: "Jawa Tengah", hari: 2, kota: ["semarang", "solo", "surakarta", "yogyakarta", "jogja", "magelang", "salatiga", "kudus", "pati", "demak", "jepara", "pekalongan", "tegal", "brebes", "purwokerto", "banyumas", "cilacap", "kebumen", "klaten", "boyolali", "sukoharjo", "karanganyar", "sragen", "wonogiri", "kendal", "batang", "ungaran", "temanggung", "rembang", "blora", "purbalingga", "wonosobo", "purworejo", "jawa tengah", "jateng"] },
  { k: "jatim", n: "Jawa Timur", hari: 3, kota: ["surabaya", "sidoarjo", "gresik", "malang", "pasuruan", "mojokerto", "jombang", "kediri", "blitar", "tulungagung", "madiun", "ngawi", "probolinggo", "jember", "banyuwangi", "lumajang", "bojonegoro", "tuban", "lamongan", "madura", "bangkalan", "sampang", "pamekasan", "sumenep", "nganjuk", "ponorogo", "pacitan", "magetan", "situbondo", "bondowoso", "porong", "jawa timur", "jatim"] },
  { k: "luar", n: "Luar Jawa / lainnya", hari: null, kota: [] },
];
const bersih = (s) => String(s || "").toLowerCase().replace(/\b(kota|kab\.?|kabupaten)\b/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const ada = (teks, kota) => !!kota && new RegExp("(^| )" + kota.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "( |$)").test(teks);
/** Kota tambahan dari pengaturan: "a, b; c" per zona. */
const tambahan = (sla, k) => String((((sla || {}).kota) || {})[k] || "").split(/[,;\n]/).map(bersih).filter(Boolean);
/** Zona tujuan dari teks kota: kota tambahan di pengaturan dulu, lalu daftar bawaan; "luar" bila tidak dikenali. */
export function zonaKota(teks, sla) {
  const t = bersih(teks); if (!t) return "";
  for (const z of ZONA.slice(0, 4)) if (tambahan(sla, z.k).some((x) => ada(t, x))) return z.k;
  for (const z of ZONA.slice(0, 4)) if (z.kota.some((x) => ada(t, x))) return z.k;
  return "luar";
}
/** Hari kerja SLA zona: pengaturan kelompok bila ada, kalau tidak bawaan; null = tanpa target otomatis. */
export function hariSla(sla, k) {
  const h = (((sla || {}).hari) || {})[k]; if (h === null) return null;
  if (h !== undefined && h !== "") return Math.max(0, Math.round(+h) || 0) || null;
  return (ZONA.find((z) => z.k === k) || {}).hari ?? null;
}
/** Tambah n hari kerja (Senin–Sabtu; Minggu dilewati) dari tanggal YYYY-MM-DD. */
export function tambahHariKerja(tgl, n) {
  let t = tgl, sisa = n;
  while (sisa > 0) { t = tambahHari(t, 1); if (new Date(t + "T00:00:00Z").getUTCDay() !== 0) sisa--; }
  return t;
}
/** Target tiba untuk tujuan dan tanggal kirim: { tgl, zona, hari }, atau null bila zona tanpa SLA atau data kurang. */
export function targetTiba(tujuan, tglKirim, sla) {
  if (!tglKirim) return null; const zona = zonaKota(tujuan, sla), hari = zona ? hariSla(sla, zona) : null;
  return hari ? { tgl: tambahHariKerja(tglKirim, hari), zona, hari } : null;
}

// Batas SLA dalam jam dan eskalasi L1/L2/L3 (keputusan 15 dan 29 Des 2026). Waktu WIB (UTC+7), Minggu dilewati.
const WIB = 7 * 36e5, JAM = 36e5;
const ms = (t) => (typeof t === "number" ? t : t instanceof Date ? +t : /(Z|[+-]\d\d:?\d\d)$/.test(String(t)) ? Date.parse(t) : Date.parse(String(t) + (String(t).length <= 10 ? "T00:00" : "") + "+07:00"));
/** Batas SLA (ms epoch): jamSla jam dihitung dari mulai (Date, ms, atau ISO; tanpa zona = WIB). jamKerja = {dari, sampai} jam hitung per hari kerja; kosong = 24 jam sehari. Null bila masukan tidak valid. */
export function batasJam(mulai, jamSla, jamKerja) {
  let t = ms(mulai), sisa = +jamSla * JAM; if (!Number.isFinite(t) || !Number.isFinite(sisa) || sisa < 0) return null;
  const a = jamKerja && jamKerja.dari != null ? +jamKerja.dari : 0, b = jamKerja && jamKerja.sampai != null ? +jamKerja.sampai : 24; if (!(b > a)) return null;
  for (let n = 0; n < 800 && sisa > 0; n++) {
    const w = t + WIB, awal = Math.floor(w / 864e5) * 864e5 - WIB, lo = awal + a * JAM, hi = awal + b * JAM;
    if (new Date(w).getUTCDay() === 0 || t >= hi) { t = awal + 864e5; continue; }
    if (t < lo) t = lo;
    const pakai = Math.min(sisa, hi - t); t += pakai; sisa -= pakai;
    if (sisa > 0) t = awal + 864e5;
  }
  return t;
}
/** Sisa jam menuju batas (negatif = lewat). */
export const sisaJam = (batas, sekarang = Date.now()) => (batas == null ? null : (ms(batas) - ms(sekarang)) / JAM);
/** Level eskalasi: 0 aman, 1 sisa <= 4 jam (pop-up + notif), 2 lewat SLA (email Head), 3 lewat SLA + 1 hari kerja (email Master + Admin). jamHari = panjang 1 hari kerja. */
export const levelSla = (sisa, jamHari = 24) => (sisa == null || !Number.isFinite(+sisa) ? 0 : sisa <= -jamHari ? 3 : sisa <= 0 ? 2 : sisa <= 4 ? 1 : 0);
