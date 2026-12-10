// Inti dokumen untuk akun Daily Job saja (tanpa app-core.js): kop dan cap dari dok_kop/umum, TTD dari profil akun, lalu window.__islDok seperti di app-core.
import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const skrip = (src) => new Promise((ok, gagal) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error("Gagal memuat " + src)); document.body.appendChild(s); });
const gambarSah = (v) => (typeof v === "string" && /^(data:image\/|https?:\/\/)/.test(v) ? v : "");
// jsPDF dan html2canvas dimuat saat halaman idle; tunggu sebentar, lalu muat sendiri bila belum ada
async function pustakaPdf() {
  for (let i = 0; i < 20 && !(window.jspdf && window.html2canvas); i++) await new Promise((r) => setTimeout(r, 250));
  if (!window.jspdf) await skrip("vendor/jspdf.umd.min.js");
  if (!window.html2canvas) await skrip("vendor/html2canvas.min.js");
}

/** Pasang window.__islDok bila belum ada (akun admin sudah punya dari app-core). u: { uid, nama } */
export async function siapkanDokumen(u) {
  if (window.__islDok) return window.__islDok;
  if (!window.__ISL_LOGO) await skrip("js/logo.js").catch(() => {});
  if (!window.ISLDokInti) await skrip("js/dok-inti.js");
  const baca = async (p) => { try { const s = await getDoc(doc(db, ...p)); return s.exists() ? s.data() : {}; } catch (er) { console.warn("Data dokumen tidak terbaca:", p.join("/"), er); return {}; } };
  const [kop, pro] = await Promise.all([baca(["dok_kop", "umum"]), baca(["pengguna", u.uid])]);
  const peng = { kop: { ...window.ISLDokInti.KOP_AWAL, ...(kop.kop || {}) }, aset: { cap: gambarSah(kop.cap), logo: gambarSah(kop.logo) } }, ttd = gambarSah(pro.ttd);
  window.__islDok = window.ISLDokInti.buat({ peng: () => peng, ttd: () => ttd, cap: () => peng.aset.cap, nama: () => (window.__ISL && window.__ISL.nama) || u.nama || "", bolehLpcl: () => true, logo: () => window.__ISL_LOGO || peng.aset.logo || "" });
  await pustakaPdf();
  return window.__islDok;
}
