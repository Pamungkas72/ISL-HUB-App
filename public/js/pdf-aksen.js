// Aksen seragam untuk PDF yang digambar langsung dengan jsPDF (mm): bingkai tema-b, logo asli, kaki "PT … · judul No. … · Hal i/n".
// Acuan: docs/aturan-dokumen.md. Dipakai dokumen operasional/laporan; dokumen formal HTML tetap lewat renderDok (app-core.js).
(function () {
  const NV = [10, 61, 102], BL = [20, 98, 163], AC = [242, 140, 40], MU = [95, 110, 128];
  const campur = (a, b, t) => a.map((c, i) => Math.round(c + (b[i] - c) * t));
  const ukuran = (d) => [d.internal.pageSize.getWidth(), d.internal.pageSize.getHeight()];
  // muat js/logo.js bila belum ada (dipanggil sebelum membuat PDF)
  const siapLogo = () => window.__ISL_LOGO ? Promise.resolve(window.__ISL_LOGO) : new Promise((ok) => { const s = document.createElement('script'); s.src = 'js/logo.js'; s.onload = s.onerror = () => ok(window.__ISL_LOGO || ''); document.head.appendChild(s); });
  // logo asli ISL setinggi h mm (rasio 520:301); kembalikan lebar yang dipakai
  const logo = (d, x, y, h = 9) => { const w = h * 520 / 301; try { if (window.__ISL_LOGO) { d.addImage(window.__ISL_LOGO, 'PNG', x, y, w, h); return w; } } catch (e) { /* logo gagal: lanjut tanpa logo */ } return 0; };
  // garis gradien biru → oranye
  const gradien = (d, x, y, w, lw = 0.7) => { const n = 40; for (let i = 0; i < n; i++) { d.setDrawColor(...campur(BL, AC, i / (n - 1))); d.setLineWidth(lw); d.line(x + w * i / n, y, x + w * (i + 1) / n, y); } };
  // bingkai tema-b di halaman aktif: strip kiri, pita diagonal kanan atas, aksen bawah
  const bingkaiHal = (d) => { const [W, H] = ukuran(d), n = 30;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); d.setFillColor(...(t < .55 ? campur(NV, BL, t / .55) : campur(BL, AC, (t - .55) / .45))); d.rect(0, H * i / n, 3.2, H / n + 0.2, 'F'); }
    for (let i = 0; i < n; i++) { d.setFillColor(...campur(BL, AC, i / (n - 1))); d.rect(3.2 + (W - 3.2) * i / n, H - 1.4, (W - 3.2) / n + 0.2, 1.4, 'F'); }
    d.setFillColor(...AC); d.triangle(W - 16, 0, W, 0, W, 16, 'F'); d.setFillColor(...BL); d.triangle(W - 24, 0, W - 18, 0, W, 18, 'F'); d.triangle(W - 24, 0, W, 18, W, 24, 'F'); };
  // kaki + bingkai di semua halaman (panggil sekali di akhir)
  const selesai = (d, { judul, nomor = '', ml = 12, entitas = 'PT Indo Sukses Logistik' } = {}) => { const n = d.getNumberOfPages(); const [W, H] = ukuran(d);
    for (let i = 1; i <= n; i++) { d.setPage(i); bingkaiHal(d); d.setDrawColor(...AC); d.setLineWidth(0.4); d.line(ml, H - 11, W - ml, H - 11);
      d.setFont('helvetica', 'normal'); d.setFontSize(7); d.setTextColor(...MU);
      d.text(`${entitas} · ${judul}${nomor ? ' No. ' + nomor : ''}`, ml, H - 7); d.text(`Hal ${i}/${n}`, W - ml, H - 7, { align: 'right' }); } };
  window.PdfAksen = { siapLogo, logo, gradien, selesai, warna: { NV, BL, AC, MU } };
})();
