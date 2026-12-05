// Pengaturan > Integrasi (hanya master): kunci Google Maps untuk jarak & tol Kalkulator Uang Jalan dan titik peta Lokasi.
// Kunci hanya ditulis ke pengaturan_server/google (server-only); status dibaca lewat callable, kunci tidak pernah kembali ke klien.
import { e, $, toast } from "./ui.js";
import { app, db } from "./firebase-config.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { rp, durasiTeks } from "./uang-jalan-hitung.js";

let st = null, memuat = false, sibuk = "", hasilUji = null, root = null, nama = ""; // st: null = belum dibaca, false = gagal
const fn = (n) => httpsCallable(getFunctions(app, "asia-southeast2"), n);
const wkt = (t) => new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
const olehTeks = (v) => { const n = window.__islNama && v ? window.__islNama.namaDari({ email: v, nama: v }) : v; return n && n !== "—" && !String(n).includes("@") ? n : "-"; }; // nama lewat direktori; email lama tidak ditampilkan
const galat = (er) => `<b>Gagal.</b> ${e(er.message || er.code || er)}`;

function html() {
  const status = st === null ? "Memeriksa status…" : st === false ? '<span class="galat-otomatis">Status belum bisa dibaca.</span>' : st.ada ? `<span class="st-badge st-badge--ok">Tersimpan</span> diubah ${st.diubahPada ? e(wkt(st.diubahPada)) : "-"} oleh ${e(olehTeks(st.diubahOleh))}` : `<span class="st-badge">Belum diisi</span>`;
  return `<h3>Integrasi</h3><p class="mr-sub in-p">Jarak, tol, dan titik peta dihitung Google Maps. Kunci hanya disimpan di server dan tidak pernah ditampilkan lagi.</p>
    <h4 class="in-h">Kunci Google Maps</h4><div class="st-stat" id="in-status">${status}</div>
    <label class="mr-f"><span>${st && st.ada ? "Ganti kunci" : "Kunci API"}</span><input type="password" id="in-kunci" autocomplete="new-password" spellcheck="false" placeholder="${st && st.ada ? "Kosongkan bila tidak diganti" : "Tempel kunci API"}"></label>
    <div class="st-baris"><button type="button" class="mr-btn mr-btn--utama" data-in="simpan" ${sibuk ? "disabled" : ""}>${sibuk === "simpan" ? "Menyimpan…" : "Simpan"}</button><button type="button" class="mr-btn" data-in="uji" ${sibuk || !(st && st.ada) ? "disabled" : ""}>${sibuk === "uji" ? "Menguji…" : "Uji kunci"}</button></div>
    <div class="st-stat" id="in-hasil" role="status">${hasilUji || ""}</div>
    <p class="mr-sub in-p">Uji kunci menghitung rute Cikarang → Tanjung Priok dengan kunci yang tersimpan (tarif Google asli, tanpa cache). Aktifkan Routes API dan Geocoding API di Google Cloud.</p>`;
}
const segar = () => { if (root && root.isConnected) root.innerHTML = html(); };
async function muatStatus() {
  if (memuat) return; memuat = true;
  try { st = (await fn("statusKunciGoogle")()).data || false; } catch (er) { st = false; }
  memuat = false; segar();
}

/** Dipanggil tiap render Pengaturan; el = kartu Integrasi, info = { nama }. */
export function isiIntegrasi(el, info) {
  root = el; nama = info.nama || ""; segar();
  if (st === null) muatStatus();
  if (!el._pasang) { el._pasang = true; el.addEventListener("click", aksi); }
}
async function aksi(ev) {
  const t = ev.target.closest("[data-in]"); if (!t || sibuk) return;
  if (t.dataset.in === "simpan") {
    const kunci = String(($("#in-kunci") || {}).value || "").trim();
    if (!kunci) return toast("Isi kunci API dulu.", "bahaya");
    if (/\s/.test(kunci) || kunci.length < 20) return toast("Kunci tidak terlihat benar. Salin ulang dari Google Cloud Console.", "bahaya");
    sibuk = "simpan"; hasilUji = null; segar();
    try { await setDoc(doc(db, "pengaturan_server", "google"), { apiKey: kunci, diubahOleh: nama, diubahPada: serverTimestamp() }); toast("<b>Kunci Google Maps tersimpan.</b> Coba dengan Uji kunci."); st = null; }
    catch (er) { toast(galat(er), "bahaya"); }
    sibuk = ""; segar(); muatStatus();
  } else if (t.dataset.in === "uji") {
    sibuk = "uji"; hasilUji = null; segar();
    try {
      const r = (await fn("ujiKunciGoogle")()).data;
      hasilUji = `<span class="st-badge st-badge--ok">Kunci berfungsi</span> Cikarang → Tanjung Priok: ${e(String(r.jarakKm).replace(".", ","))} km · ${e(durasiTeks(r.durasiMenit))} · ${r.tolGol1 === null || r.tolGol1 === undefined ? "tol: Google tidak memberi tarif" : "tol Gol I " + e(rp(r.tolGol1))}<br>${r.petaAktif === true ? '<span class="st-badge st-badge--ok">Maps Static API: aktif</span>' : r.petaAktif === false ? '<span class="st-badge st-badge--warn">Maps Static API: belum aktif</span> Aktifkan di Google Cloud agar PDF Uang Jalan memuat peta.' : "Maps Static API: belum bisa dipastikan"}`;
    } catch (er) { toast(`<b>Uji kunci gagal.</b> ${e(er.message || er.code || er)}`, "bahaya"); }
    sibuk = ""; segar();
  }
}
