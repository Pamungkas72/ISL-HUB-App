// Data bersama halaman pengurus Absensi: karyawan (callable absensiKaryawan), zona, template, penugasan, toleransi; URL foto Storage; panggilan Cloud Function.
import { db, app } from "./firebase-config.js";
import { collection, getDocs, getDoc, doc, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { PERAN } from "./akses.js";
import { KANTOR_AWAL, bisaNama } from "./absensi-admin-hitung.js";

/** Peta Leaflet yang sedang hidup: dilepas sebelum DOM-nya digambar ulang supaya tidak ada animasi pada kontainer yang sudah hilang. */
const petas = new Set();
export const catatPeta = (m) => { petas.add(m); return m; };
export function lepasPeta(dalam) { petas.forEach((m) => { const c = m.getContainer(); if (!c.isConnected || (dalam && dalam.contains(c))) { try { m.remove(); } catch (er) { /* sudah dilepas */ } petas.delete(m); } }); }
export const K = { u: null, profil: null, root: null, tab: "hari", siap: false, karyawan: [], zona: [], template: [], penugasan: {}, toleransi: 15, galat: "", fkel: "semua", tautan: [], tautanGalat: "", jadwalDepo: {} };
/** Peran akun DEPO (nilai dari fungsi tautan) dan template bawaan shift DEPO; jam dan zona diatur HRD, jadwal siapa-shift-berapa dari DEPO. */
export const PERAN_DEPO = { "Krani": "Krani", "Admin Depo": "Admin Depo", "Kepala Depo": "Kepala Depo" }; // nilai peran sama dengan yang disimpan server (absen-depo-inti.js)
export const DEPO_TMPL = { "depo-shift-1": { nama: "Shift 1 DEPO", mulai: "09:00", selesai: "21:00" }, "depo-shift-2": { nama: "Shift 2 DEPO", mulai: "21:00", selesai: "09:00" } };
export const adaDepo = () => K.karyawan.some((k) => k.sumber === "depo");
const arr = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const urut = (a, b) => String(a.nama).localeCompare(String(b.nama), "id");

/** Muat data acuan (kecil): dipanggil sekali per kunjungan dan setelah zona, template, atau penugasan berubah. */
export async function muatDasar() {
  K.galat = "";
  try {
    const [p, z, t, g, c] = await Promise.all([panggil("absensiKaryawan"), getDocs(collection(db, "absensi_zona")), getDocs(collection(db, "absensi_template")), getDocs(collection(db, "absensi_penugasan")), getDoc(doc(db, "pengaturan", "absensi"))]);
    K.karyawan = p.map((x) => ({ uid: x.uid, nama: bisaNama(x), jabatan: x.jabatan || PERAN[x.peran] || PERAN_DEPO[x.peran] || "", dibuat: x.dibuat || null, sumber: x.sumber === "depo" ? "depo" : "hub", depoId: x.depoId || "" })).sort(urut); // daftar akun aktif dari callable (HRD tidak membaca koleksi pengguna)
    K.zona = arr(z).sort(urut);
    K.template = arr(t).sort(urut);
    if (!K.template.some((x) => x.id === "kantor")) K.template.unshift({ ...KANTOR_AWAL, bawaan: true });
    Object.entries(DEPO_TMPL).forEach(([id, d]) => { if (!K.template.some((x) => x.id === id)) K.template.push({ id, ...d, hari: [1, 2, 3, 4, 5, 6, 7], zonaIds: [], bebasLokasi: false, bawaan: true, semuaZona: true }); }); // belum disimpan HRD: server mengizinkan semua zona
    await muatTautan();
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
export const jumlahOrang = (tid) => K.karyawan.filter((k) => k.sumber !== "depo" && templateKaryawanId(k.uid) === tid).length;

/** Daftar tautan akun DEPO (fungsi HRD); gagal tidak menghalangi halaman, hanya mengosongkan tab Tautan DEPO. */
export async function muatTautan() {
  try { const r = await panggil("absenPegawaiDepoDaftar"); K.tautan = Array.isArray(r && r.tautan) ? r.tautan : []; K.tautanGalat = ""; }
  catch (er) { console.warn(er); K.tautan = []; K.tautanGalat = "Tautan akun DEPO belum bisa dibaca. Periksa koneksi, lalu coba lagi."; }
}
/** Jadwal DEPO rentang dari-sampai (baca langsung, aturan mengizinkan pengurus); mengisi K.jadwalDepo["pegawaiId_tanggal"] = shift dan mengembalikan dokumennya. */
export async function muatJadwalDepo(dari, sampai) {
  const docs = (await getDocs(query(collection(db, "absensi_jadwal_depo"), where("tanggal", ">=", dari), where("tanggal", "<=", sampai)))).docs.map((d) => d.data());
  Object.keys(K.jadwalDepo).forEach((x) => { const t = x.slice(-10); if (t >= dari && t <= sampai) delete K.jadwalDepo[x]; });
  const peg = Object.fromEntries(K.tautan.map((t) => [t.uidDepo, t.pegawaiId]));
  docs.forEach((d) => Object.entries(d.shifts || {}).forEach(([u, sh]) => { if (peg[u] && (sh === 1 || sh === 2)) K.jadwalDepo[peg[u] + "_" + d.tanggal] = sh; }));
  return docs;
}
