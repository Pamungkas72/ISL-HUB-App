// Pencocokan teks kota/lokasi ke kab/kota (data/wilayah-kabkota.json). Satu normalisasi untuk Master Rute, rekomendasi harga, dan form tambah tarif.
export const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export const tipeNama = (n) => (/^kota\b/i.test(n) ? "kota" : /^kab/i.test(n) ? "kab" : "");
export const normWilayah = (n) => norm(String(n).replace(/^(kabupaten|kab\.?|kota administrasi|kota adm\.?|kota)\s+/i, ""));
// indeks nama-ternormalisasi -> daftar kab/kota
export function indeksKota(wil) { const m = new Map(); (wil || []).forEach((w) => { const n = normWilayah(w.nama); (m.get(n) || m.set(n, []).get(n)).push(w); }); return { m, wil: wil || [] }; }
// teks -> kode kab/kota. peta = Map teksNorm -> kode (mr_peta_kota). Ambigu tanpa "Kab./Kota" -> null (tidak menebak).
export function kodeKota(teks, idx, peta) {
  const t = String(teks ?? "").trim(); if (!t) return null;
  const p = peta && peta.get(norm(t)); if (p) return p;
  const L = (idx.m.get(normWilayah(t)) || []), tp = tipeNama(t), c = tp ? L.filter((w) => tipeNama(w.nama) === tp) : L;
  return c.length === 1 ? c[0].kode : null;
}
const jarak = (a, b, c, d) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r * Math.cos((a + c) / 2 * r); return Math.sqrt(x * x + y * y) * 6371; };
// titik (lat,lng) -> kab/kota terdekat (pusat wilayah) dalam batas km; untuk menjadikan Lokasi asal sebuah kab/kota
export function kodeTerdekat(lat, lng, idx, batasKm = 40) {
  let best = null, d0 = Infinity; idx.wil.forEach((w) => { if (w.lat == null) return; const d = jarak(lat, lng, w.lat, w.lng); if (d < d0) { d0 = d; best = w; } });
  return best && d0 <= batasKm ? best.kode : null;
}
