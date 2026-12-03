// Master Rute: Daftar harga trucking (desktop desain B, HP desain C) + tampilan matriks Uang jalan. Kesepakatan: docs/kesepakatan/master-rute.md.
// Harga per kab/kota x tipe unit dihitung dari jarak darat (Cloud Function hitungJarakMR, lazy per 50 baris) + Pengaturan biaya; override disimpan di mr_harga.
import { ikon } from "./ikon.js";
import { e, $, tgl, toast, bukaLayer, tutupLayer } from "./ui.js";
import { slug } from "./kunci.js";
import * as DB from "./db.js";
import { app } from "./firebase-config.js";
import { SOLAR_AWAL, rp, angkaRp, rasioAwal } from "./uang-jalan-hitung.js";
import { daftarProfil, koordDari } from "./profil-fasilitas.js";
import { norm, tipeNama, normWilayah, indeksKota, kodeKota, kodeTerdekat } from "./cocok-kota.js";
import * as REK from "./rekomendasi-harga.js";

export { norm, tipeNama, normWilayah };

const NAMA = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "Fuso", tr: "Tronton", te: "Trailer Engkel", tt: "Trailer Tronton" };
const PENDEK = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "Fuso", tr: "Tronton", te: "Trl Engkel", tt: "Trl Tronton" };
const KUNCI = Object.keys(NAMA);
const GOL_KAPAL = { bv: "V", cde: "V", cdd: "VI", fu: "VI", tr: "VII", te: "VIII", tt: "VIII" };
const LINI_ARMADA = { bv: "distribusi_kecil", cde: "distribusi_kecil", cdd: "distribusi_kecil", fu: "distribusi_kecil", tr: "trucking_trailer", te: "trucking_trailer", tt: "trucking_trailer" }; // markup: Tronton memakai markup Trailer
const KELAS_DST = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "FUSO", tr: "Tronton" }; // kolom quotation Distribusi (Box Dry)
const ZONA = ["Jabodetabek", "Jawa Barat", "Banten", "Jawa Tengah & DIY", "Jawa Timur", "Bali & Nusa Tenggara", "Sumatera", "Kalimantan", "Sulawesi", "Maluku & Papua"];
const HARI_KM = 450, TTL_MS = 30 * 864e5, PER_PANGGILAN = 50, HALAMAN = 30;

let X = null, G = null; // X = konteks master-rate.js; G = { U (state uang jalan) }
const H = { muat: "belum", pesan: "", wil: [], kapal: [], ov: {}, lini: [], asal: "", zona: [], cari: "", kol: [...KUNCI], batas: HALAMAN, batasMx: HALAMAN, pilih: new Set(), rekBuka: null, rek: { recs: [], peta: new Map() }, jarak: {}, gagal: {}, sibuk: false, prog: null, mx: "matriks", pengMandiri: null };
try { H.mx = localStorage.getItem("isl-mr-mx") === "daftar" ? "daftar" : "matriks"; } catch (err) { /* abaikan */ }

// ---------- hitungan murni ----------
const fmt = (n) => Math.round(n || 0).toLocaleString("id-ID");
const bulat1000 = (n) => Math.ceil(Math.round(n * 100) / 100 / 1000) * 1000;
export function hitungBiaya({ J, k, peng, kapal, markup }) {
  const rasio = rasioAwal(k, peng), solarHarga = angkaRp(peng.solar) || SOLAR_AWAL, km = Number(J.jarakKm) || 0;
  const solar = rasio > 0 ? Math.round(km * 2 / rasio * solarHarga) : 0;
  const tolS = J.tolPerArmada ? J.tolPerArmada[k] : null, tanpaTol = tolS === null || tolS === undefined, tol = tanpaTol ? 0 : Math.round(tolS * 2);
  let kapalHilang = false;
  const penyeberangan = (J.penyeberangan || []).reduce((t, id) => { const f = kapal.find((x) => x.id === id); if (!f) { kapalHilang = true; return t; } return t + (Number((f.tarif || {})[GOL_KAPAL[k]]) || 0) * 2; }, 0);
  const insentif = angkaRp((peng.insentifArmada || {})[k]), hari = Math.max(1, Math.ceil(km / HARI_KM));
  const komponen = (peng.komponen || []).reduce((t, c) => t + angkaRp(c.nilai) * (c.satuan === "hari" ? hari : 1), 0);
  const cost = solar + tol + penyeberangan + insentif + komponen;
  return { solar, tol, penyeberangan, insentif, komponen, cost, saran: bulat1000(cost * (1 + markup / 100)), tanpaTol, kapalHilang };
}
const kop = () => ({ tagline: "Container Yard, Warehousing, Transportation", alamat: "Jl. Sulawesi No.01, Tanjung Priok, Jakarta Utara, DKI Jakarta", telp: "(62) 21-22495947", email: "market@indosukseslogistik.com", ...(((window.__qt || {})._PENG || {}).kop || {}) });
const penandatangan = () => { const p = ((window.__qt || {})._PENG || {}).penandatangan || {}; return { nama: p.nama || "", jabatan: (p.jabatan && (p.jabatan.id || p.jabatan)) || "Marketing" }; };

// ---------- data ----------
const peng = () => (G ? G.U().peng : H.pengMandiri) || { solar: SOLAR_AWAL, rasio: {}, insentifArmada: {}, komponen: [] };
const daftarLini = () => (X && X.S.lini) || (window.__islMR && window.__islMR.lini) || H.lini || [];
const markupId = (id) => { const l = daftarLini().find((x) => x.id === id) || {}, t = l.targetMargin; return t === undefined || t === null || t === "" || isNaN(t) ? (window.ISLHargaStandar ? window.ISLHargaStandar.markupBawaan(id) : 15) : Number(t); };
const markup = (k) => markupId(LINI_ARMADA[k]);
const refProfil = () => (X ? X.S : { ref: (window.__islMR && window.__islMR.ref) || {} });
export function daftarAsal() {
  return daftarProfil(refProfil()).map((p) => { const k = koordDari(p); return k ? { id: p.id, nama: p.namaTampil || p.nama, nama2: p.nama, kawasan: p.kawasan || "", lat: k[0], lng: k[1] } : null; }).filter(Boolean);
}
const asalAktif = () => { const L = daftarAsal(); return L.find((a) => a.id === H.asal) || L[0] || null; };
const ovId = (asalId, kode, k) => `${slug(asalId)}__${kode}__${k}`;
async function ambilJson(url) { try { const r = await fetch(url, { cache: "no-cache" }); return r.ok ? await r.json() : []; } catch (err) { return []; } }
let muatJanji = null;
export function muatHarga(paksa = false) {
  if (muatJanji && !paksa) return muatJanji;
  H.muat = "memuat";
  return (muatJanji = (async () => {
    try {
      const [wil, kapal, ov, uj] = await Promise.all([ambilJson("data/wilayah-kabkota.json"), DB.muatBiayaMR().then((d) => d.kapal).catch(() => []), DB.muatHargaMR().catch(() => []), G ? null : DB.muatUangJalan().catch(() => null)]);
      if (kelolaAkun()) { H.rek = await REK.muatAktual(); idxRec = null; }
      H.wil = Array.isArray(wil) ? wil : []; H.kapal = kapal.length ? kapal : (await ambilJson("data/penyeberangan.json")).map((x) => ({ ...x, id: x.id || slug(`${x.asal}-${x.tujuan}`) }));
      H.ov = Object.fromEntries(ov.map((o) => [o.id, o]));
      if (uj && uj.peng) H.pengMandiri = { ...uj.peng, solar: angkaRp(uj.peng.solar) || SOLAR_AWAL };
      H.muat = "siap";
    } catch (err) { H.muat = "gagal"; H.pesan = err.message || String(err); }
    if (X) X.render();
  })());
}
// cache jarak per asal: memori + localStorage 30 hari
const kunciCache = (id) => `isl-mr-jarak-v2-${slug(id)}`; // v2: cache lama (berisi estimasi) dibuang
const tanpaJ = (J) => !!(J && (J.kosong || J.tanpa)), adaJ = (J) => !!J && !tanpaJ(J); // tanpa = belum ada jarak (gagal atau tidak ada lintasan yang menghubungkan pulau)
function bacaCache(id) {
  try { localStorage.removeItem(`isl-mr-jarak-${slug(id)}`); const o = JSON.parse(localStorage.getItem(kunciCache(id)) || "{}"), n = Date.now(); return Object.fromEntries(Object.entries(o).filter(([, v]) => v && v.t && n - v.t < TTL_MS)); } catch (err) { return {}; }
}
const simpanCache = (id, c) => { try { localStorage.setItem(kunciCache(id), JSON.stringify(Object.fromEntries(Object.entries(c).filter(([, v]) => adaJ(v) && v.sumber !== "estimasi")))); } catch (err) { /* penuh: abaikan */ } };
const cacheAsal = (id) => (H.jarak[id] = H.jarak[id] || bacaCache(id));
async function panggil(nama, data) {
  const { getFunctions, httpsCallable } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js");
  try { return (await httpsCallable(getFunctions(app, "asia-southeast2"), nama)(data)).data; }
  catch (err) { throw new Error(err && err.code === "functions/not-found" ? "Layanan hitung jarak belum aktif di server." : (err && err.message) || "Gagal menghubungi server."); }
}
// ambil jarak baris yang belum ada (hanya baris terlihat, atau semua yang cocok filter bila semua = true)
async function ambilJarak(semua = false) {
  const a = asalAktif(); if (!a || H.sibuk || H.muat !== "siap" || H.gagal[a.id]) return;
  const c = cacheAsal(a.id), perlu = (semua ? barisFilter() : barisFilter().slice(0, Math.max(H.batas, H.batasMx))).filter((w) => !c[w.kode]);
  if (!perlu.length) return;
  H.sibuk = true; H.prog = { n: 0, total: perlu.length }; if (X) X.render();
  try {
    for (let i = 0; i < perlu.length; i += PER_PANGGILAN) {
      const potong = perlu.slice(i, i + PER_PANGGILAN);
      const r = await panggil("hitungJarakMR", { asal: { lat: a.lat, lng: a.lng, nama: a.nama }, tujuan: potong.map((w) => ({ kode: w.kode, lat: w.lat, lng: w.lng, pulau: w.pulau })), armada: KUNCI });
      (r.hasil || []).forEach((h) => { c[h.kode] = { ...h, t: Date.now(), ...(h.jarakKm == null || /tanpa-lintasan/.test(String(h.catatan || "")) ? { tanpa: true, jarakKm: null } : {}) }; });
      potong.forEach((w) => { if (!c[w.kode]) c[w.kode] = { kosong: true }; });
      simpanCache(a.id, c); H.prog.n += potong.length; if (X) X.render();
    }
  } catch (err) { H.gagal[a.id] = err.message; toast(`<b>Jarak belum bisa dihitung.</b><br>${e(err.message)}`, "bahaya"); }
  H.sibuk = false; H.prog = null; if (X) X.render(); sinkronJual();
}

// ---------- baris, uang jalan tersimpan ----------
const zonaUrut = () => [...ZONA, ...new Set(H.wil.map((w) => w.zona).filter((z) => z && !ZONA.includes(z)))];
function barisFilter() {
  const q = norm(H.cari), zs = new Set(H.zona);
  return H.wil.filter((w) => (!zs.size || zs.has(w.zona)) && (!q || norm(`${w.nama} ${w.provinsi}`).includes(q)));
}
export const cocokAsal = (a, pickup) => { const p = norm(pickup); return !!p && [a.nama, a.nama2, a.kawasan].some((n) => { const x = norm(n); return x.length >= 3 && (p === x || p.includes(x) || x.includes(p)); }); };
function indeksUJ(a) { // normWilayah(tujuan) -> baris uang jalan tersimpan untuk asal ini
  const m = new Map(), master = G ? G.U().master : [];
  master.filter((r) => cocokAsal(a, r.pickup)).forEach((r) => { const n = normWilayah(r.tujuan); (m.get(n) || m.set(n, []).get(n)).push({ tipe: tipeNama(String(r.tujuan).trim()), r }); });
  return m;
}
function cariUJ(idx, w, k) {
  const L = (idx.get(normWilayah(w.nama)) || []).filter((x) => (!x.tipe || x.tipe === tipeNama(w.nama)) && x.r.armada === k).map((x) => x.r);
  return L.find((r) => !r.kodeProject || /^umum$/i.test(r.kodeProject)) || L[0] || null;
}
// ---------- rekomendasi harga jual = tertinggi dari Master Rute, Master Rate, Aktual vendor (hanya master/admin) ----------
const kelolaAkun = () => (X ? !!X.S.kelola : !!(window.__ISL && window.__ISL.kelola));
const dataMR = () => (X ? X.S : window.__islMR || {});
let idxK = null, idxRec = null, idxTar = null;
const kota = () => (idxK && idxK.wil === H.wil ? idxK : (idxK = indeksKota(H.wil)));
const kodeA = {};
const kodeAsal = (a) => (a.id in kodeA ? kodeA[a.id] : (kodeA[a.id] = kodeTerdekat(a.lat, a.lng, kota())));
// hasil per teks di-cache (normalisasi + pencarian mahal bila dipanggil ratusan ribu kali); direset saat daftar wilayah atau peta berganti
let kdC = new Map(), kdK = null, kdP = null, preT = new WeakMap(), acC = new Map();
const kodeDari = (t) => { const K = kota(); if (kdK !== K || kdP !== H.rek.peta) { kdC = new Map(); preT = new WeakMap(); acC = new Map(); kdK = K; kdP = H.rek.peta; } let v = kdC.get(t); if (v === undefined) { v = kodeKota(t, K, H.rek.peta); kdC.set(t, v); } return v; };
const namaRef = (id) => { const r = dataMR().ref || {}, z = [...(r.zona || []), ...(r.lokasiDistribusi || [])].find((x) => x.id === id); return z ? z.nama || id : id; };
// tarif Trucking: teks asal dan tujuan dari dimensi (id zona/lokasi) atau dari nama layanan "Asal – Tujuan"
function teksTarif(t) {
  const d = t.dimensi || {}, p = String(t.layananNama || t.layanan || "").split(/\s+(?:[–-]|ke)\s+/i).map((x) => x.trim()).filter(Boolean);
  return { as: d.asal ? [namaRef(d.asal)] : p.length > 1 ? [p[0]] : [], tj: [d.tujuan ? namaRef(d.tujuan) : "", ...p.slice(1)].filter(Boolean) };
}
const asalCocok = (a, teks) => { const c = `${a.id}|${teks}`; let v = acC.get(c); if (v === undefined) { const kd = kodeDari(teks); v = cocokAsal(a, teks) || (!!kd && kd === kodeAsal(a)); acC.set(c, v); } return v; };
// teks asal/tujuan + kode tiap tarif dihitung sekali (bukan per sel matriks)
const preTarif = (t) => { kodeDari(""); let p = preT.get(t); if (!p) { const x = teksTarif(t); p = { as: x.as, tj: new Set(x.tj.map(kodeDari).filter(Boolean)) }; preT.set(t, p); } return p; };
const tarifRek = () => { const T = dataMR().tarif || []; return idxTar && idxTar.s === T && idxTar.n === T.length ? idxTar.l : (idxTar = { s: T, n: T.length, l: T.filter((t) => REK.LINI_REKOMENDASI.includes(t.liniBisnisId)) }).l; };
const recUnit = (k, kode) => {
  if (!idxRec) { idxRec = new Map(); H.rek.recs.forEach((r) => { const kd = r.tujuanKode || kodeDari(r.tujuanTeks); if (kd) (idxRec.get(`${r.unit}|${kd}`) || idxRec.set(`${r.unit}|${kd}`, []).get(`${r.unit}|${kd}`)).push(r); }); }
  return idxRec.get(`${k}|${kode}`) || [];
};
// ketiga kandidat + pemenang; A = harga Master Rute (hitungan atau manual); ekstra = modal yang sedang diisi di form tambah tarif
function hitungRek(a, w, k, A, manual, ekstra = []) {
  const HS = window.ISLHargaStandar, src = dataMR(), peta = HS.peta(src.hargaStandar), ka = kodeAsal(a), CU = window.__islCU || {};
  const rate = REK.kandidatRate({ tarif: tarifRek(), unit: k, markupLini: markupId, standarDari: (t) => peta.get(HS.kunci(t)), berlaku: CU.tarifBerlaku, ekstra,
    cocokTarif: (t) => { const x = preTarif(t); return x.tj.has(w.kode) && x.as.some((y) => asalCocok(a, y)); } });
  const aktual = REK.kandidatAktual({ recs: recUnit(k, w.kode), unit: k, markup: markup(k), cocokRec: (r) => (r.asalKode && r.asalKode === ka) || asalCocok(a, r.asalTeks) });
  return REK.gabung({ rute: A, manual, rate, aktual });
}
const sigRek = () => { const T = tarifRek(), hs = dataMR().hargaStandar || []; return JSON.stringify([H.rek.recs.length, H.rek.recs.reduce((t, r) => t + (Number(r.cost) || 0) + (r.status === "dikecualikan" ? 1 : 0), 0), T.length, T.reduce((t, x) => t + (Number(x.modal) || 0), 0), hs.reduce((t, x) => t + (Number(x.harga) || 0), 0)]); };

function sel(a, idx, w, k) {
  const J = cacheAsal(a.id)[w.kode]; if (!adaJ(J)) return null;
  const b = hitungBiaya({ J, k, peng: peng(), kapal: H.kapal, markup: markup(k) }), id = ovId(a.id, w.kode, k), ov = H.ov[id], harga0 = ov ? Number(ov.harga) : b.saran, uj = cariUJ(idx, w, k);
  const rek = kelolaAkun() && harga0 > 0 ? hitungRek(a, w, k, { v: harga0, ket: ov ? "harga manual di Master Rute" : `biaya ${rp(b.cost)} × markup ${markup(k)}%` }, !!ov) : null, harga = rek ? rek.jual : harga0;
  return { b, id, harga, rek, ubah: !!ov, uj, margin: uj && uj.total > 0 && harga > 0 ? (harga - uj.total) / harga : null, perkiraan: J.sumber === "estimasi" || !!J.tolPerkiraan || b.tanpaTol || b.kapalHilang };
}
// harga untuk quotation (formulir-lini.js): override > hitungan, hanya dari jarak yang sudah ada di cache; null bila belum bisa. Satu sel() per panggilan.
function selSaran(asalNama, tujuanNama, k) {
  if (H.muat !== "siap" || !KUNCI.includes(k)) return null;
  const a = daftarAsal().find((x) => cocokAsal(x, asalNama)), n = normWilayah(tujuanNama), t = tipeNama(String(tujuanNama).trim());
  if (!a || !n) return null;
  const w = H.wil.find((x) => normWilayah(x.nama) === n && (!t || tipeNama(x.nama) === t)); if (!w) return null;
  return sel(a, new Map(), w, k);
}
export function hargaSaran(asalNama, tujuanNama, k) { const s = selSaran(asalNama, tujuanNama, k); return s ? s.harga : null; }
// sama dengan hargaSaran + label sumber pemenang (hanya master/admin yang punya kandidat)
export function hargaSaranInfo(asalNama, tujuanNama, k) { const s = selSaran(asalNama, tujuanNama, k); return s && s.harga > 0 ? { v: s.harga, src: s.rek ? s.rek.win.n : "" } : null; }
// kotak rekomendasi form Tambah tarif (Master Rate): asal/tujuan teks + tipe unit; modal = yang sedang diisi. null bila rute atau unit belum bisa dikenali.
export function rekomendasiForm({ asal, tujuan, unit, lini, modal }) {
  if (!kelolaAkun() || H.muat !== "siap" || !KUNCI.includes(unit)) return null;
  const a = daftarAsal().find((x) => cocokAsal(x, asal)), n = normWilayah(tujuan), t = tipeNama(String(tujuan).trim()); if (!a || !n) return null;
  const w = H.wil.find((x) => normWilayah(x.nama) === n && (!t || tipeNama(x.nama) === t)); if (!w) return null;
  const J = cacheAsal(a.id)[w.kode], b = adaJ(J) ? hitungBiaya({ J, k: unit, peng: peng(), kapal: H.kapal, markup: markup(unit) }) : null, ov = H.ov[ovId(a.id, w.kode, unit)];
  const A = ov ? { v: Number(ov.harga), ket: "harga manual di Master Rute" } : b ? { v: b.saran, ket: `biaya ${rp(b.cost)} × markup ${markup(unit)}%` } : null;
  const r = REK.gabung({ rute: A && A.v > 0 ? A : null, manual: !!ov, ...(() => { const x = hitungRek(a, w, unit, A && A.v > 0 ? A : null, !!ov, Number(modal) > 0 ? [{ modal, lini }] : []); return x ? { rate: x.B, aktual: x.C } : {}; })() });
  return r ? { ...r, asal: a.nama, tujuan: w.nama } : null;
}
export const siapkanSaran = () => Promise.all([muatJual(), muatHarga().catch(() => {})]).then(() => { const w = window; (w.ISLMasterRute = w.ISLMasterRute || {}).hargaSaran = hargaSaran; w.ISLMasterRute.hargaSaranInfo = hargaSaranInfo; w.ISLMasterRute.rekomendasiForm = rekomendasiForm; if (w.__qt && w.__qt.gambar) w.__qt.gambar(); });
(window.ISLMasterRute = window.ISLMasterRute || {}).hargaSaran = hargaSaran;
window.ISLMasterRute.hargaSaranInfo = hargaSaranInfo; window.ISLMasterRute.rekomendasiForm = rekomendasiForm;
window.ISLMasterRute.hargaJual = (...a) => hargaJual(...a);

// ---------- harga jual untuk sales: mr_harga_jual/{asalId} (hanya harga jual, tanpa modal) ----------
const JUAL_USANG_MS = 365 * 864e5; // t = harga pertama kali ditambah atau terakhir berubah (tidak naik bila hitung ulang sama); > 1 tahun = perlu diperbarui
const kk = (kode) => String(kode).replace(/\./g, "_"); // titik tidak boleh jadi kunci jalur
const jualDoc = {}, jualSig = {};
// master/admin: tulis hanya entri yang harganya berubah (atau hampir usang); tanpa lintasan dihapus
async function sinkronJual() {
  if (!X || !X.S.kelola || H.muat !== "siap" || H.sibuk || H.rek.gagal) return; // data Aktual gagal dimuat: jangan menimpa harga jual sales tanpa kandidat Aktual
  const a = asalAktif(); if (!a) return;
  const c = cacheAsal(a.id), sig = JSON.stringify([Object.values(c).reduce((t, v) => t + (v.t || 0), 0), peng(), Object.values(H.ov).map((o) => o.harga), KUNCI.map(markup), H.kapal.length, sigRek()]);
  if (jualSig[a.id] === sig) return; jualSig[a.id] = sig;
  try {
    const id = slug(a.id), cur = jualDoc[id] || (jualDoc[id] = ((await DB.muatHargaJualMR()).find((d) => d.id === id) || {}).h || {}), now = Date.now(), ubah = {}, hapus = [];
    H.wil.forEach((w) => {
      const J = c[w.kode], key = kk(w.kode), lama = cur[key];
      if (tanpaJ(J)) { if (lama) hapus.push(key); return; }
      if (!adaJ(J)) return;
      const v = {}; KUNCI.forEach((k) => { const s = sel(a, new Map(), w, k); if (s && s.harga > 0) v[k] = s.harga; });
      if (!Object.keys(v).length) return;
      if (!lama || KUNCI.some((k) => (lama[k] || 0) !== (v[k] || 0))) ubah[key] = { ...v, t: now };
    });
    if (!Object.keys(ubah).length && !hapus.length) return;
    await DB.simpanHargaJualMR(id, { n: [a.nama, a.nama2, a.kawasan].filter(Boolean), ubah, hapus }, { oleh: X.S.user.email });
    Object.assign(cur, ubah); hapus.forEach((k) => delete cur[k]);
  } catch (err) { delete jualSig[a.id]; console.warn("Harga jual untuk sales belum tersimpan:", err.message || err); }
}
// semua akun: baca harga jual (sekali per sesi), cocokkan asal dan tujuan seperti hargaSaran
let janjiJual = null; const J_ = { docs: [], wil: [] };
const muatJual = () => janjiJual || (janjiJual = Promise.all([DB.muatHargaJualMR().catch(() => []), ambilJson("data/wilayah-kabkota.json")]).then(([d, w]) => { J_.docs = d; J_.wil = Array.isArray(w) ? w : []; }));
export function hargaJual(asalNama, tujuanNama, k) {
  const n = normWilayah(tujuanNama), t = tipeNama(String(tujuanNama).trim()); if (!n || !KUNCI.includes(k)) return null;
  const d = J_.docs.find((x) => cocokAsal({ nama: (x.n || [])[0], nama2: (x.n || [])[1], kawasan: (x.n || [])[2] }, asalNama)); if (!d) return null;
  const w = J_.wil.find((x) => normWilayah(x.nama) === n && (!t || tipeNama(x.nama) === t)), v = w && (d.h || {})[kk(w.kode)];
  return v && v[k] > 0 ? { v: v[k], usang: Date.now() - (v.t || 0) > JUAL_USANG_MS, t: v.t || 0 } : null;
}
export const siapkanJual = () => muatJual().then(() => { if (window.__qt && window.__qt.gambar) window.__qt.gambar(); });

// ---------- tampilan bersama ----------
const status = () => (H.muat === "gagal" ? `<div class="mr-banner mr-banner--bahaya">${ikon("peringatan")}<div><strong>Data harga gagal dimuat.</strong> ${e(H.pesan)}<br><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-h-muat">Coba lagi</button></div></div>` : H.muat !== "siap" ? `<div class="mr-kosong">${ikon("riwayat", 28)}<p>Memuat daftar harga…</p></div>` : "");
const kosongAsal = () => `<div class="mr-kosong">${ikon("pin", 28)}<p>Belum ada Lokasi dengan koordinat. Tambahkan titik peta di tab Lokasi, lalu kembali ke sini.</p></div>`;
const pilihAsal = (a, L) => `<label class="mr-f mrh__asal"><span>Asal muat</span><div class="ujm-in"><select data-mrh="asal" aria-label="Asal muat">${L.map((x) => `<option value="${e(x.id)}" ${x.id === a.id ? "selected" : ""}>${e(x.nama)}</option>`).join("")}</select></div></label>`;
const hitungZona = (z) => H.wil.filter((w) => w.zona === z).length;
const chipZona = (z) => `<label class="mrh-chip ${H.zona.includes(z) ? "is-on" : ""}"><input type="checkbox" data-mrh="zona" data-v="${e(z)}" ${H.zona.includes(z) ? "checked" : ""}><span>${e(z)}</span><em>${hitungZona(z)}</em></label>`;
const progres = () => (H.prog ? `<div class="mrh-prog" role="status"><div class="mrh-prog__b"><i style="width:${Math.round(H.prog.n / H.prog.total * 100)}%"></i></div><span>Menghitung jarak ${H.prog.n} dari ${H.prog.total} rute…</span></div>` : "");
const galatAsal = (a) => (H.gagal[a.id] ? `<div class="mr-banner mr-banner--peringatan">${ikon("peringatan")}<div>${e(H.gagal[a.id])} <button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-h-ulang">Hitung ulang jarak</button></div></div>` : "");

// ---------- matriks Uang jalan ----------
export const mxAktif = () => H.mx === "matriks" && !(X && X.HP()); // HP selalu Daftar; toggle hanya desktop
export const tombolMx = () => `<div class="mrh-seg" role="group" aria-label="Tampilan uang jalan">${[["matriks", "Matriks rute"], ["daftar", "Daftar"]].map(([v, t]) => `<button type="button" class="mr-btn mr-btn--kecil ${H.mx === v ? "is-aktif" : ""}" data-aksi="uj-h-mx" data-v="${v}" aria-pressed="${H.mx === v}">${t}</button>`).join("")}</div>`;
function barisMx(a, idx) {
  const zs = new Set(H.zona), ada = [];
  H.wil.forEach((w) => { if (zs.size && !zs.has(w.zona)) return; const sel = {}; KUNCI.forEach((k) => { const r = cariUJ(idx, w, k); if (r) sel[k] = r; }); if (zs.size || Object.keys(sel).length) ada.push({ w, nama: w.nama, sub: w.provinsi, sel }); });
  const dipakai = new Set(); ada.forEach((b) => KUNCI.forEach((k) => b.sel[k] && dipakai.add(b.sel[k].id)));
  // rute tersimpan yang tujuannya bukan kab/kota di daftar (teks bebas) tetap tampil
  const bebas = new Map(); (G ? G.U().master : []).filter((r) => cocokAsal(a, r.pickup) && KUNCI.includes(r.armada) && !dipakai.has(r.id) && !zs.size).forEach((r) => { const g = bebas.get(norm(r.tujuan)) || { w: null, nama: r.tujuan, sub: "", sel: {} }; g.sel[r.armada] = g.sel[r.armada] || r; bebas.set(norm(r.tujuan), g); });
  const q = norm(H.cari);
  return [...ada, ...bebas.values()].filter((b) => !q || norm(`${b.nama} ${b.sub}`).includes(q));
}
const selMx = (b, a, k, jarakPP, tanpa) => (b.sel[k] ? `<button type="button" class="ujm-sel" data-aksi="uj-buka" data-k="${e(b.sel[k].id)}" aria-label="Rincian ${e(NAMA[k])}, ${rp(b.sel[k].total)}"><b>${rp(b.sel[k].total)}</b></button>` : tanpa ? `<span class="mr-sub">Jarak tidak tersedia</span>` : `<button type="button" class="ujm-plus mrh-hitung" data-aksi="uj-baru" data-kode="UMUM" data-rute="${e(a.nama)} → ${e(b.nama)}" data-a="${k}" data-kont="" data-jarak="${e(jarakPP || "")}" aria-label="Hitung ${e(NAMA[k])} untuk ${e(b.nama)}">— hitung</button>`);
export function htmlMatriks(hp, aksi = "") { // aksi: tombol toolbar desktop (Hitung, toggle, ⋯) di baris cari
  if (H.muat === "belum") setTimeout(muatHarga, 0);
  const bar0 = aksi ? `<div class="mrh-bar mrh-bar--aksi">${aksi}</div>` : "";
  const s = status(); if (s) return bar0 + s;
  const L = daftarAsal(); if (!L.length) return bar0 + kosongAsal();
  const a = asalAktif(), idx = indeksUJ(a), c = cacheAsal(a.id), B = barisMx(a, idx), tamp = B.slice(0, H.batasMx);
  const tanpaB = (b) => !!(b.w && c[b.w.kode] && c[b.w.kode].tanpa), jarakPP = (b) => { const r = Object.values(b.sel)[0], J = b.w && c[b.w.kode]; return r && r.jarak ? r.jarak : J && J.jarakKm ? Math.round(J.jarakKm * 2) : ""; };
  const bar = `<div class="mrh-bar">${pilihAsal(a, L)}<label class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input data-mrh="cari" type="search" placeholder="Cari kab/kota…" value="${e(H.cari)}" autocomplete="off" aria-label="Cari kab/kota"></label>${aksi}</div><div class="mrh-zona-bar" role="group" aria-label="Zona tujuan">${zonaUrut().map(chipZona).join("")}</div>`;
  const lebih = B.length > tamp.length ? `<button type="button" class="mr-btn mrh-lebih" data-aksi="uj-h-lebih" data-v="mx">Tampilkan ${Math.min(HALAMAN, B.length - tamp.length)} rute lagi (${tamp.length} dari ${B.length})</button>` : "";
  if (!tamp.length) return bar + `<div class="mr-kosong">${ikon("truk", 28)}<p>${H.zona.length ? "Tidak ada rute yang cocok." : "Belum ada uang jalan untuk asal ini. Pilih zona untuk melihat semua kab/kota, lalu tekan “— hitung” pada sel kosong."}</p></div>`;
  if (hp) return `${bar}<div class="ujm-kl">${tamp.map((b) => `<section class="ujm-kt"><div class="ujm-kt__h"><b>${e(a.nama)} → ${e(b.nama)}</b><small>${e(b.sub)}${jarakPP(b) ? ` · ${e(jarakPP(b))} km PP` : ""}</small></div>${KUNCI.map((k) => `<div class="ujm-ar mrh-ar"><span>${e(PENDEK[k])}</span>${selMx(b, a, k, jarakPP(b), tanpaB(b))}</div>`).join("")}</section>`).join("")}</div>${lebih}<p class="mr-sub ujm-meta">Rp per trip pulang-pergi</p>`;
  return `${bar}<div class="mr-kartu ujm-mx"><table class="mr-table ujm-mtx"><thead><tr><th class="ujm-k">Rute</th><th class="ujm-r">Jarak PP</th>${KUNCI.map((k) => `<th class="ujm-r">${e(NAMA[k])}</th>`).join("")}</tr></thead><tbody>${tamp.map((b) => `<tr><td class="ujm-k"><b>${e(a.nama)} → ${e(b.nama)}</b><small>${e(b.sub)}</small></td><td class="ujm-r">${jarakPP(b) ? e(jarakPP(b)) + " km" : "–"}</td>${KUNCI.map((k) => `<td class="ujm-c">${selMx(b, a, k, jarakPP(b), tanpaB(b))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${lebih}<p class="mr-sub ujm-meta">${fmt(B.length)} rute · Rp per trip pulang-pergi · klik nilai untuk melihat komponennya</p>`;
}

// ---------- Daftar harga ----------
const lencanaMargin = (s) => (s.margin === null ? `<small class="mrh-est">estimasi</small>` : `<small class="mrh-mg ${s.margin < 0.1 ? "is-rendah" : ""}">${Math.round(s.margin * 100)}%</small>`);
const barisRek = (r) => [["Master Rute", r.A], ["Master Rate", r.B], ["Aktual vendor", r.C]].map(([n, x]) => (x ? `<div class="mrh-rk ${x === r.win ? "is-menang" : ""}"><span><b>${e(x.n)}</b>${x === r.win ? ` <em>tertinggi</em>` : ""}<small>${e(x.ket)}</small></span><span class="mrh-rk__v">${rp(x.v)}</span></div>` : `<div class="mrh-rk is-kosong"><span><b>${n}</b><small>belum ada data untuk rute dan unit ini</small></span><span class="mrh-rk__v">—</span></div>`)).join("");
const lencanaSumber = (w, k, s) => (s.rek ? `<button type="button" class="mrh-src ${s.rek.win.manual ? "is-man" : ""}" data-aksi="uj-h-rek" data-v="${e(w.kode)}|${k}" title="${e(REK.judulKandidat(s.rek))}" aria-expanded="${H.rekBuka === `${w.kode}|${k}`}">${e(s.rek.win.n)}</button>` : "");
const panelRek = (a, idx, w) => { const [kd, k] = String(H.rekBuka || "").split("|"); if (kd !== w.kode) return ""; const s = sel(a, idx, w, k); return s && s.rek ? `<div class="mrh-rkbox"><b>Saran harga jual · ${e(w.nama)} · ${e(NAMA[k])}</b><p class="mr-sub">Diambil yang tertinggi dari tiga sumber.</p>${barisRek(s.rek)}${s.ubah && s.rek.win !== s.rek.A ? `<p class="mr-sub">Harga manual ${rp(s.rek.A.v)} lebih rendah dari saran tertinggi, jadi saran tertinggi yang dipakai.</p>` : ""}</div>` : ""; };
const selInput = (w, k, s) => `<input class="mrh-in ${s.ubah ? "is-ubah" : ""}" inputmode="numeric" data-ribuan-live data-mrh-h="${e(w.kode)}|${k}" value="${fmt(s.harga)}" title="Biaya ${rp(s.b.cost)}${s.ubah ? " · harga diubah manual" : ""}" aria-label="Harga ${e(NAMA[k])} ke ${e(w.nama)}">`;
const kotakRute = (a, w, c) => { const J = c[w.kode], via = J && J.penyeberangan && J.penyeberangan.length ? ` · via ${J.penyeberangan.map((id) => { const f = H.kapal.find((x) => x.id === id); return f ? `${f.asal}–${f.tujuan}` : id; }).join(", ")}` : ""; return `<b>${e(w.nama)}</b><small>${e(w.provinsi)}${e(via)}${adaJ(J) && (J.sumber === "estimasi" || J.tolPerkiraan) ? ` <span class="mr-tag mrh-perk">perkiraan</span>` : ""}</small>`; };
const ringkasan = (a, idx, B) => {
  let mg = [], est = 0;
  B.forEach((w) => H.kol.forEach((k) => { const s = sel(a, idx, w, k); if (!s) return; if (s.margin === null) est++; else mg.push(s.margin); }));
  return { n: B.length, mg: mg.length ? Math.round(mg.reduce((x, y) => x + y, 0) / mg.length * 100) + "%" : "—", est };
};
export function htmlHarga(hp) {
  if (H.muat === "belum") setTimeout(muatHarga, 0);
  const s = status(); if (s) return s;
  const L = daftarAsal(); if (!L.length) return kosongAsal();
  const a = asalAktif(), idx = indeksUJ(a), c = cacheAsal(a.id), B = barisFilter(), tamp = B.slice(0, H.batas), R = ringkasan(a, idx, tamp);
  setTimeout(() => { ambilJarak(); sinkronJual(); }, 0);
  const nPilih = H.pilih.size;
  const lebih = B.length > tamp.length ? `<button type="button" class="mr-btn mrh-lebih" data-aksi="uj-h-lebih" data-v="harga">Tampilkan ${Math.min(HALAMAN, B.length - tamp.length)} rute lagi (${tamp.length} dari ${fmt(B.length)})</button>` : "";
  const kolom = `<div class="mrh-kol" role="group" aria-label="Kolom tipe unit">${KUNCI.map((k) => `<label class="mrh-kol__i"><input type="checkbox" data-mrh="kol" data-v="${k}" ${H.kol.includes(k) ? "checked" : ""}>${e(PENDEK[k])}</label>`).join("")}</div>`;
  const aksi = `<button type="button" class="mr-btn" data-aksi="uj-h-xls" ${tamp.length ? "" : "disabled"}>${ikon("download", 15)}Excel</button><button type="button" class="mr-btn" data-aksi="uj-h-pdf" ${tamp.length ? "" : "disabled"}>${ikon("download", 15)}PDF</button>`;
  const cari = `<label class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input data-mrh="cari" type="search" placeholder="Cari kab/kota…" value="${e(H.cari)}" autocomplete="off" aria-label="Cari kab/kota"></label>`;
  const sudah = (w) => adaJ(c[w.kode]);
  const tanpaData = (w) => (tanpaJ(c[w.kode]) ? `<span class="mr-sub">Jarak tidak tersedia</span>` : `<span class="mr-sub">Menghitung…</span>`);
  if (hp) {
    return `<div class="mrh-ring"><div><b>${R.n}</b><small>rute</small></div><div><b>${R.mg}</b><small>margin rata-rata</small></div><div><b>${R.est}</b><small>estimasi</small></div></div>
    <div class="mrh-zona-bar" role="group" aria-label="Zona tujuan">${zonaUrut().map(chipZona).join("")}</div>
    <div class="mrh-bar">${pilihAsal(a, L)}${cari}</div><div class="mrh-bar">${aksi}</div>${kolom}${galatAsal(a)}${progres()}
    ${tamp.length ? `<div class="mrh-kartu-l">${tamp.map((w) => `<section class="mrh-kartu ${H.pilih.has(w.kode) ? "is-pilih" : ""}"><label class="mrh-kartu__h"><input type="checkbox" data-mrh="pilih" data-v="${e(w.kode)}" ${H.pilih.has(w.kode) ? "checked" : ""} ${sudah(w) ? "" : "disabled"} aria-label="Pilih ${e(w.nama)}"><span class="mrh-kartu__n">${kotakRute(a, w, c)}</span>${sudah(w) ? `<em>${fmt(c[w.kode].jarakKm)} km</em>` : ""}</label>
      ${sudah(w) ? `<div class="mrh-kartu__g">${H.kol.map((k) => { const x = sel(a, idx, w, k); return x ? `<div class="mrh-hs"><span>${e(PENDEK[k])}</span>${selInput(w, k, x)}${lencanaMargin(x)}${lencanaSumber(w, k, x)}</div>` : ""; }).join("")}</div>${panelRek(a, idx, w)}` : tanpaData(w)}</section>`).join("")}</div>${lebih}` : `<div class="mr-kosong">${ikon("truk", 28)}<p>Tidak ada kab/kota yang cocok.</p></div>`}
    ${nPilih ? `<div class="mrh-lekat"><span>${nPilih} rute dipilih</span><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-h-qt">Buat quotation</button></div>` : ""}`;
  }
  return `<div class="mrh">
    <aside class="mrh__zona mr-kartu"><h4>Zona tujuan</h4>${zonaUrut().map(chipZona).join("")}${pilihAsal(a, L)}<h4>Kolom tipe unit</h4>${kolom}</aside>
    <div class="mrh__isi mr-kartu"><div class="mrh-bar">${cari}${aksi}${nPilih ? `<span class="mr-ruang"></span><b>${nPilih} rute dipilih</b><button type="button" class="mr-btn" data-aksi="uj-h-batal">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-h-qt">Buat quotation</button>` : ""}</div>${galatAsal(a)}${progres()}
    ${tamp.length ? `<div class="mrh-gulir"><table class="mr-table mrh-tbl"><thead><tr><th><input type="checkbox" data-mrh="semua" ${tamp.length && tamp.filter(sudah).every((w) => H.pilih.has(w.kode)) ? "checked" : ""} aria-label="Pilih semua rute"></th><th>Rute</th><th class="ujm-r">Jarak darat</th>${H.kol.map((k) => `<th class="ujm-r">${e(PENDEK[k])}</th>`).join("")}</tr></thead><tbody>
      ${tamp.map((w) => `<tr><td><input type="checkbox" data-mrh="pilih" data-v="${e(w.kode)}" ${H.pilih.has(w.kode) ? "checked" : ""} ${sudah(w) ? "" : "disabled"} aria-label="Pilih ${e(w.nama)}"></td><td class="mrh-rute">${e(a.nama)} → ${kotakRute(a, w, c)}</td>${sudah(w) ? `<td class="ujm-r">${fmt(c[w.kode].jarakKm)} km</td>${H.kol.map((k) => { const x = sel(a, idx, w, k); return `<td class="ujm-r">${x ? selInput(w, k, x) + lencanaMargin(x) + lencanaSumber(w, k, x) : ""}</td>`; }).join("")}` : `<td colspan="${H.kol.length + 1}">${tanpaData(w)}</td>`}</tr>${H.rekBuka && H.rekBuka.startsWith(w.kode + "|") && sudah(w) ? `<tr class="mrh-rkrow"><td colspan="${H.kol.length + 3}">${panelRek(a, idx, w)}</td></tr>` : ""}`).join("")}</tbody></table></div>${lebih}
    <p class="mr-sub ujm-meta">Rp per trip pulang-pergi. Persen = margin terhadap uang jalan tersimpan; estimasi = belum ada uang jalan untuk rute dan tipe unit ini.</p>` : `<div class="mr-kosong">${ikon("truk", 28)}<p>Tidak ada kab/kota yang cocok.</p></div>`}</div></div>`;
}

// ---------- simpan harga manual ----------
const namaAkun = () => X.S.namaOleh(X.S.user.email, X.S.user.displayName);
async function simpanHarga(w, k, teks) {
  const a = asalAktif(), id = ovId(a.id, w.kode, k), v = angkaRp(teks), ada = H.ov[id];
  try {
    if (!v) {
      if (!ada) return X.render();
      if (!X.S.master) { toast("Hanya master yang bisa mengembalikan harga ke otomatis.", "bahaya"); return X.render(); }
      await DB.simpanBiayaMR({ dok: { kol: "mr_harga", id, hapus: true } }, { oleh: X.S.user.email, nama: namaAkun() }); delete H.ov[id]; toast("<b>Harga kembali otomatis.</b>");
    } else {
      const s = sel(a, indeksUJ(a), w, k); if (s && !s.ubah && (v === s.b.saran || v === s.harga)) return X.render();
      const data = { asalId: a.id, asalNama: a.nama, kode: w.kode, kota: w.nama, armada: k, harga: v, diubahOleh: namaAkun(), diubahPada: new Date().toISOString() };
      await DB.simpanBiayaMR({ dok: { kol: "mr_harga", id, data } }, { oleh: X.S.user.email, nama: namaAkun() }); H.ov[id] = { id, ...data }; const t2 = sel(a, indeksUJ(a), w, k); toast(t2 && t2.rek && t2.rek.jual > v ? `<b>Harga manual tersimpan.</b><br>Saran tertinggi (${e(t2.rek.win.n)}) ${rp(t2.rek.jual)} yang dipakai.` : "<b>Harga tersimpan.</b>");
    }
  } catch (err) { toast(`<b>GAGAL menyimpan harga.</b><br>${e(err.message || err)}`, "bahaya"); }
  X.render(); sinkronJual();
}

// ---------- Excel dan PDF ----------
async function dataEkspor() {
  const a = asalAktif(); await ambilJarak(true); const idx = indeksUJ(a), c = cacheAsal(a.id);
  const B = barisFilter().filter((w) => adaJ(c[w.kode])); // rute tanpa jarak (gagal/tanpa lintasan) tidak ikut Excel/PDF
  return { a, B, tidak: barisFilter().length - B.length, isi: (w, k) => (sel(a, idx, w, k) || {}).harga || 0 };
}
const tglIso = () => new Date().toISOString().slice(0, 10);
async function unduhExcel() {
  try {
    if (!window.XLSX) throw new Error("Pustaka Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.");
    const { a, B, tidak, isi } = await dataEkspor(), c = cacheAsal(a.id); if (!B.length) return toast("Belum ada rute dengan jarak untuk diunduh.", "bahaya");
    const baris = B.map((w) => ({ Zona: w.zona, "Kab/Kota": w.nama, Provinsi: w.provinsi, "Jarak darat (km)": Math.round(c[w.kode].jarakKm), ...Object.fromEntries(H.kol.map((k) => [NAMA[k], isi(w, k)])) }));
    const X_ = window.XLSX, ws = X_.utils.json_to_sheet(baris), wb = X_.utils.book_new(); ws["!cols"] = [{ wch: 20 }, { wch: 28 }, { wch: 22 }, { wch: 14 }, ...H.kol.map(() => ({ wch: 16 }))];
    X_.utils.book_append_sheet(wb, ws, "Daftar Harga"); X_.writeFile(wb, `daftar-harga-trucking_${slug(a.nama)}_${tglIso()}.xlsx`);
    toast(`<b>Excel diunduh.</b> ${B.length} rute${tidak ? `, ${tidak} rute tanpa jarak dilewati` : ""}.`);
  } catch (err) { toast(`<b>Excel gagal dibuat.</b><br>${e(err.message || err)}`, "bahaya"); }
}
const NAVY = [10, 61, 102], ORANYE = [247, 148, 29], ABU = [91, 101, 115], GARIS = [220, 229, 239];
async function unduhPdf() {
  try {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error("Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang halaman.");
    const { a, B, tidak, isi } = await dataEkspor(), c = cacheAsal(a.id); if (!B.length) return toast("Belum ada rute dengan jarak untuk diunduh.", "bahaya");
    const doc = new J({ orientation: "landscape", unit: "mm", format: "a4" }), W = doc.internal.pageSize.getWidth(), T = doc.internal.pageSize.getHeight(), K = kop(), tt = penandatangan(), d = new Date(), sd = new Date(d.getTime() + 30 * 864e5);
    const nomor = `ISL/DH/${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
    try { if (window.__ISL_LOGO) doc.addImage(window.__ISL_LOGO, "PNG", 14, 8, 30, 14); } catch (err) { /* tanpa logo */ }
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...NAVY); doc.text("PT INDO SUKSES LOGISTIK", 50, 13);
    doc.setFont("helvetica", "italic"); doc.setFontSize(8.5); doc.setTextColor(...ORANYE); doc.text(K.tagline || "", 50, 18);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...ABU); doc.text(K.alamat || "", 50, 22.5); doc.text([K.telp, K.email].filter(Boolean).join("   "), 50, 26.5);
    doc.setDrawColor(...ORANYE); doc.setLineWidth(0.6); doc.line(14, 31, W - 14, 31);
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(...NAVY); doc.text("DAFTAR HARGA TRUCKING", 14, 41);
    doc.setFontSize(8.5); doc.setTextColor(...ORANYE); doc.text(`PRICE LIST · PER TRIP · ASAL ${String(a.nama).toUpperCase()}`, 14, 46);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...ABU); doc.text(`${nomor} · berlaku s/d ${tgl(sd.toISOString().slice(0, 10))}`, W - 14, 44, { align: "right" });
    const body = [], zs = [...new Set(B.map((w) => w.zona))].sort((x, y) => zonaUrut().indexOf(x) - zonaUrut().indexOf(y));
    zs.forEach((z) => { body.push([{ content: z.toUpperCase(), colSpan: 3 + H.kol.length, styles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", halign: "left" } }]); B.filter((w) => w.zona === z).forEach((w) => body.push([{ content: w.nama, styles: { fontStyle: "bold" } }, w.provinsi, `${fmt(c[w.kode].jarakKm)} km`, ...H.kol.map((k) => rp(isi(w, k)))])); });
    doc.autoTable({ startY: 50, head: [["TUJUAN", "PROVINSI / ZONA", "JARAK DARAT", ...H.kol.map((k) => NAMA[k].toUpperCase())]], body, theme: "plain", margin: { left: 14, right: 14, bottom: 20 }, styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, lineColor: GARIS, lineWidth: { bottom: 0.2 }, textColor: [26, 26, 26] },
      headStyles: { textColor: ABU, fontStyle: "bold", fontSize: 7.5 }, columnStyles: Object.fromEntries([2, ...H.kol.map((_, i) => i + 3)].map((i) => [i, { halign: "right" }])), didParseCell: (h) => { if (h.section === "head" && h.column.index >= 2) h.cell.styles.halign = "right"; } });
    const y = doc.lastAutoTable.finalY + 6; doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU);
    doc.text(`Harga per trip, belum PPN. Rute antar pulau termasuk penyeberangan. ${[tt.nama, tt.jabatan].filter(Boolean).join(" · ")}`, 14, y > T - 18 ? T - 18 : y);
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFillColor(...NAVY); doc.rect(0, T - 9, W, 9, "F"); doc.setFontSize(7.5); doc.setTextColor(255, 255, 255); doc.text(K.web || "www.indosukseslogistik.com", 14, T - 3.5); doc.text(`Halaman ${i} / ${n}`, W - 14, T - 3.5, { align: "right" }); }
    doc.save(`daftar-harga-trucking_${slug(a.nama)}_${tglIso()}.pdf`);
    toast(`<b>PDF diunduh.</b> ${B.length} rute${tidak ? `, ${tidak} rute tanpa jarak dilewati` : ""}.`);
  } catch (err) { toast(`<b>PDF gagal dibuat.</b><br>${e(err.message || err)}`, "bahaya"); }
}

// ---------- Buat quotation ----------
function bukaQuotation() {
  const a = asalAktif(), idx = indeksUJ(a), c = cacheAsal(a.id), W = H.wil.filter((w) => H.pilih.has(w.kode) && adaJ(c[w.kode]));
  const cust = ((window.__islCU && window.__islCU.S.customers) || []).filter((x) => x.status !== "nonaktif").sort((x, y) => String(x.nama).localeCompare(String(y.nama), "id"));
  if (!W.length) return toast("Pilih rute yang sudah punya jarak.", "bahaya");
  if (!cust.length) return toast("Belum ada customer. Tambahkan customer dulu di halaman Customer.", "bahaya");
  const trl = H.kol.filter((k) => k === "te" || k === "tt"), dst = H.kol.filter((k) => KELAS_DST[k]);
  const blok = (judul, ks, ket) => (ks.length ? `<div class="mrh-qt"><b>${judul}</b> · ${ks.map((k) => NAMA[k]).join(", ")}<small>${W.length} rute × ${ks.length} tipe unit = ${W.length * ks.length} harga · ${ket}</small></div>` : "");
  const p = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Buat quotation dari ${W.length} rute</h2><p class="mr-sub">Harga yang sudah kamu sesuaikan ikut terbawa. Hasilnya draf, bisa diubah di Quotation.</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi"><label class="mr-f"><span>Customer</span><div class="ujm-in"><select id="mrh-cust" aria-label="Customer">${cust.map((x) => `<option value="${e(x.id)}">${e(x.nama)}</option>`).join("")}</select></div></label>
    <p class="mr-sub">Dibagi per lini sesuai tipe unit yang tampil:</p>${blok("Trucking Trailer", trl, "Trailer Engkel = kolom 20 ft, Trailer Tronton = kolom 40 ft")}${blok("Trucking Distribusi", dst, "tipe body Box Dry, kelas Blind Van sampai Tronton")}</div>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="mrh-lanjut">Lanjut ke Quotation</button></footer>`);
  $("#mrh-lanjut", p).onclick = () => {
    const paket = [], harga = (w, k) => (sel(a, idx, w, k) || {}).harga || 0;
    if (trl.length) { const rows = W.map((w) => ({ rute: `${a.nama} – ${w.nama}`, h20: harga(w, "te") || "", h40: harga(w, "tt") || "" })).filter((r) => r.h20 || r.h40); if (rows.length) paket.push({ lini: "trucking_trailer", rows }); }
    if (dst.length) { const rows = W.map((w) => ({ asal: a.nama, tujuan: w.nama, h: Object.fromEntries(dst.map((k) => [KELAS_DST[k], harga(w, k)]).filter(([, v]) => v)) })).filter((r) => Object.keys(r.h).length); if (rows.length) paket.push({ lini: "distribusi_kecil", rows }); }
    if (!paket.length) return toast("Tidak ada harga untuk dibawa. Aktifkan kolom tipe unit lalu coba lagi.", "bahaya");
    const t = { jenis: "mr-harga", customerId: $("#mrh-cust", p).value, paket }; tutupLayer(); H.pilih = new Set();
    try { sessionStorage.setItem("islhub-buka", JSON.stringify(t)); } catch (err) { /* abaikan */ }
    location.hash = "#quotation"; setTimeout(() => { if (window.__islBuka) { try { sessionStorage.removeItem("islhub-buka"); } catch (err) { /* abaikan */ } window.__islBuka(t); } }, 150);
  };
}

// ---------- pemasangan dan aksi ----------
export function pasangHarga(konteks) {
  X = konteks.X; G = konteks;
  if (pasangHarga.sudah) return; pasangHarga.sudah = true;
  document.addEventListener("input", (ev) => { const t = ev.target; if (t.dataset && t.dataset.mrh === "cari") { H.cari = t.value; H.batas = H.batasMx = HALAMAN; X.render(); } });
  document.addEventListener("change", (ev) => {
    const t = ev.target, m = t.dataset && t.dataset.mrh;
    if (t.dataset && t.dataset.mrhH) { const [kode, k] = t.dataset.mrhH.split("|"), w = H.wil.find((x) => x.kode === kode); if (w) setTimeout(() => simpanHarga(w, k, t.value), 0); return; } // ditunda: render saat blur memutus input yang sedang fokus
    if (!m) return;
    if (m === "asal") { H.asal = t.value; H.pilih = new Set(); H.batas = H.batasMx = HALAMAN; }
    else if (m === "zona") { H.zona = t.checked ? [...H.zona, t.dataset.v] : H.zona.filter((z) => z !== t.dataset.v); H.batas = H.batasMx = HALAMAN; }
    else if (m === "kol") { const baru = t.checked ? KUNCI.filter((k) => H.kol.includes(k) || k === t.dataset.v) : H.kol.filter((k) => k !== t.dataset.v); H.kol = baru.length ? baru : H.kol; }
    else if (m === "pilih") { t.checked ? H.pilih.add(t.dataset.v) : H.pilih.delete(t.dataset.v); }
    else if (m === "semua") { barisFilter().slice(0, H.batas).filter((w) => adaJ(cacheAsal(asalAktif().id)[w.kode])).forEach((w) => (t.checked ? H.pilih.add(w.kode) : H.pilih.delete(w.kode))); }
    setTimeout(() => X.render(), 0);
  });
}
export function aksiHarga(a, el) {
  const v = el.dataset.v;
  if (a === "uj-h-mx") { H.mx = v; try { localStorage.setItem("isl-mr-mx", v); } catch (err) { /* abaikan */ } X.render(); }
  else if (a === "uj-h-rek") { H.rekBuka = H.rekBuka === v ? null : v; X.render(); }
  else if (a === "uj-h-muat") { muatJanji = null; muatHarga(true); X.render(); }
  else if (a === "uj-h-lebih") { if (v === "mx") H.batasMx += HALAMAN; else H.batas += HALAMAN; X.render(); }
  else if (a === "uj-h-ulang") { const as = asalAktif(); if (as) { delete H.gagal[as.id]; const c = cacheAsal(as.id); barisFilter().slice(0, Math.max(H.batas, H.batasMx)).forEach((w) => delete c[w.kode]); simpanCache(as.id, c); } X.render(); }
  else if (a === "uj-h-batal") { H.pilih = new Set(); X.render(); }
  else if (a === "uj-h-xls") unduhExcel();
  else if (a === "uj-h-pdf") unduhPdf();
  else if (a === "uj-h-qt") bukaQuotation();
}
