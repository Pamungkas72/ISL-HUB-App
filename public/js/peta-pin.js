// Peta mini Leaflet dengan pin yang bisa digeser atau dipindah lewat klik peta, dan alamat yang mengikuti pin (reverse geocode, tidak menimpa ketikan manual).
// Dipakai form fasilitas Lokasi dan panel Rute Uang Jalan. Callable geocodeAlamat: functions/geocode.js.
import { e, toast } from "./ui.js";
import { app } from "./firebase-config.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";

let LF = null;
export const muatLeaflet = () => LF || (LF = new Promise((ok, gagal) => {
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css"; document.head.appendChild(css);
  const js = document.createElement("script"); js.src = "vendor/leaflet/leaflet.js"; js.onload = () => ok(window.L); js.onerror = () => { LF = null; gagal(new Error("Gagal memuat peta")); }; document.head.appendChild(js);
}));
export const panggil = async (nama, data) => (await httpsCallable(getFunctions(app, "asia-southeast2"), nama)(data)).data;
export const warnaTema = (v, d) => (getComputedStyle(document.documentElement).getPropertyValue(v) || "").trim() || d;

/** pins: [{ id, label, lat, lng }]; buatSaatKlik: { id, label } (pin dibuat di klik pertama bila belum ada). onGeser(id, lat, lng) dipanggil setelah pin berpindah. */
export async function petaPin(el, { pins = [], garis = null, buatSaatKlik = null, onGeser = () => {} }) {
  let L; try { L = await muatLeaflet(); } catch (er) { el.innerHTML = '<p class="ujr-pesan galat-otomatis">Peta belum bisa dimuat. Periksa koneksi, lalu muat ulang.</p>'; return null; }
  if (!el.isConnected) return null;
  const m = L.map(el, { scrollWheelZoom: false, zoomControl: true }), mk = {}; m.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
  let line = null;
  const buat = (id, label, lat, lng) => {
    const x = L.marker([lat, lng], { draggable: true, title: `Geser pin ${label}`, alt: `Pin ${label}`, icon: L.divIcon({ className: `pp-pin pp-pin--${id}`, html: `<span>${e(label)}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(m);
    x.on("dragend", () => { const p = x.getLatLng(); onGeser(id, p.lat, p.lng); }); mk[id] = x;
  };
  pins.forEach((p) => buat(p.id, p.label, p.lat, p.lng));
  const fit = () => { const t = Object.values(mk).map((x) => x.getLatLng()).concat(line ? line.getLatLngs() : []); if (t.length > 1) m.fitBounds(L.latLngBounds(t), { padding: [28, 28], maxZoom: 16 }); else if (t.length) m.setView(t[0], 16); else m.setView([-2.5, 118], 4); };
  const setGaris = (a) => { if (line) m.removeLayer(line); line = a && a.length > 1 ? L.polyline(a, { color: warnaTema("--mr-info", "#1d5fa8"), weight: 5, opacity: 0.9 }).addTo(m) : null; };
  setGaris(garis); fit();
  m.on("click", (ev) => { // klik peta memindahkan pin terdekat (atau membuat pin pertama)
    const ids = Object.keys(mk);
    if (!ids.length) { if (!buatSaatKlik) return; buat(buatSaatKlik.id, buatSaatKlik.label, ev.latlng.lat, ev.latlng.lng); return onGeser(buatSaatKlik.id, ev.latlng.lat, ev.latlng.lng); }
    const id = ids.reduce((a, b) => (m.distance(ev.latlng, mk[a].getLatLng()) <= m.distance(ev.latlng, mk[b].getLatLng()) ? a : b));
    mk[id].setLatLng(ev.latlng); onGeser(id, ev.latlng.lat, ev.latlng.lng);
  });
  requestAnimationFrame(() => m.invalidateSize()); const ro = window.ResizeObserver ? new ResizeObserver(() => { if (el.isConnected && m._loaded) m.invalidateSize(); }) : null; if (ro) ro.observe(el); // panel bertahap: ukuran berubah saat tahap dibuka
  return { m, fit, setGaris, pos: (id) => (mk[id] ? mk[id].getLatLng() : null), setPin: (id, lat, lng) => { if (mk[id]) mk[id].setLatLng([lat, lng]); else buat(id, (buatSaatKlik && buatSaatKlik.label) || "•", lat, lng); }, geserKe: (id, lat, lng) => { if (mk[id]) { mk[id].setLatLng([lat, lng]); onGeser(id, lat, lng); } },
    hapus: () => { if (ro) ro.disconnect(); try { m.remove(); } catch (er) { /* sudah dilepas */ } } };
}

/** Alamat mengikuti pin: setelah pin berhenti (>= tunda ms) isi `input` dengan alamat pin, kecuali sudah diedit manual: tampilkan saran yang bisa diklik di `saran`. */
export function alamatIkutPin({ input, saran, tunda = 650 }) {
  let t = 0, kotor = !!input.value.trim(), usulan = "", prog = false, no = 0;
  const set = (v) => { prog = true; input.value = v; input.dispatchEvent(new Event("input", { bubbles: true })); prog = false; kotor = false; saran.hidden = true; };
  input.addEventListener("input", () => { if (!prog) kotor = true; });
  saran.addEventListener("click", (ev) => { if (ev.target.closest("[data-saran]")) set(usulan); });
  return {
    set, bersih: () => { kotor = false; saran.hidden = true; no++; clearTimeout(t); }, // batalkan reverse geocode yang menggantung
    geser(lat, lng) {
      clearTimeout(t); const mine = ++no;
      t = setTimeout(async () => {
        try {
          const r = await panggil("geocodeAlamat", { lat, lng }); if (mine !== no || !input.isConnected || !r.alamatFormat) return;
          if (kotor && input.value.trim()) { usulan = r.alamatFormat; saran.innerHTML = `Pakai alamat dari pin: <button type="button" class="mr-link" data-saran>${e(r.alamatFormat)}</button>`; saran.hidden = false; }
          else set(r.alamatFormat);
        } catch (er) { toast(`<b>Alamat dari pin belum bisa dicari.</b><br>${e(er.message || er.code || er)}`, "bahaya"); }
      }, tunda);
    },
  };
}
