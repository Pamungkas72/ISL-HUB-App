// Fungsi murni Absensi (tanpa Firebase): jarak, zona, status telat, tanggal/jam WIB, validasi dinas. Diuji tests/unit/absensi-inti.test.js.
const WIB_MS = 7 * 3600e3, HARI_MS = 864e5, MAKS_AKURASI = 100, MAKS_STR = 500;

/** Pesan galat input; absensi.js mengubahnya menjadi HttpsError invalid-argument. */
class GalatInput extends Error {}

/** Jarak haversine dalam meter. */
function jarakM(lat1, lng1, lat2, lng2) {
  const r = (x) => x * Math.PI / 180, dLat = r(lat2 - lat1), dLng = r(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Zona yang mencakup titik (radius meter) dan zona terdekat untuk pesan "perlu dinas". zona: [{id,nama,lat,lng,radius}]. */
function cekZona(lat, lng, zona) {
  let dalam = null, terdekat = null;
  for (const z of zona) {
    const j = jarakM(lat, lng, z.lat, z.lng);
    if (!terdekat || j < terdekat.jarak) terdekat = { id: z.id, nama: z.nama, jarak: Math.round(j) };
    if (j <= z.radius && (!dalam || j < dalam.jarak)) dalam = { id: z.id, nama: z.nama, jarak: Math.round(j) };
  }
  return { dalam, terdekat };
}

const wib = (ms) => new Date(ms + WIB_MS); // getUTC* pada hasil = jam dinding WIB
const tanggalWib = (ms) => wib(ms).toISOString().slice(0, 10);
const menitWib = (ms) => { const d = wib(ms); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const hhmmKeMenit = (s) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(s || "")); return m ? +m[1] * 60 + +m[2] : null; };
const tanggalSah = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const tambahHari = (tgl, n) => new Date(Date.parse(tgl + "T00:00:00Z") + n * HARI_MS).toISOString().slice(0, 10);
/** Hari ISO 1=Senin..7=Minggu. */
const hariIso = (tgl) => new Date(tgl + "T00:00:00Z").getUTCDay() || 7;
/** Epoch ms dari tanggal + jam dinding WIB. */
const msWib = (tgl, menit) => Date.parse(tgl + "T00:00:00Z") + menit * 60e3 - WIB_MS;

const lewatTengahMalam = (t) => hhmmKeMenit(t.selesai) <= hhmmKeMenit(t.mulai);
/** Waktu jadwal selesai untuk absen tanggal tgl (shift lewat tengah malam selesai di hari berikutnya). */
const selesaiMs = (tgl, t) => msWib(lewatTengahMalam(t) ? tambahHari(tgl, 1) : tgl, hhmmKeMenit(t.selesai));
/** Batas absen pulang: akhir hari (00:00 besok) atau, untuk shift lewat tengah malam, selesai + 6 jam. */
const batasPulangMs = (tgl, t) => lewatTengahMalam(t) ? selesaiMs(tgl, t) + 6 * 3600e3 : msWib(tambahHari(tgl, 1), 0);

/** Status masuk: terlambat bila lewat mulai + toleransi; telatMenit dihitung dari jam mulai. bebasTelat = pembatalan dinas hari H. */
function statusMasuk(menitMasuk, mulai, toleransi, bebasTelat) {
  const m = hhmmKeMenit(mulai);
  if (bebasTelat || menitMasuk <= m + toleransi) return { status: "tepat", telatMenit: 0 };
  return { status: "terlambat", telatMenit: menitMasuk - m };
}
/** Pengingat pulang: 1 pada selesai s.d. <30 menit, 2 pada 30 s.d. <60 menit sesudahnya, selain itu 0. */
function noPengingat(nowMs, selesai) {
  const d = nowMs - selesai;
  return d < 0 || d >= 3600e3 ? 0 : d < 1800e3 ? 1 : 2;
}

const fotoSah = (p, uid, jenis) => typeof p === "string" && p.length <= 200 && new RegExp(`^absensi/${uid}/\\d{4}-\\d{2}-\\d{2}/${jenis === "masuk" ? "masuk(-ulang)?" : jenis}\\.jpg$`).test(p);
function koordinat(lat, lng) {
  if (typeof lat !== "number" || typeof lng !== "number" || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new GalatInput("Koordinat tidak valid.");
}
const str = (v, nama, wajib = true) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (wajib && !s) throw new GalatInput(`${nama} wajib diisi.`);
  if (s.length > MAKS_STR) throw new GalatInput(`${nama} terlalu panjang (maks. ${MAKS_STR} karakter).`);
  return s;
};
/** Validasi pengajuan dinas; kembalikan objek bersih. hariIni = tanggal WIB server; tanggal boleh hari ini s.d. H+7. */
function validasiDinas(d, uid, hariIni) {
  if (!d || typeof d !== "object") throw new GalatInput("Data dinas luar tidak lengkap.");
  const tanggal = d.tanggal === undefined ? hariIni : String(d.tanggal);
  if (!tanggalSah(tanggal) || tanggal < hariIni || tanggal > tambahHari(hariIni, 7)) throw new GalatInput("Tanggal dinas luar hanya hari ini sampai 7 hari ke depan.");
  if (!["customer", "vendor", "lainnya"].includes(d.jenisTujuan)) throw new GalatInput("Jenis tujuan tidak valid.");
  koordinat(d.lat, d.lng);
  const hp = str(d.kontakHp, "No. HP kontak");
  if (!/^[0-9+\-\s()]{6,20}$/.test(hp)) throw new GalatInput("No. HP kontak tidak valid.");
  if (d.id !== undefined && !/^[A-Za-z0-9_-]{8,40}$/.test(String(d.id))) throw new GalatInput("ID pengajuan tidak valid.");
  const lamp = d.lampiran === undefined ? [] : d.lampiran;
  if (!Array.isArray(lamp) || lamp.length > 5) throw new GalatInput("Lampiran maksimal 5 berkas.");
  const awal = `absensi_dinas/${uid}/`;
  lamp.forEach((p) => { if (typeof p !== "string" || p.length > 300 || !p.startsWith(awal) || p.includes("..")) throw new GalatInput("Lampiran tidak valid."); });
  return {
    id: d.id === undefined ? null : String(d.id), tanggal, jenisTujuan: d.jenisTujuan, namaTujuan: str(d.namaTujuan, "Nama tujuan"), kontakNama: str(d.kontakNama, "Nama kontak"), kontakHp: hp,
    alamat: str(d.alamat, "Alamat"), lat: d.lat, lng: d.lng, kebutuhan: str(d.kebutuhan, "Tujuan/kebutuhan"), alasan: str(d.alasan, "Alasan"), lampiran: lamp.slice(),
  };
}

module.exports = { GalatInput, MAKS_AKURASI, jarakM, cekZona, tanggalWib, menitWib, hhmmKeMenit, tanggalSah, tambahHari, hariIso, msWib, lewatTengahMalam, selesaiMs, batasPulangMs, statusMasuk, noPengingat, fotoSah, koordinat, str, validasiDinas };
