// Dialog sandi sementara akun baru (tampil sekali): Salin pesan, Kirim via WhatsApp, Tutup. Dipakai Pengaturan > Akun dan akses dan Daily Job > Akun tim.
import { e } from "./ui.js";
import { linkWa, pesanAkunBaru } from "./kontak-admin.js";

/** d = { nama, email, sandi, kode, telepon, ket }; lembar = true: lembar bawah di HP. Selesai saat ditutup. */
export function dialogAkunBaru(d, { lembar = false } = {}) {
  return new Promise((selesai) => {
    const pesan = pesanAkunBaru(d), lapis = document.createElement("div"); lapis.className = "mr-konfirm" + (lembar ? " akt-lapis" : "");
    lapis.innerHTML = `<div class="mr-konfirm__kotak"><h3>Akun ${e(d.nama)} dibuat</h3><div class="mr-konfirm__isi">
      <p style="margin:0 0 6px"><b>${e(d.email)}</b>${d.kode ? ` · kode <b>${e(d.kode)}</b>` : ""}${d.ket ? ` · ${e(d.ket)}` : ""}</p>
      <p style="margin:0 0 4px" class="mr-sub">Kata sandi sementara (tampil sekali, tidak bisa dilihat lagi):</p>
      <input readonly id="db-sandi" value="${e(d.sandi)}" style="width:100%;box-sizing:border-box;font-family:monospace;font-size:18px" aria-label="Kata sandi sementara"></div>
      <div class="mr-konfirm__aksi"><button class="mr-btn" data-x="salin">Salin pesan</button>${d.telepon ? `<a class="mr-btn mr-btn--utama" href="${e(linkWa(d.telepon, pesan))}" target="_blank" rel="noopener">Kirim via WhatsApp</a>` : ""}<button class="mr-btn" data-x="tutup">Tutup</button></div></div>`;
    document.body.appendChild(lapis);
    const q = (x) => lapis.querySelector(x);
    q('[data-x="salin"]').onclick = async (ev) => { try { await navigator.clipboard.writeText(pesan); ev.target.textContent = "Tersalin"; } catch (_) { q("#db-sandi").select(); ev.target.textContent = "Salin manual"; } };
    q('[data-x="tutup"]').onclick = () => { lapis.remove(); selesai(); };
  });
}
