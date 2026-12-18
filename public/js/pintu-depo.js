// ===========================================================
// PINTU DEPO ISL — chip DEPO ISL di portal login hanya MENGALIHKAN ke aplikasi DEPO.
// DEPO = project Firebase terpisah: ISL HUB tidak memproses kredensial, tidak bertukar token/kode, tidak membaca data DEPO.
// Isi alamat aplikasi DEPO di sini saja (satu konstanta, daftar putih). Kosong = pintu belum aktif (tombol nonaktif).
// ===========================================================
export const URL_APLIKASI_DEPO = "https://depo-isl-1.web.app/"; // alamat aplikasi DEPO (wajib https); kosongkan untuk menonaktifkan pintu

/* Tujuan pengalihan: hanya dari konstanta di atas (bukan dari parameter pengguna). "" bila belum diisi atau tidak aman. */
export function tujuanDepo(basis = URL_APLIKASI_DEPO) {
  if (!basis) return "";
  try {
    const u = new URL(basis);
    if (u.protocol !== "https:" || u.username || u.password) return "";
    u.search = ""; u.hash = "";
    return u.href;
  } catch (_) { return ""; }
}
