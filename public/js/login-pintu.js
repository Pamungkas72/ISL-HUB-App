// Chip ISL HUB dan DEPO ISL di portal login: chip menukar form DI TEMPAT (tanpa navigasi). Alur DEPO baru jalan setelah Masuk (login-depo.js).
// Chip dipilih lewat #depo / #isl, lalu pilihan terakhir (localStorage). Kontrak: docs/kesepakatan/serah-terima-isl-hub-chip-depo.md
import { K_CHIP, chipAwal } from "./pintu-depo.js";

const chipIsl = document.querySelector('.mob-chip[data-modul="isl"]'), chipDepo = document.querySelector('.mob-chip[data-modul="depo"]');
const panelIsl = document.getElementById("pintu-isl"), panelDepo = document.getElementById("pintu-depo");
const simpan = () => { try { return localStorage.getItem(K_CHIP) || ""; } catch (_) { return ""; } };

function pilih(depo, { fokus = false, ingat = true } = {}) {
  for (const [c, on] of [[chipIsl, !depo], [chipDepo, depo]]) { c.classList.toggle("is-pilih", on); c.setAttribute("aria-pressed", String(on)); }
  panelIsl.classList.toggle("hidden", depo); panelDepo.classList.toggle("hidden", !depo);
  if (ingat) { try { localStorage.setItem(K_CHIP, depo ? "depo" : "isl"); } catch (_) { /* tanpa penyimpanan: tidak diingat */ } history.replaceState(null, "", location.pathname + location.search + (depo ? "#depo" : "#isl")); }
  if (fokus) { const f = panelDepo.classList.contains("hidden") ? null : [document.getElementById("dp-email"), document.getElementById("dp-mk-nama")].find((x) => x && x.offsetParent); if (f) f.focus(); }
}
chipDepo.addEventListener("click", () => pilih(true, { fokus: true }));
chipIsl.addEventListener("click", () => pilih(false)); // fokus ke isian ISL HUB ditangani login-portal.js
window.addEventListener("hashchange", () => { if (/^#(depo|isl)$/.test(location.hash)) pilih(location.hash === "#depo", { ingat: false }); });
pilih(chipAwal(location.hash, simpan()) === "depo", { ingat: false }); // keadaan awal tanpa mengubah alamat
