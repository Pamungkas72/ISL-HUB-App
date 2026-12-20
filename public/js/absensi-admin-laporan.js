// Tab "Laporan": tarik data absensi. PDF Rekap / Detail / Matriks (dokumen operasional: aksen saja, A4, digambar jsPDF) dan Excel satu berkas 3 sheet.
// Pola PDF mengikuti daily-job-pdf.js (PdfAksen: bingkai tema-b, logo, garis gradien, kaki "PT … · judul · Hal i/n"). Hitungan: absensi-admin-hitung.js.
import { e, toast } from "./ui.js";
import { db } from "./firebase-config.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { K, urlBerkas, zonaDari, muatJadwalDepo, adaDepo } from "./absensi-admin-data.js";
import * as H from "./absensi-admin-hitung.js";
import { gambar } from "./absensi-admin.js";

const MAKS_HARI = 93;
const BENTUK = [["rekap", "Rekap", "Ringkasan per karyawan"], ["detail", "Detail", "Tiap absen + foto"], ["matriks", "Matriks", "Karyawan × tanggal"]];
const L = { dari: "", sampai: "", uid: "", bentuk: "rekap", foto: false, sibuk: false };
const awal = () => { const t = H.hariIniWib(); if (!L.dari) { L.dari = H.awalBulan(t); L.sampai = H.akhirBulan(t); } };
const NAMA_BENTUK = { rekap: "Rekap bulanan", detail: "Detail harian per karyawan", matriks: "Matriks kehadiran" };

export function gambarLaporan() {
  awal();
  const t = H.hariIniWib(), pre = [["bulan", "Bulan ini", H.awalBulan(t), H.akhirBulan(t)], ["lalu", "Bulan lalu", H.awalBulan(t, -1), H.akhirBulan(t, -1)], ["minggu", "7 hari terakhir", H.tambahHari(t, -6), t]];
  const chips = pre.map(([id, l, a, b]) => `<button type="button" class="aa-pil${L.dari === a && L.sampai === b ? " is-aktif" : ""}" data-aa="l-preset" data-dari="${a}" data-sampai="${b}" aria-pressed="${L.dari === a && L.sampai === b}">${e(l)}</button>`).join("");
  const bentuk = BENTUK.map(([id, l, ket]) => `<button type="button" class="aa-bentuk${L.bentuk === id ? " is-aktif" : ""}" data-aa="l-bentuk" data-v="${id}" aria-pressed="${L.bentuk === id}"><b>${e(l)}</b><small>${e(ket)}</small></button>`).join("");
  return `<section class="aa-blok aa-lap"><h3>Tarik data absensi</h3>
    <div class="aa-pils" role="group" aria-label="Periode cepat">${chips}</div>
    <div class="aa-dua-f"><label class="mr-f"><span>Dari</span><input id="aa-ld" type="date" data-aa="l-dari" value="${e(L.dari)}"></label><label class="mr-f"><span>Sampai</span><input id="aa-ls" type="date" data-aa="l-sampai" value="${e(L.sampai)}"></label></div>
    <label class="mr-f"><span>Karyawan</span><select id="aa-lk" data-aa="l-karyawan"><option value="">Semua karyawan</option>${adaDepo() ? `<option value="@hub"${L.uid === "@hub" ? " selected" : ""}>Semua karyawan ISL HUB</option><option value="@depo"${L.uid === "@depo" ? " selected" : ""}>Semua Tim DEPO</option>` : ""}${K.karyawan.map((k) => `<option value="${e(k.uid)}"${L.uid === k.uid ? " selected" : ""}>${e(k.nama)}</option>`).join("")}</select></label>
    <div class="mr-f"><span>Bentuk laporan (PDF)</span><div class="aa-bentuks" role="group" aria-label="Bentuk laporan PDF">${bentuk}</div></div>
    ${L.bentuk === "detail" ? `<label class="aa-cek"><input type="checkbox" data-aa="l-foto"${L.foto ? " checked" : ""}><span>Sertakan foto kecil (PDF) dan tautan foto (Excel); lebih lama disiapkan</span></label>` : ""}
    <p class="aa-cat">Excel selalu berisi 3 sheet: Rekap, Detail, Matriks.</p>
    <div class="aa-dua-btn"><button type="button" class="mr-btn aa-btn aa-btn--aksen" data-aa="l-pdf"${L.sibuk ? " disabled" : ""}>Unduh PDF</button><button type="button" class="mr-btn aa-btn aa-btn--garis" data-aa="l-xls"${L.sibuk ? " disabled" : ""}>Unduh Excel</button></div></section>`;
}
export function aksiLaporan(a, b) {
  if (a === "l-preset") { L.dari = b.dataset.dari; L.sampai = b.dataset.sampai; return gambar(); }
  if (a === "l-bentuk") { L.bentuk = b.dataset.v; return gambar(); }
  if (a === "l-pdf") return unduh("pdf");
  if (a === "l-xls") return unduh("xls");
}
export function ubahLaporan(a, b) {
  if (a === "l-dari") L.dari = b.value; else if (a === "l-sampai") L.sampai = b.value; else if (a === "l-karyawan") L.uid = b.value; else if (a === "l-foto") L.foto = b.checked;
  if (a === "l-dari" || a === "l-sampai") gambar();
}

/* ---------- data ---------- */
/** Ambil absensi periode + dinas (untuk nama tujuan). Mengembalikan data siap hitung atau melempar Error berpesan Indonesia. */
export async function ambilData({ dari, sampai, uid }) {
  if (!dari || !sampai || dari > sampai) throw new Error("Isi tanggal dari dan sampai dengan benar.");
  if (H.selisihHari(dari, sampai) + 1 > MAKS_HARI) throw new Error(`Periode terlalu panjang. Pilih maksimal ${MAKS_HARI} hari.`);
  const [a, d] = await Promise.all([getDocs(query(collection(db, "absensi"), where("tanggal", ">=", dari), where("tanggal", "<=", sampai))), getDocs(query(collection(db, "absensi_dinas"), where("tanggal", ">=", dari), where("tanggal", "<=", sampai)))]);
  const depoUid = (u, s) => s === "depo" || (K.karyawan.find((k) => k.uid === u) || {}).sumber === "depo", grup = String(uid || "")[0] === "@";
  const cocok = (u, depo) => !uid || (grup ? (uid === "@depo") === depo : u === uid); // uid kosong = semua; "@depo"/"@hub" = satu kelompok
  const rows = a.docs.map((x) => ({ id: x.id, ...x.data() })).filter((x) => x.tanggal >= dari && x.tanggal <= sampai && cocok(x.uid, depoUid(x.uid, x.sumber)));
  const dinas = Object.fromEntries(d.docs.map((x) => [x.id, x.data()]));
  let karyawan = K.karyawan.filter((k) => cocok(k.uid, k.sumber === "depo"));
  rows.forEach((r) => { if (!karyawan.some((k) => k.uid === r.uid) && (!uid || grup)) karyawan.push({ uid: r.uid, nama: r.nama || "Tanpa nama", jabatan: "", sumber: r.sumber === "depo" ? "depo" : "hub" }); }); // akun yang sudah nonaktif tapi punya catatan
  karyawan.sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  if (adaDepo()) await muatJadwalDepo(dari, sampai).catch((er) => console.warn(er)); // tanpa jadwal, hari DEPO tanpa catatan tidak dihitung tidak hadir
  return { dari, sampai, rows, dinas, karyawan, hariIni: H.hariIniWib(), penugasan: K.penugasan, templates: K.template, jadwalDepo: K.jadwalDepo };
}
const lokasi = (a, dinas) => {
  if (!a || !a.masuk) return "—";
  const m = a.masuk, z = zonaDari(m.zonaId), jarak = m.jarak != null ? H.fmtJarak(m.jarak) : "";
  if (a.status === "dinas") { const d = dinas[a.dinasId]; return `${(d && d.namaTujuan) || "Dinas luar"} (dinas luar)`; }
  return z ? `${z.nama}${jarak ? " · " + jarak : ""}` : "Semua lokasi";
};
/** Baris detail satu karyawan: dokumen absensi plus hari terjadwal yang sudah lewat tanpa dokumen (tidak hadir). */
export function barisDetail(k, data) {
  const t = H.templateKaryawan(k.uid, data.penugasan, data.templates), peta = new Map(data.rows.filter((r) => r.uid === k.uid).map((r) => [r.tanggal, r]));
  return H.rentang(data.dari, data.sampai).map((h) => {
    const a = peta.get(h);
    if (a && a.dibatalkan && h < data.hariIni) return { tgl: h, a: { status: "tidak_hadir" } }; // dinas ditolak tanpa absen ulang
    if (a) return { tgl: h, a };
    return h >= H.awalHitung(k) && h < data.hariIni && H.terjadwal(k, h, t, data.jadwalDepo) ? { tgl: h, a: { status: "tidak_hadir" } } : null;
  }).filter(Boolean);
}
const barisCsv = (k, data) => barisDetail(k, data).map(({ tgl, a }) => {
  const m = a.masuk;
  return { tgl, kode: H.kodeStatus(a), a, cells: [H.tglHari(tgl), m ? H.jamWib(m.jam) : "—", lokasi(a, data.dinas), m && m.lat != null ? `${Number(m.lat).toFixed(4)}, ${Number(m.lng).toFixed(4)}` : "", a.pulang ? H.jamWib(a.pulang.jam) : "—", H.durasi(a), H.labelStatus(a)] };
});

/* ---------- PDF ---------- */
const C = { ink: [19, 40, 61], mu: [93, 112, 133], bd: [220, 229, 239], nv: [10, 61, 102], ac: [247, 148, 29], bg: [243, 247, 251], wh: [255, 255, 255], ok: [30, 120, 80], dg: [196, 50, 50], wn: [150, 100, 0], in: [30, 80, 200] };
const TINT = { H: [225, 244, 234], T: [253, 226, 226], D: [254, 243, 205], P: [226, 236, 255], A: [237, 240, 245] };
const TXT = { H: C.ok, T: C.dg, D: C.wn, P: C.in, A: C.mu };
const ML = 12, W = 186, ATAS = 31, BAWAH = 279, KR = 190;
const jb = (k) => k.jabatan + (k.sumber === "depo" ? " (DEPO)" : "");
const pot = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

/** Muat foto kecil (data URL JPEG ±64 px) untuk jalur Storage; yang gagal dilewati. */
export async function muatThumbs(jalur) {
  const hasil = new Map(), daftar = [...new Set(jalur)].slice(0, 400);
  const satu = async (p) => {
    try {
      const u = await urlBerkas(p), bl = await (await fetch(u)).blob(), bm = await createImageBitmap(bl), c = document.createElement("canvas"), s = 64 / Math.max(bm.width, bm.height, 1);
      c.width = Math.max(1, Math.round(bm.width * s)); c.height = Math.max(1, Math.round(bm.height * s)); c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); hasil.set(p, c.toDataURL("image/jpeg", 0.7));
    } catch (er) { /* foto dilewati */ }
  };
  for (let i = 0; i < daftar.length; i += 6) await Promise.all(daftar.slice(i, i + 6).map(satu));
  return hasil;
}

/** Bangun PDF. bentuk: rekap | detail | matriks. opsi: { jsPDF, data, bentuk, pembuat, thumbs, now }. Mengembalikan dokumen jsPDF. */
export function buatPdf({ jsPDF, data, bentuk, pembuat = "", thumbs = new Map(), judulKaryawan = "Semua karyawan" }) {
  const A = window.PdfAksen, d = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" }), periode = H.labelPeriode(data.dari, data.sampai);
  let y = ATAS;
  const teks = (t, x, yy, { size = 8.5, bold = false, warna = C.ink, align = "left" } = {}) => { d.setFont("helvetica", bold ? "bold" : "normal"); d.setFontSize(size); d.setTextColor(...warna); d.text(String(t), x, yy, { align }); };
  const kepala = () => {
    const lw = A ? A.logo(d, ML, 9.5, 9) : 0, tx = ML + (lw ? lw + 3 : 0);
    d.setFont("helvetica", "bold"); d.setFontSize(15); const w1 = d.getTextWidth("LAPORAN ");
    teks("LAPORAN", tx, 14.6, { size: 15, bold: true, warna: C.nv }); teks("ABSENSI", tx + w1, 14.6, { size: 15, bold: true, warna: C.ac });
    teks(`${periode} · ${NAMA_BENTUK[bentuk]} · ${judulKaryawan}`, tx, 19.2, { size: 7.5, warna: C.mu });
    teks(`Ditarik ${H.tglPenuh(data.hariIni)}${pembuat ? " oleh " + pembuat : ""}`, tx, 22.2, { size: 6.8, warna: C.mu });
    if (A) A.gradien(d, ML, 25, W); else { d.setDrawColor(...C.nv); d.setLineWidth(0.6); d.line(ML, 25, ML + W, 25); }
  };
  const halamanBaru = () => { d.addPage(); kepala(); y = ATAS; };
  const perlu = (h) => { if (y + h > BAWAH) halamanBaru(); };
  const kotak = (x, yy, w, h) => { d.setDrawColor(...C.bd); d.setLineWidth(0.3); d.roundedRect(x, yy, w, h, 1.8, 1.8, "S"); };
  const tabel = (kolom, baris, opsi = {}) => {
    const awalHal = d.internal.getCurrentPageInfo().pageNumber;
    d.autoTable({ startY: y, margin: { left: ML, right: ML, top: ATAS, bottom: 18 }, head: [kolom.map((c) => c.j)], body: baris, theme: "grid", tableWidth: W, rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: opsi.fs || 7.5, cellPadding: opsi.pad || { top: 1.4, bottom: 1.4, left: 1.5, right: 1.5 }, lineColor: C.bd, lineWidth: 0.15, textColor: C.ink, overflow: "linebreak", valign: "middle", minCellHeight: opsi.minH || 0 },
      headStyles: { fillColor: C.nv, textColor: C.wh, fontStyle: "bold", halign: "left" }, columnStyles: Object.fromEntries(kolom.map((c, i) => [i, { halign: c.r ? "right" : c.t ? "center" : "left", cellWidth: c.w }])),
      didDrawPage: () => { if (d.internal.getCurrentPageInfo().pageNumber !== awalHal) kepala(); },
      didParseCell: (h) => { if (h.section === "head") h.cell.styles.halign = kolom[h.column.index].r ? "right" : kolom[h.column.index].t ? "center" : "left"; else if (opsi.warna) opsi.warna(h); },
      didDrawCell: opsi.gambar || undefined });
    y = d.lastAutoTable.finalY + 4;
  };
  kepala();

  if (bentuk === "rekap") {
    const rk = H.rekap(data), jum = (f) => rk.reduce((s, r) => s + r[f], 0), hadir = jum("hadir"), tdk = jum("tidakHadir"), persen = hadir + tdk ? Math.round((hadir / (hadir + tdk)) * 100) : 0;
    const kartu = [[persen + "%", "Kehadiran"], [jum("terlambat"), "Terlambat"], [jum("dinas"), "Dinas luar"], [jum("tanpaPulang"), "Tanpa pulang"], [tdk, "Tidak hadir"]], kw = (W - 4 * 3) / 5;
    kartu.forEach(([n, l], i) => { const x = ML + i * (kw + 3); kotak(x, y, kw, 17); teks(n, x + 3, y + 8.5, { size: 14, bold: true, warna: C.nv }); teks(l, x + 3, y + 13.5, { size: 7.5, warna: C.mu }); });
    y += 22;
    tabel([{ j: "Karyawan", w: 34 }, { j: "Jabatan", w: 30 }, { j: "Hadir", w: 15, r: 1 }, { j: "Tepat", w: 15, r: 1 }, { j: "Terlambat", w: 18, r: 1 }, { j: "Dinas luar", w: 18, r: 1 }, { j: "Tanpa pulang", w: 20, r: 1 }, { j: "Tidak hadir", w: 18, r: 1 }, { j: "Rata masuk", w: 18, r: 1 }],
      rk.map((r) => [pot(r.k.nama, 22), pot(jb(r.k), 20), r.hadir, r.tepat, r.terlambat, r.dinas, r.tanpaPulang, r.tidakHadir, r.rataMasuk]),
      { warna: (h) => { if (h.column.index === 0) h.cell.styles.fontStyle = "bold"; if (h.section === "body" && h.row.index % 2) h.cell.styles.fillColor = C.bg; } });
    if (!rk.length) teks("Belum ada karyawan di periode ini.", ML, y + 4, { size: 8.5, warna: C.mu });
  } else if (bentuk === "detail") {
    const adaFoto = thumbs.size > 0;
    data.karyawan.forEach((k) => {
      const baris = barisCsv(k, data); if (!baris.length) return;
      perlu(24); d.setFillColor(...C.ac); d.roundedRect(ML, y - 3.4, 1.2, 4.2, 0.5, 0.5, "F"); teks(`${k.nama}${k.jabatan ? " · " + k.jabatan : ""}`, ML + 3, y, { size: 9.5, bold: true, warna: C.nv }); y += 3;
      const kol = adaFoto ? [{ j: "Tanggal", w: 22 }, { j: "Masuk", w: 15 }, { j: "Lokasi masuk", w: 62 }, { j: "Pulang", w: 15 }, { j: "Durasi", w: 14, r: 1 }, { j: "Status", w: 36 }, { j: "Foto", w: 22, t: 1 }] : [{ j: "Tanggal", w: 24 }, { j: "Masuk", w: 16 }, { j: "Lokasi masuk", w: 76 }, { j: "Pulang", w: 16 }, { j: "Durasi", w: 16, r: 1 }, { j: "Status", w: 38 }];
      tabel(kol, baris.map((b) => [...b.cells.slice(0, 2), pot(b.cells[2], 48), b.cells[4], b.cells[5], b.cells[6], ...(adaFoto ? [""] : [])]), { minH: adaFoto ? 8.5 : 0,
        warna: (h) => { if (h.section !== "body") return; const b = baris[h.row.index]; if (h.column.index === 5 && b) { h.cell.styles.fillColor = TINT[b.kode] || C.bg; h.cell.styles.textColor = TXT[b.kode] || C.mu; h.cell.styles.fontStyle = "bold"; } },
        gambar: adaFoto ? (h) => { if (h.section === "body" && h.column.index === 6) { const b = baris[h.row.index], p = b && b.a.masuk && b.a.masuk.foto, im = p && thumbs.get(p); if (im) { try { d.addImage(im, "JPEG", h.cell.x + (h.cell.width - 7) / 2, h.cell.y + (h.cell.height - 7) / 2, 7, 7); } catch (er) { /* gambar rusak dilewati */ } } } } : undefined });
    });
    if (y === ATAS && !data.karyawan.length) teks("Belum ada data absensi di periode ini.", ML, y + 4, { size: 8.5, warna: C.mu });
  } else {
    const mt = H.matriks(data), n = mt.tgl.length;
    if (n > 33) throw new Error("Matriks PDF memuat paling banyak 33 tanggal. Pilih periode lebih pendek, atau unduh Excel.");
    const cw = Math.min(7, (W - 36 - 22) / Math.max(n, 1));
    tabel([{ j: "Karyawan", w: 36 }, ...mt.tgl.map((t) => ({ j: String(Number(t.slice(8))), w: cw, t: 1 })), { j: "H", w: 11, t: 1 }, { j: "T", w: 11, t: 1 }],
      mt.baris.map((r) => [pot(r.k.nama, 24), ...r.sel, r.H, r.T]),
      { fs: 6.8, pad: { top: 1.1, bottom: 1.1, left: 0.4, right: 0.4 }, warna: (h) => { if (h.section !== "body") return; const i = h.column.index; if (i === 0) { h.cell.styles.fontStyle = "bold"; h.cell.styles.cellPadding = { top: 1.1, bottom: 1.1, left: 1.5, right: 0.5 }; h.cell.styles.halign = "left"; } else if (i <= n) { const c = h.cell.raw; if (c) { h.cell.styles.fillColor = TINT[c]; h.cell.styles.textColor = TXT[c]; } h.cell.styles.halign = "center"; } else { h.cell.styles.halign = "center"; h.cell.styles.fontStyle = "bold"; } } });
    perlu(8); let x = ML;
    Object.entries(H.KODE_LABEL).forEach(([c, l]) => { d.setFillColor(...TINT[c]); d.roundedRect(x, y - 2.8, 4.6, 4.2, 0.8, 0.8, "F"); teks(c, x + 2.3, y, { size: 6.5, bold: true, warna: TXT[c], align: "center" }); teks(l, x + 6.2, y, { size: 7.5, warna: C.mu }); x += 8 + d.getTextWidth(l) + 6; });
  }
  if (A) A.selesai(d, { judul: `Laporan Absensi ${periode}` });
  else for (let i = 1; i <= d.getNumberOfPages(); i++) { d.setPage(i); teks(`PT Indo Sukses Logistik · Laporan Absensi ${periode} · Hal ${i}/${d.getNumberOfPages()}`, ML, 290.5, { size: 7, warna: C.mu }); }
  return d;
}

/* ---------- Excel ---------- */
/** Tiga sheet (aoa): Rekap, Detail, Matriks. linkFoto: peta jalur → URL untuk kolom Foto (boleh kosong). */
export function lembarExcel(data, { linkFoto = new Map(), judulPeriode = "" } = {}) {
  const per = judulPeriode || H.labelPeriode(data.dari, data.sampai), rk = H.rekap(data), mt = H.matriks(data);
  const rekap = [[`Rekap absensi ${per}`], ["Karyawan", "Jabatan", "Hadir", "Tepat waktu", "Terlambat", "Dinas luar", "Tanpa pulang", "Tidak hadir", "Rata masuk"], ...rk.map((r) => [r.k.nama, jb(r.k), r.hadir, r.tepat, r.terlambat, r.dinas, r.tanpaPulang, r.tidakHadir, r.rataMasuk])];
  const detail = [[`Detail absensi ${per}`], ["Tanggal", "Karyawan", "Masuk", "Lokasi masuk", "Lat, Long", "Pulang", "Durasi", "Status", "Foto"]];
  data.karyawan.forEach((k) => barisCsv(k, data).forEach((b) => detail.push([b.cells[0], k.nama, b.cells[1], b.cells[2], b.cells[3], b.cells[4], b.cells[5], b.cells[6], (b.a.masuk && linkFoto.get(b.a.masuk.foto)) || ""])));
  const matriks = [[`Matriks kehadiran ${per}`], ["Karyawan", ...mt.tgl.map((t) => Number(t.slice(8))), "H", "T"], ...mt.baris.map((r) => [r.k.nama, ...r.sel, r.H, r.T])];
  return [["Rekap", rekap], ["Detail", detail], ["Matriks", matriks]];
}

/* ---------- unduh ---------- */
const tunggu = async (f, pesan) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 250)); if (!f()) throw new Error(pesan); };
const simpanBlob = (blob, nama) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const nmBerkas = (ext) => `absensi-${L.dari === H.awalBulan(L.dari) && L.sampai === H.akhirBulan(L.dari) ? L.dari.slice(0, 7) : L.dari + "_" + L.sampai}.${ext}`;
async function unduh(jenis) {
  if (L.sibuk) return; L.sibuk = true;
  const tombol = document.querySelectorAll('[data-aa="l-pdf"],[data-aa="l-xls"]'); tombol.forEach((t) => { t.disabled = true; });
  try {
    const data = await ambilData({ dari: L.dari, sampai: L.sampai, uid: L.uid });
    if (!data.rows.length) throw new Error("Belum ada data absensi di periode ini.");
    const pembuat = (K.profil && K.profil.nama) || (K.u && K.u.displayName) || "";
    if (jenis === "pdf") {
      await tunggu(() => window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable, "Pustaka PDF belum siap. Coba lagi sebentar lagi.");
      if (window.PdfAksen) await window.PdfAksen.siapLogo();
      const thumbs = L.bentuk === "detail" && L.foto ? await muatThumbs(data.rows.map((r) => r.masuk && r.masuk.foto).filter(Boolean)) : new Map();
      buatPdf({ jsPDF: window.jspdf.jsPDF, data, bentuk: L.bentuk, pembuat, thumbs, judulKaryawan: L.uid === "@depo" ? "Tim DEPO" : L.uid === "@hub" ? "Karyawan ISL HUB" : L.uid ? (K.karyawan.find((k) => k.uid === L.uid) || {}).nama || "1 karyawan" : "Semua karyawan" }).save(nmBerkas("pdf"));
    } else {
      await tunggu(() => window.XLSX, "Pustaka Excel belum siap. Coba lagi sebentar lagi.");
      const link = new Map(); if (L.foto) for (const r of data.rows) if (r.masuk && r.masuk.foto && !link.has(r.masuk.foto)) { try { link.set(r.masuk.foto, await urlBerkas(r.masuk.foto)); } catch (er) { /* tanpa tautan */ } }
      const X = window.XLSX, wb = X.utils.book_new();
      lembarExcel(data, { linkFoto: link }).forEach(([nm, aoa]) => { const ws = X.utils.aoa_to_sheet(aoa); ws["!cols"] = (aoa[1] || []).map((_, i) => ({ wch: Math.min(40, Math.max(6, ...aoa.slice(1, 60).map((q) => String(q[i] ?? "").length + 2))) })); X.utils.book_append_sheet(wb, ws, nm); });
      X.writeFile(wb, nmBerkas("xlsx"));
    }
    toast(`${jenis === "pdf" ? "PDF " + { rekap: "Rekap", detail: "Detail", matriks: "Matriks" }[L.bentuk] : "Excel 3 sheet"} ${e(H.labelPeriode(L.dari, L.sampai))} diunduh.`);
  } catch (er) { console.error(er); toast(`<b>Laporan belum bisa dibuat.</b> ${e(er.message || "Periksa koneksi, lalu coba lagi.")}`, "bahaya"); }
  L.sibuk = false; document.querySelectorAll('[data-aa="l-pdf"],[data-aa="l-xls"]').forEach((t) => { t.disabled = false; });
}
