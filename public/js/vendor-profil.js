// Ringkasan profil vendor: daftar bawaan, peta pulau→provinsi, dan pencocokan pencarian berbobot.
export const KEAHLIAN = ["Trucking", "Container (FCL/LCL)", "Depo Container", "Gudang Dry", "Cold Chain (Chiller/Frozen)", "Open Yard", "Customs Clearance", "Freight Forwarding", "Proyek/Heavy Cargo", "Distribusi Last-mile", "Sewa Alat Berat"];
export const PULAU = {
  "Sumatera": ["Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi", "Bengkulu", "Sumatera Selatan", "Kepulauan Bangka Belitung", "Lampung"],
  "Jawa": ["Banten", "DKI Jakarta", "Jawa Barat", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur"],
  "Kalimantan": ["Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara"],
  "Sulawesi": ["Sulawesi Utara", "Sulawesi Tengah", "Sulawesi Selatan", "Sulawesi Tenggara", "Sulawesi Barat", "Gorontalo"],
  "Bali & Nusa Tenggara": ["Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur"],
  "Maluku": ["Maluku", "Maluku Utara"],
  "Papua": ["Papua", "Papua Barat", "Papua Barat Daya", "Papua Selatan", "Papua Tengah", "Papua Pegunungan"],
};
export const SARAN_WILAYAH = [...Object.keys(PULAU), ...Object.values(PULAU).flat()];
export const MAKS_RINGKASAN = 160;

export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// pulau ↔ provinsi saling mewakili: tag "Aceh" ikut cocok untuk kueri "Sumatera" dan sebaliknya
function perluasTag(tag) {
  const n = norm(tag), hasil = [n];
  for (const [p, prov] of Object.entries(PULAU)) {
    if (norm(p) === n) prov.forEach((x) => hasil.push(norm(x)));
    else if (prov.some((x) => norm(x) === n)) hasil.push(norm(p));
  }
  return hasil;
}
const BOBOT = { tag: 4, ringkasan: 3, nama: 2, lain: 1 };

// Teks tarif per vendor (rute/lokasi/layanan), dibangun sekali per render.
export function teksTarifVendor(tarif, teksTarif) {
  const m = {};
  tarif.forEach((t) => { (m[t.vendorId] = m[t.vendorId] || []).push(norm(teksTarif(t))); });
  return m;
}

// Mengembalikan null bila ada kata kueri yang tak cocok; selain itu {skor, label}.
export function cocokVendor(v, q, { namaLini, namaVendor, tarifTeks = [], teksNama = "" }) {
  const kata = norm(q).split(/\s+/).filter(Boolean);
  if (!kata.length) return { skor: 0, label: "" };
  const tag = [...(v.keahlian || []), ...(v.wilayah || [])].map((t) => ({ t, x: perluasTag(t) }));
  const ring = norm(v.ringkasan), nama = norm(`${namaVendor(v.id)} ${teksNama}`);
  const lini = (v.liniBisnis || []).map((l) => ({ t: namaLini(l), n: norm(namaLini(l)) }));
  const alamat = norm(`${v.alamatKantor || ""} ${v.alamatTagih || ""}`), tarif = tarifTeks.join(" ");
  let skor = 0; const label = [];
  for (const k of kata) {
    const cands = [];
    tag.filter((o) => o.x.some((s) => s.includes(k))).forEach((o) => cands.push([BOBOT.tag, o.t]));
    if (ring.includes(k)) cands.push([BOBOT.ringkasan, "ringkasan"]);
    if (nama.includes(k)) cands.push([BOBOT.nama, ""]);
    lini.filter((o) => o.n.includes(k)).forEach((o) => cands.push([BOBOT.lain, o.t]));
    if (alamat.includes(k)) cands.push([BOBOT.lain, "alamat kantor"]);
    if (tarif.includes(k)) cands.push([BOBOT.lain, `rute tarif ${k.charAt(0).toUpperCase() + k.slice(1)}`]);
    if (!cands.length) return null;
    cands.sort((a, b) => b[0] - a[0]);
    skor += cands[0][0];
    const l = cands[0][1]; if (l && !label.includes(l)) label.push(l);
  }
  return { skor, label: label.join(" · ") };
}
