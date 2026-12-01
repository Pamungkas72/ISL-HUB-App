// PDF "Rincian Uang Jalan" (satu atau beberapa baris kalkulator). Pustaka jsPDF + autotable dimuat lewat app.html; kop dan footer sama gayanya dengan laporan-pdf.js.
import { hitungGrid, armadaDari, namaKontainer, kodeTampil, normKode, rp, jenisDari } from "./uang-jalan-hitung.js";

const NAVY = [16, 35, 63], ABU = [91, 101, 115], ORANYE = [248, 144, 0], BIRU_MUDA = [220, 234, 247], GARIS = [223, 228, 234];
const tglPanjang = () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
export const namaFilePdf = () => `rincian-uang-jalan_${new Date().toISOString().slice(0, 10)}.pdf`;

export function buatPdfRincian(rows, kolom, peng, tpls = {}, oleh = "") {
  const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error("Pustaka PDF belum termuat. Periksa koneksi internet lalu muat ulang halaman.");
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" }), L = doc.internal.pageSize.getWidth(), T = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU); doc.text("PT Indo Sukses Logistik · Marketing dan BD", 12, 13);
  doc.setFont("helvetica", "bold"); doc.setFontSize(17); doc.setTextColor(...NAVY); doc.text("Rincian Uang Jalan", 12, 21);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...ABU); doc.text(`Tanggal ${tglPanjang()}`, 12, 27);
  doc.setDrawColor(...ORANYE); doc.setLineWidth(0.8); doc.line(12, 30, L - 12, 30);
  let y = 38, jumlah = 0;
  rows.forEach((r) => {
    const h = hitungGrid(r, kolom, peng, tpls[normKode(r.kode)]), a = armadaDari(r.armada), tinggi = 34 + h.baris.length * 7;
    if (y + tinggi > T - 18) { doc.addPage(); y = 16; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(`${kodeTampil(r.kode)} · ${r.rute || "-"}`, 12, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...ABU);
    doc.text(`Kode project ${kodeTampil(r.kode)} · Armada ${a ? a.nama : r.armada}${r.kontainer ? " · Kontainer " + namaKontainer(r.kontainer) : ""} · Jenis ${jenisDari(r) === "murni" ? "Murni" : "Additional"}${r.jarak ? ` · Jarak PP ${r.jarak} km` : ""}`, 12, y + 5);
    const body = h.baris.map((b) => [b.n, b.k === "bbm" && h.liter ? `${r.jarak} km ÷ ${h.rasio} = ${Math.round(h.liter * 10) / 10} L × ${rp(h.solar)}` : "", rp(b.v)]);
    if (h.pembulatan) body.push(["Pembulatan", "", `${h.pembulatan > 0 ? "+" : "-"}${rp(Math.abs(h.pembulatan))}`]);
    body.push(["TOTAL", "", rp(h.total)]); jumlah += h.total;
    doc.autoTable({ startY: y + 8, head: [["Komponen", "Keterangan", "Jumlah"]], body, theme: "grid", margin: { left: 12, right: 12 }, styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.8, lineColor: GARIS, lineWidth: 0.15, textColor: [26, 26, 26] },
      headStyles: { fillColor: BIRU_MUDA, textColor: NAVY, fontStyle: "bold" }, columnStyles: { 2: { halign: "right", cellWidth: 38 } }, didParseCell: (d) => { if (d.row.index === body.length - 1) d.cell.styles.fontStyle = "bold"; } });
    y = doc.lastAutoTable.finalY + 10;
  });
  if (rows.length > 1) { doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(`Jumlah ${rows.length} baris: ${rp(jumlah)}`, L - 12, y, { align: "right" }); }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setDrawColor(214, 214, 214); doc.setLineWidth(0.2); doc.line(12, T - 11, L - 12, T - 11); doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...ABU);
    doc.text(`Dicetak ${tglPanjang()}${oleh ? " oleh " + oleh : ""} · ISL HUB Marketing dan BD`, 12, T - 7); doc.text(`Halaman ${i} dari ${n}`, L - 12, T - 7, { align: "right" }); }
  return doc;
}
