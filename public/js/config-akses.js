// ===========================================================
// AKSES — satu-satunya tempat yang perlu kamu isi sendiri.
// Hanya akun dengan email ini yang boleh MENGEDIT di halaman
// Master Rate. Akun lain (mis. Fathur) hanya bisa melihat.
// Email yang sama juga harus ditulis di firestore.rules
// (lihat firestore.rules.tambahan.txt), supaya pembatasan
// berlaku di sisi server, bukan hanya di tampilan.
// ===========================================================
export const EMAIL_MASTER = "codcodan1@gmail.com";

/* Nama awal master bila dokumen pengguna-nya belum punya nama (diisi sekali oleh isiNamaAkun). Bukan nama tampilan: nama sebenarnya dari profil / nama_akun. */
export const NAMA_MASTER = "Ega Mulya";
// Pojok kanan atas: nama profil > displayName > username > "Pengguna" (email tidak ditampilkan); master diberi " · Owner".
export function labelAkun(email, nama, profil) {
  const p = profil || {}, n = String(p.nama || "").trim() || String(nama || "").trim() || String(p.username || "").trim();
  return adalahMaster(email) ? `${n || "Master"} · Owner` : n || "Pengguna";
}

export function adalahMaster(email) {
  if (!email) return false;
  if (EMAIL_MASTER.startsWith("GANTI_")) return false;
  return String(email).trim().toLowerCase() === EMAIL_MASTER.trim().toLowerCase();
}

export function emailMasterBelumDiisi() {
  return EMAIL_MASTER.startsWith("GANTI_");
}
