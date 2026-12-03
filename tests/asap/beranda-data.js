// Pelengkap data uji Beranda: kelompok + job Daily Job dan ringkasan revenue tiruan (tiruan harness belum punya order/quotation).
const ym = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).slice(0, 7), d1 = `${ym}-01`;
const job = (k, status, tglTarget, tglSelesai) => ({ kelompokId: k, status, tglMasuk: d1, tglTarget, ...(tglSelesai ? { tglSelesai } : {}) });
const tambahan = {
  dj_kelompok: { k1: { nama: 'Marketing BD', profil: 'marketing', kepala: [] }, k2: { nama: 'Distribusi', profil: 'distribusi', kepala: [] } },
  dj_job: { a: job('k1', 'selesai', `${ym}-28`, d1), b: job('k1', 'selesai', `${ym}-28`, d1), c: job('k1', 'proses', `${ym}-28`), d: job('k2', 'proses', d1), e: job('k2', 'baru', d1), f: job('k2', 'selesai', d1, `${ym}-02`) },
};
// Ganti window.__islBeranda.ringkas di halaman (dipanggil setelah app dimuat), lalu gambar ulang lewat tab periode.
const RINGKAS = `(() => { const o = (n, om, order, m, b) => ({ nama: n, omzet: om, order, margin: m, bawahTarget: b, tren: [2, 3, 2, 5, 4, 6].map((x) => x * om / 20) });
  window.__islBeranda.ringkas = () => ({ dariOrder: true, margin: 18, omzet: 2650000000, order: 14, lalu: 2366000000, tren: [], top: [], target: 4250000000, aktif: 15, draf: 5, menunggu: 4, setuju: 6, tolak: 3, sisaHari: 28,
    lini: [o('Trucking', 1200000000, 6, 18, false), o('Freight Forwarding', 840000000, 5, 14, true), o('Gudang & Distribusi', 610000000, 3, 22, false)] });
  const t = document.querySelector('[data-bd-per="3bulan"]'); if (t) { t.click(); document.querySelector('[data-bd-per="bulan"]').click(); } })()`;
module.exports = { tambahan, RINGKAS };
