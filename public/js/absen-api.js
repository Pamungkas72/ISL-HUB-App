// Klien tipis fungsi absen bersama (kontrak: docs/kesepakatan/kontrak-fungsi-absen-depo.md). Satu jalur tulis untuk layar ISL HUB dan DEPO.
import { auth } from "./firebase-config.js";

/** Teks galat Indonesia per kode tetap; i18n.js menerjemahkan ke English lewat kamus. */
export const PESAN_GALAT = {
  TOKEN_TIDAK_VALID: "Sesi tidak valid. Masuk ulang lalu coba lagi.",
  TOKEN_KEDALUWARSA: "Sesi berakhir. Masuk ulang lalu coba lagi.",
  AKUN_BELUM_TERTAUT: "Akun belum ditautkan HRD ke data pegawai.",
  AKUN_NONAKTIF: "Akun tidak aktif.",
  PERAN_DITOLAK: "Peran akun ini tidak boleh memakai fitur absen.",
  ASAL_DITOLAK: "Alamat aplikasi tidak diizinkan.",
  ABSENSI_NONAKTIF: "Absensi sedang dinonaktifkan HRD.",
  DATA_TIDAK_VALID: "Isian belum benar. Periksa lalu kirim lagi.",
  FOTO_TIDAK_VALID: "Foto tidak sah atau lebih dari 1 MB. Ambil ulang.",
  AKURASI_BURUK: "Akurasi lokasi kurang. Pindah ke area terbuka, lokasi diperbarui otomatis.",
  TIDAK_TERJADWAL: "Hari ini tidak ada jadwal kerja. Absen tidak diperlukan.",
  SUDAH_MASUK: "Absen masuk sudah tercatat. Yang berlaku absen pertama.",
  BELUM_MASUK: "Belum ada absen masuk.",
  SUDAH_PULANG: "Absen pulang sudah tercatat.",
  BATAS_PULANG_LEWAT: "Batas absen pulang sudah lewat.",
  PULANG_AWAL: "Belum waktunya pulang.",
  DI_LUAR_ZONA: "Di luar zona. Lengkapi formulir dinas luar, lalu kirim lagi.",
  DINAS_DITOLAK: "Dinas luar hari ini ditolak HRD. Absen di kantor.",
  DINAS_SUDAH_ADA: "Sudah ada pengajuan dinas luar aktif pada tanggal itu.",
  PENGAJUAN_TIDAK_DITEMUKAN: "Pengajuan tidak ditemukan.",
  TERLALU_SERING: "Terlalu sering. Tunggu sebentar lalu coba lagi.",
  JARINGAN: "Koneksi bermasalah. Periksa koneksi lalu coba lagi.",
  GALAT_SERVER: "Terjadi kendala di server. Coba lagi sebentar lagi.",
};
export const pesanGalat = (kode) => PESAN_GALAT[kode] || PESAN_GALAT.GALAT_SERVER;

/** Blob (JPEG/PNG/WebP/PDF) -> base64 tanpa awalan data:. */
export const blobKeBase64 = (blob) => new Promise((ok, gagal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] || "");
  r.onerror = () => gagal(r.error);
  r.readAsDataURL(blob);
});

const kirimSekali = async (nama, badan, paksaToken) => {
  const u = auth.currentUser;
  if (!u) return { ok: false, kode: "TOKEN_TIDAK_VALID", pesan: PESAN_GALAT.TOKEN_TIDAK_VALID };
  const token = await u.getIdToken(paksaToken);
  const res = await fetch(`/api/absen/${nama}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(badan) });
  try { return await res.json(); } catch (_) { return { ok: false, kode: "GALAT_SERVER", pesan: PESAN_GALAT.GALAT_SERVER }; }
};

/** Panggil fungsi absen. idKlien dibuat sekali agar percobaan ulang tidak mencatat dua kali. Keluaran {ok,data} | {ok:false,kode,pesan,rinci}. */
export async function panggilAbsen(nama, badan = {}) {
  const b = { ...badan, idKlien: badan.idKlien || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)) };
  let r;
  try { r = await kirimSekali(nama, b, false); } catch (_) { try { r = await kirimSekali(nama, b, false); } catch (__) { return { ok: false, kode: "JARINGAN", pesan: PESAN_GALAT.JARINGAN }; } } // galat jaringan: ulang sekali
  if (!r.ok && r.kode === "TOKEN_KEDALUWARSA") { try { r = await kirimSekali(nama, b, true); } catch (_) { return { ok: false, kode: "JARINGAN", pesan: PESAN_GALAT.JARINGAN }; } }
  return r;
}
