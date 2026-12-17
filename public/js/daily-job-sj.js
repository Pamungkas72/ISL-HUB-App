// Layar Surat Jalan (Distribusi) dan Delivery Order (Trailer) di Daily Job Tracking (kesepakatan: docs/kesepakatan/tracking-inspeksi-bast.md, bagian Surat Jalan).
// Halaman penuh seperti BAST (shell aplikasi disembunyikan): daftar dokumen sj (dj_dok) dan formulir terisi dari job. Terbit: entitas, nomor sistem (djNomor) atau nomor dokumen fisik, PDF sesuai opsi cetak, tautan /b/<token>, lembar Bagikan.
// Logika murni: daily-job-sj-hitung.js. PDF: daily-job-sj-pdf.js. Aturan data: firestore.rules (dj_dok jenis sj, dj_dok_bagi).
import { e, toast, konfirmasi } from "./ui.js";
import { db, app } from "./firebase-config.js";
import { doc, setDoc, updateDoc, getDocs, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref as sRef, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { unggahBlob } from "./app-store.js";
import { perkecilGambar } from "./gambar.js";
import { tautanBagi } from "./tautan-pendek.js";
import { bukaBagikan } from "./dok-bagikan.js";
import * as B from "./daily-job-sj-hitung.js";
import { pdfSj, renderSj, tampilanDari } from "./daily-job-sj-pdf.js";
import { siapkanDokumen } from "./daily-job-bast-dok.js";
import { muatAtur, aturDari } from "./daily-job-atur.js";
import { masaBagiMs } from "./daily-job-atur-hitung.js";

const X = { c: null, view: "daftar", daftar: [], muat: false, galat: "", cari: "", f: null, job: null, kotor: false, kirim: false, sibuk: new Set(), y: 0 };
const ROOT = "sj-layar";
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
const setPath = (o, p, v) => { const a = p.split("."), l = a.pop(); a.reduce((x, k) => x[k], o)[l] = v; };
const rekRef = (id) => doc(db, "dj_dok", id);
const tglP = (m) => (m ? new Date(m).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "–");
const kunci = () => !!X.f && X.f.status === "terbit";
const unitKey = (f) => (f.mode === "Trailer" ? f.t.jenis.toLowerCase() : f.d.drop === "Multi" ? "multi" : "single");

/* ---------- data ---------- */
async function muat() {
  X.muat = true; X.galat = ""; gambar();
  try {
    const s = await getDocs(query(collection(db, "dj_dok"), where("kelompokId", "==", X.c.kelId)));
    X.daftar = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.jenis === "sj").sort((a, b) => B.ms(b.dibuat) - B.ms(a.dibuat));
  } catch (err) { console.error(err); X.galat = "Daftar dokumen belum bisa dibaca. Coba lagi, atau minta pemilik memasang aturan Firestore terbaru."; }
  X.muat = false; gambar();
}
const urlDari = async (path) => { try { return await getDownloadURL(sRef(getStorage(app), path)); } catch (_) { return ""; } };
const rekDari = (f) => ({ id: f.id, kelompokId: f.kelompokId, jenis: "sj", sub: f.mode, status: f.status, ent: f.ent || "", no: f.status === "draf" ? "" : f.no || "", np: B.nopolDok(f), unit: unitKey(f), data: B.keData(f), dibuatOleh: f.dibuatOleh, namaOleh: f.namaOleh, dibuat: f.dibuat || Date.now(), terbit: f.terbit || null, pdf: f.pdf || "", token: f.token || "" });
const upsert = (r) => { const i = X.daftar.findIndex((x) => x.id === r.id); if (i >= 0) X.daftar[i] = { ...X.daftar[i], ...r }; else X.daftar.unshift(r); };
async function simpan(diam) {
  const f = X.f; if (f.status !== "draf" && !diam) return;
  const r = rekDari(f), isi = { sub: r.sub, ent: r.ent, no: r.no, np: r.np, unit: r.unit, data: r.data };
  if (!f.dibuat) { await setDoc(rekRef(f.id), { kelompokId: f.kelompokId, jenis: "sj", status: "draf", ...isi, dibuatOleh: X.c.u.uid, namaOleh: X.c.u.nama || "", dibuat: serverTimestamp(), diubah: serverTimestamp(), terbit: null, pdf: "", token: "" }); f.dibuat = Date.now(); f.dibuatOleh = X.c.u.uid; f.namaOleh = X.c.u.nama || ""; }
  else if (f.status === "draf") await updateDoc(rekRef(f.id), { ...isi, diubah: serverTimestamp() });
  upsert(rekDari(f)); X.kotor = false;
}
async function simpanDraf() {
  if (X.kirim) return; X.kirim = true; gambar();
  try { await simpan(); toast("Draf tersimpan."); } catch (err) { console.error(err); toast("Draf belum tersimpan: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
const ambilFile = () => new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.setAttribute("capture", "environment"); i.onchange = () => ok((i.files && i.files[0]) || null); i.oncancel = () => ok(null); i.click(); });
async function fotoFisik() {
  const file = await ambilFile(); if (!file || X.sibuk.has("fis")) return;
  X.sibuk.add("fis"); gambar();
  try { const f2 = await perkecilGambar(file), path = `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/dok-fisik-${Date.now()}.${/png/.test(f2.type) ? "png" : "jpg"}`; X.f.fotoFis = { path, url: await unggahBlob(path, f2, f2.type || "image/jpeg") }; X.kotor = true; }
  catch (err) { console.error(err); toast("Foto belum terunggah: " + e(err.message || err), "bahaya"); }
  X.sibuk.delete("fis"); gambar();
}

/* ---------- formulir: pembantu tampilan ---------- */
const chip = (k, t) => `<span class="bs-chip bs-chip--${k}">${t}</span>`;
const fld = (p, l, o = {}) => {
  const v = getPath(X.f, p) ?? "", off = (kunci() && !o.aktif) || o.ro ? " disabled" : "";
  const ia = o.opts ? `<select data-b="${p}"${off}>${(o.opts.includes(v) ? o.opts : [v, ...o.opts]).map((x) => `<option${v === x ? " selected" : ""}>${e(x)}</option>`).join("")}</select>` : `<input data-b="${p}" value="${e(v)}"${off}${o.im ? ` inputmode="${o.im}"` : ""}${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${o.up ? ' autocapitalize="characters"' : ""}>`;
  return `<label class="bs-f"><span>${l}</span>${ia}</label>`;
};
const chp = (a, x, l, on) => `<button type="button" class="bs-chp${on ? " on" : ""}" data-sj="${a}" data-x="${x}"${kunci() && a !== "ck" ? " disabled" : ""} aria-pressed="${!!on}">${on ? '<i aria-hidden="true">✓</i> ' : ""}${l}</button>`;
const ckb = (p, l) => `<label class="bs-ck"><input type="checkbox" data-b="${p}"${getPath(X.f, p) ? " checked" : ""}${kunci() ? " disabled" : ""}><span>${l}</span></label>`;
const stp = (a, v) => `<span class="sj-spn"><button type="button" data-sj="${a}" data-x="-1" aria-label="Kurangi"${kunci() ? " disabled" : ""}>−</button><b>${v}</b><button type="button" data-sj="${a}" data-x="1" aria-label="Tambah"${kunci() ? " disabled" : ""}>+</button></span>`;
/** Daftar baris isian (kontainer, barang, drop): kartu kecil per baris, tombol Hapus 44 px. kol = [[kunci, label, opsi?]]. */
function baris(p, kol, nama, tambah, ketik) {
  const arr = getPath(X.f, p), off = kunci();
  return `<div class="sj-rows">${arr.map((_, i) => `<div class="sj-row"><div class="sj-row__h"><b>${nama} ${i + 1}</b>${off || arr.length < 2 ? "" : `<button type="button" class="bs-btn bs-sm bs-bhy" data-sj="hapus" data-x="${p}|${i}">Hapus</button>`}</div><div class="bs-fg2 sj-fg">${kol.map(([k, l, o]) => fld(`${p}.${i}.${k}`, l, o ? { opts: typeof o === "function" ? o() : o } : {})).join("")}</div></div>`).join("")}${off ? "" : `<button type="button" class="bs-btn bs-btn--g" data-sj="tambah" data-x="${ketik}">+ ${tambah}</button>`}</div>`;
}
const SIZE = ["20", "40", "40HC", "45"], TIPE = ["Dry", "Reefer", "Open top", "Flat rack", "Tnk"], MUAT = ["FCL", "LCL", "Kosong"], KARGO = ["Umum", "DG"];

function htmlNomor() {
  const f = X.f, T = f.mode === "Trailer", kd = T ? "DO" : "surat jalan", fis = f.noSrc === "fis", ganda = B.nomorGandaMasuk(f, X.daftar);
  const pil = `<div class="bs-lbl">Nomor ${kd}</div><div class="bs-seg">${chp("nosrc", "sis", "Nomor sistem", !fis)}${chp("nosrc", "fis", "Sudah ada di dokumen fisik", fis)}</div>`;
  if (!fis) return `${pil}<label class="bs-f"><span>No. ${kd}</span><input value="${e(f.status === "terbit" ? f.no : "Otomatis saat terbit")}" disabled></label><div class="bs-cat">Nomor dibuat sistem per entitas (ISL/LPCL), berurut per bulan.</div>`;
  const ft = f.fotoFis && f.fotoFis.url ? `<img class="sj-ft" src="${e(f.fotoFis.url)}" alt="Foto dokumen fisik">` : "";
  return `${pil}${fld("noFis", `No. ${kd} (sesuai dokumen fisik)`, { ph: T ? "mis. DO-0091234" : "mis. SJ 004512 dari buku SJ / customer" })}<div id="sj-ganda" class="bs-hint sj-ganda" role="alert"${ganda ? "" : " hidden"}>Nomor ini sudah dipakai di dokumen lain yang terbit. Periksa lagi nomornya.</div>
  <div class="bs-lokb"><button type="button" class="bs-chp${f.fotoFis ? " on" : ""}" data-sj="fotofis"${kunci() ? " disabled" : ""}>${X.sibuk.has("fis") ? "Mengunggah…" : f.fotoFis ? '<i aria-hidden="true">✓</i> Foto dokumen fisik · ketuk untuk ganti' : "📷 Foto dokumen fisik (opsional)"}</button>${ft}</div><div class="bs-cat">Dipakai bila nomor sudah tercetak di buku ${kd}/karbon atau diberi customer. PDF dan arsip memakai nomor ini; nomor ganda diperingatkan.</div>`;
}
function htmlData() {
  const f = X.f, T = f.mode === "Trailer", t = f.t, d = f.d, R = B.RUTE[t.jenis], mulai = t.jenis === "Domestik" && t.bawa ? 1 : 0;
  const unit = `<div class="bs-kartu bs-g"><div class="bs-row"><b class="bs-nopol bs-t1">${e(B.nopolDok(f) || "Nopol belum diisi")}</b>${kunci() ? chip("ok", "Terbit · " + e(f.no)) : chip("w", "Draf")}</div>
    <div><div class="bs-lbl">Jenis dokumen</div><div class="bs-seg">${["Trailer", "Distribusi"].map((x) => chp("mode", x, x === "Trailer" ? "Trailer (Delivery Order)" : "Distribusi (Surat Jalan)", f.mode === x)).join("")}</div></div>
    ${T ? `<div><div class="bs-lbl">Jenis order</div><div class="bs-seg">${B.JENIS_ORDER.map((x) => chp("jenis", x, x, t.jenis === x)).join("")}</div>${t.jenis === "Domestik" ? `<div style="margin-top:8px">${ckb("t.bawa", "Trailer sudah membawa kontainer (lewati ambil kontainer kosong)")}</div>` : ""}</div>`
      : `<div class="bs-fg2"><div><div class="bs-lbl">Tipe</div><div class="bs-seg">${["Reguler", "Express"].map((x) => chp("tipe", x, x, d.tipe === x)).join("")}</div></div><div><div class="bs-lbl">Drop</div><div class="bs-seg">${["Single", "Multi"].map((x) => chp("drop", x, x + " drop", d.drop === x)).join("")}</div></div></div>`}
    ${htmlNomor()}${fld(T ? "t.ref" : "d.ref", "Ref. order (No. job)", { ro: !!f.jobId })}${fld(T ? "t.tgl" : "d.tgl", "Tanggal kirim", { ph: "yyyy-mm-dd" })}</div>`;
  const rute = T ? `<div class="bs-kartu bs-g"><div class="bs-lbl">Rute</div><div class="bs-fg2">${R.map((r, i) => (i < mulai ? "" : fld(`t.lok.${i}`, `${i + 1 - mulai}. ${r[0]}`))).join("")}</div><div class="bs-cat">Waktu tiap langkah terisi otomatis dari langkah driver; bila belum ada, dicetak kosong untuk ditulis tangan.</div></div>`
    : `<div class="bs-kartu bs-g"><div class="bs-lbl">Rute</div><div class="bs-fg2">${fld("d.pick", "Pick up")}${fld("d.brk", "Berangkat (tanggal dan jam)", { ph: "otomatis dari langkah driver" })}</div>${baris("d.drops", [["n", "Nama penerima"], ["al", "Alamat"], ["tiba", "Tiba (tanggal dan jam)"]], "Drop", "Tambah drop", "drop")}</div>`;
  const uni = `<div class="bs-kartu bs-g"><div class="bs-lbl">Unit & dokumen</div><div class="bs-fg2">${T ? [fld("t.np", "No. mobil", { up: 1 }), fld("t.drv", "Driver"), fld("t.hp", "HP driver", { im: "tel" }), fld("t.chasis", "No. chasis"), fld("t.tare", "Tare"), fld("t.book", "Booking / BL"), fld("t.po", "PO #"), fld("t.inv", "Invoice #"), fld("t.exp", "Exp. DO")].join("")
    : [fld("d.np", "No. mobil", { up: 1 }), fld("d.unit", "Unit"), fld("d.drv", "Driver"), fld("d.hp", "HP driver", { im: "tel" }), fld("d.soc", "No. order customer"), fld("d.peng", "Pengaman (gembok/seal)")].join("")}</div></div>`;
  return { kiri: `<div class="bs-g">${unit}${rute}${uni}</div>`, kontainer: T ? `<div class="bs-kartu"><div class="bs-lbl">Kontainer</div>${baris("t.kont", [["no", "No. kontainer"], ["seal", "Seal"], ["size", "Size", SIZE], ["tipe", "Tipe", TIPE], ["muat", "Muatan", MUAT], ["kargo", "Kargo", KARGO]], "Kontainer", "Tambah kontainer", "kont")}</div>` : "" };
}
function htmlBarang() {
  const f = X.f, T = f.mode === "Trailer"; if (T && f.t.jenis === "Repo") return "";
  return `<div class="bs-kartu"><div class="bs-lbl">Barang</div>${T ? baris("t.brg", [["n", "Deskripsi"], ["q", "Jumlah"], ["k", "Kemasan"], ["b", "Berat (kg)"], ["v", "Volume (m³)"]], "Barang", "Tambah barang", "brgT")
    : baris("d.brg", [...(f.d.drop === "Multi" ? [["t", "Drop ke", () => f.d.drops.map((_, i) => String(i + 1))]] : []), ["n", "Deskripsi"], ["q", "Jumlah"], ["k", "Satuan"], ["b", "Berat (kg)"], ["v", "Volume (m³)"]], "Barang", "Tambah barang", "brgD")}</div>`;
}
function htmlTampil() {
  const f = X.f, T = f.mode === "Trailer", kol = T ? [["unitx", "No. chasis dan tare"], ["refc", "Booking/BL, PO, invoice"], ["barang", "Tabel barang"], ["b_vol", "Kolom volume (m³)"]] : [["soc", "No. order customer"], ["peng", "Pengaman"], ["b_vol", "Kolom volume (m³)"]];
  return `<div class="bs-kartu"><div class="bs-lbl">Kolom ditampilkan</div><div class="bs-g">${kol.map(([k, l]) => ckb("col." + k, l)).join("")}</div><div class="bs-row" style="margin-top:12px"><span class="bs-mu bs-kc">Baris barang kosong (tulis tangan)</span>${stp("emp", f.emp)}</div></div>`;
}
function htmlCetak() {
  const f = X.f, ck = f.ck, kr = ck.f === "karbon", K = f.kontak, [uw, uh] = B.ukuranMm(ck);
  return `<div class="bs-kartu bs-g"><div class="bs-lbl">Opsi cetak</div><div class="bs-seg">${chp("ck", "f|karbon", "Kertas karbon", kr)}${chp("ck", "f|a5", "HVS A4 dibagi 2", !kr)}</div>
    <div><div class="bs-lbl">${kr ? "Jumlah rangkap" : "Jumlah salinan"}</div><div class="bs-seg">${[2, 3, 4, 5].map((n) => chp("ck", "n|" + n, String(n), ck.n === n)).join("")}</div></div>
    <div><div class="bs-lbl">Label ${kr ? "rangkap" : "salinan"}</div><div class="bs-fg2 sj-fg">${ck.lb.slice(0, ck.n).map((_, i) => `<label class="bs-f"><span>${kr ? `${i + 1} ${e(B.WARNA[i][0])}` : "Salinan " + (i + 1)}</span><input data-b="ck.lb.${i}" value="${e(ck.lb[i])}"></label>`).join("")}</div></div>
    ${kr ? `<div><div class="bs-lbl">Ukuran kertas karbon</div><div class="bs-seg">${Object.entries(B.UKURAN).map(([k, v]) => chp("ck", "uk|" + k, e(v[0]), ck.uk === k)).join("")}</div>${ck.uk === "Kustom" ? `<div class="bs-fg2">${fld("ck.w", "Lebar (cm)", { im: "decimal", aktif: 1 })}${fld("ck.h", "Tinggi (cm)", { im: "decimal", aktif: 1 })}</div>` : ""}</div><div class="bs-cat">Dicetak 1 kali di kertas karbon ${ck.n} rangkap (${(uw / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} × ${(uh / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} cm). Warna dan label tiap rangkap tercetak di kaki dokumen; isi diskalakan ke ukuran kertas.</div>`
      : `<div class="bs-cat">${ck.n} salinan ukuran A5 di ${B.lembarA5(ck.n)} lembar A4 mendatar, dengan garis potong. Label salinan tercetak di kaki tiap salinan.</div>`}
    <div><div class="bs-lbl">Kontak di dokumen</div><div class="bs-fg2 sj-fg sj-1k">${[["nama", "Nama admin"], ["wa", "WhatsApp"], ["email", "Email"]].map(([k, l]) => `<label class="bs-f"><span>${l}</span><input data-b="kontak.${k}" value="${e(K[k] || "")}"></label>`).join("")}<label class="bs-f sj-lebar"><span>Kalimat promosi</span><input data-b="kontak.promo" value="${e(K.promo || "")}"></label></div></div></div>`;
}
function htmlForm() {
  const { kiri, kontainer } = htmlData();
  return `<div class="bs-pad bs-cols">${kiri}<div class="bs-g">${kontainer}${htmlBarang()}${htmlTampil()}${htmlCetak()}</div></div>`;
}
function htmlDaftar() {
  const q = X.cari.trim().toLowerCase(), l = X.daftar.filter((d) => !q || [d.np, d.no, d.sub, d.namaOleh, (d.data || {}).customer].join(" ").toLowerCase().includes(q));
  const kartu = (d) => {
    const t = d.status === "terbit", ok = !t || (d.pdf && d.token);
    return `<div class="bs-kd"><div class="bs-k1"><b class="bs-nopol bs-t1">${e(d.np || "–")}</b>${t ? chip("ok", "Terbit") : chip("w", "Draf")}</div><div class="bs-k2 bs-t1">${e(d.sub || "")} · ${e(tglP(B.ms(d.terbit) || B.ms(d.dibuat)))}</div><div class="bs-k3 bs-t1 bs-mu">${e(t ? d.no : "Belum bernomor")} · ${e((d.data || {}).customer || d.namaOleh || "–")}</div>
    <div class="bs-k4">${!t ? `<button type="button" class="bs-btn bs-btn--a" data-sj="buka" data-id="${e(d.id)}">Lanjutkan</button>` : ok ? `<button type="button" class="bs-btn bs-btn--a" data-sj="bagidok" data-id="${e(d.id)}">Bagikan &amp; cetak</button>` : `<button type="button" class="bs-btn bs-btn--a" data-sj="ulangpdf" data-id="${e(d.id)}">Buat ulang PDF</button>`}<button type="button" class="bs-btn" data-sj="lihat" data-id="${e(d.id)}">${t ? "Pratinjau" : "Buka"}</button></div></div>`;
  };
  return `<div class="bs-pad bs-g"><div class="bs-bar0"><input type="search" class="bs-in bs-cari" id="sj-cari" value="${e(X.cari)}" placeholder="Cari nopol, nomor, customer, atau pembuat" aria-label="Cari dokumen">${X.c.lihatSaja ? "" : '<button type="button" class="bs-btn bs-btn--a" data-sj="baru">+ Surat jalan baru</button>'}</div>
  ${X.muat ? '<div class="bs-kosong" role="status">Memuat…</div>' : X.galat ? `<div class="bs-galat galat-otomatis" role="alert">${e(X.galat)}</div>` : l.length ? `<div class="bs-daftar">${l.map(kartu).join("")}</div>` : `<div class="bs-kosong">${q ? "Tidak ada dokumen yang cocok." : "Belum ada surat jalan atau delivery order. Ketuk “+ Surat jalan baru” untuk memulai."}</div>`}</div>`;
}

/* ---------- kerangka layar ---------- */
const aksiForm = () => (kunci() ? [["Surat jalan baru", "baru", ""], ["Pratinjau", "pv", ""], ["Bagikan & cetak", "bagi", "bs-btn--a"]] : [["Simpan draf", "simpan", ""], ["Pratinjau", "pv", ""], ["Terbitkan", "terbit", "bs-btn--a"]]);
function gambar() {
  const r = document.getElementById(ROOT); if (!r) return;
  const y = window.scrollY, form = X.view === "form", ac = form ? aksiForm() : [], kirim = X.kirim;
  const btn = (l, a, c) => `<button type="button" class="bs-btn ${c}" data-sj="${a}"${kirim ? " disabled" : ""}>${kirim && c ? "Memproses…" : l}</button>`;
  r.innerHTML = `<header class="bs-kepala"><button type="button" class="bs-back" data-sj="kembali" aria-label="Kembali">‹ <span>Kembali</span></button><div class="bs-jud"><h2>Surat jalan &amp; delivery order</h2><small class="bs-t1">${e(form ? (kunci() ? X.f.no : "Formulir baru / draf") : (X.c.kel && X.c.kel.nama) || "")}</small></div>${form ? `<div class="bs-aksi-dt">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</div>` : ""}</header>${form ? htmlForm() : htmlDaftar()}${form ? `<footer class="bs-bar">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</footer>` : ""}`;
  window.scrollTo(0, y);
}

/* ---------- dokumen: pratinjau, terbit, bagikan ---------- */
const pilihEnt = async (awal) => { const D = window.__islDok; return D && D.pilihEntitas ? D.pilihEntitas(awal || "isl", true) : awal || "isl"; };
const adaDokumen = () => !!(window.__islDok && window.__islDok.render);
const siapDok = async () => { try { await (X.dok || (X.dok = siapkanDokumen(X.c.u))); } catch (err) { X.dok = null; console.error(err); } return adaDokumen(); };
async function pratinjau() {
  const f = X.f; if (!(await siapDok())) return toast("Pratinjau PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  if (!f.ent) { const ent = await pilihEnt("isl"); if (!ent) return; f.ent = ent; }
  toast("Menyiapkan pratinjau…", "ok", { durasi: 2500 });
  try {
    const r = await renderSj(await tampilanDari(f, { ent: f.ent, strip: f.ck.f === "karbon" })), lapis = document.createElement("div"); lapis.className = "bs-pv"; lapis.id = "sj-pv";
    lapis.innerHTML = `<div class="bs-pvk"><div class="bs-pvh"><b>Pratinjau dokumen · ${r.n} halaman</b><button type="button" class="bs-btn" data-sj="pvx">Tutup</button></div><div class="bs-pvc" id="sj-pvc" data-no-i18n></div></div>`;
    document.body.appendChild(lapis);
    const c = lapis.querySelector("#sj-pvc"), s = Math.min(1, (c.clientWidth - 16) / 794);
    r.pages.forEach((pg) => { const w = document.createElement("div"); w.className = "bs-pvp"; w.style.cssText = `width:${794 * s}px;height:${1123 * s}px`; const k = pg.cloneNode(true); k.style.cssText = `transform:scale(${s});transform-origin:0 0;position:absolute;left:0;top:0`; w.appendChild(k); c.appendChild(w); });
    r.host.remove();
  } catch (err) { console.error(err); toast("Pratinjau belum bisa dibuat: " + e(err.message || err), "bahaya"); }
}
const tokenBaru = () => { const b = new Uint8Array(16); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "Zk"; }; // 22 karakter base64url
const sigCetak = (f) => JSON.stringify([f.ck, f.kontak, f.col, f.emp]);
async function buatPdf(f) { return pdfSj(await tampilanDari(f, { ent: f.ent || "isl", strip: f.ck.f === "karbon" })); }
async function selesaikanPdf(f, bagi = true) {
  const { blob } = await buatPdf(f), path = `dailyjob/${f.kelompokId}/dok/${f.id}/${B.namaBerkas(f)}`, url = await unggahBlob(path, blob, "application/pdf"), token = f.token || tokenBaru();
  await setDoc(doc(db, "dj_dok_bagi", token), { dokId: f.id, kelompokId: f.kelompokId, judul: B.NAMA_DOK[f.mode], no: B.nomorDok(f), ent: f.ent, pdfPath: path, dibuatOleh: X.c.u.uid, aktif: true, berlakuSampai: Date.now() + masaBagiMs(aturDari(f.kelompokId)), diubah: serverTimestamp() });
  await updateDoc(rekRef(f.id), { pdf: path, token, diubah: serverTimestamp() });
  f.pdf = path; f.token = token; f.pdfUrl = url; f.blob = blob; f.sig = sigCetak(f); upsert(rekDari(f));
  if (bagi) bagikan(f);
}
function bagikan(f, pdfUrl) { bukaBagikan({ judul: B.NAMA_DOK[f.mode], no: B.nomorDok(f), sub: B.nopolDok(f), url: tautanBagi("b", f.token), blob: f.blob || null, pdfUrl: pdfUrl || f.pdfUrl || "", namaFile: B.namaBerkas(f) }); }
async function bagiAktif() { // setelah terbit: opsi cetak bisa diubah, jadi PDF dibuat ulang (lokal) bila berbeda dari yang tersimpan
  const f = X.f; if (X.kirim) return;
  if ((f.blob || f.pdfUrl) && f.sig === sigCetak(f)) return bagikan(f);
  if (!(await siapDok())) return toast("Pembuatan PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  X.kirim = true; gambar(); toast("Menyiapkan PDF sesuai opsi cetak…", "ok", { durasi: 2500 });
  try { f.blob = (await buatPdf(f)).blob; f.sig = sigCetak(f); bagikan(f); } catch (err) { console.error(err); toast("PDF belum terbentuk: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function terbitkan() {
  const f = X.f; if (X.kirim || f.status !== "draf") return;
  if (!(await siapDok())) return toast("Penerbitan PDF memerlukan modul dokumen yang belum termuat di akun ini. Simpan draf, lalu terbitkan lewat akun admin.", "bahaya");
  await muat(); gambar(); B.segarWaktu(f, X.job);
  const m = B.cekTerbit(f, X.daftar);
  if (m.length) { gambar(); return toast(`<b>Surat jalan belum bisa diterbitkan. Lengkapi dulu:</b><ul class="bs-ul">${m.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`, "bahaya"); }
  const ent = await pilihEnt(f.ent || "isl"); if (!ent) return; f.ent = ent;
  X.kirim = true; gambar();
  try {
    await simpan(true);
    let no = f.noSrc === "fis" ? String(f.noFis).trim() : "";
    if (!no) { const r = await X.c.panggil("djNomor", { kelompokId: f.kelompokId, jenis: B.jenisNomor(f, ent) }); no = String((r && r.nomor) || ""); if (!no) throw new Error("Nomor surat jalan belum bisa diambil."); }
    await updateDoc(rekRef(f.id), { status: "terbit", no, ent, data: B.keData(f), terbit: serverTimestamp(), diubah: serverTimestamp() });
    f.status = "terbit"; f.no = no; f.terbit = Date.now(); upsert(rekDari(f)); X.kotor = false; X.kirim = false; gambar();
    try { await selesaikanPdf(f); toast(`Surat jalan terbit: ${e(no)}. PDF siap dibagikan.`); } catch (err) { console.error(err); toast("Surat jalan sudah terbit, tetapi PDF belum terbentuk: " + e(err.message || err) + ". Buka daftar dokumen lalu ketuk Buat ulang PDF.", "bahaya"); }
  } catch (err) { console.error(err); toast("Surat jalan belum terbit: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function ulangPdf(id) {
  const r = X.daftar.find((d) => d.id === id); if (!r || X.kirim) return; if (!(await siapDok())) return toast("Pembuatan PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  const f = B.dariDok(id, r); f.terbit = B.ms(r.terbit) || Date.now(); X.kirim = true; toast("Membuat ulang PDF…", "ok", { durasi: 2500 });
  try { f.fotoFis = f.fotoFis ? { ...f.fotoFis } : null; await selesaikanPdf(f); gambar(); } catch (err) { console.error(err); toast("PDF belum terbentuk: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function bagiDok(id) { const r = X.daftar.find((d) => d.id === id); if (!r) return; const f = B.dariDok(id, r); f.pdfUrl = r.pdf ? await urlDari(r.pdf) : ""; bagikan(f, f.pdfUrl); }

/* ---------- aksi ---------- */
function bukaFormBaru(job) { X.f = B.dokBaru(X.c.kelId, job, { namaOleh: X.c.u.nama || "", dibuatOleh: X.c.u.uid, kontak: kontakAwal() }); X.job = job || null; X.view = "form"; X.kotor = false; window.scrollTo(0, 0); gambar(); }
function kontakAwal() { const k = aturDari(X.c.kelId).kontak || {}, D = window.__islDok, em = D && D.peng && D.peng().kop && D.peng().kop.email; return { ...B.KONTAK_AWAL, nama: k.nama || (X.c.u.nama ? `${X.c.u.nama} (Admin Tracking)` : ""), wa: k.wa || "", email: k.email || em || "", promo: k.promo || B.KONTAK_AWAL.promo }; }
async function bukaDraf(id, lihat) {
  const r = X.daftar.find((d) => d.id === id); if (!r) return;
  const f = B.dariDok(id, r); if (f.fotoFis && f.fotoFis.path && !f.fotoFis.url) f.fotoFis.url = await urlDari(f.fotoFis.path);
  if (!f.kontak.promo && !f.kontak.nama && f.status === "draf") f.kontak = kontakAwal();
  if (f.status === "terbit" && f.pdf) { f.pdfUrl = await urlDari(f.pdf); f.sig = sigCetak(f); } // cetak ulang: PDF tersimpan dipakai selama opsi cetak tidak diubah
  X.f = f; X.job = null; X.view = "form"; X.kotor = false; window.scrollTo(0, 0); gambar();
  if (lihat && f.status === "terbit") pratinjau();
}
async function keluarForm() {
  if (X.kotor && X.f.status === "draf" && !(await konfirmasi("Keluar tanpa menyimpan?", "Perubahan yang belum disimpan akan hilang. Pakai Simpan draf bila ingin melanjutkannya nanti.", "Keluar"))) return;
  X.view = "daftar"; X.f = null; gambar();
}
const ganti = (fn) => { fn(); X.kotor = true; gambar(); };
const CK = (f, k, v) => { if (k === "n") f.ck.n = +v; else f.ck[k] = v; };
const AKSI = {
  kembali: () => (X.view === "form" ? keluarForm() : tutup()), baru: () => bukaFormBaru(null), buka: (t) => bukaDraf(t.dataset.id), lihat: (t) => bukaDraf(t.dataset.id, true), bagidok: (t) => bagiDok(t.dataset.id), ulangpdf: (t) => ulangPdf(t.dataset.id),
  simpan: simpanDraf, pv: pratinjau, terbit: terbitkan, bagi: bagiAktif, pvx: () => document.getElementById("sj-pv")?.remove(),
  fotofis: fotoFisik,
  nosrc: (t) => ganti(() => { X.f.noSrc = t.dataset.x; }),
  mode: (t) => { const f = X.f, m = t.dataset.x; if (m === f.mode) return; ganti(() => { f.mode = m; }); },
  jenis: (t) => ganti(() => { const f = X.f, j = t.dataset.x; if (j === f.t.jenis) return; const b = B.dokBaru(f.kelompokId, X.job); f.t.jenis = j; f.t.lok = X.job && b.t.jenis === j ? b.t.lok : Array(B.RUTE[j].length).fill(""); f.t.jam = X.job && b.t.jenis === j ? b.t.jam : []; if (j !== "Domestik") f.t.bawa = false; }),
  tipe: (t) => ganti(() => { X.f.d.tipe = t.dataset.x; }),
  drop: (t) => ganti(() => { X.f.d.drop = t.dataset.x; }),
  ck: (t) => ganti(() => { const [k, v] = t.dataset.x.split("|"); CK(X.f, k, v); }),
  emp: (t) => ganti(() => { X.f.emp = Math.max(0, Math.min(10, (+X.f.emp || 0) + +t.dataset.x)); }),
  tambah: (t) => ganti(() => { const k = t.dataset.x, f = X.f, [p, mk] = { kont: ["t.kont", B.barisBaru.kont], brgT: ["t.brg", B.barisBaru.brgT], drop: ["d.drops", B.barisBaru.drop], brgD: ["d.brg", B.barisBaru.brgD] }[k]; getPath(f, p).push(mk()); }),
  hapus: (t) => ganti(() => { const [p, i] = t.dataset.x.split("|"), a = getPath(X.f, p); if (a.length > 1) a.splice(+i, 1); }),
};
function klik(ev) {
  const t = ev.target.closest("[data-sj]"); if (!t) return;
  const f = AKSI[t.dataset.sj]; if (f) { ev.stopPropagation(); Promise.resolve(f(t)).catch((err) => { console.error(err); toast("Gagal: " + e(err.message || err), "bahaya"); }); }
}
function masuk(ev) { if (ev.key === "Escape" && document.getElementById("sj-pv")) AKSI.pvx(); }
function ketik(ev) {
  const t = ev.target; if (X.view !== "form" && t.id === "sj-cari") { X.cari = t.value; const p = t.selectionStart; gambar(); const n = document.getElementById("sj-cari"); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
  if (X.view !== "form" || !X.f || !t.dataset.b) return;
  if (t.type === "checkbox") return;
  setPath(X.f, t.dataset.b, t.value); X.kotor = true;
  if (t.dataset.b === "noFis") { const g = document.getElementById("sj-ganda"); if (g) g.hidden = !B.nomorGandaMasuk(X.f, X.daftar); }
}
function ubah(ev) {
  const t = ev.target; if (X.view !== "form" || !X.f || !t.dataset.b) return;
  if (t.type === "checkbox") { setPath(X.f, t.dataset.b, t.checked); X.kotor = true; if (t.dataset.b === "t.bawa") gambar(); return; }
  setPath(X.f, t.dataset.b, t.value); X.kotor = true;
  if (/^d\.drops\.\d+\.n$/.test(t.dataset.b) || t.dataset.b === "d.np" || t.dataset.b === "t.np") gambar();
}

/* ---------- pintu masuk ---------- */
function tutup() {
  document.getElementById(ROOT)?.remove(); document.getElementById("sj-pv")?.remove();
  document.querySelector(".app-shell")?.classList.remove("bs-sembunyi"); document.body.classList.remove("bs-buka");
  document.removeEventListener("click", klik); document.removeEventListener("input", ketik); document.removeEventListener("change", ubah); document.removeEventListener("keydown", masuk); window.removeEventListener("hashchange", tutup);
  window.scrollTo(0, X.y); X.c = null;
}
/** Dibuka dari detail pengiriman Tracking (HOOK.sj). c = konteks daily-job.js; opsi.job = job sumber isian (draf SJ job itu dilanjutkan bila ada). */
export async function bukaSj(c, opsi = {}) {
  if (!c || !c.kelId) return toast("Pilih kelompok Tracking dulu.", "bahaya");
  if (document.getElementById(ROOT)) return;
  X.c = c; X.y = window.scrollY; X.view = "daftar"; X.f = null; X.job = null; X.cari = ""; X.daftar = []; X.kotor = false; X.kirim = false; X.sibuk = new Set();
  const r = document.createElement("div"); r.id = ROOT; r.className = "bs"; r.setAttribute("role", "region"); r.setAttribute("aria-label", "Surat jalan dan delivery order");
  document.body.appendChild(r); document.querySelector(".app-shell")?.classList.add("bs-sembunyi"); document.body.classList.add("bs-buka"); window.scrollTo(0, 0);
  document.addEventListener("click", klik); document.addEventListener("input", ketik); document.addEventListener("change", ubah); document.addEventListener("keydown", masuk); window.addEventListener("hashchange", tutup);
  gambar(); siapDok().then(() => { if (X.view === "form") gambar(); }); await muatAtur(c.kelId); await muat();
  const job = opsi.job; if (!job || c.lihatSaja) return;
  const ada = X.daftar.find((d) => d.status === "draf" && (d.data || {}).jobId === job.id);
  if (ada) { await bukaDraf(ada.id); X.job = job; } else bukaFormBaru(job);
}
