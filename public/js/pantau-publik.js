// Halaman pantau customer (pantau.html?t=TOKEN): tanpa login, callable djPantau. Posisi terakhir = tombol Google Maps (tanpa peta tersemat/kunci API).
import { e, tokenDariUrl, panggil, alasanDari, pesanDari, waktuTeks, waktuMs, tahapHtml, titikAktif, labelRute } from "./driver-umum.js";

const root = document.getElementById("dr-root"), galat = document.getElementById("dr-galat"), token = tokenDariUrl();
let timer = null;

function tidakAktif(er) {
  const a = alasanDari(er); clearInterval(timer);
  const isi = a === "kedaluwarsa" ? "Tautan pantau ini sudah berakhir. Hubungi admin Tracking ISL bila perlu tautan baru." : a === "dicabut" ? "Tautan pantau ini sudah dicabut. Hubungi admin Tracking ISL." : "Tautan tidak ditemukan. Periksa kembali tautan yang Anda terima.";
  root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>Tautan sudah tidak aktif</h1><p class="dr__mu">${isi}</p></section>`;
}

// Komunikasi satu arah lewat admin Tracking: tombol WhatsApp hanya bila ada nomor valid di snapshot.
const kontak = (s) => (/^62\d{7,13}$/.test(s.kontakAdmin || "") ? `<a class="dr-btn dr-btn--garis" href="${e("https://wa.me/" + s.kontakAdmin + "?text=" + encodeURIComponent("Halo admin Tracking ISL, saya ingin menanyakan pengiriman " + (s.noDo || "")))}" target="_blank" rel="noopener noreferrer">💬 Hubungi admin Tracking ISL</a>` : "");
function gambar(r) {
  const s = r.snapshot, T = titikAktif(s), batal = s.status === "batal", sel = !batal && T.length > 0 && T.every((x) => x.selesai);
  const chip = batal ? ["Dibatalkan", "bahaya"] : sel ? ["Terkirim", "ok"] : ["Dalam perjalanan", "w"];
  const posisi = r.posisi ? `<a class="dr-btn dr-btn--garis" href="${e(r.posisi.maps)}" target="_blank" rel="noopener noreferrer">📍 Buka di Google Maps</a><p class="dr__mu">Posisi terakhir diperbarui <b data-no-i18n>${e(waktuMs(r.posisi.w))}</b></p>` : `<p class="dr__mu">Posisi truk belum tersedia.</p>`;
  root.innerHTML = `<section class="dr-kartu"><p class="dr-merek">ISL · Pantau pengiriman</p><h1 class="dr-judul" data-no-i18n>${e(s.noDo || "Pengiriman")}</h1><p class="dr__mu" data-no-i18n>${e(s.customer)}${labelRute(s) ? " · " + e(labelRute(s)) : ""}</p>
    <span class="dr-chip dr-chip--${chip[1]}">${chip[0]}</span>${tahapHtml(s, s.status)}</section>
    ${sel ? `<div class="dr-ok" role="status">Barang sudah diterima. Tautan pantau berakhir.</div>` : `<section class="dr-kartu"><h2 class="dr-h2">Posisi truk</h2>${posisi}</section>`}
    <section class="dr-kartu"><div class="dr-titik__i"><span class="dr-chip">🚚</span><span class="dr-titik__t"><b data-no-i18n>${e(s.driver)} · ${e(s.plat)}</b></span></div></section>
    <section class="dr-kartu"><h2 class="dr-h2">Perjalanan</h2><ul class="dr-titik">${T.map((x) => { const w = x.selesai || x.mulai || x.tiba; return `<li class="dr-titik__i"><span class="dr-chip${x.selesai ? " dr-chip--ok" : w ? " dr-chip--w" : ""}">${x.selesai ? "✓" : x.t === "P" ? "Muat" : "Bongkar"}</span><span class="dr-titik__t"><b data-no-i18n>${e(x.nama)}</b><small data-no-i18n>${e(x.kota)}</small></span><small class="dr__mu" data-no-i18n>${e(waktuTeks(w))}</small></li>`; }).join("")}</ul></section>
    ${kontak(s)}
    <p class="dr__mu dr-kaki">Tanpa login. Tarif, vendor, dan nomor driver tidak ditampilkan. Pertanyaan lewat admin Tracking ISL.</p>`;
  document.getElementById("dr-info").textContent = "Pantau";
  if (sel || batal) clearInterval(timer);
}

async function muat(awal) {
  try { gambar(await panggil("djPantau", { token })); galat.hidden = true; }
  catch (er) { if (alasanDari(er)) return tidakAktif(er); if (awal) root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>Gagal memuat</h1><p class="dr__mu">Periksa sinyal, lalu buka tautan lagi.</p></section>`; galat.textContent = pesanDari(er); galat.hidden = false; }
}
if (!token) tidakAktif({ details: { alasan: "tidak-ada" } });
else { muat(true); timer = setInterval(() => muat(false), 60000); } // posisi baru tiap 5 menit dari driver; cek tiap menit
