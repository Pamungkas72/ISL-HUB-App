// Bantu uji Master Rute: item menu halaman dan menu ⋯ hanya ada di lembar bawah HP, jadi buka lembarnya dulu bila item belum ada.
exports.klikMR = async (p, sel) => {
  const klik = s => p.evaluate(q => { const e = document.querySelector(q); if (e) e.click(); return !!e; }, s);
  if (!await p.evaluate(s => !!document.querySelector(s), sel)) {
    const buka = /uj-sub/.test(sel) ? '[data-aksi="m-pilih-uj"]' : /uj-(impor|templat|ekspor|peng|peng-lain|tambah)"/.test(sel) ? '[data-aksi="m-menu"]' : null;
    if (buka && await klik(buka)) await p.waitForTimeout(500);
  }
  return klik(sel);
};
