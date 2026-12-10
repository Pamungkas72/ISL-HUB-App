// Lembar "Bagikan dan cetak" untuk semua dokumen terbit (BAST, nanti SJ/BA): lembar bawah di HP, dialog di desktop.
// Tautan pendek dibuat pemanggil lewat tautanBagi(); di sini: Salin, WhatsApp, Bagikan file PDF (HP), Email (desktop), Unduh PDF, Cetak.
import { e, toast } from "./ui.js";

const hp = () => matchMedia("(max-width: 760px)").matches;
const IK = { wa: "🟢", bagi: "📤", mail: "✉️", unduh: "⬇️", cetak: "🖨️" };

/** opsi: { judul, no, url (tautan pendek), blob (PDF, boleh kosong), pdfUrl (cadangan bila tanpa blob), namaFile, sub } */
export function bukaBagikan(opsi) {
  const { judul, no, url, namaFile = "dokumen.pdf", sub = "" } = opsi; let blob = opsi.blob || null;
  document.getElementById("bagi-lapis")?.remove();
  const mobile = hp(), teks = `${judul} ${no} telah terbit. Lihat/unduh: ${url}`;
  const dapatBlob = async () => { if (blob) return blob; if (!opsi.pdfUrl) return null; try { const r = await fetch(opsi.pdfUrl); if (!r.ok) return null; blob = await r.blob(); } catch (_) { return null; } return blob; };
  const bisaBerkas = () => !!(navigator.canShare && navigator.share && typeof File !== "undefined");
  const tombol = (k, ik, l, s) => `<button type="button" class="bagi-b" data-bg="${k}"><i>${ik}</i><span><b>${l}</b><small>${s}</small></span></button>`;
  const el = document.createElement("div"); el.id = "bagi-lapis"; el.className = "bagi-lapis";
  el.innerHTML = `<div class="bagi-kotak" role="dialog" aria-modal="true" aria-label="Bagikan dan cetak">
    <div class="bagi-h"><span><b>Bagikan dan cetak</b><small>${e([no, sub].filter(Boolean).join(" · "))}</small></span><button type="button" class="bagi-x" data-bg="x" aria-label="Tutup">✕</button></div>
    <div class="bagi-url"><code>${e(url)}</code><button type="button" class="bagi-salin" data-bg="salin">Salin</button></div>
    <div class="bagi-g">${tombol("wa", IK.wa, "WhatsApp", mobile ? "File PDF + tautan" : "Tautan + ringkasan")}${mobile ? tombol("bagi", IK.bagi, "Bagikan file PDF", "Email, Telegram, Drive") : tombol("mail", IK.mail, "Email", "Tautan ke dokumen")}${tombol("unduh", IK.unduh, "Unduh PDF", "A4, siap arsip")}${tombol("cetak", IK.cetak, "Cetak", (mobile ? "Printer HP" : "Printer kantor") + " · A4")}</div>
    <p>${mobile ? "Di HP, WhatsApp dan Bagikan mengirim file PDF langsung, disertai tautan." : "Di desktop, WhatsApp mengirim tautan; untuk file, pakai Unduh PDF lalu lampirkan."} Tautan membuka PDF tanpa login.</p></div>`;
  document.body.appendChild(el);
  const tutup = () => { el.remove(); document.removeEventListener("keydown", esc); }, esc = (ev) => { if (ev.key === "Escape") tutup(); };
  document.addEventListener("keydown", esc);
  const berkas = async () => { const b = await dapatBlob(); return b ? new File([b], namaFile, { type: "application/pdf" }) : null; };
  const aksi = {
    x: tutup,
    async salin() { try { await navigator.clipboard.writeText(url); toast("Tautan disalin."); } catch (_) { toast("Salin tautan dari kotak di atas.", "bahaya"); } },
    async wa() {
      if (mobile && bisaBerkas()) { const f = await berkas(); if (f && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: teks, title: `${judul} ${no}` }); return; } catch (er) { if (er && er.name === "AbortError") return; } } }
      window.open("https://wa.me/?text=" + encodeURIComponent(teks), "_blank", "noopener");
    },
    async bagi() {
      const f = await berkas();
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: teks, title: `${judul} ${no}` }); return; } catch (er) { if (er && er.name === "AbortError") return; } }
      if (navigator.share) { try { await navigator.share({ text: teks, url, title: `${judul} ${no}` }); } catch (_) { /* dibatalkan */ } } else toast("Bagikan file belum didukung di peramban ini. Pakai Unduh PDF.", "bahaya");
    },
    mail() { location.href = `mailto:?subject=${encodeURIComponent(`${judul} ${no}`)}&body=${encodeURIComponent(teks)}`; },
    async unduh() {
      const b = await dapatBlob();
      if (!b) { if (opsi.pdfUrl) window.open(opsi.pdfUrl, "_blank", "noopener"); else toast("PDF belum tersedia.", "bahaya"); return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = namaFile; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    },
    async cetak() {
      const b = await dapatBlob();
      if (!b) { if (opsi.pdfUrl) window.open(opsi.pdfUrl, "_blank", "noopener"); else toast("PDF belum tersedia.", "bahaya"); return; }
      const u = URL.createObjectURL(b), fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; fr.src = u;
      fr.onload = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (_) { window.open(u, "_blank"); } setTimeout(() => { fr.remove(); URL.revokeObjectURL(u); }, 60000); };
      document.body.appendChild(fr);
    },
  };
  el.addEventListener("click", (ev) => { if (ev.target === el) return tutup(); const t = ev.target.closest("[data-bg]"); if (t && aksi[t.dataset.bg]) aksi[t.dataset.bg](); });
  const f = el.querySelector("[data-bg=salin]"); if (f) f.focus();
  return { tutup };
}
