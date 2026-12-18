// Chip ISL HUB (bawaan, form login.js tidak berubah) dan DEPO ISL di portal login.
// Memilih chip DEPO ISL langsung mengalihkan ke aplikasi DEPO (alamat dari pintu-depo.js); ISL HUB tidak memproses kredensial DEPO.
import { tujuanDepo } from "./pintu-depo.js";

const chipIsl = document.querySelector('.mob-chip[data-modul="isl"]'), chipDepo = document.querySelector('.mob-chip[data-modul="depo"]');
const panelIsl = document.getElementById("pintu-isl"), panelDepo = document.getElementById("pintu-depo"), info = document.getElementById("pintu-info");

function pilih(depo) {
  for (const [c, on] of [[chipIsl, !depo], [chipDepo, depo]]) { c.classList.toggle("is-pilih", on); c.setAttribute("aria-pressed", String(on)); }
  const tujuan = depo ? tujuanDepo() : ""; // dihitung dari konstanta; tidak ada URL atau parameter dari halaman
  if (tujuan) return void window.location.assign(tujuan); // form tetap tampil sampai halaman berpindah (tanpa kedipan kosong)
  panelIsl.classList.toggle("hidden", depo); panelDepo.classList.toggle("hidden", !depo);
  info.textContent = depo ? "Aplikasi DEPO belum tersedia. Hubungi admin ISL HUB." : "";
}
chipDepo.addEventListener("click", () => pilih(true));
chipIsl.addEventListener("click", () => pilih(false)); // fokus ke isian tetap ditangani login-portal.js
window.addEventListener("pageshow", (e) => { if (e.persisted) pilih(false); }); // kembali dari aplikasi DEPO: chip ISL HUB terpilih lagi
