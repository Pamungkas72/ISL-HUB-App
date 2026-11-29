// Rekening vendor (pembayaran Cash) di Daily Job Tracking (murni + html, diuji tests/unit/daily-job-rekening.test.mjs). Rekening baru otomatis masuk profil vendor di master (Cloud Function).
import { e } from "./ui.js";

export const BANK = ["BCA", "Mandiri", "BNI", "BRI", "BSI", "CIMB Niaga", "Permata", "Danamon", "OCBC", "Maybank", "Jago", "SeaBank", "Lainnya"];
export const norm = (s) => String(s || "").toLowerCase().replace(/\b(pt|cv|ud)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
export const digit = (s) => String(s || "").replace(/\D/g, "");
export const idRek = (vendor, noRek) => `${norm(vendor)}_${digit(noRek)}`;
/** Rekening terdaftar untuk satu vendor. */
export const daftar = (semua, vendor) => (semua || []).filter((r) => r.kunciVendor === norm(vendor));
export const rekBaru = (semua, vendor, noRek) => !!digit(noRek) && !(semua || []).some((r) => r.id === idRek(vendor, noRek));
/** Dokumen dj_vendor_rek. */
export const dokumen = (kelompokId, vendor, { bank, noRekening, namaPemilik }, oleh) => ({ kelompokId, kunciVendor: norm(vendor), vendor: String(vendor).trim(), bank: String(bank || "").trim(), noRekening: String(noRekening).trim(), namaPemilik: String(namaPemilik || "").trim(), dibuat: Date.now(), oleh });
const ket = (r) => `${e(r.bank)} · ${e(r.noRekening)} · a.n. ${e(r.namaPemilik)}`;
/** Blok rekening di panel pembayaran: pilih rekening terdaftar atau isi baru. cur = rekening yang dipakai sebelumnya pada job ini. */
export function htmlRekening(semua, vendor, cur) {
  const l = daftar(semua, vendor), c = cur || {}, pil = l.find((r) => digit(r.noRekening) === digit(c.noRekening));
  return `<fieldset class="dj-rek"><legend>Rekening vendor tujuan transfer</legend>
  ${l.length ? `<label class="mr-f"><span>Rekening terdaftar</span><select id="djp-rek"><option value="">Rekening baru</option>${l.map((r) => `<option value="${e(r.id)}" data-b="${e(r.bank)}" data-n="${e(r.noRekening)}" data-a="${e(r.namaPemilik)}"${pil && pil.id === r.id ? " selected" : ""}>${ket(r)}</option>`).join("")}</select></label>` : ""}
  <div class="dj-g2t"><label class="mr-f"><span>Bank *</span><input id="djp-bank" list="djp-banks" value="${e(c.bank || "")}" autocomplete="off"><datalist id="djp-banks">${BANK.map((b) => `<option value="${b}">`).join("")}</datalist></label><label class="mr-f"><span>No. rekening *</span><input id="djp-norek" inputmode="numeric" value="${e(c.noRekening || "")}" autocomplete="off"></label></div>
  <label class="mr-f"><span>Nama pemilik rekening *</span><input id="djp-nama" value="${e(c.namaPemilik || "")}" autocomplete="off"></label>
  <small class="mr-sub">Rekening baru otomatis tercatat di profil vendor (master). Vendor yang belum ada dibuatkan draf, profil lengkapnya diisi master.</small></fieldset>`;
}
