// Direktori nama akun pusat (nama_akun/{uid}, ditulis server): satu akun = satu nama di semua halaman, termasuk catatan lama.
import { db, app } from "./firebase-config.js";
import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { labelAkun, adalahMaster } from "./config-akses.js";

const D = { uid: {}, email: {}, siap: false };
const kecil = (v) => String(v == null ? "" : v).trim().toLowerCase();
const aman = (v) => { const t = String(v == null ? "" : v).trim(); return t && !t.includes("@") ? t : ""; }; // email tidak pernah jadi nama
/** Nama terbaru akun: direktori (uid, lalu email), lalu nama tersimpan di catatan, lalu "—". Tidak pernah mengembalikan email. */
export const namaDari = ({ uid, email, nama } = {}) => aman(D.uid[uid]) || aman(D.email[kecil(email)]) || aman(nama) || "—";
/** Panggil fn tiap direktori berubah (halaman menggambar ulang); mengembalikan fungsi berhenti. */
export const padaNamaAkun = (fn) => { window.addEventListener("islnama", fn); return () => window.removeEventListener("islnama", fn); };
window.__islNama = { namaDari, pada: padaNamaAkun };

let jalan = false, diisi = false;
// Nama sendiri ikut direktori: sesi (__ISL.nama, profil) dan label pojok kanan.
function terapkanDiri(user, profil) {
  const n = aman(D.uid[user.uid]); if (!n) return;
  if (profil) profil.nama = n;
  if (window.__ISL && window.__ISL.uid === user.uid) window.__ISL.nama = n;
  const el = document.getElementById("user-email"); if (el) el.textContent = labelAkun(user.email, user.displayName, { ...(profil || {}), nama: n });
}
/** Mulai sekali per halaman setelah login. Master dengan direktori kosong menjalankan pengisian awal (isiNamaAkun). */
export function mulaiNamaAkun(user, profil) {
  if (jalan || !user || (profil && profil.status !== "aktif")) return; jalan = true;
  onSnapshot(collection(db, "nama_akun"), (s) => {
    const u = {}, m = {}; s.forEach((d) => { const x = d.data() || {}; if (x.nama) { u[d.id] = x.nama; if (x.email) m[kecil(x.email)] = x.nama; } });
    if (JSON.stringify(u) === JSON.stringify(D.uid) && D.siap) return;
    D.uid = u; D.email = m; D.siap = true; terapkanDiri(user, profil);
    window.dispatchEvent(new Event("islnama"));
    if (s.empty && adalahMaster(user.email) && !diisi && (diisi = true)) httpsCallable(getFunctions(app, "asia-southeast2"), "isiNamaAkun")().catch((er) => console.warn("Direktori nama belum terisi:", er && er.code));
  }, (er) => console.warn("Direktori nama belum terbaca:", er && er.code));
}
