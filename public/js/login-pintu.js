// Chip ISL HUB (bawaan, form login.js tidak berubah) dan DEPO ISL di portal login.
// DEPO ISL tidak memproses kredensial di sini: hanya tombol pengalihan ke aplikasi DEPO (alamat dari pintu-depo.js).
import { tujuanDepo } from "./pintu-depo.js";

const chipIsl = document.querySelector('.mob-chip[data-modul="isl"]'), chipDepo = document.querySelector('.mob-chip[data-modul="depo"]');
const panelIsl = document.getElementById("pintu-isl"), panelDepo = document.getElementById("pintu-depo");
const lanjut = document.getElementById("pintu-lanjut"), info = document.getElementById("pintu-info");

function pilih(depo) {
  for (const [c, on] of [[chipIsl, !depo], [chipDepo, depo]]) { c.classList.toggle("is-pilih", on); c.setAttribute("aria-pressed", String(on)); }
  panelIsl.classList.toggle("hidden", depo); panelDepo.classList.toggle("hidden", !depo);
  if (!depo) return;
  const ada = !!tujuanDepo();
  lanjut.disabled = !ada; info.textContent = ada ? "" : "Aplikasi DEPO belum tersedia. Hubungi admin ISL HUB."; info.classList.toggle("hidden", ada);
}
chipDepo.addEventListener("click", () => pilih(true));
chipIsl.addEventListener("click", () => pilih(false)); // fokus ke isian tetap ditangani login-portal.js
// tujuan dihitung dari konstanta saat diklik; tidak ada URL atau parameter dari halaman
lanjut.addEventListener("click", () => { const u = tujuanDepo(); if (u) window.location.assign(u); });
