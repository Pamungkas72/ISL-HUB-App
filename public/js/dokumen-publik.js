// Halaman dokumen publik /b/<token> (dokumen.html): tanpa login, baca satu dokumen dj_dok_bagi/{token} (aturan server: hanya bila aktif dan belum kedaluwarsa).
import { db } from "./firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const root = document.getElementById("dr-root"), galat = document.getElementById("dr-galat");
const ENT = { isl: ["PT Indo Sukses Logistik", () => window.__ISL_LOGO || ""], lpc: ["PT Liani Prima Cahaya Logistik", () => "img/logo-lpcl.jpg"] };
const token = (location.pathname.startsWith("/b/") && location.pathname.split("/")[2]) || "";
let D = null, blobCache = null;

function pesan(judul, isi) { root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>${e(judul)}</h1><p class="dr__mu">${e(isi)}</p></section>`; }
const tidakAktif = () => pesan("Dokumen tidak tersedia", "Tautan ini tidak ditemukan, sudah kedaluwarsa, atau dicabut. Minta pengirim membagikan tautan yang baru.");
const gagal = (t) => { galat.textContent = t; galat.hidden = false; };
const namaFile = () => (String(D.no || D.judul || "dokumen").replace(/[^\w.-]+/g, "_") || "dokumen") + ".pdf";
const urlAman = (u) => /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/system-marketing-bd-isl-2026\.firebasestorage\.app\/o\/dailyjob%2F/.test(String(u || "")); // hanya PDF Daily Job di bucket sendiri

// Ambil PDF sebagai blob (butuh CORS bucket); bila gagal, pemanggil memakai cadangan buka tab.
async function ambilBlob() {
  if (blobCache) return blobCache;
  const r = await fetch(D.pdfUrl); if (!r.ok) throw new Error("fetch");
  return (blobCache = await r.blob());
}
const bukaTab = () => window.open(D.pdfUrl, "_blank", "noopener");

async function unduh(btn) {
  btn.disabled = true;
  try { const u = URL.createObjectURL(await ambilBlob()), a = document.createElement("a"); a.href = u; a.download = namaFile(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
  catch { bukaTab(); }
  btn.disabled = false;
}
async function cetak(btn) {
  btn.disabled = true;
  try {
    const u = URL.createObjectURL(await ambilBlob()), f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; f.src = u;
    f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { bukaTab(); } setTimeout(() => { f.remove(); URL.revokeObjectURL(u); }, 60000); };
    document.body.appendChild(f);
  } catch { bukaTab(); }
  btn.disabled = false;
}
async function bagikan() {
  const url = location.href;
  if (navigator.share) { try { await navigator.share({ title: D.judul || "Dokumen", text: D.no || "", url }); return; } catch (er) { if (er && er.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); gagal("Tautan disalin."); } catch { gagal("Salin tautan dari bilah alamat peramban."); }
}

function tampil() {
  const [nmEnt, logo] = ENT[D.ent] || ENT.isl, ada = urlAman(D.pdfUrl);
  document.title = (D.judul || "Dokumen") + " — ISL HUB";
  root.innerHTML = `<section class="dr-kartu"><div class="dk-kop"><img class="dk-logo" src="${e(logo())}" alt="" /><div class="dk-kop__t"><p class="dr-merek" data-no-i18n>${e(nmEnt)}</p><h1 class="dr-judul" data-no-i18n>${e(D.judul || "Dokumen")}</h1><span class="dk-no" data-no-i18n>${e(D.no || "")}</span></div></div>
    <div class="dk-aksi"><button type="button" class="dr-btn" id="dk-unduh"${ada ? "" : " disabled"}>⬇ Unduh PDF</button><button type="button" class="dr-btn dr-btn--garis" id="dk-cetak"${ada ? "" : " disabled"}>🖨 Cetak</button><button type="button" class="dr-btn dr-btn--garis" id="dk-bagi">↗ Bagikan</button></div></section>
    <section class="dr-kartu dk-pv">${ada ? `<iframe src="${e(D.pdfUrl)}" title="Pratinjau dokumen" referrerpolicy="no-referrer"></iframe>` : `<p class="dr__mu dk-pv__kosong">Pratinjau belum tersedia.</p>`}</section>
    <p class="dr__mu dr-kaki">Tanpa login. Dokumen resmi diterbitkan melalui ISL HUB.</p>`;
  document.getElementById("dr-info").textContent = "Dokumen";
  document.getElementById("dk-unduh").onclick = (ev) => unduh(ev.currentTarget);
  document.getElementById("dk-cetak").onclick = (ev) => cetak(ev.currentTarget);
  document.getElementById("dk-bagi").onclick = bagikan;
}

(async () => {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return tidakAktif();
  try {
    const s = await getDoc(doc(db, "dj_dok_bagi", token));
    if (!s.exists()) return tidakAktif();
    D = s.data(); tampil();
  } catch (er) { console.warn(er); tidakAktif(); }
})();
