// Data bersama halaman pengurus Absensi: karyawan (callable absensiKaryawan), zona, template, penugasan, toleransi; URL foto Storage; panggilan Cloud Function.
import { db, app } from "./firebase-config.js";
import { collection, getDocs, getDoc, doc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { PERAN } from "./akses.js";
import { KANTOR_AWAL, bisaNama } from "./absensi-admin-hitung.js";

/** Peta Leaflet yang sedang hidup: dilepas sebelum DOM-nya digambar ulang supaya tidak ada animasi pada kontainer yang sudah hilang. */
const petas = new Set();
export const catatPeta = (m) => { petas.add(m); return m; };
export function lepasPeta(dalam) { petas.forEach((m) => { const c = m.getContainer(); if (!c.isConnected || (dalam && dalam.contains(c))) { try { m.remove(); } catch (er) { /* sudah dilepas */ } petas.delete(m); } }); }
export const K = { u: null, profil: null, root: null, tab: "hari", siap: false, karyawan: [], zona: [], template: [], penugasan: {}, toleransi: 15, galat: "" };
const arr = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const urut = (a, b) => String(a.nama).localeCompare(String(b.nama), "id");

/** Muat data acuan (kecil): dipanggil sekali per kunjungan dan setelah zona, template, atau penugasan berubah. */
export async function muatDasar() {
  K.galat = "";
  try {
    const [p, z, t, g, c] = await Promise.all([panggil("absensiKaryawan"), getDocs(collection(db, "absensi_zona")), getDocs(collection(db, "absensi_template")), getDocs(collection(db, "absensi_penugasan")), getDoc(doc(db, "pengaturan", "absensi"))]);
    K.karyawan = p.map((x) => ({ uid: x.uid, nama: bisaNama(x), jabatan: x.jabatan || PERAN[x.peran] || "", dibuat: x.dibuat || null })).sort(urut); // daftar akun aktif dari callable (HRD tidak membaca koleksi pengguna)
    K.zona = arr(z).sort(urut);
    K.template = arr(t).sort(urut);
    if (!K.template.some((x) => x.id === "kantor")) K.template.unshift({ ...KANTOR_AWAL, bawaan: true });
    K.penugasan = Object.fromEntries(arr(g).map((x) => [x.id, x.templateId]));
    K.toleransi = c.exists() && typeof c.data().toleransi === "number" ? c.data().toleransi : 15;
    K.siap = true;
  } catch (er) { console.error(er); K.galat = "Data absensi belum bisa dibaca. Pemilik perlu memasang aturan Firestore terbaru (firebase deploy --only firestore:rules,storage)."; }
}

const cacheUrl = new Map();
/** URL unduhan berkas Storage (foto absen, lampiran dinas); hasilnya disimpan per jalur. */
export const urlBerkas = (path) => { if (!path) return Promise.resolve(""); if (!cacheUrl.has(path)) cacheUrl.set(path, getDownloadURL(ref(getStorage(app), path)).catch((er) => { cacheUrl.delete(path); throw er; })); return cacheUrl.get(path); };
export const panggil = async (nama, data) => (await httpsCallable(getFunctions(app, "asia-southeast2"), nama)(data)).data;
export const zonaDari = (id) => K.zona.find((z) => z.id === id) || null;
export const templateKaryawanId = (uid) => K.penugasan[uid] || "kantor";
/** Titik acuan "kantor": zona pertama template Kantor, atau zona pertama yang ada. */
export function zonaKantor() {
  const t = K.template.find((x) => x.id === "kantor");
  return (t && (t.zonaIds || []).map(zonaDari).find(Boolean)) || K.zona[0] || null;
}
export const jumlahOrang = (tid) => K.karyawan.filter((k) => templateKaryawanId(k.uid) === tid).length;
