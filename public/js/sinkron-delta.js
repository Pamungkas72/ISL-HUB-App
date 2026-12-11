// ===========================================================
// SINKRON DELTA — buka ulang aplikasi hanya mengunduh dokumen yang berubah sejak sinkron terakhir.
//  - Setiap tulis memberi dokumen penanda `diubahServer` (waktu server). Penanda tidak ikut ke memori aplikasi.
//  - Per koleksi: kueri `diubahServer > maks` + cek jumlah (getCountFromServer). Jumlah gabungan ≠ jumlah server
//    (ada yang dihapus) → koleksi itu dibaca penuh. Gagal apa pun (indeks, jaringan, izin) → baca penuh.
//  - Hasil selalu sama dengan baca penuh; buku (salinan per koleksi) dibawa di salinan lokal (cache-lokal.js).
// ===========================================================
import { db } from "./firebase-config.js";
import { collection, query, where, getDocs, getCountFromServer, Timestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { kanonik } from "./cache-lokal.js";

export const VERSI_BUKU = 1;
// Tab/skrip lama belum menulis penanda: salinan yang terakhir dibaca penuh sebelum tanggal ini wajib baca penuh sekali lagi.
export const TRANSISI = Date.parse('2026-12-14T00:00:00Z');
export const UMUR_PENUH_MS = 7 * 24 * 60 * 60 * 1000; // lewat 7 hari sejak baca penuh terakhir: baca penuh lagi (menjaring dokumen tanpa penanda)

export const msDari = (v) => (v == null ? 0 : typeof v.toMillis === "function" ? v.toMillis() : typeof v === "string" ? Date.parse(v) || 0 : Number(v) || 0);

/* Dokumen snapshot -> { docs tanpa penanda, maks penanda }. `ubah` membentuk dokumen (bawaan: isi + id). */
export function olahSnap(snapDocs, ubah = (isi, id) => ({ ...isi, id })) {
  let maks = 0;
  const docs = snapDocs.map((d) => { const { diubahServer, ...isi } = d.data(); maks = Math.max(maks, msDari(diubahServer)); return ubah(isi, d.id); });
  return { docs, maks: Math.min(maks, Date.now() + 5 * 60 * 1000) }; // penanda di masa depan (rusak) tidak boleh membekukan delta
}

export async function bacaDelta(kol, { saringan = [], saringanJumlah, sejak = 0, ubah, batas = (p) => p }) {
  const dasar = collection(db, kol);
  const [snap, jml] = await Promise.all([
    batas(getDocs(query(dasar, ...saringan, where("diubahServer", ">", Timestamp.fromMillis(sejak))))),
    batas(getCountFromServer(query(dasar, ...(saringanJumlah || saringan)))),
  ]);
  const { docs, maks } = olahSnap(snap.docs, ubah);
  return { berubah: docs, jumlahServer: jml.data().count, maks: Math.max(sejak, maks) };
}

/* Ganti per id, urut id seperti baca penuh; `saring` membuang dokumen di luar cakupan (mis. lewat batas tanggal). */
export function gabung(lama, berubah, saring) {
  const peta = new Map(lama.map((d) => [d.id, d]));
  berubah.forEach((d) => peta.set(d.id, d));
  const hasil = [...peta.values()].filter((d) => !saring || saring(d));
  return hasil.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/* Buku satu sesi login: `dasar` = buku dari salinan lokal (atau null = semua baca penuh). */
export function bukaBuku(dasar) {
  const ada = dasar && dasar.versi === VERSI_BUKU && dasar.kol ? dasar : null, hasil = { versi: VERSI_BUKU, kol: {} };
  return {
    /* penuh() -> { docs, maks }. Mengembalikan docs koleksi (delta bila bisa, selain itu baca penuh). */
    async baca(kunci, opsi, penuh) {
      const rec = ada && ada.kol[kunci];
      let h = null;
      if (rec && rec.penuh >= (window.__ISL_TRANSISI_UJI ?? TRANSISI) && Date.now() - rec.penuh <= UMUR_PENUH_MS) {
        try {
          const d = await bacaDelta(opsi.kol || kunci, { ...opsi, sejak: rec.maks });
          const g = gabung(kanonik(rec.docs), kanonik(d.berubah), opsi.saring); // salinan: buku bisa dipakai beberapa pembaca, jangan bagi objek
          if (g.length === d.jumlahServer) h = { docs: g, maks: d.maks, penuh: rec.penuh }; // beda jumlah = ada yang dihapus
        } catch (e) { console.info("Sinkron delta gagal, baca penuh:", kunci, e && (e.code || e.message)); }
      }
      if (!h) { const p = await penuh(); h = { docs: p.docs, maks: p.maks, penuh: Date.now() }; }
      hasil.kol[kunci] = { maks: h.maks, penuh: h.penuh, docs: kanonik(h.docs) }; // salinan sebelum pemanggil menyuntik modal ke dokumen
      return h.docs;
    },
    ekspor: () => hasil,
  };
}

/* Umur salinan = baca penuh terlama di buku (dipakai simpanSalinan). */
export const penuhDari = (buku) => Math.min(Date.now(), ...Object.values((buku && buku.kol) || {}).map((k) => k.penuh));
