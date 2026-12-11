// Logika murni "Akun tim" per kelompok Daily Job (tanpa DOM/Firebase). Acuan: docs/kesepakatan/akun-tim-kelompok.md. Tampilan: daily-job-akun-tim.js.
const KET_TR = { ops: "Catat job, BAST, Inspeksi, BA, SJ/DO", admin: "Ops + atur Pengaturan Tracking termasuk hal kritikal; hanya di Tracking", kepala: "Atur operasional kelompok, menyetujui dana", lihat: "Memantau tanpa mengubah" };
const KET_UM = { ops: "Mencatat dan mengelola job kelompok ini", kepala: "Menyetujui dana kelompok, satu kepala per kelompok", lihat: "Memantau tanpa mengubah" };
const NAMA_TR = { ops: "Ops (Operasional)", admin: "Admin Tracking", kepala: "Head (Kepala divisi)", lihat: "Lihat saja" };
const NAMA_UM = { ops: "Anggota", kepala: "Kepala divisi", lihat: "Lihat saja" };
const CHIP_TR = { ops: "Ops", admin: "Admin Tracking", kepala: "Head", lihat: "Lihat saja" };

export const adalahTracking = (kel) => !!kel && kel.profil === "tracking";
/** Jabatan yang boleh dipilih: Admin Tracking hanya untuk profil tracking. */
export const urutJabatan = (kel) => (adalahTracking(kel) ? ["ops", "admin", "kepala", "lihat"] : ["ops", "kepala", "lihat"]);
export const opsiJabatan = (kel) => urutJabatan(kel).map((k) => ({ k, n: (adalahTracking(kel) ? NAMA_TR : NAMA_UM)[k], ket: (adalahTracking(kel) ? KET_TR : KET_UM)[k] }));
export const labelJabatan = (kel, k) => (adalahTracking(kel) ? CHIP_TR : NAMA_UM)[k] || "";
export const namaJabatan = (kel, k) => (adalahTracking(kel) ? NAMA_TR : NAMA_UM)[k] || "";
/** Jabatan dihitung dari data kelompok dan akun: kepala > Admin Tracking > Lihat saja > Ops. */
export function jabatanDari(a, kel) {
  const uid = a && (a.uid || a.id);
  if (((kel && kel.kepala) || []).includes(uid)) return "kepala";
  if (adalahTracking(kel) && ((kel && kel.adminKel) || []).includes(uid)) return "admin";
  const dj = a && ((a.akses && a.akses.dj) ?? a.dj);
  return dj === 1 ? "lihat" : "ops";
}
/** Anggota yang kini kepala kelompok selain uid tujuan (untuk peringatan "Kepala saat ini ... akan menjadi ..."). */
export const kepalaLain = (kel, anggota, uid) => { const id = ((kel && kel.kepala) || []).find((x) => x !== uid); return id ? (anggota || []).find((a) => a.uid === id) || { uid: id, nama: "" } : null; };
/** Kepala dulu, lalu nama. */
export const urutAnggota = (l, kel) => [...l].sort((x, y) => (jabatanDari(y, kel) === "kepala") - (jabatanDari(x, kel) === "kepala") || String(x.nama).localeCompare(String(y.nama), "id"));
/** Tracking tanpa Admin Tracking ditandai: semua anggota sementara berhak (masa transisi). */
export const adminKosong = (kel) => adalahTracking(kel) && !((kel && kel.adminKel) || []).length;
/** Hasil rolling pada data kelompok: { kepala, adminKel } baru. Head tunggal; keluar dari Head/Admin Tracking melepas uid. */
export function terapkanJabatan(kel, uid, jab) {
  const lepas = (l) => (l || []).filter((x) => x !== uid);
  let kepala = lepas(kel.kepala), adminKel = lepas(kel.adminKel);
  if (jab === "kepala") kepala = [uid]; else if (jab === "admin" && adalahTracking(kel)) adminKel = [...adminKel, uid];
  return { kepala, adminKel };
}
export const inisial = (n) => (String(n || "?").trim()[0] || "?").toUpperCase();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Galat email ("" bila sah): format dan duplikat di anggota yang sudah termuat (server tetap memeriksa seluruh akun). */
export function galatEmail(v, anggota = []) {
  const s = String(v || "").trim().toLowerCase();
  if (!s) return "Isi email.";
  if (!EMAIL.test(s)) return "Tulis alamat email yang benar.";
  const a = anggota.find((x) => String(x.email || "").toLowerCase() === s);
  return a ? `Email ini sudah dipakai akun ${a.nama || a.email}.` : "";
}
export const galatNama = (v) => { const s = String(v || "").trim(); return s.length < 2 ? "Isi nama lengkap (minimal 2 huruf)." : s.length > 80 ? "Nama maksimal 80 huruf." : ""; };
export const galatWa = (v) => { const s = String(v || "").trim(); return !s || /^[+\d][\d\s-]{5,}$/.test(s) ? "" : "Isi nomor WhatsApp, misalnya 0812 3456 7890."; };
/** Isi kolom Riwayat akun: "Ops → Admin Tracking". */
export const ringkasUbah = (kel, dari, ke) => `${labelJabatan(kel, dari)} → ${labelJabatan(kel, ke)}`;
