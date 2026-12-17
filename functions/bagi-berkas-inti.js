// Logika murni berkas tautan publik /j/ (job) dan /b/ (BAST/BA/SJ): token dicek di server tiap kali berkas dibuka (temuan #16, 17 Des 2026). Diuji tests/unit/bagi-berkas.test.js.
const BUCKET = "system-marketing-bd-isl-2026.firebasestorage.app", MAKS = 6 * 1024 * 1024; // base64 ±8 MB, di bawah batas respons callable 10 MB
const KOLEKSI = { j: "dj_bagikan", b: "dj_dok_bagi" };
const tokenSah = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{20,40}$/.test(t);

/** Path Storage dari tautan unduh lama (hanya bucket sendiri), "" bila bukan. Untuk tautan yang dibuat sebelum path disimpan. */
function pathDariUrl(u) {
  let x; try { x = new URL(String(u || "")); } catch (_) { return ""; }
  if (x.protocol !== "https:" || x.hostname !== "firebasestorage.googleapis.com") return "";
  const m = /^\/v0\/b\/([^/]+)\/o\/([^/]+)$/.exec(x.pathname); if (!m || m[1] !== BUCKET) return "";
  try { return decodeURIComponent(m[2]); } catch (_) { return ""; }
}
/** Hanya berkas Daily Job milik kelompok pembuat tautan; nota dana dan path aneh ditolak. */
const pathBoleh = (p, kel) => typeof p === "string" && typeof kel === "string" && !!kel && !kel.includes("/") && p.length <= 500
  && p.startsWith(`dailyjob/${kel}/`) && !p.includes("..") && !p.includes("\\") && !p.startsWith(`dailyjob/${kel}/dana/`);
/** Alasan tautan tidak boleh dipakai ("" bila sah). */
const cekBagi = (d, now) => (!d ? "tidak-ada" : d.aktif !== true ? "dicabut" : !(Number(d.berlakuSampai) > now) ? "kedaluwarsa" : "");
/** Berkas yang diminta: { path, nama, tipe } atau null. */
function sasaran(jenis, d, i) {
  if (jenis === "b") {
    const path = d.pdfPath || pathDariUrl(d.pdfUrl), nama = (String(d.no || d.judul || "dokumen").replace(/[^\w.-]+/g, "_") || "dokumen") + ".pdf";
    return pathBoleh(path, d.kelompokId) ? { path, nama, tipe: "application/pdf" } : null;
  }
  const f = Number.isInteger(i) && i >= 0 ? ((d.snapshot && d.snapshot.file) || [])[i] : null; if (!f) return null;
  const path = f.path || pathDariUrl(f.url);
  return pathBoleh(path, d.kelompokId) ? { path, nama: String(f.nama || "berkas").slice(0, 200), tipe: String(f.tipe || "").slice(0, 120) } : null;
}
module.exports = { BUCKET, MAKS, KOLEKSI, tokenSah, pathDariUrl, pathBoleh, cekBagi, sasaran };
