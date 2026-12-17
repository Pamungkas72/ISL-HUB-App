// Layar BAST dan inspeksi unit di Daily Job Tracking (kesepakatan: docs/kesepakatan/tracking-inspeksi-bast.md, prototipe formulir opsi A).
// Halaman penuh (shell aplikasi disembunyikan, gulir jendela biasa): daftar dokumen (dj_dok) dan formulir. Terbit: entitas, nomor (callable djNomor), PDF, tautan /b/<token>, lembar Bagikan.
// Logika murni: daily-job-bast-hitung.js. PDF: daily-job-bast-pdf.js. Aturan data: firestore.rules (dj_dok, dj_dok_bagi) dan storage.rules (dailyjob/{kel}/dok/{id}/).
import { e, $, toast, konfirmasi } from "./ui.js";
import { db, app } from "./firebase-config.js";
import { doc, setDoc, updateDoc, getDocs, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref as sRef, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { unggahBlob } from "./app-store.js";
import { perkecilGambar } from "./gambar.js";
import { petaPin, alamatIkutPin, panggil as panggilPeta } from "./peta-pin.js";
import { urlMaps } from "./lokasi-util.js";
import { tautanBagi } from "./tautan-pendek.js";
import { bukaBagikan } from "./dok-bagikan.js";
import * as B from "./daily-job-bast-hitung.js";
import { pdfBast, renderBast, tampilanDari } from "./daily-job-bast-pdf.js";
import { siapkanDokumen } from "./daily-job-bast-dok.js";
import { muatAtur, aturDari } from "./daily-job-atur.js";
import { masaBagiMs } from "./daily-job-atur-hitung.js";

const X = { c: null, view: "daftar", daftar: [], muat: false, galat: "", cari: "", f: null, kotor: false, menu: "", amenu: "", banSel: null, sibuk: new Set(), kirim: false, petaOn: false, petaObj: null, tambahItem: "", renItem: "", renArea: "", tambahArea: false, ttdm: false, pv: false, y: 0 };
const U = () => window.__ISL || {};
const ROOT = "bs-layar";
const tglP = (m) => (m ? new Date(m).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "–");
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
const setPath = (o, p, v) => { const a = p.split("."), l = a.pop(); a.reduce((x, k) => x[k], o)[l] = v; };
const rekRef = (id) => doc(db, "dj_dok", id);
const NAMA_JUDUL = { "Serah unit": "BAST serah unit", "Terima kembali unit": "BAST terima kembali unit", "Inspeksi terjadwal": "Laporan inspeksi unit" };

/* ---------- data ---------- */
async function muat() {
  const kid = X.c.kelId; X.muat = true; X.galat = ""; gambar();
  try {
    const s = await getDocs(query(collection(db, "dj_dok"), where("kelompokId", "==", kid)));
    X.daftar = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.jenis === "bast").sort((a, b) => B.ms(b.dibuat) - B.ms(a.dibuat));
  } catch (err) { console.error(err); X.galat = "Daftar dokumen belum bisa dibaca. Coba lagi, atau minta pemilik memasang aturan Firestore terbaru."; }
  X.muat = false; gambar();
}
const urlDari = async (path) => { try { return await getDownloadURL(sRef(getStorage(app), path)); } catch (_) { return ""; } };
async function isiUrl(f) { await Promise.all(B.semuaFoto(f).map(async (x) => { if (!x.url && x.path) x.url = await urlDari(x.path); })); }
const lokasiSekarang = (tunggu = 5000) => new Promise((ok) => { if (!navigator.geolocation) return ok(null); const t = setTimeout(() => ok(null), tunggu + 500); navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => { clearTimeout(t); ok(null); }, { timeout: tunggu, maximumAge: 60000 }); });
const rekDari = (f) => ({ id: f.id, kelompokId: f.kelompokId, jenis: "bast", sub: f.jenis, status: f.status, ent: f.ent || "", no: f.no || "", np: B.normNopol(f.np), unit: f.unit, data: B.keData(f), dibuatOleh: f.dibuatOleh, namaOleh: f.namaOleh, dibuat: f.dibuat || Date.now(), terbit: f.terbit || null, pdf: f.pdf || "", token: f.token || "" });
const upsert = (r) => { const i = X.daftar.findIndex((x) => x.id === r.id); if (i >= 0) X.daftar[i] = { ...X.daftar[i], ...r }; else X.daftar.unshift(r); };

async function simpan(diam) {
  const f = X.f; if (f.status !== "draf" && !diam) return;
  const r = rekDari(f), isi = { sub: r.sub, ent: r.ent, no: f.status === "draf" ? "" : r.no, np: r.np, unit: r.unit, data: r.data };
  if (!f.dibuat) { await setDoc(rekRef(f.id), { kelompokId: f.kelompokId, jenis: "bast", status: "draf", ...isi, dibuatOleh: X.c.u.uid, namaOleh: X.c.u.nama || "", dibuat: serverTimestamp(), diubah: serverTimestamp(), terbit: null, pdf: "", token: "" }); f.dibuat = Date.now(); f.dibuatOleh = X.c.u.uid; f.namaOleh = X.c.u.nama || ""; }
  else if (f.status === "draf") await updateDoc(rekRef(f.id), { ...isi, diubah: serverTimestamp() });
  upsert(rekDari(f)); X.kotor = false;
}
async function simpanDraf() {
  if (X.kirim) return; X.kirim = true; gambar();
  try { await simpan(); toast("Draf tersimpan."); } catch (err) { console.error(err); toast("Draf belum tersimpan: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}

/* ---------- unggah foto dan tanda tangan ---------- */
const ambilFile = (aksep = "image/*") => new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = aksep; if (aksep === "image/*") i.setAttribute("capture", "environment"); i.onchange = () => ok(i.files && i.files[0] || null); i.oncancel = () => ok(null); i.click(); });
async function unggahFoto(slot, file) {
  const f2 = await perkecilGambar(file), ext = /png/.test(f2.type) ? "png" : "jpg", path = `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/${slot}-${Date.now()}.${ext}`;
  const [url, pos] = await Promise.all([unggahBlob(path, f2, f2.type || "image/jpeg"), lokasiSekarang(4000)]);
  return { path, url, w: Date.now(), lat: pos ? pos.lat : X.f.lokK ? X.f.lokK.lat : null, lng: pos ? pos.lng : X.f.lokK ? X.f.lokK.lng : null };
}
async function pasangFoto(slot, set) {
  const file = await ambilFile(); if (!file || X.sibuk.has(slot)) return;
  X.sibuk.add(slot); gambar();
  try { set(await unggahFoto(slot, file)); X.kotor = true; } catch (err) { console.error(err); toast("Foto belum terunggah: " + e(err.message || err), "bahaya"); }
  X.sibuk.delete(slot); gambar();
}

/* ---------- formulir: pembantu tampilan ---------- */
const kls = (v) => B.kelasBan(v);
const chip = (k, t) => `<span class="bs-chip bs-chip--${k}">${t}</span>`;
const fld = (p, l, o = {}) => { const v = getPath(X.f, p) ?? "", ia = o.opts ? `<select data-b="${p}">${o.opts.map((x) => `<option${v === x ? " selected" : ""}>${e(x)}</option>`).join("")}</select>` : `<input data-b="${p}" value="${e(v)}"${o.im ? ` inputmode="${o.im}"` : ""}${o.ph ? ` placeholder="${e(o.ph)}"` : ""}>`; return `<label class="bs-f"><span>${l}</span>${ia}</label>`; };
const thumb = (x, l) => (x && x.url ? `<img src="${e(x.url)}" alt="${e(l)}">` : "");
const dirty = (f) => f.areas.some((a) => a.items.some((i) => i.s || i.note || i.foto)) || f.ban.some((v) => v !== "") || Object.values(f.foto).some(Boolean) || !!f.ttdPenerima || (f.temuan || []).length > 0;

function htmlKendaraan() {
  const f = X.f, a = B.cariArmada(X.c.armada(), f.np), dl = X.c.armada().map((k) => `<option value="${e(k.plat)}">${e([k.jenisArmada, k.milik].filter(Boolean).join(" · "))}</option>`).join("");
  const inp = `<label class="bs-f"><span>Nopol (ketik manual atau pilih)</span><input class="bs-np" list="bs-armlist" data-c="np" value="${e(f.np)}" placeholder="mis. B 9123 KYX" autocapitalize="characters" autocomplete="off"><datalist id="bs-armlist">${dl}</datalist></label>`;
  if (!B.normNopol(f.np)) return `<div class="bs-knd">${inp}</div>`;
  if (a) return `<div class="bs-knd">${inp}<div class="bs-knd__s bs-ok">✓ Terdaftar di Armada · <b>${e([a.jenisArmada, a.bak].filter(Boolean).join(" ") || "–")}</b>${a.milik ? " · " + e(a.milik) : ""}${a.vendor ? " (" + e(a.vendor) + ")" : ""}</div></div>`;
  return `<div class="bs-knd">${inp}<div class="bs-knd__s bs-w"><b>Kendaraan baru</b>: belum ada di Armada.</div><div class="bs-knd__m"><span class="bs-mu">Kepemilikan</span><div class="bs-seg">${["Internal", "Vendor"].map((x) => `<button type="button" class="bs-chp${f.milik === x ? " on" : ""}" data-bs="milik" data-x="${x}">${x}</button>`).join("")}</div>${f.milik === "Vendor" ? `<input class="bs-in" data-b="vendor" value="${e(f.vendor)}" placeholder="Nama vendor / pemilik unit" aria-label="Nama vendor">` : ""}</div><label class="bs-ck"><input type="checkbox" data-b="pelihara"${f.pelihara ? " checked" : ""}><span>Saat BAST terbit, catat ke <b>Armada</b> sebagai kendaraan yang dipelihara (dokumen STNK/KIR/pajak, jadwal servis, odometer).</span></label></div>`;
}
function htmlLokasi() {
  const f = X.f;
  return `<div class="bs-lokw"><label class="bs-f"><span>${B.labelLokasi(f.jenis)}</span><input data-b="lok" value="${e(f.lok)}" placeholder="Ketik alamat atau pilih di peta"></label><div id="bs-saran" class="bs-saran" hidden></div>
  <div class="bs-lokb"><button type="button" class="bs-chp${X.petaOn ? " on" : ""}" data-bs="peta">📍 Pilih di peta</button><button type="button" class="bs-chp" data-bs="gps"${X.sibuk.has("gps") ? " disabled" : ""}>${X.sibuk.has("gps") ? "Membaca lokasi…" : "◎ Lokasi saya"}</button>${f.lokK ? `<a class="bs-lnk" id="bs-koord" href="${e(urlMaps(f.lokK.lat, f.lokK.lng))}" target="_blank" rel="noopener">Titik: ${(+f.lokK.lat).toFixed(5)}, ${(+f.lokK.lng).toFixed(5)}</a>` : ""}</div>${X.petaOn ? '<div id="bs-peta" class="bs-peta"></div>' : ""}</div>`;
}
function htmlItem(a, j) {
  const ar = X.f.areas[a], it = ar.items[j], p = `areas.${a}.items.${j}`;
  const nm = X.renItem === it.id ? `<input class="bs-rn" data-b="${p}.n" value="${e(it.n)}" data-ent="okren" data-x="${a},${j}" aria-label="Nama item"><button type="button" class="bs-lk" data-bs="okren" data-x="${a},${j}">Simpan</button>` : `<span class="bs-t" title="${e(it.n)}">${e(it.n)}</span>${it.note || it.foto ? '<i class="bs-nt" title="Ada catatan atau foto">•</i>' : ""}`;
  const ctl = it.na ? '<span class="bs-nab">Tidak berlaku</span>' : `<span class="bs-brt">${["b", "r", "t"].map((s) => `<button type="button" class="${it.s === s ? s : ""}" data-bs="sel" data-x="${a},${j},${s}" title="${{ b: "Baik", r: "Rusak", t: "Tidak ada" }[s]}" aria-label="${{ b: "Baik", r: "Rusak", t: "Tidak ada" }[s]}" aria-pressed="${it.s === s}">${s.toUpperCase()}</button>`).join("")}</span>`;
  const m = X.menu === it.id ? `<div class="bs-menu"><button type="button" data-bs="ren" data-x="${a},${j}">✎ Ubah nama item</button><button type="button" data-bs="na" data-x="${a},${j}">${it.na ? "↺ Berlaku lagi" : "⊘ Tidak berlaku (tidak dicetak)"}</button><button type="button" data-bs="nt" data-x="${a},${j}">+ Catatan + foto item</button><hr><button type="button" class="bs-hps" data-bs="del" data-x="${a},${j}">✕ Hapus dari dokumen ini</button></div>` : "";
  const perlu = !it.na && (it.s === "r" || it.s === "t") && (!it.note.trim() || !it.foto), sl = `${p}-f`;
  const nb = it.open || perlu ? `<div class="bs-nb${it.s === "r" || it.s === "t" ? " tem" : ""}"><textarea rows="2" data-b="${p}.note" data-hint placeholder="${it.s === "r" ? "Catatan kerusakan (wajib)" : it.s === "t" ? "Keterangan barang tidak ada (wajib)" : "Catatan"}" aria-label="Catatan item">${e(it.note)}</textarea><div class="bs-nbr"><button type="button" class="bs-phs${it.foto ? " on" : ""}" data-bs="itfoto" data-x="${a},${j}" aria-label="Foto temuan item">${X.sibuk.has(sl) ? "Mengunggah…" : it.foto ? thumb(it.foto, "Foto temuan") || "📷 Foto ✓" : "📷 + Foto temuan"}</button>${it.s === "r" || it.s === "t" ? `<span class="bs-hint"${perlu ? "" : " hidden"}>Foto temuan dan catatan wajib · tercetak di halaman 2</span>` : ""}</div></div>` : "";
  return `<div class="bs-itw${it.na ? " na" : ""}"><div class="bs-it"><span class="bs-nm">${nm}</span>${ctl}<button type="button" class="bs-dot" data-bs="menu" data-x="${it.id}" aria-label="Menu item ${e(it.n)}">⋯</button>${m}</div>${nb}</div>`;
}
function htmlArea(a) {
  const f = X.f, ar = f.areas[a], aktif = ar.items.filter((i) => !i.na), F = aktif.filter((i) => i.s).length, T = aktif.length, N = ar.items.length - T, L = f.areas.length;
  const body = ar.open ? ar.items.map((_, j) => htmlItem(a, j)).join("") + (X.tambahItem === ar.id ? `<div class="bs-addr"><input class="bs-in" id="bs-ni" placeholder="Nama item baru" data-ent="addok" data-x="${a}" aria-label="Nama item baru"><button type="button" class="bs-btn bs-btn--a bs-sm" data-bs="addok" data-x="${a}">Tambah</button><button type="button" class="bs-btn bs-sm" data-bs="addx">Batal</button></div>` : `<button type="button" class="bs-tmb" data-bs="addi" data-x="${a}">+ Tambah item di area ini</button>`) : "";
  const am = X.amenu === ar.id ? `<div class="bs-amn">${X.renArea === ar.id ? `<input class="bs-in" id="bs-na" data-b="areas.${a}.n" value="${e(ar.n)}" data-ent="aok" data-x="${a}" aria-label="Nama area"><button type="button" class="bs-btn bs-btn--a bs-sm" data-bs="aok" data-x="${a}">Simpan</button>` : `<button type="button" class="bs-btn bs-sm" data-bs="aren" data-x="${a}">✎ Ubah nama</button><button type="button" class="bs-btn bs-sm" data-bs="aup" data-x="${a}"${a ? "" : " disabled"}>↑ Naik</button><button type="button" class="bs-btn bs-sm" data-bs="adn" data-x="${a}"${a < L - 1 ? "" : " disabled"}>↓ Turun</button><button type="button" class="bs-btn bs-sm" data-bs="ana" data-x="${a}">⊘ ${ar.items.length && ar.items.every((i) => i.na) ? "Berlakukan lagi" : "Tidak berlaku semua"}</button><button type="button" class="bs-btn bs-sm bs-bhy" data-bs="adel" data-x="${a}">✕ Hapus area</button>`}</div>` : "";
  return `<div class="bs-area"><div class="bs-ah" data-bs="area" data-x="${a}" role="button" tabindex="0" aria-expanded="${ar.open}"><span class="bs-aro">${ar.open ? "▾" : "▸"}</span><span class="bs-nm2 bs-t1">${e(ar.n)}</span><span class="bs-an">${F}/${T}${N ? ` · ${N} tidak berlaku` : ""}</span><button type="button" class="bs-adot" data-bs="amenu" data-x="${a}" aria-label="Atur area ${e(ar.n)}">⋯</button></div><div class="bs-apr"><div class="bs-apg"><i style="width:${T ? Math.round((F / T) * 100) : 0}%"></i></div>${ar.open && F < T ? `<button type="button" class="bs-semb" data-bs="allb" data-x="${a}">✓ Semua baik</button>` : ""}</div>${am}${body}</div>`;
}
const htmlBan = () => {
  const f = X.f; let k = 0;
  const denah = B.UN[f.unit].rows.map(([l, a, c]) => { const sisi = (n, sd) => Array.from({ length: n }, (_, q) => { const i = k++, v = f.ban[i], lb = `${l} ${sd}${n > 1 ? " " + (q + 1) : ""}`; return `<button type="button" class="bs-tr" data-bs="ban" data-x="${i}" aria-label="Ban ${i + 1}, ${e(lb)}: ${v === "" ? "belum diisi" : v === "t" ? "tidak berlaku" : v + " persen"}"><i class="${kls(v)}${X.banSel === i ? " sel" : ""}">${v === "t" ? "–" : v === "" ? "?" : v + "%"}</i></button>`; }).join(""); return `<div class="bs-br"><div class="bs-bsd">${sisi(a, "kiri")}</div><span class="bs-bl">${e(l)}</span><div class="bs-bsd">${sisi(c, "kanan")}</div></div>`; }).join("");
  let ed = "";
  if (X.banSel != null && X.banSel < f.ban.length) {
    const i = X.banSel, v = f.ban[i], nm = (B.labelBan(f.unit)[i] || {}).label || "Ban " + (i + 1);
    ed = `<div class="bs-bned"><div class="bs-bned__h"><b>Ban ${i + 1} · ${e(nm)}</b><span class="bs-mu bs-kc" id="bs-bnt">${v === "t" ? "Tidak berlaku" : v === "" ? "Belum diisi" : "Sisa tapak " + v + "%"}</span></div><input type="range" min="0" max="100" step="5" value="${v === "" || v === "t" ? 50 : v}" data-bn="${i}" aria-label="Persen sisa tapak"><div class="bs-bned__c">${[100, 90, 75, 50, 25].map((x) => `<button type="button" class="bs-chp${+v === x && v !== "" ? " on" : ""}" data-bs="banv" data-x="${i}" data-v="${x}">${x}%</button>`).join("")}<label class="bs-bned__n"><input type="number" min="0" max="100" inputmode="numeric" value="${v === "" || v === "t" ? "" : v}" data-bn="${i}" aria-label="Persen"> %</label></div><div class="bs-bned__c"><button type="button" class="bs-btn bs-sm" data-bs="banv" data-x="${i}" data-v="t">⊘ Tidak berlaku</button><button type="button" class="bs-btn bs-sm" data-bs="banv" data-x="${i}" data-v="">Kosongkan</button><span class="bs-sp"></span><button type="button" class="bs-btn bs-btn--a bs-sm" data-bs="banok">Selesai</button></div></div>`;
  }
  const rt = B.banTerisi(f.ban), kosong = f.ban.filter((v) => v === "").length;
  return `<div class="bs-kartu"><div class="bs-lbl">Denah ban · ketuk ban untuk isi persen sisa tapak</div><div class="bs-ban">${denah}</div>${ed}<div class="bs-leg"><span><i class="bs-lg"></i>≥70% baik</span><span><i class="bs-lg w"></i>${B.BATAS_BAN}–69% perlu dipantau</span><span><i class="bs-lg r"></i>&lt;${B.BATAS_BAN}% ganti, masuk temuan</span><span>– tidak berlaku</span></div>${rt.length ? `<div class="bs-mu bs-kc">Rata-rata ${B.rataBan(f.ban)}% · ${rt.filter((v) => v < B.BATAS_BAN).length} perlu ganti · ${kosong} belum diisi</div>` : ""}</div>`;
};
const htmlFoto = () => `<div class="bs-kartu"><div class="bs-lbl">Foto 4 sisi (wajib) · ketuk untuk mengisi</div><div class="bs-foto">${B.SISI.map(([k, l]) => { const x = X.f.foto[k]; return `<button type="button" class="bs-fs${x ? " on" : ""}" data-bs="foto" data-x="${k}" aria-label="Foto ${l}">${X.sibuk.has("s-" + k) ? "Mengunggah…" : x ? `${thumb(x, l)}<span class="bs-fl">✓ ${l}</span>` : "+ " + l}</button>`; }).join("")}</div></div>`;
function htmlTemuan() {
  const f = X.f, lokO = B.bagianTemuan(f), nR = f.areas.reduce((t, a) => t + a.items.filter((i) => !i.na && i.s === "r").length, 0);
  return `<div class="bs-kartu"><div class="bs-lbl">Foto temuan · kerusakan / kekurangan</div><div class="bs-mu bs-kc">Lampirkan foto bagian yang rusak, kurang, atau perlu dicatat.${nR ? ` ${nR} item Rusak di checklist ikut dilampirkan.` : ""}</div>${f.temuan.map((t, k) => `<div class="bs-tm"><button type="button" class="bs-tmf${t.foto ? " on" : ""}" data-bs="tmf" data-x="${k}" aria-label="Foto temuan ${k + 1}">${X.sibuk.has("t-" + t.id) ? "…" : t.foto ? thumb(t.foto, "Temuan") || "✓ Foto" : "+ Foto"}</button><div class="bs-tmi"><div class="bs-tmr"><select data-b="temuan.${k}.jenis" aria-label="Jenis temuan">${B.JENIS_TEMUAN.map((x) => `<option${t.jenis === x ? " selected" : ""}>${x}</option>`).join("")}</select><select data-b="temuan.${k}.lok" aria-label="Bagian">${lokO.map((x) => `<option${t.lok === x ? " selected" : ""}>${e(x)}</option>`).join("")}</select></div><input class="bs-in" data-b="temuan.${k}.ket" value="${e(t.ket)}" placeholder="Keterangan temuan (wajib)" aria-label="Keterangan temuan"></div><button type="button" class="bs-adot bs-bhy" data-bs="tmdel" data-x="${k}" aria-label="Hapus temuan">✕</button></div>`).join("")}<button type="button" class="bs-tmb" data-bs="tmadd">+ Tambah foto temuan</button></div>`;
}
function htmlTtd() {
  const f = X.f, D = window.__islDok || {}, ada = D.ttdSaya ? D.ttdSaya() : "", cap = D.cap ? D.cap() : "";
  const profilOk = f.pakaiTtd && ada, capI = f.pakaiCap && cap ? `<img class="bs-capi" src="${e(cap)}" alt="Cap perusahaan">` : "";
  const wak = f.ttdWakil || !profilOk
    ? `<button type="button" class="bs-ts${f.ttdWakil ? " on" : ""}" data-bs="ttdw" aria-label="Tanda tangan wakil perusahaan">${X.sibuk.has("ttdw") ? "Mengunggah…" : f.ttdWakil ? `${thumb(f.ttdWakil, "TTD") || ""}${capI}<small class="bs-tl">Wakil perusahaan · ketuk untuk ulang</small>` : "+ Wakil perusahaan"}</button>`
    : `<div class="bs-ts auto" title="Otomatis dari profil akun ${e(U().nama || "")}"><img class="bs-ttdi" src="${e(ada)}" alt="Tanda tangan wakil perusahaan">${capI}<small class="bs-tl">Wakil perusahaan · otomatis</small></div>`;
  const pen = `<button type="button" class="bs-ts${f.ttdPenerima ? " on" : ""}" data-bs="ttdp" aria-label="Tanda tangan penerima">${X.sibuk.has("ttd") ? "Mengunggah…" : f.ttdPenerima ? `${thumb(f.ttdPenerima, "TTD") || ""}<small class="bs-tl">${e(B.peranTeks(f))} · ketuk untuk ulang</small>` : "+ " + e(B.peranTeks(f))}</button>`;
  return `<div class="bs-kartu"><div class="bs-lbl">Tanda tangan · ketuk untuk menandatangani</div><div class="bs-ttds">${wak}${pen}</div><div class="bs-tpk">TTD dan cap perusahaan dari profil akun; entitas (ISL/LPCL) dipilih saat terbit: <button type="button" class="bs-chp${f.pakaiTtd ? " on" : ""}" data-bs="tpk" data-x="pakaiTtd">Pakai TTD</button><button type="button" class="bs-chp${f.pakaiCap ? " on" : ""}" data-bs="tpk" data-x="pakaiCap">Pakai cap</button></div></div>`;
}
function htmlForm() {
  const f = X.f, p = B.persen(f), h = B.hitung(f), terbit = f.status === "terbit";
  const unit = `<div class="bs-kartu bs-g"><div class="bs-row"><b class="bs-nopol">${e(f.np || "Nopol belum diisi")}</b>${terbit ? chip("ok", "Terbit · " + e(f.no)) : chip("w", "Draf")}</div>${htmlKendaraan()}
  <div class="bs-fg2"><label class="bs-f"><span>Jenis</span><select data-b="jenis">${B.JENIS.map((x) => `<option${f.jenis === x ? " selected" : ""}>${x}</option>`).join("")}</select></label><label class="bs-f"><span>Unit</span><select data-c="unit">${Object.entries(B.UN).map(([k, v]) => `<option value="${k}"${f.unit === k ? " selected" : ""}>${v.n}</option>`).join("")}</select></label>
  <label class="bs-f"><span>${B.labelPihak(f.jenis)}</span><select data-b="pihak.peran" data-ulang>${B.PIHAK.map((x) => `<option${f.pihak.peran === x ? " selected" : ""}>${x}</option>`).join("")}</select>${f.pihak.peran === "Lainnya" ? `<input class="bs-in" data-b="pihak.peranLain" value="${e(f.pihak.peranLain || "")}" placeholder="Ketik peran lainnya" aria-label="Peran lainnya">` : ""}</label>${fld("pihak.nama", "Nama")}${fld("pihak.kontak", "Jabatan / telp")}${fld("odo", "Odometer (km)", { im: "numeric" })}${fld("bbm", "Level BBM", { opts: B.BBM })}</div>${htmlLokasi()}
  <div class="bs-prog"><i id="bs-pg" style="width:${p}%"></i></div><div class="bs-mu bs-kc" id="bs-pt">${p}% lengkap · ${B.nT(f.unit)} ban · ${h.total} item aktif</div></div>`;
  const kiri = `<div class="bs-g"><div class="bs-cat"><span>Ubah item saat mengisi: ⋯ per item · hanya berlaku untuk dokumen ini</span></div>${unit}<div class="bs-leg"><span>B = Baik</span><span>R = Rusak</span><span>T = Tidak ada</span></div><div class="bs-g">${f.areas.map((_, a) => htmlArea(a)).join("")}</div>${X.tambahArea ? `<div class="bs-addr bs-kartu"><input class="bs-in" id="bs-nar" placeholder="Nama area baru" data-ent="areaok" aria-label="Nama area baru"><button type="button" class="bs-btn bs-btn--a bs-sm" data-bs="areaok">Tambah</button><button type="button" class="bs-btn bs-sm" data-bs="areax">Batal</button></div>` : '<button type="button" class="bs-btn bs-btn--g" data-bs="areaadd">+ Tambah area</button>'}</div>`;
  return `<div class="bs-pad bs-cols">${kiri}<div class="bs-g">${htmlBan()}${htmlFoto()}${htmlTemuan()}${htmlTtd()}</div></div>`;
}

/* ---------- daftar ---------- */
function htmlDaftar() {
  const q = X.cari.trim().toLowerCase(), l = X.daftar.filter((d) => !q || [d.np, d.no, d.sub, d.namaOleh].join(" ").toLowerCase().includes(q));
  const kartu = (d) => {
    const t = d.status === "terbit", ok = !t || (d.pdf && d.token);
    return `<div class="bs-kd"><div class="bs-k1"><b class="bs-nopol bs-t1">${e(d.np || "–")}</b>${t ? chip("ok", "Terbit") : chip("w", "Draf")}</div><div class="bs-k2 bs-t1">${e(d.sub || "")} · ${e(tglP(B.ms(d.terbit) || B.ms(d.dibuat)))}</div><div class="bs-k3 bs-t1 bs-mu">${e(t ? d.no : "Belum bernomor")} · ${e(d.namaOleh || "–")}</div>
    <div class="bs-k4">${!t ? `<button type="button" class="bs-btn bs-btn--a" data-bs="buka" data-id="${e(d.id)}">Lanjutkan</button>` : ok ? `<button type="button" class="bs-btn bs-btn--a" data-bs="bagidok" data-id="${e(d.id)}">Bagikan &amp; cetak</button>` : `<button type="button" class="bs-btn bs-btn--a" data-bs="ulangpdf" data-id="${e(d.id)}">Buat ulang PDF</button>`}<button type="button" class="bs-btn" data-bs="lihat" data-id="${e(d.id)}">${t ? "Pratinjau" : "Buka"}</button></div></div>`;
  };
  return `<div class="bs-pad bs-g"><div class="bs-bar0"><input type="search" class="bs-in bs-cari" id="bs-cari" value="${e(X.cari)}" placeholder="Cari nopol, nomor, atau pembuat" aria-label="Cari dokumen">${X.c.lihatSaja ? "" : '<button type="button" class="bs-btn bs-btn--a" data-bs="baru">+ BAST / inspeksi baru</button>'}</div>
  ${X.muat ? '<div class="bs-kosong" role="status">Memuat…</div>' : X.galat ? `<div class="bs-galat galat-otomatis" role="alert">${e(X.galat)}</div>` : l.length ? `<div class="bs-daftar">${l.map(kartu).join("")}</div>` : `<div class="bs-kosong">${q ? "Tidak ada dokumen yang cocok." : "Belum ada dokumen BAST atau inspeksi. Ketuk “+ BAST / inspeksi baru” untuk memulai."}</div>`}</div>`;
}

/* ---------- kerangka layar ---------- */
const aksiForm = () => { const t = X.f.status === "terbit"; return t ? [["BAST baru", "baru", ""], ["Pratinjau", "pv", ""], ["Bagikan & cetak", "bagi", "bs-btn--a"]] : [["Simpan draf", "simpan", ""], ["Pratinjau", "pv", ""], ["Terbitkan", "terbit", "bs-btn--a"]]; };
function gambar() {
  const r = document.getElementById(ROOT); if (!r) return;
  const y = window.scrollY, form = X.view === "form", ac = form ? aksiForm() : [], kirim = X.kirim;
  const btn = (l, a, c) => `<button type="button" class="bs-btn ${c}" data-bs="${a}"${kirim ? " disabled" : ""}>${kirim && c ? "Memproses…" : l}</button>`;
  r.innerHTML = `<header class="bs-kepala"><button type="button" class="bs-back" data-bs="kembali" aria-label="Kembali">‹ <span>Kembali</span></button><div class="bs-jud"><h2>${form ? "BAST &amp; inspeksi" : "BAST &amp; inspeksi"}</h2><small class="bs-t1">${e(form ? (X.f.status === "terbit" ? X.f.no : "Formulir baru / draf") : (X.c.kel && X.c.kel.nama) || "")}</small></div>${form ? `<div class="bs-aksi-dt">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</div>` : ""}</header>${form ? htmlForm() : htmlDaftar()}${form ? `<footer class="bs-bar">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</footer>` : ""}`;
  window.scrollTo(0, y); pascaRender();
}
async function pascaRender() {
  if (X.view !== "form" || !X.petaOn) { if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; } return; }
  const el = document.getElementById("bs-peta"), inp = document.querySelector('[data-b="lok"]'); if (!el || !inp) return;
  if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; }
  const ap = alamatIkutPin({ input: inp, saran: document.getElementById("bs-saran") }), f = X.f;
  const o = await petaPin(el, { pins: f.lokK ? [{ id: "lok", label: "●", lat: f.lokK.lat, lng: f.lokK.lng }] : [], buatSaatKlik: { id: "lok", label: "●" }, onGeser: (_, lat, lng) => { f.lokK = { lat, lng }; X.kotor = true; ap.geser(lat, lng); const k = document.getElementById("bs-koord"); if (k) { k.textContent = `Titik: ${lat.toFixed(5)}, ${lng.toFixed(5)}`; k.href = urlMaps(lat, lng); } } });
  X.petaObj = o;
}
const segarProg = () => { const f = X.f, p = B.persen(f), h = B.hitung(f), a = document.getElementById("bs-pg"), t = document.getElementById("bs-pt"); if (a) a.style.width = p + "%"; if (t) t.textContent = `${p}% lengkap · ${B.nT(f.unit)} ban · ${h.total} item aktif`; };

/* ---------- aksi ---------- */
const it = (a, j) => X.f.areas[a].items[j];
const nums = (t) => t.dataset.x.split(",");
function resetUnit(u) { const f = X.f; f.unit = u; f.areas = B.buatAreas(u, aturDari(X.c.kelId).cek); f.ban = Array(B.nT(u)).fill(""); X.banSel = null; }
async function pakaiNopol(v) {
  const f = X.f; f.np = B.normNopol(v); X.kotor = true; const a = B.cariArmada(X.c.armada(), f.np);
  if (a) { f.milik = a.milik || "Internal"; f.vendor = a.vendor || ""; const u = B.unitDariNama(a.jenisArmada); if (u && u !== f.unit) { if (!dirty(f)) { resetUnit(u); toast(`${f.np} terdaftar di Armada sebagai ${B.UN[u].n}; item dan denah ban mengikuti.`); } else toast(`${f.np} terdaftar di Armada sebagai ${B.UN[u].n}.`, "ok", { durasi: 12000, aksi: { teks: "Pakai jenis ini", fn: () => { resetUnit(u); gambar(); } } }); } }
  gambar();
}
async function ubahUnit(u) {
  if (u === X.f.unit) return;
  if (dirty(X.f) && !(await konfirmasi("Ganti jenis unit?", "Daftar item dan denah ban dibuat ulang untuk unit baru. Isian saat ini hilang.", "Ganti unit"))) return gambar();
  resetUnit(u); X.kotor = true; toast(`Unit ${B.UN[u].n}: item dan denah ban (${B.nT(u)} ban) mengikuti jenis unit.`); gambar();
}
function bukaFormBaru(awal = {}) { X.f = B.dokBaru(X.c.kelId, { namaOleh: X.c.u.nama || "", dibuatOleh: X.c.u.uid, ...awal }, aturDari(X.c.kelId).cek); X.view = "form"; X.kotor = false; Object.assign(X, { menu: "", amenu: "", banSel: null, petaOn: false, tambahItem: "", renItem: "", renArea: "", tambahArea: false }); window.scrollTo(0, 0); gambar(); }
async function bukaDraf(id, lihat) {
  const r = X.daftar.find((d) => d.id === id); if (!r) return;
  const f = B.dariDok(id, r); f.dibuat = B.ms(r.dibuat) || Date.now(); await isiUrl(f);
  X.f = f; X.view = "form"; X.kotor = false; Object.assign(X, { menu: "", amenu: "", banSel: null, petaOn: false, tambahItem: "", renItem: "", renArea: "", tambahArea: false }); window.scrollTo(0, 0); gambar();
  if (lihat && f.status === "terbit") pratinjau();
}
async function keluarForm() {
  if (X.kotor && X.f.status === "draf" && !(await konfirmasi("Keluar tanpa menyimpan?", "Perubahan yang belum disimpan akan hilang. Pakai Simpan draf bila ingin melanjutkannya nanti.", "Keluar"))) return;
  X.view = "daftar"; X.f = null; X.petaOn = false; gambar();
}
const pilihEnt = async (awal) => { const D = window.__islDok; return D && D.pilihEntitas ? D.pilihEntitas(awal || "isl", true) : awal || "isl"; }; // pemilik memilih ISL atau LPCL tiap terbit
const adaDokumen = () => !!(window.__islDok && window.__islDok.render);
const siapDok = async () => { try { await (X.dok || (X.dok = siapkanDokumen(X.c.u))); } catch (err) { X.dok = null; console.error(err); } return adaDokumen(); }; // akun Daily Job saja: inti dokumen dimuat sendiri
const tampil = (f) => tampilanDari(f, { ent: f.ent || "isl", no: f.status === "terbit" ? f.no : "DRAF (belum terbit)", tgl: B.ms(f.terbit) || Date.now() });

async function pratinjau() {
  const f = X.f; if (!(await siapDok())) return toast("Pratinjau PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  if (!f.ent) { const ent = await pilihEnt("isl"); if (!ent) return; f.ent = ent; }
  toast("Menyiapkan pratinjau…", "ok", { durasi: 2500 });
  try {
    const r = await renderBast(tampil(f)), lapis = document.createElement("div"); lapis.className = "bs-pv"; lapis.id = "bs-pv";
    lapis.innerHTML = `<div class="bs-pvk"><div class="bs-pvh"><b>Pratinjau dokumen · ${r.n} halaman</b><button type="button" class="bs-btn" data-bs="pvx">Tutup</button></div><div class="bs-pvc" id="bs-pvc" data-no-i18n></div></div>`;
    document.body.appendChild(lapis);
    const c = lapis.querySelector("#bs-pvc"), s = Math.min(1, (c.clientWidth - 16) / 794);
    r.pages.forEach((pg) => { const w = document.createElement("div"); w.className = "bs-pvp"; w.style.cssText = `width:${794 * s}px;height:${1123 * s}px`; const k = pg.cloneNode(true); k.style.cssText = `transform:scale(${s});transform-origin:0 0;position:absolute;left:0;top:0`; w.appendChild(k); c.appendChild(w); });
    r.host.remove();
  } catch (err) { console.error(err); toast("Pratinjau belum bisa dibuat: " + e(err.message || err), "bahaya"); }
}
const tokenBaru = () => { const b = new Uint8Array(16); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "Zk"; }; // 22 karakter base64url
async function selesaikanPdf(f, bagi = true) {
  const { blob } = await pdfBast(tampil(f)), nama = `bast-${String(f.no).replace(/[^\w]+/g, "-")}.pdf`, path = `dailyjob/${f.kelompokId}/dok/${f.id}/${nama}`;
  const url = await unggahBlob(path, blob, "application/pdf"), token = f.token || tokenBaru();
  await setDoc(doc(db, "dj_dok_bagi", token), { dokId: f.id, kelompokId: f.kelompokId, judul: NAMA_JUDUL[f.jenis] || "BAST", no: f.no, ent: f.ent, pdfPath: path, dibuatOleh: X.c.u.uid, aktif: true, berlakuSampai: Date.now() + masaBagiMs(aturDari(f.kelompokId)), diubah: serverTimestamp() });
  await updateDoc(rekRef(f.id), { pdf: path, token, diubah: serverTimestamp() });
  f.pdf = path; f.token = token; f.pdfUrl = url; f.blob = blob; upsert(rekDari(f));
  if (bagi) bagikan(f);
}
function bagikan(f, pdfUrl) { bukaBagikan({ judul: NAMA_JUDUL[f.jenis] || "BAST", no: f.no, sub: f.np, url: tautanBagi("b", f.token), blob: f.blob || null, pdfUrl: pdfUrl || f.pdfUrl || "", namaFile: B.namaBerkas(f.no, f.np) }); }
async function sinkronArmada(f) {
  const c = X.c, a = B.cariArmada(c.armada(), f.np), odo = Number(String(f.odo).replace(/\D/g, "")) || null;
  try {
    if (!a && f.pelihara) { const id = B.idBaru("dj"), data = { kelompokId: f.kelompokId, plat: B.normNopol(f.np), jenisArmada: B.UN[f.unit].n, bak: "", milik: f.milik, vendor: f.milik === "Vendor" ? f.vendor : "", kir: null, stnk: null, pajak: null, servis: { odo }, sewa: null, catatan: `Dibuat otomatis dari ${f.no}. Lengkapi dokumen kendaraan.`, aktif: true, riwayat: [], diubah: serverTimestamp() }; await setDoc(doc(db, "dj_armada", id), data); c.tambahArmada({ id, ...data, diubah: null }); toast(`Kendaraan ${data.plat} ditambahkan ke Armada. Lengkapi KIR, STNK, dan pajaknya.`); }
    else if (a && odo && odo > (Number((a.servis || {}).odo) || 0)) { await updateDoc(doc(db, "dj_armada", a.id), { "servis.odo": odo, diubah: serverTimestamp() }); a.servis = { ...(a.servis || {}), odo }; }
  } catch (err) { console.warn(err); toast("BAST terbit, tetapi data Armada belum tersinkron (hak akses). Tambahkan kendaraan di tab Armada.", "bahaya"); }
}
async function terbitkan() {
  const f = X.f; if (X.kirim || f.status !== "draf") return;
  if (!(await siapDok())) return toast("Penerbitan PDF memerlukan modul dokumen yang belum termuat di akun ini. Simpan draf, lalu terbitkan lewat akun admin.", "bahaya");
  const m = B.cekTerbit(f, !!B.cariArmada(X.c.armada(), f.np), !!(f.pakaiTtd && window.__islDok && window.__islDok.ttdSaya && window.__islDok.ttdSaya()));
  if (m.length) { f.areas.forEach((a) => { if (a.items.some((i) => !i.na && (!i.s || ((i.s === "r" || i.s === "t") && (!i.note.trim() || !i.foto))))) a.open = true; }); gambar(); return toast(`<b>BAST belum bisa diterbitkan. Lengkapi dulu:</b><ul class="bs-ul">${m.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`, "bahaya"); }
  const ent = await pilihEnt(f.ent || "isl"); if (!ent) return; f.ent = ent;
  X.kirim = true; gambar();
  try {
    await simpan(true);
    const r = await X.c.panggil("djNomor", { kelompokId: f.kelompokId, jenis: ent === "lpc" ? "BASTL" : "BAST" }), no = String((r && r.nomor) || ""); if (!no) throw new Error("Nomor BAST belum bisa diambil.");
    await updateDoc(rekRef(f.id), { status: "terbit", no, ent, terbit: serverTimestamp(), diubah: serverTimestamp() });
    f.status = "terbit"; f.no = no; f.terbit = Date.now(); upsert(rekDari(f)); X.kotor = false;
    await sinkronArmada(f); X.kirim = false; gambar();
    try { await selesaikanPdf(f); toast(`BAST terbit: ${e(no)}. PDF siap dibagikan.`); } catch (err) { console.error(err); toast("BAST sudah terbit, tetapi PDF belum terbentuk: " + e(err.message || err) + ". Buka daftar dokumen lalu ketuk Buat ulang PDF.", "bahaya"); }
  } catch (err) { console.error(err); toast("BAST belum terbit: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function ulangPdf(id) {
  const r = X.daftar.find((d) => d.id === id); if (!r || X.kirim) return; if (!(await siapDok())) return toast("Pembuatan PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  const f = B.dariDok(id, r); f.dibuat = B.ms(r.dibuat); f.terbit = B.ms(r.terbit) || Date.now(); X.f = f; X.kirim = true; toast("Membuat ulang PDF…", "ok", { durasi: 2500 });
  try { await isiUrl(f); await selesaikanPdf(f); gambar(); } catch (err) { console.error(err); toast("PDF belum terbentuk: " + e(err.message || err), "bahaya"); }
  X.f = null; X.kirim = false; gambar();
}
async function bagiDok(id) {
  const r = X.daftar.find((d) => d.id === id); if (!r) return;
  const url = r.pdf ? await urlDari(r.pdf) : ""; bagikan({ ...B.dariDok(id, r), jenis: r.sub, no: r.no, np: r.np, token: r.token }, url);
}

/* tanda tangan penerima di kanvas */
function bukaTtd(t) {
  const wakil = !!(t && t.dataset && t.dataset.bs === "ttdw");
  const l = document.createElement("div"); l.className = "bs-pv"; l.id = "bs-ttdm"; l.dataset.noI18n = ""; l.dataset.untuk = wakil ? "wakil" : "penerima";
  l.innerHTML = `<div class="bs-pvk bs-ttdk"><div class="bs-pvh"><b data-i18n="1">Tanda tangan ${wakil ? "wakil perusahaan" : e(B.peranTeks(X.f))}</b></div><div class="bs-cvw"><canvas id="bs-cv" aria-label="Area tanda tangan"></canvas><span class="bs-cvt">Tanda tangan di sini</span></div><div class="bs-pvh"><button type="button" class="bs-btn" data-bs="ttdx">Batal</button><button type="button" class="bs-btn" data-bs="ttdc">Hapus</button><button type="button" class="bs-btn bs-btn--a" data-bs="ttds">Simpan</button></div></div>`;
  document.body.appendChild(l);
  const cv = l.querySelector("#bs-cv"), w = cv.parentElement.clientWidth, h = 220, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px";
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0A2A4A";
  let gambarOn = false; cv._ada = false;
  const pt = (ev) => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  cv.addEventListener("pointerdown", (ev) => { cv.setPointerCapture(ev.pointerId); gambarOn = true; const [x, y] = pt(ev); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); cv._ada = true; l.querySelector(".bs-cvt").hidden = true; ev.preventDefault(); });
  cv.addEventListener("pointermove", (ev) => { if (!gambarOn) return; const [x, y] = pt(ev); g.lineTo(x, y); g.stroke(); ev.preventDefault(); });
  const selesai = () => { gambarOn = false; }; cv.addEventListener("pointerup", selesai); cv.addEventListener("pointercancel", selesai);
}
async function simpanTtd() {
  const cv = document.getElementById("bs-cv"); if (!cv) return;
  if (!cv._ada) return toast("Tanda tangan masih kosong. Goreskan tanda tangan di kotak.", "bahaya");
  const blob = await new Promise((ok) => cv.toBlob(ok, "image/png")), wakil = document.getElementById("bs-ttdm")?.dataset.untuk === "wakil", kunci = wakil ? "ttdw" : "ttd"; document.getElementById("bs-ttdm")?.remove();
  X.sibuk.add(kunci); gambar();
  try { const path = wakil ? `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/ttd-wakil.png` : `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/ttd-penerima-${Date.now()}.png`, url = await unggahBlob(path, blob, "image/png"); X.f[wakil ? "ttdWakil" : "ttdPenerima"] = { path, url: wakil ? url + (url.includes("?") ? "&" : "?") + "v=" + Date.now() : url }; X.kotor = true; }
  catch (err) { console.error(err); toast("Tanda tangan belum terunggah: " + e(err.message || err), "bahaya"); }
  X.sibuk.delete(kunci); gambar();
}

const undo = (pesan, fn) => toast(pesan, "ok", { durasi: 9000, aksi: { teks: "Urungkan", fn: () => { fn(); gambar(); } } });
const AKSI = {
  kembali: () => (X.view === "form" ? keluarForm() : tutup()),
  baru: () => bukaFormBaru(), buka: (t) => bukaDraf(t.dataset.id), lihat: (t) => bukaDraf(t.dataset.id, true), bagidok: (t) => bagiDok(t.dataset.id), ulangpdf: (t) => ulangPdf(t.dataset.id),
  simpan: simpanDraf, pv: pratinjau, terbit: terbitkan, bagi: () => bagikan(X.f),
  pvx: () => document.getElementById("bs-pv")?.remove(),
  milik: (t) => { X.f.milik = t.dataset.x; X.kotor = true; gambar(); },
  peta: () => { X.petaOn = !X.petaOn; gambar(); },
  async gps() { X.sibuk.add("gps"); gambar(); const p = await lokasiSekarang(8000); X.sibuk.delete("gps"); if (!p) { toast("Lokasi belum terbaca. Izinkan akses lokasi di peramban, atau pilih di peta.", "bahaya"); return gambar(); } X.f.lokK = p; X.kotor = true; try { const r = await panggilPeta("geocodeAlamat", { lat: p.lat, lng: p.lng }); if (r && r.alamatFormat) X.f.lok = r.alamatFormat; } catch (_) { /* alamat bisa diketik */ } gambar(); },
  area: (t) => { const a = X.f.areas[+t.dataset.x]; a.open = !a.open; gambar(); },
  amenu: (t) => { const a = X.f.areas[+t.dataset.x]; X.amenu = X.amenu === a.id ? "" : a.id; X.renArea = ""; gambar(); },
  aren: (t) => { X.renArea = X.f.areas[+t.dataset.x].id; gambar(); document.getElementById("bs-na")?.focus(); }, aok: () => { X.renArea = ""; X.amenu = ""; X.kotor = true; gambar(); },
  aup: (t) => { const a = +t.dataset.x, l = X.f.areas; [l[a - 1], l[a]] = [l[a], l[a - 1]]; X.kotor = true; gambar(); }, adn: (t) => { const a = +t.dataset.x, l = X.f.areas; [l[a + 1], l[a]] = [l[a], l[a + 1]]; X.kotor = true; gambar(); },
  ana: (t) => { const ar = X.f.areas[+t.dataset.x], semua = ar.items.every((i) => i.na); ar.items.forEach((i) => { i.na = !semua; }); X.kotor = true; gambar(); },
  adel: (t) => { const a = +t.dataset.x, [x] = X.f.areas.splice(a, 1); X.amenu = ""; X.kotor = true; undo(`Area “${x.n}” dihapus.`, () => X.f.areas.splice(a, 0, x)); gambar(); },
  areaadd: () => { X.tambahArea = true; gambar(); document.getElementById("bs-nar")?.focus(); }, areax: () => { X.tambahArea = false; gambar(); },
  areaok: () => { const v = (document.getElementById("bs-nar") || {}).value || ""; if (!v.trim()) return toast("Isi nama area.", "bahaya"); X.f.areas.push({ id: B.idBaru("a"), n: v.trim(), open: true, items: [] }); X.tambahArea = false; X.kotor = true; gambar(); },
  allb: (t) => { X.f.areas[+t.dataset.x].items.forEach((i) => { if (!i.na && !i.s) i.s = "b"; }); X.kotor = true; gambar(); },
  sel: (t) => { const [a, j, s] = nums(t), i = it(+a, +j); i.s = i.s === s ? "" : s; if (i.s === "r" || i.s === "t") i.open = true; X.kotor = true; gambar(); },
  menu: (t) => { X.menu = X.menu === t.dataset.x ? "" : t.dataset.x; gambar(); },
  ren: (t) => { const [a, j] = nums(t); X.renItem = it(+a, +j).id; X.menu = ""; gambar(); document.querySelector(".bs-rn")?.focus(); }, okren: () => { X.renItem = ""; X.kotor = true; gambar(); },
  na: (t) => { const [a, j] = nums(t), i = it(+a, +j); i.na = !i.na; X.menu = ""; X.kotor = true; gambar(); },
  nt: (t) => { const [a, j] = nums(t), i = it(+a, +j); i.open = true; X.menu = ""; gambar(); },
  del: (t) => { const [a, j] = nums(t).map(Number), [x] = X.f.areas[a].items.splice(j, 1); X.menu = ""; X.kotor = true; undo(`Item “${x.n}” dihapus.`, () => X.f.areas[a].items.splice(j, 0, x)); gambar(); },
  addi: (t) => { X.tambahItem = X.f.areas[+t.dataset.x].id; gambar(); document.getElementById("bs-ni")?.focus(); }, addx: () => { X.tambahItem = ""; gambar(); },
  addok: (t) => { const v = (document.getElementById("bs-ni") || {}).value || ""; if (!v.trim()) return toast("Isi nama item.", "bahaya"); X.f.areas[+t.dataset.x].items.push(B.itemBaru(v.trim())); X.tambahItem = ""; X.kotor = true; gambar(); },
  itfoto: (t) => { const [a, j] = nums(t), i = it(+a, +j); return pasangFoto(`${"areas." + a + ".items." + j}-f`, (x) => { i.foto = x; }); },
  ban: (t) => { const i = +t.dataset.x; X.banSel = X.banSel === i ? null : i; gambar(); },
  banv: (t) => { const i = +t.dataset.x, v = t.dataset.v; X.f.ban[i] = v === "t" || v === "" ? v : +v; X.kotor = true; gambar(); }, banok: () => { X.banSel = null; gambar(); },
  foto: (t) => { const k = t.dataset.x; return pasangFoto("s-" + k, (x) => { X.f.foto[k] = x; }); },
  tmadd: () => { X.f.temuan.push({ id: B.idBaru("t"), jenis: "Rusak", lok: B.UMUM, ket: "", foto: null }); X.kotor = true; gambar(); },
  tmf: (t) => { const k = +t.dataset.x, tm = X.f.temuan[k]; return pasangFoto("t-" + tm.id, (x) => { tm.foto = x; }); },
  tmdel: (t) => { const k = +t.dataset.x, [x] = X.f.temuan.splice(k, 1); X.kotor = true; undo("Temuan dihapus.", () => X.f.temuan.splice(k, 0, x)); gambar(); },
  tpk: (t) => { const k = t.dataset.x; X.f[k] = !X.f[k]; X.kotor = true; gambar(); },
  ttdp: bukaTtd, ttdw: bukaTtd, ttdx: () => document.getElementById("bs-ttdm")?.remove(),
  ttdc: () => { const cv = document.getElementById("bs-cv"); if (cv) { cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); cv._ada = false; document.querySelector(".bs-cvt").hidden = false; } }, ttds: simpanTtd,
};
function klik(ev) {
  const r = document.getElementById(ROOT), t = ev.target.closest("[data-bs]"); if (!t) { if (X.menu && !ev.target.closest(".bs-menu")) { X.menu = ""; gambar(); } return; }
  if (ev.target.closest(".bs-adot") && t.dataset.bs === "area") return;
  const f = AKSI[t.dataset.bs]; if (f) { ev.stopPropagation(); Promise.resolve(f(t)).catch((err) => { console.error(err); toast("Gagal: " + e(err.message || err), "bahaya"); }); }
}
function masuk(ev) {
  const t = ev.target; if (t.dataset.ent && ev.key === "Enter") { ev.preventDefault(); const b = document.querySelector(`[data-bs="${t.dataset.ent}"]`); if (b) b.click(); }
  if (ev.key === "Escape") { if (document.getElementById("bs-ttdm")) AKSI.ttdx(); else if (document.getElementById("bs-pv")) AKSI.pvx(); }
  if (t.classList && t.classList.contains("bs-ah") && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); t.click(); }
}
function ketik(ev) {
  const t = ev.target; if (X.view !== "form" && t.id === "bs-cari") { X.cari = t.value; const p = t.selectionStart; gambar(); const n = document.getElementById("bs-cari"); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
  if (X.view !== "form" || !X.f) return;
  if (t.dataset.bn != null) { const i = +t.dataset.bn, v = t.value === "" ? "" : Math.max(0, Math.min(100, Math.round(+t.value || 0))); X.f.ban[i] = v; X.kotor = true; const b = document.querySelector(`[data-bs="ban"][data-x="${i}"] i`); if (b) { b.className = kls(v) + " sel"; b.textContent = v === "" ? "?" : v + "%"; } const tx = document.getElementById("bs-bnt"); if (tx) tx.textContent = v === "" ? "Belum diisi" : "Sisa tapak " + v + "%"; const bd = t.closest(".bs-bned"); if (bd) { const o = t.type === "range" ? bd.querySelector("input[type=number]") : bd.querySelector("input[type=range]"); if (o) o.value = v; bd.querySelectorAll(".bs-chp[data-v]").forEach((x) => x.classList.toggle("on", v !== "" && +x.dataset.v === v)); } segarProg(); return; }
  const p = t.dataset.b; if (!p) return; if (t.type === "checkbox") return; setPath(X.f, p, t.value); X.kotor = true;
  if (t.dataset.hint) { const h = t.closest(".bs-nb").querySelector(".bs-hint"); if (h) h.hidden = !!t.value.trim() && !!it(...p.split(".").slice(1, 4).filter((_, k) => k % 2 === 0).map(Number)).foto; }
  segarProg();
}
function ubah(ev) {
  const t = ev.target; if (X.view !== "form" || !X.f) return;
  if (t.dataset.c === "np") return void pakaiNopol(t.value);
  if (t.dataset.c === "unit") return void ubahUnit(t.value);
  const p = t.dataset.b; if (!p) return;
  if (t.type === "checkbox") { setPath(X.f, p, t.checked); X.kotor = true; return; }
  setPath(X.f, p, t.value); X.kotor = true;
  if (p === "jenis" || p === "pihak.peran") gambar();
}

/* ---------- pintu masuk ---------- */
function tutup() {
  document.getElementById(ROOT)?.remove(); document.getElementById("bs-pv")?.remove(); document.getElementById("bs-ttdm")?.remove();
  document.querySelector(".app-shell")?.classList.remove("bs-sembunyi"); document.body.classList.remove("bs-buka");
  if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; }
  document.removeEventListener("click", klik); document.removeEventListener("input", ketik); document.removeEventListener("change", ubah); document.removeEventListener("keydown", masuk); window.removeEventListener("hashchange", tutup);
  window.scrollTo(0, X.y); X.c = null;
}
/** Dibuka dari Beranda/Armada/detail Tracking. c = konteks daily-job.js; opsi.plat = nopol terisi awal. */
export async function bukaBast(c, opsi = {}) {
  if (!c || !c.kelId) return toast("Pilih kelompok Tracking dulu.", "bahaya");
  if (document.getElementById(ROOT)) return;
  X.c = c; X.y = window.scrollY; X.view = "daftar"; X.f = null; X.cari = ""; X.daftar = []; X.kotor = false; X.kirim = false; X.sibuk = new Set();
  const r = document.createElement("div"); r.id = ROOT; r.className = "bs"; r.setAttribute("role", "region"); r.setAttribute("aria-label", "BAST dan inspeksi");
  document.body.appendChild(r); document.querySelector(".app-shell")?.classList.add("bs-sembunyi"); document.body.classList.add("bs-buka"); window.scrollTo(0, 0);
  document.addEventListener("click", klik); document.addEventListener("input", ketik); document.addEventListener("change", ubah); document.addEventListener("keydown", masuk); window.addEventListener("hashchange", tutup);
  gambar(); siapDok().then(() => { if (X.view === "form") gambar(); }); await muatAtur(c.kelId); await muat();
  if (opsi.plat && !c.lihatSaja) { const a = B.cariArmada(c.armada(), opsi.plat); bukaFormBaru({ np: B.normNopol(opsi.plat), ...(a ? { milik: a.milik || "Internal", vendor: a.vendor || "", unit: B.unitDariNama(a.jenisArmada) || "cdd" } : {}) }); }
}
