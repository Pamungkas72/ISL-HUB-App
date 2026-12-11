// Logika murni Pengaturan Tracking (tanpa DOM, tanpa Firebase): bagian, hak per peran, isian, validasi, dan nilai efektif dengan cadangan bawaan.
// Acuan: docs/kesepakatan/tracking-inspeksi-bast.md (Pengaturan Tracking satu halaman) dan prototipe docs/kesepakatan/prototipe/bast-ba-sj.html. Tampilan: daily-job-atur.js.
import { UN, templateArea, nT } from "./daily-job-bast-hitung.js";
import { KONTAK_AWAL } from "./daily-job-sj-hitung.js";

/** Tingkat peran: Ops 0 (lihat saja), Admin Tracking dan Head 1 (semua kecuali Hak akses), Admin 2 (admin aplikasi), Master 3. */
export const LV = { Ops: 0, "Admin Tracking": 1, Head: 1, Admin: 2, Master: 3 };
export const PERAN = ["Ops", "Admin Tracking", "Head", "Admin", "Master"];
/** Peran akun dari ciri akun: master, admin (kelola), kepala kelompok, Admin Tracking (uid eksplisit di adminKel), selain itu Ops; akun lihat-saja selalu Ops. */
export function peranAtur({ master, kelola, kepala, adminKel, lihatSaja }) {
  if (lihatSaja) return "Ops";
  return master ? "Master" : kelola ? "Admin" : kepala ? "Head" : adminKel ? "Admin Tracking" : "Ops";
}
export const bisa = (peran, min) => (LV[peran] || 0) >= LV[min];

/** [kunci, judul, deskripsi, peran minimum yang boleh mengubah] */
export const SEC = [
  ["cek", "Checklist BAST", "Area dan item per jenis unit", "Head"],
  ["ba", "Jenis berita acara", "Template jenis BA dan bagian formulir", "Head"],
  ["ingat", "Pengingat armada", "KIR, STNK, pajak, servis", "Head"],
  ["unit", "Jenis unit dan ban", "Penggerak, ban dobel, serep", "Head"],
  ["sla", "SLA dan target", "Batas waktu kirim, target tepat SLA", "Head"],
  ["dana", "Batas dana", "Batas persetujuan Head", "Head"],
  ["kontak", "Kontak di dokumen", "Admin, WA, email, kalimat promosi di SJ/DO", "Head"],
  ["nomor", "Nomor dokumen", "Format nomor dokumen", "Head"],
  ["bagi", "Tautan bagikan", "Masa berlaku tautan", "Head"],
  ["akun", "Akun tim", "Anggota, buat akun, jabatan", "Admin"],
  ["akses", "Hak akses", "Siapa boleh mengatur apa", "Master"],
];
export const bagianDari = (k) => SEC.find((s) => s[0] === k) || null;
export const labelKunci = (min) => (min === "Master" ? "Master" : min === "Admin" ? "Admin, Master" : "Head, Admin Tracking, Admin, Master");

/** Isian sederhana per bagian: [id, label, tipe, bawaan, { min, max, satuan, maks }]. */
export const FLD = {
  ingat: [["hari", "Ingatkan sebelum jatuh tempo", "number", 30, { min: 1, max: 365, satuan: "hari" }], ["ulang", "Ulangi pengingat tiap", "number", 7, { min: 1, max: 90, satuan: "hari" }]],
  sla: [["jam", "Batas SLA Distribusi", "number", 24, { min: 1, max: 168, satuan: "jam" }], ["target", "Target tepat SLA", "number", 95, { min: 1, max: 100, satuan: "%" }]],
  dana: [["batasHead", "Disetujui Head sampai", "number", 5000000, { min: 0, max: 1000000000, satuan: "Rp" }]],
  kontak: [["nama", "Nama kontak", "text", "", { maks: 60 }], ["wa", "WhatsApp admin", "text", "", { maks: 30 }], ["email", "Email admin", "text", "", { maks: 80 }], ["promo", "Kalimat promosi (opsional)", "text", KONTAK_AWAL.promo, { maks: 160 }]],
  bagi: [["hari", "Masa berlaku tautan", "number", 365, { min: 1, max: 365, satuan: "hari" }]],
};
/** Bagian yang hanya menampilkan keterangan bawaan sistem (tidak ada yang disimpan). */
export const INFO = {
  nomor: [["Format BAST", "BAST/TRK/yymm/nnn"], ["Format SJ / DO", "SJ/… · DO/… per entitas penerbit"], ["Nomor dari dokumen fisik", "Boleh, sistem menolak nomor ganda"]],
};
export const BAWAAN_BAGI = 365;

/** Nilai satu isian: tersimpan bila sah, selain itu bawaan. */
export function nilai(atur, k, id) {
  const f = (FLD[k] || []).find((x) => x[0] === id); if (!f) return "";
  const v = atur && atur[k] ? atur[k][id] : undefined;
  if (f[2] === "number") return typeof v === "number" && isFinite(v) ? v : f[3];
  return typeof v === "string" && (v || f[3] === "") ? v : f[3];
}
/** Periksa satu isian dari teks formulir; kembalikan { v } atau { err }. */
export function periksa(k, id, mentah) {
  const f = (FLD[k] || []).find((x) => x[0] === id); if (!f) return { err: "Isian tidak dikenal." };
  const o = f[4] || {}, s = String(mentah ?? "").trim();
  if (f[2] === "number") {
    const n = Number(s.replace(/[^\d-]/g, "")); if (s === "" || !isFinite(n)) return { err: `${f[1]}: isi angka.` };
    if (n < o.min || n > o.max) return { err: `${f[1]}: isi ${o.min} sampai ${o.max}.` };
    return { v: Math.round(n) };
  }
  if (s.length > o.maks) return { err: `${f[1]}: maksimal ${o.maks} huruf.` };
  if (id === "email" && s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return { err: "Email admin: tulis alamat email yang benar." };
  if (id === "wa" && s && !/^[+\d][\d\s-]{5,}$/.test(s)) return { err: "WhatsApp admin: isi nomor, misalnya 0812-1234-5678." };
  return { v: s };
}
/** Periksa semua isian satu bagian dari { id: teks }; kembalikan { map } atau { err }. */
export function periksaBagian(k, isi) {
  const map = {};
  for (const [id] of FLD[k] || []) { const r = periksa(k, id, isi[id]); if (r.err) return { err: r.err }; map[id] = r.v; }
  return { map };
}

/** Catatan per jenis unit (bagian "unit"): teks bebas pendek. */
export const CATATAN_MAKS = 80;
export const catatanUnit = (atur, u) => { const v = atur && atur.unit ? atur.unit[u] : ""; return typeof v === "string" ? v : ""; };
export const ringkasBan = (u) => { const x = UN[u]; return `${x.rows.filter((r) => !/Serep/.test(r[0])).length} as · ${nT(u)} ban`; };

/** Checklist efektif satu jenis unit: kustom kelompok bila ada, selain itu daftar bawaan. */
export function cekEfektif(atur, u) {
  const l = atur && atur.cek && atur.cek[u];
  return Array.isArray(l) && l.length ? l.map((a) => ({ n: String(a.n || ""), items: (a.items || []).map(String) })) : templateArea(u).map((a) => ({ n: a.n, items: [...a.items] }));
}
export const cekKustom = (atur, u) => !!(atur && atur.cek && Array.isArray(atur.cek[u]) && atur.cek[u].length);
/** Hanya dipakai bagian cek: kembalikan { err } bila ada nama kosong atau terlalu panjang, selain itu { v } (daftar bersih). */
export function periksaCek(areas) {
  if (!areas.length) return { err: "Checklist butuh minimal satu area." };
  if (areas.length > 20) return { err: "Maksimal 20 area." };
  const v = [];
  for (const a of areas) {
    const n = String(a.n || "").trim(); if (!n) return { err: "Nama area tidak boleh kosong." }; if (n.length > 60) return { err: `Nama area “${n.slice(0, 20)}…” maksimal 60 huruf.` };
    const items = (a.items || []).map((i) => String(i || "").trim()).filter(Boolean); if (!items.length) return { err: `Area “${n}” butuh minimal satu item.` }; if (items.length > 40) return { err: `Area “${n}”: maksimal 40 item.` };
    if (items.some((i) => i.length > 80)) return { err: `Area “${n}”: nama item maksimal 80 huruf.` };
    v.push({ n, items });
  }
  return { v };
}

/** Kontak dokumen efektif untuk SJ/DO (kosong = pakai bawaan pemanggil). */
export const kontakDok = (atur) => (atur && atur.kontak) || {};
/** Masa berlaku tautan bagikan dalam ms. */
export const masaBagiMs = (atur) => nilai(atur, "bagi", "hari") * 864e5;

/** Matriks hak akses: baris [judul, {Ops, Admin Tracking, Head, Admin, Master}]. */
export function matriksAkses() {
  const sel = (min, p) => (!bisa(p, min) ? "Lihat" : p === "Master" ? "Ubah · Hapus" : "Ubah");
  const baris = SEC.filter((s) => !["akses", "ba", "akun"].includes(s[0])).map(([, t, , min]) => [t, Object.fromEntries(PERAN.map((p) => [p, sel(min, p)]))]);
  const ba = SEC.find((s) => s[0] === "ba");
  baris.splice(1, 0, [ba[1], Object.fromEntries(PERAN.map((p) => [p, sel(ba[3], p)]))]);
  baris.push(["Akun tim (buat akun, jabatan)", Object.fromEntries(PERAN.map((p) => [p, bisa(p, "Admin") ? "Ubah" : "Lihat"]))], ["Buat & terbitkan BAST, Inspeksi, BA, SJ/DO", Object.fromEntries(PERAN.map((p) => [p, "Ya"]))], ["Hak akses", Object.fromEntries(PERAN.map((p) => [p, p === "Master" ? "Ubah" : "Lihat"]))]);
  return baris;
}
