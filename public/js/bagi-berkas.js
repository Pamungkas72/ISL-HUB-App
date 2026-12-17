// Isi berkas tautan publik /j/ dan /b/ lewat Cloud Function djBagiBerkas: token dicek tiap kali dibuka, jadi berkas ikut tertutup saat tautan dicabut/kedaluwarsa.
import { app } from "./firebase-config.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";

const fn = getFunctions(app, "asia-southeast2"), simpan = new Map();
/** { buf, blob, url (blob:), nama, tipe }; disimpan per berkas agar tidak diminta ulang. */
export function ambilBerkasBagi(jenis, token, i = 0) {
  const k = `${jenis}|${i}`;
  if (!simpan.has(k)) simpan.set(k, httpsCallable(fn, "djBagiBerkas")({ jenis, token, i }).then(({ data: d }) => {
    const bin = atob(d.data), buf = new Uint8Array(bin.length); for (let n = 0; n < bin.length; n++) buf[n] = bin.charCodeAt(n);
    const blob = new Blob([buf], { type: d.tipe || "application/octet-stream" });
    return { buf: buf.buffer, blob, url: URL.createObjectURL(blob), nama: d.nama, tipe: d.tipe };
  }).catch((er) => { simpan.delete(k); throw er; }));
  return simpan.get(k);
}
