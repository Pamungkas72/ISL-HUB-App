// Biaya sistem: satu langganan biaya_sistem/ringkas (master dan admin) dipakai halaman, lonceng, dan lencana menu.
// Dokumen ditulis server (functions/biaya.js); klien hanya membaca. Acuan: docs/kesepakatan/biaya-sistem.md
import { auth, db } from "./firebase-config.js";
import { adalahMaster } from "./config-akses.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const TELAT_MS = 48 * 3600e3, AMAN_KEMBALI_MS = 24 * 3600e3;
let ringkas = null, mulaiSudah = false, galat = false, berhenti = null;
const pendengar = new Set();

/** Waktu (ms) dari Timestamp Firestore, angka ms, atau string tanggal; null bila kosong. */
export const ms = (v) => { if (v == null || v === "") return null; if (typeof v.toMillis === "function") return v.toMillis(); if (typeof v.toDate === "function") return v.toDate().getTime(); const t = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(t) ? t : null; };
/** "11 Des 2026" dari 'YYYY-MM-DD' atau waktu; withJam menambah " 08.00" (WIB). */
export function tglTeks(v, { jam = false, tahun = true } = {}) {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split("-").map(Number); return `${d} ${BLN[m - 1]}${tahun ? " " + y : ""}`; }
  const t = ms(v); if (t === null) return "-";
  const w = new Date(t + 7 * 3600e3), h = `${w.getUTCDate()} ${BLN[w.getUTCMonth()]}${tahun ? " " + w.getUTCFullYear() : ""}`;
  return jam ? `${h} ${String(w.getUTCHours()).padStart(2, "0")}.${String(w.getUTCMinutes()).padStart(2, "0")}` : h;
}
export const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
/** Status tampilan: kosong | aman | waspada | bahaya (saldo awal belum diisi = kosong). */
export const statusDari = (r) => (!r || r.saldoAwal === null || r.saldoAwal === undefined || r.status === "kosong" ? "kosong" : r.status || "aman");
export const terlambat = (r, now = Date.now()) => { const t = r && ms(r.budgetDiterima); return t !== null && t !== undefined && now - t > TELAT_MS; };
export const hariTeks = (r) => (r && r.hariHabis !== null && r.hariHabis !== undefined && r.hariHabis <= 90 ? r.hariHabis : null); // null = "> 90 hari"

export const ringkasBiaya = () => ringkas;
export const galatBiaya = () => galat;
export const peringatan = () => { const s = statusDari(ringkas); return s === "waspada" || s === "bahaya" ? s : ""; };

/** Item lonceng (notifikasi.js): peringatan saldo, atau info "kembali aman" 24 jam setelah status turun. */
export function itemLonceng(now = Date.now()) {
  const r = ringkas, s = statusDari(r); if (!r) return [];
  const tujuan = { jenis: "halaman", hash: "#pengaturan/biaya" }, hari = hariTeks(r), en = !!(window.ISLBahasa && window.ISLBahasa.baca() === "en");
  if (s === "bahaya" || s === "waspada") {
    const tgl0 = r.tglHabis ? tglTeks(r.tglHabis, { tahun: false }) : "", tgl = en ? tgl0.replace(/\b(Mei|Agu|Okt|Des)\b/, (b) => ({ Mei: "May", Agu: "Aug", Okt: "Oct", Des: "Dec" }[b])) : tgl0;
    const ket = hari !== null ? (en ? `Estimated empty ${tgl} (${hari} days left), balance ${rupiah(r.sisa)}. Tap to open System costs.` : `Perkiraan habis ${tgl} (${hari} hari lagi), sisa ${rupiah(r.sisa)}. Ketuk untuk membuka Biaya sistem.`)
      : (en ? `Balance ${rupiah(r.sisa)}, below 10% of the reference. Tap to open System costs.` : `Sisa ${rupiah(r.sisa)}, di bawah 10% saldo acuan. Ketuk untuk membuka Biaya sistem.`);
    return [{ id: "biayasistem:" + s, jenis: "halaman", grup: "sistem", level: s === "bahaya" ? "bahaya" : "warn", judul: en ? `Google Cloud balance: ${s === "bahaya" ? "Danger" : "Warning"}` : `Saldo Google Cloud: ${s === "bahaya" ? "Bahaya" : "Waspada"}`, ket, tujuan, aksi: en ? "Open System costs" : "Buka Biaya sistem" }];
  }
  const pada = ms(r.statusTerkirimPada);
  if (s === "aman" && r.statusTerkirim === "aman" && pada !== null && now - pada < AMAN_KEMBALI_MS)
    return [{ id: "biayasistem:" + s, jenis: "halaman", grup: "sistem", level: "info", judul: en ? "Google Cloud balance is safe again" : "Saldo Google Cloud kembali aman", ket: en ? `Balance ${rupiah(r.sisa)}. Tap to open System costs.` : `Sisa ${rupiah(r.sisa)}. Ketuk untuk membuka Biaya sistem.`, tujuan, aksi: en ? "Open System costs" : "Buka Biaya sistem" }];
  return [];
};

/** Lencana "!" pada menu Pengaturan (nav.js memanggilnya tiap renderNav dan tiap perubahan status). */
export function tandaiNav() {
  const a = document.querySelector('#app-nav a.nav-item[href$="#pengaturan"]'); if (!a) return;
  const s = peringatan(), ada = a.querySelector(".bx-lencana");
  if (!s) { if (ada) ada.remove(); return; }
  const t = s === "bahaya" ? "bahaya" : "waspada", teks = (window.ISLBahasa && window.ISLBahasa.baca() === "en") ? "Check system costs" : "Periksa biaya sistem";
  if (ada) { ada.className = `bx-lencana bx-lencana--${t}`; return; }
  a.insertAdjacentHTML("beforeend", `<i class="bx-lencana bx-lencana--${t}" role="img" aria-label="${teks}" title="${teks}">!</i>`);
}

export const dengarBiaya = (fn) => { pendengar.add(fn); if (ringkas !== null) fn(ringkas); return () => pendengar.delete(fn); };
const kelola = (u) => !!u && !!(window.__ISL_KELOLA ?? adalahMaster(u.email));

/** Mulai langganan (sekali). Hanya master dan admin; dicoba ulang sampai login dan peran siap. Berhenti dan mulai bersih bila sesi berakhir. */
export function pantauBiaya(n = 0) {
  const u = auth.currentUser;
  if (mulaiSudah && !u) { if (berhenti) berhenti(); berhenti = null; mulaiSudah = false; ringkas = null; galat = false; tandaiNav(); }
  if (mulaiSudah) return;
  if (!u || !kelola(u)) { if (n < 60 && (!u || window.__ISL_KELOLA === undefined)) setTimeout(() => pantauBiaya(n + 1), 500); return; }
  mulaiSudah = true;
  berhenti = onSnapshot(doc(db, "biaya_sistem", "ringkas"), (s) => {
    galat = false; ringkas = s.exists() ? s.data() : {};
    tandaiNav(); pendengar.forEach((fn) => fn(ringkas));
  }, (er) => { console.warn("Biaya sistem:", er && er.code); galat = true; pendengar.forEach((fn) => fn(ringkas)); });
}
