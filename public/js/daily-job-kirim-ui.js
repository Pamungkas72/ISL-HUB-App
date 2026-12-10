// Tampilan Tracking pengiriman (keputusan 35, 39-43, 48, 51): beranda HP, daftar + arsip, tugas hari ini, detail HP (A) dan desktop (C), serta aksinya.
// Logika murni di daily-job-kirim-aksi.js; keadaan dan pembantu milik daily-job.js disuntik lewat pasangKirim. Semua tulis per jalur ("rinci.x") dari job yang baru dibaca ulang.
import { e, $, toast, konfirmasi, bukaLayer, tutupLayer } from "./ui.js";
import { db, app } from "./firebase-config.js";
import { doc, getDoc, getDocs, updateDoc, setDoc, collection, serverTimestamp, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as H from "./daily-job-hitung.js";
import * as TR from "./daily-job-tracking-hitung.js";
import * as K from "./daily-job-kirim-hitung.js";
import * as P from "./daily-job-pod.js";
import * as A from "./daily-job-kirim-aksi.js";
import { htmlPodBayar } from "./daily-job-tracking.js";
import { tautanBagi } from "./tautan-pendek.js";
import * as D from "./daily-job-dana-hitung.js";
import { biayaBersih, judulBiaya, ribuan, kategoriBiaya } from "./daily-job-catat-hitung.js";
import { pasangBiaya, simpanKategoriBaru } from "./daily-job-biaya-ui.js";
import * as PF from "./daily-job-kirim-performa.js";
import "./daily-job-kirim-tim.js"; // memasang window.DJKTim
import "./daily-job-kirim-laporan.js"; // memasang window.DJKLaporan

let C; // { S, render, jobById, layarHp, formJob, bukaDetail }
export const pasangKirim = (c) => { C = c; };
/** Fitur PR lain mendaftar di sini: HOOK.ba / HOOK.sj / HOOK.ajukan / HOOK.laporan = (job) => void; ubin tampil hanya bila terdaftar. */
export const HOOK = {};
const KS = { f: "semua", arsip: false, bulan: "", ambil: 30, awal: "" };
const rinci = TR.rinci, sekarang = () => new Date();

/* ---------- arsip impor (dj_arsip): dimuat sesuai kebutuhan, bukan bersama daftar aktif ---------- */
const BULAN_MULAI = "2024-01"; // data impor mulai 2024; daftar bulan dibuat dari sini karena isi dj_arsip tidak dibaca sebelum dipilih
const AR = {}; // per kelompok: { bulan: { "YYYY-MM": [job] }, semua: [job] | null, muat: "" | "bulan" | "semua", cek: bool, pilih: bulan bawaan }
const arK = () => { const k = C.S.kelAktif || ""; return (AR[k] = AR[k] || { bulan: {}, semua: null, muat: "", cek: false }); };
const dokArsip = (d) => ({ ...H.dariDok(d.id, d.data()), dariArsip: true });
/** Semua job dj_arsip yang sudah termuat untuk kelompok aktif (tanpa duplikat). */
const arTermuat = () => { const a = arK(), m = new Map(); [...Object.values(a.bulan).flat(), ...(a.semua || [])].forEach((j) => m.set(j.id, j)); return [...m.values()]; };
export const arsipById = (id) => arTermuat().find((j) => j.id === id) || null;
const bulanRentang = () => { const n = new Date(), l = []; for (let y = n.getFullYear(), m = n.getMonth() + 1; ; ) { const b = `${y}-${String(m).padStart(2, "0")}`; if (b < BULAN_MULAI) break; l.push(b); if (--m < 1) { m = 12; y--; } } return l; };
async function muatBulan(b) {
  const a = arK(), kel = C.S.kelAktif; if (!kel || a.bulan[b] || a.semua) return;
  a.muat = "bulan"; C.render();
  try { a.bulan[b] = (await getDocs(query(collection(db, "dj_arsip"), where("kelompokId", "==", kel), where("bulan", "==", b)))).docs.map(dokArsip); } // dua kesamaan: tanpa indeks komposit
  catch (err) { console.warn(err); toast("Arsip bulan ini belum bisa dimuat.", "bahaya"); }
  a.muat = ""; C.render();
}
/** Buka Arsip: bulan bawaan = bulan terbaru yang berisi data (job lama di dj_job atau dj_arsip), dicari mundur dari bulan ini. */
async function bukaArsip() {
  const a = arK(), kel = C.S.kelAktif; if (!kel) return;
  if (a.cek) { if (!KS.bulan && !a.semua) { KS.bulan = a.pilih || ""; C.render(); } return; }
  a.cek = true;
  const ada = new Set(C.S.jobs.filter((j) => j.kelompokId === kel && K.diArsip(j, H.hariIni())).map(A.bulanArsip)); let pilih = "";
  a.muat = "bulan"; C.render();
  try {
    for (const b of bulanRentang()) {
      if (ada.has(b)) { pilih = b; break; }
      if (!a.bulan[b]) a.bulan[b] = (await getDocs(query(collection(db, "dj_arsip"), where("kelompokId", "==", kel), where("bulan", "==", b)))).docs.map(dokArsip);
      if (a.bulan[b].length) { pilih = b; break; }
    }
  } catch (err) { console.warn(err); toast("Arsip belum bisa dimuat.", "bahaya"); a.cek = false; }
  a.muat = ""; a.pilih = pilih; if (KS.arsip && !KS.bulan) KS.bulan = pilih; C.render();
  if (pilih) muatBulan(pilih); // bulan yang terdeteksi dari dj_job belum tentu sudah memuat dj_arsip-nya
}
/** Muat seluruh dj_arsip kelompok sekali per sesi (untuk pencarian teks lintas bulan). */
async function muatSemua() {
  const a = arK(), kel = C.S.kelAktif; if (!kel || a.semua || a.muat === "semua") return;
  a.muat = "semua"; C.render();
  try { a.semua = (await getDocs(query(collection(db, "dj_arsip"), where("kelompokId", "==", kel)))).docs.map(dokArsip); if (KS.arsip) KS.bulan = ""; }
  catch (err) { console.warn(err); toast("Arsip belum bisa dimuat. Coba lagi.", "bahaya"); }
  a.muat = ""; C.render();
}

/* ---------- pembantu tampilan ---------- */
const bahasa = () => (window.ISLBahasa && window.ISLBahasa.baca() === "en" ? "en-GB" : "id-ID");
const fmtW = (w) => { const d = typeof w === "number" ? new Date(w) : new Date(String(w).length === 16 ? w + ":00+07:00" : w); return isNaN(d) ? "" : d.toLocaleString(bahasa(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(".", ":"); };
const tglP = (s) => (s ? new Date(String(s).slice(0, 10) + "T00:00:00Z").toLocaleDateString(bahasa(), { day: "numeric", month: "short", timeZone: "UTC" }) : "–");
const bulanTeks = (ym) => (ym ? new Date(ym + "-01T00:00:00Z").toLocaleDateString(bahasa(), { month: "long", year: "numeric", timeZone: "UTC" }) : "");
const rp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const unitTeks = (j) => (P.internal(j) ? "Internal" : `${rinci(j).vendor} · ${P.cara(j) === "top" ? "TOP" : "Cash"}`);
const IK_KT = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="1.5" style="fill:var(--accent)"/><g style="stroke:#fff;stroke-opacity:.55" stroke-width="1.2">' + [6, 9, 12, 15, 18].map((x) => `<line x1="${x}" y1="8" x2="${x}" y2="16"/>`).join("") + '</g><rect x="2" y="6" width="20" height="12" rx="1.5" fill="none" style="stroke:var(--navy)" stroke-width="1.2"/></svg>';
const ikJdl = (j) => (K.jenisKirim(j) === "distribusi" ? "🚚" : IK_KT);
const ST = { Berjalan: "i", Bermasalah: "no", Selesai: "ok", Dibatalkan: "mu" };
const stJob = (j) => K.statusTurunan(j, sekarang());
const kontRingkas = (j) => { const g = {}; K.kontainerList(rinci(j)).forEach((k) => { const x = `${k.size || "?"}${k.tipe ? " " + k.tipe : ""}`; g[x] = (g[x] || 0) + 1; }); return Object.entries(g).map(([x, n]) => `${n}×${x}`).join(", "); };
const adaDg = (j) => K.kontainerList(rinci(j)).some((k) => k.dg);
const peranSaya = () => { const S = C.S, kel = (S.kelompokSemua || S.kelompok).find((k) => k.id === S.kelAktif); return A.peranKirim(kel, S.u.uid, S.kelola); };
const bisaUbah = () => !C.S.lihatSaja;
export const adalahPeranKirim = () => peranSaya();

/** Ikon tahap satu baris (selesai hijau, berjalan oranye, berikut abu); desktop memakai tanda centang pada yang selesai. */
const tkIk = (j, cek) => { const T = K.tahapDaftar(j), { st } = K.tahapKini(j); return `<div class="dk-ik" role="img" aria-label="${e(T.map((x, k) => `${x.n}: ${st[k] === "d" ? "selesai" : st[k] === "c" ? "berjalan" : "belum"}`).join(", "))}">${T.map((x, k) => `<i class="${st[k] === "d" ? "d" : st[k] === "c" ? "c" : ""}" title="${e(x.n)}">${cek && st[k] === "d" ? "✓" : x.ik}</i>`).join("")}</div>`; };
const slaChip = (j) => { const s = A.slaJob(j, sekarang()); if (!s) return ""; const n = Math.abs(Math.round(s.sisa)); return `<span class="dk-chip dk-chip--${s.level >= 2 ? "no" : s.level === 1 ? "w" : "ok"}">${s.sisa > 0 ? `SLA sisa ${n} jam` : `Lewat SLA ${n} jam`}</span>`; };
const chipPerhatian = (j, tanpaSla) => A.perhatian(j, sekarang()).filter(([t]) => !(tanpaSla && /^(SLA sisa|Lewat SLA)/.test(t))).map(([t, k]) => `<span class="dk-chip dk-chip--${k}">${e(t)}</span>`).join("");

/* ---------- daftar (keputusan 35, 40, 41, 51) ---------- */
function itemHtml(j, arsip) {
  const r = rinci(j), st = arsip ? "Selesai" : stJob(j), c = arsip ? "" : st === "Bermasalah" ? "bad" : st === "Selesai" ? "done" : A.perhatian(j, sekarang()).length ? "warn" : "", kt = K.kontainerList(r).length;
  const meta = kt ? `<b>${e(kontRingkas(j))}</b>${r.consignee ? " · " + e(r.consignee) : ""}${r.bl ? " · B/L " + e(r.bl) : ""}${r.tps ? " · " + e(r.tps) : ""}${adaDg(j) ? ' <span class="dk-chip dk-chip--no">⚠ DG</span>' : ""}` : e([K.armadaLabel(r) || j.kategori, unitTeks(j)].filter(Boolean).join(" · "));
  return `<div class="dk-it${c ? " dk-it--" + c : ""}${arsip ? " dk-it--arsip" : ""}" role="button" tabindex="0" data-dk="buka" data-id="${e(j.id)}">
    <div class="dk-c1"><div class="dk-h"><span class="dk-trk dk-trk--${arsip ? "mu" : ST[st]}" role="img" aria-label="${e(arsip ? "Arsip" : st)}" title="${e(arsip ? "Arsip" : st)}">${ikJdl(j)}</span><div class="dk-nm"><b>${e(j.customer || j.judul)}</b><span class="mu">${e([r.noDo, TR.ruteTeks(j)].filter(Boolean).join(" · "))}</span></div></div>${arsip ? "" : tkIk(j)}</div>
    <div class="dk-c2">${arsip ? '<span class="dk-chip">Arsip</span>' : `<span class="dk-chip dk-chip--${ST[st]} dk-st">${st}</span>`}<div class="mu">${e(tglP(j.tglSelesai || r.tglKirim || j.tglMasuk))}</div></div>
    <div class="dk-c3"><span class="mu"><span class="dk-chip">${e(K.jenisKirim(j) === "distribusi" ? "Distribusi" : "Trailer")}</span> ${meta}</span></div>
    <div class="dk-c4">${arsip ? "" : chipPerhatian(j)}</div></div>`;
}
export function htmlDaftarKirim() {
  const S = C.S, q = S.cari.trim(), a = arK(), sub = (j) => !S.sub || TR.subdivisiDari(j.kategori) === S.sub;
  const base = [...S.jobs.filter((j) => (!S.kelAktif || j.kelompokId === S.kelAktif) && sub(j)), ...arTermuat().filter(sub)];
  const D = A.dataKirim(base, { f: KS.f, arsip: KS.arsip, bulan: KS.bulan, q, ambil: KS.ambil }, sekarang()), adm = A.bolehAdmin(peranSaya());
  const chips = [...A.FILTER, ...(KS.f === "setuju" || D.n.setuju ? [["setuju", "Tunggu setuju"]] : [])].map(([k, t]) => `<button type="button" class="dk-fc${!KS.arsip && KS.f === k ? " on" : ""}" data-dk="f" data-v="${k}" aria-pressed="${!KS.arsip && KS.f === k}">${t} <em>${D.n[k] ?? 0}</em></button>`).join("");
  const arsipChip = `<button type="button" class="dk-fc dk-fc--arsip${KS.arsip ? " on" : ""}" data-dk="arsip" aria-pressed="${KS.arsip}">🗄 Arsip${a.semua ? ` <em>${D.nArsip}</em>` : ""}</button>`;
  const bln = KS.arsip ? `<div class="dk-bln"><label>Bulan <select data-dk="bulan" aria-label="Filter bulan arsip">${a.semua ? '<option value="">Semua bulan</option>' : ""}${[...new Set([...D.bulanList, ...bulanRentang()])].sort().reverse().map((b) => `<option value="${e(b)}"${KS.bulan === b ? " selected" : ""}>${e(bulanTeks(b))}</option>`).join("")}</select></label><span class="mu">Arsip hanya dibaca. Data lama dari impor dan pengiriman selesai lebih dari 30 hari.</span></div>` : "";
  const tot = KS.arsip ? D.total : D.n.semua;
  const kosong = a.muat ? `<div class="dk-kosong" role="status">Memuat arsip…</div>` : `<div class="dk-kosong">${KS.arsip ? "Arsip kosong untuk filter ini." : q ? "Tidak ada pengiriman yang cocok." : KS.f === "Dibatalkan" ? "Belum ada pengiriman yang dibatalkan." : "Tidak ada pengiriman di sini." + (adm && bisaUbah() ? " Ketuk Catat order untuk mencatat pengiriman baru." : "")}</div>`;
  const cariAr = q && !a.semua ? `<div class="dk-cariar"><button type="button" class="dk-btn dk-btn--s" data-dk="ar-semua"${a.muat ? " disabled" : ""}>${a.muat === "semua" ? "Memuat seluruh arsip…" : "Cari di semua arsip"}</button><span class="mu">Arsip impor dimuat per bulan. Tombol ini memuat seluruhnya sekali, lalu pencarian mencakup semua bulan.</span></div>` : "";
  const ar = D.dariArsip.length ? `<div class="dk-sec"><b>Dari arsip</b><span class="mu">${D.dariArsip.length}</span></div><div class="dk-list">${D.dariArsip.map((j) => itemHtml(j, true)).join("")}</div>` : "";
  return `<div class="dk-daftar"><div class="dk-fs" role="group" aria-label="Filter status">${chips}${arsipChip}</div>${bln}
    <div class="dk-sum"><b>${q || KS.arsip ? `${D.total} dari ${tot}` : `${D.total} pengiriman`}</b><span class="mu">${KS.arsip ? "Arsip · terbaru dulu" : "Distribusi dan Trailer · perlu perhatian dulu"}</span></div>
    ${cariAr}<div class="dk-list">${D.l.map((j) => itemHtml(j, KS.arsip)).join("") || kosong}</div>${D.total > D.l.length ? `<button type="button" class="dk-lagi" data-dk="lagi">Tampilkan lebih banyak (${D.total - D.l.length})</button>` : ""}${ar}</div>`;
}

/* ---------- beranda HP (desain C) dan Tugas hari ini ---------- */
const lbLanjut = (nx) => nx.label;
function kartuBeranda(j) {
  const nx = A.langkahBerikut(j), st = stJob(j), ph = A.perhatian(j, sekarang()), lewat = A.lewatSla(j, sekarang());
  return `<div class="dk-cd ${st === "Bermasalah" || lewat ? "bad" : ""}"><div class="dk-cd__t" data-dk="buka" data-id="${e(j.id)}" role="button" tabindex="0"><div style="min-width:0"><div class="dk-h"><span class="dk-trk dk-trk--${ST[st]}" role="img" aria-label="${st}">${ikJdl(j)}</span><div class="dk-nm"><b>${e(j.customer || j.judul)}</b><span class="mu">${e([rinci(j).noDo, TR.ruteTeks(j)].filter(Boolean).join(" · "))}</span></div></div>${tkIk(j)}</div><div class="dk-cd__r">${ph.length ? `<span class="dk-chip dk-chip--${ph[0][1]}">${e(ph[0][0])}</span>` : `<span class="dk-chip dk-chip--${ST[st]}">${st}</span>`}${ph.length > 1 ? `<span class="mu dk-kecil">+${ph.length - 1}</span>` : ""}</div></div>
    ${bisaUbah() ? `<button type="button" class="dk-cd__f" data-dk="lanjut" data-id="${e(j.id)}"><span>Langkah berikut</span><b>${e(lbLanjut(nx))} →</b></button>` : ""}</div>`;
}
const salam = (n) => { const h = +new Date(Date.now() + 7 * 36e5).toISOString().slice(11, 13); return `Selamat ${h < 11 ? "pagi" : h < 15 ? "siang" : h < 19 ? "sore" : "malam"}, ${n}`; };

/* ---------- Beranda Admin/Head (kesepakatan tracking-beranda-performa.md): Hari ini + Tanggal penting + Performa periode ---------- */
const BS = { per: "bulan", dari: "", sampai: "", menu: false, seg: "kirim", lain: false };
const tglT = (s) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString(bahasa(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const rpJt = (v) => (v >= 1e9 ? `Rp ${(v / 1e9).toFixed(2).replace(".", ",")} M` : `Rp ${Math.round(v / 1e6)} jt`);
const rentangBs = () => PF.rentangPeriode(BS.per, BS.dari, BS.sampai, H.hariIni());
const PER_TEKS = { hari: "Hari ini", minggu: "Minggu ini", bulan: "Bulan ini" };
/** Muat dj_arsip bulan-bulan itu (sekali per bulan per sesi); mengembalikan semua job arsip bulan tersebut. Tanpa render. */
async function ambilBulan(bs) {
  const a = arK(), kel = C.S.kelAktif; if (!kel) return [];
  for (const b of bs.filter((x) => x >= BULAN_MULAI && !a.bulan[x] && !a.semua)) {
    try { a.bulan[b] = (await getDocs(query(collection(db, "dj_arsip"), where("kelompokId", "==", kel), where("bulan", "==", b)))).docs.map(dokArsip); }
    catch (err) { console.warn(err); a.bulan[b] = []; toast("Arsip bulan ini belum bisa dimuat.", "bahaya"); }
  }
  return a.semua ? a.semua.filter((j) => bs.includes(A.bulanArsip(j))) : bs.flatMap((b) => a.bulan[b] || []);
}
/** Job kelompok aktif + arsip termuat, tanpa duplikat. */
const semuaJob = () => { const m = new Map(); [...C.S.jobs.filter((j) => !C.S.kelAktif || j.kelompokId === C.S.kelAktif), ...arTermuat()].forEach((j) => m.set(j.id, j)); return [...m.values()]; };
function pastikanArsip(r) {
  const a = arK(), perlu = [...new Set([...PF.bulanDalam(r), ...PF.bulanDalam(PF.periodeSebelum(r))])].filter((x) => x >= BULAN_MULAI && !a.bulan[x] && !a.semua), kunci = perlu.join(); if (!perlu.length || a.minta === kunci) return;
  a.minta = kunci; ambilBulan(perlu).then(() => C.render());
}
/** Anggota aktif kelompok + peran Tracking-nya (untuk skor Tim); anggota dimuat sekali saat segmen Tim dibuka. */
function anggotaTim() {
  const S = C.S, kid = S.kelAktif, kel = (S.kelompokSemua || S.kelompok).find((k) => k.id === kid), t = S.tim && S.tim[kid];
  if (!t && C.muatTim && kid) C.muatTim(kid).then(() => C.render());
  const m = new Map(); ((t && t.anggota) || []).filter((a) => a.status === "aktif").forEach((a) => m.set(a.uid, { uid: a.uid, nama: a.nama, peran: A.peranKirim(kel, a.uid, false) }));
  ((kel && kel.kepala) || []).forEach((u) => { if (!m.has(u)) m.set(u, { uid: u, nama: u === S.u.uid ? S.u.nama || "Head" : "Head", peran: "head" }); });
  if (!m.has(S.u.uid)) m.set(S.u.uid, { uid: S.u.uid, nama: S.u.nama || "", peran: peranSaya() });
  return [...m.values()];
}
const delta = (x, y, sat, balik) => { if (x == null) return '<i class="z">–</i>'; if (!y) return '<i class="z">belum ada pembanding</i>'; const d = x - y; if (!d) return '<i class="z">sama</i>'; const p = sat === "%" ? d : Math.round((d / y) * 100), naik = d > 0; return `<i class="${(balik ? naik : !naik) ? "n" : "p"}">${naik ? "▲" : "▼"} ${Math.abs(p)}${sat === "%" ? " poin" : "%"}</i>`; };
const kpi = (n, l, ub, c) => `<div style="--c:${c}"><b>${n}</b><span>${l}</span>${ub}</div>`;
function htmlTren(A_) {
  const m = PF.perMinggu(A_), mx = Math.max(1, ...m.map((x) => Math.max(x.d, x.t)));
  const isi = m.length < 2 ? `<div class="dk-kosong">${m.length ? "Periode terlalu pendek untuk tren mingguan." : "Belum ada pengiriman di periode ini."}</div>` : `<div class="dk-tr">${m.map((x) => `<div title="${x.d} Distribusi, ${x.t} Trailer"><u style="height:${(x.d / mx) * 100}%;background:var(--navy)"></u><u style="height:${(x.t / mx) * 100}%;background:var(--accent)"></u><span>${x.k.slice(8)}/${+x.k.slice(5, 7)}</span></div>`).join("")}</div>`;
  return `<div class="dk-kt"><div class="dk-sec"><b>Pengiriman per minggu</b><span class="mu dk-lg"><i style="background:var(--navy)"></i>Distribusi <i style="background:var(--accent)"></i>Trailer</span></div>${isi}</div>`;
}
function htmlJenis(A_) {
  const c = PF.perJenis(A_), mx = Math.max(1, ...c.map((x) => x[1]));
  return `<div class="dk-kt"><div class="dk-sec"><b>Per jenis</b></div>${c.map(([n, v]) => `<div class="dk-bar"><span>${e(n)}</span><div class="dj-bar"><i style="width:${Math.round((v / mx) * 100)}%"></i></div><b>${v}</b></div>`).join("") || '<div class="dk-kosong">Belum ada pengiriman di periode ini.</div>'}</div>`;
}
function htmlPerforma(jobs, peran, hp) {
  const r = rentangBs(), now = sekarang(), h = PF.hitungPeriode(jobs, r, now), p = PF.hitungPeriode(jobs, PF.periodeSebelum(r), now), judul = PER_TEKS[BS.per] || `${tglP(r[0])} – ${tglP(r[1])}`;
  const sub = r[0] === r[1] ? tglT(r[0]) : `${tglP(r[0])} – ${tglT(r[1])}`;
  const menu = `<span class="dk-pmn"><button type="button" class="dk-pbtn" data-dk="per-menu" aria-haspopup="menu" aria-expanded="${BS.menu}">📅 <span>${e(judul)}</span> ▾</button>${BS.menu ? `<div class="dk-pmn__l" role="menu">${[...Object.entries(PER_TEKS), ["rentang", "Rentang tanggal…"]].map(([k, t]) => `<button type="button" role="menuitemradio" aria-checked="${BS.per === k}" class="${BS.per === k ? "on" : ""}" data-dk="per" data-v="${k}">${t}</button>`).join("")}</div>` : ""}</span>`;
  const rg = BS.per === "rentang" ? `<div class="dk-rg"><input type="date" data-dk="per-dari" value="${e(r[0])}" aria-label="Dari"><span class="mu">–</span><input type="date" data-dk="per-sampai" value="${e(r[1])}" aria-label="Sampai"></div>` : "";
  const seg = `<div class="dk-seg" role="tablist">${[["kirim", "Data pengiriman"], ["tim", "Tim tracking"]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${BS.seg === k}" class="${BS.seg === k ? "on" : ""}" data-dk="seg" data-v="${k}">${t}</button>`).join("")}</div>`;
  let isi;
  if (BS.seg === "tim") isi = window.DJKTim ? window.DJKTim.html({ jobs, peran, uid: C.S.u.uid, pengguna: anggotaTim(), rentang: [new Date(r[0] + "T00:00:00+07:00"), new Date(r[1] + "T23:59:59+07:00")], gaya: "2" }) : '<div class="dk-kosong">Skor tim belum tersedia.</div>';
  else isi = `${h.arsip ? '<div class="mu dk-kecil">Termasuk data arsip impor.</div>' : ""}<div class="dk-kp">${kpi(h.n, "Pengiriman", delta(h.n, p.n), "var(--navy)")}${kpi(h.sla == null ? "–" : h.sla + "%", "Tepat SLA", delta(h.sla, p.sla, "%"), "var(--success)")}${kpi(h.mas, "Bermasalah", delta(h.mas, p.mas, "", 1), "var(--danger)")}${kpi(rpJt(h.biaya), "Biaya (cost)", `<i class="z">${h.n ? rpJt(h.biaya / h.n) + " / kirim" : "–"}</i>`, "var(--accent)")}</div><div class="dk-pg">${htmlTren(h.A)}${htmlJenis(h.A)}</div>`;
  return `<section class="dk-perf"><div class="dk-pk"><div><small>Performa</small><b>${e(judul)}</b><div class="mu dk-kecil">${e(sub)}</div></div>${menu}</div>${rg}${seg}${isi}${hp ? '<button type="button" class="dk-btn dk-btn--a" data-dk="laporan">⬇ Laporan</button>' : ""}</section>`;
}
function htmlAgenda(arm, n) {
  const l = PF.tanggalPenting(arm, H.hariIni()), tampil = l.slice(0, n);
  const chip = (x) => `<span class="dk-chip dk-chip--${x.sisa < 0 ? "no" : x.sisa <= 7 ? "w" : ""}">${x.sisa < 0 ? `Lewat ${-x.sisa} hari` : x.sisa === 0 ? "Hari ini" : `${x.sisa} hari`}</span>`;
  const ket = (x) => (x.kunci === "servis" ? [x.tgl && "jadwal " + tglP(x.tgl), x.sisaKm != null && (x.sisaKm <= 0 ? `lewat ${-x.sisaKm} km` : `sisa ${x.sisaKm} km`)].filter(Boolean).join(" · ") || "Catat servis di Armada" : `Berlaku ${tglP(x.tgl)} · perpanjang di Armada`);
  return `<div class="dk-agenda"><div class="dk-sec"><b>Tanggal penting</b><span class="mu">30 hari ke depan</span></div>${tampil.map((x) => `<button type="button" class="dk-ag${x.sisa < 0 ? " lw" : ""}" data-dk="ke-armada"><span class="dk-ag__d"><b>${x.tgl ? +x.tgl.slice(8) : "–"}</b><small>${x.tgl ? tglP(x.tgl).split(" ")[1] || "" : ""}</small></span><span class="dk-ag__i"><span class="dk-ag__t"><b>${x.jenis}</b>${chip(x)}</span><span class="dk-ag__m"><span class="dk-nop" data-no-i18n>${e(x.plat)}</span><span class="mu">${e(ket(x))}</span></span></span></button>`).join("") || '<div class="dk-kosong">Tidak ada tanggal penting dalam 30 hari ke depan.</div>'}${l.length > n ? `<button type="button" class="dk-lagi" data-dk="ke-armada">Lihat ${l.length - n} lainnya di Armada</button>` : ""}</div>`;
}
/** Beranda Admin/Head, HP dan desktop. Kolom kiri/atas: Hari ini; kolom kanan/bawah: Performa periode. */
export function htmlBeranda() {
  const S = C.S, hp = C.layarHp(), jobs = S.jobs.filter((j) => !S.kelAktif || j.kelompokId === S.kelAktif), now = sekarang(), kp = A.hitungKpi(jobs, now), tg = A.tugasHariIni(jobs, now), peran = peranSaya(), ubah = bisaUbah() && A.bolehAdmin(peran);
  const arm = (S.armada || []).filter((k) => !S.kelAktif || k.kelompokId === S.kelAktif), r = rentangBs(); pastikanArsip(r);
  const mini = [["Berjalan", "Berjalan", kp.berjalan, "--c:var(--accent)"], ["Bermasalah", "Bermasalah", kp.masalah, "--c:var(--danger)"], ["Selesai", "Selesai", kp.selesai, "--c:var(--success)"], ["setuju", "Menunggu", kp.tunggu, "--c:var(--navy)"]];
  const qa = [...(ubah ? [["catat", "➕", "Catat order"], ["hook", "💳", "Ajukan dana", "ajukan"]] : []), ...(HOOK.ba ? [["hook", "📝", "Berita acara", "ba"]] : []), ...(HOOK.bast ? [["hook", "📋", "BAST & inspeksi", "bast"]] : [])]; // BA dan BAST lewat HOOK
  const nama = (S.u.nama || "").split(" ")[0] || "", tgs = new Date().toLocaleDateString(bahasa(), { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
  const lihat = hp && !BS.lain ? tg.slice(0, 2) : tg;
  const kepala = hp ? "" : `<div class="dk-ber__kep"><span class="mu">${e(tgs)} · ${e(salam(nama))}</span><span class="dk-ber__ab">${A.bolehAdmin(peran) ? '<button type="button" class="dk-btn dk-btn--a" data-dk="laporan">⬇ Laporan</button>' : ""}${HOOK.bast ? '<button type="button" class="dk-btn" data-dk="hook" data-v="bast"><span aria-hidden="true">📋</span> BAST & inspeksi</button>' : ""}${ubah ? '<button type="button" class="dk-btn" data-dk="qa-catat"><span aria-hidden="true">➕</span> Catat order</button>' : ""}</span></div>`;
  const hari = `<div class="dk-hari">${hp ? `<span class="mu">${e(tgs)}</span><b class="dk-hari__s">${e(salam(nama))}</b>` : ""}<div class="dk-hari__b"><div class="dk-ring" style="--p:${kp.pct}%" data-animasi-persen><div><b>${kp.pct}%</b>tepat SLA</div></div><div class="dk-mini">${mini.map(([v, l, n, c]) => `<button type="button" data-dk="kpi" data-v="${v}" style="${c}"><b>${n}</b><span>${l}</span></button>`).join("")}</div></div></div>`;
  return `<div class="dk-hp dk-ber">${kepala}<div class="dk-ber__ki">${hari}${kp.lewat.length ? `<div class="dk-al" role="alert" data-penting>⚠ ${kp.lewat.length} lewat SLA: ${kp.lewat.map((j) => `<b>${e(rinci(j).noDo || j.customer)}</b>`).join(", ")}</div>` : ""}
    ${hp ? `<div class="dk-qa" style="--n:${qa.length}">${qa.map(([a, ik, l, h]) => `<button type="button" data-dk="${a === "hook" ? "hook" : "qa-" + a}"${h ? ` data-v="${h}"` : ""}><i>${ik}</i>${l}</button>`).join("")}</div>` : ""}
    <div class="dk-sec"><b>Perlu langkah</b><span class="mu">${tg.length} pengiriman</span></div>${lihat.map(kartuBeranda).join("") || '<div class="dk-kosong">Semua beres untuk hari ini.</div>'}${hp && tg.length > 2 ? `<button type="button" class="dk-lagi" data-dk="lain">${BS.lain ? "Sembunyikan" : `Lihat ${tg.length - 2} lainnya`}</button>` : ""}
    ${htmlAgenda(arm, hp ? 3 : 5)}</div><div class="dk-ber__ka">${htmlPerforma(semuaJob(), peran, hp)}</div></div>`;
}
/** Tugas hari ini (Ops utama; Admin/Head cadangan): satu tombol Langkah berikut per pengiriman. */
export function htmlTugasHari() {
  const S = C.S, jobs = S.jobs.filter((j) => !S.kelAktif || j.kelompokId === S.kelAktif), now = sekarang(), tg = A.tugasHariIni(jobs, now), peran = peranSaya(), lew = tg.filter((j) => A.lewatSla(j, now));
  const kartu = (j) => {
    const r = rinci(j), nx = A.langkahBerikut(j), ubah = bisaUbah(), st = stJob(j);
    return `<div class="dk-tg"><div class="dk-tg__h"><div class="dk-h"><span class="dk-trk dk-trk--${ST[st]}" role="img" aria-label="${st}">${ikJdl(j)}</span><div class="dk-nm"><b>${e(j.customer || j.judul)}</b><span class="mu">${e([K.jenisKirim(j) === "distribusi" ? "Distribusi" : "Trailer", r.noDo, r.plat, r.driver].filter(Boolean).join(" · "))}</span></div></div><button type="button" class="dk-btn dk-btn--s" data-dk="buka" data-id="${e(j.id)}">Detail</button></div>
      <div class="dk-tg__s">${slaChip(j) + chipPerhatian(j, true) || `<span class="dk-chip dk-chip--${ST[st]}">${st}</span>`}</div>${tkIk(j, !C.layarHp())}
      ${ubah ? `<button type="button" class="dk-btn dk-btn--a dk-btn--big" data-dk="lanjut" data-id="${e(j.id)}">${e(lbLanjut(nx))}</button>` : ""}
      ${ubah ? `<div class="dk-tg__a" style="--n:${HOOK.ajukan ? 4 : 3}"><button type="button" class="dk-btn dk-btn--s" data-dk="tautan" data-id="${e(j.id)}" data-v="driver">💬 Tautan driver</button><button type="button" class="dk-btn dk-btn--s" data-dk="tautan" data-id="${e(j.id)}" data-v="pantau">📍 Pantau customer</button><button type="button" class="dk-btn dk-btn--s" data-dk="kendala" data-id="${e(j.id)}">⚠️ Lapor kendala</button>${HOOK.ajukan ? `<button type="button" class="dk-btn dk-btn--s" data-dk="hook" data-v="ajukan" data-id="${e(j.id)}">💳 Ajukan biaya</button>` : ""}</div>` : ""}</div>`;
  };
  return `<div class="dk-tugas">${lew.length ? `<div class="dk-al" role="alert" data-penting>⚠ ${lew.length} pengiriman lewat SLA: ${lew.map((j) => `<b>${e(rinci(j).noDo || j.customer)}</b>`).join(", ")}</div>` : ""}${peran !== "ops" ? '<div class="dk-info">Mode cadangan: langkah yang Anda catat tercatat atas nama Anda, mewakili Operasional.</div>' : ""}
    ${HOOK.bast || HOOK.ba ? `<div class="dk-bast">${HOOK.bast ? '<button type="button" class="dk-btn dk-btn--s" data-dk="hook" data-v="bast">📋 BAST & inspeksi</button>' : ""}${HOOK.ba ? '<button type="button" class="dk-btn dk-btn--s" data-dk="hook" data-v="ba">📝 Berita acara</button>' : ""}</div>` : ""}<div class="dk-sec"><b>Hari ini</b><span class="mu">${tg.length} pengiriman perlu langkah</span></div>${tg.map(kartu).join("") || '<div class="dk-kosong">Semua beres untuk hari ini.</div>'}</div>`;
}
/** Isi tab "tugas": Admin/Head = Beranda (HP dan desktop); Ops = daftar tugas. */
export const htmlTabTugas = () => (A.bolehAdmin(peranSaya()) ? htmlBeranda() : htmlTugasHari());
/** Nama tab Tracking: Beranda (Admin/Head) atau Tugas hari ini (Ops), lalu Pengiriman; tab Performa lama digabung ke Beranda. */
export function tabKirim(lain) {
  return [["tugas", A.bolehAdmin(peranSaya()) ? "Beranda" : "Tugas hari ini"], ["job", "Pengiriman"], ...lain.filter(([k]) => k !== "job" && k !== "performa")];
}
/** Tab awal sekali per muat: semua peran mulai dari Beranda / Tugas hari ini. */
export function tabAwal() { if (KS.awal === C.S.kelAktif) return; KS.awal = C.S.kelAktif; C.S.tab = "tugas"; }
export const bolehLaporan = () => A.bolehAdmin(peranSaya());

/* ---------- detail (HP desain A, desktop desain C) ---------- */
const R = (ic, l, v, r = "") => `<div class="dk-r"><i>${ic}</i><div><small>${l}</small><b>${v}</b></div>${r}</div>`;
function titikHtml(j, t, i, nx, ubah) {
  const l = t.langkah || {}, sel = !!(l.selesai || t.selesai), cur = nx && nx.tipe === "titik" && nx.i === i, nama = A.LABEL_LK[t.t];
  return `<li class="dk-tp${cur ? " cur" : ""}"><div class="dk-tp__h"><div><span class="dk-chip dk-chip--${t.t === "P" ? "i" : "ok"}">${t.t === "P" ? "Pick up" : "Drop"}</span> <b>${e(t.nama || "–")}</b><div class="mu">${e([t.kota, t.qty].filter(Boolean).join(" · "))}</div></div>${sel ? '<span class="dk-chip dk-chip--ok">✓ Selesai</span>' : ""}</div>
    <div class="dk-lk">${A.LANGKAH.map((x, k) => `<div class="${l[x] || (x === "selesai" && t.selesai) ? "d" : ""}">${e(nama[k].replace(/ di (pick up|drop)/, ""))}<br><b>${e(fmtW(l[x] || (x === "selesai" ? t.selesai : "")) || "–")}</b>${t.oleh && t.oleh[x] ? `<small>${e(t.oleh[x])}</small>` : ""}</div>`).join("")}</div>
    ${ubah && cur ? `<div class="dk-row"><button type="button" class="dk-btn dk-btn--p" data-dk="lanjut" data-id="${e(j.id)}">${e(nx.k === 0 ? "Tiba di lokasi" : nama[nx.k])}</button></div>` : ""}</li>`;
}
function linimasa(j, ubah) {
  const r = rinci(j), nx = A.langkahBerikut(j), distribusi = K.jenisKirim(j) === "distribusi", t = (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D"));
  let isi = "";
  if (distribusi) isi = t.map((x, i) => titikHtml(j, x, (r.titik || []).indexOf(x), nx, ubah)).join("");
  else {
    const L = K.tahapDaftar(j), { st } = K.tahapKini(j), tg = r.tahap || {};
    isi = L.slice(0, -2).map((x, k) => `<li class="dk-tp${st[k] === "c" ? " cur" : ""}"><div class="dk-tp__h"><div><span class="dk-chip dk-chip--${st[k] === "d" ? "ok" : "mu"}">${x.ik} ${e(x.n)}</span><div class="mu">${st[k] === "d" ? e(fmtW(tg[x.k] || (x.k === "ambilkt" && tg.pickup) || (x.k === "empty" && tg.mtreturn) || (x.k === "ambilempty" && tg.ambilmt) || "")) : st[k] === "c" ? "Berikutnya" : "–"}</div></div>${st[k] === "d" ? '<span class="dk-chip dk-chip--ok">✓</span>' : ""}</div>${ubah && nx && nx.tipe === "tahap" && nx.key === x.k ? `<div class="dk-row"><button type="button" class="dk-btn dk-btn--p" data-dk="lanjut" data-id="${e(j.id)}">${e(nx.label)}</button></div>` : ""}</li>`).join("")
      + t.map((x) => `<li class="dk-tp dk-tp--info"><div class="dk-tp__h"><div><span class="dk-chip dk-chip--${x.t === "P" ? "i" : "ok"}">${x.t === "P" ? "Pick up" : "Drop"}</span> <b>${e(x.nama || x.kota || "–")}</b></div></div></li>`).join("");
  }
  const repo = K.jenisKirim(j) === "repo", pf = r.podFisik, pod = `<li class="dk-tp${nx && nx.tipe === "pod" ? " cur" : ""}"><div class="dk-tp__h"><div><span class="dk-chip">${repo ? "EIR" : "POD"}</span> <b>${repo ? "Kontainer diserahkan, EIR diterima" : "Surat jalan tertanda kembali"}</b></div>${P.podKembali(j) ? `<span class="dk-chip dk-chip--ok">✓ diterima ${e(tglP(r.tglPod))}</span>` : ""}</div>${pf ? `<div class="mu">POD fisik diterima ${e(fmtW(pf.w))}${pf.oleh ? " · " + e(pf.oleh) : ""}</div>` : ""}${ubah && nx && nx.tipe === "pod" ? `<div class="dk-row"><button type="button" class="dk-btn dk-btn--p" data-dk="lanjut" data-id="${e(j.id)}">${repo ? "Selesai + EIR" : "POD fisik diterima"}</button></div>` : ""}</li>`;
  return `<div class="dk-card"><h3>${C.layarHp() ? "Perjalanan" : "Linimasa perjalanan"}${t.length && (distribusi || K.jenisKirim(j) === "domestik") ? ` · ${t.length} titik` : ""}</h3><ol class="dk-tl">${isi}${pod}</ol></div>`;
}
function kartuRate(j, adm, ubah) {
  if (!adm) return "";
  const r = rinci(j), c = P.cara(j), tm = K.terminHitung(r.rate || r.cost, r.skema), rs = r.rateStatus, head = peranSaya() === "head", rk = r.rekeningBayar;
  const baris = c === "internal" ? `<div><span>Unit</span><b>Internal</b></div><div><span>Uang jalan</span><b>${e(rp(r.cost))}</b></div>`
    : c === "top" ? `<div><span>Vendor</span><b>${e(r.vendor)}</b></div><div><span>Cara bayar</span><b>TOP (invoice)</b></div>`
    : `<div><span>Vendor</span><b>${e(r.vendor)}${/^(pt|cv|ud)\b/i.test(r.vendor || "") ? " · Badan usaha" : " · Perorangan"}</b></div>${rk ? `<div><span>Rekening</span><b>${e([rk.bank, rk.noRekening].filter(Boolean).join(" "))}${rk.namaPemilik ? " · a.n. " + e(rk.namaPemilik) : ""}</b></div>` : ""}<div><span>Rate pengiriman</span><b>${e(rp(r.rate || r.cost))}</b>${rs === "tunggu" ? ' <span class="dk-chip dk-chip--w">Tunggu setuju Head</span>' : rs === "disetujui" ? ' <span class="dk-chip dk-chip--ok">Disetujui</span>' : ""}</div>`;
  const termin = c === "cash" && Number(r.rate || r.cost) ? tm.map((t) => `<div class="dk-tm"><span>${t.persen}%</span><b>${e(rp(t.nominal))}</b><span class="mu">${t.saat === "awal" ? "Di awal" : "Setelah POD"}</span>${(([x, k]) => `<span class="dk-chip dk-chip--${k} dk-tm__s">${x}</span>`)(statusTermin(j, t))}</div>`).join("") : "";
  const setuju = rs === "tunggu" && head && ubah && j.status !== "batal" ? `<div class="dk-row"><button type="button" class="dk-btn dk-btn--ok" data-dk="setuju" data-id="${e(j.id)}">Setujui rate</button></div>` : "";
  const bayar = !P.internal(j) ? htmlPodBayar(j, ubah, K.terkirim(j) || P.podKembali(j), 0) : "";
  const bt = biayaBersih(r.biayaTambahan);
  // Biaya tambahan (rate beli, bukan harga jual): hanya admin/Head yang melihat dan mengubah; Ops tidak sampai ke kartu ini.
  const biaya = (bt.length || ubah) ? `<div class="dk-bt"><div class="dk-dana__h"><div><b>Biaya tambahan</b><div class="mu">${e(judulBiaya(bt) || "Belum ada")}</div></div>${ubah && j.status !== "batal" ? `<button type="button" class="dk-btn dk-btn--s" data-dk="biaya" data-id="${e(j.id)}">${bt.length ? "Ubah" : "+ Tambah"}</button>` : ""}</div>${bt.length ? `<div class="dk-kv">${bt.map((b) => `<div><span data-no-i18n>${e(b.kat)}</span><b>${e(rp(b.nom))}</b></div>`).join("")}</div>` : ""}</div>` : "";
  return `<div class="dk-card"><h3>Biaya (cost)</h3><div class="dk-kv">${baris}</div>${termin}${biaya}${setuju}${bayar}</div>`;
}
const STD = { tunggu: ["Menunggu persetujuan", "w"], disetujui: ["Disetujui", "ok"], ditanya: ["Ditanya", "i"], ditolak: ["Ditolak", "no"] };
/** Biaya tambahan pengiriman: pengajuan dana (dj_dana) yang tertaut job ini. */
function kartuDana(j, ubah) {
  if (!ubah) return "";
  const l = (C.S.detail && C.S.detail.id === j.id && C.S.detail.dana) || [];
  const baris = l.map((p) => { const [t, k] = STD[p.status] || [p.status || "–", "mu"]; return `<div class="dk-dn"><span class="dk-chip dk-chip--${k}">${e(t)}</span><div><b>${e(p.kategori || "–")}</b> · <span class="dk-num">${e(rp(p.nominal))}</span><div class="mu">${e([D.JENIS[p.jenis], p.keterangan, (p.dibayarKe || {}).nama].filter(Boolean).join(" · "))}</div></div></div>`; }).join("");
  return `<div class="dk-card"><div class="dk-dana__h"><h3>Pengajuan dana</h3>${HOOK.ajukan ? `<button type="button" class="dk-btn dk-btn--s" data-dk="hook" data-v="ajukan" data-id="${e(j.id)}">+ Ajukan</button>` : ""}</div>${baris || '<p class="mu">Belum ada. TKBM, tol, parkir, atau inap diajukan di sini dengan foto nota.</p>'}</div>`;
}
/** Berita acara (BA kejadian) tertaut job ini: tiap baris membuka BA itu; tombol + membuat BA baru dari job. */
function kartuBa(j, ubah) {
  const l = ((C.S.detail && C.S.detail.id === j.id && C.S.detail.ba) || []).slice().sort((a, b) => (+b.dibuat || 0) - (+a.dibuat || 0));
  if (!HOOK.ba || (!ubah && !l.length)) return "";
  const baris = l.map((d) => `<button type="button" class="dk-dn dk-ba" data-dk="hook" data-v="ba" data-id="${e(j.id)}" data-ba="${e(d.id)}"><span class="dk-chip dk-chip--${d.status === "terbit" ? "ok" : "mu"}">${d.status === "terbit" ? "Terbit" : "Draf"}</span><div><b>${e(d.sub || "Berita acara")}</b><div class="mu">${e(d.status === "terbit" ? d.no : "Belum bernomor")}</div></div></button>`).join("");
  return `<div class="dk-card"><div class="dk-dana__h"><h3>Berita acara</h3>${ubah ? `<button type="button" class="dk-btn dk-btn--s" data-dk="hook" data-v="ba" data-id="${e(j.id)}">+ Buat BA</button>` : ""}</div>${baris || '<p class="mu">Belum ada. Kecelakaan, kargo rusak, kehilangan, atau klaim asuransi dibuat dari sini.</p>'}</div>`;
}
/** Status termin dari data job: Ditahan (rate belum disetujui), Tunggu POD fisik, Jatuh tempo, Belum jatuh tempo. */
const statusTermin = (j, t) => { const r = rinci(j); if (r.rateStatus === "tunggu") return ["Ditahan", "w"]; if (((r.termin || []).find((x) => x && x.ke === t.ke) || {}).status === "diminta") return ["Diminta, tunggu POD fisik", "w"]; if (t.saat === "awal") return ["Jatuh tempo", "i"]; return P.podKembali(j) ? ["Jatuh tempo", "i"] : K.terkirim(j) ? ["Tunggu POD fisik", "w"] : ["Belum jatuh tempo", "mu"]; };
function detailJalan(j, ubah) {
  const S = C.S, d = S.detail || {}, k = d.kendala || (rinci(j).kendala || []).map((x) => ({ id: x.id, teks: x.teks, w: x.w, status: x.selesai ? "selesai" : "buka" })), adm = A.bolehAdmin(peranSaya());
  return k.filter((x) => x.status !== "selesai").map((x) => `<div class="dk-al"><b>Kendala ${e(fmtW(x.waktu || x.w || x.dibuat))}${x.kategori ? ": " + e(x.kategori) : ""}</b><br>${e(x.teks || "")}${adm && ubah ? `<div class="dk-row"><button type="button" class="dk-btn dk-btn--s" data-dk="kendala-selesai" data-id="${e(j.id)}" data-v="${e(x.id)}">Tandai selesai</button></div>` : ""}</div>`).join("");
}
export function htmlDetailKirim(j) {
  const hp = C.layarHp(), r = rinci(j), peran = peranSaya(), adm = A.bolehAdmin(peran), arsip = K.diArsip(j, H.hariIni()), ubah = bisaUbah() && !arsip, nx = ubah ? A.langkahBerikut(j) : null, st = stJob(j), T = K.tahapDaftar(j), { i: ti } = K.tahapKini(j), k_ = Math.min(ti, T.length - 1);
  const td = r.tautanDriver, it = A.infoTautan(td), pos = r.posisi, kont = K.kontainerList(r), jn = K.jenisKirim(j), tr = jn !== "distribusi";
  const info0 = [
    R("👤", "Driver", e([r.driver, r.plat].filter(Boolean).join(" · ") || "–"), r.waDriver ? `<a class="dk-ic" href="tel:${e(A.nomorWa(r.waDriver))}" aria-label="Telepon driver">📞</a>` : ""),
    R("🤝", "Unit", e([unitTeks(j), K.armadaLabel(r)].filter(Boolean).join(" · "))),
    ...(ubah ? [R("💬", "Tautan driver", td && td.token ? `Terkirim ${e(fmtW(td.terkirim || td.dibuat) || "")}${td.terkirimUrus ? " · + " + e((r.pengurus && r.pengurus.nama) || "pengurus") : ""}${td.dibuka ? " · dibuka" : ""}` : "Belum dikirim", td && td.token ? `<span class="dk-chip dk-chip--${it.aktif ? "ok" : "mu"}">${e(it.teks)}</span>` : "")] : []),
    R("📍", pos && pos.w ? `Terakhir terlihat ${e(fmtW(pos.w))}` : "Lokasi", pos && pos.lat != null ? `<a href="https://www.google.com/maps?q=${encodeURIComponent(pos.lat + "," + pos.lng)}" target="_blank" rel="noopener">Buka di Google Maps</a>` : "Belum dikirim driver"),
    R("🔴", "Lokasi live", r.liveMaps && /^https:\/\//.test(r.liveMaps.url || "") ? `<a href="${e(r.liveMaps.url)}" target="_blank" rel="noopener noreferrer">Buka</a>` : "Belum dikirim driver"),
    ...(tr ? [r.consignee ? R("🏭", "Pemilik barang (Shipment)", e(r.consignee)) : "", r.entitas || r.fe ? R("🧾", "Entitas · F/E", e([r.entitas, r.fe].filter(Boolean).join(" · "))) : "", r.platKeluar ? R("🚛", "Nopol masuk · keluar", e(`${r.plat || "–"} · ${r.platKeluar}`)) : "", r.forwarder ? R("🏢", "Forwarder", e(r.forwarder)) : "", j.impor ? R("🗂️", "Sumber data", e(`${j.impor.sumber} #${j.impor.baris}`)) : "", r.bl || r.tps ? R("📄", "B/L · TPS asal", e([r.bl, r.tps].filter(Boolean).join(" · "))) : "",  r.doPelayaran ? R("📑", "DO pelayaran · Exp", e(`${r.doPelayaran} · ${r.expDo || "–"}`)) : "", r.depo ? R("🔲", jn === "ekspor" ? "Depo ambil empty" : "Depo pemulangan", e(r.depo)) : "", kont.length ? R("📦", `Kontainer · party ${kont.length}`, kont.map((k) => `${e(`${k.no || "?"} ${k.size}′ ${k.tipe}`)}${k.dg ? ' <span class="dk-dg">⚠ DG</span>' : ""}`).join("<br>")) : ""] : [])].join("");
  // Arsip impor: keterangan asli Excel; No. Invoice menyangkut tagihan, jadi hanya admin/Head.
  const asal = [r.statusAsli && R("📋", "Status asli", e(r.statusAsli)), r.sjEir && R("🧾", "SJ / EIR", e(r.sjEir)), r.noInvoice && adm && R("💰", "No. Invoice", e(r.noInvoice)), r.catatan && R("📝", "Catatan", e(r.catatan))].filter(Boolean).join("");
  const info = info0 + asal;
  const hook = (a, ik, l, h) => (HOOK[h] ? [[ik, l, "hook", "", h]] : []);
  const empty = ubah && A.bisaEmpty(j) ? [["🔲", jn === "impor" ? "Empty dikembalikan" : "Empty diambil", "empty"]] : [];
  const AK = ubah ? [["💬", td && td.token ? "Kirim ulang tautan" : "Tautan driver", "tautan", "driver"], ["📍", "Pantau customer", "tautan", "pantau"], ["⚠️", "Kendala", "kendala"], ...hook("aj", "💳", "Ajukan biaya", "ajukan"), ...empty, ...(adm ? [["✏️", "Ubah No. DO", "ubah-do"], ["🛠", "Ubah pengiriman", "ubah"]] : []), ...hook("sj", "🖨", "Surat jalan", "sj"), ...hook("bast", "📋", "BAST / inspeksi", "bast"), ...hook("ba", "📝", "Berita acara", "ba")] : [];
  const tile = ([ik, l, a, v, h]) => `<button type="button" data-dk="${a}" data-id="${e(j.id)}"${v ? ` data-v="${v}"` : ""}${h ? ` data-v="${h}"` : ""}><i>${ik}</i>${l}</button>`;
  const batalOk = adm && ubah && !K.terkirim(j) && j.status !== "batal", batal = batalOk ? `<button type="button" class="dk-batal" data-dk="batal" data-id="${e(j.id)}">⛔ Batalkan pengiriman</button>` : "";
  const bi = r.batal ? `<div class="dk-al"><b>Dibatalkan</b>${r.batal.oleh ? " oleh " + e(r.batal.oleh) : ""} · ${e(fmtW(r.batal.w))}<br>${e(r.batal.alasan || "")}</div>` : "";
  const ndo = (r.noDoRiwayat || []).length ? `<div class="dk-card"><h3>Riwayat No. DO</h3>${r.noDoRiwayat.map((x) => `<div class="dk-tm"><span class="mu">${e(fmtW(x.w))}</span><b>${e(x.dari || "–")} → ${e(x.ke)}</b><span class="mu">${e(x.oleh || "")}</span></div>`).join("")}</div>` : "";
  const kepala = `<small>${e([jn === "distribusi" ? "Distribusi" : "Trailer", r.noDo, K.armadaLabel(r) || j.kategori, tglP(r.tglKirim || j.tglMasuk)].filter(Boolean).join(" · "))}</small><h3>${e(j.customer || j.judul)}</h3><div class="dk-chips"><span class="dk-chip dk-chip--${ST[st]}">${arsip ? "Arsip · " : ""}${st}</span>${slaChip(j)}</div>${tkIk(j, !hp)}<div class="dk-tk"><b>${e(T[k_].n)}</b> · tahap ${k_ + 1}/${T.length}${T[k_ + 1] ? " · lalu " + e(T[k_ + 1].n) : ""}</div>`;
  const maju = nx ? `<button type="button" class="dk-btn dk-btn--a dk-maju" data-dk="lanjut" data-id="${e(j.id)}">${nx.tipe === "pod" ? "📄" : "📍"} ${e(nx.label)}</button>` : "";
  const baca = arsip ? '<div class="dk-info">Arsip: hanya baca.</div>' : "";
  const kiri = `<div class="dk-hero2">${kepala}</div><div class="dk-card dk-info-k">${info}</div>`;
  if (hp) return `<div class="dk-dt dk-dt--hp"><div class="dk-band dk-band--dt"><button type="button" class="dk-back" data-dk="tutup">‹ Kembali</button>${kepala}</div><div class="dk-card dk-info-k dk-info-k--atas">${info}</div>${baca}${bi}${detailJalan(j, ubah)}${AK.length ? `<div class="dk-qat">${AK.map(tile).join("")}</div>` : ""}${linimasa(j, ubah)}${kartuRate(j, adm, ubah)}${kartuDana(j, ubah)}${kartuBa(j, ubah)}${ndo}${batal}${maju ? `<div class="dk-ft">${maju}</div>` : ""}</div>`;
  return `<div class="dk-dt dk-dt--dk"><div class="dk-bar"><button type="button" class="dk-btn dk-btn--s" data-dk="tutup">‹ Kembali</button><span class="dk-ruang"></span>${AK.length || batal ? `<details class="dk-menu"><summary class="dk-btn dk-btn--s">⚡ Aksi ▾</summary><div>${AK.map(([ik, l, a, v, h]) => `<button type="button" data-dk="${a}" data-id="${e(j.id)}"${v ? ` data-v="${v}"` : ""}${h ? ` data-v="${h}"` : ""}>${ik} ${l}</button>`).join("")}${batal}</div></details>` : ""}${maju}</div>
    ${baca}<div class="dk-kol"><div class="dk-k1">${kiri}${bi}${detailJalan(j, ubah)}${ndo}</div><div class="dk-k2">${linimasa(j, ubah)}</div><div class="dk-k3">${kartuRate(j, adm, ubah)}${kartuDana(j, ubah)}${kartuBa(j, ubah)}</div></div></div>`;
}
/** Dipanggil sesudah detail Tracking dibuka: muat laporan kendala (subkoleksi). */
export async function sesudahBuka(id) {
  if (arsipById(id)) return; // arsip impor: tanpa kendala/dana (subkoleksi dj_job tidak ada)
  try { const r = await getDocs(collection(db, "dj_job", id, "kendala")); if (C.S.detail && C.S.detail.id === id) { C.S.detail.kendala = r.docs.map((d) => ({ id: d.id, ...d.data() })); C.render(); } } catch (err) { console.warn(err); }
  const j = jobById(id); if (!j) return;
  // Berita acara tertaut job ini (dj_dok jenis ba; anggota kelompok membaca).
  try { const S = C.S, r = await getDocs(query(collection(db, "dj_dok"), where("kelompokId", "==", j.kelompokId || ""))); if (S.detail && S.detail.id === id) { S.detail.ba = r.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.jenis === "ba" && (d.data || {}).jobId === id); C.render(); } } catch (err) { console.warn(err); }
  // Aturan dj_dana: kepala/master membaca per kelompok, selain itu hanya pengajuan sendiri.
  try { const S = C.S, f = peranSaya() === "head" ? where("kelompokId", "==", j.kelompokId || "") : where("oleh", "==", S.u.uid), r = await getDocs(query(collection(db, "dj_dana"), where("jobId", "==", id), f)); if (S.detail && S.detail.id === id) { S.detail.dana = r.docs.map((d) => ({ id: d.id, ...d.data() })); C.render(); } } catch (err) { console.warn(err); }
}

/* ---------- aksi: tulis per jalur dari job yang baru dibaca ulang ---------- */
const jobById = (id) => C.jobById(id);
/** Baca ulang job, hitung jalur dengan bangun(job), tulis dengan updateDoc, terapkan ke salinan lokal. bangun mengembalikan jalur, { jalur }, { galat }, { sama }, atau null. */
async function tulis(id, bangun, pesan) {
  const j = jobById(id); if (!j) return false;
  try {
    const s = await getDoc(doc(db, "dj_job", id)); if (!s.exists()) { toast("Pengiriman tidak ditemukan.", "bahaya"); return false; }
    Object.assign(j, H.dariDok(id, s.data()));
    const h = bangun(j); if (!h) return false;
    if (h.galat) { toast(h.galat, "bahaya"); return false; }
    if (h.sama) { toast("Langkah ini sudah tercatat."); C.render(); return false; }
    const jalur = h.jalur || h; await updateDoc(doc(db, "dj_job", id), { ...jalur, diubah: serverTimestamp() }); A.terapkanLokal(j, jalur);
    C.render(); if (pesan) toast(pesan); return true;
  } catch (err) { console.error(err); toast("Belum tersimpan: " + e((err && err.message) || err), "bahaya"); return false; }
}
const nama = () => C.S.u.nama || "";
async function lanjut(id) {
  const j = jobById(id); if (!j) return; const nx = A.langkahBerikut(j); if (!nx) return;
  const w = A.stempel();
  if (nx.tipe === "titik") return tulis(id, (x) => { const n = A.langkahBerikut(x); return !n || n.tipe !== "titik" ? { galat: "Langkah sudah berubah, muat ulang." } : A.jalurLangkah(x, n.i, A.LANGKAH[n.k], w, nama()); }, `${nx.label} · ${w.slice(11)}`);
  if (nx.tipe === "tahap") return tulis(id, (x) => { const n = A.langkahBerikut(x); return !n || n.tipe !== "tahap" ? { galat: "Tahap sudah berubah, muat ulang." } : A.jalurTahap(n.key, w); }, `${nx.label} · ${w.slice(11)}`);
  if (!(await konfirmasi("POD fisik diterima?", "Surat jalan asli tertanda sudah kembali ke kantor.", "Ya, diterima"))) return;
  return tulis(id, (x) => (P.podKembali(x) ? { sama: true } : A.jalurPodFisik(x, w, nama())), "POD fisik tercatat.");
}
const panelKepala = (judul, sub) => `<header class="mr-panel__kepala"><div><h2>${judul}</h2><p class="mr-sub">${e(sub)}</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">✕</button></header>`;
const kaki = (aksi, id, label, bahaya) => `<footer class="mr-panel__kaki dj-kaki"><span class="mr-ruang"></span><button class="mr-btn" data-aksi="tutup-layer">Batal</button><button class="mr-btn ${bahaya ? "dk-bhy" : "mr-btn--utama"}" data-dk="${aksi}" data-id="${e(id)}">${label}</button></footer>`;
const judulJob = (j) => [j.customer, rinci(j).noDo].filter(Boolean).join(" · ");
function panelKendala(id) {
  const j = jobById(id); if (!j) return;
  bukaLayer(`${panelKepala("Lapor kendala", judulJob(j))}<div class="mr-panel__isi"><div class="mr-form dj-form" style="grid-template-columns:1fr"><label class="mr-f"><span>Jenis</span><select id="dk-kk">${["Ban atau mesin", "Macet atau jalan tutup", "Cuaca", "Dokumen atau antrean pelabuhan", "Customer belum siap", "Lainnya"].map((x) => `<option>${x}</option>`).join("")}</select></label><label class="mr-f"><span>Apa yang terjadi</span><textarea id="dk-kt" rows="4" maxlength="400" placeholder="Tulis singkat dan jelas"></textarea></label></div></div>${kaki("kendala-simpan", id, "Kirim laporan")}`);
}
async function simpanKendala(id) {
  const j = jobById(id), teks = (($("#dk-kt") || {}).value || "").trim(), kat = ($("#dk-kk") || {}).value || ""; if (!j) return;
  if (teks.length < 3) return toast("Tulis kendalanya (minimal 3 huruf).", "bahaya");
  const w = A.stempel(), ref = doc(collection(db, "dj_job", id, "kendala"));
  try { await setDoc(ref, { uid: C.S.u.uid, oleh: nama(), teks, kategori: kat, dibuat: Date.now(), waktu: w, status: "buka", dari: "ops" }); }
  catch (err) { console.error(err); return toast("Belum terkirim: " + e((err && err.message) || err), "bahaya"); }
  if (C.S.detail && C.S.detail.id === id) (C.S.detail.kendala = C.S.detail.kendala || []).push({ id: ref.id, teks, kategori: kat, waktu: w, status: "buka" });
  tutupLayer(); await tulis(id, (x) => A.jalurKendala(x, ref.id, teks, w), "Kendala dilaporkan ke Head.");
}
async function selesaiKendala(id, kid) {
  if (!(await konfirmasi("Tandai kendala selesai?", "Laporan ini tidak lagi dihitung sebagai masalah.", "Tandai selesai"))) return;
  try { await updateDoc(doc(db, "dj_job", id, "kendala", kid), { status: "selesai", selesaiOleh: nama(), selesaiW: A.stempel() }); } catch (err) { console.error(err); return toast("Belum tersimpan: " + e((err && err.message) || err), "bahaya"); }
  const d = C.S.detail; if (d && d.id === id && d.kendala) d.kendala.forEach((x) => { if (x.id === kid) x.status = "selesai"; });
  await tulis(id, (x) => A.jalurKendalaSelesai(x, kid), "Kendala ditandai selesai.");
}
function panelDo(id) {
  const j = jobById(id); if (!j) return; const r = rinci(j);
  bukaLayer(`${panelKepala("Ubah No. DO", judulJob(j))}<div class="mr-panel__isi"><div class="mr-form dj-form" style="grid-template-columns:1fr"><label class="mr-f"><span>No. DO baru</span><input id="dk-do" value="${e(r.noDo || "")}" maxlength="60" autocomplete="off"></label><p class="mr-sub">Perubahan tercatat di riwayat (nomor lama, baru, siapa, kapan).</p></div></div>${kaki("ubah-do-simpan", id, "Simpan No. DO")}`);
}
let biayaDraf = [];
const kelJob = (j) => C.S.kelompok.find((x) => x.id === j.kelompokId), jenisBiayaJob = (j) => (K.jenisKirim(j) === "distribusi" ? "distribusi" : "trailer");
function panelBiaya(id) {
  const j = jobById(id); if (!j) return;
  biayaDraf = biayaBersih(rinci(j).biayaTambahan).map((b) => ({ kat: b.kat, nom: ribuan(b.nom) }));
  bukaLayer(`${panelKepala("Biaya tambahan", judulJob(j))}<div class="mr-panel__isi"><div class="ct-bw" id="dk-bi"></div></div>${kaki("biaya-simpan", id, "Simpan biaya")}`);
  pasangBiaya($("#dk-bi"), biayaDraf, kategoriBiaya(kelJob(j), jenisBiayaJob(j)));
}
async function simpanBiaya(id) {
  const j = jobById(id);
  if (await tulis(id, () => ({ "rinci.biayaTambahan": biayaBersih(biayaDraf) }), "Biaya tambahan disimpan.")) { if (j) await simpanKategoriBaru(kelJob(j), jenisBiayaJob(j), biayaDraf); tutupLayer(); }
}
async function simpanDo(id) {
  const baru = (($("#dk-do") || {}).value || "").trim(), w = A.stempel(); let ada = false;
  if (!baru) return toast("Isi No. DO.", "bahaya");
  const ok = await tulis(id, (x) => { const h = A.jalurNoDo(x, baru, nama(), w); ada = !!h; return h; }, "No. DO diperbarui.");
  if (ok || !ada) tutupLayer();
}
function panelBatal(id) {
  const j = jobById(id); if (!j) return;
  bukaLayer(`${panelKepala("Batalkan pengiriman", judulJob(j))}<div class="mr-panel__isi"><div class="mr-form dj-form" style="grid-template-columns:1fr"><label class="mr-f"><span>Alasan pembatalan</span><textarea id="dk-ba" rows="3" maxlength="300"></textarea></label><p class="mr-sub">Pengiriman tetap tercatat dan ikut laporan sebagai Dibatalkan.</p></div></div>${kaki("batal-simpan", id, "Batalkan pengiriman", true)}`);
}
async function simpanBatal(id) {
  const alasan = (($("#dk-ba") || {}).value || "").trim(), w = A.stempel();
  if (alasan.length < 3) return toast("Isi alasan pembatalan (minimal 3 huruf).", "bahaya");
  if (await tulis(id, (x) => A.jalurBatal(x, alasan, nama(), w) || { galat: "Pengiriman sudah dibatalkan." }, "Pengiriman dibatalkan.")) tutupLayer();
}
async function panggil(nama2, data) {
  const { getFunctions, httpsCallable } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js");
  try { return (await httpsCallable(getFunctions(app, "asia-southeast2"), nama2)(data)).data; } catch (err) { throw new Error((err && err.message) || "Gagal menghubungi server."); }
}
/** Lembar bagikan tautan driver/pantau: tautan dibuat di server (djTautan), pesan WA siap kirim, salin, bagikan lainnya. */
async function panelTautan(id, jenis) {
  const j = jobById(id); if (!j) return; const drv = jenis === "driver", r = rinci(j), ada = !!(drv ? r.tautanDriver : r.pantau) && !!((drv ? r.tautanDriver : r.pantau).token);
  bukaLayer(`${panelKepala(drv ? "Bagikan tautan driver" : "Pantau untuk customer", judulJob(j))}<div class="mr-panel__isi" id="dk-tl"><p class="mr-sub">Menyiapkan tautan…</p></div>`);
  let t; try { t = await panggil("djTautan", { jobId: id, aksi: "buat", jenis }); } catch (err) { const el = $("#dk-tl"); if (el) el.innerHTML = `<div class="mr-galat">${e(err.message)}</div>`; return; }
  const el = $("#dk-tl"); if (!el) return;
  const url = tautanBagi(drv ? "d" : "p", t.token), pesan = drv ? A.pesanDriver(j, url, t.berlakuSampai, "") : A.pesanPantau(j, url), peng = r.pengurus || {}, td = (drv ? r.tautanDriver : r.pantau) || {}, kirim = ada ? "Kirim ulang tautan" : "Kirim via WhatsApp";
  const baris = (p, lb, v) => `<div class="mr-f"><span>${lb}</span><div class="dk-wab"><input id="dk-wa-${p}" inputmode="tel" value="${e(v)}" placeholder="08…" aria-label="${drv ? "No. WA" : "No. WA PIC"}"><button type="button" class="mr-btn mr-btn--utama" data-dk="wa-kirim" data-p="${p}" data-id="${e(id)}" data-v="${jenis}" data-u="${e(url)}" data-w="${t.berlakuSampai}" data-a="${ada ? 1 : 0}">💬 ${kirim}</button></div></div>`;
  const status = td.terkirim ? `Terkirim ${e(fmtW(td.terkirim))}${td.terkirimUrus ? " · + " + e(peng.nama || "pengurus") : ""}${td.dibuka ? " · dibuka" : ""}` : "Belum dikirim";
  el.innerHTML = `<div class="mr-form dj-form" style="grid-template-columns:1fr">
    ${baris("d", drv ? "Driver" + (r.driver ? " · " + e(r.driver) : "") : "No. WA PIC customer (opsional)", drv ? r.waDriver || "" : "")}
    ${drv ? `${peng.wa ? "" : `<button type="button" class="mr-btn dk-btn--s" data-dk="urus-buka" style="justify-self:start">+ Kirim juga ke pengurus</button>`}<div id="dk-urus" class="dk-urus"${peng.wa ? "" : " hidden"}><label class="mr-f"><span>Nama pengurus</span><input id="dk-un" value="${e(peng.nama || "")}" maxlength="80"></label>${baris("u", "Pengurus driver (opsional)", peng.wa || "")}</div>` : ""}
    <details class="dk-pesan"><summary>Lihat pesan</summary><pre id="dk-pesan" data-no-i18n>${e(pesan)}</pre></details>
    <p class="mr-sub">${status}<br>${e(A.infoTautan(t).teks)}${drv ? ". Kirim ulang memperpanjang 1 hari." : ". Aktif sampai pengiriman Terkirim."}</p></div>
    <div class="dk-lembar"><button class="mr-btn" data-dk="salin" data-u="${e(url)}">Salin tautan</button>${navigator.share ? `<button class="mr-btn" data-dk="bagi" data-u="${e(url)}" data-id="${e(id)}">Bagikan lainnya</button>` : ""}<button class="mr-btn dk-bhy" data-dk="cabut" data-id="${e(id)}" data-v="${jenis}">Cabut tautan</button></div>`;
}
async function kirimWa(t) {
  const id = t.dataset.id, jenis = t.dataset.v, drv = jenis === "driver", p = t.dataset.p || "d", j = jobById(id), no = (($(`#dk-wa-${p}`) || {}).value || "").trim(), box = $("#dk-tl"); if (!j || !box) return;
  if (no && !A.nomorWa(no)) return toast("Nomor WA tidak valid.", "bahaya");
  if (p === "u" && !no) return toast("Isi nomor WA pengurus dulu.", "bahaya");
  let berlaku = +box.dataset.perp || +t.dataset.w;
  // kirim ulang = perpanjang 1 hari, sekali per lembar (tautan masih aktif: kirim tetap jalan bila tidak berhak)
  if (t.dataset.a === "1" && drv && !box.dataset.perp) { try { const r = await panggil("djTautan", { jobId: id, aksi: "perpanjang", jenis }); berlaku = r.berlakuSampai; box.dataset.perp = berlaku; } catch (_) { /* tanpa hak perpanjang */ } }
  const urus = p === "u", nm = urus ? (($("#dk-un") || {}).value || "").trim() : "", pesan = drv ? A.pesanDriver(j, t.dataset.u, berlaku, nm) : A.pesanPantau(j, t.dataset.u), w = A.stempel();
  window.open(no ? A.urlWa(no, pesan) : `https://wa.me/?text=${encodeURIComponent(pesan)}`, "_blank", "noopener");
  await tulis(id, (x) => {
    if (!drv) return { "rinci.pantau.terkirim": w };
    const rx = rinci(x), td = rx.tautanDriver || {};
    return urus ? { "rinci.tautanDriver.terkirimUrus": w, ...(td.terkirim ? {} : { "rinci.tautanDriver.terkirim": w }), "rinci.pengurus.wa": no, ...(nm ? { "rinci.pengurus.nama": nm } : {}) } : { "rinci.tautanDriver.terkirim": w, ...(no && no !== rx.waDriver ? { "rinci.waDriver": no } : {}) };
  }, "Tautan dibuka di WhatsApp. Tinggal tekan Kirim.");
}
async function cabut(id, jenis) {
  if (!(await konfirmasi("Cabut tautan?", "Tautan lama tidak bisa dibuka lagi.", "Cabut tautan"))) return;
  try { await panggil("djTautan", { jobId: id, aksi: "cabut", jenis }); tutupLayer(); toast("Tautan dicabut."); const j = jobById(id); if (j) { const k = jenis === "driver" ? "tautanDriver" : "pantau"; A.terapkanLokal(j, { [`rinci.${k}.aktif`]: false }); } C.render(); } catch (err) { toast(e(err.message), "bahaya"); }
}
async function setujuiRate(id) {
  if (!(await konfirmasi("Setujui rate vendor cash?", "Rate di atas Master Rate dinyatakan disetujui.", "Setujui"))) return;
  await tulis(id, (x) => (rinci(x).rateStatus === "tunggu" ? { "rinci.rateStatus": "disetujui" } : { galat: "Rate sudah diputuskan." }), "Rate disetujui.");
}

/* ---------- pendengar ---------- */
const aktifDj = (ev) => window.__rute === "dailyjob" || (ev.target.closest && ev.target.closest("#mr-layer"));
const TULIS = new Set(["lanjut", "tautan", "kendala", "kendala-simpan", "kendala-selesai", "ubah-do", "ubah-do-simpan", "batal", "batal-simpan", "wa-kirim", "cabut", "setuju", "ubah", "qa-catat", "empty", "biaya", "biaya-simpan"]);
document.addEventListener("click", async (ev) => {
  if (!C || !aktifDj(ev)) return;
  const t = ev.target.closest("[data-dk]"); if (!t) { if (BS.menu && !ev.target.closest(".dk-pmn")) { BS.menu = false; C.render(); } document.querySelectorAll(".dk-menu[open]").forEach((m) => { if (!m.contains(ev.target)) m.removeAttribute("open"); }); return; }
  const a = t.dataset.dk, id = t.dataset.id, v = t.dataset.v, S = C.S;
  if (t.tagName === "SELECT" || t.tagName === "INPUT") return;
  const menu = t.closest(".dk-menu"); if (menu && t.tagName === "BUTTON") menu.removeAttribute("open");
  if (S.lihatSaja && TULIS.has(a)) return toast("Akses Daily Job akun ini lihat saja.", "bahaya");
  if (a === "buka") { if (S.pilih && S.pilih.size) return; return C.bukaDetail(id); }
  if (a === "tutup") { if (S.detail && S.detail.dari) S.tab = S.detail.dari; S.detail = null; return C.render(); }
  if (a === "f") { KS.f = v; KS.arsip = false; KS.ambil = 30; return C.render(); }
  if (a === "arsip" || a === "qa-arsip") { KS.arsip = a === "qa-arsip" ? true : !KS.arsip; KS.bulan = ""; KS.ambil = 30; S.tab = "job"; S.detail = null; C.render(); if (KS.arsip) bukaArsip(); return; }
  if (a === "ar-semua") return muatSemua();
  if (a === "per-menu") { BS.menu = !BS.menu; return C.render(); }
  if (a === "per") { BS.per = v; BS.menu = false; if (v === "rentang" && !BS.dari) { BS.dari = H.hariIni().slice(0, 8) + "01"; BS.sampai = H.hariIni(); } return C.render(); }
  if (a === "seg") { BS.seg = v; return C.render(); }
  if (a === "lain") { BS.lain = !BS.lain; return C.render(); }
  if (a === "ke-armada") { S.tab = "armada"; return C.render(); }
  if (a === "laporan") {
    if (!window.DJKLaporan) return toast("Laporan belum tersedia.", "bahaya");
    return window.DJKLaporan.buka({ jobs: semuaJob(), peran: peranSaya(), rentang: rentangBs(), kelompokId: S.kelAktif, muatArsip: ambilBulan });
  }
  if (a === "lagi") { KS.ambil += 30; return C.render(); }
  if (a === "kpi") { KS.f = v; KS.arsip = false; S.tab = "job"; S.detail = null; return C.render(); }
  if (a === "qa-daftar") { KS.f = "semua"; KS.arsip = false; S.tab = "job"; S.detail = null; return C.render(); }
  if (a === "qa-catat") return C.formJob(null);
  if (a === "hook") { const j = id ? jobById(id) : S.detail && jobById(S.detail.id); const f = HOOK[v]; return f ? f(j, t && t.dataset ? t.dataset.ba : "") : toast("Fitur ini belum tersedia.", "bahaya"); }
  if (a === "lanjut") return lanjut(id);
  if (a === "tautan") return panelTautan(id, v);
  if (a === "wa-kirim") return kirimWa(t);
  if (a === "urus-buka") { const u = $("#dk-urus"); if (u) { u.hidden = false; t.remove(); } return; }
  if (a === "salin") { try { await navigator.clipboard.writeText(t.dataset.u); } catch (_) { /* tanpa izin papan klip */ } return toast("Tautan disalin."); }
  if (a === "bagi") { try { await navigator.share({ text: ($("#dk-pesan") || {}).textContent || t.dataset.u }); } catch (_) { /* dibatalkan */ } return; }
  if (a === "cabut") return cabut(id, v);
  if (a === "kendala") return panelKendala(id);
  if (a === "kendala-simpan") return simpanKendala(id);
  if (a === "kendala-selesai") return selesaiKendala(id, v);
  if (a === "ubah-do") return panelDo(id);
  if (a === "ubah-do-simpan") return simpanDo(id);
  if (a === "biaya") return panelBiaya(id);
  if (a === "biaya-simpan") return simpanBiaya(id);
  if (a === "batal") return panelBatal(id);
  if (a === "batal-simpan") return simpanBatal(id);
  if (a === "empty") { const j = jobById(id), w = A.stempel(); return j && tulis(id, (x) => A.jalurEmpty(x, w), `${A.kunciEmpty(j) === "empty" ? "Empty dikembalikan" : "Empty diambil"} · ${w.slice(11)}`); }
  if (a === "setuju") return setujuiRate(id);
  if (a === "ubah") { const j = jobById(id); return j && C.formJob(j); }
});
document.addEventListener("change", (ev) => { const d = ev.target.dataset || {}; if (C && window.__rute === "dailyjob" && (d.dk === "per-dari" || d.dk === "per-sampai") && ev.target.value) { BS[d.dk === "per-dari" ? "dari" : "sampai"] = ev.target.value; return C.render(); } if (C && window.__rute === "dailyjob" && ev.target.dataset && ev.target.dataset.dk === "bulan") { KS.bulan = ev.target.value; KS.ambil = 30; C.render(); if (KS.bulan) muatBulan(KS.bulan); } });
document.addEventListener("keydown", (ev) => { if (C && window.__rute === "dailyjob" && (ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches('.dk-it[data-dk="buka"], .dk-cd__t[data-dk="buka"]')) { ev.preventDefault(); ev.target.click(); } });
