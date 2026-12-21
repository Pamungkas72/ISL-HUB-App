// Login DEPO ISL di portal ISL HUB (chip DEPO ISL). Kontrak: docs/kesepakatan/serah-terima-isl-hub-chip-depo.md
// Setelah Masuk: login ke Firebase depo (aplikasi kedua "depo", sesi hanya di memori) → buatKodeMasuk → pindah ke /serah-terima#k=<kode> → signOut.
// ISL HUB tidak menyimpan kredensial/sesi DEPO dan tidak membaca datanya. Teks Indonesia diterjemahkan oleh i18n.js (kamus i18n-en.js).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { basisDepo, alamatSerahTerima, KONFIG_DEPO, REGION_DEPO, ABSEN_DEPO_AKTIF } from "./pintu-depo.js";
import { absensiAktif } from "./fitur.js";

const $ = (id) => document.getElementById(id);
const fLogin = $("dp-form"), fMinta = $("dp-minta"), kotakGalat = $("dp-error"), info = $("dp-info");
const TEKS = {
  kredensial: "Email atau kata sandi tidak cocok.", nonaktif: "Akun belum aktif. Hubungi admin.", banyak: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  jaringan: "Tidak ada koneksi. Periksa jaringan lalu coba lagi.", umum: "Terjadi kendala. Coba lagi sebentar lagi.",
  mintaSudah: "Permintaan untuk email ini sedang diperiksa.", mintaBanyak: "Terlalu banyak permintaan. Coba lagi nanti.", mintaInvalid: "Periksa isian Anda. Semua kolom wajib diisi dengan benar.",
};
const galat = (t) => { kotakGalat.textContent = t || ""; kotakGalat.classList.toggle("hidden", !t); };
const infoTampil = (t) => { info.textContent = t || ""; info.classList.toggle("hidden", !t); };
function pesanGalat(e) {
  const c = (e && e.code) || "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email", "auth/missing-password"].includes(c)) return TEKS.kredensial;
  if (c === "auth/too-many-requests") return TEKS.banyak;
  if (c === "auth/network-request-failed") return TEKS.jaringan;
  if (c.endsWith("permission-denied")) return TEKS.nonaktif; // buatKodeMasuk menolak akun nonaktif
  return TEKS.umum;
}

const btnAbsen = $("dp-absen");
if (ABSEN_DEPO_AKTIF) absensiAktif().then((on) => { if (on) btnAbsen.classList.remove("hidden"); }); // tersembunyi bawaan, tanpa kedipan

let siap; // aplikasi Firebase DEPO dibuat sekali, saat pertama dibutuhkan
function mulaiDepo() {
  if (!siap) siap = (async () => {
    if (!basisDepo()) throw new Error("alamat");
    const app = initializeApp(KONFIG_DEPO, "depo");
    return { auth: initializeAuth(app, { persistence: inMemoryPersistence }), fungsi: getFunctions(app, REGION_DEPO) };
  })().catch((e) => { siap = null; throw e; });
  return siap;
}

fLogin.addEventListener("submit", async (ev) => {
  ev.preventDefault(); galat(""); infoTampil("");
  const tombol = $("dp-submit"), teks = tombol.textContent, keAbsen = !!(ev.submitter && ev.submitter.id === "dp-absen"); tombol.disabled = true; btnAbsen.disabled = true; tombol.textContent = "Memeriksa…";
  let pindah = false;
  try {
    const { auth, fungsi } = await mulaiDepo();
    await signInWithEmailAndPassword(auth, $("dp-email").value.trim(), $("dp-password").value);
    const { data } = await httpsCallable(fungsi, "buatKodeMasuk")();
    const tujuan = alamatSerahTerima(data && data.kode, undefined, keAbsen ? "absen" : ""); if (!tujuan) throw new Error("kode");
    await signOut(auth).catch(() => {}); // sesi depo tidak tertinggal di origin ISL HUB
    $("dp-password").value = ""; pindah = true; location.assign(tujuan);
  } catch (e) {
    try { const { auth } = await mulaiDepo(); await signOut(auth); } catch (_) { /* tidak ada sesi */ }
    galat(pesanGalat(e));
  } finally { if (!pindah) { tombol.disabled = false; btnAbsen.disabled = false; tombol.textContent = teks; } }
});

$("dp-lupa").addEventListener("click", async (ev) => {
  ev.preventDefault(); galat("");
  const email = $("dp-email").value.trim();
  if (!email) return infoTampil("Isi email lebih dulu, lalu pilih Lupa kata sandi.");
  try { const { auth } = await mulaiDepo(); await sendPasswordResetEmail(auth, email); } catch (_) { /* jawaban selalu sama: tidak membocorkan akun */ }
  infoTampil("Bila email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim.");
});

const tukar = (minta) => { // form masuk <-> minta akun, judul dan tautan ikut berganti
  galat(""); fLogin.classList.toggle("hidden", minta); fMinta.classList.toggle("hidden", !minta);
  $("dp-tog-minta").parentElement.classList.toggle("hidden", minta); $("dp-lupa").parentElement.classList.toggle("hidden", minta); $("dp-tog-masuk").parentElement.classList.toggle("hidden", !minta);
  $("dp-judul").textContent = minta ? "Minta akun" : "Masuk";
  $("dp-sub").textContent = minta ? "Admin akan memeriksa permintaan Anda. Akun aktif setelah disetujui." : "Gunakan akun yang sudah terdaftar. Belum punya? Daftar akun.";
  (minta ? $("dp-mk-nama") : $("dp-email")).focus();
};
$("dp-tog-minta").addEventListener("click", (e) => { e.preventDefault(); infoTampil(""); tukar(true); });
$("dp-tog-masuk").addEventListener("click", (e) => { e.preventDefault(); tukar(false); });

fMinta.addEventListener("submit", async (ev) => {
  ev.preventDefault(); galat("");
  const tombol = $("dp-mk-kirim"), teks = tombol.textContent; tombol.disabled = true; tombol.textContent = "Mengirim…";
  try {
    const { fungsi } = await mulaiDepo();
    await httpsCallable(fungsi, "mintaAkun")({ nama: $("dp-mk-nama").value, email: $("dp-mk-email").value, perusahaan: $("dp-mk-pt").value, wa: $("dp-mk-wa").value });
    fMinta.reset(); tukar(false); infoTampil("Permintaan terkirim. Kami akan menghubungi Anda setelah diperiksa.");
  } catch (e) {
    const c = (e && e.code) || "";
    galat(c.endsWith("already-exists") ? TEKS.mintaSudah : c.endsWith("resource-exhausted") ? TEKS.mintaBanyak : c.endsWith("invalid-argument") ? TEKS.mintaInvalid : TEKS.umum);
  } finally { tombol.disabled = false; tombol.textContent = teks; }
});

// ikon mata kata sandi (sama dengan form ISL HUB, supaya kartu tidak berubah saat pindah chip)
const MATA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const CORET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.9 17.9A10.6 10.6 0 0 1 12 19C5.6 19 2 12 2 12a18 18 0 0 1 5.1-5.9M9.9 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M1 1l22 22M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
{
  const inp = $("dp-password"), wrap = document.createElement("div"), btn = document.createElement("button"); wrap.className = "pw"; btn.type = "button"; btn.className = "pw-mata"; inp.replaceWith(wrap);
  const set = (tampil) => { inp.type = tampil ? "text" : "password"; btn.classList.toggle("on", tampil); btn.setAttribute("aria-pressed", String(tampil)); btn.setAttribute("aria-label", tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"); btn.innerHTML = tampil ? CORET : MATA; };
  set(false); btn.addEventListener("click", () => { set(inp.type === "password"); inp.focus(); }); wrap.append(inp, btn);
}
