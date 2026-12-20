// Daily Job kelompok profil "depo" (Tim DEPO): tampilan hanya baca, absensi tim hari ini dari fungsi absenTimDepoHub (ISL HUB).
// Ringkasan kerja DEPO belum ada (fitur terpisah); data kerja DEPO tidak dibaca lintas proyek.
import { e } from "./ui.js";
import { app } from "./firebase-config.js";

const T = { muat: false, siap: false, galat: "", anggota: [], tanggal: "" };
const LABEL = { tepat: ["Tepat waktu", "ok"], terlambat: ["Terlambat", "bd"], dinas: ["Dinas luar", "wn"], belum: ["Belum absen", "gr"], tidak_hadir: ["Tidak hadir", "gr"] };

async function panggil(nama, data) {
  const { getFunctions, httpsCallable } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js");
  return (await httpsCallable(getFunctions(app, "asia-southeast2"), nama)(data)).data;
}
/** Muat sekali per kunjungan; render dipanggil ulang setelah selesai. paksa = tombol Coba lagi/Segarkan. */
export async function muatTimDepo(render, paksa) {
  if (T.muat || (T.siap && !paksa)) return;
  T.muat = true; T.galat = ""; render();
  try { const r = await panggil("absenTimDepoHub", {}); T.anggota = Array.isArray(r && r.anggota) ? r.anggota : []; T.tanggal = (r && r.tanggal) || ""; T.siap = true; }
  catch (er) { console.error(er); T.galat = "Absensi Tim DEPO belum bisa dimuat. Periksa koneksi, lalu coba lagi."; }
  T.muat = false; render();
}
export const sesudahTimDepo = (render) => { if (!T.siap && !T.muat && !T.galat) muatTimDepo(render); };
export const ulangTimDepo = (render) => muatTimDepo(render, true);

export function htmlTimDepo() {
  const banner = `<div class="mr-banner" role="status"><span>Hanya lihat. Absensi Tim DEPO diatur HRD di halaman Absensi.</span></div>`;
  if (T.galat) return `${banner}<div class="mr-galat" role="alert">${e(T.galat)}</div><p><button type="button" class="mr-btn mr-btn--utama" data-dj="depo-ulang">Coba lagi</button></p>`;
  if (!T.siap) return `${banner}<p class="mr-sub" role="status">Memuat…</p>`;
  const a = T.anggota, n = (f) => a.filter(f).length;
  const kpi = [["Hadir", n((x) => ["tepat", "terlambat", "dinas"].includes(x.status)), ""], ["Terlambat", n((x) => x.status === "terlambat"), "wn"], ["Dinas luar", n((x) => x.status === "dinas"), "in"], ["Belum absen", n((x) => x.status === "belum"), "bd"]]
    .map(([l, v, c]) => `<div class="aa-kpi${c ? " aa-kpi--" + c : ""}" title="${e(l)}"><b data-animasi-angka>${v}</b><span>${e(l)}</span></div>`).join("");
  const baris = a.map((x) => {
    const [lb, nada] = LABEL[x.status] || ["–", "gr"], m = x.masuk && x.masuk.jamWib;
    return `<div class="aa-tl"><div class="aa-tl__n"><b class="aa-nm">${e(x.nama || "Tanpa nama")} · ${e(x.peran || "")}</b><small class="aa-jb">${m ? `Masuk ${e(m)}` : "Belum absen masuk"}${x.masuk && x.masuk.zona ? ` · ${e(x.masuk.zona)}` : ""}</small><span class="aa-tags">${x.shift ? `<i class="aa-tag">Shift ${e(x.shift)}</i>` : ""}</span></div><span class="aa-chip aa-chip--${nada}">${e(x.status === "terlambat" && x.telatMenit ? `Terlambat ${x.telatMenit} mnt` : lb)}</span></div>`;
  }).join("");
  const isi = a.length ? baris : `<div class="aa-kosong"><p><b>Belum ada anggota Tim DEPO yang ditautkan</b></p><p>HRD menautkan akun DEPO di halaman Absensi › Tautan DEPO.</p></div>`;
  return `<div class="aa aa-dj">${banner}<div class="aa-kpis">${kpi}</div><section class="aa-blok"><h3>Absensi tim hari ini</h3><div class="aa-daftar">${isi}</div></section></div>`;
}
