// Tarik data kehadiran milik sendiri: PDF operasional (aksen saja, tanpa kop, A4) dan Excel. Hanya data akun yang login.
const C = { ink: [19, 40, 61], mu: [93, 112, 133], bd: [220, 229, 239], nv: [10, 61, 102], ac: [247, 148, 29], bg: [243, 247, 251] };
const ML = 12, W = 186;
const pustaka = async (cek, pesan) => { for (let i = 0; i < 40 && !cek(); i++) await new Promise((r) => setTimeout(r, 250)); if (!cek()) throw new Error(pesan); };
const tglPenuh = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const KOLOM = ["Tanggal", "Hari", "Masuk", "Pulang", "Status", "Terlambat (menit)", "Lokasi", "Catatan pulang"];
/** baris: [{ tanggal, hari, masuk, pulang, status, telat, lokasi, catatan }]; ringkas: [[label, nilai]]. */
const sel = (b) => [tglPenuh(b.tanggal), b.hari, b.masuk || "–", b.pulang || "–", b.status, b.telat || 0, b.lokasi || "–", b.catatan || "–"];

export async function unduhPdfSaya({ nama, dari, sampai, jadwal, baris, ringkas }) {
  await pustaka(() => window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable, "Pustaka PDF belum siap. Coba lagi sebentar lagi.");
  const A = window.PdfAksen; if (A) await A.siapLogo();
  const d = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const teks = (t, x, y, { size = 8.5, bold = false, warna = C.ink, align = "left" } = {}) => { d.setFont("helvetica", bold ? "bold" : "normal"); d.setFontSize(size); d.setTextColor(...warna); d.text(String(t), x, y, { align }); };
  const lw = A ? A.logo(d, ML, 9.5, 8) : 0;
  teks("Kehadiran Saya", ML + (lw ? lw + 3 : 0), 14, { size: 15, bold: true, warna: C.ac });
  teks(`${nama} · Jadwal ${jadwal}`, ML + (lw ? lw + 3 : 0), 18.4, { size: 7.5, warna: C.mu });
  teks(`Periode ${tglPenuh(dari)} – ${tglPenuh(sampai)}`, 190, 13, { size: 9, bold: true, align: "right" });
  teks(`Dibuat ${new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}`, 190, 17, { size: 6.8, warna: C.mu, align: "right" });
  if (A) A.gradien(d, ML, 23, W); else { d.setDrawColor(...C.nv); d.setLineWidth(0.5); d.line(ML, 23, ML + W, 23); }
  const lebar = W / ringkas.length;
  ringkas.forEach(([l, v], i) => { const x = ML + i * lebar; teks(String(v), x, 33, { size: 13, bold: true, warna: C.nv }); teks(l, x, 37.5, { size: 7, warna: C.mu }); });
  d.autoTable({ startY: 43, margin: { left: ML, right: ML, top: 26, bottom: 16 }, head: [KOLOM], body: baris.map(sel), theme: "grid", tableWidth: W,
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 1.4, lineColor: C.bd, lineWidth: 0.15, textColor: C.ink, overflow: "linebreak" },
    headStyles: { fillColor: C.bg, textColor: C.nv, fontStyle: "bold" } });
  if (A) A.selesai(d, { judul: "Kehadiran Saya" });
  d.save(`kehadiran-saya-${dari}_${sampai}.pdf`);
}

export async function unduhExcelSaya({ nama, dari, sampai, jadwal, baris, ringkas }) {
  await pustaka(() => window.XLSX, "Pustaka Excel belum siap. Coba lagi sebentar lagi.");
  const X = window.XLSX, wb = X.utils.book_new();
  const rekap = X.utils.aoa_to_sheet([["Kehadiran Saya"], ["Nama", nama], ["Jadwal", jadwal], ["Periode", `${dari} s.d. ${sampai}`], [], ...ringkas]);
  rekap["!cols"] = [{ wch: 22 }, { wch: 28 }];
  const det = X.utils.aoa_to_sheet([KOLOM, ...baris.map((b) => [b.tanggal, b.hari, b.masuk || "", b.pulang || "", b.status, b.telat || 0, b.lokasi || "", b.catatan || ""])]);
  det["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 14 }, { wch: 16 }, { wch: 26 }, { wch: 18 }];
  X.utils.book_append_sheet(wb, rekap, "Rekap"); X.utils.book_append_sheet(wb, det, "Detail");
  X.writeFile(wb, `kehadiran-saya-${dari}_${sampai}.xlsx`);
}
