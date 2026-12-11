// ===========================================================
// PASSKEY — masuk dengan sidik jari / Face ID / Windows Hello / Touch ID (WebAuthn native).
// Data biometrik tetap di perangkat; server (Cloud Functions passkey*) hanya menyimpan kunci publik.
// ===========================================================
import { app, auth, siapAuth } from "./firebase-config.js";
import { signInWithCustomToken } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

const K_UID = "islhub-passkey", K_ID = "islhub-passkey-id", K_TUNDA = "islhub-passkey-tunda", K_TAWAR = "islhub-tawar-pk";
const HARI30 = 30 * 24 * 3600 * 1000;
const ls = { baca: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, tulis: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} }, hapus: (k) => { try { localStorage.removeItem(k); } catch (_) {} } };

/* base64url <-> ArrayBuffer */
export const keB64 = (buf) => { let s = ""; new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
export const dariB64 = (t) => { const b = atob(String(t).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(t).length / 4) * 4, "=")), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };

const panggil = async (nama, data) => { const { getFunctions, httpsCallable } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js"); return (await httpsCallable(getFunctions(app, "asia-southeast2"), nama)(data || {})).data; };

/* Perangkat dan browser mendukung autentikator bawaan (sidik jari, Face ID, Windows Hello, Touch ID). */
export async function didukung() {
  try { return !!(window.PublicKeyCredential && navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (_) { return false; }
}
export const layarHp = () => matchMedia("(max-width: 760px)").matches || matchMedia("(pointer: coarse)").matches;
/* Nama alat menurut perangkat: HP (sidik jari / Face ID) atau desktop (Windows Hello / Touch ID). */
export const namaAlat = () => (layarHp() ? "sidik jari / Face ID" : "Windows Hello / Touch ID");

/* Nama perangkat otomatis dari userAgent, mis. "Android · Chrome". */
export function namaPerangkat(ua = navigator.userAgent) {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux|CrOS/.test(ua) ? "Linux" : "Perangkat";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\/|FxiOS/.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return os + " · " + br;
}

/* Penanda perangkat */
export const penandaUid = () => ls.baca(K_UID);
export const idPerangkatIni = () => ls.baca(K_ID);
export const adaPenanda = (uid) => { const p = ls.baca(K_UID); return !!p && (!uid || p === uid); };
export const hapusPenanda = () => { ls.hapus(K_UID); ls.hapus(K_ID); };

/* Daftarkan passkey di perangkat ini (pengguna harus sudah login). */
export async function aktifkan(nama) {
  const uid = auth.currentUser && auth.currentUser.uid; if (!uid) throw new Error("Belum masuk.");
  const { opsi } = await panggil("passkeyDaftarMulai");
  const pk = { ...opsi, challenge: dariB64(opsi.challenge), user: { ...opsi.user, id: dariB64(opsi.user.id) }, excludeCredentials: (opsi.excludeCredentials || []).map((c) => ({ ...c, id: dariB64(c.id) })) };
  const kred = await navigator.credentials.create({ publicKey: pk });
  if (!kred) throw new DOMException("Dibatalkan", "NotAllowedError");
  const r = kred.response;
  const respons = { id: kred.id, rawId: keB64(kred.rawId), type: kred.type, response: { clientDataJSON: keB64(r.clientDataJSON), attestationObject: keB64(r.attestationObject), transports: typeof r.getTransports === "function" ? r.getTransports() : [] }, clientExtensionResults: {}, authenticatorAttachment: kred.authenticatorAttachment || undefined };
  const h = await panggil("passkeyDaftarSelesai", { respons, nama: nama || namaPerangkat() });
  ls.tulis(K_UID, uid); ls.tulis(K_ID, h.id || kred.id); ls.hapus(K_TUNDA);
  return h;
}

/* Masuk dengan passkey (tanpa login). Galat "passkey-dicabut" bila kuncinya sudah dihapus di server. */
export async function masuk() {
  await siapAuth;
  const { opsi, tantanganId } = await panggil("passkeyMasukMulai");
  const pk = { ...opsi, challenge: dariB64(opsi.challenge), allowCredentials: (opsi.allowCredentials || []).map((c) => ({ ...c, id: dariB64(c.id) })) };
  const kred = await navigator.credentials.get({ publicKey: pk });
  if (!kred) throw new DOMException("Dibatalkan", "NotAllowedError");
  const r = kred.response;
  const respons = { id: kred.id, rawId: keB64(kred.rawId), type: kred.type, response: { clientDataJSON: keB64(r.clientDataJSON), authenticatorData: keB64(r.authenticatorData), signature: keB64(r.signature), userHandle: r.userHandle ? keB64(r.userHandle) : null }, clientExtensionResults: {} };
  try {
    const { token } = await panggil("passkeyMasukVerifikasi", { tantanganId, respons });
    return await signInWithCustomToken(auth, token);
  } catch (er) {
    if (er && er.code === "functions/not-found" && /passkey-dicabut/.test(er.message || "")) { hapusPenanda(); const x = new Error("passkey-dicabut"); x.code = "passkey-dicabut"; throw x; }
    throw er;
  }
}

export const daftarSaya = async (uid) => (await panggil("passkeyDaftarSaya", uid ? { uid } : {})).daftar || [];
/* hapus({ id }) satu passkey; hapus({ uid }) semua milik uid (admin/master). Penanda perangkat ikut dibersihkan bila ini miliknya. */
export async function hapus(arg) {
  const h = await panggil("passkeyHapus", arg);
  if (arg.id && arg.id === idPerangkatIni()) hapusPenanda();
  if (arg.uid && arg.uid === penandaUid()) hapusPenanda();
  return h;
}

/* Tawaran "Nanti saja": ditunda 30 hari */
export const tundaTawaran = () => ls.tulis(K_TUNDA, String(Date.now()));
export const tawaranDitunda = () => { const t = Number(ls.baca(K_TUNDA) || 0); return !!t && Date.now() - t < HARI30; };
/* login.js menandai login sandi yang baru terjadi; app-boot menawarkan sekali setelahnya. */
export const tandaiLoginSandi = () => { try { sessionStorage.setItem(K_TAWAR, "1"); } catch (_) {} };

export async function tawarkanBila(user) {
  let ada = false; try { ada = sessionStorage.getItem(K_TAWAR) === "1"; sessionStorage.removeItem(K_TAWAR); } catch (_) {}
  if (!ada || !user || adaPenanda(user.uid) || tawaranDitunda() || !(await didukung())) return;
  const { konfirmasi, toast } = await import("./ui.js");
  const ok = await konfirmasi("Masuk lebih cepat berikutnya?", `<p style="margin:0 0 8px">Aktifkan ${namaAlat()} di perangkat ini. Lain kali cukup satu sentuhan, tanpa mengetik kata sandi.</p><p class="mr-sub" style="margin:0">Data sidik jari dan wajah tetap di perangkat, tidak dikirim ke ISL Hub.</p>`, "Aktifkan", "Nanti saja");
  if (!ok) return tundaTawaran();
  try { await aktifkan(); toast("Masuk dengan biometrik aktif di perangkat ini."); }
  catch (er) { toast(pesanGalatAktif(er), "bahaya"); }
}
const BATAL = "Biometrik dibatalkan atau tidak dikenali. Coba lagi, atau masuk dengan kata sandi.";
const DICABUT = "Kunci masuk di perangkat ini sudah dicabut. Masuk dengan kata sandi, lalu aktifkan lagi di Pengaturan.";
const dariServer = (er) => er && String(er.code || "").startsWith("functions/") && er.message && !/^internal$/i.test(er.message) ? er.message : "";
/* Pesan galat masuk: dibatalkan/tidak dikenali, dicabut, atau pesan server (kedaluwarsa, batas percobaan, akun tidak aktif). */
export const pesanGalatMasuk = (er) => !er ? BATAL : er.code === "passkey-dicabut" ? DICABUT : (er.name === "NotAllowedError" || er.code === "functions/unauthenticated") ? BATAL : dariServer(er) || BATAL;
export const pesanGalatAktif = (er) => (er && er.name === "NotAllowedError") ? "Aktivasi biometrik dibatalkan." : er && er.name === "InvalidStateError" ? "Perangkat ini sudah terdaftar." : dariServer(er) || "Belum bisa mengaktifkan biometrik. Coba lagi.";
