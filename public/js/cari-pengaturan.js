// Cari pengaturan (docs/kesepakatan/cari-pengaturan.md): indeks kartu pengaturan + kata kunci ID/EN.
// Teks dua bahasa ditulis di sini (wadah data-no-i18n) supaya pencarian English cocok dengan yang tampil.
import { e } from "./ui.js";

// [bagian, id kartu ("" = puncak bagian), judul ID, ket ID, judul EN, ket EN, kata kunci tambahan]
const INDEKS = [
  ["umum", "st-bhs", "Bahasa tampilan", "Indonesia atau English untuk akun Anda", "Display language", "Indonesian or English for your account", "language bahasa english indonesia"],
  ["umum", "st-tema", "Tema terang / gelap", "Ikut perangkat, terang, atau gelap", "Light / dark theme", "Follow device, light, or dark", "tema theme gelap dark terang light mode warna color tampilan display"],
  ["umum", "st-akun", "Username", "Nama pengguna untuk masuk", "Username", "User name for signing in", "username nama pengguna login masuk akun saya my account"],
  ["umum", "st-akun", "Ubah kata sandi", "Tautan atur kata sandi dikirim ke email", "Change password", "A password link is sent to your email", "kata sandi password sandi reset lupa forgot"],
  ["umum", "st-akun", "Peran akun saya", "Peran dan akses akun yang sedang masuk", "My account role", "Role and access of the signed-in account", "peran role akses access hak izin permission"],
  ["umum", "st-bio", "Masuk dengan biometrik", "Sidik jari, Face ID, Windows Hello, Touch ID", "Sign in with biometrics", "Fingerprint, Face ID, Windows Hello, Touch ID", "biometrik biometric sidik jari fingerprint face id touch windows hello passkey perangkat device"],
  ["profil", "", "Profil sales", "Nama, telepon, tanda tangan", "Sales profile", "Name, phone, signature", "profil profile sales telepon phone tanda tangan signature ttd"],
  ["ajuan", "", "Pengajuan hapus quotation", "Status dan keputusan hapus quotation", "Quotation delete requests", "Status and decisions on quotation deletion", "hapus delete quotation pengajuan request"],
  ["cadangan", "st-cad", "Unduh cadangan data", "Simpan salinan data ke perangkat", "Download data backup", "Save a copy of the data to this device", "cadangan backup unduh download otomatis"],
  ["cadangan", "st-pulih", "Pulihkan dari file cadangan", "Pilih file .json lalu konfirmasi", "Restore from backup file", "Pick a .json file, then confirm", "pulihkan restore impor import cadangan backup"],
  ["cadangan", "st-koreksi", "Riwayat koreksi rate", "Bersihkan nilai modal dari teks koreksi lama", "Rate correction history", "Remove cost values from old correction notes", "koreksi correction rate modal cost riwayat history"],
  ["timdivisi", "", "Tim divisi saya", "Anggota divisi yang Anda pimpin", "My division team", "Members of the division you lead", "tim team divisi division anggota member"],
  ["akses", "", "Akun dan akses", "Tambah akun, divisi, persetujuan, peran", "Accounts and access", "Add accounts, divisions, approvals, roles", "akun account tambah add user pengguna divisi division persetujuan approval peran role akses access"],
  ["akses", "", "Cabut login biometrik anggota", "Buka akun anggota, lalu Cabut login biometrik", "Revoke member biometric sign-in", "Open the member account, then revoke biometric sign-in", "biometrik biometric cabut revoke sidik jari fingerprint perangkat device"],
  ["akses", "", "Nonaktifkan akun anggota", "Buka akun anggota, lalu Nonaktifkan", "Deactivate member account", "Open the member account, then deactivate", "nonaktif deactivate blokir block hapus delete akun account"],
  ["notifikasi", "", "Notifikasi email ke customer", "Isi, waktu, riwayat", "Customer email notifications", "Content, timing, history", "notifikasi notification email surel pengingat reminder customer"],
  ["fitur", "", "Fitur aplikasi", "Nyalakan atau matikan Absensi untuk semua akun", "App features", "Turn Attendance on or off for all accounts", "fitur feature saklar switch toggle absensi absen attendance aktif nonaktif nyalakan matikan"],
  ["integrasi", "", "Kunci Google Maps", "Jarak dan tol", "Google Maps key", "Distance and tolls", "integrasi integration google maps api kunci key jarak distance tol toll"],
  ["ttd", "", "Tanda tangan email", "Nama, kontak, layanan di bawah email otomatis", "Email signature", "Name, contact, services under automatic emails", "tanda tangan signature email ttd"],
  ["sistem", "st-modal", "Keamanan modal", "Modal disimpan terpisah, khusus master", "Cost security", "Cost is stored separately, master only", "modal cost keamanan security pisah separate"],
  ["sistem", "st-bersih-q", "Pembersihan quotation", "Quotation diabaikan atau lewat masa", "Quotation cleanup", "Ignored or expired quotations", "pembersihan cleanup bersih quotation lewat masa expired abaikan"],
  ["sistem", "st-user-lama", "Akun anggota lama (username)", "Nonaktifkan akun username lama", "Legacy member accounts (username)", "Deactivate old username accounts", "username lama legacy old nonaktif deactivate"],
  ["sistem", "st-firebase", "Cek koneksi Firebase", "Uji tulis dan aturan Firebase", "Check Firebase connection", "Test writes and Firebase rules", "firebase koneksi connection aturan rules diagnosa diagnose cek check"],
  ["biaya", "", "Biaya sistem", "Sisa saldo dan pemakaian backend Google Cloud", "System costs", "Remaining balance and Google Cloud backend usage", "biaya cost saldo balance firebase google cloud tagihan billing pemakaian usage budget habis"],
  ["biaya", "bx-grafik", "Catat top up", "Catat isi ulang saldo Google Cloud", "Record top-up", "Record a Google Cloud balance top-up", "top up topup isi saldo catat record prabayar prepaid"],
  ["biaya", "bx-riwayat", "Saldo awal dan riwayat top up", "Ubah saldo awal, lihat riwayat top up", "Starting balance and top-up history", "Change the starting balance, view top-up history", "saldo awal starting balance riwayat history"],
];
const en = () => window.ISLBahasa && window.ISLBahasa.baca() === "en";
const rapi = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export const teks = (id, eng) => (en() ? eng : id);

/* Cari di bagian yang terlihat saja (label bagian = nama di menu), semua kata harus cocok; judul cocok di urutan atas */
export function cari(q, bagian) {
  const kata = rapi(q).split(/\s+/).filter(Boolean); if (!kata.length) return [];
  const nama = Object.fromEntries(bagian.map((b) => [b.id, b.label]));
  return INDEKS.filter((x) => x[0] in nama).map(([bag, id, j, k, je, ke, kunci]) => {
    const judul = en() ? je : j, isi = rapi([j, k, je, ke, kunci, nama[bag]].join(" ")), jr = rapi(judul);
    if (!kata.every((w) => isi.includes(w))) return null;
    return { bag, id, judul, ket: en() ? ke : k, jalur: en() && window.ISLBahasa.terjemah ? window.ISLBahasa.terjemah(nama[bag]) : nama[bag], skor: kata.filter((w) => jr.includes(w)).length };
  }).filter(Boolean).sort((a, b) => b.skor - a.skor);
}

const tandai = (s, q) => { // bungkus kata yang cocok dengan <mark>, sisanya di-escape
  const kata = rapi(q).split(/\s+/).filter(Boolean), r = rapi(s); let out = "", i = 0;
  while (i < s.length) { const w = kata.find((x) => r.startsWith(x, i)); if (w) { out += `<mark>${e(s.slice(i, i + w.length))}</mark>`; i += w.length; } else out += e(s[i++]); }
  return out;
};

export function htmlHasil(q, bagian, ikonBag) {
  const h = cari(q, bagian), ik = Object.fromEntries(bagian.map((b) => [b.id, ikonBag[b.ikon] || ""]));
  if (!h.length) return `<div class="st-cari-n" data-no-i18n>${e(teks(`Tidak ada pengaturan untuk "${q}". Coba kata lain, mis. tema, bahasa, kata sandi.`, `No settings match "${q}". Try another word, e.g. theme, language, password.`))}</div>`;
  return `<div class="st-cari-n" data-no-i18n>${teks(`${h.length} hasil`, `${h.length} result${h.length > 1 ? "s" : ""}`)}</div><div class="st-menu" data-no-i18n>${h.map((x, i) =>
    `<button type="button" class="st-bag st-cari-h${i === 0 ? " is-aktif" : ""}" data-st="cari-buka" data-v="${x.bag}" data-k="${x.id}"><span class="st-bag__ik">${ik[x.bag]}</span><span class="st-bag__t"><b>${tandai(x.judul, q)}</b><small class="st-cari-j">${e(x.jalur)}</small><small>${e(x.ket)}</small></span><span class="st-bag__p">›</span></button>`).join("")}</div>`;
}

export const htmlKolom = (q) => `<div class="st-cari" role="search" data-no-i18n><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="st-cari" type="search" autocomplete="off" spellcheck="false" value="${e(q)}" placeholder="${e(teks("Cari pengaturan, mis. biometrik, tema", "Search settings, e.g. biometric, theme"))}" aria-label="${e(teks("Cari pengaturan", "Search settings"))}"><button type="button" class="st-cari-x" data-st="cari-hapus" aria-label="${e(teks("Hapus pencarian", "Clear search"))}" ${q ? "" : "hidden"}>✕</button></div>`;

/* Sesudah memilih hasil: gulir ke kartu dan sorot ±2 detik */
export function sorot(id) {
  const k = id && document.getElementById(id);
  if (!k) return window.scrollTo({ top: 0 });
  k.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  k.classList.add("st-sorot"); setTimeout(() => k.classList.remove("st-sorot"), 2200);
}
