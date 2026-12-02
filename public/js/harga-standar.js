/* Harga jual standar per layanan: SATU sumber aturan untuk Master Rate, Quotation, formulir lini, dan batas harga aman (hargaMin).
   Skrip biasa (bukan modul) supaya bisa dimuat di mana saja: window.ISLHargaStandar. Kesepakatan: docs/kesepakatan/harga-jual-standar.md. */
(function (root) {
  const PEMBULATAN = 1000, KOLEKSI = 'harga_standar';
  const norm = s => String(s ?? '').trim().toLowerCase();
  const adaAngka = v => v !== null && v !== undefined && v !== '' && !isNaN(v);
  /* markup bawaan satu sumber: Depo 20%, lini lain 15% (dipakai saran DAN batas bawah) */
  const markupBawaan = liniId => (liniId === 'depo' ? 20 : 15);
  /* dibulatkan ke atas Rp1.000 (pembulatan desimal dulu supaya 1.000,0000001 tidak melompat) */
  const bulat = n => Math.ceil(Math.round(Number(n) * 100) / 100 / PEMBULATAN) * PEMBULATAN;
  const teksDim = d => Object.entries(d || {}).filter(([k, v]) => k !== 'tujuan' && v !== null && v !== undefined && String(v) !== '').sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + '=' + norm(v)).join(';');
  /* kunci layanan: lini + kategori layanan (atau kode layanan bila belum berkategori) + dimensi + satuan + tujuan; sama dengan baris matriks Bandingkan vendor */
  const kunci = t => [t.liniBisnisId, t.kategoriId ? 'k:' + t.kategoriId : 'l:' + norm(t.layanan), teksDim(t.dimensi), t.satuanKode || '', norm((t.dimensi || {}).tujuan)].join('|');
  /* id dokumen Firestore dari kunci: tanpa garis miring, bisa dibalik */
  const idDok = k => encodeURIComponent(k).replace(/\./g, '%2E');
  /* daftar dokumen harga_standar -> Map kunci -> harga (> 0) */
  const peta = docs => { const m = new Map(); (docs || []).forEach(d => { if (d && d.kunci && Number(d.harga) > 0) m.set(d.kunci, Number(d.harga)); }); return m; };
  /* nilai dasar tarif: master/admin = modal, akun lain = hargaMin (modal tidak pernah sampai ke sales). Hanya IDR dan aktif. */
  const dasar = (t, kelola) => {
    if (!t || t.aktif === false || (t.mataUang || 'IDR') !== 'IDR') return null;
    const v = kelola ? t.modal : t.hargaMin; return adaAngka(v) && Number(v) > 0 ? Number(v) : null;
  };
  /* kelompokkan tarif per kunci layanan: Map kunci -> tarif[] */
  const kelompok = tarif => { const m = new Map(); (tarif || []).forEach(t => { if (!t.liniBisnisId) return; const k = kunci(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return m; };
  /* otomatis (= batas bawah): modal tertinggi x (1 + markup), ceil Rp1.000. Akun sales memakai hargaMin tertinggi (sudah modal + markup yang sama). */
  const otomatis = (grup, markup, kelola, berlaku) => {
    const ok = (grup || []).filter(t => !berlaku || berlaku(t)), nilai = ok.map(t => dasar(t, kelola)).filter(v => v !== null);
    if (nilai.length) { const maks = Math.max(...nilai); return kelola ? bulat(maks * (1 + Number(markup) / 100)) : maks; }
    const hm = kelola ? ok.map(t => dasar(t, false)).filter(v => v !== null) : []; /* akun lihat-saja tanpa modal: hargaMin */
    return hm.length ? Math.max(...hm) : null;
  };
  /* hasil lengkap satu layanan: standar (bila ada), otomatis, nilai saran, dan apakah standar di bawah batas bawah */
  const saran = ({ standar, grup, markup, kelola, berlaku }) => {
    const s = adaAngka(standar) && Number(standar) > 0 ? Number(standar) : null, o = otomatis(grup, markup, kelola, berlaku);
    return { standar: s, otomatis: o, nilai: s !== null ? s : o, dibawah: s !== null && o !== null && s < o };
  };
  const H = { PEMBULATAN, KOLEKSI, markupBawaan, bulat, kunci, idDok, peta, dasar, kelompok, otomatis, saran };
  root.ISLHargaStandar = H;
  if (typeof module === 'object' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
