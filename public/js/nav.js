// ===========================================================
// NAV RENDER — baca nav-config.js, gambar ke <nav id="app-nav">.
// Halaman baru tinggal punya <nav id="app-nav"></nav> kosong,
// tidak perlu tulis ulang daftar menu tiap halaman.
// ===========================================================
import { MODUL_NAV, levelAkses, itemTersembunyi } from "./akses.js";
import { navItems as semuaNav, logoutIcon, SEMBUNYI_PERAN } from "./nav-config.js";
import { logoutUser } from "./auth.js";
import { absensiAktif } from "./fitur.js";
import "./cadangan.js";
import { pasangLonceng } from "./notifikasi.js";
import { tandaiNav } from "./biaya-sistem-status.js";
import { gulirTetap } from "./gulir-tetap.js";

const IKON_TEMA = {
  otomatis: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  terang: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  gelap: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
};
// Sidebar desktop: < 1280px selalu rel ikon (melebar saat disorot); >= 1280px penuh kecuali pengguna melipatnya (disimpan per perangkat).
const KUNCI_SIDEBAR = "islhub-sidebar";
const pilihanLipat = () => { try { return localStorage.getItem(KUNCI_SIDEBAR) === "lipat"; } catch (e) { return false; } };
const sidebarLipat = () => innerWidth < 1280 || pilihanLipat();
const simpanSidebar = (lipat) => { try { localStorage.setItem(KUNCI_SIDEBAR, lipat ? "lipat" : "buka"); } catch (e) { /* abaikan: browser tanpa penyimpanan */ } };
/* Status dilipat dipegang di <html> (kelas sb-lipat, sudah dipasang skrip di head), jadi tidak ada lompatan lebar saat pindah halaman. */
function aturSidebar(lipat) {
  document.documentElement.classList.toggle("sb-lipat", lipat);
  const tombol = document.getElementById("btn-sidebar"), pin = document.getElementById("btn-sidebar-pin");
  if (!tombol) return;
  tombol.setAttribute("aria-expanded", lipat ? "false" : "true");
  tombol.title = lipat ? "Buka menu" : "Lipat menu";
  tombol.setAttribute("aria-label", tombol.title);
  if (pin) { pin.setAttribute("aria-pressed", lipat ? "false" : "true"); pin.title = lipat ? "Sematkan menu" : "Lepas sematan menu"; pin.setAttribute("aria-label", pin.title); }
}
// Ikon garis untuk bilah bawah HP (desktop tetap memakai ikon isi dari nav-config).
const IKON_HP = {
  beranda: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  "master-rate": '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  quotation: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  customer: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3.2 3.2 0 0 1 0 6M18 14c2 .6 3 2.6 3 6"/>',
  dailyjob: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m1 9 2 2 4-4"/>',
  absensi: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pengaturan: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/>',
};
const ikonGanda = (item) => `<svg class="ik-d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>` +
  (IKON_HP[item.id] ? `<svg class="ik-hp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IKON_HP[item.id]}</svg>` : `<svg class="ik-hp ik-isi" viewBox="0 0 24 24">${item.icon}</svg>`);
const NAMA_TEMA = { otomatis: "Tema: ikut perangkat", terang: "Tema: terang", gelap: "Tema: gelap" };
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

// Tombol tema + Keluar di bilah atas: selalu terlihat, termasuk di HP.
function pasangTombolAtas() {
  const bar = document.querySelector(".app-topbar");
  if (!bar) return;
  let kanan = bar.querySelector(".app-topbar__kanan");
  if (!kanan) {
    kanan = document.createElement("div");
    kanan.className = "app-topbar__kanan";
    const user = bar.querySelector(".app-topbar__user");
    if (user) { user.replaceWith(kanan); kanan.appendChild(user); } else bar.appendChild(kanan);
  }
  kanan.querySelectorAll(".tb-btn:not(.tb-btn--lonceng)").forEach((b) => b.remove());
  const tema = window.ISLTema ? window.ISLTema.baca() : "otomatis";
  kanan.insertAdjacentHTML("beforeend",
    `<button type="button" class="tb-btn" id="btn-tema" title="${NAMA_TEMA[tema]} (klik untuk ganti)" aria-label="${NAMA_TEMA[tema]}">${svg(IKON_TEMA[tema])}</button>
     <button type="button" class="tb-btn tb-btn--keluar" id="btn-logout-atas" title="Keluar dari akun" aria-label="Keluar">${svg(logoutIcon)}<span>Keluar</span></button>`);
  pasangLonceng(kanan);
  const bhs = window.ISLBahasa ? window.ISLBahasa.baca() : "id"; // tombol cepat bahasa: hanya desktop (CSS), di kiri lonceng
  kanan.insertAdjacentHTML("afterbegin", `<button type="button" class="tb-btn tb-btn--bahasa" id="btn-bahasa" title="${bhs === "en" ? "Display language: English (click for Indonesia)" : "Bahasa tampilan: Indonesia (klik untuk English)"}" aria-label="${bhs === "en" ? "Display language" : "Bahasa tampilan"}">🌐 ${bhs.toUpperCase()}</button>`);
  // anggota Daily Job (peran dj) tidak punya menu Beranda/Absen: tombol Absen hari ini di bilah atas, ikon saja di HP
  // tersembunyi bawaan: tombol baru dipasang setelah saklar Absensi terbukti aktif (tanpa kedipan)
  if (window.__ISL && window.__ISL.peran === "dj") absensiAktif().then((on) => on && kanan.isConnected && !kanan.querySelector("#btn-absen-dj") && kanan.insertAdjacentHTML("afterbegin", `<a class="tb-btn tb-btn--absen" href="#absen" id="btn-absen-dj" title="Absen hari ini" aria-label="Absen hari ini">${svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')}<span>Absen hari ini</span></a>`));
  kanan.querySelector("#btn-bahasa").addEventListener("click", () => { if (window.ISLBahasa) window.ISLBahasa.set(bhs === "en" ? "id" : "en"); });
  kanan.querySelector("#btn-tema").addEventListener("click", () => { if (window.ISLTema) { window.ISLTema.berikut(); pasangTombolAtas(); } });
  kanan.querySelector("#btn-logout-atas").addEventListener("click", keluar);
}
async function keluar() { await logoutUser(); window.location.href = "index.html"; }

export function renderNav(activeId) {
  const nav = document.getElementById("app-nav");
  if (!nav) return;
  const peran = (window.__ISL_PROFIL && window.__ISL_PROFIL.peran) || "";
  const profilNav = window.__ISL_PROFIL || null;
  const navItems = semuaNav.filter((i) => !itemTersembunyi(profilNav, i) && !(MODUL_NAV[i.id] && profilNav && levelAkses(profilNav, MODUL_NAV[i.id]) === 0)); // izin per modul: yang dimatikan tidak tampil

  const lipat = sidebarLipat();
  const brand = `<button type="button" class="app-nav__brand" id="btn-sidebar" aria-expanded="${lipat ? "false" : "true"}" title="${lipat ? "Buka menu" : "Lipat menu"}">ISL <span>HUB</span></button>
    <button type="button" class="nav-pin" id="btn-sidebar-pin" aria-pressed="${lipat ? "false" : "true"}">${svg('<path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>')}</button>`;

  const items = navItems
    .map((item) => {
      const isActive = item.id === activeId;
      const isDisabled = item.status === "coming-soon";
      const classes = [
        "nav-item",
        isActive ? "is-active" : "",
        isDisabled ? "is-disabled" : "",
        item.sub ? "nav-item--sub" : "",
      ].join(" ").trim();

      const badge = isDisabled
        ? `<span class="nav-item__badge">Segera</span>`
        : "";

      if (isDisabled) {
        return `<li><span class="${classes}" title="Belum tersedia — menyusul di fase berikutnya">
          ${ikonGanda(item)}
          <span class="nav-item__teks">${item.label}</span>${badge}
        </span></li>`;
      }

      return `<li><a class="${classes}" href="${item.href}" title="${item.label}" aria-label="${item.label}"${isActive ? ' aria-current="page"' : ""}>
        ${ikonGanda(item)}
        <span class="nav-item__teks">${item.label}</span>
      </a></li>`;
    })
    .join("");

  const footer = `<div class="app-nav__footer">
    <button class="nav-item" id="btn-logout" type="button" title="Keluar" aria-label="Keluar">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${logoutIcon}</svg>
      <span class="app-nav__footer-label">Keluar</span>
    </button>
  </div>`;

  // HP: bilah bawah melayang berisi semua halaman, digeser kanan-kiri; tab aktif menampilkan nama.
  nav.innerHTML = `${brand}<ul class="app-nav__list">${items}</ul>${footer}`;
  aturSidebar(lipat);
  // Halaman tujuan menu di-prefetch supaya pindah halaman di HP tidak mulai dari nol.
  for (const h of new Set(navItems.map((i) => i.href).filter((h) => h && h !== "#").map((h) => h.split("#")[0]))) {
    if (!document.querySelector(`link[rel="prefetch"][href="${h}"]`)) { const l = document.createElement("link"); l.rel = "prefetch"; l.href = h; document.head.appendChild(l); }
  }
  for (const id of ["btn-sidebar", "btn-sidebar-pin"]) document.getElementById(id).addEventListener("click", () => { const baru = !pilihanLipat(); simpanSidebar(baru); aturSidebar(sidebarLipat()); });
  if (!window.__sbUkur) { window.__sbUkur = 1; matchMedia("(min-width:1280px)").addEventListener("change", () => aturSidebar(sidebarLipat())); } // jendela dibelah/dilebarkan: ikut otomatis
  // tab aktif digeser ke tengah bilah (HP)
  const list = nav.querySelector(".app-nav__list"), aktif = list.querySelector(".is-active");
  if (aktif && list.scrollWidth > list.clientWidth) list.scrollLeft = aktif.offsetLeft - (list.clientWidth - aktif.offsetWidth) / 2;

  document.getElementById("btn-logout").addEventListener("click", keluar);
  pasangTombolAtas();
  tandaiNav(); // lencana "!" Biaya sistem (master/admin) bertahan setelah menu digambar ulang
  pasangKeyboardHP();
}

/* Render ulang tanpa mengganggu kolom yang sedang diketik: elemen yang sedang fokus (dan induknya) dipertahankan,
   bagian lain diganti. Dipakai pencarian yang menyaring daftar sambil mengetik, supaya keyboard HP tidak tertutup. */
export function morphKecualiFokus(root, html) {
  const a = document.activeElement;
  if (!root || !a || !root.contains(a) || a === root) { root.innerHTML = html; return; }
  const t = document.createElement(root.tagName); t.innerHTML = html;
  const samakan = (live, baru) => {
    const L = [...live.childNodes], B = [...baru.childNodes];
    if (L.length !== B.length) {
      // jumlah anak berbeda: anak yang berisi kolom fokus TIDAK dipindah; anak lain diganti sesuai susunan baru
      const lf = L.find((n) => n.nodeType === 1 && n.contains(a)), sel = a.id ? "#" + CSS.escape(a.id) : null;
      const bi = sel ? B.findIndex((n) => n.nodeType === 1 && (n.matches(sel) || n.querySelector(sel))) : -1;
      if (!lf || bi < 0 || (lf !== a && !samakan(lf, B[bi]))) return false;
      L.forEach((n) => { if (n !== lf) live.removeChild(n); });
      for (let i = 0; i < bi; i++) live.insertBefore(B[i].cloneNode(true), lf);
      const ref = lf.nextSibling; for (let i = bi + 1; i < B.length; i++) live.insertBefore(B[i].cloneNode(true), ref);
      return true;
    }
    for (let i = 0; i < L.length; i++) {
      const l = L[i], b = B[i];
      if (l.nodeType === 1 && l.contains(a)) {
        if (b.nodeType !== 1 || b.tagName !== l.tagName) return false;
        // atribut elemen yang difokus tetap diperbarui (mis. aria-pressed kartu KPI), isinya tidak disentuh
        [...b.attributes].forEach((x) => { if (l.getAttribute(x.name) !== x.value) l.setAttribute(x.name, x.value); });
        if (l !== a && !samakan(l, b)) return false;
      } else if (!(l.nodeType === 3 && b.nodeType === 3 && l.data === b.data) && !(l.isEqualNode && l.isEqualNode(b))) live.replaceChild(b.cloneNode(true), l);
    }
    return true;
  };
  if (!samakan(root, t)) { const id = a.id, pos = a.selectionStart; root.innerHTML = html; const n = id && document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
}
window.ISLMorph = (root, html) => gulirTetap(root, () => morphKecualiFokus(root, html));

/* HP: saat mengetik, menu bawah disembunyikan agar tidak menutupi kolom isian */
let kbPasang = false;
function pasangKeyboardHP() {
  if (kbPasang) return; kbPasang = true;
  const kecil = () => matchMedia("(max-width:760px)").matches;
  // Hanya kolom ketik (keyboard muncul). Select, centang, tombol, dan kolom tanggal tidak dihitung.
  const isian = (el) => el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]):not([type=range]):not([type=color]):not([type=date]):not([readonly]),textarea:not([readonly])') && !el.closest(".mr-konfirm");
  let tKetik = null;
  document.addEventListener("focusin", (e) => {
    if (!kecil() || !isian(e.target)) return;
    document.body.classList.add("kb-buka");
    // setelah keyboard terbuka, pastikan kolom yang diketik tidak tertutup
    clearTimeout(tKetik); const el = e.target;
    tKetik = setTimeout(() => { if (document.activeElement !== el) return; const vv = window.visualViewport, h = vv ? vv.height : innerHeight, r = el.getBoundingClientRect(); if (r.bottom > h - 8 || r.top < 8) el.scrollIntoView({ block: "center", behavior: "smooth" }); }, 320);
  });
  document.addEventListener("focusout", () => setTimeout(() => { if (!isian(document.activeElement)) document.body.classList.remove("kb-buka"); }, 150));
}
