/* Nominal harga tidak boleh keluar dari kolom/garis: font angka diperkecil 0,5 px per langkah sampai muat (min 7,5 px). Di aplikasi: jalankan setelah render dokumen, sebelum cetak PDF. */
(() => {
  const muat = td => { /* mengembalikan ukuran akhir */
    td.style.removeProperty('font-size'); const cs = getComputedStyle(td); let fs = parseFloat(cs.fontSize), n = 0;
    const lebar = () => { const r = document.createRange(); r.selectNodeContents(td); return r.getBoundingClientRect().width; };
    const ada = () => td.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
    while (lebar() > ada() && fs > 7.5 && n++ < 24) { fs -= 0.5; td.style.setProperty('font-size', fs + 'px', 'important'); }
    return fs;
  };
  /* satu ukuran untuk satu tabel: ukuran terkecil yang dibutuhkan sel mana pun */
  const semua = () => document.querySelectorAll('.isl-page table').forEach(tb => { const c = [...tb.querySelectorAll('td.r, td.lg')].filter(td => /\d/.test(td.textContent)); if (!c.length) return; const m = Math.min(...c.map(muat)); c.forEach(td => td.style.setProperty('font-size', m + 'px', 'important')); });
  let t; const jadwal = () => { cancelAnimationFrame(t); t = requestAnimationFrame(semua); };
  const mulai = () => { const l = document.getElementById('lihat'); if (!l) return; new MutationObserver(jadwal).observe(l, { childList: true, subtree: true }); jadwal(); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { mulai(); setTimeout(jadwal, 300); });
})();
