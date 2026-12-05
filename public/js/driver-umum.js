// Bantu halaman publik driver dan pantau (tanpa login): panggilan callable, galat, tampilan tahap berikon dan waktu.
import { app } from "./firebase-config.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { tahapKini, tahapDaftar } from "./daily-job-kirim-hitung.js";

export const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const tokenDariUrl = () => { const t = location.pathname.split("/")[2] || new URLSearchParams(location.search).get("t") || ""; return /^[A-Za-z0-9_-]{22,64}$/.test(t) ? t : ""; }; // /d/TOKEN, /p/TOKEN (lama: ?t=)

const fn = getFunctions(app, "asia-southeast2");
/** Panggil callable tanpa login; galat dilempar apa adanya (err.details.alasan dari server). */
export const panggil = async (nama, data) => (await httpsCallable(fn, nama)(data)).data;
export const alasanDari = (er) => (er && er.details && er.details.alasan) || "";
export const pesanDari = (er) => (er && er.code === "functions/internal" ? "Terjadi galat di server. Coba lagi." : er && er.code === "functions/unavailable" ? "Tidak ada sinyal. Coba lagi." : (er && er.message) || "Gagal. Coba lagi.");

// "2026-12-05T09:40" (WIB) -> "09.40"; tanggal ikut bila bukan hari ini.
export function waktuTeks(s) {
  if (!s) return "";
  const [tgl, jam] = String(s).split("T"), hari = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), h = (jam || "").replace(":", ".");
  return tgl === hari ? h : `${tgl.slice(8, 10)}/${tgl.slice(5, 7)} ${h}`.trim();
}
export const waktuMs = (ms) => (ms ? new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(":", ".") : "");

/** Tahap berikon dari snapshot; { rinci } agar memakai aturan yang sama dengan aplikasi. */
export function tahapHtml(snap, status) {
  const job = { status: status || "", rinci: snap }, L = tahapDaftar(job), { i, st } = tahapKini(job);
  return `<ol class="dr-tahap">${L.map((x, k) => `<li class="dr-tahap__i${st[k] === "d" ? " is-sudah" : st[k] === "c" ? " is-kini" : ""}"${k === i ? ' aria-current="step"' : ""}><span class="dr-tahap__ik" aria-hidden="true">${x.ik}</span><span class="dr-tahap__n">${e(x.n)}</span></li>`).join("")}</ol>`;
}
export const titikAktif = (snap) => (snap.titik || []).filter((x) => x && (x.t === "P" || x.t === "D"));
export const labelRute = (snap) => titikAktif(snap).map((x) => x.kota || x.nama).filter(Boolean).join(" → ");
export const mapsPosisi = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;
export const mapsTujuan = (t) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([t.nama, t.alamat, t.kota].filter(Boolean).join(", "))}`;
