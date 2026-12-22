/* Nominal harga tidak boleh keluar dari kolom/garis: font angka diperkecil 0,5 px per langkah sampai muat (min 7,5 px). Di aplikasi: jalankan setelah render dokumen, sebelum cetak PDF. */
(() => {
  const muat = td => {
    td.style.removeProperty('font-size'); const cs = getComputedStyle(td), sat = td.querySelector('.isl-sat'); let fs = parseFloat(cs.fontSize), n = 0;
    const lebar = () => { const r = document.createRange(); r.selectNodeContents(td); if (sat && sat.parentNode === td) r.setEndBefore(sat); return r.getBoundingClientRect().width; };
    const ada = () => td.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
    while (lebar() > ada() && fs > 7.5 && n++ < 24) { fs -= 0.5; td.style.setProperty('font-size', fs + 'px', 'important'); }
    return fs;
  };
  /* satu ukuran untuk seluruh dokumen; sel teks (satuan, chip) tidak ikut mengecilkan nominal */
  const nominal = td => /\d/.test(td.textContent) && !!td.querySelector('.rp'), samakan = c => { if (!c.length) return; const m = Math.min(...c.map(muat)); c.forEach(td => td.style.setProperty('font-size', m + 'px', 'important')); };
  const sel = tb => [...tb.querySelectorAll('td.r, td.lg')].filter(td => /\d/.test(td.textContent));
  const semua = () => { const tabel = [...document.querySelectorAll('.isl-page table')]; samakan(tabel.flatMap(sel).filter(nominal)); tabel.forEach(tb => samakan(sel(tb).filter(td => !nominal(td) && !td.querySelector('.isl-chip,.q2-l')))); };
  let t; const jadwal = () => { cancelAnimationFrame(t); t = requestAnimationFrame(semua); };
  const mulai = () => { const l = document.getElementById('lihat'); if (!l) return; new MutationObserver(jadwal).observe(l, { childList: true, subtree: true }); jadwal(); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { mulai(); setTimeout(jadwal, 300); });
})();
