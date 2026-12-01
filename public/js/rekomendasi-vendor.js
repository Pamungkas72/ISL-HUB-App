// Rekomendasi vendor untuk satu layanan di quotation. Murni (tanpa DOM/Firebase); skor 0-100 dari tarif Master Rate.
import { saranKategori, skorMirip, normalisasiNama } from "./kategori-layanan.js";
import { norm, PULAU } from "./vendor-profil.js";
import { berlakuSampai } from "./pengingat.js";

export const BOBOT = { layanan: 35, wilayah: 20, harga: 25, profil: 10, berlaku: 10 };
export const MIN_LAYANAN = 0.5; // di bawah ini tarif dianggap bukan layanan yang sama
const MAKS = 3, SKOR_BERLAKU = { ok: 1, segera: 0.7, kedaluwarsa: 0 };

const kata = (s) => norm(s).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
const nilaiHarga = (t) => [t.modal, t.hargaMin, t.hargaJualSaran].map(Number).find((n) => n > 0) ?? null;
const teksLokasi = (t) => [String(t.lokasiId || "").replace(/_/g, " "), ...Object.values(t.dimensi || {})].join(" ");
// pulau dan provinsi saling mewakili: "Jakarta" cocok dengan wilayah "Jawa" dan sebaliknya
const wilayahVendor = (v) => (v.wilayah || []).flatMap((w) => { const n = norm(w), pulau = Object.entries(PULAU).find(([p, pr]) => norm(p) === n || pr.some((x) => norm(x) === n)); return pulau ? [n, norm(pulau[0]), ...pulau[1].map(norm)] : [n]; }).join(" | ");

// Kelengkapan sederhana 0..1: kontak PIC, dokumen legalitas, wilayah, keahlian.
export function profilVendor(v) {
  const ada = [(v.pic || []).some((p) => p.telepon || p.email), (v.legalitas || []).some((l) => l.file), (v.wilayah || []).length > 0, (v.keahlian || []).length > 0];
  return ada.filter(Boolean).length / ada.length;
}

function skorLayanan(t, { item, kategoriId }) {
  if (kategoriId && t.kategoriId) return t.kategoriId === kategoriId ? 1 : 0;
  return skorMirip(item, t.layananNama || t.layanan);
}

// 0..1; netral (0.5) bila pengguna belum menyebut lokasi/rute di luar nama layanan.
function skorWilayah(t, v, q, item) {
  const nama = new Set(kata(`${t.layananNama || t.layanan} ${normalisasiNama(item)}`)), kt = kata(q).filter((k) => !nama.has(k) && !/^\d+(ft|feet)?$/.test(k));
  if (!kt.length) return 0.5;
  const tarif = norm(teksLokasi(t)), wil = wilayahVendor(v);
  return kt.map((k) => (tarif.includes(k) ? 1 : wil.includes(k) ? 0.6 : 0)).reduce((a, b) => a + b, 0) / kt.length;
}

/** Hingga 3 vendor terbaik: [{vendorId, nama, skor, tarif, modal, jual, terbaik, termurah, selisihPct, alasan, kedaluwarsa}]. */
export function rekomendasiVendor({ tarif = [], vendor = [], lini, item, lokasiAtauRute = "", kategori = [] }, { sekarang } = {}) {
  if (!String(item || "").trim()) return [];
  const kategoriId = (saranKategori(item, kategori) || {}).id || null, vm = new Map(vendor.map((v) => [v.id, v]));
  const per = new Map(); // vendorId -> kandidat terbaik
  tarif.forEach((t) => {
    const v = vm.get(t.vendorId);
    if (!v || v.aktif === false || v.id === "internal" || t.aktif === false || (lini && t.liniBisnisId !== lini)) return;
    const ly = skorLayanan(t, { item, kategoriId }); if (ly < MIN_LAYANAN) return;
    const nilai = nilaiHarga(t), ukuran = Object.values(t.dimensi || {}).some((d) => d && norm(item).includes(norm(d))) ? 0.05 : 0;
    const c = { t, v, ly, rank: ly + ukuran, nilai };
    const lama = per.get(v.id);
    if (!lama || c.rank > lama.rank || (c.rank === lama.rank && nilai != null && (lama.nilai == null || nilai < lama.nilai))) per.set(v.id, c);
  });
  const daftar = [...per.values()]; if (!daftar.length) return [];
  const harga = daftar.map((c) => c.nilai).filter((n) => n != null), min = harga.length ? Math.min(...harga) : null;
  const hasil = daftar.map(({ t, v, ly, nilai }) => {
    const wl = skorWilayah(t, v, lokasiAtauRute, item), hg = nilai != null && min ? min / nilai : 0.5, pf = profilVendor(v), bm = berlakuSampai(t, v, { sekarang }), bk = SKOR_BERLAKU[bm.status] ?? 1;
    const skor = Math.round(ly * BOBOT.layanan + wl * BOBOT.wilayah + hg * BOBOT.harga + pf * BOBOT.profil + bk * BOBOT.berlaku);
    const alasan = [`Layanan ${Math.round(ly * 100)}% cocok`, lokasiAtauRute.trim() ? `wilayah ${Math.round(wl * 100)}%` : null, nilai != null ? `harga ${Math.round(hg * 100)}% dari termurah` : null, `profil ${Math.round(pf * 100)}% lengkap`, bm.status === "kedaluwarsa" ? "tarif kedaluwarsa" : bm.status === "segera" ? `tarif habis ${bm.sisa} hari lagi` : null].filter(Boolean).join(" · ");
    return { vendorId: v.id, nama: v.nama || v.namaLengkap || v.id, skor, tarif: t, nilai, modal: t.modal ?? null, jual: t.hargaJualSaran ?? t.hargaMin ?? null, alasan, kedaluwarsa: bm.status === "kedaluwarsa" };
  }).sort((a, b) => b.skor - a.skor || (a.nilai ?? Infinity) - (b.nilai ?? Infinity)).slice(0, MAKS);
  const mn = Math.min(...hasil.map((h) => h.nilai ?? Infinity));
  return hasil.map((h, i) => ({ ...h, terbaik: i === 0, termurah: isFinite(mn) && h.nilai === mn, selisihPct: isFinite(mn) && h.nilai != null && mn > 0 ? Math.round(((h.nilai - mn) / mn) * 100) : null }));
}
