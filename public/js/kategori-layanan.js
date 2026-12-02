// Kategori layanan baku per lini: saran dari nama layanan vendor, usulan awal, dan matriks perbandingan vendor. Murni, tanpa DOM/Firebase.

const UKURAN = /\b(20|40|45)\s*(ft|feet|')?\b|\bhc\b|\bhq\b|\bhigh cube\b/g;
const FRASA = [[/\blift (on|off)( (and|dan|&) lift (on|off))?\b/g, "lolo"], [/\bmt\b/g, "empty"]];
const KATA = { penuh: "full", kosong: "empty", penumpukan: "storage", penyimpanan: "storage", simpan: "storage", washing: "wash", cuci: "wash", pencucian: "wash", perbaikan: "repair", reparasi: "repair" };
const BUANG = new Set(["container", "kontainer", "cont", "dan", "and", "per", "biaya"]);

// Nama layanan -> kata inti terurut (urutan kata dan ukuran tidak berpengaruh).
export function normalisasiNama(nama) {
  let s = String(nama || "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ");
  s = s.replace(UKURAN, " ");
  FRASA.forEach(([p, g]) => (s = s.replace(p, g)));
  const t = s.replace(/'/g, " ").split(/\s+/).filter(Boolean).map((k) => KATA[k] || k).filter((k) => !BUANG.has(k));
  return [...new Set(t)].sort().join(" ");
}

function jaroWinkler(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const jarak = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1), ma = [], mb = [];
  let m = 0;
  for (let i = 0; i < a.length; i++) for (let j = Math.max(0, i - jarak); j < Math.min(b.length, i + jarak + 1); j++) if (!mb[j] && a[i] === b[j]) { ma[i] = mb[j] = true; m++; break; }
  if (!m) return 0;
  let k = 0, tukar = 0;
  for (let i = 0; i < a.length; i++) if (ma[i]) { while (!mb[k]) k++; if (a[i] !== b[k++]) tukar++; }
  const j = (m / a.length + m / b.length + (m - tukar / 2) / m) / 3;
  let p = 0;
  while (p < 4 && a[p] === b[p]) p++;
  return j + p * 0.1 * (1 - j);
}

// Kemiripan 0..1 antar dua nama layanan (sudah dinormalisasi di dalam).
export function skorMirip(x, y) {
  const a = normalisasiNama(x), b = normalisasiNama(y);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = new Set(a.split(" ")), B = new Set(b.split(" "));
  const jaccard = [...A].filter((k) => B.has(k)).length / new Set([...A, ...B]).size;
  return 0.6 * jaccard + 0.4 * jaroWinkler(a, b);
}

export const AMBANG_SARAN = 0.6;
// Kategori lini yang paling mirip dengan nama layanan, atau null bila tak ada yang >= ambang.
export function saranKategori(namaLayanan, kategoriLini, ambang = AMBANG_SARAN) {
  let terbaik = null, skor = 0;
  (kategoriLini || []).forEach((k) => { const s = skorMirip(namaLayanan, k.nama); if (s > skor) { skor = s; terbaik = k; } });
  return terbaik && skor >= ambang ? terbaik : null;
}

const bersihUkuran = (n) => String(n || "").replace(UKURAN, " ").replace(/\s+/g, " ").trim();

// Kelompokkan nama layanan yang mirip jadi usulan kategori: [{nama, anggota: [tarif]}], terbanyak dulu.
export function usulanKategoriAwal(tarifLini, ambang = 0.75) {
  const klaster = [];
  (tarifLini || []).forEach((t) => {
    const nama = t.layananNama || t.layanan || "";
    if (!normalisasiNama(nama)) return;
    const k = klaster.find((c) => skorMirip(c.acuan, nama) >= ambang);
    if (k) { k.anggota.push(t); k.hitung[nama] = (k.hitung[nama] || 0) + 1; }
    else klaster.push({ acuan: nama, anggota: [t], hitung: { [nama]: 1 } });
  });
  return klaster.map((c) => {
    const populer = Object.entries(c.hitung).sort((x, y) => y[1] - x[1])[0][0];
    return { nama: bersihUkuran(populer) || populer, anggota: c.anggota };
  }).sort((a, b) => b.anggota.length - a.anggota.length || a.nama.localeCompare(b.nama, "id"));
}

// ID kategori dari nama, unik terhadap daftar yang sudah ada.
export function buatIdKategori(nama, ada = []) {
  const dasar = String(nama || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "kategori";
  const pakai = new Set(ada.map((k) => k.id));
  let id = dasar, n = 2;
  while (pakai.has(id)) id = `${dasar}_${n++}`;
  return id;
}

// Matriks: baris = kategori + dimensi + satuan (+ tujuan untuk lini rute), kolom = vendor.
// nilai(t) -> angka yang dibandingkan (null = tidak ada); tarif tanpa kategori masuk bagian terpisah.
// kunciDari(t): kunci baris (bawaan: kategori + dimensi + satuan + tujuan); master-rate.js memakai kunci harga jual standar supaya Bandingkan dan Harga jual standar sepakat.
export function bangunMatriks(tarif, { kategori = [], rute = false, nilai, teksDim = () => "", kunciDari = null }) {
  const nama = new Map(kategori.map((k) => [k.id, k.nama]));
  const baris = new Map(), tanpa = [], vendor = [];
  tarif.forEach((t) => {
    if (!vendor.includes(t.vendorId)) vendor.push(t.vendorId);
    if (!t.kategoriId || !nama.has(t.kategoriId)) return tanpa.push(t);
    const dim = teksDim(t.dimensi || {}), tujuan = rute ? String((t.dimensi || {}).tujuan || "") : "";
    const kunci = kunciDari ? kunciDari(t) : [t.kategoriId, dim, t.satuanKode, tujuan].join("|");
    if (!baris.has(kunci)) baris.set(kunci, { kunci, kategoriId: t.kategoriId, kategori: nama.get(t.kategoriId), dim, satuanKode: t.satuanKode, tujuan, sel: {} });
    (baris.get(kunci).sel[t.vendorId] ||= []).push(t);
  });
  const urut = new Map(kategori.map((k, i) => [k.id, i]));
  const hasil = [...baris.values()].sort((a, b) => urut.get(a.kategoriId) - urut.get(b.kategoriId) || a.dim.localeCompare(b.dim, "id", { numeric: true }) || a.tujuan.localeCompare(b.tujuan, "id")).map((b) => {
    const harga = {};
    Object.entries(b.sel).forEach(([v, ts]) => { const n = ts.map(nilai).filter((x) => typeof x === "number"); if (n.length) harga[v] = Math.min(...n); });
    const isi = Object.values(harga), min = isi.length ? Math.min(...isi) : null, maks = isi.length ? Math.max(...isi) : null;
    return { ...b, harga, min, termurah: isi.length > 1 ? Object.keys(harga).filter((v) => harga[v] === min) : [], selisih: isi.length > 1 && min > 0 ? Math.round(((maks - min) / min) * 100) : null };
  });
  return { baris: hasil, tanpaKategori: tanpa, vendor: vendor.filter((v) => hasil.some((b) => b.sel[v])) };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// <option> untuk select kategori lini (pilihan pertama = belum berkategori).
export const opsiKategoriHtml = (kategori, terpilih = "") => `<option value="">Belum berkategori</option>${(kategori || []).map((k) => `<option value="${esc(k.id)}" ${k.id === terpilih ? "selected" : ""}>${esc(k.nama)}</option>`).join("")}`;
