// Pencocokan teks kota/lokasi ke kab/kota (data/wilayah-kabkota.json). Satu normalisasi untuk Master Rute, rekomendasi harga, dan form tambah tarif.
export const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export const tipeNama = (n) => (/^kota\b/i.test(n) ? "kota" : /^kab/i.test(n) ? "kab" : "");
export const normWilayah = (n) => norm(String(n).replace(/^(kabupaten|kab\.?|kota administrasi|kota adm\.?|kota)\s+/i, ""));
// PORT PERSIS dari normKota/cariKode di functions/master-rute-vendor.js (kunci mr_peta_kota dipakai bersama server, Tarif vendor, dan rekomendasi). Ubah keduanya bersamaan; dijaga tests/asap/uji-cocok-kota.js.
const SINGKAT = { jkt: "jakarta", jaksel: "jakarta selatan", jakut: "jakarta utara", jakbar: "jakarta barat", jaktim: "jakarta timur", jakpus: "jakarta pusat", sby: "surabaya", bdg: "bandung", smg: "semarang", tgr: "tangerang", tng: "tangerang", tangsel: "tangerang selatan", bks: "bekasi", bgr: "bogor", dpk: "depok", yk: "yogyakarta", jogja: "yogyakarta", jogjakarta: "yogyakarta", mks: "makassar", mdn: "medan", plg: "palembang", bjm: "banjarmasin", bpp: "balikpapan", pkb: "pekanbaru", sda: "sidoarjo", krw: "karawang" };
export function normKota(t) {
  const kata = String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => (w === "kabupaten" || w === "kab" ? "kab" : SINGKAT[w] || w));
  return kata.join(" ").split(" ").filter((w) => w !== "administrasi" && w !== "adm" && w !== "kotamadya").join("-");
}
const tanpaJenis = (n) => n.split("-").filter((w) => w !== "kota" && w !== "kab").join("-");
const jenisDari = (n) => (n.split("-").includes("kab") ? "kab" : n.split("-").includes("kota") ? "kota" : "");
const berisi = (besar, kecil) => !!kecil && `-${besar}-`.includes(`-${kecil}-`);
export const indeksKota = (wil) => ({ wil: wil || [], daftar: (wil || []).map((w) => { const n = normKota(w.nama); return { kode: w.kode, n: tanpaJenis(n), jenis: jenisDari(n) }; }) });
// teks -> kode kab/kota atau null. peta = Map kunciNorm -> kode (mr_peta_kota). Urutan: peta, nama persis (jenis membantu), lalu "mengandung" yang tunggal.
export function kodeKota(teks, idx, peta) {
  const kunci = normKota(teks); if (!kunci) return null;
  const p = peta && (peta.get ? peta.get(kunci) : peta[kunci]); if (p) return p;
  const daftar = idx.daftar, n = tanpaJenis(kunci), jenis = jenisDari(kunci); if (!n) return null;
  let cocok = daftar.filter((w) => w.n === n); if (cocok.length > 1 && jenis) cocok = cocok.filter((w) => w.jenis === jenis);
  if (cocok.length === 1) return cocok[0].kode; if (cocok.length > 1) return null;
  cocok = daftar.filter((w) => berisi(w.n, n)); if (cocok.length === 1) return cocok[0].kode; if (cocok.length > 1) return null;
  cocok = daftar.filter((w) => berisi(n, w.n)); return cocok.length === 1 ? cocok[0].kode : null;
}
const jarak = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r * Math.cos((a + c) / 2 * r); return Math.sqrt(x * x + y * y) * 6371; };
// titik (lat,lng) -> kab/kota terdekat (pusat wilayah) dalam batas km; untuk menjadikan Lokasi asal sebuah kab/kota
export function kodeTerdekat(lat, lng, idx, batasKm = 40) {
  let best = null, d0 = Infinity; idx.wil.forEach((w) => { if (w.lat == null) return; const d = jarak(lat, lng, w.lat, w.lng); if (d < d0) { d0 = d; best = w; } });
  return best && d0 <= batasKm ? best.kode : null;
}
