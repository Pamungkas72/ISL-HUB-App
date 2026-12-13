import { loginUser, loginIdentitas, daftarUser, mapAuthError, watchAuthState, kirimResetSandi, cekUsernameDaftar, aturUsernameSaya, pesanGalatUsername } from "./auth.js";
import { usernameValid } from "./daily-job-hitung.js";
import { muatProfil } from "./akses.js";
import { auth } from "./firebase-config.js";
import { absensiAktif } from "./fitur.js";
import { catatAktif } from "./sesi.js";
import * as PK from "./passkey.js";
import { WA_ADMIN_TAMPILAN, linkWaAdmin, pesanDaftarSales, normalisasiWa } from "./kontak-admin.js";

const form = document.getElementById("login-form");
const errorBox = document.getElementById("login-error");
const btnSubmit = document.getElementById("btn-submit"), btnAbsen = document.getElementById("btn-absen");

// Kalau sudah login, langsung lempar ke dashboard.
absensiAktif().then((on) => { if (on) btnAbsen.classList.remove("hidden"); }); // tombol tersembunyi bawaan: muncul hanya bila Absensi aktif (tanpa kedipan)
const K_ABSEN = "islhub-absen"; // tombol "Absen hari ini": setelah masuk, buka layar absen, bukan Beranda
const tujuanMasuk = () => { try { if (sessionStorage.getItem(K_ABSEN) === "1") { sessionStorage.removeItem(K_ABSEN); return "app.html#absen"; } } catch (_) { /* tanpa penyimpanan: ke Beranda */ } return "app.html#beranda"; };
let sedangDaftar = false; // selama mendaftar, jangan pindah halaman sebelum nama akun selesai disimpan
watchAuthState(
  () => { if (!sedangDaftar) window.location.href = tujuanMasuk(); },
  () => {},
  { tanpaGerbang: true }
);

const fd = document.getElementById("daftar-form"), tog = document.getElementById("tog-daftar");
// Teks daftar akun ("Daftar akun" tanpa kata sales, plus pilihan status) berlaku di desktop dan HP.
const TEKS_DAFTAR = "Daftar akun";
const TEKS_TOGGLE = "Belum punya akun? Daftar akun";
const TEKS_SUB = "Gunakan akun yang sudah terdaftar. Belum punya? Daftar akun.";
tog.textContent = TEKS_TOGGLE; document.getElementById("login-sub").textContent = TEKS_SUB;
let modeDaftar = false;
tog.addEventListener("click", (e) => {
  e.preventDefault(); modeDaftar = !modeDaftar;
  form.classList.toggle("hidden", modeDaftar); fd.classList.toggle("hidden", !modeDaftar); errorBox.classList.add("hidden");
  tog.textContent = modeDaftar ? "Sudah punya akun? Masuk" : TEKS_TOGGLE;
  document.getElementById("login-judul").textContent = modeDaftar ? TEKS_DAFTAR : "Masuk"; document.getElementById("login-sub").textContent = modeDaftar ? "Isi data di bawah. Master akan menyetujui akunmu sebelum bisa dipakai." : TEKS_SUB;
});
/* Username daftar: contoh otomatis dari email (sama dengan aturan server turunkanUsername) dan cek ketersediaan saat keluar dari isian. */
const turunkan = (em) => { let s = String(em || "").split("@")[0].trim().toLowerCase().replace(/[^a-z0-9._-]/g, ".").replace(/\.{2,}/g, ".").replace(/^[._-]+|[._-]+$/g, "").slice(0, 30).replace(/[._-]+$/, ""); if (!s) s = "user"; if (/^[0-9.-]+$/.test(s)) s = ("u" + s).slice(0, 30); while (s.length < 3) s += "0"; return s; };
const USER_OK = { test: usernameValid }, dfEmail = document.getElementById("df-email"), dfUser = document.getElementById("df-user"), dfErr = document.getElementById("df-user-err"), dfBantu = document.getElementById("df-user-bantu");
let userTerpakai = "", pesanUser = ""; // pesan terakhir disimpan: galat inline hilang sendiri, tetapi kirim ulang dengan nama yang sama harus menampilkannya lagi
//  // username yang terakhir dinyatakan terpakai/tidak valid oleh server
const bantuUser = () => {
  const em = dfEmail.value.trim(), c = em.includes("@") ? turunkan(em) : "";
  dfUser.placeholder = c || "username"; dfBantu.textContent = "";
  if (!c) return void (dfBantu.textContent = "Kosongkan agar dibuat otomatis dari email. Bisa diubah nanti di Pengaturan.");
  const b = document.createElement("b"); b.textContent = c;
  dfBantu.append("Kosongkan untuk memakai ", b, " (dari email). Bisa diubah nanti di Pengaturan.");
};
const galatUser = (t) => { if (t) pesanUser = t; dfErr.textContent = t || ""; dfErr.classList.toggle("hidden", !t); };
dfEmail.addEventListener("input", bantuUser); bantuUser();
dfUser.addEventListener("input", () => { userTerpakai = ""; galatUser(""); });
async function periksaUser() { // true bila kosong atau tersedia
  const u = dfUser.value.trim().toLowerCase(); galatUser("");
  if (!u) return true;
  if (!USER_OK.test(u)) { userTerpakai = u; galatUser("Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, strip. Tidak boleh hanya angka."); return false; }
  try {
    const r = await cekUsernameDaftar(u);
    if (r.tersedia) return true;
    userTerpakai = u; galatUser(r.saran ? `Username sudah dipakai. Coba ${r.saran}.` : "Username sudah dipakai."); return false;
  } catch (er) { galatUser(pesanGalatUsername(er)); return true; } // gagal cek: server tetap memeriksa saat daftar
}
dfUser.addEventListener("blur", periksaUser);
fd.addEventListener("submit", async (e) => {
  e.preventDefault(); errorBox.classList.add("hidden");
  const nama = document.getElementById("df-nama").value.trim(), email = document.getElementById("df-email").value.trim(), pass = document.getElementById("df-pass").value, telepon = normalisasiWa(document.getElementById("df-wa").value);
  const galat = (t) => { errorBox.textContent = t; errorBox.classList.remove("hidden"); };
  if (nama.length < 2) return galat("Isi nama lengkap.");
  if (!email) return galat("Isi email.");
  if (telepon.length < 10 || telepon.length > 15) return galat("Isi nomor WhatsApp yang valid (contoh: 081234567890).");
  if (pass.length < 6) return galat("Kata sandi minimal 6 karakter.");
  const user = dfUser.value.trim().toLowerCase();
  if (user && user === userTerpakai) { galatUser(pesanUser); return dfUser.focus(); }
  if (user && !(await periksaUser())) return dfUser.focus();
  const b = document.getElementById("df-submit"); b.disabled = true; b.textContent = "Mendaftar..."; sedangDaftar = true;
  try { try { sessionStorage.setItem("islhub-telepon-daftar", telepon); } catch (_) {} await daftarUser(nama, email, pass); const hasil = await tetapkanUsername(user); popupSetelahDaftar({ nama, email, ...hasil }); }
  catch (err) { sedangDaftar = false; galat(mapAuthError(err.code, "daftar")); b.disabled = false; b.textContent = "Daftar"; }
});

/* Setelah akun jadi: buat profil (status menunggu), lalu server menetapkan username (kosong = otomatis). Gagal tidak membatalkan pendaftaran; username bisa diatur di Pengaturan. */
async function tetapkanUsername(user) {
  try { await muatProfil(auth.currentUser); } catch (er) { console.warn("Profil belum tersimpan:", er && er.code); return { username: "" }; }
  try { return { username: (await aturUsernameSaya(user)).username }; }
  catch (er) {
    console.warn("Username belum tersimpan:", er && er.code);
    try { return { username: (await aturUsernameSaya("")).username, otomatis: !!user }; } catch (_) { return { username: "" }; } // bentrok mendadak: pakai otomatis
  }
}

/* Lupa kata sandi: kirim tautan atur ulang ke email yang sudah diisi di form masuk. */
const lupaSandi = document.getElementById("lupa-sandi"), lupaInfo = document.getElementById("lupa-info");
lupaSandi.addEventListener("click", async (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value.trim();
  errorBox.classList.add("hidden"); lupaInfo.classList.add("hidden");
  if (!email) { errorBox.textContent = "Isi email dulu, lalu klik Lupa kata sandi."; errorBox.classList.remove("hidden"); return; }
  if (!email.includes("@")) { errorBox.textContent = "Reset kata sandi hanya lewat email. Ketik alamat email akunmu (bukan nomor telepon), lalu klik Lupa kata sandi."; errorBox.classList.remove("hidden"); return; }
  if (email.toLowerCase().endsWith("@dj.isl-hub.app")) { lupaInfo.textContent = "Akun anggota tim: minta kepala divisi Anda untuk mereset kata sandi di menu Daily Job > Kelompok."; lupaInfo.classList.remove("hidden"); return; }
  lupaSandi.textContent = "Mengirim...";
  try {
    await kirimResetSandi(email);
    lupaInfo.textContent = `Tautan untuk mengatur ulang kata sandi sudah dikirim ke ${email}. Cek kotak masuk dan folder spam.`;
    lupaInfo.classList.remove("hidden");
  } catch (err) {
    errorBox.textContent = err.code === "auth/user-not-found" ? "Email ini belum terdaftar." : mapAuthError(err.code);
    errorBox.classList.remove("hidden");
  } finally {
    lupaSandi.textContent = "Lupa kata sandi?";
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorBox.classList.add("hidden");
  try { if (e.submitter && e.submitter.id === "btn-absen") sessionStorage.setItem(K_ABSEN, "1"); else sessionStorage.removeItem(K_ABSEN); } catch (_) { /* abaikan */ }
  btnSubmit.disabled = true; btnAbsen.disabled = true;
  btnSubmit.textContent = "Memproses...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    PK.tandaiLoginSandi(); // sebelum masuk: watchAuthState bisa mengalihkan halaman lebih dulu
    await loginIdentitas(email, password);
    catatAktif();
    try { sessionStorage.removeItem("islhub-tutup"); sessionStorage.removeItem("islhub-notif-cache"); sessionStorage.setItem("islhub-login", String(Date.now())); } catch (e) {}
    window.location.href = tujuanMasuk();
  } catch (err) {
    try { sessionStorage.removeItem("islhub-tawar-pk"); } catch (_) {}
    btnAbsen.disabled = false;
    errorBox.textContent = mapAuthError(err.code);
    errorBox.classList.remove("hidden");
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Masuk";
  }
});

/* Pop-up setelah mendaftar: akun belum aktif, jadi arahkan ke admin lewat WhatsApp (nama dan email ikut terkirim). */
function popupSetelahDaftar(data) {
  const kotak = document.createElement("div");
  kotak.className = "ip-lapis"; kotak.setAttribute("role", "dialog"); kotak.setAttribute("aria-modal", "true"); kotak.setAttribute("aria-label", "Pendaftaran terkirim");
  const teks = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  kotak.innerHTML = `<div class="ip-kartu">
    <div class="ip-grip"></div>
    <div class="ip-head">
      <span class="ip-ikon ip-ikon--ok" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <div class="ip-head-teks"><div class="ip-judul">Pendaftaran terkirim</div><div class="ip-sub">Akun ${teks(data.email)} menunggu persetujuan.</div></div>
    </div>
    <p class="ip-teks" id="daftar-user"></p>
    <p class="ip-teks">Akun Anda belum aktif. Hubungi admin lewat WhatsApp supaya pendaftaran segera ditindaklanjuti.</p>
    <div class="ip-kotak">
      <div class="ip-kotak-label">Admin ISL HUB</div>
      <div class="ip-nomor">${teks(WA_ADMIN_TAMPILAN)}</div>
      <div class="ip-aksi">
        <a class="ip-btn ip-btn--wa" href="${linkWaAdmin(pesanDaftarSales(data))}" target="_blank" rel="noopener">Hubungi admin via WhatsApp</a>
      </div>
    </div>
    <div class="ip-aksi ip-aksi--baris">
      <button type="button" class="ip-btn ip-btn--tegas" id="daftar-lanjut">Ke halaman masuk</button>
    </div>
  </div>`;
  const pu = kotak.querySelector("#daftar-user"), b = document.createElement("b"); b.textContent = data.username || "";
  if (!data.username) pu.textContent = "Username belum tersimpan. Atur di Pengaturan setelah akun disetujui.";
  else pu.append(data.otomatis ? "Username pilihan Anda baru saja dipakai orang lain, jadi dibuat otomatis:" : "Username Anda:", " ", b, ". Bisa diubah di Pengaturan setelah akun disetujui.");
  document.body.appendChild(kotak);
  kotak.querySelector("#daftar-lanjut").addEventListener("click", () => { window.location.href = "app.html#beranda"; });
}

// Ikon mata: tampil/sembunyikan kata sandi (login dan daftar)
const IKON_MATA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const IKON_MATA_CORET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.9 17.9A10.6 10.6 0 0 1 12 19C5.6 19 2 12 2 12a18 18 0 0 1 5.1-5.9M9.9 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M1 1l22 22M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
for (const id of ["password", "df-pass"]) {
  const inp = document.getElementById(id);
  if (!inp) continue;
  const wrap = document.createElement("div");
  wrap.className = "pw";
  inp.replaceWith(wrap);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pw-mata";
  const set = (tampil) => {
    inp.type = tampil ? "text" : "password";
    btn.classList.toggle("on", tampil);
    btn.setAttribute("aria-pressed", String(tampil));
    btn.setAttribute("aria-label", tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    btn.innerHTML = tampil ? IKON_MATA_CORET : IKON_MATA;
  };
  set(false);
  btn.addEventListener("click", () => { set(inp.type === "password"); inp.focus(); });
  wrap.append(inp, btn);
}

/* Masuk biometrik: ikon tampil hanya bila perangkat mendukung dan sudah diaktifkan di perangkat ini. */
const btnBio = document.getElementById("btn-bio");
const namaMasuk = () => PK.layarHp() ? "Masuk dengan sidik jari / Face ID" : "Masuk dengan Windows Hello / Touch ID";
const baruKeluar = (() => { try { const v = sessionStorage.getItem("islhub-keluar") === "1"; sessionStorage.removeItem("islhub-keluar"); return v; } catch (_) { return false; } })();
PK.didukung().then((ok) => {
  if (!ok || !PK.adaPenanda()) return;
  const t = namaMasuk(); btnBio.title = t; btnBio.setAttribute("aria-label", t); btnBio.classList.remove("hidden");
  if (!baruKeluar) masukBio(true); // pemindai langsung muncul saat halaman dibuka, kecuali baru saja keluar
});
btnBio.addEventListener("click", () => masukBio(false));
async function masukBio(otomatis) {
  if (btnBio.disabled) return;
  errorBox.classList.add("hidden"); btnBio.disabled = true;
  try { await PK.masuk(); catatAktif(); try { sessionStorage.removeItem("islhub-tutup"); sessionStorage.removeItem("islhub-notif-cache"); sessionStorage.setItem("islhub-login", String(Date.now())); } catch (_) {} } // pindah halaman dilakukan watchAuthState
  catch (err) {
    const batal = !err || err.name === "NotAllowedError" || err.name === "SecurityError";
    if (!(otomatis && batal)) { errorBox.textContent = PK.pesanGalatMasuk(err); errorBox.classList.remove("hidden"); } // otomatis dibatalkan/ditolak browser: diam, tombol tetap ada
    if (err && err.code === "passkey-dicabut") btnBio.classList.add("hidden");
  }
  btnBio.disabled = false;
}

/* Isi otomatis pengelola sandi (sidik jari browser/HP): begitu username + sandi terisi, langsung masuk. */
const inEmail = document.getElementById("email"), inSandi = document.getElementById("password");
let kirimOtomatis = 0;
const dariIsiOtomatis = (e) => !(e instanceof InputEvent) || e.inputType === "insertReplacementText" || e.inputType === undefined;
for (const inp of [inEmail, inSandi]) inp.addEventListener("input", (e) => {
  if (!dariIsiOtomatis(e) || btnSubmit.disabled) return;
  clearTimeout(kirimOtomatis);
  kirimOtomatis = setTimeout(() => {
    const aktifPengguna = !navigator.userActivation || navigator.userActivation.hasBeenActive; // isi diam saat halaman dimuat tidak dikirim
    if (aktifPengguna && inEmail.value.trim() && inSandi.value && !btnSubmit.disabled) form.requestSubmit(btnSubmit);
  }, 250);
});
for (const inp of [inEmail, inSandi]) inp.addEventListener("keydown", () => clearTimeout(kirimOtomatis)); // mengetik manual membatalkan kirim otomatis
