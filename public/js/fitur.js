// Saklar fitur aplikasi (pengaturan/fitur): dibaca sekali per muat halaman; dokumen/field tidak ada atau galat = nonaktif.
import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

let janji = null;
/** True bila Absensi diaktifkan master/admin. */
export function absensiAktif() {
  if (!janji) janji = getDoc(doc(db, "pengaturan", "fitur")).then((s) => s.exists() && s.data().absensi === true).catch(() => false);
  return janji;
}
/** Dipanggil Pengaturan setelah menyimpan, supaya halaman yang sama langsung memakai nilai baru. */
export const catatAbsensi = (v) => { janji = Promise.resolve(v === true); };
