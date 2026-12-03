// Rekomendasi harga jual = TERTINGGI dari Master Rute, Master Rate, dan Aktual vendor. Kesepakatan: docs/kesepakatan/tarif-vendor.md (poin 9).
// Logika murni (tanpa DOM); pemuat data aktual hanya untuk master/admin (mr_tarif_vendor dan mr_peta_kota dibatasi aturan Firestore).
import { norm } from "./cocok-kota.js";

const rp = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
export const LINI_UNIT = { bv: ["distribusi_kecil"], cde: ["distribusi_kecil"], cdd: ["distribusi_kecil"], fu: ["distribusi_kecil"], tr: ["distribusi_kecil", "trucking_trailer"], te: ["trucking_trailer"], tt: ["trucking_trailer"] };
export const LINI_REKOMENDASI = ["distribusi_kecil", "trucking_trailer"];
export const AKTUAL_BULAN = 12;

// teks bebas (nama layanan, kendaraan, ukuran) -> tipe unit, atau null bila tidak terbaca
export function unitDariTeks(teks) {
  const t = ` ${norm(teks)} `;
  if (/ (blind van|bv) /.test(t)) return "bv"; if (/ cde /.test(t)) return "cde"; if (/ cdd /.test(t)) return "cdd"; if (/ (fuso|fu) /.test(t)) return "fu";
  if (/ trailer tronton | tronton trailer /.test(t)) return "tt"; if (/ engkel /.test(t)) return "te";
  if (/ 20( ?ft| ?feet)? /.test(t)) return "te"; if (/ 40( ?ft| ?feet)? /.test(t)) return "tt";
  return / tronton /.test(t) ? "tr" : null;
}
export const unitDariTarif = (t) => { const d = t.dimensi || {}; for (const s of [d.kendaraan, d.ukuran, t.layananNama, t.layanan]) { const u = unitDariTeks(s); if (u) return u; } return null; };

// (c) cost aktual tertinggi 12 bulan terakhir x markup; cocokRec(rec) memutuskan asal dan tujuan cocok
export function kandidatAktual({ recs, cocokRec, unit, markup, hari = new Date() }) {
  const sejak = new Date(hari); sejak.setMonth(sejak.getMonth() - AKTUAL_BULAN); const batas = sejak.toISOString().slice(0, 10);
  // pencilan belum dicek (kemungkinan salah ketik) tidak ikut rekomendasi; kenaikan biasa langsung dipakai (keputusan pemilik 3 Des)
  const L = (recs || []).filter((r) => r && r.status !== "dikecualikan" && !(r.status === "perlu-cek" && r.pencilan) && r.unit === unit && Number(r.cost) > 0 && String(r.tgl || "") >= batas && cocokRec(r));
  if (!L.length) return null;
  const cost = Math.max(...L.map((r) => Number(r.cost)));
  return { v: window.ISLHargaStandar.bulat(cost * (1 + markup / 100)), ket: `cost tertinggi 12 bulan ${rp(cost)} × markup ${markup}%`, cost };
}

// (b) harga standar bila ada (menang atas otomatis), selain itu modal tertinggi x markup lini. ekstra = [{modal, lini}] (modal yang sedang diisi di form).
export function kandidatRate({ tarif, unit, cocokTarif, markupLini, standarDari, berlaku, ekstra = [] }) {
  const H = window.ISLHargaStandar, ok = (tarif || []).filter((t) => t.aktif !== false && (t.mataUang || "IDR") === "IDR" && (LINI_UNIT[unit] || []).includes(t.liniBisnisId) && unitDariTarif(t) === unit && (!berlaku || berlaku(t)) && cocokTarif(t));
  const std = Math.max(0, ...ok.map((t) => standarDari(t) || 0));
  if (std > 0) return { v: std, ket: "harga standar Master Rate" };
  let b = null; const hit = (modal, lini) => { if (!(Number(modal) > 0)) return; const mk = markupLini(lini), v = H.bulat(Number(modal) * (1 + mk / 100)); if (!b || v > b.v) b = { v, ket: `modal tertinggi quotation vendor ${rp(modal)} × markup ${mk}%`, modal: Number(modal) }; };
  ok.forEach((t) => hit(H.dasar(t, true), t.liniBisnisId)); ekstra.forEach((x) => hit(x.modal, x.lini));
  return b;
}

// gabungkan tiga kandidat; seri dimenangkan urutan Master Rute, Master Rate, Aktual vendor
export function gabung({ rute, manual = false, rate = null, aktual = null }) {
  const A = rute ? { ...rute, n: manual ? "Manual" : "Master Rute", manual } : null, B = rate ? { ...rate, n: "Master Rate" } : null, C = aktual ? { ...aktual, n: "Aktual vendor" } : null;
  const L = [A, B, C].filter(Boolean); if (!L.length) return null;
  const win = L.reduce((x, y) => (y.v > x.v ? y : x));
  return { A, B, C, win, jual: win.v };
}
export const judulKandidat = (r) => [["Master Rute", r.A], ["Master Rate", r.B], ["Aktual vendor", r.C]].map(([n, x]) => `${x && x.manual ? "Manual" : n}: ${x ? rp(x.v) : "—"}${x === r.win ? " (dipakai)" : ""}`).join("\n");

// pemuat (master/admin saja); gagal baca = { gagal: true } supaya penulisan mr_harga_jual dilewati (jangan menyimpan harga tanpa kandidat Aktual)
export async function muatAktual() {
  try {
    const [{ db }, { collection, getDocs }] = await Promise.all([import("./firebase-config.js"), import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js")]);
    const baca = async (k) => { const s = await getDocs(collection(db, k)), h = []; s.forEach((d) => h.push({ id: d.id, ...d.data() })); return h; };
    const [recs, pk] = await Promise.all([baca("mr_tarif_vendor"), baca("mr_peta_kota")]);
    return { recs, peta: new Map(pk.filter((x) => x.kode).map((x) => [x.id, x.kode])) };
  } catch (err) { return { recs: [], peta: new Map(), gagal: true }; }
}
