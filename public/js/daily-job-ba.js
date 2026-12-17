// Layar Berita Acara (BA) kejadian di Daily Job Tracking (kesepakatan: docs/kesepakatan/tracking-inspeksi-bast.md, bagian Berita Acara).
// Halaman penuh seperti BAST/SJ (shell aplikasi disembunyikan): daftar BA (dj_dok jenis ba) dan formulir per jenis. Jenis bawaan + template kelompok (dj_ba_jenis, dibuat kepala kelompok/admin/master).
// Terbit: entitas ISL/LPCL, nomor djNomor (BAF/BAFL), PDF formal berkop penuh, tautan /b/<token>, lembar Bagikan. Logika murni: daily-job-ba-hitung.js. PDF: daily-job-ba-pdf.js.
import { e, toast, konfirmasi } from "./ui.js";
import { db, app } from "./firebase-config.js";
import { doc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref as sRef, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { unggahBlob } from "./app-store.js";
import { perkecilGambar } from "./gambar.js";
import { petaPin, alamatIkutPin } from "./peta-pin.js";
import { urlMaps } from "./lokasi-util.js";
import { tautanBagi } from "./tautan-pendek.js";
import { bukaBagikan } from "./dok-bagikan.js";
import * as B from "./daily-job-ba-hitung.js";
import { pdfBa, renderBa, tampilanDari } from "./daily-job-ba-pdf.js";
import { siapkanDokumen } from "./daily-job-bast-dok.js";
import { muatAtur, aturDari } from "./daily-job-atur.js";
import { masaBagiMs } from "./daily-job-atur-hitung.js";

const X = { c: null, view: "daftar", daftar: [], kustom: [], muat: false, galat: "", cari: "", f: null, kotor: false, kirim: false, sibuk: new Set(), y: 0, dlg: null, petaSec: "", petaObj: null, cariJob: "" };
const ROOT = "ba-layar";
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
const setPath = (o, p, v) => { const a = p.split("."), l = a.pop(); a.reduce((x, k) => (x[k] == null ? (x[k] = {}) : x[k]), o)[l] = v; };
const rekRef = (id) => doc(db, "dj_dok", id);
const tglP = (m) => (m ? new Date(m).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "–");
const kunci = () => !!X.f && X.f.status === "terbit";
const bolehAtur = () => !!(X.c && X.c.bolehAtur);
const jenisAda = () => B.daftarJenis(X.kustom);
const jenisDari = (nama) => jenisAda().find((j) => j.nama === nama) || jenisAda()[0];
const lokasiSekarang = (tunggu = 5000) => new Promise((ok) => { if (!navigator.geolocation) return ok(null); const t = setTimeout(() => ok(null), tunggu + 500); navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => { clearTimeout(t); ok(null); }, { timeout: tunggu, maximumAge: 60000 }); });

/* ---------- data ---------- */
async function muat() {
  X.muat = true; X.galat = ""; gambar();
  try {
    const s = await getDocs(query(collection(db, "dj_dok"), where("kelompokId", "==", X.c.kelId)));
    X.daftar = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.jenis === "ba").sort((a, b) => B.ms(b.dibuat) - B.ms(a.dibuat));
  } catch (err) { console.error(err); X.galat = "Daftar berita acara belum bisa dibaca. Coba lagi, atau minta pemilik memasang aturan Firestore terbaru."; }
  try { X.kustom = (await getDocs(query(collection(db, "dj_ba_jenis"), where("kelompokId", "==", X.c.kelId)))).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.nama).localeCompare(String(b.nama))); } catch (err) { console.warn("Template jenis BA belum terbaca:", err); X.kustom = []; }
  X.muat = false; gambar();
}
const urlDari = async (path) => { try { return await getDownloadURL(sRef(getStorage(app), path)); } catch (_) { return ""; } };
const rekDari = (f) => ({ id: f.id, kelompokId: f.kelompokId, jenis: "ba", sub: f.jenis, status: f.status, ent: f.ent || "", no: f.status === "draf" ? "" : f.no || "", np: f.np || "", unit: "", data: B.keData(f), dibuatOleh: f.dibuatOleh, namaOleh: f.namaOleh, dibuat: f.dibuat || Date.now(), terbit: f.terbit || null, pdf: f.pdf || "", token: f.token || "" });
const upsert = (r) => { const i = X.daftar.findIndex((x) => x.id === r.id); if (i >= 0) X.daftar[i] = { ...X.daftar[i], ...r }; else X.daftar.unshift(r); };
async function simpan(diam) {
  const f = X.f; if (f.status !== "draf" && !diam) return;
  const r = rekDari(f), isi = { sub: r.sub, ent: r.ent, no: r.no, np: r.np, unit: "", data: r.data };
  if (!f.dibuat) { await setDoc(rekRef(f.id), { kelompokId: f.kelompokId, jenis: "ba", status: "draf", ...isi, dibuatOleh: X.c.u.uid, namaOleh: X.c.u.nama || "", dibuat: serverTimestamp(), diubah: serverTimestamp(), terbit: null, pdf: "", token: "" }); f.dibuat = Date.now(); f.dibuatOleh = X.c.u.uid; f.namaOleh = X.c.u.nama || ""; }
  else if (f.status === "draf") await updateDoc(rekRef(f.id), { ...isi, diubah: serverTimestamp() });
  upsert(rekDari(f)); X.kotor = false;
}
async function simpanDraf() {
  if (X.kirim) return; X.kirim = true; gambar();
  try { await simpan(); toast("Draf tersimpan."); } catch (err) { console.error(err); toast("Draf belum tersimpan: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
const ambilFile = () => new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = () => ok((i.files && i.files[0]) || null); i.oncancel = () => ok(null); i.click(); });
/** Unggah satu foto (diperkecil) ke folder dokumen; kembalikan { path, url, w, t } atau null. */
async function unggahFoto(kunciBusy, awalan) {
  const file = await ambilFile(); if (!file || X.sibuk.has(kunciBusy)) return null;
  X.sibuk.add(kunciBusy); gambar();
  try { const f2 = await perkecilGambar(file), path = `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/${awalan}-${Date.now()}.${/png/.test(f2.type) ? "png" : "jpg"}`; return { path, url: await unggahBlob(path, f2, f2.type || "image/jpeg") }; }
  catch (err) { console.error(err); toast("Foto belum terunggah: " + e(err.message || err), "bahaya"); return null; }
  finally { X.sibuk.delete(kunciBusy); }
}

/* ---------- formulir: pembantu tampilan ---------- */
const chip = (k, t) => `<span class="bs-chip bs-chip--${k}">${t}</span>`;
function fld(p, l, o = {}) {
  const v = getPath(X.f, p) ?? "", off = kunci() ? " disabled" : "";
  if (o.opts) {
    const sel = `<select data-b="${p}"${off}><option value=""${v ? "" : " selected"}>Pilih…</option>${o.opts.map((x) => `<option${v === x ? " selected" : ""}>${e(x)}</option>`).join("")}</select>`;
    return `<label class="bs-f"><span>${e(l)}</span>${sel}</label>${v === "Lainnya" ? `<label class="bs-f ba-lebar"><span>${e(l)} lainnya (ketik)</span><input data-b="${p}_lain" value="${e(getPath(X.f, p + "_lain") || "")}"${off}></label>` : ""}`;
  }
  if (o.ta) return `<label class="bs-f"><span>${e(l)}</span><textarea data-b="${p}" rows="${o.ta}"${off}${o.ph ? ` placeholder="${e(o.ph)}"` : ""}>${e(v)}</textarea></label>`;
  return `<label class="bs-f"><span>${e(l)}</span><input data-b="${p}" value="${e(v)}"${off}${o.ph ? ` placeholder="${e(o.ph)}"` : ""}${o.up ? ' autocapitalize="characters"' : ""}></label>`;
}
const thumb = (x) => (x && x.url ? `<img src="${e(x.url)}" alt="" crossorigin="anonymous">` : "");
const tombolFoto = (p, x) => `<button type="button" class="bs-phs ba-foto-btn${x ? " on" : ""}" data-ba="rfoto" data-x="${p}"${kunci() ? " disabled" : ""} aria-label="Foto kerusakan">${X.sibuk.has("rf-" + p) ? "Mengunggah…" : x ? `${thumb(x)}<span>Ganti foto</span>` : "📷 Foto"}</button>`;

function htmlSecIsi(s) {
  const f = X.f, d = f.d[s.id] || {}, off = kunci();
  if (s.id === "kirim") return `<div class="bs-fg2 sj-fg">${s.kv.map(([k, l]) => fld(`kirim.${k}`, l)).join("")}${fld("np", "Nopol unit (opsional)", { up: 1 })}</div>`;
  if (s.kv) return `<div class="bs-fg2 sj-fg">${s.kv.filter(([k]) => !B.segSkip(s, k, d)).map(([k, l, o]) => (k === "lokasi" ? htmlLokasi(s, l) : fld(`d.${s.id}.${k}`, (k === "lp" || s.id === "lp") && !/opsional/.test(l) ? `${l} (opsional)` : l, { opts: o, ph: k === "lp" || s.id === "lp" ? "Boleh menyusul bila belum terbit" : "" }))).join("")}</div>`;
  if (s.rows) {
    const arr = f.d[s.id] || [];
    return `<div class="sj-rows">${arr.map((r, i) => `<div class="sj-row"><div class="sj-row__h"><b>${e(s.t)} ${i + 1}</b>${off ? "" : `<button type="button" class="bs-btn bs-sm bs-bhy" data-ba="rdel" data-x="${s.id}|${i}">Hapus</button>`}</div><div class="bs-fg2 sj-fg">${s.rows.map(([k, l]) => fld(`d.${s.id}.${i}.${k}`, l)).join("")}</div>${s.foto ? `<div class="ba-fr">${tombolFoto(`${s.id}|${i}`, r.f)}</div>` : ""}</div>`).join("")}${off ? "" : `<button type="button" class="bs-btn bs-btn--g" data-ba="radd" data-x="${s.id}">+ ${e(s.lbl || "Tambah baris")}</button>`}</div>`;
  }
  if (s.chk) return `<div class="bs-g">${s.chk.map((l) => `<label class="bs-ck"><input type="checkbox" data-b="d.${s.id}.${e(l)}"${d[l] ? " checked" : ""}${off ? " disabled" : ""}><span>${e(l)}</span></label>`).join("")}</div>`;
  if (s.text) return fld("kron", "Urutan kejadian (wajib)", { ta: 5, ph: "Tulis urutan kejadian: waktu, tindakan, pihak yang dihubungi" });
  if (s.cus != null) return `<div class="bs-g">${fld(`cus.${s.cus}.t`, "Judul bagian")}${fld(`cus.${s.cus}.x`, "Isi", { ta: 3 })}</div>`;
  if (s.foto) return htmlFoto();
  if (s.ttd) return htmlTtd();
  return "";
}
function htmlLokasi(s, l) {
  const p = `d.${s.id}.lokasi`, k = (X.f.d[s.id] || {}).lokasi_k, ini = X.petaSec === s.id, off = kunci();
  return `<div class="bs-lokw ba-lebar"><label class="bs-f"><span>${e(l)}</span><input data-b="${p}" value="${e(getPath(X.f, p) || "")}" placeholder="Ketik alamat atau pilih di peta"${off ? " disabled" : ""}></label><div id="ba-saran" class="bs-saran" hidden></div>
    ${off ? "" : `<div class="bs-lokb"><button type="button" class="bs-chp${ini ? " on" : ""}" data-ba="peta" data-x="${s.id}">📍 Pilih di peta</button><button type="button" class="bs-chp" data-ba="gps" data-x="${s.id}"${X.sibuk.has("gps") ? " disabled" : ""}>${X.sibuk.has("gps") ? "Mencari…" : "◎ Lokasi saya"}</button>${k ? `<a class="bs-lnk" id="ba-koord" href="${e(urlMaps(k.lat, k.lng))}" target="_blank" rel="noopener">Titik: ${(+k.lat).toFixed(5)}, ${(+k.lng).toFixed(5)}</a>` : ""}</div>`}
    ${ini ? '<div id="ba-peta" class="bs-peta" data-no-i18n></div>' : ""}</div>`;
}
function htmlFoto() {
  const f = X.f, kf = B.fotoBaris(f), n = kf.length + f.foto.length, off = kunci();
  return `<p class="bs-cat">Galeri foto kejadian ditambah foto kerusakan (K) dari bagian di atas: <b>${n}/${B.MAKS_FOTO}</b>. Ukuran asli boleh berbeda; di PDF semua dipotong rapi ke bingkai yang sama. Minimal satu foto.</p>
  <div class="ba-gal">${kf.map((k) => `<div class="ba-gi"><div class="ba-im"><img src="${e(k.url)}" alt="" crossorigin="anonymous"></div><small class="bs-t1">${e(k.ref + " · " + k.ket)}</small></div>`).join("")}${f.foto.map((x, i) => `<div class="ba-gi"><div class="ba-im"><img src="${e(x.url)}" alt="" crossorigin="anonymous">${off ? "" : `<button type="button" class="ba-x" data-ba="fdel" data-x="${i}" aria-label="Hapus foto ${i + 1}">✕</button>`}</div><input data-b="foto.${i}.ket" value="${e(x.ket || "")}" placeholder="Keterangan (opsional)"${off ? " disabled" : ""}></div>`).join("")}${off || n >= B.MAKS_FOTO ? "" : `<button type="button" class="ba-gadd" data-ba="fadd">${X.sibuk.has("foto") ? "Mengunggah…" : "+ Tambah foto"}</button>`}</div>`;
}
function htmlTtd() {
  const f = X.f, D = window.__islDok || {}, prof = D.ttdSaya ? D.ttdSaya() : "", cap = D.cap ? D.cap() : "", capI = cap ? `<img class="bs-capi" src="${e(cap)}" alt="">` : "", off = kunci();
  const pem = f.ttdPembuat ? `<button type="button" class="bs-ts on" data-ba="ttdp"${off ? " disabled" : ""} aria-label="Tanda tangan pembuat">${thumb(f.ttdPembuat)}${capI}<small class="bs-tl">Pembuat dokumen · ${off ? "" : "ketuk untuk ganti"}</small></button>`
    : prof ? `<div class="bs-ts auto" title="Otomatis dari profil akun"><img class="bs-ttdi" src="${e(prof)}" alt="Tanda tangan pembuat">${capI}<small class="bs-tl">Pembuat dokumen · otomatis dari profil</small></div>`
      : `<button type="button" class="bs-ts" data-ba="ttdp"${off ? " disabled" : ""} aria-label="Tanda tangan pembuat">${X.sibuk.has("ttdp") ? "Mengunggah…" : "✍️ Tanda tangan pembuat (di layar)"}</button>`;
  const drv = `<button type="button" class="bs-ts${f.ttdDriver ? " on" : ""}" data-ba="ttdd"${off ? " disabled" : ""} aria-label="Tanda tangan driver">${X.sibuk.has("ttdd") ? "Mengunggah…" : f.ttdDriver ? `${thumb(f.ttdDriver)}<small class="bs-tl">Driver ${off ? "" : "· ketuk untuk ganti"}</small>` : "✍️ Tanda tangan driver (di layar)"}</button>`;
  return `<p class="bs-cat">Cukup pembuat dokumen (TTD dan cap dari profil akun) dan driver (TTD saja). Pihak lain dan korban tidak perlu tanda tangan.</p><div class="bs-ttds">${pem}${drv}</div>${fld("driver", "Nama driver")}`;
}
function kartuSec(s) {
  const f = X.f, h = !!f.hide[s.id], boleh = !s.wajib && !kunci();
  return `<div class="bs-kartu bs-g ba-sec${h ? " off" : ""}"><div class="bs-row ba-sh"><b class="bs-t1">${e(s.t)}</b><span class="ba-sa">${s.cus != null && !kunci() ? `<button type="button" class="bs-btn bs-sm bs-bhy" data-ba="cusdel" data-x="${s.cus}">Hapus</button>` : ""}${boleh ? `<button type="button" class="bs-btn bs-sm" data-ba="hide" data-x="${s.id}">${h ? "Tampilkan" : "Sembunyikan"}</button>` : ""}</span></div>${h ? '<div class="bs-mu bs-kc">Disembunyikan, tidak dicetak.</div>' : htmlSecIsi(s)}</div>`;
}
function htmlJob() {
  const f = X.f;
  return `<div class="bs-kartu bs-g"><div class="bs-lbl">Pengiriman</div>${f.jobId ? `<div class="bs-cat"><b>${e(f.jobNo || f.jobId)}</b> · ${e(f.customer || "–")}. Data pengiriman, unit, driver, seal, waktu dan lokasi terakhir terisi otomatis; tinggal lengkapi sisanya.</div>${kunci() ? "" : '<div class="bs-seg"><button type="button" class="bs-chp" data-ba="pilihjob">Ganti pengiriman</button><button type="button" class="bs-chp" data-ba="lepasjob">Lepas tautan</button></div>'}` : `<div class="bs-cat">BA ini berdiri sendiri (belum tertaut ke pengiriman).</div>${kunci() ? "" : '<div class="bs-seg"><button type="button" class="bs-chp" data-ba="pilihjob">🔗 Ambil dari pengiriman</button></div>'}`}</div>`;
}
function htmlJenis() {
  const f = X.f, l = jenisAda(), cur = l.find((x) => x.nama === f.jenis);
  return `<div class="bs-kartu bs-g"><div class="bs-lbl">Jenis berita acara</div><div class="bs-seg">${l.map((j) => `<button type="button" class="bs-chp${f.jenis === j.nama ? " on" : ""}" data-ba="jenis" data-x="${e(j.nama)}"${kunci() ? " disabled" : ""} aria-pressed="${f.jenis === j.nama}">${e(j.nama)}${j.custom ? " ✦" : ""}</button>`).join("")}${bolehAtur() && !kunci() ? `<button type="button" class="bs-chp" data-ba="jenisbaru">+ Jenis baru</button>${cur && cur.custom ? '<button type="button" class="bs-chp" data-ba="jenisatur">⚙ Atur jenis ini</button>' : ""}` : ""}</div><div class="bs-cat">Isian mengikuti jenis. Bagian bisa disembunyikan; bagian kosong tidak dicetak.</div></div>`;
}
function htmlForm() {
  const f = X.f;
  return `<div class="bs-pad"><div class="bs-g ba-kol">${htmlJenis()}${htmlJob()}${B.bagian(f).map(kartuSec).join("")}${kunci() ? "" : '<button type="button" class="bs-btn bs-btn--g" data-ba="cusadd">+ Tambah bagian</button>'}</div></div>`;
}
function htmlDaftar() {
  const q = X.cari.trim().toLowerCase(), l = X.daftar.filter((d) => !q || [d.np, d.no, d.sub, d.namaOleh, (d.data || {}).customer, (d.data || {}).jobNo].join(" ").toLowerCase().includes(q));
  const kartu = (d) => {
    const t = d.status === "terbit", ok = !t || (d.pdf && d.token), x = d.data || {};
    return `<div class="bs-kd"><div class="bs-k1"><b class="bs-nopol bs-t1">${e(d.sub || "BA")}</b>${t ? chip("ok", "Terbit") : chip("w", "Draf")}</div><div class="bs-k2 bs-t1">${e([d.np, x.jobNo].filter(Boolean).join(" · ") || "Tanpa pengiriman")} · ${e(tglP(B.ms(d.terbit) || B.ms(d.dibuat)))}</div><div class="bs-k3 bs-t1 bs-mu">${e(t ? d.no : "Belum bernomor")} · ${e(x.customer || d.namaOleh || "–")}</div>
    <div class="bs-k4">${!t ? `<button type="button" class="bs-btn bs-btn--a" data-ba="buka" data-id="${e(d.id)}">Lanjutkan</button>` : ok ? `<button type="button" class="bs-btn bs-btn--a" data-ba="bagidok" data-id="${e(d.id)}">Bagikan &amp; cetak</button>` : `<button type="button" class="bs-btn bs-btn--a" data-ba="ulangpdf" data-id="${e(d.id)}">Buat ulang PDF</button>`}<button type="button" class="bs-btn" data-ba="lihat" data-id="${e(d.id)}">${t ? "Pratinjau" : "Buka"}</button></div></div>`;
  };
  return `<div class="bs-pad bs-g"><div class="bs-bar0"><input type="search" class="bs-in bs-cari" id="ba-cari" value="${e(X.cari)}" placeholder="Cari jenis, nopol, nomor, customer, atau pembuat" aria-label="Cari berita acara">${X.c.lihatSaja ? "" : '<button type="button" class="bs-btn bs-btn--a" data-ba="baru">+ Berita acara baru</button>'}</div>
  ${X.muat ? '<div class="bs-kosong" role="status">Memuat…</div>' : X.galat ? `<div class="bs-galat galat-otomatis" role="alert">${e(X.galat)}</div>` : l.length ? `<div class="bs-daftar">${l.map(kartu).join("")}</div>` : `<div class="bs-kosong">${q ? "Tidak ada berita acara yang cocok." : "Belum ada berita acara. Ketuk “+ Berita acara baru” untuk memulai."}</div>`}</div>`;
}
/* ---------- dialog: pilih pengiriman, jenis baru ---------- */
function htmlDlg() {
  const d = X.dlg; if (!d) return "";
  if (d.tipe === "job") {
    const q = X.cariJob.trim().toLowerCase(), l = (X.c.jobs ? X.c.jobs() : []).filter((j) => { const r = j.rinci || {}; return !q || [j.judul, j.customer, r.plat, r.noDo, r.driver].join(" ").toLowerCase().includes(q); }).slice(0, 40);
    return `<div class="bs-pv" id="ba-dlg"><div class="bs-pvk ba-dk" role="dialog" aria-label="Pilih pengiriman"><div class="bs-pvh"><b>Pilih pengiriman</b><button type="button" class="bs-btn" data-ba="dlgx">Tutup</button></div><div class="ba-db"><input type="search" class="bs-in" id="ba-carijob" value="${e(X.cariJob)}" placeholder="Cari nopol, customer, atau nomor DO" aria-label="Cari pengiriman"><div class="ba-jl">${l.map((j) => { const r = j.rinci || {}; return `<button type="button" class="ba-ji" data-ba="ambiljob" data-x="${e(j.id)}"><b class="bs-t1">${e(r.noDo || j.judul)}</b><span class="bs-t1 bs-mu">${e([j.customer, r.plat, r.driver].filter(Boolean).join(" · "))}</span></button>`; }).join("") || '<div class="bs-kosong">Tidak ada pengiriman yang cocok.</div>'}</div></div></div></div>`;
  }
  const edit = d.edit, adaHapus = edit && (window.__ISL || {}).master;
  return `<div class="bs-pv" id="ba-dlg"><div class="bs-pvk ba-dk" role="dialog" aria-label="${edit ? "Atur jenis" : "Jenis baru"}"><div class="bs-pvh"><b>${edit ? "Atur jenis berita acara" : "Jenis berita acara baru"}</b><button type="button" class="bs-btn" data-ba="dlgx">Tutup</button></div><div class="ba-db"><label class="bs-f"><span>Nama jenis</span><input data-dlg="nama" value="${e(d.nama)}" placeholder="mis. Banjir, Pencurian, Demo" maxlength="40"></label><div class="bs-lbl">Bagian yang dipakai (bisa disembunyikan saat mengisi)</div><div class="bs-g">${B.UNI.map((u) => `<label class="bs-ck"><input type="checkbox" data-dlg="sec" data-x="${u.id}"${d.pilih[u.id] ? " checked" : ""}><span>${e(u.t)}</span></label>`).join("")}</div><div class="bs-cat">Kronologi, foto lampiran, dan tanda tangan selalu ada. Template tersimpan untuk kelompok ini dan bisa dipakai semua anggota.</div></div><div class="bs-pvh">${adaHapus ? '<button type="button" class="bs-btn bs-bhy" data-ba="jenishapus">Hapus jenis</button>' : "<span></span>"}<button type="button" class="bs-btn bs-btn--a" data-ba="jenisok">Simpan jenis</button></div></div></div>`;
}

/* ---------- kerangka layar ---------- */
const aksiForm = () => (kunci() ? [["BA baru", "baru", ""], ["Pratinjau", "pv", ""], ["Bagikan & cetak", "bagi", "bs-btn--a"]] : [["Simpan draf", "simpan", ""], ["Pratinjau", "pv", ""], ["Terbitkan BA", "terbit", "bs-btn--a"]]);
function gambar() {
  const r = document.getElementById(ROOT); if (!r) return;
  const y = window.scrollY, form = X.view === "form", ac = form ? aksiForm() : [], kirim = X.kirim, ae = document.activeElement, fokus = ae && ae.dataset && ae.dataset.b && r.contains(ae) ? [ae.dataset.b, ae.selectionStart] : null;
  const btn = (l, a, c) => `<button type="button" class="bs-btn ${c}" data-ba="${a}"${kirim ? " disabled" : ""}>${kirim && c ? "Memproses…" : l}</button>`;
  r.innerHTML = `<header class="bs-kepala"><button type="button" class="bs-back" data-ba="kembali" aria-label="Kembali">‹ <span>Kembali</span></button><div class="bs-jud"><h2>Berita acara</h2><small class="bs-t1">${e(form ? (kunci() ? X.f.no : `${X.f.jenis} · draf`) : (X.c.kel && X.c.kel.nama) || "")}</small></div>${form ? `<div class="bs-aksi-dt">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</div>` : ""}</header>${form ? htmlForm() : htmlDaftar()}${form ? `<footer class="bs-bar">${ac.map(([l, a, c]) => btn(l, a, c)).join("")}</footer>` : ""}${htmlDlg()}`;
  window.scrollTo(0, y);
  if (fokus) { const n = [...r.querySelectorAll("[data-b]")].find((x) => x.dataset.b === fokus[0]); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(fokus[1], fokus[1]); } catch (_) { /* select tidak punya rentang */ } } }
  pascaRender();
}
async function pascaRender() {
  if (X.view !== "form" || !X.petaSec) { if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; } return; }
  const el = document.getElementById("ba-peta"), sid = X.petaSec, inp = document.querySelector(`[data-b="d.${sid}.lokasi"]`); if (!el || !inp) return;
  if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; }
  const ap = alamatIkutPin({ input: inp, saran: document.getElementById("ba-saran") }), f = X.f, k = (f.d[sid] || {}).lokasi_k;
  const o = await petaPin(el, { pins: k ? [{ id: "lok", label: "●", lat: k.lat, lng: k.lng }] : [], buatSaatKlik: { id: "lok", label: "●" }, onGeser: (_, lat, lng) => { (f.d[sid] || (f.d[sid] = {})).lokasi_k = { lat, lng }; X.kotor = true; ap.geser(lat, lng); const a = document.getElementById("ba-koord"); if (a) { a.textContent = `Titik: ${lat.toFixed(5)}, ${lng.toFixed(5)}`; a.href = urlMaps(lat, lng); } } });
  X.petaObj = o;
}

/* ---------- dokumen: pratinjau, terbit, bagikan ---------- */
const pilihEnt = async (awal) => { const D = window.__islDok; return D && D.pilihEntitas ? D.pilihEntitas(awal || "isl", true) : awal || "isl"; };
const adaDokumen = () => !!(window.__islDok && window.__islDok.render);
const siapDok = async () => { try { await (X.dok || (X.dok = siapkanDokumen(X.c.u))); } catch (err) { X.dok = null; console.error(err); } return adaDokumen(); };
const adaTtdPembuat = () => !!(X.f.ttdPembuat || (window.__islDok && window.__islDok.ttdSaya && window.__islDok.ttdSaya()));
async function pratinjau() {
  const f = X.f; if (!(await siapDok())) return toast("Pratinjau PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  if (!f.ent) { const ent = await pilihEnt("isl"); if (!ent) return; f.ent = ent; }
  toast("Menyiapkan pratinjau…", "ok", { durasi: 2500 });
  try {
    const r = await renderBa(tampilanDari(f, { ent: f.ent, no: f.status === "terbit" ? f.no : undefined })), lapis = document.createElement("div"); lapis.className = "bs-pv"; lapis.id = "ba-pv";
    lapis.innerHTML = `<div class="bs-pvk"><div class="bs-pvh"><b>Pratinjau dokumen · ${r.n} halaman</b><button type="button" class="bs-btn" data-ba="pvx">Tutup</button></div><div class="bs-pvc" id="ba-pvc" data-no-i18n></div></div>`;
    document.body.appendChild(lapis);
    const c = lapis.querySelector("#ba-pvc"), s = Math.min(1, (c.clientWidth - 16) / 794);
    r.pages.forEach((pg) => { const w = document.createElement("div"); w.className = "bs-pvp"; w.style.cssText = `width:${794 * s}px;height:${1123 * s}px`; const k = pg.cloneNode(true); k.style.cssText = `transform:scale(${s});transform-origin:0 0;position:absolute;left:0;top:0`; w.appendChild(k); c.appendChild(w); });
    r.host.remove();
  } catch (err) { console.error(err); toast("Pratinjau belum bisa dibuat: " + e(err.message || err), "bahaya"); }
}
const tokenBaru = () => { const b = new Uint8Array(16); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "Zk"; };
async function buatPdf(f) { return pdfBa(tampilanDari(f, { ent: f.ent || "isl", no: f.no || undefined, tgl: B.ms(f.terbit) || Date.now() })); }
async function selesaikanPdf(f, bagi = true) {
  const { blob } = await buatPdf(f), path = `dailyjob/${f.kelompokId}/dok/${f.id}/${B.namaBerkas(f)}`, url = await unggahBlob(path, blob, "application/pdf"), token = f.token || tokenBaru();
  await setDoc(doc(db, "dj_dok_bagi", token), { dokId: f.id, kelompokId: f.kelompokId, judul: f.judul, no: f.no, ent: f.ent, pdfPath: path, dibuatOleh: X.c.u.uid, aktif: true, berlakuSampai: Date.now() + masaBagiMs(aturDari(f.kelompokId)), diubah: serverTimestamp() });
  await updateDoc(rekRef(f.id), { pdf: path, token, diubah: serverTimestamp() });
  f.pdf = path; f.token = token; f.pdfUrl = url; f.blob = blob; upsert(rekDari(f));
  if (bagi) bagikan(f);
}
const bagikan = (f, pdfUrl) => bukaBagikan({ judul: "Berita Acara", no: f.no, sub: [f.jenis, f.np].filter(Boolean).join(" · "), url: tautanBagi("b", f.token), blob: f.blob || null, pdfUrl: pdfUrl || f.pdfUrl || "", namaFile: B.namaBerkas(f) });
async function bagiAktif() {
  const f = X.f; if (X.kirim) return;
  if (f.blob || f.pdfUrl) return bagikan(f);
  if (!(await siapDok())) return toast("Pembuatan PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  X.kirim = true; gambar(); toast("Menyiapkan PDF…", "ok", { durasi: 2500 });
  try { f.blob = (await buatPdf(f)).blob; bagikan(f); } catch (err) { console.error(err); toast("PDF belum terbentuk: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function terbitkan() {
  const f = X.f; if (X.kirim || f.status !== "draf") return;
  if (!(await siapDok())) return toast("Penerbitan PDF memerlukan modul dokumen yang belum termuat di akun ini. Simpan draf, lalu terbitkan lewat akun admin.", "bahaya");
  const m = B.cekTerbit(f, adaTtdPembuat());
  if (m.length) return toast(`<b>Berita acara belum bisa diterbitkan. Lengkapi dulu:</b><ul class="bs-ul">${m.map((x) => `<li>${e(x)}</li>`).join("")}</ul>`, "bahaya");
  const ent = await pilihEnt(f.ent || "isl"); if (!ent) return; f.ent = ent;
  X.kirim = true; gambar();
  try {
    await simpan(true);
    const r = await X.c.panggil("djNomor", { kelompokId: f.kelompokId, jenis: B.jenisNomor(ent) }), no = String((r && r.nomor) || ""); if (!no) throw new Error("Nomor berita acara belum bisa diambil.");
    await updateDoc(rekRef(f.id), { status: "terbit", no, ent, data: B.keData(f), terbit: serverTimestamp(), diubah: serverTimestamp() });
    f.status = "terbit"; f.no = no; f.terbit = Date.now(); upsert(rekDari(f)); X.kotor = false; X.kirim = false; gambar();
    try { await selesaikanPdf(f); toast(`Berita acara terbit: ${e(no)}. PDF siap dibagikan.`); } catch (err) { console.error(err); toast("Berita acara sudah terbit, tetapi PDF belum terbentuk: " + e(err.message || err) + ". Buka daftar lalu ketuk Buat ulang PDF.", "bahaya"); }
  } catch (err) { console.error(err); toast("Berita acara belum terbit: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function ulangPdf(id) {
  const r = X.daftar.find((d) => d.id === id); if (!r || X.kirim) return; if (!(await siapDok())) return toast("Pembuatan PDF memerlukan modul dokumen yang belum termuat di akun ini.", "bahaya");
  const f = B.dariDok(id, r); f.terbit = B.ms(r.terbit) || Date.now(); X.kirim = true; toast("Membuat ulang PDF…", "ok", { durasi: 2500 });
  try { await selesaikanPdf(f); gambar(); } catch (err) { console.error(err); toast("PDF belum terbentuk: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function bagiDok(id) { const r = X.daftar.find((d) => d.id === id); if (!r) return; const f = B.dariDok(id, r); f.pdfUrl = r.pdf ? await urlDari(r.pdf) : ""; bagikan(f, f.pdfUrl); }

/* ---------- tanda tangan di kanvas ---------- */
function bukaTtd(untuk) {
  const l = document.createElement("div"); l.className = "bs-pv"; l.id = "ba-ttdm"; l.dataset.noI18n = ""; l.dataset.untuk = untuk;
  l.innerHTML = `<div class="bs-pvk bs-ttdk"><div class="bs-pvh"><b data-i18n="1">Tanda tangan ${untuk === "driver" ? "driver" : "pembuat dokumen"}</b></div><div class="bs-cvw"><canvas id="ba-cv" aria-label="Area tanda tangan"></canvas><span class="bs-cvt">Tanda tangan di sini</span></div><div class="bs-pvh"><button type="button" class="bs-btn" data-ba="ttdx">Batal</button><button type="button" class="bs-btn" data-ba="ttdc">Hapus</button><button type="button" class="bs-btn bs-btn--a" data-ba="ttds">Simpan</button></div></div>`;
  document.body.appendChild(l);
  const cv = l.querySelector("#ba-cv"), w = cv.parentElement.clientWidth, h = 220, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px";
  const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0A2A4A";
  let on = false; cv._ada = false;
  const pt = (ev) => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  cv.addEventListener("pointerdown", (ev) => { cv.setPointerCapture(ev.pointerId); on = true; const [x, y] = pt(ev); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); cv._ada = true; l.querySelector(".bs-cvt").hidden = true; ev.preventDefault(); });
  cv.addEventListener("pointermove", (ev) => { if (!on) return; const [x, y] = pt(ev); g.lineTo(x, y); g.stroke(); ev.preventDefault(); });
  const selesai = () => { on = false; }; cv.addEventListener("pointerup", selesai); cv.addEventListener("pointercancel", selesai);
}
async function simpanTtd() {
  const cv = document.getElementById("ba-cv"); if (!cv) return;
  if (!cv._ada) return toast("Tanda tangan masih kosong. Goreskan tanda tangan di kotak.", "bahaya");
  const blob = await new Promise((ok) => cv.toBlob(ok, "image/png")), untuk = document.getElementById("ba-ttdm")?.dataset.untuk, kb = untuk === "driver" ? "ttdd" : "ttdp"; document.getElementById("ba-ttdm")?.remove();
  X.sibuk.add(kb); gambar();
  try { const path = `dailyjob/${X.f.kelompokId}/dok/${X.f.id}/ttd-${untuk}-${Date.now()}.png`, url = await unggahBlob(path, blob, "image/png"); X.f[untuk === "driver" ? "ttdDriver" : "ttdPembuat"] = { path, url }; X.kotor = true; }
  catch (err) { console.error(err); toast("Tanda tangan belum terunggah: " + e(err.message || err), "bahaya"); }
  X.sibuk.delete(kb); gambar();
}

/* ---------- aksi ---------- */
function bukaFormBaru(job, nama) {
  X.f = B.dokBaru(X.c.kelId, jenisDari(nama || "Kecelakaan"), job || null, { namaPembuat: X.c.u.nama || "" }); X.view = "form"; X.kotor = false; X.petaSec = ""; X.dlg = null; window.scrollTo(0, 0); gambar();
}
async function bukaDraf(id, lihat) {
  const r = X.daftar.find((d) => d.id === id); if (!r) return;
  const f = B.dariDok(id, r); if (f.status === "terbit" && f.pdf) f.pdfUrl = await urlDari(f.pdf);
  if (!f.namaPembuat) f.namaPembuat = f.namaOleh || X.c.u.nama || "";
  X.f = f; X.view = "form"; X.kotor = false; X.petaSec = ""; window.scrollTo(0, 0); gambar();
  if (lihat && f.status === "terbit") pratinjau();
}
async function keluarForm() {
  if (X.kotor && X.f.status === "draf" && !(await konfirmasi("Keluar tanpa menyimpan?", "Perubahan yang belum disimpan akan hilang. Pakai Simpan draf bila ingin melanjutkannya nanti.", "Keluar"))) return;
  X.view = "daftar"; X.f = null; X.petaSec = ""; gambar();
}
const ganti = (fn) => { fn(); X.kotor = true; gambar(); };
const undo = (pesan, fn) => toast(pesan, "ok", { durasi: 9000, aksi: { teks: "Urungkan", fn: () => { fn(); gambar(); } } });
const secDari = (id) => X.f.sec.find((s) => s.id === id);
function simpanJenisOk() {
  const d = X.dlg, nama = String(d.nama || "").trim();
  if (!nama) return toast("Nama jenis belum diisi.", "bahaya");
  if (nama !== d.edit && jenisAda().some((j) => j.nama === nama)) return toast(`Jenis “${e(nama)}” sudah ada.`, "bahaya");
  const sec = B.UNI.filter((u) => d.pilih[u.id]); if (!sec.length) return toast("Pilih minimal satu bagian.", "bahaya");
  return { nama, judul: B.judulJenis(nama), sec: JSON.parse(JSON.stringify(sec)) };
}
async function jenisOk() {
  const v = simpanJenisOk(); if (!v) return; const d = X.dlg; X.kirim = true; gambar();
  try {
    if (d.edit) { const x = X.kustom.find((k) => k.nama === d.edit); await updateDoc(doc(db, "dj_ba_jenis", x.id), { ...v, diubah: serverTimestamp() }); Object.assign(x, v); }
    else { const id = B.idBaru("bj"); await setDoc(doc(db, "dj_ba_jenis", id), { kelompokId: X.c.kelId, ...v, dibuatOleh: X.c.u.uid, dibuat: serverTimestamp(), diubah: serverTimestamp() }); X.kustom.push({ id, kelompokId: X.c.kelId, ...v, dibuatOleh: X.c.u.uid }); }
    const j = jenisDari(v.nama), job = X.c.jobs && X.f.jobId ? X.c.jobs().find((x) => x.id === X.f.jobId) : null; B.gantiJenis(X.f, j, job); X.kotor = true; X.dlg = null;
    toast(d.edit ? `Jenis “${e(v.nama)}” diperbarui.` : `Jenis “${e(v.nama)}” tersimpan sebagai template. Semua anggota kelompok bisa memakainya.`);
  } catch (err) { console.error(err); toast("Jenis belum tersimpan: " + e(err.message || err), "bahaya"); }
  X.kirim = false; gambar();
}
async function jenisHapus() {
  const d = X.dlg, x = X.kustom.find((k) => k.nama === d.edit); if (!x) return;
  if (!(await konfirmasi(`Hapus jenis “${d.edit}”?`, "BA yang sudah dibuat dengan jenis ini tidak berubah. Jenis ini tidak bisa dipilih lagi untuk BA baru.", "Hapus jenis"))) return;
  try { await deleteDoc(doc(db, "dj_ba_jenis", x.id)); X.kustom = X.kustom.filter((k) => k !== x); X.dlg = null; B.gantiJenis(X.f, jenisDari("Kecelakaan")); X.kotor = true; toast(`Jenis “${e(d.edit)}” dihapus.`); }
  catch (err) { console.error(err); toast("Jenis belum terhapus: " + e(err.message || err), "bahaya"); }
  gambar();
}
const AKSI = {
  kembali: () => (X.view === "form" ? keluarForm() : tutup()), baru: () => bukaFormBaru(null), buka: (t) => bukaDraf(t.dataset.id), lihat: (t) => bukaDraf(t.dataset.id, true), bagidok: (t) => bagiDok(t.dataset.id), ulangpdf: (t) => ulangPdf(t.dataset.id),
  simpan: simpanDraf, pv: pratinjau, terbit: terbitkan, bagi: bagiAktif, pvx: () => document.getElementById("ba-pv")?.remove(),
  jenis: (t) => { const j = jenisDari(t.dataset.x); if (j.nama === X.f.jenis) return; ganti(() => B.gantiJenis(X.f, j, curJob())); },
  jenisbaru: () => { X.dlg = { tipe: "jenis", nama: "", pilih: Object.fromEntries(B.UNI.map((u) => [u.id, 1])), edit: "" }; gambar(); },
  jenisatur: () => { const x = X.kustom.find((k) => k.nama === X.f.jenis); if (!x) return; X.dlg = { tipe: "jenis", nama: x.nama, pilih: Object.fromEntries(x.sec.map((s) => [s.id, 1])), edit: x.nama }; gambar(); },
  jenisok: jenisOk, jenishapus: jenisHapus, dlgx: () => { X.dlg = null; gambar(); },
  pilihjob: () => { X.dlg = { tipe: "job" }; X.cariJob = ""; gambar(); },
  ambiljob: (t) => { const j = (X.c.jobs ? X.c.jobs() : []).find((x) => x.id === t.dataset.x); X.dlg = null; if (!j) return gambar(); ganti(() => { B.tautJob(X.f, j); toast("Data pengiriman, unit, driver, seal, waktu dan lokasi terakhir terisi dari job."); }); },
  lepasjob: () => ganti(() => { X.f.jobId = ""; X.f.jobNo = ""; toast("Tautan ke pengiriman dilepas. Isian yang sudah terisi tetap."); }),
  hide: (t) => ganti(() => { const h = X.f.hide, k = t.dataset.x; h[k] = !h[k]; }),
  cusadd: () => ganti(() => { X.f.cus.push({ id: B.idBaru("cs"), t: "", x: "" }); toast("Bagian baru ditambahkan: isi judul dan teksnya."); }),
  cusdel: (t) => { const i = +t.dataset.x, a = X.f.cus, x = a.splice(i, 1)[0]; X.kotor = true; gambar(); undo("Bagian dihapus.", () => { a.splice(i, 0, x); }); },
  radd: (t) => ganti(() => { const s = secDari(t.dataset.x); (X.f.d[s.id] || (X.f.d[s.id] = [])).push(B.barisKosong(s)); }),
  rdel: (t) => { const [id, i] = t.dataset.x.split("|"), a = X.f.d[id], x = a.splice(+i, 1)[0]; X.kotor = true; gambar(); undo("Baris dihapus.", () => { a.splice(+i, 0, x); }); },
  async rfoto(t) { const [id, i] = t.dataset.x.split("|"); if (B.jumlahFoto(X.f) >= B.MAKS_FOTO && !X.f.d[id][+i].f) return toast(`Maksimal ${B.MAKS_FOTO} foto (termasuk foto kerusakan K).`, "bahaya"); const r = await unggahFoto("rf-" + t.dataset.x, "ba-k"); if (r) { X.f.d[id][+i].f = r; X.kotor = true; } gambar(); },
  async fadd() { if (B.jumlahFoto(X.f) >= B.MAKS_FOTO) return toast(`Maksimal ${B.MAKS_FOTO} foto (termasuk foto kerusakan K).`, "bahaya"); const r = await unggahFoto("foto", "ba-f"); if (r) { X.f.foto.push({ ...r, ket: "" }); X.kotor = true; } gambar(); },
  fdel: (t) => { const i = +t.dataset.x, a = X.f.foto, x = a.splice(i, 1)[0]; X.kotor = true; gambar(); undo("Foto dihapus.", () => { a.splice(i, 0, x); }); },
  peta: (t) => { X.petaSec = X.petaSec === t.dataset.x ? "" : t.dataset.x; gambar(); },
  async gps(t) { const id = t.dataset.x; X.sibuk.add("gps"); gambar(); const p = await lokasiSekarang(8000); X.sibuk.delete("gps"); if (!p) { toast("Lokasi belum terbaca. Izinkan akses lokasi di peramban, atau pilih di peta.", "bahaya"); return gambar(); } (X.f.d[id] || (X.f.d[id] = {})).lokasi_k = p; X.kotor = true; gambar(); },
  ttdp: () => bukaTtd("pembuat"), ttdd: () => bukaTtd("driver"), ttdx: () => document.getElementById("ba-ttdm")?.remove(),
  ttdc: () => { const cv = document.getElementById("ba-cv"); if (cv) { cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); cv._ada = false; document.querySelector(".bs-cvt").hidden = false; } }, ttds: simpanTtd,
};
const curJob = () => (X.f && X.f.jobId && X.c.jobs ? X.c.jobs().find((x) => x.id === X.f.jobId) || null : null);
function klik(ev) {
  const t = ev.target.closest("[data-ba]"); if (!t) return;
  const f = AKSI[t.dataset.ba]; if (f) { ev.stopPropagation(); Promise.resolve(f(t)).catch((err) => { console.error(err); toast("Gagal: " + e(err.message || err), "bahaya"); }); }
}
function masuk(ev) { if (ev.key === "Escape") { if (document.getElementById("ba-ttdm")) AKSI.ttdx(); else if (document.getElementById("ba-pv")) AKSI.pvx(); else if (X.dlg) AKSI.dlgx(); } }
function ketik(ev) {
  const t = ev.target;
  if (t.id === "ba-cari") { X.cari = t.value; const p = t.selectionStart; gambar(); const n = document.getElementById("ba-cari"); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
  if (t.id === "ba-carijob") { X.cariJob = t.value; const p = t.selectionStart; gambar(); const n = document.getElementById("ba-carijob"); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
  if (t.dataset.dlg === "nama" && X.dlg) { X.dlg.nama = t.value; return; }
  if (X.view !== "form" || !X.f || !t.dataset.b || t.type === "checkbox") return;
  setPath(X.f, t.dataset.b, t.dataset.b === "np" ? B.normNopol(t.value) : t.value); X.kotor = true;
}
function ubah(ev) {
  const t = ev.target;
  if (t.dataset.dlg === "sec" && X.dlg) { X.dlg.pilih[t.dataset.x] = t.checked ? 1 : 0; return; }
  if (X.view !== "form" || !X.f || !t.dataset.b) return;
  if (t.type === "checkbox") { setPath(X.f, t.dataset.b, t.checked); X.kotor = true; return; }
  setPath(X.f, t.dataset.b, t.value); X.kotor = true;
  if (t.tagName === "SELECT") gambar(); // "Lainnya" membuka kolom ketik; pengaman seal mengubah kolom yang tampil
}

/* ---------- pintu masuk ---------- */
function tutup() {
  if (X.petaObj) { X.petaObj.hapus(); X.petaObj = null; }
  document.getElementById(ROOT)?.remove(); ["ba-pv", "ba-ttdm"].forEach((i) => document.getElementById(i)?.remove());
  document.querySelector(".app-shell")?.classList.remove("bs-sembunyi"); document.body.classList.remove("bs-buka");
  document.removeEventListener("click", klik); document.removeEventListener("input", ketik); document.removeEventListener("change", ubah); document.removeEventListener("keydown", masuk); window.removeEventListener("hashchange", tutup);
  window.scrollTo(0, X.y); X.c = null;
}
/** Dibuka dari Beranda atau detail pengiriman Tracking (HOOK.ba). c = konteks daily-job.js (+ bolehAtur, jobs); opsi.job = job sumber isian; opsi.id = BA yang langsung dibuka. */
export async function bukaBa(c, opsi = {}) {
  if (!c || !c.kelId) return toast("Pilih kelompok Tracking dulu.", "bahaya");
  if (document.getElementById(ROOT)) return;
  Object.assign(X, { c, y: window.scrollY, view: "daftar", f: null, cari: "", daftar: [], kotor: false, kirim: false, sibuk: new Set(), dlg: null, petaSec: "", cariJob: "" });
  const r = document.createElement("div"); r.id = ROOT; r.className = "bs"; r.setAttribute("role", "region"); r.setAttribute("aria-label", "Berita acara");
  document.body.appendChild(r); document.querySelector(".app-shell")?.classList.add("bs-sembunyi"); document.body.classList.add("bs-buka"); window.scrollTo(0, 0);
  document.addEventListener("click", klik); document.addEventListener("input", ketik); document.addEventListener("change", ubah); document.addEventListener("keydown", masuk); window.addEventListener("hashchange", tutup);
  gambar(); siapDok().then(() => { if (X.view === "form") gambar(); }); await muatAtur(c.kelId); await muat();
  if (opsi.id) return bukaDraf(opsi.id, true);
  const job = opsi.job; if (!job || c.lihatSaja) return;
  const ada = X.daftar.find((d) => d.status === "draf" && (d.data || {}).jobId === job.id);
  if (ada) await bukaDraf(ada.id); else bukaFormBaru(job);
}
