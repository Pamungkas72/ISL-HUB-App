// Logika murni cermin kop dokumen (dipakai dok-kop.js dan diuji tanpa Firebase).
/** Bagian pengaturan yang aman dibagikan ke semua akun aktif: kop surat, cap, logo. Bukan TTD dan bukan tarif/modal. */
function cerminKop(peng) {
  const p = peng || {}, a = p.aset || {}, teks = (v) => (typeof v === "string" && /^(data:image\/|https?:\/\/)/.test(v) ? v : null);
  return { kop: p.kop && typeof p.kop === "object" ? p.kop : {}, cap: teks(a.cap), logo: teks(a.logo) };
}
exports.cerminKop = cerminKop;
