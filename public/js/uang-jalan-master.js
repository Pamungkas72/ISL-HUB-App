// Tab "Uang Jalan" di Master Rate: sub-tab Master (daftar rute x armada x kode project + formulir) dan Kalkulator (uang-jalan-kalkulator.js).
// Desktop: formulir bergulir bagian bernomor (F1). HP: komponen ditambah lewat chip + pratinjau slip (F3). Hitungan: uang-jalan-hitung.js.
// Tiap baris otomatis tercatat di tab Tarif (vendor Internal, lini Uang Jalan). Koleksi: uj_master, uj_riwayat, uj_pengaturan/umum (db-firebase.js).
import { ikon } from "./ikon.js";
import { hariIni } from "./daily-job-hitung.js";
import { e, $, $$, tgl, toast, bukaLayer, tutupLayer, konfirmasi } from "./ui.js";
import { buatKunci, slug } from "./kunci.js";
import { bacaFile, buatRencanaAuto, unduhTemplateRute, eksporMatriks } from "./uang-jalan-impor.js";
import { ARMADA, GRUP_BARU, KONTAINER, OPSIONAL, SOLAR_AWAL, BULAT_AWAL, adaTrailer, armadaDari, rp, angkaRp, desimal, rasioAwal, kunciUJ, namaRute, hitung, rincianSingkat, normKode, kodeTampil, namaKontainer, JENIS, TAMBAHAN_IMPOR, jenisDari, namaTambahan, hitungGrid, pecahRute, templateDariBaris, golArmada, faktorGol } from "./uang-jalan-hitung.js";
import { pasangBiaya, htmlBiaya, aksiBiaya } from "./master-rute-biaya.js";
import { pasangHarga, htmlHarga as htmlDaftarHarga, htmlMatriks, mxAktif, tombolMx, aksiHarga } from "./master-rute-harga.js";
import { pasangTV, muatTV, htmlTV, aksiTV, bukaCek, jumlahCekTV } from "./master-rute-vendor.js";
import { pasangKalk, htmlKalk, htmlKalkHP, aksiKalk, bukaDiKalk } from "./uang-jalan-kalkulator.js";

const U = { muat: "belum", pesan: "", master: [], proyek: [], sub: "master", menu: false, peng: { solar: SOLAR_AWAL, bulat: BULAT_AWAL, rasio: {}, golongan: {}, faktorGol: {}, riwayatSolar: [], insentifArmada: {}, komponen: [], dicekSolar: "", dicekKapal: "" }, f: { cari: "", kode: "semua", grup: "semua", jenis: "semua" } };
let X = null, F = null, panelAktif = null; // X = konteks master-rate.js { S, DB, HP, render }; F = isian formulir yang sedang terbuka
const fmt = (n) => Math.round(n || 0).toLocaleString("id-ID");
const ribu = (v) => (angkaRp(v) ? fmt(angkaRp(v)) : "");
const kunciTarif = (r) => buatKunci("uang_jalan", "internal", null, slug(r.rute), { armada: r.armadaNama, ...(kodeTampil(r.kodeProject) !== "UMUM" ? { project: kodeTampil(r.kodeProject) } : {}) }, "per_trip", null);
const grupDari = (r) => (armadaDari(r.armada) || {}).grup || r.grup;
const daftarArmada = () => ARMADA.filter((a) => !a.lama || U.master.some((r) => r.armada === a.k));
const tplDari = (kode) => U.proyek.find((t) => normKode(t.kode || t.id) === normKode(kode)) || null;
const kodeAda = () => [...new Set([...U.proyek.map((t) => normKode(t.kode || t.id)), ...U.master.map((r) => kodeTampil(r.kodeProject))])].filter((k) => k && k !== "UMUM").sort();

// tautan notifikasi "#master-rate/tarif-vendor": langsung ke Master Rute > Tarif vendor > Perlu cek (master/admin)
// hashchange (dipasang di pasangUJ) membuka ulang tautan notifikasi saat halaman sudah terbuka
function bukaDariHash() {
  if (!X.S.kelola || !/^#master-rate\/tarif-vendor/.test(location.hash)) return false;
  X.S.tab = "uj"; U.sub = "vendor"; bukaCek(); setTimeout(() => muatUJ(), 0); return true;
}
// pilihan sub-halaman diingat per perangkat (hanya dari menu, bukan dari tombol Hitung atau tautan)
const SUB_OK = ["master", "vendor", "harga", "kalkulator", "biaya"];
const bacaSub = () => { try { const v = localStorage.getItem("isl-mr-sub"); return SUB_OK.includes(v) ? v : "master"; } catch (err) { return "master"; } };
const simpanSub = (v) => { try { localStorage.setItem("isl-mr-sub", v); } catch (err) { /* abaikan */ } };
let terpasang = false;
export function pasangUJ(konteks) {
  X = konteks; U.sub = bacaSub(); pasangHarga({ X, U: () => U }); pasangBiaya({ X, U: () => U, setPeng: (p) => { U.peng = p; }, setSub: (v) => { U.sub = v; } }); pasangTV({ X }); bukaDariHash(); if (!pasangUJ.hash) { pasangUJ.hash = true; window.addEventListener("hashchange", () => { if (bukaDariHash()) X.render(); }); } pasangKalk({ X, U: () => U, tambah: tambahkanKeMaster, simpanTpl, tplDari, tutupMenu: () => { U.menu = false; } }); if (terpasang) return; terpasang = true; // dipanggil tiap halaman dibuka; pendengar cukup sekali
  document.addEventListener("input", (ev) => { if (ev.target.id === "uj-cari" || ev.target.id === "uj-cari-bar") { U.f.cari = ev.target.value; X.render(); } });
  document.addEventListener("change", (ev) => { if (ev.target.id === "uj-f-kode") { U.f.kode = ev.target.value; X.S.fBuka = true; X.render(); } });
}
export async function muatUJ(paksa = false) {
  if (!X || !X.S.kelola || (!paksa && U.muat !== "belum")) return;
  U.muat = "memuat"; X.render();
  try {
    const d = await X.DB.muatUangJalan();
    U.master = d.master.map((r) => ({ ...r, id: r.id })); U.proyek = d.proyek || []; const p = d.peng || {};
    U.peng = { solar: angkaRp(p.solar) || SOLAR_AWAL, bulat: p.bulat === undefined || p.bulat === null ? BULAT_AWAL : angkaRp(p.bulat), rasio: p.rasio || {}, golongan: p.golongan || {}, faktorGol: p.faktorGol || {}, riwayatSolar: Array.isArray(p.riwayatSolar) ? p.riwayatSolar : [], insentifArmada: p.insentifArmada || {}, komponen: Array.isArray(p.komponen) ? p.komponen : [], dicekSolar: p.dicekSolar || "", dicekKapal: p.dicekKapal || "" };
    U.muat = "siap"; muatTV(); // jumlah "perlu cek" untuk menu
  } catch (err) { U.muat = "gagal"; U.pesan = err.message || String(err); }
  X.render();
}

// ---------- daftar: matriks rute x armada (satu baris per kode project + rute, kolom per armada) ----------
const grupOk = (g) => U.f.grup === "semua" || (U.f.grup === "kecil") === (g === "Mobil kecil");
function tampil() {
  const q = U.f.cari.trim().toLowerCase();
  return U.master.filter((r) => grupOk(grupDari(r)) && (U.f.kode === "semua" || kodeTampil(r.kodeProject) === U.f.kode) && (U.f.jenis === "semua" || jenisDari(r) === U.f.jenis) && (!q || `${r.rute} ${kodeTampil(r.kodeProject)}`.toLowerCase().includes(q)));
}
const kolomArmada = () => ARMADA.filter((a) => (!a.lama || U.master.some((r) => r.armada === a.k)) && grupOk(a.grup));
const namaKol = (a) => (a.k === "bv" ? "Blind Van" : a.nama);
function barisMatriks() {
  const m = new Map();
  tampil().forEach((r) => { const kode = kodeTampil(r.kodeProject), k = `${kode}|${r.rute}|${r.kontainer || ""}`; if (!m.has(k)) m.set(k, { kode, rute: r.rute, kont: r.kontainer || "", jarak: 0, sel: {} }); const g = m.get(k); g.sel[r.armada] = r; g.jarak = g.jarak || r.jarak; });
  return [...m.values()].sort((a, b) => String(a.rute).localeCompare(String(b.rute), "id") || a.kode.localeCompare(b.kode) || a.kont.localeCompare(b.kont));
}
const hasilBaris = (r) => hitung({ ...r, opsi: r.opsi, manual: r.manual });
const lencanaJenis = (r) => { const n = namaTambahan(r); return jenisDari(r) === "murni" ? '<span class="ujm-tag ujm-tag--j">Murni</span>' : `<span class="ujm-tag ujm-tag--a">${n.length ? "+ " + e(n.join(", ")) : "Additional"}</span>`; };
const tagJenis = (r) => (jenisDari(r) === "murni" ? '<span class="ujm-tag ujm-tag--j">Murni</span>' : '<span class="ujm-tag ujm-tag--a">+Add</span>');
const sel = (r) => `<button type="button" class="ujm-sel" data-aksi="uj-buka" data-k="${e(r.id)}" aria-label="Rincian ${e(r.armadaNama)}, ${rp(r.total)}"><b>${rp(r.total)}</b>${tagJenis(r)}</button>`;
const plus = (g, a, teks = "+") => `<button type="button" class="ujm-plus" data-aksi="uj-baru" data-kode="${e(g.kode)}" data-rute="${e(g.rute)}" data-a="${a.k}" data-kont="${e(g.kont)}" data-jarak="${e(g.jarak || "")}" aria-label="Hitung ${e(a.nama)} untuk ${e(g.rute)}">${teks}</button>`;
const infoRute = (g) => `${g.jarak ? `${e(g.jarak)} km PP` : "Jarak –"}${g.kont ? ` · ${e(namaKontainer(g.kont))}` : ""}`;
const kosong = () => `<div class="mr-kosong">${ikon("truk", 28)}<p>${U.master.length ? "Tidak ada uang jalan yang cocok dengan filter." : "Belum ada uang jalan. Hitung rute pertama, hasilnya tersimpan di sini dan di tab Tarif."}</p>${X.S.kelola && !U.master.length ? `<button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-tambah">${ikon("plus", 16)}Tambah uang jalan</button>` : ""}</div>`;
function status() {
  if (U.muat === "memuat" || U.muat === "belum") return `<div class="mr-kosong">${ikon("riwayat", 28)}<p>Memuat uang jalan…</p></div>`;
  if (U.muat === "gagal") return `<div class="mr-banner mr-banner--bahaya">${ikon("peringatan")}<div><strong>Uang jalan gagal dimuat.</strong> ${e(U.pesan)}<br><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-muat">Coba lagi</button></div></div>`;
  return "";
}
const infoTarif = () => (U.master.length ? `<p class="mr-hint ujm-info">${ikon("truk", 14)}<span><b>${fmt(U.master.length)} baris tarif</b> otomatis tercatat di tab Tarif · vendor Internal · lini Uang Jalan. Ubah angkanya di sini.</span></p>` : "");
// menu halaman Master Rute: desktop = kartu kiri, HP = tombol pilihan + lembar bawah (kelompok sama)
const namaSub = { master: "Uang jalan", vendor: "Tarif vendor", harga: "Daftar harga", kalkulator: "Kalkulator", biaya: "Pengaturan biaya" };
const grupMenu = () => [["Sering dipakai", ["master", "vendor"]], ["Lainnya", ["harga", "kalkulator", ...(X.S.kelola ? ["biaya"] : [])]]];
const cekSub = (v, hp) => (v === "master" ? `${fmt(U.master.length)}${hp ? " rute" : ""}` : v === "vendor" && jumlahCekTV() ? `${fmt(jumlahCekTV())}${hp ? " perlu cek" : " cek"}` : "");
const itemMenu = (v, hp) => { const k = cekSub(v, hp), on = U.sub === v; return `<button type="button" ${hp ? "" : 'role="tab"'} aria-${hp ? "pressed" : "selected"}="${on}" class="${hp ? "mr-sheet__p" : "mrl__m"} ${on ? (hp ? "is-on" : "is-aktif") : ""}" data-aksi="uj-sub" data-v="${v}" data-ingat="1"${hp ? ' data-tutup="1"' : ""}><span>${namaSub[v]}</span>${k ? `<em class="${v === "vendor" ? "is-warn" : ""}">${k}</em>` : ""}${hp && on ? ikon("cek", 16) : ""}</button>`; };
const menuDesk = () => `<nav class="mrl__menu" role="tablist" aria-label="Master Rute">${grupMenu().map(([j, L]) => `<h4>${j}</h4>${L.map((v) => itemMenu(v, false)).join("")}`).join("")}</nav>`;
export const pilihHP = () => { if (status()) return ""; const k = cekSub(U.sub, false), n = U.sub === "master" ? fmt(U.master.length) : "";
  return `<div class="mrl-hp"><button type="button" class="mrl-pil" data-aksi="m-pilih-uj" aria-haspopup="dialog"><b>${namaSub[U.sub]}</b>${n ? `<span>· ${n}</span>` : k ? `<span class="is-warn">· ${k}</span>` : ""}${ikon("turun", 16)}</button>${U.sub === "master" ? `<button type="button" class="mr-m-ib" data-aksi="m-menu" aria-label="Menu lain">${ikon("titik", 19)}</button>` : ""}</div>`; };
export const sheetPilihUJ = () => ({ judul: "Master Rute", isi: grupMenu().map(([j, L]) => `<h4 class="mr-m-sh">${j}</h4>${L.map((v) => itemMenu(v, true)).join("")}`).join("") });
export const subUJ = () => U.sub;
// Daftar harga dibangun modul lain: isi hookDaftarHarga.html = (hp) => string, atau dengarkan peristiwa "mr:daftar-harga" (detail: { el, hp, master, peng, X }) lalu pasang ke #mr-daftar-harga.
export const hookDaftarHarga = { html: null };
(window.ISLMasterRute = window.ISLMasterRute || {}).hookDaftarHarga = hookDaftarHarga;
const htmlHarga = (hp) => `<div id="mr-daftar-harga">${htmlDaftarHarga(hp)}</div>`; // modul: master-rute-harga.js
export const cariDesk = () => "";

// filter: project, grup armada, jenis tarif
const GRUP_F = [["semua", "Semua"], ["kecil", "Mobil kecil"], ["besar", "Mobil besar"]], JENIS_F = [["semua", "Semua"], ...JENIS.map((j) => [j.k, j.n])];
const nmF = (L, v) => (L.find((x) => x[0] === v) || [])[1];
const chipUJ = () => [...(U.f.kode !== "semua" ? [["kode", "Project " + U.f.kode]] : []), ...(U.f.grup !== "semua" ? [["grup", nmF(GRUP_F, U.f.grup)]] : []), ...(U.f.jenis !== "semua" ? [["jenis", nmF(JENIS_F, U.f.jenis)]] : [])];
const kodeOpsi = () => kodeAda().concat(U.master.some((r) => kodeTampil(r.kodeProject) === "UMUM") ? ["UMUM"] : []);
export function ujFilter(k, v) { U.f[k] = v; }
export function ujReset() { U.f = { ...U.f, kode: "semua", grup: "semua", jenis: "semua", cari: "" }; }
const chipBar = () => { const c = chipUJ(); return c.length ? `<div class="mr-chips-bar" role="group" aria-label="Filter aktif">${c.map(([k, t]) => `<button type="button" class="mr-chip is-aktif" data-aksi="uj-chip" data-v="${k}" aria-label="Hapus filter ${e(t)}">${e(t)} <span aria-hidden="true">✕</span></button>`).join("")}</div>` : ""; };
const segF = (L, k, aktif) => L.map(([v, t]) => `<button type="button" class="mr-btn ${aktif === v ? "is-aktif" : ""}" data-aksi="uj-filter" data-g="${k}" data-v="${v}" aria-pressed="${aktif === v}">${t}</button>`).join("");

const normSub = () => { if (!SUB_OK.includes(U.sub) || (U.sub === "biaya" && !X.S.kelola)) U.sub = "master"; };
export function htmlUJ() {
  const s = status(); if (s) return s; normSub();
  const isi = U.sub === "kalkulator" ? htmlKalk() : U.sub === "harga" ? htmlHarga(false) : U.sub === "biaya" ? htmlBiaya() : U.sub === "vendor" ? htmlTV(false) : htmlMaster();
  return `<div class="mrl">${menuDesk()}<div class="mrl__isi">${isi}</div></div>`;
}
const alatLain = () => `<details class="mr-alat mr-alat--menu">
      <summary class="mr-bar__ib" aria-label="Alat lain" data-tip="Alat lain">${ikon("titik", 18)}</summary>
      <div class="mr-alat__isi">${X.S.kelola ? `<button type="button" class="mr-btn" data-aksi="uj-impor">${ikon("upload", 16)}Impor Excel</button><button type="button" class="mr-btn" data-aksi="uj-templat">${ikon("download", 16)}Unduh template</button>` : ""}<button type="button" class="mr-btn" data-aksi="uj-ekspor" ${U.master.length ? "" : "disabled"}>${ikon("download", 16)}Ekspor data</button><hr><button type="button" class="mr-btn" data-aksi="uj-peng">${ikon("koin", 16)}Pengaturan solar</button><button type="button" class="mr-btn" data-aksi="uj-peng-lain">${ikon("koin", 16)}Rasio, pembulatan, golongan tol</button>${X.S.kelola ? `<hr><button type="button" class="mr-btn" data-aksi="uj-tambah">${ikon("plus", 16)}Tambah lewat formulir</button>` : ""}</div>
    </details>`; // menu "Alat lain": dipakai tampilan Daftar dan Matriks
function htmlMaster() {
  const aksiBar = `${X.S.kelola ? `<button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-sub" data-v="kalkulator">${ikon("plus", 16)}Hitung uang jalan</button>` : ""}${tombolMx()}${alatLain()}`; // toolbar desktop: satu tombol Hitung, satu toggle
  if (mxAktif()) return htmlMatriks(false, aksiBar);
  const g = barisMatriks(), kol = kolomArmada(), n = chipUJ().length, kd = kodeOpsi(), head = [];
  kol.forEach((a) => { const t = a.lama ? "Lama" : a.grup, l = head[head.length - 1]; if (l && l.t === t) l.c++; else head.push({ t, c: 1 }); });
  const toolbar = `<div class="mr-toolbar mr-bar">
    <label class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input id="uj-cari" type="search" placeholder="Cari rute, kode project…" value="${e(U.f.cari)}" autocomplete="off"></label>
    <details class="mr-alat mr-alat--filter" id="mr-filter" ${X.S.fBuka ? "open" : ""}>
      <summary class="mr-btn" aria-label="Filter${n ? `, ${n} aktif` : ""}">${ikon("filter", 16)}Filter${n ? `<b class="mr-bar__n">${n}</b>` : ""}</summary>
      <div class="mr-alat__isi">
        <label class="mr-alat__lbl" for="uj-f-kode">Project</label><select id="uj-f-kode" class="mr-select" aria-label="Filter kode project"><option value="semua">Semua project</option>${kd.map((k) => `<option value="${e(k)}" ${U.f.kode === k ? "selected" : ""}>${e(k)}</option>`).join("")}</select>
        <div class="mr-alat__lbl">Grup armada</div><div class="mr-alat__dua ujm-dua3">${segF(GRUP_F, "grup", U.f.grup)}</div>
        <div class="mr-alat__lbl">Jenis tarif</div><div class="mr-alat__dua ujm-dua3">${segF(JENIS_F, "jenis", U.f.jenis)}</div>
      </div>
    </details>
    ${aksiBar}
  </div>${chipBar()}`;
  if (!g.length) return toolbar + kosong() + infoTarif();
  return `${toolbar}<div class="mr-kartu ujm-mx"><table class="mr-table ujm-mtx"><thead><tr><th class="ujm-k" rowspan="2">Kode project · Rute</th>${head.map((h) => `<th colspan="${h.c}" class="ujm-gh">${h.t}</th>`).join("")}</tr><tr>${kol.map((a) => `<th class="ujm-r">${e(namaKol(a))}</th>`).join("")}</tr></thead><tbody>
    ${g.map((b) => `<tr><td class="ujm-k"><span class="mr-tag ujm-kode">${e(b.kode)}</span><b>${e(b.rute)}</b><small>${infoRute(b)}</small></td>${kol.map((a) => `<td class="ujm-c">${b.sel[a.k] ? sel(b.sel[a.k]) : X.S.kelola ? plus(b, a) : ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="mr-sub ujm-meta">${fmt(g.length)} rute · ${fmt(tampil().length)} uang jalan · Rp per trip pulang-pergi</p>${infoTarif()}`;
}
export function htmlUJHP() {
  const s = status(); if (s) return s; normSub();
  return U.sub === "kalkulator" ? htmlKalkHP() : U.sub === "harga" ? htmlHarga(true) : U.sub === "biaya" ? htmlBiaya() : U.sub === "vendor" ? htmlTV(true) : htmlMasterHP();
}
function htmlMasterHP() {
  const g = barisMatriks(), kol = kolomArmada();
  return `${chipBar()}<div class="mr-m-meta"><span>${fmt(g.length)} rute · ${fmt(tampil().length)} uang jalan</span></div>
    ${g.length ? `<div class="ujm-kl">${g.map((b) => { const ada = kol.filter((a) => b.sel[a.k]), kos = kol.find((a) => !b.sel[a.k]); return `<section class="ujm-kt"><div class="ujm-kt__h"><span class="mr-tag ujm-kode">${e(b.kode)}</span><b>${e(b.rute)}</b><small>${infoRute(b)}</small></div>
      ${ada.map((a) => { const r = b.sel[a.k]; return `<button type="button" class="ujm-ar" data-aksi="uj-buka" data-k="${e(r.id)}" aria-label="Rincian ${e(r.armadaNama)}"><span>${e(namaKol(a))}</span><b>${rp(r.total)}</b>${tagJenis(r)}</button>`; }).join("")}
      ${X.S.kelola && kos ? plus(b, kos, "+ armada").replace('class="ujm-plus"', 'class="ujm-plus ujm-plus--hp"') : ""}</section>`; }).join("")}</div>${infoTarif()}` : kosong()}`;
}
export const cariHPUJ = () => { if (U.sub !== "master") return ""; const n = chipUJ().length; return `<div class="mr-m-cari"><label class="mr-cari mr-m-cari__in">${ikon("cari", 16)}<input id="uj-cari-bar" type="search" placeholder="Cari rute, kode project…" value="${e(U.f.cari)}" autocomplete="off" enterkeyhint="search"></label>
  <button type="button" class="mr-m-ib ${n ? "is-aktif" : ""}" data-aksi="m-filter" aria-label="Filter${n ? " (ada filter aktif)" : ""}">${ikon("filter", 19)}${n ? '<i class="mr-m-dot"></i>' : ""}</button></div>`; };
// isi sheet Filter (HP): dipasang master-rate.js; aksi m-ujf / m-freset ditangani di sana
export function sheetUJ() {
  const pil = (L, k, aktif) => L.map(([v, t]) => `<button type="button" class="mr-m-pil ${aktif === v ? "is-on" : ""}" data-aksi="m-ujf" data-g="${k}" data-v="${e(v)}" aria-pressed="${aktif === v}">${e(t)}</button>`).join("");
  const nB = barisMatriks().length;
  return { judul: "Filter uang jalan", sub: `Menampilkan ${fmt(nB)} rute · ${fmt(tampil().length)} dari ${fmt(U.master.length)} uang jalan`, isi: `<div class="mr-m-fs"><h4>Project</h4><div class="mr-m-pils">${pil([["semua", "Semua"], ...kodeOpsi().map((k) => [k, k])], "kode", U.f.kode)}</div></div>
    <div class="mr-m-fs"><h4>Grup armada</h4><div class="mr-m-pils">${pil(GRUP_F, "grup", U.f.grup)}</div></div><div class="mr-m-fs"><h4>Jenis tarif</h4><div class="mr-m-pils">${pil(JENIS_F, "jenis", U.f.jenis)}</div></div>
    <div class="mr-m-fs__aksi"><button type="button" class="mr-btn" data-aksi="m-freset">Hapus filter</button><button type="button" class="mr-btn mr-btn--utama" data-aksi="m-tutup">Tampilkan ${fmt(nB)} rute</button></div>` };
}
export const sheetMenuUJ = () => [...(X.S.kelola ? [["uj-impor", "upload", "Impor Excel", "Pratinjau dulu, disimpan setelah Anda konfirmasi", true], ["uj-templat", "download", "Unduh template", "Satu baris per rute, kolom per armada", true]] : []), ["uj-ekspor", "download", "Ekspor data", "Bentuk template, bisa diimpor ulang", !!U.master.length], ["uj-peng", "koin", "Pengaturan solar", `Solar ${rp(U.peng.solar)}/liter`, true], ["uj-peng-lain", "koin", "Rasio, pembulatan, golongan tol", "Rasio BBM per armada, pembulatan, golongan", true], ...(X.S.kelola ? [["uj-tambah", "plus", "Tambah lewat formulir", "Isi satu uang jalan secara manual", true]] : [])];

// ---------- rincian satu baris (klik baris di daftar) ----------
const SUMBER = { hitung: "Kalkulator / hitungan sistem", manual: "Angka manual", impor: "Impor Excel" };
function bukaRincian(r) {
  if (!r) return;
  const imp = r.rincian === false, h = hasilBaris(r), kode = kodeTampil(r.kodeProject), baris = (n, ket, v) => `<div class="ujm-b"><div class="ujm-b__l"><b>${e(n)}</b>${ket ? `<small>${e(ket)}</small>` : ""}</div><div class="ujm-b__v"><b>${v}</b></div></div>`;
  const bbmKet = h.liter ? `${fmt(desimal(r.jarak))} km ÷ ${String(r.rasio).replace(".", ",")} = ${(Math.round(h.liter * 10) / 10).toLocaleString("id-ID")} liter × ${rp(r.solar)}` : "";
  const ya = (k) => ((r.tambahan || {})[k] ? "Ya" : "Tidak");
  const isi = imp ? `<div class="mr-banner">${ikon("info")}<div>Hasil impor: hanya total per trip, tanpa rincian angka per komponen.</div></div>${baris("Total uang jalan", "", rp(r.total))}${jenisDari(r) === "murni" ? baris("Komponen", "Jenis Murni: BBM, tol, dan mel", "Murni") : TAMBAHAN_IMPOR.map(([k, n]) => baris(n, "Termasuk di total?", ya(k))).join("")}`
    : `${baris("BBM", bbmKet, rp(h.bbm))}${h.baris.filter((b) => b.k !== "bbm").map((b) => baris(b.n, "", rp(b.v))).join("")}${h.pembulatan ? baris("Pembulatan", "", `${h.pembulatan > 0 ? "+" : "−"}${fmt(Math.abs(h.pembulatan))}`) : ""}${baris("Total uang jalan", r.manual ? "Angka manual menimpa hitungan" : "", rp(r.total))}`;
  const p = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Rincian uang jalan</h2><p class="mr-sub">${e(kode)} · ${e(r.rute)} · ${e(r.armadaNama)}</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi"><div class="ujm-sec"><h5>Ringkasan</h5><div class="ujm-kv"><span>Kode project</span><b>${e(kode)}</b><span>Jenis tarif</span><b>${lencanaJenis(r)}</b><span>Armada</span><b>${e(r.armadaNama)}</b>${r.kontainer ? `<span>Kontainer</span><b>${e(namaKontainer(r.kontainer))}</b>` : ""}<span>Jarak PP</span><b>${r.jarak ? e(r.jarak) + " km" : "–"}</b><span>Sumber</span><b>${e(SUMBER[r.sumber] || SUMBER.hitung)}</b>${r.catatan ? `<span>Catatan</span><b>${e(r.catatan)}</b>` : ""}</div></div>
    <div class="ujm-sec"><h5>Komposisi</h5>${isi}</div><div class="ujm-sec"><h5>Riwayat perubahan</h5><div id="ujr-riw"><p class="mr-sub">Memuat riwayat…</p></div></div></div>
    <footer class="mr-panel__kaki">${imp ? `<button type="button" class="mr-btn" data-aksi="uj-ke-kalk" data-k="${e(r.id)}">${ikon("truk", 15)}Hitung rinci di kalkulator</button>` : ""}<button type="button" class="mr-btn" data-aksi="tutup-layer">Tutup</button><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-ubah" data-k="${e(r.id)}">Ubah</button></footer>`);
  X.DB.muatRiwayatUJ(r.id).then((d) => { const w = $("#ujr-riw", p); if (w) w.innerHTML = d.length ? d.map((x) => `<div class="ujm-hist"><span>${e(tgl(x.tanggal))} · ${e(X.S.namaOleh(x.diperbaruiOleh, x.diperbaruiOlehNama))}</span><b>${x.lamaTotal === null || x.lamaTotal === undefined ? "dibuat" : rp(x.lamaTotal) + " →"} ${rp(x.baruTotal)}</b></div>`).join("") : '<p class="mr-sub">Belum ada riwayat.</p>'; }).catch(() => { const w = $("#ujr-riw", p); if (w) w.innerHTML = '<p class="mr-sub">Riwayat belum bisa dimuat.</p>'; });
}

// ---------- formulir ----------
const rupiah = (k, v, label, extra = "") => `<div class="ujm-in ujm-in--rp"><em>Rp</em><input ${extra} data-ribuan-live inputmode="numeric" value="${e(ribu(v))}" placeholder="0" autocomplete="off" aria-label="${e(label)}"></div>`;
const hitungF = () => hitung({ jenis: F.jenis, jarak: F.jarak, rasio: F.rasio, solar: F.solar, bbmNominal: F.modeBbm === "nominal" ? F.bbmNominal : 0, tol: F.tol, mel: F.mel, digaji: F.digaji, bulat: U.peng.bulat,
  opsi: Object.fromEntries(OPSIONAL.map((c) => [c.k, F.aktif[c.k] ? F.opsi[c.k] : 0])), lain: F.lain, manual: F.pakaiManual ? F.manual : 0 });
const formDari = (r) => {
  const a = r ? armadaDari(r.armada) : null, o = (r && r.opsi) || {};
  return { jenis: r ? jenisDari(r) : "murni", asal: r ? r.id : "", kode: r ? kodeTampil(r.kodeProject) : "", kontainer: r ? r.kontainer || "" : "", pickup: r ? r.pickup : "", tujuan: r ? r.tujuan : "", jarak: r ? String(r.jarak || "").replace(".", ",") : "", armada: r ? r.armada : "cdd", digaji: r ? r.digaji !== false : true,
    rasio: r ? String(r.rasio || "").replace(".", ",") : String(rasioAwal("cdd", U.peng)).replace(".", ","), solar: r ? String(r.solar) : String(U.peng.solar), tol: r ? String(r.tol || "") : "", mel: r ? String(r.mel || "") : "",
    aktif: Object.fromEntries(OPSIONAL.map((c) => [c.k, angkaRp(o[c.k]) > 0])), opsi: Object.fromEntries(OPSIONAL.map((c) => [c.k, angkaRp(o[c.k]) > 0 ? String(o[c.k]) : ""])),
    lain: r ? (r.lain || []).map((c) => ({ nama: c.nama, v: String(c.v) })) : [], modeBbm: r && angkaRp(r.bbmNominal) > 0 ? "nominal" : "hitung", bbmNominal: r && r.bbmNominal ? String(r.bbmNominal) : "", pakaiManual: !!(r && r.manual), manual: r && r.manual ? String(r.manual) : "", catatan: r ? r.catatan || "" : "", hp: X.HP(), sudah: !!r };
};
const baris = (nama, ket, kanan, o = {}) => `<div class="ujm-b ${o.mati ? "is-mati" : ""}">${o.sw !== undefined ? `<button type="button" role="switch" aria-checked="${o.sw}" aria-label="${e(nama)}" class="ujm-sw ${o.sw ? "is-on" : ""}" ${o.mati ? "disabled" : ""} data-ujt="sw" data-v="${o.k}"></button>` : ""}<div class="ujm-b__l"><b>${e(nama)}</b>${ket ? `<small>${e(ket)}</small>` : ""}</div><div class="ujm-b__v">${kanan}</div>${o.x ? `<button type="button" class="mr-ikonbtn ujm-x" data-ujt="sw" data-v="${o.k}" aria-label="Hapus ${e(nama)}">${ikon("tutup", 15)}</button>` : ""}</div>`;
const bbmBaris = (h) => F.modeBbm === "nominal"
  ? `<div class="ujm-b"><div class="ujm-b__l"><b>BBM</b><small>Nominal langsung (mis. dari impor Excel)</small><button type="button" class="ujm-link" data-ujt="bbm-hitung">Hitung dari jarak</button></div><div class="ujm-b__v">${rupiah("bbm", F.bbmNominal, "BBM nominal", 'data-uj="bbmNominal"')}</div></div>`
  : `<div class="ujm-b"><div class="ujm-b__l"><b>BBM</b><small>${h.liter ? `${fmt(desimal(F.jarak))} km ÷ ${e(F.rasio)} = ${(Math.round(h.liter * 10) / 10).toLocaleString("id-ID")} liter × ${rp(angkaRp(F.solar))}` : "Isi jarak, rasio, dan harga solar"}</small><button type="button" class="ujm-link" data-ujt="bbm-nominal">Isi BBM nominal</button></div><div class="ujm-b__v"><b>${rp(h.bbm)}</b></div></div>`;
const barisLain = () => F.lain.map((c, i) => `<div class="ujm-b"><div class="ujm-b__l"><input class="ujm-nama" data-ujl="nama" data-i="${i}" value="${e(c.nama)}" placeholder="Nama komponen" autocomplete="off" aria-label="Nama komponen"></div><div class="ujm-b__v">${rupiah("", c.v, "Nominal " + (c.nama || "komponen"), `data-ujl="v" data-i="${i}"`)}</div><button type="button" class="mr-ikonbtn ujm-x" data-ujt="lain-hapus" data-i="${i}" aria-label="Hapus komponen">${ikon("tutup", 15)}</button></div>`).join("");
const jenisSeg = () => `<div class="ujm-jenis"><div class="mr-seg" role="group" aria-label="Jenis tarif">${JENIS.map((j) => `<button type="button" class="mr-seg__btn ${F.jenis === j.k ? "is-aktif" : ""}" data-ujt="jenis" data-v="${j.k}">${j.n}</button>`).join("")}</div><small>${F.jenis === "murni" ? "Murni: hanya BBM, tol, dan mel." : "Additional: BBM, tol, mel + komponen yang dicentang."}</small></div>`;
function htmlKomp() {
  const h = hitungF(), dasar = baris("Tol", "", rupiah("tol", F.tol, "Tol", 'data-uj="tol"')) + baris("Biaya mel", "Retribusi, parkir, dan sejenisnya", rupiah("mel", F.mel, "Biaya mel", 'data-uj="mel"'));
  const opsi = (c) => rupiah(c.k, F.opsi[c.k], c.n, `data-ujo="${c.k}"`), mati = (c) => c.k === "insentif" && F.digaji;
  if (F.jenis === "murni") return `<div class="ujm-sec"><h5>${F.hp ? "Komponen" : "2 · Biaya wajib"}</h5>${jenisSeg()}${bbmBaris(h)}${dasar}</div>`;
  if (!F.hp) return `<div class="ujm-sec"><h5>2 · Biaya wajib</h5>${jenisSeg()}${bbmBaris(h)}${dasar}</div>
    <div class="ujm-sec"><h5>3 · Additional</h5>${OPSIONAL.map((c) => baris(c.n, mati(c) ? "Tidak berlaku: driver digaji" : c.ket, F.aktif[c.k] && !mati(c) ? opsi(c) : rupiah("", "", c.n, "disabled"), { sw: F.aktif[c.k] && !mati(c), mati: mati(c) || false, k: c.k })).join("")}${barisLain()}<button type="button" class="ujm-tambah" data-ujt="lain">+ Komponen lain</button></div>`;
  const aktif = OPSIONAL.filter((c) => F.aktif[c.k] && !mati(c));
  return `<div class="ujm-sec"><h5>Komponen</h5>${jenisSeg()}${bbmBaris(h)}${dasar}${aktif.map((c) => baris(c.n, c.ket, opsi(c), { x: 1, k: c.k })).join("")}${barisLain()}
    <div class="ujm-lab">Tambah komponen opsional</div><div class="ujm-add">${OPSIONAL.filter((c) => !F.aktif[c.k] || mati(c)).map((c) => (mati(c) ? `<span class="ujm-add__k" title="Hanya untuk driver tidak digaji">${ikon("tameng", 13)} ${e(c.n)}</span>` : `<button type="button" data-ujt="sw" data-v="${c.k}">+ ${e(c.n)}</button>`)).join("")}<button type="button" data-ujt="lain">+ Komponen lain</button></div>${F.digaji ? '<p class="mr-hint">Insentif driver hanya bisa ditambah bila driver tidak digaji.</p>' : ""}</div>`;
}
const slipHtml = (h) => `<div class="ujm-slip"><h6>SLIP UANG JALAN</h6><div class="k"><span>PT Indo Sukses Logistik</span><span>Draf</span></div><hr><div class="k"><span>Rute</span><b>${e(namaRute(F.pickup || "…", F.tujuan || "…"))}</b></div><div class="k"><span>Armada</span><b>${e(armadaDari(F.armada).nama)}</b></div><div class="k"><span>Jarak PP</span><b>${e(F.jarak || "–")} km</b></div><div class="k"><span>Driver</span><b>${F.digaji ? "Digaji" : "Tidak digaji"}</b></div><hr>
  ${h.baris.map((b) => `<div class="b"><span>${e(b.n)}</span><span>${rp(b.v)}</span></div>`).join("")}${h.pembulatan ? `<div class="b m"><span>Pembulatan</span><span>${h.pembulatan > 0 ? "+" : "−"}${fmt(Math.abs(h.pembulatan))}</span></div>` : ""}<hr><div class="t"><span>TOTAL</span><span>${rp(h.total)}</span></div></div>`;
const htmlSum = () => { const h = hitungF(); return `<div class="ujm-sum"><div><span>Subtotal</span><span>${rp(h.subtotal)}</span></div><div><span>Pembulatan ${U.peng.bulat ? rp(U.peng.bulat) : "(mati)"}</span><span>${h.pembulatan >= 0 ? "+" : "−"}${fmt(Math.abs(h.pembulatan))}</span></div><div class="t"><span>Uang jalan terhitung</span><span>${rp(h.hitungTotal)}</span></div></div>`; };
const htmlMan = () => `<div class="ujm-b"><button type="button" role="switch" aria-checked="${F.pakaiManual}" aria-label="Timpa dengan angka manual" class="ujm-sw ${F.pakaiManual ? "is-on" : ""}" data-ujt="manual"></button><div class="ujm-b__l"><b>Timpa dengan angka manual</b><small>Rumus diabaikan, baris diberi tanda Manual</small></div>${F.pakaiManual ? `<div class="ujm-b__v">${rupiah("manual", F.manual, "Angka manual", 'data-uj="manual"')}</div>` : ""}</div>`;
const field = (l, i, ket = "") => `<label class="mr-f"><span>${l}</span>${i}${ket}</label>`;
function htmlIsi() {
  const dari = (id, v, ph, label, suf) => `<div class="ujm-in"><input data-uj="${id}" ${id === "pickup" || id === "tujuan" ? "" : 'inputmode="decimal"'} value="${e(v)}" placeholder="${e(ph)}" autocomplete="off" aria-label="${e(label)}">${suf ? `<em>${suf}</em>` : ""}</div>`;
  const drv = `<div class="mr-seg" role="group" aria-label="Driver"><button type="button" class="mr-seg__btn ${F.digaji ? "is-aktif" : ""}" data-ujt="driver" data-v="1">Digaji</button><button type="button" class="mr-seg__btn ${F.digaji ? "" : "is-aktif"}" data-ujt="driver" data-v="0">Tidak digaji</button></div>`;
  const chip = (a) => `<button type="button" class="ujm-ch ${F.armada === a.k ? "is-on" : ""}" data-ujt="armada" data-v="${a.k}">${e(a.pendek)}</button>`;
  const grup = [...GRUP_BARU, ...(armadaDari(F.armada).lama ? ["Lama"] : [])];
  const arm = F.hp ? field("Armada", `<select data-uj="armada">${grup.map((g) => `<optgroup label="${g}">${ARMADA.filter((a) => a.grup === g).map((a) => `<option value="${a.k}" ${F.armada === a.k ? "selected" : ""}>${e(a.nama)}</option>`).join("")}</optgroup>`).join("")}</select>`)
    : `<div class="mr-f"><span>Armada</span>${grup.map((g) => `<div class="ujm-lab">${g}</div><div class="ujm-chs">${ARMADA.filter((a) => a.grup === g).map(chip).join("")}</div>`).join("")}</div>`;
  const rute = `<div class="ujm-sec"><h5>${F.hp ? "Rute dan armada" : "1 · Rute dan armada"}</h5><div class="mr-form">${field("Kode project *", `<div class="ujm-in"><input data-uj="kode" class="ujm-kodein" list="ujm-kode-dl" value="${e(F.kode)}" placeholder="mis. PRJ-IND01 (UMUM bila tanpa project)" autocomplete="off" aria-label="Kode project"></div><datalist id="ujm-kode-dl">${kodeAda().map((k) => `<option value="${e(k)}">`).join("")}</datalist>`)}<div class="mr-f" id="ujm-kont">${htmlKont()}</div>${field("Pick up", dari("pickup", F.pickup, "mis. Cikarang", "Pick up"))}${field("Tujuan", dari("tujuan", F.tujuan, "mis. Subang", "Tujuan"))}
    ${field("Jarak pulang-pergi", dari("jarak", F.jarak, "0", "Jarak pulang-pergi", "km"))}${F.hp ? arm : field("Harga solar", `<div class="ujm-in ujm-in--rp"><em>Rp</em><input data-uj="solar" data-ribuan-live inputmode="numeric" value="${e(ribu(F.solar))}" autocomplete="off" aria-label="Harga solar"><em>/liter</em></div>`)}
    ${F.hp ? "" : `<div class="mr-f--lebar">${arm}</div>`}${field("Rasio BBM (1 liter = … km)", dari("rasio", F.rasio, "0", "Rasio BBM"))}<div class="mr-f"><span>Driver</span>${drv}</div></div></div>`;
  return `<div id="ujm-ada"></div>${rute}<div id="ujm-komp">${htmlKomp()}</div>
    <div class="ujm-sec"><h5>${F.hp ? "Hasil" : "4 · Hasil"}</h5><div id="ujm-sum">${htmlSum()}</div><div id="ujm-man">${htmlMan()}</div>${F.hp ? `<button type="button" class="mr-btn ujm-lihat" data-ujt="slip">${ikon("file", 15)}Lihat slip</button><div id="ujm-slip" hidden></div>` : ""}
      <label class="mr-f" style="margin-top:10px"><span>Catatan <em class="ujm-opsi">opsional</em></span><div class="ujm-in"><input data-uj="catatan" value="${e(F.catatan)}" placeholder="mis. muat malam, via tol Cipali" autocomplete="off" aria-label="Catatan"></div></label></div>
    ${F.sudah ? `<div class="ujm-aksi"><button type="button" class="mr-btn" data-ujt="riwayat">${ikon("riwayat", 15)}Riwayat angka</button>${X.S.master ? `<button type="button" class="mr-btn mr-btn--hapus" data-ujt="hapus">${ikon("tong", 15)}Hapus</button>` : ""}</div>` : ""}<div id="ujm-riw" hidden></div><p class="mr-galat" id="ujm-galat" hidden></p>`;
}
const htmlKont = () => (adaTrailer(F.armada) ? `<span>Kontainer <em class="ujm-opsi">opsional</em></span><select data-uj="kontainer" aria-label="Ukuran kontainer">${KONTAINER.map((k) => `<option value="${k.k}" ${F.kontainer === k.k ? "selected" : ""}>${e(k.n)}</option>`).join("")}</select>` : "");
const kunciF = () => kunciUJ(F.pickup, F.tujuan, F.armada, F.kode);
const rasioBawaan = (armada) => { const t = tplDari(F.kode); return String((t && t.rasio && desimal(t.rasio[armada])) || rasioAwal(armada, U.peng)).replace(".", ","); };
// Kode project dikenal: isi bawaan dari template (hanya baris baru, hanya kolom yang masih kosong; semuanya bisa diubah).
function terapkanTpl() {
  const t = tplDari(F.kode); if (!t || F.sudah) return; const k = t.komponen || {}, n = [];
  if (!angkaRp(F.mel) && k.mel) { F.mel = String(k.mel); n.push("mel"); }
  if (!angkaRp(F.tol) && k.tol) { F.tol = String(k.tol); n.push("tol"); }
  if (!F.aktif.insentif && k.insentif) { F.digaji = false; F.aktif.insentif = true; F.opsi.insentif = String(k.insentif); n.push("insentif"); }
  F.rasio = rasioBawaan(F.armada);
  (t.kolomTambahan || []).forEach((c) => { if (!F.lain.some((x) => x.nama === c.nama)) { F.lain.push({ nama: c.nama, v: String(c.nominal || "") }); n.push(c.nama); } });
  $(".mr-panel__isi", panelAktif).innerHTML = htmlIsi(); segar(true); toast(`Template project <b>${e(normKode(F.kode))}</b> dipakai: nilai bawaan terisi, bisa diubah.`);
}
const segarKont = () => { const w = $("#ujm-kont", panelAktif); if (w) w.innerHTML = htmlKont(); };
function segar(struktur) {
  if (!panelAktif) return;
  const h = hitungF(), tot = $("#ujm-tot", panelAktif), ada = $("#ujm-ada", panelAktif), k = F.pickup.trim() && F.tujuan.trim() ? kunciF() : "", lama = k && k !== F.asal ? U.master.find((r) => r.id === k) : null;
  if (struktur) $("#ujm-komp", panelAktif).innerHTML = htmlKomp(); else if (F.modeBbm !== "nominal") { const b = $("#ujm-komp .ujm-b__l small", panelAktif); if (b) b.outerHTML = `<small>${h.liter ? `${fmt(desimal(F.jarak))} km ÷ ${e(F.rasio)} = ${(Math.round(h.liter * 10) / 10).toLocaleString("id-ID")} liter × ${rp(angkaRp(F.solar))}` : "Isi jarak, rasio, dan harga solar"}</small>`; const v = $("#ujm-komp .ujm-b__v b", panelAktif); if (v) v.textContent = rp(h.bbm); }
  $("#ujm-sum", panelAktif).innerHTML = htmlSum(); if (struktur) $("#ujm-man", panelAktif).innerHTML = htmlMan();
  tot.textContent = rp(h.total);
  ada.innerHTML = lama ? `<div class="ujm-peringatan">Sudah ada di master: <b>${e(kodeTampil(lama.kodeProject))} · ${e(lama.rute)} · ${e(lama.armadaNama)} · ${rp(lama.total)}</b>${lama.diperbaruiPada ? ` (diubah ${e(tgl(lama.diperbaruiPada))})` : ""}. Menyimpan memperbarui baris itu; angka lama masuk riwayat.</div>` : "";
  const sl = $("#ujm-slip", panelAktif); if (sl && !sl.hidden) sl.innerHTML = slipHtml(h);
}
function bukaForm(r) {
  if (!X.S.kelola) return;
  F = formDari(r);
  const edit = !!r;
  panelAktif = bukaLayer(`<header class="mr-panel__kepala"><div><h2>${edit ? "Ubah uang jalan" : "Tambah uang jalan"}</h2><p class="mr-sub">${edit ? "Mengubah rute atau armada membuat baris baru." : "Hitung lalu simpan ke master."}</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi">${htmlIsi()}</div>
    <footer class="mr-panel__kaki ujm-kaki"><div class="ujm-tot"><small>Uang jalan</small><b id="ujm-tot">${rp(hitungF().total)}</b></div><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="ujm-simpan" data-ujt="simpan">Simpan ke master</button></footer>`);
  panelAktif.addEventListener("input", (ev) => {
    const t = ev.target, d = t.dataset || {};
    if (d.uj) { F[d.uj] = t.value; segar(false); }
    else if (d.ujo) { F.opsi[d.ujo] = t.value; segar(false); }
    else if (d.ujl) { F.lain[+d.i][d.ujl] = t.value; segar(false); }
  });
  panelAktif.addEventListener("change", (ev) => { if (ev.target.dataset.uj === "armada") { F.armada = ev.target.value; F.rasio = rasioBawaan(F.armada); const i = $('[data-uj="rasio"]', panelAktif); if (i) i.value = F.rasio; segarKont(); segar(false); } else if (ev.target.dataset.uj === "kode") terapkanTpl(); });
  panelAktif.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-ujt]"); if (!b) return; const t = b.dataset.ujt, v = b.dataset.v;
    if (t === "armada") { F.armada = v; F.rasio = rasioBawaan(v); segarKont(); panelAktif.querySelectorAll(".ujm-ch").forEach((c) => c.classList.toggle("is-on", c.dataset.v === v)); const i = $('[data-uj="rasio"]', panelAktif); if (i) i.value = F.rasio; segar(false); }
    else if (t === "jenis") { F.jenis = v; segar(true); }
    else if (t === "driver") { F.digaji = v === "1"; if (F.digaji) { F.aktif.insentif = false; F.opsi.insentif = ""; } panelAktif.querySelectorAll('[data-ujt="driver"]').forEach((c) => c.classList.toggle("is-aktif", (c.dataset.v === "1") === F.digaji)); segar(true); }
    else if (t === "sw") { F.aktif[v] = !F.aktif[v]; if (!F.aktif[v]) F.opsi[v] = ""; segar(true); }
    else if (t === "lain") { F.lain.push({ nama: "", v: "" }); segar(true); const n = panelAktif.querySelectorAll(".ujm-nama"); if (n.length) n[n.length - 1].focus(); }
    else if (t === "bbm-nominal") { F.modeBbm = "nominal"; F.bbmNominal = String(hitung({ jarak: F.jarak, rasio: F.rasio, solar: F.solar }).bbm || ""); segar(true); }
    else if (t === "bbm-hitung") { F.modeBbm = "hitung"; F.bbmNominal = ""; segar(true); }
    else if (t === "lain-hapus") { F.lain.splice(+b.dataset.i, 1); segar(true); }
    else if (t === "manual") { F.pakaiManual = !F.pakaiManual; if (!F.pakaiManual) F.manual = ""; segar(true); }
    else if (t === "slip") { const s = $("#ujm-slip", panelAktif); s.hidden = !s.hidden; if (!s.hidden) { s.innerHTML = slipHtml(hitungF()); s.scrollIntoView({ block: "nearest" }); } }
    else if (t === "riwayat") bukaRiwayat();
    else if (t === "hapus") hapus(r);
    else if (t === "simpan") simpan(b);
  });
  segar(false);
}
async function bukaRiwayat() {
  const w = $("#ujm-riw", panelAktif); if (!w.hidden) { w.hidden = true; return; }
  w.hidden = false; w.innerHTML = '<p class="mr-sub">Memuat riwayat…</p>';
  try {
    const d = await X.DB.muatRiwayatUJ(F.asal);
    w.innerHTML = `<div class="ujm-sec"><h5>Riwayat angka</h5>${d.length ? d.map((x) => `<div class="ujm-hist"><span>${e(tgl(x.tanggal))} · ${e(X.S.namaOleh(x.diperbaruiOleh, x.diperbaruiOlehNama))}</span><b>${x.lamaTotal === null || x.lamaTotal === undefined ? "dibuat" : rp(x.lamaTotal) + " →"} ${rp(x.baruTotal)}</b></div>`).join("") : '<p class="mr-sub">Belum ada riwayat.</p>'}</div>`;
  } catch (err) { w.innerHTML = `<p class="mr-galat">Riwayat gagal dimuat: ${e(err.message)}</p>`; }
}
const dataBaris = (h) => ({ jenis: F.jenis, kodeProject: normKode(F.kode), kontainer: adaTrailer(F.armada) ? F.kontainer : "", pickup: F.pickup.trim(), tujuan: F.tujuan.trim(), rute: namaRute(F.pickup, F.tujuan), armada: F.armada, armadaNama: armadaDari(F.armada).nama, grup: armadaDari(F.armada).grup, digaji: F.digaji, jarak: desimal(F.jarak), rasio: desimal(F.rasio), solar: angkaRp(F.solar), bbmNominal: F.modeBbm === "nominal" ? angkaRp(F.bbmNominal) : 0, rincian: true, tol: angkaRp(F.tol), mel: angkaRp(F.mel),
  opsi: Object.fromEntries(OPSIONAL.map((c) => [c.k, F.jenis === "additional" && F.aktif[c.k] && !(c.k === "insentif" && F.digaji) ? angkaRp(F.opsi[c.k]) : 0])), lain: F.jenis === "murni" ? [] : F.lain.filter((c) => c.nama.trim() && angkaRp(c.v) > 0).map((c) => ({ nama: c.nama.trim(), v: angkaRp(c.v) })), bulat: U.peng.bulat,
  manual: F.pakaiManual ? angkaRp(F.manual) : 0, bbm: h.bbm, subtotal: h.subtotal, pembulatan: h.pembulatan, total: h.total, sumber: h.manual ? "manual" : "hitung", catatan: F.catatan.trim() });
async function simpan(tombol) {
  const g = $("#ujm-galat", panelAktif), salah = (m) => { g.textContent = m; g.hidden = false; g.scrollIntoView({ block: "nearest" }); };
  g.hidden = true;
  if (!normKode(F.kode)) return salah("Isi kode project (mis. PRJ-IND01). Tanpa project: ketik UMUM.");
  if (!F.pickup.trim() || !F.tujuan.trim()) return salah("Isi pick up dan tujuan.");
  if (!F.pakaiManual && F.modeBbm !== "nominal" && (!(desimal(F.jarak) > 0) || !(desimal(F.rasio) > 0))) return salah("Isi jarak pulang-pergi dan rasio BBM supaya BBM terhitung (atau isi BBM nominal).");
  if (F.pakaiManual && !(angkaRp(F.manual) > 0)) return salah("Isi angka manual, atau matikan saklar timpa.");
  if (F.jenis === "additional" && F.lain.some((c) => angkaRp(c.v) > 0 && !c.nama.trim())) return salah("Beri nama komponen lain yang sudah ada nominalnya.");
  const h = hitungF(); if (!(h.total > 0)) return salah("Uang jalan masih Rp0. Isi komponen biayanya.");
  const k = kunciF(), lama = U.master.find((r) => r.id === k), data = dataBaris(h), label = tombol.textContent;
  tombol.disabled = true; tombol.textContent = "Menyimpan…";
  try {
    const t = await X.DB.simpanUJ(k, data, { baru: !lama, oleh: X.S.user.email }), row = { ...t, id: k };
    const i = U.master.findIndex((r) => r.id === k); if (i >= 0) U.master[i] = row; else U.master.push(row);
    X.DB.catatRiwayatUJ({ kunci: k, rute: data.rute, armadaNama: data.armadaNama, jenis: lama ? "diubah" : "dibuat", lamaTotal: lama ? lama.total : null, baruTotal: data.total, sumber: data.sumber }, { oleh: X.S.user.email }).catch(() => {});
    let catatan = "";
    try { await sinkronTarif([row]); } catch (err) { catatan = `<br><b>Belum tersinkron ke tab Tarif:</b> ${e(err.message)}`; }
    toast(`<b>Uang jalan tersimpan dan terverifikasi.</b> ${e(kodeTampil(data.kodeProject))} · ${e(data.rute)} · ${e(data.armadaNama)} · ${rp(data.total)}${catatan}`, catatan ? "peringatan" : "ok");
    tutupLayer(); panelAktif = null; X.render();
  } catch (err) { salah("GAGAL menyimpan: " + (err.message || err)); toast(`<b>GAGAL menyimpan uang jalan.</b><br>${e(err.message)}`, "bahaya"); tombol.disabled = false; tombol.textContent = label; }
}
async function hapus(r) {
  if (!r || !await konfirmasi("Hapus uang jalan?", `<b>${e(r.rute)}</b> · ${e(r.armadaNama)} (${rp(r.total)}) dihapus dari master dan dari tab Tarif.`, "Hapus")) return;
  try {
    await X.DB.hapusDokumen("uj_master", r.id);
    X.DB.catatRiwayatUJ({ kunci: r.id, rute: r.rute, armadaNama: r.armadaNama, jenis: "dihapus", lamaTotal: r.total, baruTotal: 0 }, { oleh: X.S.user.email }).catch(() => {});
    U.master = U.master.filter((x) => x.id !== r.id);
    const kt = kunciTarif(r); if (X.S.tarif.some((t) => (t.kunci || t.id) === kt)) { const h = await X.DB.hapusBanyak([kt], { oleh: X.S.user.email }); if (!h.gagal.length) X.S.tarif = X.S.tarif.filter((t) => (t.kunci || t.id) !== kt); }
    toast("<b>Uang jalan dihapus.</b>", "ok"); tutupLayer(); panelAktif = null; X.render();
  } catch (err) { toast(`<b>GAGAL menghapus.</b><br>${e(err.message)}`, "bahaya"); }
}

// ---------- sinkron ke tab Tarif (lini Uang Jalan, vendor Internal; satu arah, angka dari master) ----------
async function pastikanRujukan() {
  const S = X.S, oleh = S.user.email;
  if (!S.lini.some((l) => l.id === "uang_jalan")) S.lini.push(await X.DB.simpanLini("uang_jalan", { nama: "Uang Jalan", kategori: "harga_tetap", aktif: true, kelompok: "Transportasi" }, { baru: true, oleh }));
  let v = S.vendor.find((x) => x.id === "internal");
  if (!v) { v = await X.DB.simpanVendor("internal", { nama: "Internal", namaLengkap: "Internal perusahaan", liniBisnis: ["uang_jalan"], terminBayar: "", kontak: "", aktif: true, catatan: "Tarif yang disediakan perusahaan sendiri (kendaraan, gudang, biaya internal)." }, { baru: true, oleh }); S.vendor.push(v); }
  else if (!(v.liniBisnis || []).includes("uang_jalan")) Object.assign(v, await X.DB.simpanVendor("internal", { liniBisnis: [...(v.liniBisnis || []), "uang_jalan"] }, { baru: false, oleh }));
}
const barisTarif = (r) => ({ liniBisnisId: "uang_jalan", vendorId: "internal", lokasiId: null, layanan: slug(r.rute), layananNama: r.rute, dimensi: { armada: r.armadaNama }, satuanKode: "per_trip", mataUang: "IDR", nilaiAsing: null, modal: r.total, hargaJualSaran: r.total,
  metodeHarga: "tetap", hargaJualReferensi: null, referensiSumber: null, customerId: null, berlakuDari: null, berlakuSampai: null, aktif: true, catatan: "Dikelola dari tab Uang Jalan; ubah angkanya di sana." });
async function sinkronTarif(rows) {
  await pastikanRujukan();
  const S = X.S, baru = [], ubah = [];
  rows.forEach((r) => {
    const kunci = kunciTarif(r), ada = S.tarif.find((t) => (t.kunci || t.id) === kunci);
    if (!ada) baru.push({ jenis: "baru", kunci, baris: barisTarif(r) });
    else if (ada.modal !== r.total) ubah.push({ jenis: "ubah", kunci, liniBisnisId: "uang_jalan", vendorId: "internal", perubahan: [{ field: "modal", lama: ada.modal ?? null, baru: r.total }, { field: "hargaJualSaran", lama: ada.hargaJualSaran ?? null, baru: r.total }] });
  });
  if (!baru.length && !ubah.length) return;
  const h = await X.DB.terapkanBanyak([...baru, ...ubah], { oleh: S.user.email, sumber: "uang_jalan" });
  if (h.gagal.length) throw new Error(h.gagal[0].alasan);
  baru.forEach((b) => S.tarif.push({ ...b.baris, kunci: b.kunci, id: b.kunci, diperbaruiPada: new Date().toISOString(), diperbaruiOleh: S.user.email }));
  ubah.forEach((u) => { const t = S.tarif.find((x) => (x.kunci || x.id) === u.kunci); if (t) u.perubahan.forEach((p) => (t[p.field] = p.baru)); });
}

// ---------- dari Kalkulator: tambah ke master + simpan template project ----------
const dataDariGrid = (r, kolom) => {
  const tpl = tplDari(r.kode), h = hitungGrid(r, kolom, U.peng, tpl), p = pecahRute(r.rute), a = armadaDari(r.armada), murni = jenisDari(r) === "murni", ins = murni ? 0 : angkaRp(r.insentif);
  return { jenis: murni ? "murni" : "additional", kodeProject: normKode(r.kode), kontainer: adaTrailer(r.armada) ? r.kontainer || "" : "", pickup: p.pickup, tujuan: p.tujuan, rute: namaRute(p.pickup, p.tujuan), armada: a.k, armadaNama: a.nama, grup: a.grup, digaji: !(ins > 0), jarak: desimal(r.jarak), rasio: h.rasio, solar: h.solar, bbmNominal: 0, rincian: true,
    tol: angkaRp(r.tol), mel: angkaRp(r.mel), opsi: { tkbm: 0, checker: 0, helper: 0, asuransi: 0, insentif: ins }, lain: murni ? [] : kolom.map((c) => ({ nama: (c.nama || "").trim(), v: angkaRp((r.x || {})[c.id]) })).filter((c) => c.nama && c.v > 0), bulat: U.peng.bulat, manual: 0, bbm: h.bbm, subtotal: h.subtotal, pembulatan: h.pembulatan, total: h.total, sumber: "hitung", catatan: "Dari Kalkulator" };
};
async function tambahkanKeMaster(rows, kolom) {
  if (!X.S.kelola) return toast("Akunmu tidak boleh mengubah master uang jalan.", "bahaya");
  const siap = [], salah = [];
  rows.forEach((r, i) => { const p = pecahRute(r.rute), n = `Baris ${i + 1}`; if (!normKode(r.kode)) salah.push(`${n}: kode project kosong`); else if (!p.pickup || !p.tujuan) salah.push(`${n}: rute harus "pick up → tujuan"`); else siap.push({ r, data: dataDariGrid(r, kolom), k: kunciUJ(p.pickup, p.tujuan, r.armada, r.kode) }); });
  if (salah.length) { toast(`<b>Belum bisa ditambahkan ke master.</b><br>${salah.map(e).join("<br>")}`, "bahaya"); return; }
  if (siap.some((x) => !(x.data.total > 0))) { toast("<b>Ada baris dengan total Rp0.</b> Isi komponen biayanya dulu.", "bahaya"); return; }
  const bentrok = siap.filter((x) => U.master.some((m) => m.id === x.k));
  const pesan = `<b>${siap.length}</b> baris ditambahkan ke master.` + (bentrok.length ? `<br><br>Sudah ada, nilai lama diganti (angka lama masuk riwayat):${bentrok.map((x) => { const m = U.master.find((z) => z.id === x.k); return `<br>· ${e(kodeTampil(x.data.kodeProject))} · ${e(x.data.rute)} · ${e(x.data.armadaNama)}: ${rp(m.total)} → <b>${rp(x.data.total)}</b>`; }).join("")}` : "");
  if (!await konfirmasi("Tambahkan ke master?", pesan, "Tambahkan")) return;
  const ok = [], gagal = [];
  for (const x of siap) {
    try {
      const lama = U.master.find((m) => m.id === x.k), t = await X.DB.simpanUJ(x.k, x.data, { baru: !lama, oleh: X.S.user.email }), row = { ...t, id: x.k }, i = U.master.findIndex((m) => m.id === x.k);
      if (i >= 0) U.master[i] = row; else U.master.push(row);
      X.DB.catatRiwayatUJ({ kunci: x.k, rute: x.data.rute, armadaNama: x.data.armadaNama, jenis: lama ? "diubah" : "dibuat", lamaTotal: lama ? lama.total : null, baruTotal: x.data.total, sumber: "hitung" }, { oleh: X.S.user.email }).catch(() => {});
      ok.push(row);
    } catch (err) { gagal.push(`${x.data.rute}: ${err.message || err}`); }
  }
  let cat = ""; if (ok.length) { try { await sinkronTarif(ok); } catch (err) { cat = `<br><b>Belum tersinkron ke tab Tarif:</b> ${e(err.message)}`; } }
  toast(`<b>${ok.length} dari ${siap.length} baris masuk master.</b>${gagal.length ? "<br>" + gagal.map(e).join("<br>") : ""}${cat}`, gagal.length || cat ? "peringatan" : "ok"); X.render();
}
const idTpl = (kode) => normKode(kode).replace(/[^A-Z0-9_-]/g, "_");
async function simpanTpl(r, kolom, nama) {
  if (!X.S.kelola) return toast("Akunmu tidak boleh mengubah template project.", "bahaya");
  if (!normKode(r.kode)) return toast("Isi kode project dulu.", "bahaya");
  const lama = tplDari(r.kode), data = templateDariBaris(r, kolom, nama, lama);
  try {
    const t = await X.DB.simpanProjectUJ(idTpl(r.kode), data, { baru: !lama, oleh: X.S.user.email }), row = { ...t, id: idTpl(r.kode) }, i = U.proyek.findIndex((x) => x.id === row.id);
    if (i >= 0) U.proyek[i] = row; else U.proyek.push(row);
    toast(`<b>Template project ${e(data.kode)} tersimpan.</b> Berlaku untuk baris baru dengan kode ini.`); X.render();
  } catch (err) { toast(`<b>GAGAL menyimpan template.</b><br>${e(err.message)}`, "bahaya"); }
}

// ---------- pengaturan: solar, pembulatan, rasio BBM per armada ----------
function bukaPeng() {
  if (!X.S.kelola) return;
  const p = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Pengaturan uang jalan</h2><p class="mr-sub">Berlaku untuk uang jalan baru. Baris lama bisa dihitung ulang setelah disimpan.</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi"><div class="ujm-sec"><div class="mr-form"><label class="mr-f"><span>Pembulatan total</span><select id="ujp-bulat">${[[0, "Tanpa pembulatan"], [500, "Rp500 terdekat"], [1000, "Rp1.000 terdekat"], [5000, "Rp5.000 terdekat"]].map(([v, t]) => `<option value="${v}" ${U.peng.bulat === v ? "selected" : ""}>${t}</option>`).join("")}</select></label></div></div>
    <div class="ujm-sec"><h5>Rasio BBM (1 liter = … km)</h5><div class="mr-form">${daftarArmada().map((a) => `<label class="mr-f"><span>${e(a.nama)}</span><div class="ujm-in"><input data-ujr="${a.k}" inputmode="decimal" value="${e(String(rasioAwal(a.k, U.peng)).replace(".", ","))}" autocomplete="off" aria-label="Rasio ${e(a.nama)}"><em>km/liter</em></div></label>`).join("")}</div></div><div class="ujm-sec"><h5>Golongan tol per armada</h5><p class="mr-hint">Tarif tol Google = Gol I. Tol dipakai = tarif Gol I × faktor golongan × 2 (PP).</p><div class="mr-form">${daftarArmada().map((a) => `<label class="mr-f"><span>${e(a.nama)}</span><div class="ujm-in"><select data-ujg="${a.k}" aria-label="Golongan ${e(a.nama)}">${[1, 2, 3, 4, 5].map((g) => `<option value="${g}" ${golArmada(a.k, U.peng) === g ? "selected" : ""}>Gol ${g}</option>`).join("")}</select></div></label>`).join("")}</div>
    <h5>Faktor per golongan</h5><div class="mr-form">${[1, 2, 3, 4, 5].map((g) => `<label class="mr-f"><span>Gol ${g}</span><div class="ujm-in"><em>×</em><input data-ujf="${g}" inputmode="decimal" value="${e(String(faktorGol(g, U.peng)).replace(".", ","))}" autocomplete="off" aria-label="Faktor Gol ${g}"></div></label>`).join("")}</div></div>
    <p class="mr-galat" id="ujp-galat" hidden></p></div>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="ujp-simpan">Simpan pengaturan</button></footer>`);
  $("#ujp-simpan", p).onclick = async (ev) => {
    const g = $("#ujp-galat", p), solar = U.peng.solar, bulat = angkaRp($("#ujp-bulat", p).value), rasio = {};
    p.querySelectorAll("[data-ujr]").forEach((i) => { rasio[i.dataset.ujr] = desimal(i.value); });
    const golongan = {}, fg = {}; p.querySelectorAll("[data-ujg]").forEach((i) => { golongan[i.dataset.ujg] = +i.value; }); p.querySelectorAll("[data-ujf]").forEach((i) => { fg[i.dataset.ujf] = desimal(i.value); });
    if (Object.values(fg).some((v) => !(v > 0))) { g.textContent = "Faktor golongan harus lebih dari 0."; g.hidden = false; return; }
    if (!(solar > 0) || Object.values(rasio).some((v) => !(v > 0))) { g.textContent = "Semua rasio BBM harus lebih dari 0."; g.hidden = false; return; }
    ev.target.disabled = true; ev.target.textContent = "Menyimpan…";
    const lama = U.peng;
    try { await X.DB.simpanPengUJ({ solar, bulat, rasio, golongan, faktorGol: fg }, { oleh: X.S.user.email }); U.peng = { ...U.peng, solar, bulat, rasio, golongan, faktorGol: fg }; }
    catch (err) { g.textContent = "GAGAL menyimpan: " + err.message; g.hidden = false; ev.target.disabled = false; ev.target.textContent = "Simpan pengaturan"; return; }
    tutupLayer(); X.render();
    const hitungUlang = U.master.filter((r) => !r.manual && (solar !== lama.solar || bulat !== lama.bulat));
    if (hitungUlang.length && await konfirmasi("Hitung ulang uang jalan?", `Solar atau pembulatan berubah. Hitung ulang <b>${hitungUlang.length}</b> baris (yang bukan angka manual) dengan pengaturan baru?`, "Hitung ulang")) await hitungUlangSemua(hitungUlang);
    else toast("<b>Pengaturan tersimpan.</b>", "ok");
  };
}
// ---------- harga solar: dampak dulu, lalu simpan (riwayat di uj_pengaturan.riwayatSolar), hitung ulang opsional ----------
const dapatHitung = (r) => !r.manual && r.sumber !== "impor" && r.rincian !== false && desimal(r.jarak) > 0 && desimal(r.rasio) > 0; // BBM dihitung dari jarak, rasio, solar
const namaPengubah = (x) => (window.__islNama ? window.__islNama.namaDari({ uid: x.uid, email: x.oleh }) : "—");
function dampakSolar(solar) {
  const rows = U.master.filter(dapatHitung).map((r) => ({ r, baru: hitung({ ...r, solar, bulat: U.peng.bulat, opsi: r.opsi, manual: 0 }).total })).filter((x) => x.baru !== x.r.total);
  const pct = rows.filter((x) => x.r.total > 0).map((x) => (x.baru - x.r.total) / x.r.total * 100), rata = pct.length ? pct.reduce((a, b) => a + b, 0) / pct.length : 0;
  return { rows: rows.map((x) => x.r), rata, contoh: rows[0] || null, semua: U.master.filter(dapatHitung).length };
}
function bukaSolar() {
  if (!X.S.kelola) return;
  const riwayat = [...(U.peng.riwayatSolar || [])].sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
  const p = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Harga solar</h2><p class="mr-sub">Dipakai untuk BBM semua uang jalan hitungan</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi"><div class="mr-form"><label class="mr-f"><span>Harga solar baru (Rp/liter)</span><div class="ujm-in ujm-in--rp"><em>Rp</em><input id="ujs-harga" data-ribuan-live inputmode="numeric" value="${e(ribu(U.peng.solar))}" autocomplete="off"></div></label>
      <label class="mr-f"><span>Berlaku mulai</span><div class="ujm-in"><input id="ujs-berlaku" type="date" value="${hariIni()}"></div></label></div>
      <div class="ujs-dampak" id="ujs-dampak" role="status"></div><p class="mr-galat" id="ujs-galat" hidden></p>
      <div class="ujs-aksi"><button type="button" class="mr-btn" id="ujs-simpan">Simpan tanpa hitung ulang</button><button type="button" class="mr-btn mr-btn--utama" id="ujs-hitung">Simpan &amp; hitung ulang</button></div>
      <h5 class="ujs-h">Riwayat</h5>${riwayat.length ? `<ul class="ujs-riwayat">${riwayat.map((x) => `<li><span>${rp(x.harga)} <small>· ${e(tgl(x.berlaku))}</small></span><small>${e(namaPengubah(x))}</small></li>`).join("")}</ul>` : '<p class="mr-sub">Belum ada perubahan tercatat.</p>'}</div>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Tutup</button></footer>`);
  let d = dampakSolar(U.peng.solar);
  const baru = () => angkaRp($("#ujs-harga", p).value);
  const segar = () => {
    d = dampakSolar(baru()); const nilai = baru() > 0 && baru() !== U.peng.solar, c = d.contoh;
    $("#ujs-dampak", p).innerHTML = `<h4>Dampak bila diterapkan</h4><div class="ujk-sr"><span>Uang jalan terpengaruh</span><b data-n>${d.rows.length} baris</b></div>
      <div class="ujk-sr"><span>Rata-rata ${d.rata < 0 ? "penurunan" : "kenaikan"}</span><b class="${d.rata < 0 ? "ujs-turun" : "ujs-naik"}">${nilai && d.rows.length ? (d.rata > 0 ? "+" : "") + d.rata.toFixed(1).replace(".", ",") + "%" : "-"}</b></div>
      ${nilai && c ? `<div class="ujk-sr"><span>Contoh: ${e(c.r.rute)} · ${e(c.r.armadaNama || "")}</span><b>${rp(c.r.total)} → ${rp(c.baru)}</b></div>` : ""}<p class="mr-sub">Baris hasil impor dan angka manual tidak ikut dihitung ulang (${d.semua} baris dihitung dari BBM).</p>`;
    $("#ujs-hitung", p).textContent = `Simpan & hitung ulang ${d.rows.length}`; $("#ujs-hitung", p).disabled = !(nilai && d.rows.length);
  };
  $("#ujs-harga", p).addEventListener("input", segar); segar();
  const simpan = async (ev, hitungUlang) => {
    const g = $("#ujs-galat", p), solar = baru(), berlaku = $("#ujs-berlaku", p).value; g.hidden = true;
    if (!(solar > 0) || !berlaku) { g.textContent = "Isi harga solar (lebih dari 0) dan tanggal berlaku."; g.hidden = false; return; }
    if (solar === U.peng.solar) { g.textContent = "Harga sama dengan yang sekarang."; g.hidden = false; return; }
    const tombol = [$("#ujs-simpan", p), $("#ujs-hitung", p)]; tombol.forEach((b) => { b.disabled = true; }); const rows = d.rows;
    const entri = { harga: solar, berlaku, oleh: X.S.user.email, uid: X.S.user.uid || "", waktu: new Date().toISOString() }, riw = [...(U.peng.riwayatSolar || []), entri];
    try { await X.DB.simpanSolarUJ(entri, solar, { oleh: X.S.user.email }); U.peng = { ...U.peng, solar, riwayatSolar: riw, dicekSolar: hariIni() }; }
    catch (err) { g.textContent = "GAGAL menyimpan: " + err.message; g.hidden = false; tombol.forEach((b) => { b.disabled = false; }); return; }
    tutupLayer(); X.render();
    if (hitungUlang) await hitungUlangSemua(rows, "hitung ulang solar"); else toast(`<b>Harga solar tersimpan.</b> ${rows.length} baris belum dihitung ulang.`, "ok");
  };
  $("#ujs-simpan", p).onclick = (ev) => simpan(ev, false); $("#ujs-hitung", p).onclick = (ev) => simpan(ev, true);
}
async function hitungUlangSemua(rows, jenisRiwayat = "hitung ulang") {
  let n = 0, gagal = 0; const ubah = [];
  for (const r of rows) {
    const h = hitung({ ...r, solar: U.peng.solar, bulat: U.peng.bulat, opsi: r.opsi, manual: 0 }); if (h.total === r.total && r.solar === U.peng.solar) continue;
    try {
      const d = { solar: U.peng.solar, bulat: U.peng.bulat, bbm: h.bbm, subtotal: h.subtotal, pembulatan: h.pembulatan, total: h.total }, t = await X.DB.simpanUJ(r.id, d, { baru: false, oleh: X.S.user.email });
      X.DB.catatRiwayatUJ({ kunci: r.id, rute: r.rute, armadaNama: r.armadaNama, jenis: jenisRiwayat, lamaTotal: r.total, baruTotal: h.total }, { oleh: X.S.user.email }).catch(() => {});
      const nr = { ...r, ...t, id: r.id }; U.master[U.master.findIndex((x) => x.id === r.id)] = nr; ubah.push(nr); n++;
    } catch (err) { gagal++; }
  }
  let pesan = ""; try { await sinkronTarif(ubah); } catch (err) { pesan = `<br><b>Belum tersinkron ke tab Tarif:</b> ${e(err.message)}`; }
  toast(`<b>${n} baris dihitung ulang.</b>${gagal ? ` ${gagal} gagal, coba lagi.` : ""}${pesan}`, gagal || pesan ? "peringatan" : "ok"); X.render();
}

// ---------- impor / ekspor Excel (pratinjau, kotak centang per baris, lalu simpan) ----------
const LABEL = { baru: "Baru", ubah: "Ubah", sama: "Sama", kembar: "Kembar", error: "Error" };
const tglFile = () => new Date().toISOString().slice(0, 10);
function bukaImpor() {
  if (!X.S.kelola) return;
  const panel = bukaLayer(`<header class="mr-panel__kepala"><div><h2>Impor / ekspor Excel</h2><p class="mr-sub">Pratinjau dulu, baru disimpan setelah kamu konfirmasi.</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>
    <div class="mr-panel__isi" id="ujx-isi">
      <label class="mr-drop">${ikon("file", 28)}<b>Pilih file Excel (.xlsx)</b><span>Pakai template di bawah (satu baris per rute), atau hasil ekspor data saat ini.</span><input type="file" id="ujx-file" accept=".xlsx,.xls" hidden></label>
      <div class="mr-banner">${ikon("info")}<div>Template baru: <b>satu baris per rute</b> (Kode project, Rute, Jenis tarif Murni/Additional, penanda TKBM/Asuransi/Insentif, lalu nominal per unit). Satu baris menjadi beberapa baris master. File berbentuk lama (Pick up, Tujuan, Armada) tetap bisa dibaca.
        <span class="ujm-unduh"><button type="button" class="mr-btn mr-btn--kecil" id="ujx-templat">${ikon("download", 14)}Unduh template</button><button type="button" class="mr-btn mr-btn--kecil" id="ujx-ekspor" ${U.master.length ? "" : "disabled"}>${ikon("download", 14)}Ekspor data saat ini (${fmt(U.master.length)})</button></span></div></div>
      <ul class="mr-aturan"><li>Uang jalan terisi = angka resmi. Kosong = rincian dijumlahkan. Bila keduanya terisi tapi berbeda, pratinjau memberi peringatan.</li><li>Insentif hanya untuk driver <b>tidak digaji</b>. Rute + armada yang sudah ada tampil sebagai <b>Ubah</b>; kamu yang memilih baris mana yang diterapkan.</li><li>Hasil impor bertanda <b>Impor</b> (bukan hitungan sistem), tidak ikut hitung ulang otomatis, dan ikut tercatat di tab Tarif.</li></ul>
    </div><footer class="mr-panel__kaki"><button class="mr-btn" data-aksi="tutup-layer">Tutup</button></footer>`, { lebar: "lebar" });
  const galat = (m, err) => toast(`<b>${m}</b><br>${e(err.message || err)}`, "bahaya");
  $("#ujx-templat", panel).onclick = () => { try { unduhTemplateRute("template-uang-jalan.xlsx"); } catch (err) { galat("Template gagal dibuat.", err); } };
  $("#ujx-ekspor", panel).onclick = () => { try { eksporMatriks(U.master, `uang-jalan_${tglFile()}.xlsx`); } catch (err) { galat("Ekspor gagal.", err); } };
  $("#ujx-file", panel).onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    try { pratinjauImpor(panel, buatRencanaAuto(await bacaFile(f), { master: new Map(U.master.map((r) => [r.id, r])), peng: U.peng })); } catch (err) { galat("File tidak bisa dibaca.", err); }
  };
}
function pratinjauImpor(panel, rencana) {
  const cacah = { baru: 0, ubah: 0, sama: 0, kembar: 0, error: 0 }; rencana.forEach((r) => cacah[r.status]++);
  const layak = rencana.filter((r) => r.status === "baru" || r.status === "ubah"), pilih = new Set(layak.map((r) => r.kunci)), bermasalah = cacah.kembar + cacah.error;
  let saring = layak.length ? "semua-berubah" : "semua"; const isi = $("#ujx-isi", panel), kaki = $(".mr-panel__kaki", panel);
  const tombol = () => { const b = $("#ujx-terapkan", kaki); if (b) { b.textContent = `Simpan ${fmt(pilih.size)} terpilih`; b.disabled = !pilih.size; } };
  const sel = (r) => (r.status === "baru" || r.status === "ubah" ? `<input type="checkbox" data-ujx-k="${e(r.kunci)}" ${pilih.has(r.kunci) ? "checked" : ""} aria-label="Pilih ${e(r.ringkas)}">` : "");
  const detail = (r) => r.status === "baru" ? `<div class="mr-riwayat__baris"><span>Uang jalan</span><span><b>${rp(r.data.total)}</b> ${r.data.rincian ? "(dengan rincian)" : "(nominal langsung)"}</span></div>`
    : r.perubahan.map((p) => `<div class="mr-riwayat__baris"><span>${e(p.label)}</span><span>${e(p.lama)} <em>→</em> ${e(p.baru)}</span></div>`).join("") || (r.status === "sama" ? '<span class="mr-sub">Tidak ada perubahan</span>' : "");
  const gambar = () => {
    const tampil = rencana.filter((r) => (saring === "semua" ? true : saring === "semua-berubah" ? r.status !== "sama" : r.status === saring));
    isi.innerHTML = `<div class="mr-ringkas">${["baru", "ubah", "sama", "kembar", "error"].map((k) => `<button type="button" class="mr-ringkas__item mr-s-${k} ${saring === k ? "is-aktif" : ""}" data-s="${k}"><b>${cacah[k]}</b><span>${LABEL[k]}</span></button>`).join("")}</div>
      ${bermasalah ? `<div class="mr-banner mr-banner--peringatan">${ikon("peringatan")}<div><b>${bermasalah} baris bermasalah tidak akan disimpan.</b> Perbaiki di Excel lalu impor ulang, atau lanjutkan dengan baris yang valid.</div></div>` : ""}
      ${rencana.length ? "" : `<div class="mr-banner mr-banner--bahaya">${ikon("peringatan")}<div>File tidak berisi baris data.</div></div>`}
      ${layak.length ? `<div class="ujm-pilihbar"><button type="button" class="mr-m-link" data-ujx="semua">Pilih semua (${layak.length})</button><button type="button" class="mr-m-link" data-ujx="ubah-kosong">Lepas semua yang Ubah</button><button type="button" class="mr-m-link" data-ujx="kosong">Kosongkan</button></div>` : ""}
      <div class="mr-kartu mr-tabelkartu"><table class="mr-table mr-table--import ujm-imp"><thead><tr><th></th><th>Baris</th><th>Status</th><th>Rute · armada</th><th>Perubahan</th></tr></thead><tbody>${tampil.slice(0, 300).map((r) => `<tr><td class="ujm-cek">${sel(r)}</td><td>${r.no}</td><td><span class="mr-lencana mr-s-${r.status}">${LABEL[r.status]}</span></td>
        <td class="mr-td-nama"><div class="mr-nama">${e(r.ringkas || "—")}</div>${r.alasan ? `<div class="mr-galat-kecil">${e(r.alasan)}</div>` : ""}${r.peringatan ? `<div class="ujm-pering">${e(r.peringatan)}</div>` : ""}</td><td>${detail(r)}</td></tr>`).join("")}</tbody></table></div>
      ${tampil.length > 300 ? `<p class="mr-sub">Menampilkan 300 baris pertama dari ${tampil.length}. Semua baris yang dicentang tetap ikut disimpan.</p>` : ""}`;
    $$(".mr-ringkas__item", isi).forEach((b) => (b.onclick = () => { saring = saring === b.dataset.s ? "semua" : b.dataset.s; gambar(); }));
    $$("[data-ujx-k]", isi).forEach((c) => (c.onchange = () => { c.checked ? pilih.add(c.dataset.ujxK) : pilih.delete(c.dataset.ujxK); tombol(); }));
    $$("[data-ujx]", isi).forEach((b) => (b.onclick = () => { const a = b.dataset.ujx; if (a === "kosong") pilih.clear(); else if (a === "semua") layak.forEach((r) => pilih.add(r.kunci)); else layak.filter((r) => r.status === "ubah").forEach((r) => pilih.delete(r.kunci)); gambar(); tombol(); }));
  };
  gambar();
  kaki.innerHTML = `<button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn" id="ujx-ulang">Pilih file lain</button><button type="button" class="mr-btn mr-btn--utama" id="ujx-terapkan"></button>`; tombol();
  $("#ujx-ulang", kaki).onclick = () => bukaImpor();
  $("#ujx-terapkan", kaki).onclick = () => terapkanImpor(panel, rencana.filter((r) => pilih.has(r.kunci)));
}
async function terapkanImpor(panel, daftar) {
  const isi = $("#ujx-isi", panel), kaki = $(".mr-panel__kaki", panel), baru = daftar.filter((r) => r.status === "baru").length, ubah = daftar.length - baru;
  if (!daftar.length || !await konfirmasi("Simpan hasil impor?", `<b>${baru}</b> uang jalan baru dan <b>${ubah}</b> perubahan akan disimpan. Perubahan angka dicatat di riwayat dan tarif ikut diperbarui.`, "Simpan")) return;
  isi.innerHTML = `<div class="mr-kosong"><div class="mr-progres"><span id="ujx-bar"></span></div><p id="ujx-teks">Menyimpan 0 dari ${daftar.length}…</p></div>`; kaki.innerHTML = "";
  const ok = [], gagal = []; let n = 0, oleh = X.S.user.email;
  for (let a = 0; a < daftar.length; a += 5) await Promise.all(daftar.slice(a, a + 5).map(async (r) => {
    try {
      const t = await X.DB.simpanUJ(r.kunci, r.data, { baru: r.status === "baru", oleh }), row = { ...t, id: r.kunci }, i = U.master.findIndex((x) => x.id === r.kunci);
      if (i >= 0) U.master[i] = row; else U.master.push(row);
      X.DB.catatRiwayatUJ({ kunci: r.kunci, rute: r.data.rute, armadaNama: r.data.armadaNama, jenis: "impor", lamaTotal: r.lama ? r.lama.total : null, baruTotal: r.data.total, sumber: "impor" }, { oleh }).catch(() => {});
      ok.push(row);
    } catch (err) { gagal.push({ r, alasan: err.message || String(err) }); }
    n++; const b = $("#ujx-bar", panel), t = $("#ujx-teks", panel); if (b) b.style.width = `${Math.round((n / daftar.length) * 100)}%`; if (t) t.textContent = `Menyimpan & memverifikasi ${n} dari ${daftar.length}…`;
  }));
  let pesanTarif = ""; if (ok.length) { try { await sinkronTarif(ok); } catch (err) { pesanTarif = `Belum tersinkron ke tab Tarif: ${err.message}`; } }
  isi.innerHTML = `<div class="mr-banner ${gagal.length || pesanTarif ? "mr-banner--peringatan" : ""}">${ikon(gagal.length || pesanTarif ? "peringatan" : "cek")}<div><b>${ok.length} dari ${daftar.length} baris tersimpan dan terverifikasi.</b>${gagal.length ? `<br>${gagal.length} gagal:` : ""}${gagal.slice(0, 10).map((g) => `<br>· ${e(g.r.ringkas)}: ${e(g.alasan)}`).join("")}${pesanTarif ? `<br>${e(pesanTarif)}` : ""}</div></div>`;
  kaki.innerHTML = `<button type="button" class="mr-btn mr-btn--utama" data-aksi="tutup-layer">Tutup</button>`; X.render();
}

// sel kosong di matriks: kalkulator dengan baris terisi kode, rute, armada (solar dan rasio bawaan)
function bukaBaru(d) {
  const t = tplDari(d.kode), rasio = (t && t.rasio && desimal(t.rasio[d.a])) || rasioAwal(d.a, U.peng);
  U.sub = "kalkulator"; bukaDiKalk({ kodeProject: d.kode, rute: d.rute, armada: d.a, kontainer: d.kont, jarak: desimal(d.jarak) || "", solar: U.peng.solar, rasio, jenis: "murni" }); X.render();
}

// ---------- aksi dari master-rate.js ----------
export function aksiUJ(a, el) {
  if (a === "uj-tambah") bukaForm(null);
  else if (a === "uj-buka") bukaRincian(U.master.find((r) => r.id === el.dataset.k) || null);
  else if (a === "uj-ubah") { tutupLayer(); bukaForm(U.master.find((r) => r.id === el.dataset.k) || null); }
  else if (a === "uj-ke-kalk") { const r = U.master.find((x) => x.id === el.dataset.k); if (r) { tutupLayer(); U.sub = "kalkulator"; bukaDiKalk(r); X.render(); } }
  else if (a === "uj-templat") { try { unduhTemplateRute("template-uang-jalan.xlsx"); } catch (err) { toast(`<b>Template gagal dibuat.</b><br>${e(err.message || err)}`, "bahaya"); } }
  else if (a === "uj-ekspor") { try { eksporMatriks(U.master, `uang-jalan_${tglFile()}.xlsx`); } catch (err) { toast(`<b>Ekspor gagal.</b><br>${e(err.message || err)}`, "bahaya"); } }
  else if (a.indexOf("uj-b-") === 0) aksiBiaya(a, el);
  else if (a.indexOf("uj-h-") === 0) aksiHarga(a, el);
  else if (a.indexOf("uj-v-") === 0) aksiTV(a, el);
  else if (a === "uj-sub") { U.sub = el.dataset.v; if (el.dataset.ingat) simpanSub(U.sub); X.render(); }
  else if (a.indexOf("uj-k-") === 0) aksiKalk(a, el);
  else if (a === "uj-filter") { U.f[el.dataset.g] = el.dataset.v; X.render(); }
  else if (a === "uj-chip") { U.f[el.dataset.v] = "semua"; X.render(); }
  else if (a === "uj-baru") bukaBaru(el.dataset);
  else if (a === "uj-peng") bukaSolar();
  else if (a === "uj-peng-lain") bukaPeng();
  else if (a === "uj-impor") bukaImpor();
  else if (a === "uj-muat") muatUJ(true);
}
