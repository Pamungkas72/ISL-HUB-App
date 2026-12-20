// Tab "Zona dan jadwal": template jadwal, penugasan template per karyawan, zona di peta (Leaflet), toleransi.
// Ditulis langsung ke Firestore (absensi_template, absensi_zona, absensi_penugasan, pengaturan/absensi); aturan: hanya pengurus.
import { e, toast, bukaLayer, tutupLayer, konfirmasiKetik } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { collection, doc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { K, muatDasar, zonaDari, jumlahOrang, templateKaryawanId, catatPeta, lepasPeta } from "./absensi-admin-data.js";
import { NAMA_HARI } from "./absensi-admin-hitung.js";
import { muatLeaflet, petaPin } from "./peta-pin.js";
import { gambar } from "./absensi-admin.js";

const Z = { dlg: null }; // dlg: peta dan lingkaran di dialog zona
const jam = (t) => `${t.mulai.replace(":", ".")}–${t.selesai.replace(":", ".")}`;
export const namaZona = (t) => (t.bebasLokasi ? "Semua lokasi (tanpa zona)" : (t.zonaIds || []).map((i) => (zonaDari(i) || {}).nama).filter(Boolean).join(", ") || "Belum ada zona");
const idBaru = (kol) => doc(collection(db, kol)).id;
const depoT = (t) => String(t.id).startsWith("depo-shift-"); // template shift DEPO diatur di tab Template DEPO
const hariTeks = (h) => ((h || []).length === 5 && [1, 2, 3, 4, 5].every((x) => h.includes(x)) ? "Sen–Jum" : (h || []).map((x) => NAMA_HARI[x]).join(", "));

export function gambarZona() {
  const tmpl = K.template.filter((t) => !depoT(t)).map((t) => `<div class="aa-trow"><span class="aa-trow__n"><b class="aa-nm">${e(t.nama)}</b><small class="aa-jb">${e(hariTeks(t.hari))}</small></span><span class="aa-trow__j">${e(jam(t))}</span><span class="aa-trow__z aa-jb" title="${e(namaZona(t))}">${e(namaZona(t))}</span><span class="aa-trow__o">${jumlahOrang(t.id)} karyawan</span><button type="button" class="mr-btn aa-btn-ik" data-aa="z-tmpl-ubah" data-id="${e(t.id)}" aria-label="Ubah template ${e(t.nama)}">${ikon("edit", 16)}<span class="aa-hdw-t">Ubah</span></button></div>`).join("");
  const kar = K.karyawan.filter((k) => k.sumber !== "depo").map((k) => `<div class="aa-krow"><label class="aa-krow__n" for="aa-pt-${e(k.uid)}"><b class="aa-nm">${e(k.nama)}</b><small class="aa-jb">${e(k.jabatan)}</small></label><select id="aa-pt-${e(k.uid)}" data-aa="z-penugasan" data-uid="${e(k.uid)}">${K.template.filter((t) => !depoT(t)).map((t) => `<option value="${e(t.id)}"${templateKaryawanId(k.uid) === t.id ? " selected" : ""}>${e(t.nama)}</option>`).join("")}</select></div>`).join("");
  const zona = K.zona.map((z) => `<div class="aa-zrow"><span class="aa-zrow__n"><b class="aa-nm">${e(z.nama)}</b></span><span>${e(z.radius)} m</span><button type="button" class="mr-btn aa-btn-ik" data-aa="z-zona-ubah" data-id="${e(z.id)}" aria-label="Ubah zona ${e(z.nama)}">${ikon("edit", 16)}</button></div>`).join("");
  return `<div class="aa-dua aa-zonatab">
    <section class="aa-blok aa-blok--lebar"><h3>Template jadwal</h3><p class="aa-cat">Tiap karyawan diberi satu template. Bawaan: Kantor.</p>
      <div class="aa-daftar">${tmpl}</div>
      <button type="button" class="mr-btn aa-tambah" data-aa="z-tmpl-baru">${ikon("plus", 16)} Tambah template</button>
      <h3 class="aa-h3b">Karyawan</h3><div class="aa-daftar">${kar || `<p class="aa-cat">Belum ada karyawan aktif.</p>`}</div></section>
    <div class="aa-kolom">
      <section class="aa-blok"><h3>Zona</h3><div class="aa-peta aa-peta--zona" id="aa-zpeta" role="img" aria-label="Peta zona absen"></div>
        <div class="aa-daftar">${zona || `<p class="aa-cat">Belum ada zona. Tambahkan zona kantor lebih dulu.</p>`}</div>
        <button type="button" class="mr-btn aa-tambah" data-aa="z-zona-baru">${ikon("plus", 16)} Tambah zona</button></section>
      <section class="aa-blok"><h3>Toleransi</h3><label class="mr-f"><span>Toleransi terlambat (menit)</span><input id="aa-tol" type="number" inputmode="numeric" min="0" max="60" value="${e(K.toleransi)}"></label>
        <button type="button" class="mr-btn aa-tambah" data-aa="z-tol">Simpan toleransi</button>
        <p class="aa-cat">Toleransi ${e(K.toleransi)} menit dan pengingat pulang (jam selesai dan +30 menit) berlaku untuk semua template. HRD dan master bisa mengubah.</p></section>
    </div></div>`;
}
/** Dipanggil setelah tab Zona digambar: peta semua zona. */
export async function sesudahZona() {
  const el = document.getElementById("aa-zpeta"); if (!el) return;
  let L; try { L = await muatLeaflet(); } catch (er) { el.innerHTML = '<p class="aa-cat galat-otomatis">Peta belum bisa dimuat.</p>'; return; }
  if (!el.isConnected) return;
  lepasPeta(el.parentElement);
  const m = catatPeta(L.map(el, { scrollWheelZoom: false, zoomControl: false, attributionControl: false }));
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(m);
  const css = getComputedStyle(document.documentElement), wr = [css.getPropertyValue("--navy").trim() || "#0A3D66", css.getPropertyValue("--accent").trim() || "#F7941D"], pts = [];
  K.zona.forEach((z, i) => { L.circle([z.lat, z.lng], { radius: z.radius, color: wr[i % 2], weight: 2, fillOpacity: 0.15 }).bindTooltip(e(z.nama)).addTo(m); pts.push([z.lat, z.lng]); });
  pts.length ? m.fitBounds(L.latLngBounds(pts).pad(0.6), { maxZoom: 16, animate: false }) : m.setView([-2.5, 118], 4, { animate: false });
  requestAnimationFrame(() => { if (el.isConnected) m.invalidateSize(); });
}

/* ---------- penugasan, toleransi ---------- */
async function simpanPenugasan(uid, tid) {
  const k = K.karyawan.find((x) => x.uid === uid), t = K.template.find((x) => x.id === tid);
  try { await setDoc(doc(db, "absensi_penugasan", uid), { templateId: tid }); K.penugasan[uid] = tid; toast(`Template <b>${e(t.nama)}</b> disimpan untuk <b>${e(k.nama)}</b>.`); }
  catch (er) { console.error(er); toast("<b>Template karyawan belum tersimpan.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); }
  gambar();
}
async function simpanToleransi() {
  const el = document.getElementById("aa-tol"), n = Number(el && el.value);
  if (!el || !Number.isInteger(n) || n < 0 || n > 60) return toast("Isi toleransi dengan angka 0 sampai 60 menit.", "bahaya");
  try { await setDoc(doc(db, "pengaturan", "absensi"), { toleransi: n }, { merge: true }); K.toleransi = n; toast(`Toleransi ${n} menit disimpan.`); }
  catch (er) { console.error(er); toast("<b>Toleransi belum tersimpan.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); }
  gambar();
}

/* ---------- dialog template ---------- */
function dialogTemplate(id) {
  const t = id ? K.template.find((x) => x.id === id) : { nama: "", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: false };
  const hari = [1, 2, 3, 4, 5, 6, 7].map((h) => `<label class="aa-cek aa-cek--pil"><input type="checkbox" data-hari="${h}"${(t.hari || []).includes(h) ? " checked" : ""}><span>${NAMA_HARI[h]}</span></label>`).join("");
  const zonas = K.zona.map((z) => `<label class="aa-cek"><input type="checkbox" data-zona="${e(z.id)}"${(t.zonaIds || []).includes(z.id) ? " checked" : ""}${t.bebasLokasi ? " disabled" : ""}><span>${e(z.nama)} <small>(${e(z.radius)} m)</small></span></label>`).join("") || `<p class="aa-cat">Belum ada zona. Tambahkan zona di kolom Zona dulu.</p>`;
  const bolehHapus = id && id !== "kantor" && !String(id).startsWith("depo-shift-");
  bukaLayer(`<header class="mr-panel__kepala"><div><h2>${id ? "Ubah template" : "Tambah template"}</h2></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></header>
    <div class="mr-panel__isi aa-form" data-id="${e(id || "")}">
      <label class="mr-f"><span>Nama template</span><input id="aa-tn" maxlength="40" value="${e(t.nama)}" autocomplete="off" placeholder="mis. Checker gudang"></label>
      <div class="aa-dua-f"><label class="mr-f"><span>Jam mulai</span><input id="aa-tm" type="time" value="${e(t.mulai)}"></label><label class="mr-f"><span>Jam selesai</span><input id="aa-ts" type="time" value="${e(t.selesai)}"></label></div>
      <fieldset class="aa-set"><legend>Hari kerja</legend><div class="aa-ceks">${hari}</div></fieldset>
      <fieldset class="aa-set"><legend>Lokasi absen</legend>
        <label class="aa-cek"><input type="checkbox" id="aa-tb" data-aa="z-bebas"${t.bebasLokasi ? " checked" : ""}><span>Semua lokasi (tanpa zona)</span></label>
        <div class="aa-zlist" id="aa-zlist">${zonas}</div></fieldset>
      <p class="aa-err" id="aa-terr" role="alert" hidden></p></div>
    <footer class="mr-panel__kaki">${bolehHapus ? `<button type="button" class="mr-btn aa-btn--tolak" data-aa="z-tmpl-hapus" data-id="${e(id)}">Hapus template</button>` : ""}<span class="mr-ruang"></span><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-aa="z-tmpl-simpan">Simpan</button></footer>`);
}
async function simpanTemplate() {
  const f = document.querySelector("#mr-layer .aa-form"); if (!f) return;
  const id = f.dataset.id, q = (s) => f.querySelector(s), err = q("#aa-terr");
  const nm = q("#aa-tn").value.trim(), mulai = q("#aa-tm").value, selesai = q("#aa-ts").value;
  const hari = [...f.querySelectorAll("[data-hari]:checked")].map((x) => Number(x.dataset.hari)), bebas = q("#aa-tb").checked, zonaIds = bebas ? [] : [...f.querySelectorAll("[data-zona]:checked")].map((x) => x.dataset.zona);
  const salah = !nm ? "Isi nama template." : K.template.some((x) => x.id !== id && x.nama.toLowerCase() === nm.toLowerCase()) ? "Nama template ini sudah dipakai. Pakai nama lain." : !mulai || !selesai || mulai === selesai ? "Isi jam mulai dan jam selesai yang berbeda." : !hari.length ? "Pilih minimal satu hari kerja." : !bebas && !zonaIds.length ? "Pilih minimal satu zona, atau centang Semua lokasi." : "";
  if (salah) { err.textContent = salah; err.hidden = false; return toast(salah, "bahaya"); }
  const tombol = f.parentElement.querySelector('[data-aa="z-tmpl-simpan"]'); tombol.disabled = true;
  try { await setDoc(doc(db, "absensi_template", id || idBaru("absensi_template")), { nama: nm, mulai, selesai, hari: hari.sort(), zonaIds, bebasLokasi: bebas }); tutupLayer(); toast(`Template <b>${e(nm)}</b> disimpan.`); await muatDasar(); }
  catch (er) { console.error(er); tombol.disabled = false; toast("<b>Template belum tersimpan.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); return; }
  gambar();
}
async function hapusTemplate(id) {
  const t = K.template.find((x) => x.id === id), n = jumlahOrang(id);
  if (!t || id === "kantor") return;
  if (n) return toast(`Template <b>${e(t.nama)}</b> masih dipakai ${n} karyawan. Pindahkan mereka ke template lain dulu.`, "bahaya");
  tutupLayer();
  if (!(await konfirmasiKetik("Hapus template?", `Template <b>${e(t.nama)}</b> (${e(jam(t))}) dihapus permanen. Karyawan tidak terpengaruh karena tidak ada yang memakainya.`, t.nama))) return;
  try { await deleteDoc(doc(db, "absensi_template", id)); toast(`Template <b>${e(t.nama)}</b> dihapus.`); await muatDasar(); }
  catch (er) { console.error(er); toast("<b>Template belum terhapus.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); }
  gambar();
}

/* ---------- dialog zona ---------- */
async function dialogZona(id) {
  const z = id ? zonaDari(id) : { nama: "", radius: 100, lat: null, lng: null };
  bukaLayer(`<header class="mr-panel__kepala"><div><h2>${id ? "Ubah zona" : "Tambah zona"}</h2></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></header>
    <div class="mr-panel__isi aa-form" data-id="${e(id || "")}" data-lat="${z.lat ?? ""}" data-lng="${z.lng ?? ""}">
      <label class="mr-f"><span>Nama zona</span><input id="aa-zn" maxlength="50" value="${e(z.nama)}" autocomplete="off" placeholder="mis. Gudang PT Sentosa"></label>
      <label class="mr-f"><span>Radius (meter)</span><input id="aa-zr" data-aa="z-radius" type="number" inputmode="numeric" min="20" max="2000" value="${e(z.radius)}"></label>
      <div class="mr-f"><span>Titik pusat zona</span><div class="aa-peta aa-peta--dlg" id="aa-zdlg" role="application" aria-label="Peta titik zona, klik untuk memindahkan"></div><small id="aa-ztitik">${z.lat != null ? `${Number(z.lat).toFixed(5)}, ${Number(z.lng).toFixed(5)}` : "Klik peta untuk menaruh titik zona."}</small></div>
      <p class="aa-err" id="aa-terr" role="alert" hidden></p></div>
    <footer class="mr-panel__kaki">${id ? `<button type="button" class="mr-btn aa-btn--tolak" data-aa="z-zona-hapus" data-id="${e(id)}">Hapus zona</button>` : ""}<span class="mr-ruang"></span><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-aa="z-zona-simpan">Simpan</button></footer>`, { onTutup: lepasDialogPeta });
  const f = document.querySelector("#mr-layer .aa-form"), el = document.getElementById("aa-zdlg"); if (!f || !el) return;
  const pins = z.lat != null ? [{ id: "z", label: "•", lat: z.lat, lng: z.lng }] : [];
  const geser = (_i, lat, lng) => { f.dataset.lat = lat; f.dataset.lng = lng; document.getElementById("aa-ztitik").textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`; lingkaran(); };
  const p = await petaPin(el, { pins, buatSaatKlik: { id: "z", label: "•" }, onGeser: geser }); if (!p) return;
  Z.dlg = { p, ling: null };
  function lingkaran() { const L = window.L, d = Z.dlg; if (!L || !d || f.dataset.lat === "") return; if (d.ling) d.p.m.removeLayer(d.ling); d.ling = L.circle([Number(f.dataset.lat), Number(f.dataset.lng)], { radius: Number(document.getElementById("aa-zr").value) || 100, color: "#1d5fd6", weight: 2, fillOpacity: 0.12 }).addTo(d.p.m); }
  lingkaran();
}
const lepasDialogPeta = () => { if (Z.dlg) { Z.dlg.p.hapus(); Z.dlg = null; } };
async function simpanZona() {
  const f = document.querySelector("#mr-layer .aa-form"); if (!f) return;
  const id = f.dataset.id, nm = f.querySelector("#aa-zn").value.trim(), r = Number(f.querySelector("#aa-zr").value), lat = f.dataset.lat === "" ? null : Number(f.dataset.lat), lng = f.dataset.lng === "" ? null : Number(f.dataset.lng), err = f.querySelector("#aa-terr");
  const salah = !nm ? "Isi nama zona." : K.zona.some((x) => x.id !== id && x.nama.toLowerCase() === nm.toLowerCase()) ? "Nama zona ini sudah dipakai. Pakai nama lain." : !Number.isFinite(r) || r < 20 || r > 2000 ? "Isi radius 20 sampai 2000 meter." : lat == null ? "Klik peta untuk menaruh titik zona." : "";
  if (salah) { err.textContent = salah; err.hidden = false; return toast(salah, "bahaya"); }
  const tombol = document.querySelector('#mr-layer [data-aa="z-zona-simpan"]'); tombol.disabled = true;
  try { await setDoc(doc(db, "absensi_zona", id || idBaru("absensi_zona")), { nama: nm, lat, lng, radius: Math.round(r) }); lepasDialogPeta(); tutupLayer(); toast(`Zona <b>${e(nm)}</b> disimpan.`); await muatDasar(); }
  catch (er) { console.error(er); tombol.disabled = false; toast("<b>Zona belum tersimpan.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); return; }
  gambar();
}
async function hapusZona(id) {
  const z = zonaDari(id), pakai = K.template.filter((t) => (t.zonaIds || []).includes(id));
  if (!z) return;
  if (pakai.length) return toast(`Zona <b>${e(z.nama)}</b> masih dipakai template ${pakai.map((t) => `<b>${e(t.nama)}</b>`).join(", ")}. Lepas dari template itu dulu.`, "bahaya");
  lepasDialogPeta(); tutupLayer();
  if (!(await konfirmasiKetik("Hapus zona?", `Zona <b>${e(z.nama)}</b> (radius ${e(z.radius)} m) dihapus permanen. Absen yang sudah tercatat tidak berubah.`, z.nama))) return;
  try { await deleteDoc(doc(db, "absensi_zona", id)); toast(`Zona <b>${e(z.nama)}</b> dihapus.`); await muatDasar(); }
  catch (er) { console.error(er); toast("<b>Zona belum terhapus.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); }
  gambar();
}

export function aksiZona(a, b) {
  if (a === "z-tmpl-baru") return dialogTemplate("");
  if (a === "z-tmpl-ubah") return dialogTemplate(b.dataset.id);
  if (a === "z-tmpl-simpan") return simpanTemplate();
  if (a === "z-tmpl-hapus") return hapusTemplate(b.dataset.id);
  if (a === "z-zona-baru") return dialogZona("");
  if (a === "z-zona-ubah") return dialogZona(b.dataset.id);
  if (a === "z-zona-simpan") return simpanZona();
  if (a === "z-zona-hapus") return hapusZona(b.dataset.id);
  if (a === "z-tol") return simpanToleransi();
}
export function ubahZona(a, b) {
  if (a === "z-penugasan") return simpanPenugasan(b.dataset.uid, b.value);
  if (a === "z-bebas") { const l = document.getElementById("aa-zlist"); if (l) l.querySelectorAll("input").forEach((x) => { x.disabled = b.checked; }); }
  if (a === "z-radius" && Z.dlg) { const f = document.querySelector("#mr-layer .aa-form"); if (f && f.dataset.lat !== "" && Z.dlg.ling) Z.dlg.ling.setRadius(Number(b.value) || 100); }
}
