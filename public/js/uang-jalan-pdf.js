// PDF "Rincian Uang Jalan" (satu atau beberapa baris kalkulator). Pustaka jsPDF + autotable dimuat lewat app.html; kop dan footer sama gayanya dengan laporan-pdf.js.
import { hitungGrid, armadaDari, namaKontainer, kodeTampil, normKode, rp, jenisDari } from "./uang-jalan-hitung.js";

const NAVY = [16, 35, 63], ABU = [91, 101, 115], ORANYE = [248, 144, 0], BIRU_MUDA = [220, 234, 247], GARIS = [223, 228, 234];
const tglPanjang = () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
export const namaFilePdf = () => `rincian-uang-jalan_${new Date().toISOString().slice(0, 10)}.pdf`;

const PETA_W = 70, PETA_H = 46, TBL_KANAN = PETA_W + 16; // peta di kanan tabel (Opsi A)
const en = () => !!(window.ISLBahasa && window.ISLBahasa.baca() === "en");
// peta: null = tanpa peta; larik sejajar rows: { gambar (data URL), jarakKm } atau null ("Peta tidak tersedia").
function gambarPeta(doc, p, x, y) {
  doc.setDrawColor(...GARIS); doc.setLineWidth(0.2);
  if (!p) { doc.setFillColor(243, 244, 246); doc.rect(x, y, PETA_W, PETA_H, "FD"); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU); doc.text(en() ? "Map unavailable" : "Peta tidak tersedia", x + PETA_W / 2, y + PETA_H / 2, { align: "center" }); return PETA_H; }
  doc.addImage(p.gambar, "JPEG", x, y, PETA_W, PETA_H); doc.rect(x, y, PETA_W, PETA_H, "S");
  const km = p.jarakKm ? (en() ? String(p.jarakKm) : String(p.jarakKm).replace(".", ",")) : "", cap = en() ? `Route map${km ? ` · ${km} km one way` : ""} · © Google` : `Peta rute${km ? ` · ${km} km sekali jalan` : ""} · © Google`;
  doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...ABU); const b = doc.splitTextToSize(cap, PETA_W); doc.text(b, x, y + PETA_H + 3.5); return PETA_H + 2 + b.length * 3;
}

export function buatPdfRincian(rows, kolom, peng, tpls = {}, oleh = "", peta = null) {
  const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error("Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang halaman.");
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" }), L = doc.internal.pageSize.getWidth(), T = doc.internal.pageSize.getHeight();
  const A = window.PdfAksen, lw = A ? A.logo(doc, 12, 8, 9) : 0, tx = 12 + (lw ? lw + 3 : 0); // logo asli ISL; teks menyesuaikan lebarnya
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU); doc.text("PT Indo Sukses Logistik · Marketing dan BD", tx, 11.5);
  doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(...NAVY); doc.text("Rincian Uang Jalan", tx, 19);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU); doc.text(`Dicetak ${tglPanjang()}${oleh ? " oleh " + oleh : ""}`, tx, 25);
  if (A) A.gradien(doc, 12, 30, L - 24); else { doc.setDrawColor(...ORANYE); doc.setLineWidth(0.8); doc.line(12, 30, L - 12, 30); }
  let y = 38, jumlah = 0;
  rows.forEach((r, ri) => {
    const h = hitungGrid(r, kolom, peng, tpls[normKode(r.kode)]), a = armadaDari(r.armada), tinggi = Math.max(34 + h.baris.length * 7, peta ? 8 + PETA_H + 12 : 0);
    if (y + tinggi > T - 18) { doc.addPage(); y = 16; }
    const hal = doc.getNumberOfPages();
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(`${kodeTampil(r.kode)} · ${r.rute || "-"}`, 12, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU);
    doc.text(`Kode project ${kodeTampil(r.kode)} · Armada ${a ? a.nama : r.armada}${r.kontainer ? " · Kontainer " + namaKontainer(r.kontainer) : ""} · Jenis ${jenisDari(r) === "murni" ? "Murni" : "Additional"}${r.jarak ? ` · Jarak PP ${r.jarak} km` : ""}`, 12, y + 5);
    const body = h.baris.map((b) => [b.n, b.k === "bbm" && h.liter ? `${r.jarak} km ÷ ${h.rasio} = ${Math.round(h.liter * 10) / 10} L × ${rp(h.solar)}` : "", rp(b.v)]);
    if (h.pembulatan) body.push(["Pembulatan", "", `${h.pembulatan > 0 ? "+" : "-"}${rp(Math.abs(h.pembulatan))}`]);
    body.push(["TOTAL", "", rp(h.total)]); jumlah += h.total;
    doc.autoTable({ startY: y + 8, head: [["Komponen", "Keterangan", "Jumlah"]], body, theme: "grid", margin: { left: 12, right: peta ? TBL_KANAN : 12, top: 16, bottom: 16 }, styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.8, lineColor: GARIS, lineWidth: 0.15, textColor: [26, 26, 26] },
      headStyles: { fillColor: BIRU_MUDA, textColor: NAVY, fontStyle: "bold" }, columnStyles: { 2: { halign: "right", cellWidth: peta ? 28 : 38 } }, didParseCell: (d) => { if (d.row.index === body.length - 1) d.cell.styles.fontStyle = "bold"; } });
    const akhir = doc.getNumberOfPages(); let tp = 0; // peta digambar di halaman tempat blok mulai, lalu kembali ke halaman terakhir
    if (peta) { doc.setPage(hal); tp = gambarPeta(doc, peta[ri], L - 12 - PETA_W, y + 8); doc.setPage(akhir); }
    y = hal === akhir ? Math.max(doc.lastAutoTable.finalY, y + 8 + tp) + 10 : doc.lastAutoTable.finalY + 10;
  });
  if (rows.length > 1) { doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(`Jumlah ${rows.length} baris: ${rp(jumlah)}`, L - 12, y, { align: "right" }); }
  if (A) A.selesai(doc, { judul: "Rincian Uang Jalan" }); else { const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setDrawColor(214, 214, 214); doc.setLineWidth(0.2); doc.line(12, T - 11, L - 12, T - 11); doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...ABU); doc.text(`Halaman ${i} dari ${n}`, L - 12, T - 7, { align: "right" }); } }
  return doc;
}
