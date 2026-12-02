// Ingatkan PIC dari daftar Daily Job (murni selain HTML, diuji tests/asap/uji-dj-ingatkan.js): satu ketukan, pesan bawaan, lewat WhatsApp, Email, atau Notifikasi.
import { e } from "./ui.js";
import { aktif } from "./daily-job-hitung.js";

export const JEDA_MS = 30 * 60e3; // sama dengan server (functions/dailyjob-ingatkan.js)
export const NAMA_KANAL = { wa: "WhatsApp", email: "Email", notif: "Notifikasi" };
const norm = (t) => String(t ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const svg = (d) => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IKON = { wa: svg('<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.5z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8c-.8-.4-1.6-1.2-2-2l.8-.8-1-2z"/>'), email: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'), notif: svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7z"/><path d="M10 20a2 2 0 0 0 4 0"/>') };
const LABEL_HP = { wa: "WA", email: "Email", notif: "Notif" };

/** 08xxxx / +62xxxx / 8xxxx -> 628xxxx; kosong bila tidak ada digit. */
export const nomorWa = (t) => { let d = String(t || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("0")) d = "62" + d.slice(1); else if (d.startsWith("8")) d = "62" + d; return d; };
/** Boleh diingatkan: job belum selesai/batal dan punya PIC; tingkat >= 2 (kepala divisi, admin, master). */
export const bolehIngatkan = (j, tingkat, lihatSaja = false) => !lihatSaja && tingkat >= 2 && aktif(j) && !!norm(j.pic);
/** Menit tersisa sebelum kanal ini boleh dipakai lagi untuk job ini (0 = boleh). */
export const sisaJeda = (j, kanal, now = Date.now()) => { const l = +((j.pengingatTerakhir || {})[kanal]) || 0; return now - l < JEDA_MS ? Math.ceil((JEDA_MS - (now - l)) / 60e3) : 0; };
/** Akun PIC: anggota aktif kelompok job dengan nama sama, lalu master (bisa jadi PIC di semua kelompok). Hasil: akun, "ganda" bila nama kembar, atau null. */
export const cariAkun = (pic, anggota, master) => { const n = norm(pic), cari = (d) => (d || []).filter((x) => norm(x.nama) === n && x.status === "aktif"); for (const d of [anggota, master]) { const a = cari(d); if (a.length > 1) return "ganda"; if (a.length) return a[0]; } return null; };
/** Pesan bawaan ke PIC; tgl dan ket sudah berupa teks ("30 Nov 2026", "terlambat 2 hari"). */
export const pesanIngat = (pic, judul, tgl, ket, pengirim) => `Halo ${pic}, mohon segera selesaikan job "${judul}" (target ${tgl}, ${ket}). Terima kasih. — ${pengirim}`;
export const urlWa = (telepon, teks) => `https://wa.me/${nomorWa(telepon)}?text=${encodeURIComponent(teks)}`;

/** Tiga tombol ikon kecil (desktop): WA, Email, Notif, masing-masing dengan tooltip. */
export function htmlIkonIngat(j, now = Date.now()) {
  return `<span class="dj-ing">${Object.keys(NAMA_KANAL).map((k) => { const s = sisaJeda(j, k, now), t = `Ingatkan lewat ${NAMA_KANAL[k]}`; return `<button type="button" class="dj-ing__b dj-ing__b--${k}${s ? " is-jeda" : ""}" data-dj="ing-${k}" data-id="${e(j.id)}" data-tip="${t}" aria-label="${t}">${IKON[k]}</button>`; }).join("")}</span>`;
}
/** Tombol geser kiri (HP): label pendek, sebelum Hapus. Bentuk sama dengan item `kanan` di barisJob: [aksi, ikon, label, kelas]. */
export const tombolGeserIngat = () => Object.keys(NAMA_KANAL).map((k) => ["ing-" + k, null, LABEL_HP[k], "ing-" + k, IKON[k]]);
