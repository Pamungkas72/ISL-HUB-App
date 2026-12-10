// Dialog "Unduh laporan" Tracking: Excel 5 sheet atau PDF infografis (dokumen operasional: aksen saja, tanpa kop). Dipanggil lewat window.DJKLaporan.buka(ctx).
// Bagian murni (periode, saring, sheet, PDF) diuji tests/unit/daily-job-kirim-laporan.test.mjs; dialog dan unduhan memakai DOM + window.XLSX/jspdf.
import { hariIni, dalam } from "./daily-job-hitung.js";
import * as K from "./daily-job-kirim-hitung.js";
import * as TR from "./daily-job-tracking-hitung.js";
import * as P from "./daily-job-pod.js";
import { totalBiaya } from "./daily-job-catat-hitung.js";

export const PERIODE = [["b1", "1 bulan"], ["b3", "3 bulan"], ["t1", "1 tahun"], ["rentang", "Rentang"]];
export const STATUS = [["", "Semua"], ["Berjalan", "Berjalan"], ["Bermasalah", "Bermasalah"], ["Selesai", "Selesai"]];
export const SUB = [["", "Semua"], ["kecil", "Distribusi"], ["besar", "Trailer"]];
const MAKS_BULAN = 24;
const peranBiaya = (p) => ["admin", "head", "master"].includes(String(p || "").toLowerCase());
const SUB_NAMA = { kecil: "Distribusi", besar: "Trailer" };

/* ---------- murni ---------- */
const utc = (s) => new Date(s + "T00:00:00Z"), iso = (d) => d.toISOString().slice(0, 10);
/** Rentang mundur dari hari ini: 1/3/12 bulan (termasuk hari ini) atau rentang pilihan. */
export function rentangLaporan(per, now = hariIni(), dari = "", sampai = "") {
  if (per === "rentang") return dari && sampai && dari <= sampai ? [dari, sampai] : null;
  const m = { b1: 1, b3: 3, t1: 12 }[per] || 1, d = utc(now), t = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - m);
  const akhir = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(t, akhir)); d.setUTCDate(d.getUTCDate() + 1);
  return [iso(d), now];
}
/** Daftar "YYYY-MM" yang disentuh rentang (untuk memuat arsip). */
export function bulanDalam(r) {
  const o = []; let [y, m] = [+r[0].slice(0, 4), +r[0].slice(5, 7)];
  while (`${y}-${String(m).padStart(2, "0")}` <= r[1].slice(0, 7)) { o.push(`${y}-${String(m).padStart(2, "0")}`); if (++m > 12) { m = 1; y++; } }
  return o;
}
export const tglKirim = (j) => String(TR.rinci(j).tglKirim || j.tglMasuk || "").slice(0, 10);
const ms = (t) => Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(String(t)) ? t : t + "+07:00");
/** Selesai tepat SLA: tanpa batas SLA dianggap tepat; selain itu waktu terkirim/selesai <= batas. */
export function tepatSla(j) {
  const r = TR.rinci(j), batas = r.sla && r.sla.batas; if (!batas) return true;
  const w = (r.terkirim && r.terkirim.w) || j.tglSelesai; return !w || ms(w) <= ms(batas);
}
export const biayaJob = (j) => { const r = TR.rinci(j); return (Number(r.cost) || Number(r.rate) || 0) + totalBiaya(r.biayaTambahan); }; // biaya tambahan tersimpan di rinci.biayaTambahan
const dedup = (l) => [...new Map(l.map((j) => [j.id, j])).values()];
/** Saring menurut periode (tgl kirim), status turunan dan subdivisi. Dibatalkan dipisah: ikut hanya bila status Semua. */
export function saring(jobs, { r, status = "", sub = "", now = new Date() }) {
  const l = dedup(jobs).filter((j) => dalam(tglKirim(j), r) && (!sub || TR.subdivisiDari(j.kategori) === sub)).map((j) => ({ j, st: K.statusTurunan(j, now) }));
  return { aktif: l.filter((x) => x.st !== "Dibatalkan" && (!status || x.st === status)).map((x) => x.j), batal: status ? [] : l.filter((x) => x.st === "Dibatalkan").map((x) => x.j), now };
}
/** KPI sesuai tabel logika: Pengiriman (tanpa batal), Tepat SLA = selesai tepat ÷ selesai, Bermasalah, Biaya (hanya bila boleh). */
export function hitung({ aktif, batal, now }, boleh) {
  const st = (s) => aktif.filter((j) => K.statusTurunan(j, now) === s), sel = st("Selesai"), tepat = sel.filter(tepatSla).length;
  const per = Object.keys(SUB_NAMA).map((k) => ({ nama: SUB_NAMA[k], n: aktif.filter((j) => TR.subdivisiDari(j.kategori) === k).length }));
  const kendala = aktif.flatMap((j) => (TR.rinci(j).kendala || []).filter(Boolean));
  const minggu = new Map(); aktif.forEach((j) => { const t = tglKirim(j), k = t ? iso(new Date(utc(t) - ((utc(t).getUTCDay() + 6) % 7) * 864e5)) : ""; if (k) minggu.set(k, (minggu.get(k) || 0) + 1); });
  return { n: aktif.length, selesai: sel.length, berjalan: st("Berjalan").length, bermasalah: st("Bermasalah").length, batal: batal.length, tepat, persenSla: sel.length ? Math.round((tepat / sel.length) * 100) : null, per,
    kendala: kendala.length, kendalaBuka: kendala.filter((k) => !k.selesai).length, perMinggu: [...minggu].sort((a, b) => a[0].localeCompare(b[0])), biaya: boleh ? aktif.reduce((a, j) => a + biayaJob(j), 0) : null };
}
const wkt = (s) => (s ? String(s).slice(0, 16).replace("T", " ") : "");
const noDo = (j) => TR.rinci(j).noDo || j.judul || "";
const subNama = (j) => SUB_NAMA[TR.subdivisiDari(j.kategori)] || "";
const armada = (j) => { const r = TR.rinci(j); return K.armadaLabel(r) || r.jenisArmada || j.kategori || ""; };
/** Lima sheet: [[nama, aoa]]. Biaya hanya bila boleh; tanpa harga jual. */
export function lembarLaporan(data, { r, status = "", sub = "", nomor = "", boleh = false, dibuat = hariIni() }) {
  const k = hitung(data, boleh), { aktif, batal, now } = data;
  const ring = [["Laporan Pengiriman Tracking"], ["Nomor", nomor], ["Periode", `${r[0]} s/d ${r[1]}`], ["Filter", `Status: ${status || "Semua"} · Subdivisi: ${SUB_NAMA[sub] || "Semua"}`], ["Dibuat", dibuat], [],
    ["Ringkasan", "Jumlah"], ["Pengiriman", k.n], ["Selesai", k.selesai], ["Tepat SLA (%)", k.persenSla == null ? "" : k.persenSla], ["Berjalan", k.berjalan], ["Bermasalah", k.bermasalah], ["Kendala dilaporkan", k.kendala], ["Kendala belum selesai", k.kendalaBuka], ["Dibatalkan", k.batal]];
  if (boleh) ring.push(["Biaya (Rp)", k.biaya], ["Biaya per pengiriman (Rp)", k.n ? Math.round(k.biaya / k.n) : 0]);
  ring.push([], ["Per subdivisi", "Pengiriman"], ...k.per.map((x) => [x.nama, x.n]), [], ["Per minggu (awal minggu)", "Pengiriman"], ...k.perMinggu);
  const kolom = ["No. DO", "Customer", "Subdivisi", "Armada", "Rute", "Vendor", "Plat", "Driver", "Tgl Kirim", "Batas SLA", "Status", "Masalah", "PIC", ...(boleh ? ["Biaya (Rp)"] : [])];
  const peng = [kolom, ...aktif.map((j) => { const x = TR.rinci(j); return [noDo(j), j.customer || "", subNama(j), armada(j), TR.ruteTeks(j), P.internal(j) ? "Internal" : x.vendor || "", x.plat || "", x.driver || "", tglKirim(j), wkt(x.sla && x.sla.batas), K.statusTurunan(j, now), K.masalahJob(j, now).join("; "), j.pic || "", ...(boleh ? [biayaJob(j)] : [])]; })];
  const kont = [["No. DO", "Customer", "No. Kontainer", "Ukuran", "Tipe", "Barang berbahaya", "Seal", "Status"], ...aktif.flatMap((j) => K.kontainerList(TR.rinci(j)).map((c) => [noDo(j), j.customer || "", c.no, c.size, c.tipe, c.dg ? "Ya" : "", c.seal, K.statusTurunan(j, now)]))];
  const kend = [["No. DO", "Customer", "Kendala", "Dilaporkan", "Status"], ...aktif.flatMap((j) => (TR.rinci(j).kendala || []).filter(Boolean).map((q) => [noDo(j), j.customer || "", q.teks || "", wkt(q.w), q.selesai ? "Selesai" : "Belum selesai"]))];
  const bat = [["No. DO", "Customer", "Subdivisi", "Tgl Kirim", "Alasan", "Dibatalkan oleh", "Waktu"], ...batal.map((j) => { const b = TR.rinci(j).batal || j.batal || {}; return [noDo(j), j.customer || "", subNama(j), tglKirim(j), b.alasan || "", b.oleh || "", wkt(b.w)]; })];
  return [["Ringkasan", ring], ["Pengiriman", peng], ["Kontainer", kont], ["Kendala", kend], ["Dibatalkan", bat]];
}
export const namaBerkas = (nomor, ext) => `laporan-pengiriman-tracking-${String(nomor).replace(/\//g, "-").toLowerCase()}.${ext}`;
/** Nomor LAP/TRK/yymm/nnn dari penghitung lokal per bulan (tidak ada penghitung server); n = urutan terakhir. */
export const formatNomor = (now, n) => `LAP/TRK/${now.slice(2, 4)}${now.slice(5, 7)}/${String(n).padStart(3, "0")}`;
function nomorLokal(now) {
  const k = "djk_lap_urut_" + now.slice(0, 7); let n = 0;
  try { n = (+localStorage.getItem(k) || 0) + 1; localStorage.setItem(k, String(n)); } catch { n = 1; }
  return formatNomor(now, n);
}

/* ---------- PDF (jsPDF digambar langsung; aksen saja) ---------- */
const C = { ink: [19, 40, 61], mu: [93, 112, 133], bd: [220, 229, 239], nv: [10, 61, 102], bl: [47, 143, 219], ac: [247, 148, 29], ok: [46, 158, 109], dg: [214, 69, 69], bg: [243, 247, 251], wh: [255, 255, 255] };
const ML = 12, W = 186, ATAS = 26, BAWAH = 278;
const tglP = (s) => utc(s).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const rpJt = (n) => "Rp " + (Math.round(n / 1e5) / 10).toLocaleString("id-ID") + " jt";
const pot = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
/** opsi: { jsPDF, data, r, status, sub, nomor, boleh, now, logo }. Mengembalikan dokumen jsPDF. */
export function buatPdfLaporan({ jsPDF, data, r, status = "", sub = "", nomor, boleh = false, now = hariIni(), logo = "" }) {
  const d = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" }), k = hitung(data, boleh), { aktif } = data; let y = ATAS;
  const teks = (t, x, yy, { size = 8.5, bold = false, warna = C.ink, align = "left" } = {}) => { d.setFont("helvetica", bold ? "bold" : "normal"); d.setFontSize(size); d.setTextColor(...warna); d.text(String(t), x, yy, { align }); };
  const kotak = (x, yy, w, h) => { d.setDrawColor(...C.bd); d.setLineWidth(0.3); d.roundedRect(x, yy, w, h, 1.8, 1.8, "S"); };
  const gradien = (yy, lw = 0.8) => { const n = 40; for (let i = 0; i < n; i++) { const t = i / (n - 1); d.setDrawColor(...C.bl.map((c, q) => Math.round(c + (C.ac[q] - c) * t))); d.setLineWidth(lw); d.line(ML + (W * i) / n, yy, ML + (W * (i + 1)) / n + 0.2, yy); } };
  const kepala = () => {
    if (logo) { try { d.addImage(logo, "PNG", ML, 8, 14, 6.5); } catch { logo = ""; } }
    if (!logo) { d.setFillColor(...C.nv); d.roundedRect(ML, 8, 8, 8, 1.6, 1.6, "F"); teks("ISL", ML + 4, 13.2, { size: 6, bold: true, warna: C.wh, align: "center" }); }
    teks("Laporan Pengiriman Tracking", ML + 17, 13, { size: 14, bold: true, warna: C.ac }); teks(`${tglP(r[0])} – ${tglP(r[1])} · Status: ${status || "Semua"} · Subdivisi: ${SUB_NAMA[sub] || "Semua"}`, ML + 17, 17.4, { size: 7, warna: C.mu });
    teks(`No. ${nomor}`, ML + W, 12, { size: 8, bold: true, align: "right" }); teks(`Dibuat ${tglP(now)}`, ML + W, 16, { size: 7, warna: C.mu, align: "right" }); gradien(20.5);
    d.setFillColor(...C.ac); d.triangle(196, 0, 210, 0, 210, 14, "F"); // aksen diagonal kecil
  };
  const perlu = (h) => { if (y + h > BAWAH) { d.addPage(); kepala(); y = ATAS; } };
  const bagian = (j) => { perlu(14); y += 2; d.setFillColor(...C.ac); d.roundedRect(ML, y - 3.4, 1.2, 4.2, 0.5, 0.5, "F"); teks(j.toUpperCase(), ML + 3, y, { size: 8.5, bold: true, warna: C.nv }); y += 4; };
  kepala();
  bagian("Ringkasan");
  const kartu = [["Pengiriman", k.n, "tanpa dibatalkan"], ["Tepat SLA", k.persenSla == null ? "–" : k.persenSla + "%", `${k.tepat} dari ${k.selesai} selesai`], ["Bermasalah", k.bermasalah, `${k.kendalaBuka} kendala terbuka`], boleh ? ["Biaya", rpJt(k.biaya), k.n ? rpJt(k.biaya / k.n) + " / kirim" : "–"] : ["Dibatalkan", k.batal, "di luar hitungan"]];
  const kw = (W - 12) / 4;
  kartu.forEach((c, i) => { const x = ML + i * (kw + 4); kotak(x, y, kw, 20); teks(c[0], x + 3, y + 5, { size: 7.5, warna: C.mu }); teks(c[1], x + 3, y + 12, { size: 15, bold: true, warna: C.nv }); teks(c[2], x + 3, y + 17, { size: 6.8, warna: C.mu }); });
  y += 26;
  // bilah status bertumpuk: selesai / berjalan / bermasalah
  const seg = [["Selesai", k.selesai, C.ok], ["Berjalan", k.berjalan, C.bl], ["Bermasalah", k.bermasalah, C.dg]], tot = Math.max(1, k.n); let x0 = ML;
  teks("Komposisi status", ML, y, { size: 7.5, warna: C.mu }); y += 2.5;
  seg.forEach(([, n, w]) => { const lb = (W * n) / tot; if (lb > 0) { d.setFillColor(...w); d.rect(x0, y, lb, 5, "F"); x0 += lb; } });
  if (!k.n) { d.setFillColor(...C.bg); d.rect(ML, y, W, 5, "F"); }
  y += 9; seg.forEach(([nm, n, w], i) => { d.setFillColor(...w); d.rect(ML + i * 40, y - 2.4, 2.6, 2.6, "F"); teks(`${nm} ${n}`, ML + i * 40 + 4, y, { size: 7.5 }); }); y += 7;
  // batang per minggu
  if (k.perMinggu.length) {
    bagian("Pengiriman per minggu"); const mk = Math.max(...k.perMinggu.map((m) => m[1])), n = Math.min(k.perMinggu.length, 26), L = k.perMinggu.slice(-n), bw = W / n, tinggi = 26;
    L.forEach((m, i) => { const h = (m[1] / mk) * tinggi; d.setFillColor(...C.bl); d.rect(ML + i * bw + bw * 0.15, y + tinggi - h, bw * 0.7, h, "F"); if (n <= 14 || i % 2 === 0) teks(utc(m[0]).toLocaleDateString("id-ID", { day: "2-digit", month: "short", timeZone: "UTC" }), ML + i * bw + bw / 2, y + tinggi + 4, { size: 5.5, warna: C.mu, align: "center" }); });
    y += tinggi + 8;
  }
  bagian("Per subdivisi"); k.per.forEach((p, i) => { teks(p.nama, ML, y + 3.4, { size: 8 }); d.setFillColor(...C.bg); d.rect(ML + 28, y, W - 40, 4.4, "F"); d.setFillColor(...(i ? C.ac : C.nv)); d.rect(ML + 28, y, k.n ? ((W - 40) * p.n) / k.n : 0, 4.4, "F"); teks(p.n, ML + W, y + 3.4, { size: 8, bold: true, align: "right" }); y += 7; });
  y += 2; bagian("Rincian pengiriman");
  const kolom = [["No. DO", 34, 1], ["Customer", 38, 1], ["Rute", 44, 1], ["Tgl Kirim", 22, 1], ["Status", 24, 1], ...(boleh ? [["Biaya (Rp)", 24, 0]] : [["PIC", 24, 1]])];
  const baris = aktif.slice().sort((a, b) => tglKirim(a).localeCompare(tglKirim(b))).map((j) => [pot(noDo(j), 22), pot(j.customer, 24), pot(TR.ruteTeks(j).replace(/→/g, "-"), 26), tglKirim(j), K.statusTurunan(j, data.now), boleh ? biayaJob(j).toLocaleString("id-ID") : pot(j.pic, 14)]);
  if (baris.length) d.autoTable({ startY: y, margin: { left: ML, right: ML, top: ATAS, bottom: 18 }, head: [kolom.map((c) => c[0])], body: baris, theme: "grid", tableWidth: W, styles: { font: "helvetica", fontSize: 7.2, cellPadding: { top: 1.2, bottom: 1.2, left: 1.5, right: 1.5 }, lineColor: C.bd, lineWidth: 0.15, textColor: C.ink }, headStyles: { fillColor: C.bg, textColor: C.nv, fontStyle: "bold" }, columnStyles: Object.fromEntries(kolom.map((c, i) => [i, { cellWidth: c[1], halign: c[2] ? "left" : "right" }])), didDrawPage: () => { if (d.internal.getCurrentPageInfo().pageNumber > 1) kepala(); } });
  else teks("Belum ada pengiriman di periode ini", ML, y + 4, { size: 8.5, warna: C.mu });
  const n = d.getNumberOfPages(); // kaki bergaris oranye
  for (let i = 1; i <= n; i++) { d.setPage(i); d.setDrawColor(...C.ac); d.setLineWidth(0.5); d.line(ML, 286, ML + W, 286); teks(`PT Indo Sukses Logistik · Laporan Pengiriman Tracking No. ${nomor}`, ML, 290.5, { size: 7, warna: C.mu }); teks(`Hal ${i}/${n}`, ML + W, 290.5, { size: 7, warna: C.mu, align: "right" }); }
  return d;
}

/* ---------- dialog ---------- */
const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IKF = (t, c) => `<svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true"><path d="M2 1h12l6 6v18H2z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14 1v6h6" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="0" y="13" width="18" height="9" rx="2" fill="${c}"/><text x="9" y="20" font-size="6.5" font-weight="800" fill="#fff" text-anchor="middle" font-family="system-ui">${t}</text></svg>`;
const tunggu = async (f, pesan) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 250)); if (!f()) throw new Error(pesan); };
const gagal = async (m) => { try { (await import("./ui.js")).toast(E(m), "bahaya"); } catch { console.error(m); } };

/** CSV dari baris (aoa): pemisah koma, sel bertanda kutip bila perlu, BOM agar Excel membaca UTF-8. */
export const aoaKeCsv = (aoa) => "\ufeff" + aoa.map((b) => b.map((c) => { const t = String(c ?? ""); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(",")).join("\r\n");
/** Susun dan unduh laporan: S = { per, status, sub, fmt: "xl" | "pdf" | "csv", dari, sampai }. Dipakai dialog dan kartu "Tarik laporan & data" Beranda. Melempar Error berpesan Indonesia. */
export async function unduhLaporan(ctx, S, now0 = hariIni()) {
  const r = rentangLaporan(S.per, now0, S.dari, S.sampai);
  if (!r) throw new Error("Isi tanggal dari dan sampai dengan benar.");
  if (bulanDalam(r).length > MAKS_BULAN) throw new Error(`Rentang terlalu panjang. Pilih maksimal ${MAKS_BULAN} bulan.`);
  let jobs = ctx.jobs || [];
  if (ctx.muatArsip) { const lebih = await ctx.muatArsip(bulanDalam(r)); if (Array.isArray(lebih)) jobs = jobs.concat(lebih); }
  const data = saring(jobs, { r, status: S.status, sub: S.sub, now: new Date() }), boleh = peranBiaya(ctx.peran);
  if (!data.aktif.length && !data.batal.length) throw new Error("Belum ada pengiriman di periode ini.");
  const nomor = String((ctx.nomorBerikut && (await ctx.nomorBerikut())) || nomorLokal(now0)), opsi = { r, status: S.status, sub: S.sub, nomor, boleh, now: now0 };
  if (S.fmt === "xl") {
    await tunggu(() => window.XLSX, "Pustaka Excel belum siap. Coba lagi sebentar lagi.");
    const X = window.XLSX, wb = X.utils.book_new();
    lembarLaporan(data, { ...opsi, dibuat: now0 }).forEach(([nm, aoa]) => { const ws = X.utils.aoa_to_sheet(aoa); ws["!cols"] = (aoa[0] || []).map((_, i) => ({ wch: Math.min(40, Math.max(12, ...aoa.slice(0, 60).map((q) => String(q[i] ?? "").length + 2))) })); X.utils.book_append_sheet(wb, ws, nm); });
    X.writeFile(wb, namaBerkas(nomor, "xlsx"));
  } else if (S.fmt === "csv") {
    const blob = new Blob([aoaKeCsv(lembarLaporan(data, { ...opsi, dibuat: now0 })[1][1])], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = namaBerkas(nomor, "csv"); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } else {
    await tunggu(() => window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable, "Pustaka PDF belum siap. Coba lagi sebentar lagi.");
    if (!window.__ISL_LOGO) await new Promise((ok) => { const s = document.createElement("script"); s.src = "js/logo.js"; s.onload = s.onerror = ok; document.head.appendChild(s); });
    buatPdfLaporan({ jsPDF: window.jspdf.jsPDF, data, ...opsi, logo: window.__ISL_LOGO || "" }).save(namaBerkas(nomor, "pdf"));
  }
}

function buka(ctx = {}) {
  const now0 = hariIni(), S = { per: "b1", status: "", sub: "", fmt: "xl", dari: now0, sampai: now0, sibuk: false };
  document.querySelectorAll(".dkl-ov").forEach((x) => x.remove());
  const ov = document.createElement("div"); ov.className = "dkl-ov"; document.body.appendChild(ov);
  const kembali = document.activeElement, tutup = () => { document.removeEventListener("keydown", esc, true); ov.remove(); if (kembali && kembali.focus) kembali.focus(); }, esc = (ev) => { if (ev.key === "Escape") tutup(); };
  document.addEventListener("keydown", esc, true);
  const chip = (nama, daftar) => `<div class="dkl-chips" role="group">${daftar.map(([v, l]) => `<button type="button" class="dkl-chip${S[nama] === v ? " on" : ""}" data-n="${nama}" data-v="${v}" aria-pressed="${S[nama] === v}">${E(l)}</button>`).join("")}</div>`;
  const gambar = () => {
    const r = rentangLaporan(S.per, now0, S.dari, S.sampai);
    ov.innerHTML = `<div class="dkl-sh" role="dialog" aria-modal="true" aria-labelledby="dkl-j"><div class="dkl-kepala"><h3 id="dkl-j">Unduh laporan</h3><button type="button" class="dkl-x" data-a="tutup" aria-label="Tutup">✕</button></div>
      <label>Periode</label>${chip("per", PERIODE)}<div class="dkl-mu">${r ? `${E(tglP(r[0]))} – ${E(tglP(r[1]))}` : "Rentang belum valid"}</div>
      ${S.per === "rentang" ? `<div class="dkl-rg"><input type="date" id="dkl-dari" value="${E(S.dari)}" max="${now0}" aria-label="Dari"><input type="date" id="dkl-sampai" value="${E(S.sampai)}" max="${now0}" aria-label="Sampai"></div>` : ""}
      <label>Status</label>${chip("status", STATUS)}<label>Subdivisi</label>${chip("sub", SUB)}
      <label>Format</label><div class="dkl-fmt"><button type="button" data-n="fmt" data-v="xl" class="${S.fmt === "xl" ? "on" : ""}" aria-pressed="${S.fmt === "xl"}" aria-label="Excel">${IKF("XLS", "#1d7a46")}<span>Excel</span></button><button type="button" data-n="fmt" data-v="pdf" class="${S.fmt === "pdf" ? "on" : ""}" aria-pressed="${S.fmt === "pdf"}" aria-label="PDF">${IKF("PDF", "#c8312b")}<span>PDF</span></button></div>
      <button type="button" class="dkl-unduh" data-a="unduh" ${S.sibuk ? "disabled" : ""}>${S.sibuk ? "Menyiapkan…" : S.fmt === "xl" ? "Unduh Excel" : "Unduh PDF"}</button></div>`;
    const dari = ov.querySelector("#dkl-dari"), sampai = ov.querySelector("#dkl-sampai");
    if (dari) dari.onchange = () => { S.dari = dari.value; gambar(); }; if (sampai) sampai.onchange = () => { S.sampai = sampai.value; gambar(); };
    const f = ov.querySelector(".dkl-chip.on") || ov.querySelector(".dkl-sh button"); if (f && !S.sibuk) f.focus();
  };
  ov.addEventListener("click", (ev) => {
    if (ev.target === ov) return tutup();
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.n) { S[b.dataset.n] = b.dataset.v; gambar(); } else if (b.dataset.a === "tutup") tutup(); else if (b.dataset.a === "unduh") unduh();
  });
  async function unduh() {
    S.sibuk = true; gambar();
    try { await unduhLaporan(ctx, S, now0); tutup(); } catch (err) { S.sibuk = false; if (ov.isConnected) gambar(); gagal(err.message || "Laporan gagal dibuat. Coba lagi."); }
  }
  gambar();
}
window.DJKLaporan = { buka, unduh: unduhLaporan };
