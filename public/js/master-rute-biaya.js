// Sub-tab "Pengaturan biaya" Master Rute (desain B: menu kiri di desktop, segmen geser di HP). Kesepakatan: docs/kesepakatan/master-rute.md.
// Disimpan di uj_pengaturan/umum (solar, rasio, insentifArmada, komponen, dicekSolar, dicekKapal) + mr_penyeberangan, mr_tarif_tol, mr_biaya_riwayat.
import { ikon } from "./ikon.js";
import { e, $, $$, tgl, toast, bukaLayer, tutupLayer, konfirmasi } from "./ui.js";
import { slug } from "./kunci.js";
import { hariIni } from "./daily-job-hitung.js";
import { ARMADA, rp, angkaRp, desimal, rasioAwal, hitung, cekBiayaLewat } from "./uang-jalan-hitung.js";

const NAMA = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "Fuso", tr: "Tronton", te: "Trailer Engkel", tt: "Trailer Tronton" };
const TIPE = Object.keys(NAMA).map((k) => ARMADA.find((a) => a.k === k));
const GOL_KAPAL = { bv: "V", cde: "V", cdd: "VI", fu: "VI", tr: "VII", te: "VIII", tt: "VIII" };
const GOL_TOL = { bv: "I", cde: "I", cdd: "II", fu: "II", tr: "III", te: "IV", tt: "V" };
const GK = ["V", "VI", "VII", "VIII"], GT = ["I", "II", "III", "IV", "V"];
const KORIDOR = ["Jabodetabek", "Trans Jawa", "Trans Sumatera", "Bali", "Kalimantan", "Sulawesi"];
const MENU = [["solar", "koin", "Solar"], ["unit", "truk", "Tipe unit"], ["komp", "plus", "Komponen tambahan"], ["kapal", "pin", "Penyeberangan"], ["tol", "tarif", "Tarif tol"], ["riw", "riwayat", "Riwayat perubahan"]];
const BATAS_TAMPIL = 80;

let X = null, G = null; // X = konteks master-rate.js; G = { U (state uang jalan), setPeng, setSub }
const B = { sub: "solar", muat: "belum", kapal: [], tol: [], riw: [], cari: "", cariTol: "", komp: null, sibuk: false };
const peng = () => G.U().peng;
const fmt = (n) => Math.round(n || 0).toLocaleString("id-ID");
const ribu = (v) => (angkaRp(v) ? fmt(angkaRp(v)) : "");
const koma = (n) => String(n).replace(".", ",");
const jt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2).replace(/\.?0+$/, "").replace(".", ",") + " jt" : fmt(n));
const dicek = (t) => (t ? tgl(String(t).slice(0, 10)) : "belum pernah");
const namaAkun = () => X.S.namaOleh(X.S.user.email, X.S.user.displayName);
const bersih = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export function pasangBiaya(konteks) {
  X = konteks.X; G = konteks;
  if (pasangBiaya.sudah) return; pasangBiaya.sudah = true;
  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "mrb-cari") { B.cari = t.value; X.render(); } else if (t.id === "mrb-cari-tol") { B.cariTol = t.value; X.render(); }
    else if (t.closest && t.closest("[data-mrb-krow]")) B.komp = bacaKomp();
  });
}

// ---------- pengingat 3 bulanan ----------
export function bannerCekBiaya() {
  if (!X || !X.S.kelola || !G) return "";
  const l = cekBiayaLewat(peng()); if (!l.length) return "";
  const nama = l.map((x) => (x.k === "solar" ? "harga solar" : "tarif penyeberangan")).join(" dan ");
  return `<div class="mr-banner mr-banner--peringatan mrb-banner" data-mrb-banner>${ikon("peringatan")}<div style="flex:1"><strong>Cek 3 bulanan:</strong> ${nama} (terakhir ${tgl(l[0].tgl)}). <button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-b-buka">Buka Pengaturan biaya</button> <button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-b-cek" data-v="semua">Sudah dicek</button></div></div>`;
}
export const bukaBiaya = () => { B.sub = "solar"; G.setSub("biaya"); X.render(); };

// ---------- muat data ----------
async function ambilBerkas(url) { try { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) return []; const j = await r.json(); return Array.isArray(j) ? j : Array.isArray(j.ruas) ? j.ruas : Array.isArray(j.data) ? j.data : []; } catch (err) { return []; } }
const normKapal = (x) => { const t = x.tarif || {}; return bersih({ ...x, id: x.id || slug(`${x.asal}-${x.tujuan}`), asal: String(x.asal || "").trim(), tujuan: String(x.tujuan || "").trim(), wilayah: x.wilayah || "", tarif: Object.fromEntries(GK.map((g) => [g, angkaRp(t[g])])) }); };
const tarifTol = (t = {}) => Object.fromEntries(GT.map((g, i) => [g, angkaRp(t[g] ?? t[i + 1] ?? t["gol" + (i + 1)] ?? t["G" + (i + 1)])]));
const normTol = (x) => { const nama = String(x.nama || x.ruas || "").trim(); return bersih({ ...x, ruas: undefined, golongan: undefined, id: x.id || slug(`${x.koridor || ""}-${nama}`), nama, koridor: x.koridor || x.wilayah || "Lainnya", tarif: tarifTol(x.tarif || x.golongan || x) }); };
export async function muatBiaya(paksa = false) {
  if (!X || (!paksa && B.muat !== "belum")) return;
  B.muat = "memuat";
  try {
    const d = await X.DB.muatBiayaMR(); B.kapal = d.kapal; B.tol = d.tol; B.riw = d.riw;
    const oleh = X.S.user.email;
    if (!B.kapal.length) { B.kapal = (await ambilBerkas("data/penyeberangan.json")).map(normKapal).filter((k) => k.asal && k.tujuan); if (B.kapal.length) await X.DB.isiAwalMR("mr_penyeberangan", B.kapal, { oleh }).catch((err) => toast(`<b>Penyeberangan belum tersimpan ke server.</b><br>${e(err.message)}`, "bahaya")); }
    if (!B.tol.length) { B.tol = (await ambilBerkas("data/tarif-tol.json")).map(normTol).filter((t) => t.nama); if (B.tol.length) await X.DB.isiAwalMR("mr_tarif_tol", B.tol, { oleh }).catch((err) => toast(`<b>Tarif tol belum tersimpan ke server.</b><br>${e(err.message)}`, "bahaya")); }
    const p = peng(); // patokan awal siklus 3 bulan: tanggal pertama Pengaturan biaya dibuka
    if (!p.dicekSolar && !p.dicekKapal) { const h = hariIni(), patch = { dicekSolar: h, dicekKapal: h }; await X.DB.simpanBiayaMR({ peng: patch }, { oleh, nama: namaAkun() }).then(() => G.setPeng({ ...p, ...patch })).catch(() => {}); }
    B.muat = "siap";
  } catch (err) { B.muat = "gagal"; B.pesan = err.message || String(err); }
  X.render();
}

// ---------- dampak: perkiraan rata-rata perubahan uang jalan tersimpan bila dihitung ulang ----------
const dapat = (r) => !r.manual && r.sumber !== "impor" && r.rincian !== false && desimal(r.jarak) > 0 && desimal(r.rasio) > 0;
function dampak({ solar, rasio, armada }) {
  const rows = G.U().master.filter((r) => dapat(r) && (!armada || r.armada === armada) && r.total > 0);
  const pct = rows.map((r) => (hitung({ ...r, solar: solar ?? r.solar, rasio: rasio ?? r.rasio, bulat: peng().bulat, opsi: r.opsi, manual: 0 }).total - r.total) / r.total * 100).filter((v) => v !== 0);
  const rata = pct.length ? Math.round(pct.reduce((a, b) => a + b, 0) / pct.length * 10) / 10 : 0;
  return pct.length ? { dampak: `Uang jalan tersimpan jika dihitung ulang: rata-rata ${rata > 0 ? "+" : ""}${koma(rata)}% (${pct.length} baris)`, dampakPct: rata } : { dampak: "Tidak mengubah uang jalan tersimpan", dampakPct: 0 };
}
const TANPA = { dampak: "Berlaku untuk perhitungan baru; uang jalan tersimpan tidak berubah", dampakPct: 0 };

async function simpan({ peng: patch, dok, riwayat = [] }, pesan = "Tersimpan.") {
  if (B.sibuk) return false; B.sibuk = true;
  try {
    await X.DB.simpanBiayaMR({ peng: patch, dok, riwayat }, { oleh: X.S.user.email, nama: namaAkun() });
    if (patch) G.setPeng({ ...peng(), ...patch });
    const w = new Date().toISOString(), nm = namaAkun(); riwayat.slice().reverse().forEach((r) => B.riw.unshift({ ...r, oleh: nm, waktu: w }));
    toast(`<b>${e(pesan)}</b>`, "ok"); return true;
  } catch (err) { toast(`<b>GAGAL menyimpan.</b><br>${e(err.message || err)}`, "bahaya"); return false; }
  finally { B.sibuk = false; X.render(); }
}

// ---------- tampilan ----------
const judul = (ik, t, ket = "") => `<header class="mrb__h">${ikon(ik, 18)}<h3>${t}</h3></header>${ket ? `<p class="mr-sub mrb__ket">${ket}</p>` : ""}`;
const rpIn = (attr, v, label) => `<div class="ujm-in ujm-in--rp"><em>Rp</em><input ${attr} data-ribuan-live inputmode="numeric" value="${e(ribu(v))}" autocomplete="off" aria-label="${e(label)}"></div>`;
const kosongKet = (t) => `<div class="mr-kosong">${ikon("info", 24)}<p>${t}</p></div>`;
const memuat = () => (B.muat === "gagal" ? `<div class="mr-banner mr-banner--bahaya">${ikon("peringatan")}<div><strong>Data gagal dimuat.</strong> ${e(B.pesan || "")}<br><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-b-muat">Coba lagi</button></div></div>` : B.muat !== "siap" ? kosongKet("Memuat…") : "");

function sSolar() {
  const p = peng();
  return `${judul("koin", "Harga solar", "Dipakai semua perhitungan uang jalan. Perubahan tercatat di Riwayat perubahan.")}
  <div class="mrb__form"><label class="mr-f"><span>Harga solar per liter</span>${rpIn('id="mrb-solar"', p.solar, "Harga solar per liter")}</label>
  <label class="mr-f"><span>Tanggal dicek</span><div class="ujm-in"><input id="mrb-solar-tgl" type="date" value="${e(hariIni())}" aria-label="Tanggal dicek"></div></label></div>
  <p class="mr-sub">Terakhir dicek: <b>${dicek(p.dicekSolar)}</b></p>
  <div class="mrb__aksi"><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-b-solar">Simpan harga solar</button><button type="button" class="mr-btn" data-aksi="uj-b-cek" data-v="solar">Tandai sudah dicek</button></div>`;
}
function sUnit() {
  const p = peng(), ins = p.insentifArmada || {};
  return `${judul("truk", "Per tipe unit", "Rasio km/liter dan insentif per trip otomatis terisi di Kalkulator. Golongan penyeberangan mengikuti tipe unit (hanya baca).")}
  <div class="mrb-tipe"><div class="mrb-tr mrb-tr--h" aria-hidden="true"><span>Tipe unit</span><span>Rasio km/liter</span><span>Insentif per trip</span><span>Gol. penyeberangan</span></div>
  ${TIPE.map((a) => `<div class="mrb-tr"><b class="mrb-tr__n">${NAMA[a.k]}</b>
    <label class="mrb-c"><span class="mrb-c__l">Rasio km/liter</span><div class="ujm-in"><input data-mrb-rasio="${a.k}" inputmode="decimal" value="${e(koma(rasioAwal(a.k, p)))}" autocomplete="off" aria-label="Rasio ${NAMA[a.k]}"></div></label>
    <label class="mrb-c"><span class="mrb-c__l">Insentif per trip</span>${rpIn(`data-mrb-ins="${a.k}"`, ins[a.k], "Insentif " + NAMA[a.k])}</label>
    <span class="mrb-c"><span class="mrb-c__l">Gol. penyeberangan</span><span class="mr-tag">Gol ${GOL_KAPAL[a.k]}</span></span></div>`).join("")}</div>
  <div class="mrb__aksi"><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-b-unit">Simpan tipe unit</button></div>`;
}
const barisKomp = (c, i) => `<div class="mrb-kr" data-mrb-krow="${i}"><label class="mrb-c mrb-kr__n"><span class="mrb-c__l">Nama</span><div class="ujm-in"><input data-k="nama" value="${e(c.nama)}" autocomplete="off" aria-label="Nama komponen"></div></label>
  <label class="mrb-c"><span class="mrb-c__l">Satuan</span><div class="ujm-in"><select data-k="satuan" aria-label="Satuan"><option value="rit" ${c.satuan !== "hari" ? "selected" : ""}>per rit</option><option value="hari" ${c.satuan === "hari" ? "selected" : ""}>per hari</option></select></div></label>
  <label class="mrb-c"><span class="mrb-c__l">Nilai</span>${rpIn('data-k="nilai"', c.nilai, "Nilai komponen")}</label>
  <button type="button" class="mr-ikonbtn mr-ikonbtn--bahaya" data-aksi="uj-b-komp-hapus" data-i="${i}" aria-label="Hapus komponen" title="Hapus komponen">${ikon("tong")}</button></div>`;
function sKomp() {
  const L = B.komp || peng().komponen || [];
  return `${judul("plus", "Komponen tambahan", "Otomatis terisi di setiap baris Kalkulator (jenis Additional) dan tetap bisa diubah per perhitungan. Per hari dikalikan lama perjalanan (450 km per hari).")}
  <div class="mrb-komp">${L.length ? L.map(barisKomp).join("") : kosongKet("Belum ada komponen tambahan.")}</div>
  <div class="mrb__aksi"><button type="button" class="mr-btn" data-aksi="uj-b-komp-tambah">${ikon("plus", 15)}Tambah komponen</button><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-b-komp">Simpan komponen</button></div>`;
}
const kartuKapal = (k) => `<article class="mrb-kartu"><div class="mrb-kartu__h"><div><b>${e(k.asal)} → ${e(k.tujuan)}</b><small>${e(k.wilayah || "")}${k.sumber === "perkiraan" ? ` <span class="mr-tag">Perkiraan</span>` : ""}${k.aktif === false ? ` <span class="mr-tag">Nonaktif</span>` : ""}${k.latAsal == null || k.latTujuan == null ? ` <span class="mr-tag">Tanpa koordinat</span>` : ""}</small></div><button type="button" class="mr-ikonbtn" data-aksi="uj-b-kapal-ubah" data-id="${e(k.id)}" aria-label="Ubah lintasan" title="Ubah">${ikon("edit")}</button></div>
  <div class="mrb-gol mrb-gol--4">${GK.map((g) => `<span><small>Gol ${g}</small><b>${jt((k.tarif || {})[g] || 0)}</b></span>`).join("")}</div></article>`;
function sKapal() {
  const m = memuat(); const p = peng();
  const q = B.cari.trim().toLowerCase(), L = B.kapal.filter((k) => !q || `${k.asal} ${k.tujuan} ${k.wilayah || ""}`.toLowerCase().includes(q)).sort((a, b) => `${a.asal}${a.tujuan}`.localeCompare(`${b.asal}${b.tujuan}`, "id"));
  return `${judul("pin", "Penyeberangan", "Tarif tiket truk sekali jalan per lintasan (rupiah), per golongan V–VIII. Perhitungan biaya memakainya ×2 (pulang-pergi). Golongan mengikuti tipe unit (lihat Tipe unit).")}
  <div class="mrb__bar"><label class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input id="mrb-cari" type="search" placeholder="Cari pelabuhan atau wilayah…" value="${e(B.cari)}" autocomplete="off" aria-label="Cari pelabuhan"></label><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-b-kapal-baru">${ikon("plus", 15)}Tambah penyeberangan</button></div>
  <p class="mr-sub">Terakhir dicek: <b>${dicek(p.dicekKapal)}</b> · <button type="button" class="mr-m-link" data-aksi="uj-b-cek" data-v="kapal">Tandai sudah dicek</button></p>
  ${m || (L.length ? `<div class="mrb-grid">${L.slice(0, BATAS_TAMPIL).map(kartuKapal).join("")}</div>${L.length > BATAS_TAMPIL ? `<p class="mr-sub">Menampilkan ${BATAS_TAMPIL} dari ${fmt(L.length)}. Persempit dengan pencarian.</p>` : ""}` : kosongKet(B.kapal.length ? "Tidak ada lintasan yang cocok." : "Belum ada lintasan. Tambahkan lintasan pertama."))}`;
}
const barisTol = (t) => `<article class="mrb-kartu"><div class="mrb-kartu__h"><b>${e(t.nama)}</b><button type="button" class="mr-ikonbtn" data-aksi="uj-b-tol-ubah" data-id="${e(t.id)}" aria-label="Ubah ${e(t.nama)}" title="Ubah">${ikon("edit")}</button></div>
  <div class="mrb-gol mrb-gol--5">${GT.map((g) => `<span><small>Gol ${g}</small><b>${(t.tarif || {})[g] ? fmt(t.tarif[g]) : "–"}</b></span>`).join("")}</div></article>`;
function sTol() {
  const m = memuat();
  const q = B.cariTol.trim().toLowerCase(), L = B.tol.filter((t) => !q || `${t.nama} ${t.koridor}`.toLowerCase().includes(q));
  const grup = [...new Set([...KORIDOR, ...L.map((t) => t.koridor)])].map((k) => [k, L.filter((t) => t.koridor === k).sort((a, b) => a.nama.localeCompare(b.nama, "id"))]).filter(([, r]) => r.length);
  return `${judul("tarif", "Tarif tol", "Dipakai bila data Google belum tersedia; diperbarui otomatis dari Google setelah kunci aktif. Tarif sekali jalan per golongan (rupiah).")}
  <p class="mr-sub mrb__gol">Golongan per tipe unit: ${TIPE.map((a) => `<span class="mr-tag"><b>${NAMA[a.k]}</b> Gol ${GOL_TOL[a.k]}</span>`).join(" ")}</p>
  <div class="mrb__bar"><label class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input id="mrb-cari-tol" type="search" placeholder="Cari ruas atau koridor…" value="${e(B.cariTol)}" autocomplete="off" aria-label="Cari ruas tol"></label><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-b-tol-baru">${ikon("plus", 15)}Tambah ruas tol</button></div>
  ${m || (grup.length ? grup.map(([k, r]) => `<h4 class="mrb__g">${e(k)} <em>${r.length}</em></h4><div class="mrb-grid">${r.map(barisTol).join("")}</div>`).join("") : kosongKet(B.tol.length ? "Tidak ada ruas yang cocok." : "Belum ada tarif ruas tol. Tambahkan ruas pertama."))}`;
}
function sRiw() {
  const m = memuat(); const L = B.riw.slice().sort((a, b) => String(b.waktu).localeCompare(String(a.waktu))).slice(0, 100);
  return `${judul("riwayat", "Riwayat perubahan", "Siapa mengubah apa, kapan, dan dampaknya ke uang jalan.")}
  ${m || (L.length ? `<div class="mrb-riw">${L.map((r) => `<div class="mrb-riw__i"><b>${e(r.teks)}</b><small>${e(tgl(String(r.waktu).slice(0, 10)))} · <span data-no-i18n>${e(r.oleh || "—")}</span></small><span>${e(r.dampak || "")}</span></div>`).join("")}</div>` : kosongKet("Belum ada perubahan tercatat."))}`;
}
const BAGIAN = { solar: sSolar, unit: sUnit, komp: sKomp, kapal: sKapal, tol: sTol, riw: sRiw };
export function htmlBiaya() {
  if (B.muat === "belum") setTimeout(muatBiaya, 0);
  return `<div class="mrb"><nav class="mrb__menu" role="tablist" aria-label="Pengaturan biaya">${MENU.map(([v, ik, t]) => `<button type="button" role="tab" aria-selected="${B.sub === v}" class="mrb__m ${B.sub === v ? "is-aktif" : ""}" data-aksi="uj-b-sub" data-v="${v}">${ikon(ik, 17)}<span>${t}</span></button>`).join("")}</nav>
  <section class="mrb__isi mr-kartu" id="mrb-isi" role="tabpanel">${BAGIAN[B.sub]()}</section></div>`;
}

// ---------- aksi ----------
function bacaKomp() { return $$("[data-mrb-krow]").map((r) => ({ nama: $('[data-k="nama"]', r).value, satuan: $('[data-k="satuan"]', r).value, nilai: angkaRp($('[data-k="nilai"]', r).value) })); }
const galat = (t) => toast(t, "bahaya");
async function aksiSolar() {
  const baru = angkaRp($("#mrb-solar").value), lama = peng().solar, tglC = $("#mrb-solar-tgl").value || hariIni();
  if (!(baru > 0)) return galat("<b>Harga solar belum benar.</b><br>Isi angka lebih dari 0.");
  if (baru === lama && tglC === String(peng().dicekSolar || "").slice(0, 10)) return toast("Harga sama dengan yang sekarang.", "ok");
  await simpan({ peng: { solar: baru, dicekSolar: tglC }, riwayat: baru === lama ? [{ jenis: "cek", teks: "Harga solar dicek, tidak berubah", ...TANPA }] : [{ jenis: "solar", teks: `Solar ${rp(lama)} → ${rp(baru)} per liter`, ...dampak({ solar: baru }) }] }, baru === lama ? "Tanggal cek tersimpan." : "Harga solar tersimpan.");
}
async function aksiUnit() {
  const p = peng(), rasio = { ...(p.rasio || {}) }, ins = { ...(p.insentifArmada || {}) }, riw = [];
  for (const a of TIPE) {
    const r = desimal($(`[data-mrb-rasio="${a.k}"]`).value), i = angkaRp($(`[data-mrb-ins="${a.k}"]`).value);
    if (!(r > 0)) return galat(`<b>Rasio ${NAMA[a.k]} belum benar.</b><br>Isi angka lebih dari 0.`);
    const r0 = rasioAwal(a.k, p), i0 = angkaRp(ins[a.k]);
    if (r !== r0) { riw.push({ jenis: "tipe", teks: `Rasio ${NAMA[a.k]} ${koma(r0)} → ${koma(r)} km/liter`, ...dampak({ rasio: r, armada: a.k }) }); rasio[a.k] = r; }
    if (i !== i0) { riw.push({ jenis: "tipe", teks: `Insentif ${NAMA[a.k]} ${rp(i0)} → ${rp(i)} per trip`, ...TANPA }); ins[a.k] = i; }
  }
  if (!riw.length) return toast("Tidak ada perubahan.", "ok");
  await simpan({ peng: { rasio, insentifArmada: ins }, riwayat: riw }, "Tipe unit tersimpan.");
}
async function aksiKomp() {
  const baru = bacaKomp().filter((c) => c.nama.trim() || c.nilai), lama = peng().komponen || [];
  if (baru.some((c) => !c.nama.trim() || !(c.nilai > 0))) return galat("<b>Komponen belum lengkap.</b><br>Isi nama dan nilai lebih dari 0.");
  const L = baru.map((c) => ({ nama: c.nama.trim(), satuan: c.satuan === "hari" ? "hari" : "rit", nilai: c.nilai })), riw = [], sat = (c) => (c.satuan === "hari" ? "per hari" : "per rit");
  L.forEach((c) => { const o = lama.find((x) => x.nama === c.nama); if (!o) riw.push({ jenis: "komponen", teks: `Komponen baru: ${c.nama} ${rp(c.nilai)} ${sat(c)}`, ...TANPA }); else if (o.nilai !== c.nilai || o.satuan !== c.satuan) riw.push({ jenis: "komponen", teks: `Komponen ${c.nama} ${rp(o.nilai)} ${sat(o)} → ${rp(c.nilai)} ${sat(c)}`, ...TANPA }); });
  lama.filter((o) => !L.some((c) => c.nama === o.nama)).forEach((o) => riw.push({ jenis: "komponen", teks: `Komponen dihapus: ${o.nama}`, ...TANPA }));
  if (!riw.length) return toast("Tidak ada perubahan.", "ok");
  B.komp = null; await simpan({ peng: { komponen: L }, riwayat: riw }, "Komponen tersimpan.");
}
async function aksiCek(v) {
  const h = hariIni(), patch = v === "solar" ? { dicekSolar: h } : v === "kapal" ? { dicekKapal: h } : { dicekSolar: h, dicekKapal: h };
  await simpan({ peng: patch, riwayat: [{ jenis: "cek", teks: v === "solar" ? "Harga solar dicek, tidak berubah" : v === "kapal" ? "Tarif penyeberangan dicek, tidak berubah" : "Harga solar dan tarif penyeberangan dicek, tidak berubah", ...TANPA }] }, "Ditandai sudah dicek.");
}

const kepala = (t, ket) => `<header class="mr-panel__kepala"><div><h2>${t}</h2><p class="mr-sub">${ket}</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup")}</button></header>`;
const kaki = (hapus) => `<footer class="mr-panel__kaki">${hapus ? `<button type="button" class="mr-btn mr-btn--hapus" id="mrb-f-hapus">Hapus</button><span class="mr-ruang"></span>` : ""}<button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="mrb-f-simpan">Simpan</button></footer>`;
const tIn = (id, label, v, extra = "") => `<label class="mr-f"><span>${label}</span><div class="ujm-in"><input id="${id}" value="${e(v)}" autocomplete="off" ${extra}></div></label>`;
const ko = (v) => (v == null || v === "" ? "" : koma(v));
const koor = (v) => { const t = String(v).trim().replace(",", "."); return t === "" ? null : Number(t); };
function formKapal(k) {
  const baru = !k, t = (k && k.tarif) || {};
  const p = bukaLayer(`${kepala(baru ? "Tambah penyeberangan" : "Ubah penyeberangan", baru ? "Lintasan baru dan tarif per golongan." : "Tarif sekali jalan per golongan (rupiah); biaya dihitung ×2 (pulang-pergi).")}
    <div class="mr-panel__isi"><div class="mr-form">${tIn("mrb-f-asal", "Pelabuhan asal", k ? k.asal : "", baru ? "" : "disabled")}${tIn("mrb-f-tujuan", "Pelabuhan tujuan", k ? k.tujuan : "", baru ? "" : "disabled")}${tIn("mrb-f-wil", "Wilayah (mis. Banten → Lampung)", k ? k.wilayah || "" : "")}
    ${tIn("mrb-f-pa", "Pulau asal (mis. Jawa)", k ? k.pulauAsal || "" : "")}${tIn("mrb-f-pt", "Pulau tujuan (mis. Sumatera)", k ? k.pulauTujuan || "" : "")}
    ${tIn("mrb-f-lata", "Latitude asal (mis. -5,9)", ko(k && k.latAsal), 'inputmode="decimal"')}${tIn("mrb-f-lnga", "Longitude asal (mis. 106,0)", ko(k && k.lngAsal), 'inputmode="decimal"')}${tIn("mrb-f-latt", "Latitude tujuan", ko(k && k.latTujuan), 'inputmode="decimal"')}${tIn("mrb-f-lngt", "Longitude tujuan", ko(k && k.lngTujuan), 'inputmode="decimal"')}
    <p class="mr-hint">Koordinat opsional. Tanpa koordinat, lintasan ini tidak dipakai menghitung jarak antar pulau.</p>
    <label class="mr-toggle"><input type="checkbox" id="mrb-f-aktif" ${!k || k.aktif !== false ? "checked" : ""}> Aktif (dipakai di perhitungan)</label>
    ${GK.map((g) => `<label class="mr-f"><span>Tarif Gol ${g}</span>${rpIn(`data-mrb-g="${g}"`, t[g], "Tarif Gol " + g)}</label>`).join("")}</div><p class="mr-galat" id="mrb-f-galat" hidden></p></div>${kaki(!baru && X.S.master)}`);
  $("#mrb-f-simpan", p).onclick = async () => {
    const g = $("#mrb-f-galat", p), asal = $("#mrb-f-asal", p).value.trim(), tujuan = $("#mrb-f-tujuan", p).value.trim(), tarif = Object.fromEntries(GK.map((x) => [x, angkaRp($(`[data-mrb-g="${x}"]`, p).value)]));
    const id = k ? k.id : slug(`${asal}-${tujuan}`); g.hidden = true;
    if (!asal || !tujuan) { g.textContent = "Isi pelabuhan asal dan tujuan."; g.hidden = false; return; }
    if (GK.some((x) => !(tarif[x] > 0))) { g.textContent = "Tarif semua golongan harus lebih dari 0."; g.hidden = false; return; }
    if (baru && B.kapal.some((x) => x.id === id)) { g.textContent = "Lintasan ini sudah ada."; g.hidden = false; return; }
    const kd = Object.fromEntries([["latAsal", "mrb-f-lata", 90], ["lngAsal", "mrb-f-lnga", 180], ["latTujuan", "mrb-f-latt", 90], ["lngTujuan", "mrb-f-lngt", 180]].map(([f, i, m]) => [f, [koor($("#" + i, p).value), m]]));
    if (Object.values(kd).some(([v, m]) => v !== null && (!isFinite(v) || Math.abs(v) > m))) { g.textContent = "Koordinat tidak valid (latitude −90 sampai 90, longitude −180 sampai 180)."; g.hidden = false; return; }
    if (Object.values(kd).some(([v]) => v === null) && Object.values(kd).some(([v]) => v !== null)) { g.textContent = "Isi keempat koordinat, atau kosongkan semuanya."; g.hidden = false; return; }
    const kor = Object.fromEntries(Object.entries(kd).map(([f, [v]]) => [f, v === null ? undefined : v])), pulau = { pulauAsal: $("#mrb-f-pa", p).value.trim(), pulauTujuan: $("#mrb-f-pt", p).value.trim() }, aktif = $("#mrb-f-aktif", p).checked;
    const data = bersih({ ...(k || {}), id, asal, tujuan, wilayah: $("#mrb-f-wil", p).value.trim(), ...kor, ...pulau, aktif, tarif, sumber: k && k.sumber === "perkiraan" && GK.every((x) => tarif[x] === k.tarif[x]) ? "perkiraan" : "manual", diperbarui: hariIni() }), riw = [];
    if (baru) riw.push({ jenis: "kapal", teks: `Penyeberangan baru: ${asal} → ${tujuan}`, ...TANPA }); else GK.filter((x) => tarif[x] !== t[x]).forEach((x) => riw.push({ jenis: "kapal", teks: `${asal} → ${tujuan} Gol ${x} ${rp(t[x])} → ${rp(tarif[x])}`, ...TANPA }));
    const ubahLain = ["wilayah", "latAsal", "lngAsal", "latTujuan", "lngTujuan", "pulauAsal", "pulauTujuan"].some((f) => (data[f] ?? "") !== (k && k[f] != null ? k[f] : "")) || (k && k.aktif !== false) !== aktif;
    if (!baru && !riw.length && !ubahLain) { tutupLayer(); return; }
    tutupLayer(); const [ok] = [await simpan({ dok: { kol: "mr_penyeberangan", id, data }, riwayat: riw }, "Penyeberangan tersimpan.")]; if (ok) B.kapal = [...B.kapal.filter((x) => x.id !== id), data]; X.render();
  };
  const h = $("#mrb-f-hapus", p); if (h) h.onclick = async () => { if (!(await konfirmasi("Hapus lintasan?", `<b>${e(k.asal)} → ${e(k.tujuan)}</b> dihapus permanen.`, "Hapus"))) return; tutupLayer(); if (await simpan({ dok: { kol: "mr_penyeberangan", id: k.id, hapus: true }, riwayat: [{ jenis: "kapal", teks: `Penyeberangan dihapus: ${k.asal} → ${k.tujuan}`, ...TANPA }] }, "Lintasan dihapus.")) B.kapal = B.kapal.filter((x) => x.id !== k.id); X.render(); };
}
function formTol(t) {
  const baru = !t, tr = (t && t.tarif) || {}, kor = t ? t.koridor : KORIDOR[0];
  const p = bukaLayer(`${kepala(baru ? "Tambah ruas tol" : "Ubah ruas tol", "Tarif sekali jalan per golongan (rupiah).")}
    <div class="mr-panel__isi"><div class="mr-form"><label class="mr-f"><span>Koridor</span><div class="ujm-in"><select id="mrb-f-kor" aria-label="Koridor">${[...new Set([...KORIDOR, kor])].map((k) => `<option ${k === kor ? "selected" : ""}>${e(k)}</option>`).join("")}</select></div></label>${tIn("mrb-f-nama", "Nama ruas", t ? t.nama : "", baru ? "" : "disabled")}
    ${GT.map((g) => `<label class="mr-f"><span>Tarif Gol ${g}</span>${rpIn(`data-mrb-g="${g}"`, tr[g], "Tarif Gol " + g)}</label>`).join("")}</div><p class="mr-galat" id="mrb-f-galat" hidden></p></div>${kaki(!baru && X.S.master)}`);
  $("#mrb-f-simpan", p).onclick = async () => {
    const g = $("#mrb-f-galat", p), nama = $("#mrb-f-nama", p).value.trim(), koridor = $("#mrb-f-kor", p).value, tarif = Object.fromEntries(GT.map((x) => [x, angkaRp($(`[data-mrb-g="${x}"]`, p).value)]));
    const id = t ? t.id : slug(`${koridor}-${nama}`); g.hidden = true;
    if (!nama) { g.textContent = "Isi nama ruas."; g.hidden = false; return; }
    if (GT.some((x) => !(tarif[x] >= 0)) || !tarif.I) { g.textContent = "Isi tarif golongan I (lebih dari 0); golongan lain boleh 0."; g.hidden = false; return; }
    if (baru && B.tol.some((x) => x.id === id)) { g.textContent = "Ruas ini sudah ada di koridor itu."; g.hidden = false; return; }
    const data = bersih({ ...(t || {}), id, nama, koridor, tarif, sumber: "manual", diperbarui: hariIni() }), riw = [];
    if (baru) riw.push({ jenis: "tol", teks: `Ruas tol baru: ${nama} (${koridor})`, ...TANPA }); else { GT.filter((x) => tarif[x] !== tr[x]).forEach((x) => riw.push({ jenis: "tol", teks: `Tol ${nama} Gol ${x} ${rp(tr[x])} → ${rp(tarif[x])}`, ...TANPA })); if (koridor !== t.koridor) riw.push({ jenis: "tol", teks: `Tol ${nama} pindah koridor ${t.koridor} → ${koridor}`, ...TANPA }); }
    if (!baru && !riw.length) { tutupLayer(); return; }
    tutupLayer(); if (await simpan({ dok: { kol: "mr_tarif_tol", id, data }, riwayat: riw }, "Ruas tol tersimpan.")) B.tol = [...B.tol.filter((x) => x.id !== id), data]; X.render();
  };
  const h = $("#mrb-f-hapus", p); if (h) h.onclick = async () => { if (!(await konfirmasi("Hapus ruas tol?", `<b>${e(t.nama)}</b> dihapus permanen.`, "Hapus"))) return; tutupLayer(); if (await simpan({ dok: { kol: "mr_tarif_tol", id: t.id, hapus: true }, riwayat: [{ jenis: "tol", teks: `Ruas tol dihapus: ${t.nama}`, ...TANPA }] }, "Ruas dihapus.")) B.tol = B.tol.filter((x) => x.id !== t.id); X.render(); };
}

export function aksiBiaya(a, el) {
  const v = el.dataset.v;
  if (a === "uj-b-sub") { B.sub = v; X.render(); }
  else if (a === "uj-b-buka") bukaBiaya();
  else if (a === "uj-b-muat") muatBiaya(true);
  else if (a === "uj-b-solar") aksiSolar();
  else if (a === "uj-b-unit") aksiUnit();
  else if (a === "uj-b-cek") aksiCek(v);
  else if (a === "uj-b-komp") aksiKomp();
  else if (a === "uj-b-komp-tambah") { B.komp = [...bacaKomp(), { nama: "", satuan: "rit", nilai: 0 }]; X.render(); }
  else if (a === "uj-b-komp-hapus") { B.komp = bacaKomp().filter((_, i) => i !== +el.dataset.i); X.render(); }
  else if (a === "uj-b-kapal-baru") formKapal(null);
  else if (a === "uj-b-kapal-ubah") formKapal(B.kapal.find((k) => k.id === el.dataset.id));
  else if (a === "uj-b-tol-baru") formTol(null);
  else if (a === "uj-b-tol-ubah") formTol(B.tol.find((t) => t.id === el.dataset.id));
}
