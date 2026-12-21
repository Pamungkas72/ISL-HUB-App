// Kontrak portal ↔ DEPO (docs/kesepakatan/serah-terima-isl-hub-chip-depo.md): satu-satunya tempat alamat dan aturan serah terima DEPO.
export const ALAMAT_DEPO = "https://depo-isl-1.web.app/"; // alamat aplikasi DEPO (wajib https); ganti bila domain final ditetapkan
/* Konfigurasi web Firebase DEPO (identitas publik, bukan rahasia). Tidak diambil dari /__/firebase/init.json karena Hosting depo tidak memberi header CORS. Samakan bila proyek depo berubah. */
export const KONFIG_DEPO = {"apiKey": "AIzaSyBo-zUNevgjb4jYZ3H5Qo4jViFZXNk3H84", "authDomain": "depo-isl-1.firebaseapp.com", "projectId": "depo-isl-1", "storageBucket": "depo-isl-1.firebasestorage.app", "messagingSenderId": "842180706535"};
export const REGION_DEPO = "asia-southeast2";
export const ABSEN_DEPO_AKTIF = false; // tombol "Absen hari ini" di chip DEPO ISL; pemilik menyalakannya (lewat PR) setelah fungsi absen dirilis dan HRD menautkan akun depo; tampil juga hanya bila saklar Absensi ISL HUB aktif
export const K_CHIP = "islhub-chip"; // chip terakhir dipilih, diingat per perangkat
const BENTUK_KODE = /^[A-Za-z0-9_-]{40,64}$/;

/* Basis https saja, tanpa kredensial/query/hash. "" bila tidak aman. */
export function basisDepo(basis = ALAMAT_DEPO) {
  try { const u = new URL(basis); if (u.protocol !== "https:" || u.username || u.password) return ""; u.search = ""; u.hash = ""; return u.href; } catch (_) { return ""; }
}
/* Alamat penerima serah terima; kode di fragmen (bukan query) supaya tidak masuk log server. "" bila kode atau basis tidak sah. ke="absen": buka layar absen DEPO (hanya nilai itu yang diteruskan). */
export function alamatSerahTerima(kode, basis = ALAMAT_DEPO, ke = "") {
  const b = basisDepo(basis); return b && BENTUK_KODE.test(String(kode || "")) ? b + "serah-terima#k=" + kode + (ke === "absen" ? "&ke=absen" : "") : "";
}
/* Chip dari fragmen alamat (#depo | #isl), lalu pilihan tersimpan; selain itu ISL HUB. Parameter query tidak dipakai. */
export function chipAwal(hash, simpan) { return hash === "#depo" ? "depo" : hash === "#isl" ? "isl" : simpan === "depo" ? "depo" : "isl"; }
