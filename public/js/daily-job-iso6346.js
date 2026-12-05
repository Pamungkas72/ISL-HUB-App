// Validasi digit cek nomor kontainer ISO 6346 (4 huruf pemilik/kategori + 6 digit seri + 1 digit cek). Murni.
const NILAI = (() => { const m = {}; let v = 10; for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") { if (v % 11 === 0) v++; m[c] = v++; } return m; })();

/** Normalisasi: huruf besar, tanpa spasi/strip. */
export const bersihKontainer = (no) => String(no || "").toUpperCase().replace(/[\s\-.]/g, "");
/** Digit cek yang benar untuk 10 karakter pertama, atau -1 bila format salah. */
export function digitCek(sepuluh) {
  const s = bersihKontainer(sepuluh).slice(0, 10);
  if (!/^[A-Z]{3}[UJZR][0-9]{6}$/.test(s)) return -1;
  let jml = 0;
  for (let i = 0; i < 10; i++) jml += (i < 4 ? NILAI[s[i]] : +s[i]) * 2 ** i;
  return (jml % 11) % 10;
}
/** true bila 11 karakter berformat benar dan digit cek cocok. */
export const cekIso6346 = (no) => { const s = bersihKontainer(no); return /^[A-Z]{3}[UJZR][0-9]{7}$/.test(s) && digitCek(s) === +s[10]; };
