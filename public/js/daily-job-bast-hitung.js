// Logika murni BAST dan inspeksi unit (tanpa DOM, tanpa Firebase): jenis unit, denah ban, daftar item bawaan, ringkasan, validasi terbit, dan (de)serialisasi dokumen dj_dok.
// Acuan: docs/kesepakatan/tracking-inspeksi-bast.md dan prototipe docs/kesepakatan/prototipe/bast-ba-sj.html. Tampilan: daily-job-bast.js; PDF: daily-job-bast-pdf.js.

/** Tipe unit: nama dan baris ban [label, jumlah kiri, jumlah kanan]. */
export const UN = {
  van: { n: "Blind Van", rows: [["Depan", 1, 1], ["Penggerak", 1, 1], ["Serep", 0, 1]] },
  cde: { n: "CDE", rows: [["Depan", 1, 1], ["Penggerak", 1, 1], ["Serep", 0, 1]] },
  cdd: { n: "CDD", rows: [["Depan", 1, 1], ["Penggerak · ban dobel", 2, 2], ["Serep", 0, 1]] },
  fuso: { n: "Fuso", rows: [["Depan", 1, 1], ["Penggerak · ban dobel", 2, 2], ["Serep", 0, 1]] },
  tronton: { n: "Tronton", rows: [["Depan", 1, 1], ["Penggerak 1 · ban dobel", 2, 2], ["Penggerak 2 · ban dobel", 2, 2], ["Serep", 0, 1]] },
  head: { n: "Head Trailer", rows: [["Depan", 1, 1], ["Penggerak 1 · ban dobel", 2, 2], ["Penggerak 2 · ban dobel", 2, 2], ["Serep", 0, 1]] },
};
export const nT = (u) => (UN[u] || UN.cdd).rows.reduce((a, r) => a + r[1] + r[2], 0);
export const JENIS = ["Serah unit", "Terima kembali unit", "Inspeksi terjadwal"];
export const JUDUL_DOK = { "Serah unit": "BERITA ACARA SERAH TERIMA UNIT", "Terima kembali unit": "BERITA ACARA PENGEMBALIAN UNIT", "Inspeksi terjadwal": "LAPORAN INSPEKSI UNIT" };
export const PIHAK = ["Driver", "Pengurus driver", "Manajemen penyewa", "Customer", "Lainnya"];
export const BBM = ["Penuh", "3/4", "1/2", "1/4", "Hampir habis"];
export const SISI = [["depan", "Depan"], ["kanan", "Kanan"], ["belakang", "Belakang"], ["kiri", "Kiri"]];
export const JENIS_TEMUAN = ["Rusak", "Kurang / hilang", "Kotor", "Lainnya"];
export const UMUM = "Umum / lainnya";
export const BATAS_BAN = 30; // di bawah ini ditandai merah dan masuk temuan

export const idBaru = (p = "x") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** Kunci tipe unit dari nama jenis armada di dj_armada ("Head Trailer", "CDD", dst.); "" bila tidak dikenal. */
export const unitDariNama = (nama) => Object.keys(UN).find((k) => UN[k].n.toLowerCase() === String(nama || "").trim().toLowerCase()) || "";
export const normNopol = (s) => String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
const kunciNopol = (s) => normNopol(s).replace(/\s/g, "");
export const cariArmada = (daftar, np) => { const k = kunciNopol(np); return k ? (daftar || []).find((a) => kunciNopol(a.plat) === k) || null : null; };

/** Daftar area dan item bawaan per tipe unit (keputusan pemilik 7 Des 2026). */
export const templateArea = (u) => [
  { n: "Eksterior", items: ["Lampu depan kiri/kanan", "Lampu sein & rem", "Kaca spion", "Bumper depan", "Wiper & kaca depan", ...(u === "head" ? ["Fifth wheel (piring)", "Selang angin & kabel trailer"] : u === "van" ? ["Boks & pintu belakang", "Kunci pintu boks"] : ["Bak / boks muatan", "Pintu bak & kunci"])] },
  { n: "Kabin & dokumen", items: ["STNK asli", "Buku KIR berlaku", "Klakson & lampu indikator", "Sabuk pengaman", "APAR", "Segitiga pengaman", "Kunci kontak & cadangan"] },
  { n: "Mesin & cairan", items: ["Oli mesin", "Air radiator", "Minyak rem", "Aki & terminal", "Level solar", "Kebocoran oli/solar", ...(u === "head" || u === "tronton" ? ["Tekanan angin (air brake)"] : [])] },
  { n: "Ban & roda", items: ["Kondisi tapak ban", "Tekanan ban", "Baut & mur roda", "Velg", "Ban serep"] },
  { n: "Perlengkapan", items: ["Dongkrak", "Kunci roda", "Ganjal roda", "Terpal & tali pengikat", "Kotak P3K", "Alat servis dasar"] },
];
export const itemBaru = (n) => ({ id: idBaru("i"), n, s: "", na: false, note: "", foto: null, open: false });
/** kustom = checklist kelompok per jenis unit (Pengaturan Tracking, { [unit]: [{n, items}] }); kosong = daftar bawaan. */
export const buatAreas = (u, kustom) => (kustom && Array.isArray(kustom[u]) && kustom[u].length ? kustom[u] : templateArea(u)).map((a, i) => ({ id: idBaru("a"), n: a.n, open: i === 0, items: a.items.map(itemBaru) }));

/** Formulir kosong. awal = { np, unit, jenis, pihak... } menimpa bawaan. */
export function dokBaru(kelompokId, awal = {}, kustom) {
  const unit = awal.unit && UN[awal.unit] ? awal.unit : "cdd";
  return {
    id: idBaru("bs"), kelompokId, status: "draf", no: "", ent: "", pdf: "", token: "", dibuat: 0,
    jenis: "Serah unit", np: "", unit, milik: "Internal", vendor: "", pelihara: true,
    pihak: { peran: "Driver", peranLain: "", nama: "", kontak: "" }, odo: "", bbm: "3/4", lok: "", lokK: null,
    areas: buatAreas(unit, kustom), ban: Array(nT(unit)).fill(""), foto: { depan: null, kanan: null, belakang: null, kiri: null }, temuan: [],
    pakaiTtd: true, pakaiCap: true, ttdPenerima: null, ttdWakil: null, ...awal,
  };
}

export const peranTeks = (f) => (f.pihak.peran === "Lainnya" && (f.pihak.peranLain || "").trim() ? f.pihak.peranLain.trim() : f.pihak.peran);
export const labelPihak = (jenis) => (jenis === "Terima kembali unit" ? "Diserahkan oleh" : jenis === "Inspeksi terjadwal" ? "Pemeriksa / pengemudi" : "Diterima oleh");
export const labelLokasi = (jenis) => (jenis === "Inspeksi terjadwal" ? "Lokasi inspeksi" : "Alamat serah terima");
export const ttdKiri = (jenis) => (jenis === "Terima kembali unit" ? "Yang menerima" : jenis === "Inspeksi terjadwal" ? "Pemeriksa" : "Yang menyerahkan");
export const ttdKanan = (jenis) => (jenis === "Terima kembali unit" ? "Yang menyerahkan kembali" : jenis === "Inspeksi terjadwal" ? "Mengetahui" : "Yang menerima");

/** Nama tiap ban menurut denah: [{ i, label }] urut baris (kiri lalu kanan). */
export function labelBan(u) {
  let k = 0; const o = [];
  (UN[u] || UN.cdd).rows.forEach(([l, a, c]) => { for (let q = 0; q < a; q++) o.push({ i: k++, label: `${l} kiri${a > 1 ? " " + (q + 1) : ""}` }); for (let q = 0; q < c; q++) o.push({ i: k++, label: `${l} kanan${c > 1 ? " " + (q + 1) : ""}` }); });
  return o;
}
/** Kelas tampilan ban: na (tidak berlaku), kos (kosong), "" baik, w (perlu dipantau), r (di bawah batas). */
export const kelasBan = (v) => (v === "t" ? "na" : v === "" || v == null ? "kos" : +v >= 70 ? "" : +v >= BATAS_BAN ? "w" : "r");
export const banTerisi = (ban) => (ban || []).filter((v) => v !== "" && v !== "t" && v != null).map(Number);
export const rataBan = (ban) => { const l = banTerisi(ban); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0; };

/** Hitungan item aktif (yang tidak "tidak berlaku"). */
export function hitung(f) {
  let total = 0, terisi = 0, na = 0, b = 0, r = 0, t = 0;
  f.areas.forEach((a) => a.items.forEach((i) => { if (i.na) { na++; return; } total++; if (i.s) terisi++; if (i.s === "b") b++; else if (i.s === "r") r++; else if (i.s === "t") t++; }));
  return { total, terisi, na, b, r, t, belum: total - terisi };
}
/** Kelengkapan formulir 0-100 (item, 4 foto, TTD penerima, ban). */
export function persen(f) {
  const h = hitung(f), tot = h.total + 4 + 1 + f.ban.length, sel = h.terisi + SISI.filter(([k]) => f.foto[k]).length + (f.ttdPenerima ? 1 : 0) + f.ban.filter((v) => v !== "").length;
  return tot ? Math.round((sel / tot) * 100) : 0;
}
export const bagianTemuan = (f) => [UMUM, ...f.areas.flatMap((a) => a.items.filter((i) => !i.na).map((i) => a.n + " › " + i.n))];

/** Temuan untuk tabel dan lampiran: item R/T, ban di bawah batas, dan foto temuan tambahan. foto = { path, url, w, lat, lng } | null. */
export function daftarTemuan(f) {
  const o = [];
  f.areas.forEach((a) => a.items.forEach((i) => { if (!i.na && (i.s === "r" || i.s === "t")) o.push({ j: i.s === "r" ? "Rusak" : "Tidak ada", l: a.n + " › " + i.n, k: i.note || "–", f: i.foto }); }));
  const lb = labelBan(f.unit);
  f.ban.forEach((v, i) => { if (v !== "" && v !== "t" && +v < BATAS_BAN) o.push({ j: "Rusak", l: "Ban · " + ((lb[i] || {}).label || "ban " + (i + 1)), k: `Sisa tapak ${v}% (di bawah ${BATAS_BAN}%)`, f: null }); });
  (f.temuan || []).forEach((t) => { if ((t.ket || "").trim() || t.foto) o.push({ j: t.jenis, l: t.lok, k: t.ket || "–", f: t.foto }); });
  return o;
}

/** Daftar kekurangan sebelum Terbitkan; kosong = boleh terbit. armadaAda: nopol sudah ada di Armada. */
export function cekTerbit(f, armadaAda, adaTtdProfil = false) {
  const m = [];
  f.areas.forEach((a) => {
    const aktif = a.items.filter((i) => !i.na), k = aktif.filter((i) => !i.s).length;
    if (k) m.push(`${a.n}: ${k} item belum diisi`);
    aktif.filter((i) => (i.s === "r" || i.s === "t") && (!i.note.trim() || !i.foto)).forEach((i) => m.push(`${i.s === "r" ? "Rusak" : "Tidak ada"} · ${i.n}: isi keterangan dan foto temuan`));
  });
  if (!normNopol(f.np)) m.push("Nopol belum diisi");
  if (!armadaAda && f.milik === "Vendor" && !f.vendor.trim()) m.push("Nama vendor pemilik unit belum diisi");
  if (!f.pihak.nama.trim()) m.push(`${labelPihak(f.jenis)}: nama belum diisi`);
  const mf = SISI.filter(([k]) => !f.foto[k]).map(([, l]) => l); if (mf.length) m.push("Foto belum ada: " + mf.join(", "));
  const tk = (f.temuan || []).filter((t) => !t.ket.trim() || !t.foto).length; if (tk) m.push(`${tk} temuan belum lengkap (foto dan keterangan)`);
  const kb = f.ban.filter((v) => v === "").length; if (kb) m.push(`${kb} ban belum diisi persen kondisinya`);
  if (!f.ttdWakil && !adaTtdProfil) m.push("Tanda tangan wakil perusahaan belum ada");
  if (!f.ttdPenerima) m.push(`Tanda tangan ${peranTeks(f).toLowerCase()} belum ada`);
  return m;
}

/* ---------- (de)serialisasi dj_dok ---------- */
const fotoPath = (x) => (x && x.path) || "";
/** Metadata foto (waktu, koordinat) per path, disimpan di data.fotoMeta supaya kontrak field foto tetap berupa path. */
export function keData(f) {
  const meta = {}, simpanMeta = (x) => { if (x && x.path) meta[x.path] = { w: x.w || 0, lat: x.lat ?? null, lng: x.lng ?? null }; return fotoPath(x); };
  const data = {
    milik: f.milik, vendor: f.vendor, pelihara: !!f.pelihara, pihak: { ...f.pihak }, odo: f.odo, bbm: f.bbm, lok: f.lok, lokK: f.lokK || null,
    areas: f.areas.map((a) => ({ n: a.n, items: a.items.map((i) => ({ n: i.n, s: i.s, na: !!i.na, note: i.note, foto: simpanMeta(i.foto) })) })),
    ban: f.ban.slice(), foto: Object.fromEntries(SISI.map(([k]) => [k, simpanMeta(f.foto[k])])),
    temuan: (f.temuan || []).map((t) => ({ jenis: t.jenis, lok: t.lok, ket: t.ket, foto: simpanMeta(t.foto) })),
    pakaiTtd: !!f.pakaiTtd, pakaiCap: !!f.pakaiCap, ttdPenerima: fotoPath(f.ttdPenerima), ttdWakil: fotoPath(f.ttdWakil), fotoMeta: meta,
  };
  return data;
}
/** Dokumen Firestore -> keadaan formulir; url foto diisi kemudian lewat urlDari. */
export function dariDok(id, d) {
  const x = d.data || {}, meta = x.fotoMeta || {}, F = (p) => (p ? { path: p, url: "", ...(meta[p] || {}) } : null);
  const unit = UN[d.unit] ? d.unit : "cdd", areas = (x.areas || []).map((a) => ({ id: idBaru("a"), n: a.n, open: false, items: (a.items || []).map((i) => ({ id: idBaru("i"), n: i.n, s: i.s || "", na: !!i.na, note: i.note || "", foto: F(i.foto), open: false })) }));
  return {
    id, kelompokId: d.kelompokId, status: d.status || "draf", no: d.no || "", ent: d.ent || "", pdf: d.pdf || "", token: d.token || "", dibuat: d.dibuat, terbit: d.terbit, namaOleh: d.namaOleh || "", dibuatOleh: d.dibuatOleh || "",
    jenis: d.sub || "Serah unit", np: d.np || "", unit, milik: x.milik || "Internal", vendor: x.vendor || "", pelihara: x.pelihara !== false,
    pihak: { peran: "Driver", peranLain: "", nama: "", kontak: "", ...(x.pihak || {}) }, odo: x.odo || "", bbm: x.bbm || "3/4", lok: x.lok || "", lokK: x.lokK || null,
    areas: areas.length ? areas : buatAreas(unit), ban: Array.isArray(x.ban) && x.ban.length ? x.ban : Array(nT(unit)).fill(""),
    foto: Object.fromEntries(SISI.map(([k]) => [k, F((x.foto || {})[k])])), temuan: (x.temuan || []).map((t) => ({ id: idBaru("t"), jenis: t.jenis || "Rusak", lok: t.lok || UMUM, ket: t.ket || "", foto: F(t.foto) })),
    pakaiTtd: x.pakaiTtd !== false, pakaiCap: x.pakaiCap !== false, ttdPenerima: F(x.ttdPenerima), ttdWakil: F(x.ttdWakil),
  };
}
/** Semua foto dalam formulir (untuk memuat url). */
export function semuaFoto(f) {
  return [...f.areas.flatMap((a) => a.items.map((i) => i.foto)), ...SISI.map(([k]) => f.foto[k]), ...(f.temuan || []).map((t) => t.foto), f.ttdPenerima, f.ttdWakil].filter(Boolean);
}
/** Waktu ms dari Timestamp Firestore, ISO, atau angka. */
export const ms = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) || 0 : v && v.seconds ? v.seconds * 1000 : 0);
export const namaBerkas = (no, np) => `BAST_${String(no || "DRAF").replace(/[\/\\]+/g, "-")}_${normNopol(np).replace(/\s+/g, "")}.pdf`;
