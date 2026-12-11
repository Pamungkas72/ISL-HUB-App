// Notifikasi push Absensi (FCM): token perangkat disimpan di absensi_token untuk semua akun; pengingat absen pulang dikirim functions/absensi.js.
import { app, db } from "./firebase-config.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
const MSG = "https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging.js";
const KUNCI = (uid) => "abs-push:" + uid, TAWAR = (uid) => "abs-tawar:" + uid;
const iOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const mandiri = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ls = { baca: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, tulis: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* tanpa penyimpanan: abaikan */ } } };

/** 'tidak-didukung' | 'iphone-pasang' | 'diblokir' | 'belum' | 'aktif' */
export function statusPush(uid) {
  if (iOS() && !mandiri()) return "iphone-pasang";
  if (!("serviceWorker" in navigator && "Notification" in window && "PushManager" in window)) return "tidak-didukung";
  if (Notification.permission === "denied") return "diblokir";
  return Notification.permission === "granted" && ls.baca(KUNCI(uid)) === "1" ? "aktif" : "belum";
}
/** Tawaran izin hanya sekali per akun dan perangkat, dan hanya bila perangkat mendukung. */
export const perluDitawari = (uid) => statusPush(uid) === "belum" && ls.baca(TAWAR(uid)) !== "1";
export const tandaiDitawari = (uid) => ls.tulis(TAWAR(uid), "1");

async function ambilToken() {
  const reg = await navigator.serviceWorker.register("firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  const { getMessaging, getToken } = await import(MSG);
  return getToken(getMessaging(app), { serviceWorkerRegistration: reg });
}
const idDok = async (uid, token) => {
  if (!(window.crypto && crypto.subtle)) { let h = 5381; for (const c of token) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return uid + "_" + h.toString(16) + token.length.toString(16); } // tanpa HTTPS (hanya pengembangan)
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)); return uid + "_" + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const simpan = async (uid, token) => setDoc(doc(db, "absensi_token", await idDok(uid, token)), { uid, token, agen: navigator.userAgent.slice(0, 120), diubah: serverTimestamp() });

export async function aktifkanPush(uid) {
  if (Notification.permission !== "granted" && (await Notification.requestPermission()) !== "granted") throw new Error("Izin notifikasi tidak diberikan. Izinkan notifikasi untuk situs ini di pengaturan browser.");
  const token = await ambilToken(); if (!token) throw new Error("Perangkat ini belum bisa menerima notifikasi.");
  await simpan(uid, token); ls.tulis(KUNCI(uid), "1"); ls.tulis(KUNCI(uid) + ":h", new Date().toISOString().slice(0, 10));
}
/** Token bisa berganti: perbarui paling sering sehari sekali bila izin sudah aktif. */
export async function jagaPush(uid) {
  if (statusPush(uid) !== "aktif") return;
  try {
    const h = new Date().toISOString().slice(0, 10), k = KUNCI(uid) + ":h"; if (ls.baca(k) === h) return;
    const token = await ambilToken(); if (token) { await simpan(uid, token); ls.tulis(k, h); }
  } catch (er) { console.warn("Token absensi belum bisa diperbarui:", er); }
}
