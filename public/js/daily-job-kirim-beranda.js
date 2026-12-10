// Beranda Tracking desain A untuk Head/Admin/Master: satu layar ringkasan (filter periode, 6 KPI, tren, status, SLA, jenis, customer, armada, kendala,
// Perlu langkah, Tanggal penting, Tarik laporan & data, Skor tim, Dokumen terbit, Pengajuan dana). Hitungan: daily-job-kirim-beranda-hitung.js; kesepakatan: docs/kesepakatan/prototipe/bast-ba-sj.html (vBeranda).
// Dipanggil daily-job-kirim-ui.js: B.html(ctx) tiap render; ctx membawa data dan pembantu milik daily-job.js. Aksi periode (data-dk="per") tetap ditangani kirim-ui; aksi kartu di sini (data-kb).
import { e, toast, bukaLayer, tutupLayer } from "./ui.js";
import { db } from "./firebase-config.js";
import { getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as H from "./daily-job-hitung.js";
import { rinci, ruteTeks } from "./daily-job-tracking-hitung.js";
import * as A from "./daily-job-kirim-aksi.js";
import * as K from "./daily-job-kirim-hitung.js";
import * as PF from "./daily-job-kirim-performa.js";
import * as D from "./daily-job-dana-hitung.js";
import * as B from "./daily-job-kirim-beranda-hitung.js";
import { PERIODE as PER_LAP, STATUS as ST_LAP, SUB as SUB_LAP } from "./daily-job-kirim-laporan.js";
import { muatAtur, aturDari } from "./daily-job-atur.js";
import "./daily-job-kirim-tim.js"; // window.DJKTim
import "./daily-job-kirim-laporan.js"; // window.DJKLaporan

const X = { kel: "", c: null, dok: null, dana: null, muat: {}, atur: false, lp: { per: "b1", status: "", sub: "", fmt: "", dari: "", sampai: "" }, ser: {} };
const bahasa = () => (window.ISLBahasa && window.ISLBahasa.baca() === "en" ? "en-GB" : "id-ID");
const tglK = (s) => (s ? new Date(String(s).slice(0, 10) + "T00:00:00Z").toLocaleDateString(bahasa(), { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const tglL = (s) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString(bahasa(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const num = (n) => Number(n || 0).toLocaleString("id-ID");
const TXT = (s) => `<span data-no-i18n>${e(s)}</span>`;

/* ---------- data tambahan (dj_dok, dj_dana, dj_atur): dimuat sekali per kelompok, lalu render ulang ---------- */
function muatTambahan(c) {
  const kid = c.kelId; if (!kid) return;
  if (X.kel !== kid) Object.assign(X, { kel: kid, dok: null, dana: null, muat: {}, atur: false });
  const selesai = () => { if (X.c && X.kel === kid) X.c.render(); };
  if (!X.muat.dok) { X.muat.dok = 1; getDocs(query(collection(db, "dj_dok"), where("kelompokId", "==", kid))).then((s) => { X.dok = s.docs.map((d) => ({ id: d.id, ...d.data() })); }).catch((err) => { console.warn(err); X.dok = []; toast("Dokumen terbit belum bisa dibaca.", "bahaya"); }).finally(selesai); }
  if (!X.muat.dana) { X.muat.dana = 1; const kol = collection(db, "dj_dana"), q = c.peran === "head" ? query(kol, where("kelompokId", "==", kid)) : query(kol, where("kelompokId", "==", kid), where("oleh", "==", c.uid)); // aturan dj_dana: selain kepala hanya pengajuan sendiri
    getDocs(q).then((s) => { X.dana = s.docs.map((d) => ({ id: d.id, ...d.data() })); }).catch((err) => { console.warn(err); X.dana = []; toast("Pengajuan dana belum bisa dibaca.", "bahaya"); }).finally(selesai); }
  if (!X.muat.atur) { X.muat.atur = 1; muatAtur(kid).then(() => { X.atur = true; }).finally(selesai); }
}

/* ---------- grafik SVG (lebar mengikuti wadah; teks selalu 11 px) ---------- */
const bagus = (mx) => { const k = Math.pow(10, Math.floor(Math.log10(Math.max(1, mx)))), f = mx / k, n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10; return n * k; };
const tipAttr = (baris) => ` data-kb-tip="${e(JSON.stringify(baris))}"`;
function svgTren(w, h) {
  const d = X.ser.tren || [], pl = 30, pr = 6, pt = 18, pb = 22, pw = w - pl - pr, ph = h - pt - pb, mx = Math.max(1, ...d.map((x) => x.d + x.t)), top = bagus(mx), kar = d.length, sl = pw / kar, bw = Math.min(34, sl * 0.62);
  let s = `<svg class="kb-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Pengiriman per minggu, 10 minggu terakhir, Distribusi dan Trailer">`;
  [0, top / 2, top].forEach((v) => { const y = pt + ph - (v / top) * ph; s += `<line class="g" x1="${pl}" x2="${w - pr}" y1="${y}" y2="${y}"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end">${num(Math.round(v))}</text>`; });
  d.forEach((x, i) => {
    const bx = pl + sl * i + (sl - bw) / 2, yb = pt + ph, hd = (x.d / top) * ph, ht = (x.t / top) * ph, tip = tipAttr([[tglK(x.k)], ["Distribusi", x.d, "c1"], ["Trailer", x.t, "c2"]]);
    s += `<g${tip} class="kb-bar">`;
    if (x.d) s += x.t ? `<rect fill="var(--kb-c1)" x="${bx}" y="${yb - hd}" width="${bw}" height="${hd}"/>` : `<path fill="var(--kb-c1)" d="M${bx} ${yb}V${yb - hd + 4}a4 4 0 014-4h${bw - 8}a4 4 0 014 4V${yb}z"/>`;
    if (x.t) { const y2 = yb - hd - (x.d ? 2 : 0) - ht; s += `<path fill="var(--kb-c2)" d="M${bx} ${y2 + ht}V${y2 + Math.min(4, ht)}a${Math.min(4, ht)} ${Math.min(4, ht)} 0 01${Math.min(4, ht)}-${Math.min(4, ht)}h${bw - 2 * Math.min(4, ht)}a${Math.min(4, ht)} ${Math.min(4, ht)} 0 01${Math.min(4, ht)} ${Math.min(4, ht)}V${y2 + ht}z"/>`; }
    s += `<rect class="hit" x="${pl + sl * i}" y="${pt}" width="${sl}" height="${ph + pb}"/>`;
    if (i % 2 === (kar - 1) % 2) s += `<text x="${bx + bw / 2}" y="${h - 5}" text-anchor="middle">${e(tglK(x.k))}</text>`;
    if (i === kar - 1 && x.d + x.t) s += `<text class="v" x="${bx + bw / 2}" y="${yb - hd - ht - 6}" text-anchor="middle">${x.d + x.t}</text>`;
    s += "</g>";
  });
  return s + "</svg>";
}
function svgSla(w, h) {
  const d = X.ser.sla || [], tg = X.ser.target, v = d.filter((x) => x.sla != null).map((x) => x.sla), pl = 30, pr = 44, pt = 16, pb = 22, pw = w - pl - pr, ph = h - pt - pb;
  let lo = Math.floor((Math.min(...v, tg) - 4) / 2) * 2, hi = Math.min(100, Math.ceil((Math.max(...v, tg) + 2) / 2) * 2); if (hi - lo < 6) lo = hi - 6; lo = Math.max(0, lo);
  const st = [2, 5, 10, 20, 25].find((x) => (hi - lo) / x <= 5) || 25, xs = (i) => pl + (pw * i) / Math.max(1, d.length - 1), ys = (q) => pt + ph - ((q - lo) / (hi - lo)) * ph;
  let s = `<svg class="kb-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Tren Tepat SLA persen per minggu, target ${tg} persen">`;
  for (let q = Math.ceil(lo / st) * st; q <= hi; q += st) s += `<line class="g" x1="${pl}" x2="${w - pr + 6}" y1="${ys(q)}" y2="${ys(q)}"/><text x="${pl - 6}" y="${ys(q) + 4}" text-anchor="end">${q}</text>`;
  if (tg >= lo && tg <= hi) s += `<line class="tg" x1="${pl}" x2="${w - pr + 6}" y1="${ys(tg)}" y2="${ys(tg)}"/><text class="v" x="${w - pr + 10}" y="${ys(tg) + 4}">${tg}%</text>`;
  let seg = []; const garis = () => { if (seg.length > 1) s += `<polyline class="ln" points="${seg.join(" ")}"/>`; seg = []; };
  d.forEach((x, i) => { if (x.sla == null) garis(); else seg.push(`${xs(i)},${ys(x.sla)}`); }); garis();
  const akhir = d.map((x) => x.sla != null).lastIndexOf(true);
  d.forEach((x, i) => { if (x.sla != null) s += `<g${tipAttr([[tglK(x.k)], ["Tepat SLA", x.sla + "%", "c1"], ["Selesai", x.sel]])}><circle class="hit" cx="${xs(i)}" cy="${ys(x.sla)}" r="9"/><circle class="pt" cx="${xs(i)}" cy="${ys(x.sla)}" r="${i === akhir ? 4.5 : 3}"/></g>`; });
  if (akhir >= 0) s += `<text class="v" x="${xs(akhir) + 9}" y="${ys(d[akhir].sla) + 4}">${d[akhir].sla}%</text>`;
  d.forEach((x, i) => { if (i % 2 === (d.length - 1) % 2) s += `<text x="${xs(i)}" y="${h - 5}" text-anchor="middle">${e(tglK(x.k))}</text>`; });
  return s + "</svg>";
}
const GAMBAR = { tren: [svgTren, 230, 190], sla: [svgSla, 200, 170] };
const wadah = (id, hp, w0) => { const [f, hd, hh] = GAMBAR[id]; return `<div class="kb-chart" data-kb-chart="${id}" data-w="${w0}">${f(w0, hp ? hh : hd)}</div>`; };
/** Ukur ulang wadah grafik; gambar ulang bila lebarnya berubah (viewBox = piksel nyata, teks tetap terbaca). */
function sesuaikan() {
  document.querySelectorAll("[data-kb-chart]").forEach((el) => {
    const w = Math.round(el.clientWidth), hp = matchMedia("(max-width: 760px)").matches; if (!w || (Math.abs(w - +el.dataset.w) < 6 && el.dataset.hp === String(hp))) return;
    const [f, hd, hh] = GAMBAR[el.dataset.kbChart]; el.dataset.w = w; el.dataset.hp = String(hp); el.innerHTML = f(w, hp ? hh : hd);
  });
}
let tunda = 0; const jadwal = () => { cancelAnimationFrame(tunda); tunda = requestAnimationFrame(sesuaikan); };
if (typeof window !== "undefined") { window.addEventListener("resize", jadwal); new MutationObserver(() => { if (document.querySelector("[data-kb-chart]")) jadwal(); }).observe(document.body, { childList: true, subtree: true }); }

/* ---------- komponen kecil ---------- */
const sr = (kep, baris) => `<table class="kb-sr"><thead><tr>${kep.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${baris.map((r) => `<tr>${r.map((x) => `<td>${e(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const kartu = (kls, judul, sub, isi, aksi = "") => `<section class="kb-card ${kls}"><div class="kb-hd"><div><h3 class="kb-t1">${judul}</h3>${sub ? `<div class="kb-sub kb-t1">${sub}</div>` : ""}</div>${aksi}</div>${isi}</section>`;
const hb = (baris, warna, kosong) => baris.length ? baris.map(([n, v], i, a) => `<div class="kb-hb"><span class="kb-t1" title="${e(n)}"${warna.nama ? " data-no-i18n" : ""}>${e(n)}</span><div class="kb-tr"><i class="kb-f" style="width:${Math.round((v / Math.max(1, ...a.map((x) => x[1]))) * 100)}%;background:${warna.w}"></i></div><b class="kb-n">${num(v)}</b></div>`).join("") : `<div class="kb-kosong">${kosong}</div>`;
const legenda = (l) => `<div class="kb-leg">${l.map(([w, n, v]) => `<span><i style="background:${w}"></i><span>${n}</span>${v != null ? ` <b>${num(v)}</b>` : ""}</span>`).join("")}</div>`;
function delta(b, suf, tak) {
  if (tak) return '<i class="kb-d kb-d--n">–</i>';
  if (b.arah === "na") return '<i class="kb-d kb-d--n"><span>belum ada pembanding</span></i>';
  if (b.arah === "sama") return `<i class="kb-d kb-d--n"><span>sama</span> <span class="kb-sfx">${suf}</span></i>`;
  return `<i class="kb-d kb-d--${b.nada}"><span data-no-i18n>${b.arah === "naik" ? "▲" : "▼"} ${b.teks}</span>${b.sat ? ` <span>${b.sat}</span>` : ""} <span class="kb-sfx">${suf}</span></i>`;
}
const kpi = (id, label, v, d, judul) => `<div class="kb-kpi" title="${e(judul || label)}"><b class="kb-v kb-t1" data-animasi-angka="kb-${id}">${e(v)}</b><span class="kb-l kb-t1">${label}</span>${d}</div>`;

function donut(o, sz) {
  const L = [["Berjalan", "var(--kb-c1)"], ["Menunggu", "var(--kb-gr)"], ["Selesai", "var(--success)"], ["Bermasalah", "var(--danger)"]], tot = L.reduce((a, [n]) => a + o[n], 0), c = sz / 2, r = sz / 2 - 9, Lk = 2 * Math.PI * r;
  let off = 0, s = `<svg class="kb-donut" viewBox="0 0 ${sz} ${sz}" width="${sz}" height="${sz}" role="img" aria-label="Status job">`;
  if (!tot) s += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--border)" stroke-width="16"/>`;
  L.forEach(([n, w]) => { const len = (o[n] / (tot || 1)) * Lk; if (o[n]) s += `<circle data-animasi-persen cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${w}" stroke-width="16" stroke-dasharray="${Math.max(len - 2, 1)} ${Lk}" stroke-dashoffset="${-off}" transform="rotate(-90 ${c} ${c})"/>`; off += len; });
  return s + `<text class="big" x="${c}" y="${c + 2}" text-anchor="middle">${tot}</text><text x="${c}" y="${c + 18}" text-anchor="middle">job</text></svg>`;
}

/* ---------- kartu ---------- */
function kartuJob(j, c) {
  const nx = A.langkahBerikut(j), ph = A.perhatian(j, c.now), st = K.statusTurunan(j, c.now), kls = st === "Bermasalah" ? "no" : st === "Selesai" ? "ok" : "i";
  return `<div class="kb-job"><div class="kb-job__t" data-dk="buka" data-id="${e(j.id)}" role="button" tabindex="0"><b class="kb-t1" data-no-i18n>${e(j.customer || j.judul)}</b><span class="kb-t1 kb-mu" data-no-i18n>${e([rinci(j).noDo, ruteTeks(j)].filter(Boolean).join(" · "))}</span></div>
    <div class="kb-job__f"><span class="dk-chip dk-chip--${ph.length ? ph[0][1] : kls} kb-chip">${e(ph.length ? ph[0][0] : st)}</span>${c.ubah && nx ? `<button type="button" class="dk-btn dk-btn--p kb-btn" data-dk="lanjut" data-id="${e(j.id)}" title="${e(nx.label)}">Langkah berikut</button>` : ""}</div></div>`;
}
function kartuPenting(arm, n) {
  const l = PF.tanggalPenting(arm, H.hariIni()), baris = l.slice(0, n);
  const chip = (x) => `<span class="dk-chip dk-chip--${x.sisa < 0 ? "no" : x.sisa <= 7 ? "w" : "mu"} kb-chip">${x.sisa < 0 ? `Lewat ${-x.sisa} hari` : x.sisa === 0 ? "Hari ini" : `${x.sisa} hari`}</span>`;
  const ket = (x) => (x.kunci === "servis" ? [x.tgl && "jadwal " + tglK(x.tgl), x.sisaKm != null && (x.sisaKm <= 0 ? `lewat ${-x.sisaKm} km` : `sisa ${x.sisaKm} km`)].filter(Boolean).join(" · ") || "Catat servis di Armada" : `Berlaku ${tglK(x.tgl)}`);
  const isi = baris.map((x) => `<button type="button" class="kb-li" data-dk="ke-armada"><span class="kb-li__i"><b class="kb-t1"><span>${x.jenis}</span> · ${TXT(x.plat)}</b><span class="kb-sub kb-t1">${e(ket(x))}</span></span>${chip(x)}</button>`).join("") || '<div class="kb-kosong">Tidak ada tanggal penting dalam 30 hari ke depan.</div>';
  return kartu("", "Tanggal penting armada", "KIR, STNK, Pajak, Servis ≤ 30 hari", isi + (l.length > n ? `<button type="button" class="kb-lagi" data-dk="ke-armada">Lihat ${l.length - n} lainnya di Armada</button>` : ""));
}
const selOpsi = (daftar, v) => daftar.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${l}</option>`).join("");
function kartuTarik() {
  const l = X.lp, rg = l.per === "rentang", hari = H.hariIni(), kel = X.kel;
  let akhir = ""; try { const z = JSON.parse(localStorage.getItem("kb_unduh_" + kel) || "null"); if (z && z.nama) akhir = `<div class="kb-sub"><span>Terakhir diunduh:</span> ${TXT(z.nama + ", " + tglK(z.tgl))}</div>`; } catch (_) { /* tanpa riwayat */ }
  const b = (fmt, kls, lbl) => `<button type="button" class="dk-btn ${kls} kb-btn" data-ber="unduh" data-v="${fmt}"${l.fmt ? " disabled" : ""}>${l.fmt === fmt ? "Menyiapkan…" : lbl}</button>`;
  return kartu("kb-tarik", "Tarik laporan &amp; data", "Pilih periode dan cakupan, lalu unduh", `<div class="kb-fg"><label><span class="kb-fl">Periode</span><select class="kb-sel" data-ber="lp" data-n="per">${selOpsi(PER_LAP, l.per)}</select></label><label><span class="kb-fl">Status</span><select class="kb-sel" data-ber="lp" data-n="status">${selOpsi(ST_LAP, l.status)}</select></label>
    ${rg ? `<label><span class="kb-fl">Dari</span><input class="kb-sel" type="date" data-ber="lp" data-n="dari" value="${e(l.dari || hari)}" max="${hari}"></label><label><span class="kb-fl">Sampai</span><input class="kb-sel" type="date" data-ber="lp" data-n="sampai" value="${e(l.sampai || hari)}" max="${hari}"></label>` : ""}
    <label class="kb-full"><span class="kb-fl">Subdivisi</span><select class="kb-sel" data-ber="lp" data-n="sub">${[["", "Semua (Distribusi, Trailer)"], ...SUB_LAP.slice(1)].map(([k, t]) => `<option value="${k}"${k === l.sub ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>
    <div class="kb-ab">${b("xl", "dk-btn--a", "Unduh Excel")}${b("pdf", "", "Unduh PDF")}${b("csv", "kb-full", "Tarik data CSV")}</div>${akhir}`);
}
function kartuTim(c, r) {
  let h = null; if (window.DJKTim) { try { h = window.DJKTim.hitung({ jobs: c.jobs, peran: c.peran, uid: c.uid, pengguna: c.anggota(), rentang: [new Date(r[0] + "T00:00:00+07:00"), new Date(r[1] + "T23:59:59+07:00")], dana: (X.dana || []).map((p) => ({ ...p, dibuat: D.ms(p.dibuat), diubah: D.ms(p.diubah), putus: p.putus ? { ...p.putus, w: D.ms(p.putus.w) } : p.putus })) }); } catch (err) { console.warn(err); } }
  const sk = B.skorPeran(h && h.lihat), w = (v) => (v == null ? "var(--border)" : v >= 85 ? "var(--success)" : v >= 70 ? "var(--accent)" : "var(--danger)");
  return kartu("", "Skor tim tracking", "Skala 0–100", sk.map(([p, v]) => `<div class="kb-sk"><span class="kb-t1">${p}</span><div class="kb-tr"><i class="kb-f" style="width:${v == null ? 0 : v}%;background:${w(v)}"></i></div><b class="kb-n" title="${v == null ? "Belum ada jejak di sistem" : ""}">${v == null ? "–" : v}</b></div>`).join(""));
}
function kartuDok(judul) {
  const dk = X.dok, o = dk ? B.dokumenTerbit(dk, X.r) : null, t = (id, l, n) => `<div class="kb-mini" title="${e(l)}"><b class="kb-t1" data-animasi-angka="kb-d${id}">${num(n)}</b><span class="kb-t1">${l}</span></div>`;
  const isi = o ? `<div class="kb-tiga">${t("a", "BAST", o.bast)}${t("b", "BA", o.ba)}${t("c", "Surat Jalan", o.sj)}</div><div class="kb-sub kb-t1">${o.draf ? `<span data-no-i18n>${o.draf}</span> <span>draf belum terbit</span>` : "Tidak ada draf belum terbit"}</div>` : '<div class="kb-kosong">Memuat…</div>';
  return kartu("", "Dokumen terbit periode ini", e(judul), isi, `<button type="button" class="dk-btn dk-btn--s kb-btn" data-ber="arsip">Lihat arsip</button>`);
}
function kartuDana(c) {
  const d = X.dana ? B.danaMenunggu(X.dana) : null, kep = c.peran === "head";
  const isi = d ? `<div><div class="kb-big kb-t1"><b data-animasi-angka="kb-dn">${d.n}</b> <span>pengajuan</span></div><div class="kb-sub kb-t1">${d.n ? `<span>Total</span> ${TXT(B.rpJt(d.total))} <span>menunggu persetujuan</span>` : "Tidak ada pengajuan yang menunggu"}</div></div><div class="kb-chips"><span class="dk-chip dk-chip--w kb-chip"><b data-no-i18n>${d.permintaan}</b> <span>Permintaan dana</span></span><span class="dk-chip dk-chip--i kb-chip"><b data-no-i18n>${d.reimburse}</b> <span>Reimburse</span></span></div>` : '<div class="kb-kosong">Memuat…</div>';
  return kartu("", "Pengajuan dana", kep ? "Menunggu persetujuan kepala kelompok" : "Pengajuan Anda yang menunggu persetujuan", isi, `<button type="button" class="dk-btn dk-btn--s kb-btn" data-ber="dana">Buka</button>`);
}

/** HTML Beranda. ctx: { hp, jobs, armada, tugas, now, per, dari, sampai, r, judul, peran, uid, ubah, hook, kelId, render, anggota, muatArsip, keTab, bolehAdmin }. */
export function html(c) {
  X.c = c; muatTambahan(c);
  const r = c.r, hp = c.hp, now = c.now, sufiks = B.SUFIKS[c.per] || B.SUFIKS.rentang, kp = B.kpiBeranda(c.jobs, r, c.armada, now), target = B.targetSla(aturDari(c.kelId));
  X.r = r; X.ser = { tren: B.trenMinggu(c.jobs, H.hariIni()), target }; X.ser.sla = X.ser.tren;
  const st = B.statusAktif(c.jobs, now), pj = B.perJenisBeranda(kp.A), ut = B.utilisasiArmada(c.armada, c.jobs, now), kd = B.kendalaKategori(kp.A), tc = B.topCustomer(kp.A, 5);
  const tren = X.ser.tren, adaTren = tren.some((x) => x.d + x.t), adaSla = tren.some((x) => x.sla != null), w0 = hp ? 330 : 380;
  const bi = (b, o) => B.banding(b[0], b[1], o);
  const K6 = [
    kpi("n", "Pengiriman", num(kp.n[0]), delta(bi(kp.n), sufiks)),
    kpi("sla", "Tepat SLA", kp.sla[0] == null ? "–" : kp.sla[0] + "%", delta(bi(kp.sla, { sat: "poin" }), sufiks, kp.sla[0] == null), kp.sla[0] == null ? "Belum ada pengiriman selesai di periode ini" : "Tepat SLA"),
    kpi("mas", "Bermasalah", num(kp.mas[0]), delta(bi(kp.mas, { naikBuruk: true }), sufiks)),
    kpi("bi", "Biaya", kp.biaya[0] == null ? "–" : B.rpJt(kp.biaya[0]), delta(bi(kp.biaya, { warn: true }), sufiks, kp.biaya[0] == null), kp.biaya[0] == null ? "Belum ada rate atau biaya tercatat di periode ini" : "Biaya"),
    kpi("bk", "Biaya / pengiriman", kp.perKirim[0] == null ? "–" : B.rpJt(kp.perKirim[0]), delta(bi(kp.perKirim, { naikBuruk: true }), sufiks, kp.perKirim[0] == null), kp.perKirim[0] == null ? "Belum ada rate atau biaya tercatat di periode ini" : "Biaya / pengiriman"),
    kpi("ar", "Armada jalan", kp.armada.y ? `${kp.armada.x} / ${kp.armada.y}` : "–", delta(B.banding(kp.armada.x, kp.armada.px, { sat: "unit" }), sufiks, !kp.armada.y), kp.armada.y ? "Unit yang punya pengiriman di periode ÷ total armada aktif" : "Armada belum didaftarkan"),
  ].join("");
  const kTren = kartu("kb-tren", "Tren pengiriman per minggu", "10 minggu terakhir, Distribusi vs Trailer", `${legenda([["var(--kb-c1)", "Distribusi"], ["var(--kb-c2)", "Trailer"]])}${adaTren ? wadah("tren", hp, w0) + sr(["Minggu", "Distribusi", "Trailer"], tren.map((x) => [x.k, x.d, x.t])) : '<div class="kb-kosong">Belum ada pengiriman dalam 10 minggu terakhir.</div>'}`);
  const tot = Object.values(st).reduce((a, b) => a + b, 0), kSts = kartu("kb-sts", "Status job hari ini", `<span data-no-i18n>${tot}</span> <span>job tercatat</span>`, `<div class="kb-dn">${donut(st, hp ? 120 : 112)}<div class="kb-dl">${[["Berjalan", "var(--kb-c1)"], ["Menunggu", "var(--kb-gr)"], ["Selesai", "var(--success)"], ["Bermasalah", "var(--danger)"]].map(([n, w]) => `<div class="kb-row"><span class="kb-row kb-t1"><i class="kb-sw" style="background:${w}"></i><span class="kb-t1">${n}</span></span><b>${st[n]}</b></div>`).join("")}</div></div>`);
  const kSla = kartu("kb-sla", "Tren Tepat SLA", `<span>% per minggu, target</span> <span data-no-i18n>${target}%</span>`, adaSla ? wadah("sla", hp, w0) + sr(["Minggu", "Tepat SLA (%)"], tren.map((x) => [x.k, x.sla == null ? "–" : x.sla])) : '<div class="kb-kosong">Belum ada pengiriman selesai dalam 10 minggu terakhir.</div>');
  const kJenis = kartu("", "Pengiriman per jenis", `<span>Periode ini, total</span> <span data-no-i18n>${num(kp.n[0])}</span>`, `${legenda([["var(--kb-c1)", "Distribusi", pj.nD], ["var(--kb-c2)", "Trailer", pj.nT]])}<div class="kb-hbs">${hb(pj.distribusi, { w: "var(--kb-c1)" }, "")}${hb(pj.trailer, { w: "var(--kb-c2)" }, "")}</div>`);
  const kCust = kartu("", "Top 5 customer", "Jumlah pengiriman periode ini", hb(tc, { w: "var(--kb-c1)", nama: 1 }, "Belum ada pengiriman di periode ini."));
  const kArm = kartu("", "Utilisasi armada", "Unit per status hari ini", ut.total ? `<div class="kb-stk" role="img" aria-label="Utilisasi armada">${[[ut.jalan, "var(--kb-c1)"], [ut.siap, "var(--success)"], [ut.servis, "var(--kb-sv)"]].map(([n, w]) => (n ? `<i style="width:${(n / ut.total) * 100}%;background:${w}"></i>` : "")).join("")}</div>${legenda([["var(--kb-c1)", "Jalan", ut.jalan], ["var(--success)", "Siap", ut.siap], ["var(--kb-sv)", "Servis", ut.servis]])}<div class="kb-sub"><span>Utilisasi</span> <span data-no-i18n>${ut.pct}%</span> <span>dari</span> <span data-no-i18n>${ut.total}</span> <span>unit</span></div>` : '<div class="kb-kosong">Belum ada armada terdaftar.</div>');
  const kKend = kartu("", "Kendala per kategori", kd.total ? `<span data-no-i18n>${kd.total}</span> <span>kendala dilaporkan periode ini</span>` : "Periode ini", hb(kd.baris, { w: "var(--danger)" }, "Tidak ada kendala di periode ini."));
  const tg = c.tugas.slice(0, 4), kLangkah = kartu("kb-langkah", "Perlu langkah", `<span data-no-i18n>${c.tugas.length}</span> <span>job butuh tindakan hari ini</span>`, `<div class="kb-jobs">${tg.map((j) => kartuJob(j, c)).join("") || '<div class="kb-kosong kb-full">Semua beres untuk hari ini.</div>'}</div>`, `<button type="button" class="dk-btn dk-btn--s kb-btn" data-dk="qa-daftar">Lihat semua</button>`);
  const aksi = [...(c.ubah ? [["qa-catat", "➕", "Catat order", ""]] : []), ...(c.hook.bast ? [["hook", "📋", "BAST & inspeksi", "bast"]] : []), ...(c.hook.ba ? [["hook", "📝", "Berita acara", "ba"]] : [])];
  const qa = hp ? `<div class="dk-qa" style="--n:${aksi.length}">${aksi.map(([a, ik, l, v]) => `<button type="button" data-dk="${a}"${v ? ` data-v="${v}"` : ""}><i>${ik}</i>${l}</button>`).join("")}</div>` : "";
  const ab = hp ? "" : aksi.map(([a, ik, l, v], i) => `<button type="button" class="dk-btn${i === 0 && a === "qa-catat" ? " dk-btn--a" : ""}" data-dk="${a}"${v ? ` data-v="${v}"` : ""}><span aria-hidden="true">${ik}</span> ${l}</button>`).join("");
  const seg = `<div class="kb-seg" role="tablist" aria-label="Periode">${B.PERIODE.map(([k, t]) => `<button type="button" role="tab" aria-selected="${c.per === k}" class="${c.per === k ? "on" : ""}" data-dk="per" data-v="${k}">${t}</button>`).join("")}</div>`;
  const rg = c.per === "rentang" ? `<div class="kb-rg"><input type="date" data-dk="per-dari" value="${e(r[0])}" aria-label="Dari"><span class="kb-mu">–</span><input type="date" data-dk="per-sampai" value="${e(r[1])}" aria-label="Sampai"></div>` : "";
  return `<div class="dk-hp kb"><div class="kb-top">${seg}${ab ? `<div class="kb-ab2">${ab}</div>` : ""}</div>${rg}${qa}${kp.arsip ? '<div class="kb-sub">Termasuk data arsip impor.</div>' : ""}
    <div class="kb-kpis">${K6}</div><div class="kb-g kb-g1">${kTren}${kSts}${kSla}</div><div class="kb-g kb-g2">${kJenis}${kCust}${kArm}${kKend}</div>
    <div class="kb-g kb-g3">${kLangkah}${kartuPenting(c.armada, hp ? 4 : 4)}${kartuTarik()}</div><div class="kb-g kb-g4">${kartuTim(c, r)}${kartuDok(c.judul)}${kartuDana(c)}</div></div>`;
}

/* ---------- aksi ---------- */
async function unduh(fmt) {
  const c = X.c, l = X.lp; if (!c || l.fmt) return;
  if (!window.DJKLaporan || !window.DJKLaporan.unduh) return toast("Laporan belum tersedia.", "bahaya");
  l.fmt = fmt; c.render();
  try {
    await window.DJKLaporan.unduh({ jobs: c.jobs, peran: c.peran, kelompokId: c.kelId, muatArsip: c.muatArsip }, { per: l.per, status: l.status, sub: l.sub, fmt, dari: l.dari || H.hariIni(), sampai: l.sampai || H.hariIni() });
    try { localStorage.setItem("kb_unduh_" + X.kel, JSON.stringify({ nama: { xl: "Excel", pdf: "PDF", csv: "CSV" }[fmt] + " " + (PER_LAP.find((p) => p[0] === l.per) || ["", ""])[1], tgl: H.hariIni() })); } catch (_) { /* tanpa penyimpanan lokal */ }
  } catch (err) { toast(e(err && err.message ? err.message : "Laporan gagal dibuat. Coba lagi."), "bahaya"); }
  l.fmt = ""; c.render();
}
function panelArsip() {
  const o = X.dok ? B.dokumenTerbit(X.dok, X.r) : { bast: 0, ba: 0, sj: 0 }, c = X.c, baris = [["bast", "📋", "BAST & inspeksi", o.bast], ["ba", "📝", "Berita acara", o.ba], ["sj", "🧾", "Surat jalan", o.sj]];
  bukaLayer(`<header class="mr-panel__kepala"><div><h2>Arsip dokumen</h2><p class="mr-sub">Pilih jenis dokumen untuk membuka daftarnya</p></div><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">✕</button></header><div class="mr-panel__isi kb-arsip">${baris.map(([k, ik, l, n]) => `<button type="button" class="kb-li" data-ber="arsip-buka" data-v="${k}"${c.hook[k] ? "" : " disabled"}><span class="kb-li__i"><b><span aria-hidden="true">${ik}</span> <span>${l}</span></b><span class="kb-sub"><b data-no-i18n>${n}</b> <span>terbit di periode ini</span></span></span><span aria-hidden="true">›</span></button>`).join("")}</div>`);
}
const aktif = (ev) => window.__rute === "dailyjob" || (ev.target.closest && ev.target.closest("#mr-layer"));
if (typeof document !== "undefined") {
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-ber]"); if (!t || !X.c || !aktif(ev) || t.tagName === "SELECT" || t.tagName === "INPUT") return;
    const a = t.dataset.ber, v = t.dataset.v;
    if (a === "unduh") return unduh(v);
    if (a === "arsip") return panelArsip();
    if (a === "arsip-buka") { const f = X.c.hook[v]; tutupLayer(); return f ? f(null) : toast("Fitur ini belum tersedia.", "bahaya"); }
    if (a === "dana") { const b = document.querySelector('.dj-tabs [data-v="dana"]'); return b ? b.click() : toast("Menu Dana belum tersedia.", "bahaya"); }
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target; if (!t.dataset || t.dataset.ber !== "lp" || !X.c || window.__rute !== "dailyjob") return;
    X.lp[t.dataset.n] = t.value; if (t.dataset.n === "per" && t.value === "rentang") { X.lp.dari = X.lp.dari || H.hariIni().slice(0, 8) + "01"; X.lp.sampai = X.lp.sampai || H.hariIni(); } X.c.render();
  });
  // Tooltip: baris [[judul], [nama, nilai, kunci warna]] dari data-kb-tip; satu elemen dipakai bersama.
  let tip = null; const sembunyi = () => { if (tip) tip.hidden = true; };
  document.addEventListener("pointerover", (ev) => {
    const g = ev.target.closest && ev.target.closest("[data-kb-tip]"); if (!g) return sembunyi();
    let b; try { b = JSON.parse(g.dataset.kbTip); } catch (_) { return; }
    if (!tip) { tip = document.createElement("div"); tip.className = "kb-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
    tip.innerHTML = b.map((x) => (x.length === 1 ? `<b data-no-i18n>${e(x[0])}</b>` : `<div><i${x[2] ? ` style="background:var(--kb-${x[2]})"` : ""}></i><span>${e(x[0])}</span><b data-no-i18n>${e(x[1])}</b></div>`)).join("");
    tip.hidden = false; const q = g.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, q.left + q.width / 2 - w / 2)) + "px"; tip.style.top = Math.max(8, q.top - tip.offsetHeight - 8) + "px";
  });
  document.addEventListener("scroll", sembunyi, true);
}
export { X as _keadaan };
