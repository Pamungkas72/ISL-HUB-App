// Fungsi murni Absensi (tanpa Firebase): jarak, zona, status telat, tanggal/jam WIB, validasi dinas. Diuji tests/unit/absensi-inti.test.js.
const { isIPv4, isIPv6 } = require("net");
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
/** Absen masuk paling awal 2 jam sebelum jam mulai jadwal (Kantor 09.00 = mulai 07.00). */
const terlaluPagi = (menit, mulai) => menit < hhmmKeMenit(mulai) - 120;
/** Pengingat pulang: 1 pada selesai s.d. <30 menit, 2 pada 30 s.d. <60 menit sesudahnya, selain itu 0. */
function noPengingat(nowMs, selesai) {
  const d = nowMs - selesai;
  return d < 0 || d >= 3600e3 ? 0 : d < 1800e3 ? 1 : 2;
}

/** Nama foto unik per percobaan: absensi/{uid}/{tanggal dokumen}/{masuk|pulang}-{epochMs}.jpg (create-only, tanpa timpa). */
const fotoSah = (p, uid, jenis, tgl) => typeof p === "string" && p.length <= 200 && p === p.trim() && new RegExp(`^absensi/${uid}/${tgl}/${jenis}-\\d{10,14}\\.jpg$`).test(p);
const FOTO_MAKS_UMUR_MS = 15 * 60e3;
/** Foto masih segar: dibuat tidak lebih dari 15 menit lalu dan tidak dari masa depan (toleransi jam 1 menit). */
const fotoSegar = (dibuatMs, nowMs) => Number.isFinite(dibuatMs) && nowMs - dibuatMs <= FOTO_MAKS_UMUR_MS && dibuatMs - nowMs <= 60e3;
/** Tanggal dokumen absen masuk: shift lewat tengah malam, masuk setelah 00:00 sebelum jam selesai = milik tanggal kemarin. */
const tanggalDokMasuk = (nowMs, t) => {
  const tgl = tanggalWib(nowMs);
  return lewatTengahMalam(t) && menitWib(nowMs) < hhmmKeMenit(t.selesai) ? tambahHari(tgl, -1) : tgl;
};
/** Menit masuk untuk statusMasuk: +1440 bila dokumen milik kemarin (masuk lewat tengah malam). */
const menitMasukDok = (nowMs, tglDok) => menitWib(nowMs) + (tanggalWib(nowMs) > tglDok ? 1440 : 0);
/** Dinas hari H yang diajukan setelah 14.00 WIB (atau untuk hari yang sudah lewat) langsung disetujui otomatis. */
const langsungSetuju = (tglDinas, nowMs) => { const h = tanggalWib(nowMs); return tglDinas < h || (tglDinas === h && menitWib(nowMs) >= 14 * 60); };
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

/** Saklar Absensi: hanya `absensi === true` yang mengaktifkan; dokumen/field hilang = nonaktif. */
const saklarAbsensi = (d) => !!d && d.absensi === true;
/** Cache nilai {v, t} masih berlaku (ttl ms) pada waktu now. */
const cacheMasihBerlaku = (c, now, ttl) => !!c && now - c.t >= 0 && now - c.t < ttl;

/** IP klien = entri TERAKHIR x-forwarded-for (ditambah proxy Google); entri depan bisa dipalsukan klien. */
const ipKlien = (req) => { const r = (req && req.rawRequest) || {}, x = String((r.headers && r.headers["x-forwarded-for"]) || "").split(",").map((v) => v.trim()).filter(Boolean); return x[x.length - 1] || String((r.socket && r.socket.remoteAddress) || ""); };
/** Kunci jaringan: IPv4 utuh; IPv6 awalan /64 (tiap perangkat punya alamat sendiri di dalam satu jaringan). IP privat/tidak sah = null. */
function kunciJaringan(ip) {
  const s = String(ip || "").toLowerCase().replace(/^::ffff:(?=\d)/, "");
  if (isIPv4(s)) return /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(s) ? null : s;
  if (!isIPv6(s) || /^(::|f[cde])/.test(s)) return null;
  const [kiri, kanan] = s.split("::"), a = kiri ? kiri.split(":") : [], b = kanan ? kanan.split(":") : [];
  const penuh = kanan === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return penuh.slice(0, 4).map((h) => parseInt(h, 16).toString(16)).join(":") + "::/64";
}
/** Lembur boleh ditutup sampai 12 jam sesudah jadwal selesai. */
const batasLemburMs = (tgl, t) => selesaiMs(tgl, t) + 12 * 3600e3;
/** Isian lembur bersih; penugas bebas diketik ("Inisiatif sendiri" atau nama). */
function validasiLembur(d, uid) {
  const teks = (v, nama, maks) => { const s = str(v, nama); if (s.length > maks) throw new GalatInput(`${nama} terlalu panjang (maks. ${maks} karakter).`); return s; };
  const lamp = d.lampiran === undefined ? [] : d.lampiran, awal = `absensi_lembur/${uid}/`;
  if (!Array.isArray(lamp) || lamp.length > 5) throw new GalatInput("Lampiran maksimal 5 berkas.");
  lamp.forEach((p) => { if (typeof p !== "string" || p.length > 300 || !p.startsWith(awal) || p.includes("..")) throw new GalatInput("Lampiran tidak valid."); });
  return { pekerjaan: teks(d.pekerjaan, "Pekerjaan", 500), penugas: teks(d.penugas, "Ditugaskan oleh", 100), lampiran: lamp.slice() };
}

module.exports = { terlaluPagi, ipKlien, kunciJaringan, batasLemburMs, validasiLembur, saklarAbsensi, cacheMasihBerlaku, GalatInput, MAKS_AKURASI, jarakM, cekZona, tanggalWib, menitWib, hhmmKeMenit, tanggalSah, tambahHari, hariIso, msWib, lewatTengahMalam, selesaiMs, batasPulangMs, statusMasuk, noPengingat, fotoSah, fotoSegar, tanggalDokMasuk, menitMasukDok, langsungSetuju, koordinat, str, validasiDinas };
