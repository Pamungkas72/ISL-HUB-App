// Pengaturan Tracking: satu halaman di Daily Job kelompok Tracking (kesepakatan: docs/kesepakatan/tracking-inspeksi-bast.md; prototipe bast-ba-sj.html).
// Desktop: menu bagian di kiri, isi di kanan. HP: daftar bagian lalu detail (tombol ‹). Hak per peran (Ops lihat; Head dan Admin Tracking mengubah semua kecuali Hak akses; Akun tim Admin dan Master; hapus hanya Master): daily-job-atur-hitung.js.
// Bagian Akun tim: daily-job-akun-tim.js.
// Data: dj_atur/{kelompok} (aturan Firestore memeriksa hak per kunci). Dibaca juga oleh BAST (checklist), SJ/DO (kontak), dan tautan bagikan (masa berlaku) lewat muatAtur/aturDari.
import { e, toast, konfirmasi, angka } from "./ui.js";
import { db } from "./firebase-config.js";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteField, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as H from "./daily-job-atur-hitung.js";
import { UN } from "./daily-job-bast-hitung.js";
import { daftarJenis } from "./daily-job-ba-hitung.js";
import { htmlAkunTim } from "./daily-job-akun-tim.js";

const CACHE = {}, MUAT = {};
const X = { c: null, kel: "", sec: "", unit: "cdd", areas: null, isi: {}, kotor: false, sibuk: false, baDaftar: null, galatToast: false };

/* ---------- data ---------- */
export const aturDari = (kelId) => CACHE[kelId] || {};
/** Baca dj_atur/{kel} sekali (cache); paksa = baca ulang. Galat baca tidak menghentikan pemanggil: kembali {} (bawaan). */
export async function muatAtur(kelId, paksa = false) {
  if (!kelId) return {};
  if (CACHE[kelId] && !paksa) return CACHE[kelId];
  if (!MUAT[kelId]) MUAT[kelId] = getDoc(doc(db, "dj_atur", kelId)).then((s) => { CACHE[kelId] = (s.exists() ? s.data() : {}) || {}; }).catch((err) => { console.warn("Pengaturan Tracking belum terbaca:", err); CACHE[kelId] = CACHE[kelId] || {}; if (!X.galatToast) { X.galatToast = true; toast("Pengaturan Tracking belum bisa dibaca; memakai nilai bawaan.", "peringatan"); } }).finally(() => { delete MUAT[kelId]; });
  await MUAT[kelId]; return CACHE[kelId];
}
const ref = () => doc(db, "dj_atur", X.kel);
const tulis = (o) => setDoc(ref(), { ...o, diubah: serverTimestamp(), diubahOleh: X.c.u.uid }, { merge: true });

/* ---------- peran ---------- */
const kelObj = () => X.c.kel || {};
const peran = () => H.peranAtur({ master: !!(window.__ISL_MASTER || (window.__ISL && window.__ISL.master)), kelola: !!X.c.kelola, kepala: (kelObj().kepala || []).includes(X.c.u.uid), adminKel: (kelObj().adminKel || []).includes(X.c.u.uid), lihatSaja: !!X.c.lihatSaja });
const PENJELAS = { Ops: "Ops hanya melihat pengaturan, tetapi boleh membuat dan menerbitkan BAST, Inspeksi, BA, dan SJ/DO di lapangan.", "Admin Tracking": "Admin Tracking mengatur semua pengaturan kelompok kecuali Hak akses. Akun tim hanya dilihat; hapus hanya oleh Master.", Head: "Head mengatur semua pengaturan kelompok kecuali Hak akses. Akun tim hanya dilihat; hapus hanya oleh Master.", Admin: "Admin mengatur semua, termasuk membuat akun dan mengubah jabatan. Hapus hanya oleh Master.", Master: "Master mengatur semua dan satu-satunya yang boleh menghapus." };

/* ---------- penyusun HTML ---------- */
const kunciChip = (min) => `<span class="at-kn" title="Hanya ${e(H.labelKunci(min))} yang boleh mengubah">🔒 ${e(H.labelKunci(min))}</span>`;
const aksiSimpan = (ok, hapus) => `<div class="at-aksi">${hapus ? `<button type="button" class="dk-btn at-b" data-at="reset" style="color:var(--danger)">${e(hapus)}</button>` : ""}${ok ? `<button type="button" class="dk-btn dk-btn--a at-b" data-at="simpan"${X.sibuk ? " disabled" : ""}>${X.sibuk ? "Menyimpan…" : "Simpan"}</button>` : ""}</div>`;

function htmlCek(ok, master) {
  const u = X.unit, atur = aturDari(X.kel);
  if (!X.areas) X.areas = H.cekEfektif(atur, u);
  const dis = ok ? "" : " disabled", L = X.areas;
  const kartu = L.map((a, i) => `<div class="at-kartu at-ar"><div class="at-br"><input class="at-in at-in--b" data-at-b="${i}" value="${e(a.n)}" aria-label="Nama area"${dis}>${ok ? `<button type="button" class="at-ib" data-at="up" data-x="${i},-1" title="Naik" aria-label="Naikkan area">↑</button><button type="button" class="at-ib" data-at="dn" data-x="${i},-1" title="Turun" aria-label="Turunkan area">↓</button>${master ? `<button type="button" class="at-ib at-ib--x" data-at="del" data-x="${i},-1" title="Hapus area" aria-label="Hapus area">✕</button>` : ""}` : ""}</div>
    ${a.items.map((it, j) => `<div class="at-br"><input class="at-in" data-at-b="${i}.${j}" value="${e(it)}" aria-label="Nama item"${dis}>${ok ? `<button type="button" class="at-ib" data-at="up" data-x="${i},${j}" title="Naik" aria-label="Naikkan item">↑</button><button type="button" class="at-ib" data-at="dn" data-x="${i},${j}" title="Turun" aria-label="Turunkan item">↓</button>${master ? `<button type="button" class="at-ib at-ib--x" data-at="del" data-x="${i},${j}" title="Hapus item" aria-label="Hapus item">✕</button>` : ""}` : ""}</div>`).join("")}
    ${ok ? `<div class="at-br"><input class="at-in" data-at-n="${i}" placeholder="Item baru di ${e(a.n)}" aria-label="Item baru di ${e(a.n)}"><button type="button" class="dk-btn at-b" data-at="addi" data-x="${i}">+ Item</button></div>` : ""}</div>`).join("");
  return `<div class="at-kartu"><div class="at-lbl">Jenis unit</div><div class="at-chips">${Object.entries(UN).map(([k, v]) => `<button type="button" class="at-chp${u === k ? " on" : ""}" data-at="unit" data-x="${k}">${e(v.n)}</button>`).join("")}</div>
    <p class="at-cat">Berlaku untuk BAST baru. BAST yang sudah dibuat tidak berubah.${H.cekKustom(atur, u) ? " Checklist jenis unit ini sudah disesuaikan." : " Memakai daftar bawaan."}${master ? "" : " Hapus item atau area hanya oleh Master."}</p></div>
    <div class="at-grid">${kartu}</div>
    ${ok ? `<div class="at-kartu"><div class="at-lbl">Tambah area</div><div class="at-br"><input class="at-in" id="at-na" placeholder="Nama area baru" aria-label="Nama area baru"><button type="button" class="dk-btn at-b" data-at="adda">+ Area</button></div></div>` : ""}
    ${aksiSimpan(ok, master && H.cekKustom(atur, u) ? "Kembalikan ke bawaan…" : "")}`;
}
function htmlBa(ok) {
  const d = daftarJenis(X.baDaftar || []);
  return `<div class="at-kartu"><div class="at-lbl">Jenis berita acara aktif</div><ul class="at-ul">${d.map((j) => `<li><b>${e(j.nama)}</b><span class="at-cat">${j.custom ? "Buatan kelompok" : "Bawaan"}</span></li>`).join("")}</ul>
    <p class="at-cat">Template jenis BA dibuat dan diubah di layar Berita acara${ok ? "" : " (oleh Head, Admin, Master)"}.</p>${X.c.bukaBa ? `<div class="at-aksi"><button type="button" class="dk-btn dk-btn--a at-b" data-at="buka-ba">Buka Berita acara</button></div>` : ""}</div>`;
}
function htmlField(k, ok, master) {
  const a = aturDari(X.kel), isi = X.isi[k] || (X.isi[k] = Object.fromEntries(H.FLD[k].map(([id, , t]) => { const v = H.nilai(a, k, id); return [id, t === "number" && v > 999 ? angka(v) : String(v)]; })));
  const hapus = master && a[k] ? "Kembalikan ke bawaan…" : "";
  return `<div class="at-kartu">${H.FLD[k].map(([id, l, t, , o]) => `<label class="at-f"><span class="at-lbl">${e(l)}</span><span class="at-fw"><input class="at-in" data-at-f="${k}.${id}" value="${e(isi[id])}" ${t === "number" ? 'inputmode="numeric"' : ""}${o.maks ? ` maxlength="${o.maks}"` : ""}${ok ? "" : " disabled"}>${o.satuan ? `<em>${e(o.satuan)}</em>` : ""}</span></label>`).join("")}${aksiSimpan(ok, hapus)}</div>`;
}
function htmlUnit(ok, master) {
  const a = aturDari(X.kel), isi = X.isi.unit || (X.isi.unit = Object.fromEntries(Object.keys(UN).map((u) => [u, H.catatanUnit(a, u)])));
  return `<div class="at-kartu">${Object.entries(UN).map(([k, v]) => `<label class="at-f"><span class="at-lbl">${e(v.n)} <small>${e(H.ringkasBan(k))}</small></span><span class="at-fw"><input class="at-in" data-at-f="unit.${k}" value="${e(isi[k])}" maxlength="${H.CATATAN_MAKS}" placeholder="Catatan penggerak atau ban (opsional)"${ok ? "" : " disabled"}></span></label>`).join("")}
    <p class="at-cat">Jumlah ban per jenis unit mengikuti denah BAST dan belum bisa diubah di sini.</p>${aksiSimpan(ok, master && a.unit ? "Kembalikan ke bawaan…" : "")}</div>`;
}
function htmlAkses() {
  const m = H.matriksAkses();
  return `<div class="at-kartu"><div class="at-tw"><table class="at-tbl"><thead><tr><th>Pengaturan</th>${H.PERAN.map((p) => `<th>${p}</th>`).join("")}</tr></thead><tbody>${m.map(([t, r]) => `<tr><td>${e(t)}</td>${H.PERAN.map((p) => `<td>${r[p]}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="at-cat">Head dan Admin Tracking mengubah semua bagian kecuali Hak akses; membuat akun dan mengubah jabatan: Admin dan Master. Hapus data apa pun: hanya Master. Dokumen BAST, Inspeksi, BA, dan SJ/DO boleh dibuat semua peran; Ops membuatnya langsung di lapangan.</p></div>`;
}
function htmlInfo(k) { return `<div class="at-kartu">${H.INFO[k].map(([l, v]) => `<div class="at-f"><span class="at-lbl">${e(l)}</span><div class="at-nilai">${e(v)}</div></div>`).join("")}<p class="at-cat">Diatur sistem. Awalan nomor per kelompok belum bisa diubah di sini.</p></div>`; }

function htmlIsi(sec) {
  const [k, t, d, min] = H.bagianDari(sec), p = peran(), ok = H.bisa(p, min), master = p === "Master";
  let isi;
  if (k === "cek") isi = htmlCek(ok, master); else if (k === "ba") isi = htmlBa(ok); else if (k === "unit") isi = htmlUnit(ok, master);
  else if (k === "akses") isi = htmlAkses(); else if (k === "akun") isi = htmlAkunTim(X.c); else if (H.INFO[k]) isi = htmlInfo(k); else isi = htmlField(k, ok, master);
  const kepala = `<div class="at-kartu at-kep">${X.c.hp ? `<button type="button" class="at-ib" data-at="sec" data-x="" aria-label="Kembali ke daftar pengaturan">‹</button>` : ""}<span class="at-kt"><b>${e(t)}</b><small>${e(d)}</small></span>${ok || k === "akun" ? "" : kunciChip(min)}</div>`;
  return `<div class="at-g">${kepala}${!ok && k !== "akses" && k !== "ba" && k !== "akun" && !H.INFO[k] ? `<p class="at-cat at-baca">Hanya bisa dilihat. Ubah oleh ${e(H.labelKunci(min))}.</p>` : ""}${isi}</div>`;
}
function htmlMenu(sec, p) {
  return `<div class="at-kartu at-menu">${H.SEC.map(([k, t, d, min]) => `<button type="button" class="at-i${!X.c.hp && sec === k ? " on" : ""}" data-at="sec" data-x="${k}"><span><b>${e(t)}</b><small>${e(d)}</small></span>${H.bisa(p, min) || k === "akun" ? "" : "<i>🔒</i>"}${X.c.hp ? "<em>›</em>" : ""}</button>`).join("")}</div>`;
}

/** HTML halaman Pengaturan Tracking. c = { u, kelId, kel, kelola, lihatSaja, hp, render, bukaBa }. */
export function htmlAtur(c) {
  if (X.kel !== c.kelId) { Object.assign(X, { kel: c.kelId, areas: null, isi: {}, sec: "", baDaftar: null }); }
  X.c = c; pasangAtur();
  if (!CACHE[c.kelId]) { muatAtur(c.kelId).then(() => c.render()); return `<p class="mr-sub">Memuat…</p>`; }
  const p = peran(), sec = c.hp ? X.sec : X.sec || "cek";
  if (sec === "ba" && !X.baDaftar) { X.baDaftar = []; getDocs(query(collection(db, "dj_ba_jenis"), where("kelompokId", "==", X.kel))).then((s) => { X.baDaftar = s.docs.map((d) => ({ id: d.id, ...d.data() })); c.render(); }).catch(() => {}); }
  const banner = `<div class="at-kartu at-peran"><span class="at-lbl" style="margin:0">Peran Anda</span><b class="at-pb">${p}</b><p class="at-cat">${e(PENJELAS[p])}</p></div>`;
  const kepala = `<div class="at-judul"><h2>Pengaturan Tracking</h2><p class="at-cat">Semua pengaturan kelompok Tracking dalam satu halaman</p></div>`;
  const badan = c.hp ? (sec ? htmlIsi(sec) : `<div class="at-g">${banner}${htmlMenu(sec, p)}</div>`) : `${banner}<div class="at-stc">${htmlMenu(sec, p)}${htmlIsi(sec)}</div>`;
  return `<div class="at at-${c.hp ? "hp" : "dt"}">${c.hp && sec ? "" : kepala}${badan}</div>`;
}

/* ---------- aksi ---------- */
const kotorCek = () => { X.kotor = true; };
const pasangSec = (k) => { X.sec = k; X.areas = null; X.isi = {}; window.scrollTo(0, 0); };
async function simpan() {
  const sec = X.c.hp ? X.sec : X.sec || "cek", def = H.bagianDari(sec); if (!def || !H.bisa(peran(), def[3]) || X.sibuk) return;
  let nilaiTulis;
  if (sec === "cek") { const r = H.periksaCek(X.areas || []); if (r.err) return toast(r.err, "bahaya"); nilaiTulis = { cek: { [X.unit]: r.v } }; }
  else if (sec === "unit") { const m = {}; for (const [u, v] of Object.entries(X.isi.unit || {})) { const s = String(v).trim(); if (s.length > H.CATATAN_MAKS) return toast(`Catatan ${UN[u].n}: maksimal ${H.CATATAN_MAKS} huruf.`, "bahaya"); if (s) m[u] = s; } nilaiTulis = { unit: m }; }
  else { const r = H.periksaBagian(sec, X.isi[sec] || {}); if (r.err) return toast(r.err, "bahaya"); nilaiTulis = { [sec]: r.map }; }
  X.sibuk = true; X.c.render();
  try { await tulis(nilaiTulis); await muatAtur(X.kel, true); X.isi = {}; if (sec === "cek") X.areas = null; X.kotor = false; toast("Pengaturan tersimpan."); }
  catch (err) { console.error(err); toast(`<b>Belum tersimpan.</b> ${e(err.code || err.message || err)}. Coba lagi, atau minta pemilik memasang aturan Firestore terbaru.`, "bahaya"); }
  X.sibuk = false; X.c.render();
}
async function reset() {
  if (peran() !== "Master") return;
  const sec = X.c.hp ? X.sec : X.sec || "cek", a = aturDari(X.kel), nama = H.bagianDari(sec)[1];
  if (!(await konfirmasi(`Kembalikan ${nama} ke bawaan?`, sec === "cek" ? `Checklist ${e(UN[X.unit].n)} kembali ke daftar bawaan. BAST yang sudah dibuat tidak berubah.` : "Isian bagian ini kembali ke nilai bawaan.", "Kembalikan"))) return;
  try {
    let v;
    if (sec === "cek") { const c = { ...(a.cek || {}) }; delete c[X.unit]; v = Object.keys(c).length ? c : deleteField(); } else v = deleteField();
    await updateDoc(ref(), { [sec]: v, diubah: serverTimestamp(), diubahOleh: X.c.u.uid }); await muatAtur(X.kel, true); X.isi = {}; X.areas = null; toast("Dikembalikan ke bawaan.");
  } catch (err) { console.error(err); toast(`<b>Belum terhapus.</b> ${e(err.code || err.message || err)}`, "bahaya"); }
  X.c.render();
}
const nums = (t) => String(t.dataset.x).split(",").map(Number);
function geser(i, j, d) { const L = j < 0 ? X.areas : X.areas[i].items, k = j < 0 ? i : j, m = k + d; if (m < 0 || m >= L.length) return; [L[k], L[m]] = [L[m], L[k]]; kotorCek(); }
const AKSI = {
  sec: (t) => pasangSec(t.dataset.x), unit: (t) => { X.unit = t.dataset.x; X.areas = null; },
  up: (t) => { const [i, j] = nums(t); geser(i, j, -1); }, dn: (t) => { const [i, j] = nums(t); geser(i, j, 1); },
  addi: (t) => { const i = +t.dataset.x, inp = document.querySelector(`[data-at-n="${i}"]`), v = (inp && inp.value || "").trim(); if (!v) return toast("Isi nama item dulu.", "bahaya"); X.areas[i].items.push(v); kotorCek(); },
  adda: () => { const inp = document.getElementById("at-na"), v = (inp && inp.value || "").trim(); if (!v) return toast("Isi nama area dulu.", "bahaya"); X.areas.push({ n: v, items: ["Item baru"] }); kotorCek(); },
  del: async (t) => { if (peran() !== "Master") return; const [i, j] = nums(t); if (j < 0) { const [x] = X.areas.splice(i, 1); toast(`Area “${e(x.n)}” dihapus dari daftar. Ketuk Simpan untuk menerapkan.`); } else { const [x] = X.areas[i].items.splice(j, 1); toast(`Item “${e(x)}” dihapus dari daftar. Ketuk Simpan untuk menerapkan.`); } kotorCek(); },
  simpan: () => simpan(), reset: () => reset(), "buka-ba": () => X.c.bukaBa && X.c.bukaBa(),
};
let terpasang = false;
export function pasangAtur() {
  if (terpasang) return; terpasang = true;
  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-at]"); if (!t || !X.c || t.disabled) return;
    const f = AKSI[t.dataset.at]; if (!f) return; ev.preventDefault(); await f(t); if (t.dataset.at !== "simpan" && t.dataset.at !== "reset" && t.dataset.at !== "buka-ba") X.c.render();
  });
  document.addEventListener("input", (ev) => {
    const t = ev.target; if (!t || !X.c || !t.dataset) return;
    if (t.dataset.atB !== undefined && X.areas) { const [i, j] = String(t.dataset.atB).split(".").map(Number); if (j === undefined || isNaN(j)) X.areas[i].n = t.value; else X.areas[i].items[j] = t.value; kotorCek(); }
    else if (t.dataset.atF) { const [k, id] = t.dataset.atF.split("."); (X.isi[k] = X.isi[k] || {})[id] = t.value; }
  });
}
