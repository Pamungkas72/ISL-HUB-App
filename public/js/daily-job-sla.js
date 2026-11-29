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
