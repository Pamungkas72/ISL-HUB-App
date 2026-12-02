// Pengaturan > Tanda tangan email (hanya master): isian tanda tangan HTML untuk semua email Resend + pratinjau langsung.
// Disimpan di pengaturan_umum/tanda_tangan_email (aturan: firestore.rules). Pembuat HTML: tanda-tangan-email.js (salinan modul functions).
import { e, toast } from "./ui.js";
import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

let T = null, d = null, root = null, bhs = "id", sibuk = false, galat = ""; // d: draf isian (null = belum dibaca)
const KOLOM = [["nama", "Nama"], ["jabatan", "Jabatan (Indonesia)"], ["jabatanEn", "Jabatan (English)"], ["telp", "Telepon kantor"], ["wa", "Nomor WhatsApp"], ["email", "Email"], ["alamat", "Alamat"]];
const muatModul = () => (window.ISLTtd ? Promise.resolve(window.ISLTtd) : new Promise((ok, gagal) => { const s = document.createElement("script"); s.src = "js/tanda-tangan-email.js"; s.onload = () => ok(window.ISLTtd); s.onerror = () => gagal(new Error("Modul tanda tangan gagal dimuat.")); document.head.appendChild(s); }));
const pv = () => T.ttdHtml(d, bhs).split("https://system-marketing-bd-isl-2026.web.app/").join(""); // logo dari hosting yang sama saat pratinjau

function html() {
  if (galat) return `<h3>Tanda tangan email</h3><div class="mr-banner mr-banner--bahaya"><div>${e(galat)}</div></div>`;
  if (!d) return `<h3>Tanda tangan email</h3><div class="st-stat">Memuat…</div>`;
  const f = KOLOM.map(([k, l]) => `<label class="mr-f"><span>${l}</span><input type="text" data-ttd-f="${k}" maxlength="200" value="${e(d[k] || "")}"${k === "wa" ? ' inputmode="tel" placeholder="0812xxxxxxx"' : ""}>${k === "wa" ? "<small>Kosong = tombol WhatsApp disembunyikan.</small>" : ""}</label>`).join("");
  const ls = T.LAYANAN.map((x) => `<button type="button" class="mr-chip${d.layanan.includes(x[0]) ? " is-aktif" : ""}" data-ttd="layanan" data-v="${x[0]}" aria-pressed="${d.layanan.includes(x[0])}"><span aria-hidden="true">${x[1]}</span> ${e(x[2])}</button>`).join("");
  return `<h3>Tanda tangan email</h3><p class="mr-sub">Ditambahkan di bawah semua email otomatis (status pengiriman, laporan, pengingat). Bahasa tanda tangan mengikuti bahasa email.</p>
    <div class="ttd-form">${f}</div>
    <h4 class="in-h">Layanan yang ditampilkan</h4><div class="st-baris" style="flex-wrap:wrap">${ls}</div>
    <div class="st-baris"><button type="button" class="mr-btn mr-btn--utama" data-ttd="simpan" ${sibuk ? "disabled" : ""}>${sibuk ? "Menyimpan…" : "Simpan"}</button><button type="button" class="mr-btn" data-ttd="bawaan" ${sibuk ? "disabled" : ""}>Kembalikan ke bawaan</button></div>
    <h4 class="in-h">Pratinjau</h4><div class="st-baris"><button type="button" class="mr-chip${bhs === "id" ? " is-aktif" : ""}" data-ttd="bhs" data-v="id">Indonesia</button><button type="button" class="mr-chip${bhs === "en" ? " is-aktif" : ""}" data-ttd="bhs" data-v="en">English</button></div>
    <div class="ttd-kertas" id="ttd-pv" data-no-i18n>${pv()}</div>`;
}
const segar = () => { if (root && root.isConnected) root.innerHTML = html(); };
const segarPv = () => { const x = root && root.querySelector("#ttd-pv"); if (x) x.innerHTML = pv(); };

/** Dipanggil tiap render Pengaturan; el = kartu Tanda tangan email. */
export async function isiTtd(el) {
  root = el; segar();
  if (!el._pasang) { el._pasang = true; el.addEventListener("click", aksi); el.addEventListener("input", ketik); }
  if (d) return;
  try { T = await muatModul(); const s = await getDoc(doc(db, "pengaturan_umum", "tanda_tangan_email")); d = T.gabung(s.exists() ? s.data() : null); galat = ""; }
  catch (er) { galat = "Pengaturan belum bisa dibaca: " + (er.message || er.code || er); }
  segar();
}
function ketik(ev) { const k = ev.target.dataset && ev.target.dataset.ttdF; if (!k || !d) return; d[k] = ev.target.value; segarPv(); }
async function aksi(ev) {
  const t = ev.target.closest("[data-ttd]"); if (!t || !d || sibuk) return; const a = t.dataset.ttd;
  if (a === "layanan") { const v = t.dataset.v; d.layanan = d.layanan.includes(v) ? d.layanan.filter((x) => x !== v) : T.KUNCI_LAYANAN.filter((x) => x === v || d.layanan.includes(x)); t.classList.toggle("is-aktif", d.layanan.includes(v)); t.setAttribute("aria-pressed", d.layanan.includes(v)); segarPv(); }
  else if (a === "bhs") { bhs = t.dataset.v; segar(); }
  else if (a === "bawaan") { d = T.gabung(null); segar(); toast("Isian dikembalikan ke bawaan. Tekan Simpan untuk menerapkan."); }
  else if (a === "simpan") {
    const wa = String(d.wa || "").trim();
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return toast("Email tidak valid.", "bahaya");
    if (wa && !T.nomorWa(wa)) return toast("Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx.", "bahaya");
    const isi = {}; for (const [k] of KOLOM) isi[k] = String(d[k] || "").trim().slice(0, 200);
    sibuk = true; segar();
    try { await setDoc(doc(db, "pengaturan_umum", "tanda_tangan_email"), { ...isi, layanan: d.layanan, diubah: serverTimestamp() }); toast("<b>Tanda tangan email tersimpan.</b> Berlaku untuk email berikutnya (paling lambat 5 menit)."); }
    catch (er) { toast(`<b>Gagal menyimpan.</b> ${e(er.message || er.code || er)}`, "bahaya"); }
    sibuk = false; segar();
  }
}
