// Ambil citra peta rute tiap baris untuk PDF Rincian Uang Jalan (callable petaRuteUJ; Google tidak dipanggil dari browser).
import { pecahRute } from "./uang-jalan-hitung.js";

const kirimServer = async (d) => (await import("./peta-pin.js")).panggil("petaRuteUJ", d); // impor malas: modul peta-pin memuat Firebase

/** Satu baris -> { gambar (data URL), jarakKm } atau null. Memakai jalur tersimpan (r.pl) bila rute tidak berubah, selain itu asal-tujuan dari teks. */
async function petaBaris(r, kirim) {
  let data;
  if (r.pl && r.plTeks === r.rute) data = { polyline: r.pl, jarakKm: r.plKm };
  else { const p = pecahRute(r.rute); if (!p.pickup || !p.tujuan) return null; data = { asal: p.pickup, tujuan: p.tujuan }; }
  const h = await kirim(data); if (!h || !h.gambar) return null;
  return { gambar: `data:${h.tipe || "image/jpeg"};base64,${h.gambar}`, jarakKm: h.jarakKm || r.plKm || (Number(String(r.jarak).replace(",", ".")) / 2) || null };
}

/** Peta semua baris, paralel maks `lanjar`. Hasil: { peta: [..|null], galat: pesan failed-precondition atau "" }. Galat konfigurasi menghentikan sisa permintaan. */
export async function ambilPetaBaris(rows, { lanjar = 3, kirim = kirimServer } = {}) {
  const peta = rows.map(() => null); let i = 0, galat = "";
  const kerja = async () => {
    while (!galat && i < rows.length) {
      const k = i++;
      try { peta[k] = await petaBaris(rows[k], kirim); }
      catch (er) { if (er && er.code && String(er.code).endsWith("failed-precondition")) galat = er.message || "Peta rute belum bisa dibuat."; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(lanjar, rows.length) }, kerja));
  return { peta, galat };
}
