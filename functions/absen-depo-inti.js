// Fungsi murni absen akun DEPO (tanpa Firebase): kode galat, respons, berkas base64, batas laju, jadwal, peran, shift. Diuji tests/unit/absen-depo-inti.test.js.
const crypto = require("crypto");
const A = require("./absensi-inti");

const MB = 1048576, MAKS_LAMPIRAN_N = 3, MAKS_JADWAL_ENTRI = 120, MAKS_JADWAL_HARI = 62;

// kode -> [HTTP, pesan ID cadangan]; sama dengan tabel di docs/kesepakatan/kontrak-fungsi-absen-depo.md
const KODE = {
  TOKEN_TIDAK_VALID: [401, "Token tidak valid."], TOKEN_KEDALUWARSA: [401, "Sesi kedaluwarsa, masuk ulang."],
  AKUN_BELUM_TERTAUT: [403, "Akun belum ditautkan HRD."], AKUN_NONAKTIF: [403, "Akun nonaktif."], PERAN_DITOLAK: [403, "Peran tidak boleh memakai fungsi ini."], ASAL_DITOLAK: [403, "Asal permintaan ditolak."],
  ABSENSI_NONAKTIF: [409, "Absensi sedang nonaktif."], DATA_TIDAK_VALID: [400, "Data tidak valid."], FOTO_TIDAK_VALID: [400, "Foto atau berkas tidak valid."],
  AKURASI_BURUK: [422, "Akurasi lokasi terlalu rendah."], TIDAK_TERJADWAL: [422, "Tidak ada jadwal kerja hari ini."],
  SUDAH_MASUK: [409, "Sudah absen masuk."], BELUM_MASUK: [409, "Belum absen masuk."], SUDAH_PULANG: [409, "Sudah absen pulang."], BATAS_PULANG_LEWAT: [409, "Batas absen pulang sudah lewat."], PULANG_AWAL: [409, "Belum jam pulang."],
  DI_LUAR_ZONA: [422, "Di luar zona absen."], DINAS_DITOLAK: [409, "Dinas luar hari ini ditolak."], DINAS_SUDAH_ADA: [409, "Sudah ada dinas luar aktif di tanggal itu."], PENGAJUAN_TIDAK_DITEMUKAN: [404, "Pengajuan tidak ditemukan."],
  VERSI_LAMA: [409, "Versi jadwal lebih lama."], TERLALU_SERING: [429, "Terlalu sering, coba sebentar lagi."], GALAT_SERVER: [500, "Galat di server."],
};
class GalatAbsen extends Error {
  constructor(kode, rinci, pesan) { super(pesan || (KODE[kode] || KODE.GALAT_SERVER)[1]); this.kode = KODE[kode] ? kode : "GALAT_SERVER"; this.rinci = rinci || {}; }
}
const httpKode = (k) => (KODE[k] || KODE.GALAT_SERVER)[0];
const sukses = (data) => ({ ok: true, data });
const galat = (kode, rinci, pesan) => ({ ok: false, kode: KODE[kode] ? kode : "GALAT_SERVER", pesan: pesan || (KODE[kode] || KODE.GALAT_SERVER)[1], rinci: rinci || {} });
/** GalatInput (absensi-inti) -> GalatAbsen DATA_TIDAK_VALID dengan rinci.bidang. */
const dariInput = (e) => (e instanceof A.GalatInput ? new GalatAbsen("DATA_TIDAK_VALID", { bidang: e.bidang || null }, e.message) : e);
const bidang = (b, pesan) => new GalatAbsen("DATA_TIDAK_VALID", { bidang: b }, pesan);

// ---- berkas base64 (selfie, lampiran) ----
const TANDA = [
  { jenis: "jpeg", ext: "jpg", mime: "image/jpeg", cocok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { jenis: "png", ext: "png", mime: "image/png", cocok: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { jenis: "webp", ext: "webp", mime: "image/webp", cocok: (b) => b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
  { jenis: "pdf", ext: "pdf", mime: "application/pdf", cocok: (b) => b.length > 5 && b.toString("latin1", 0, 5) === "%PDF-" },
];
/** Jenis berkas dari tanda (magic bytes), bukan dari nama/tipe kiriman; null bila tidak dikenal. */
const tandaBerkas = (buf) => (Buffer.isBuffer(buf) && buf.length >= 4 && TANDA.find((t) => t.cocok(buf))) || null;
/** Decode base64 dengan batas ukuran (dicek sebelum decode agar memori tidak dipakai berlebihan); awalan data: boleh. */
function decodeB64(s, maks, nama = "foto") {
  const salah = new GalatAbsen("FOTO_TIDAK_VALID", { bidang: nama });
  if (typeof s !== "string") throw salah;
  const b64 = s.replace(/^data:[^,]{0,80};base64,/, "");
  if (!b64 || b64.length > Math.ceil(maks * 4 / 3) + 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw salah;
  const buf = Buffer.from(b64, "base64");
  if (!buf.length || buf.length > maks) throw salah;
  return buf;
}
/** Selfie: JPEG sah, 1..1 MB setelah decode. */
function cekSelfie(s) {
  const buf = decodeB64(s, MB, "foto"), t = tandaBerkas(buf);
  if (!t || t.jenis !== "jpeg") throw new GalatAbsen("FOTO_TIDAK_VALID", { bidang: "foto" });
  return buf;
}
/** Lampiran dinas: maks 3 x 1 MB, JPEG/PNG/WebP/PDF; nama dibersihkan dan ekstensi mengikuti tanda berkas. */
function cekLampiran(arr) {
  if (arr === undefined || arr === null) return [];
  if (!Array.isArray(arr) || arr.length > MAKS_LAMPIRAN_N) throw bidang("lampiran", `Lampiran maksimal ${MAKS_LAMPIRAN_N} berkas.`);
  return arr.map((l, i) => {
    if (!l || typeof l !== "object") throw bidang("lampiran");
    const buf = decodeB64(l.base64, MB, "lampiran"), t = tandaBerkas(buf);
    if (!t) throw new GalatAbsen("FOTO_TIDAK_VALID", { bidang: "lampiran" });
    const dasar = String(l.nama || "berkas").split(/[\\/]/).pop().replace(/\.[^.]*$/, "").replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 40) || "berkas";
    return { nama: `${i + 1}-${dasar}.${t.ext}`, buf, mime: t.mime };
  });
}

// ---- batas laju (jendela tetap 60 dtk per pegawai per fungsi) ----
const JENDELA_LAJU_MS = 60e3;
const batasLaju = (fungsi) => (fungsi === "absenCatat" ? 6 : 20);
/** e = {m: awal jendela ms, n: jumlah}|undefined. Kembalikan {ok, e} atau {ok:false, tungguDetik}. */
function langkahLaju(e, now, maks) {
  if (!e || typeof e.m !== "number" || now < e.m || now - e.m >= JENDELA_LAJU_MS) return { ok: true, e: { m: now, n: 1 } };
  if (e.n >= maks) return { ok: false, tungguDetik: Math.max(1, Math.ceil((e.m + JENDELA_LAJU_MS - now) / 1000)) };
  return { ok: true, e: { m: e.m, n: e.n + 1 } };
}

// ---- peran DEPO ----
const PERAN_ABSEN = ["Krani", "Admin Depo", "Kepala Depo"], PERAN_DEPO = [...PERAN_ABSEN, "Owner", "Admin Pusat"];
/** Nama peran baku dari variasi huruf/pemisah ("kepala_depo" -> "Kepala Depo"); null bila tidak dikenal. */
const normPeran = (p) => { const k = String(p || "").trim().toLowerCase().replace(/[_\-\s]+/g, " "); return PERAN_DEPO.find((x) => x.toLowerCase() === k) || null; };
/** absenTimDepo hanya Kepala Depo; fungsi absen lain untuk tiga peran wajib absen (Owner/Admin Pusat ditolak). */
const peranBoleh = (peran, fungsi) => { const n = normPeran(peran); return !!n && (fungsi === "absenTimDepo" || fungsi === "absenFoto" ? n === "Kepala Depo" : PERAN_ABSEN.includes(n)); };

// ---- shift DEPO -> template ISL HUB ----
const SEMUA_HARI = [1, 2, 3, 4, 5, 6, 7];
const TEMPLATE_DEPO = { 1: { mulai: "09:00", selesai: "21:00" }, 2: { mulai: "21:00", selesai: "09:00" } };
const idTemplateDepo = (shift) => `depo-shift-${shift}`;
const shiftDariTemplate = (id) => { const m = /^depo-shift-([12])$/.exec(String(id || "")); return m ? +m[1] : null; };
/** Template bawaan bila HRD belum menyimpan dokumen absensi_template/depo-shift-N (semua zona, semua hari: hari kerja ditentukan jadwal). */
function templateDepoBawaan(id) {
  const s = shiftDariTemplate(id);
  return s ? { id, nama: `Depo shift ${s}`, ...TEMPLATE_DEPO[s], hari: SEMUA_HARI.slice(), zonaIds: [], bebasLokasi: false, semuaZona: true } : null;
}
/** Shift yang berlaku saat absen masuk: shift 2 kemarin masih berjalan sampai jam selesainya (09:00), selain itu shift hari ini. null = tidak terjadwal. */
function pilihShiftDepo(tglHariIni, shiftHariIni, shiftKemarin, menitSekarang) {
  if (shiftKemarin === 2 && menitSekarang < A.hhmmKeMenit(TEMPLATE_DEPO[2].selesai)) return { tgl: A.tambahHari(tglHariIni, -1), shift: 2 };
  return shiftHariIni === 1 || shiftHariIni === 2 ? { tgl: tglHariIni, shift: shiftHariIni } : null;
}

// ---- jadwalDepoTerima ----
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/, RE_UID = /^[A-Za-z0-9_-]{1,128}$/;
/** Validasi badan jadwal; kembalikan objek bersih. entri disortir agar hash stabil. */
function validasiJadwal(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) throw bidang("badan");
  if (typeof b.depoId !== "string" || !RE_ID.test(b.depoId)) throw bidang("depoId");
  if (!Number.isSafeInteger(b.versi) || b.versi < 0) throw bidang("versi");
  if (!A.tanggalSah(b.dari)) throw bidang("dari");
  if (!A.tanggalSah(b.sampai)) throw bidang("sampai");
  const hari = Math.round((Date.parse(b.sampai) - Date.parse(b.dari)) / 864e5);
  if (hari < 0 || hari > MAKS_JADWAL_HARI) throw bidang("sampai", `Rentang jadwal maksimal ${MAKS_JADWAL_HARI} hari.`);
  if (!Array.isArray(b.entri) || b.entri.length > MAKS_JADWAL_ENTRI) throw bidang("entri", `Maksimal ${MAKS_JADWAL_ENTRI} entri.`);
  const lihat = new Set(), entri = b.entri.map((e) => {
    if (!e || typeof e !== "object" || typeof e.uidDepo !== "string" || !RE_UID.test(e.uidDepo)) throw bidang("entri.uidDepo");
    if (!A.tanggalSah(e.tanggal) || e.tanggal < b.dari || e.tanggal > b.sampai) throw bidang("entri.tanggal");
    if (!(e.shift === 1 || e.shift === 2 || e.shift === null)) throw bidang("entri.shift");
    const k = `${e.uidDepo}|${e.tanggal}`;
    if (lihat.has(k)) throw bidang("entri", "Entri ganda untuk uid dan tanggal yang sama.");
    lihat.add(k);
    return { uidDepo: e.uidDepo, tanggal: e.tanggal, shift: e.shift };
  }).sort((x, y) => (x.tanggal < y.tanggal ? -1 : x.tanggal > y.tanggal ? 1 : x.uidDepo < y.uidDepo ? -1 : x.uidDepo > y.uidDepo ? 1 : 0));
  return { depoId: b.depoId, versi: b.versi, dari: b.dari, sampai: b.sampai, entri };
}
/** Hash isi jadwal (tanpa versi) untuk idempotensi. */
const hashIsi = (j) => crypto.createHash("sha256").update(JSON.stringify([j.depoId, j.dari, j.sampai, j.entri.map((e) => [e.tanggal, e.uidDepo, e.shift])])).digest("hex");
/** Peta per tanggal dalam rentang: {tanggal: {uidDepo: 1|2}}; hari tanpa shift = {} (menimpa isi lama). */
function jadwalPerHari(j) {
  const m = {};
  for (let t = j.dari; t <= j.sampai; t = A.tambahHari(t, 1)) m[t] = {};
  j.entri.forEach((e) => { if (e.shift) m[e.tanggal][e.uidDepo] = e.shift; });
  return m;
}
/** Putusan versi: stored = [{versi, hash}] dokumen yang ada di rentang. 'baru' | 'duplikat' | 'lama'. */
function putusanVersi(j, hash, stored, jumlahHari) {
  if (!stored.length) return { aksi: "baru" };
  if (stored.length === jumlahHari && stored.every((s) => s.versi === j.versi && s.hash === hash)) return { aksi: "duplikat" };
  const tertinggi = Math.max(...stored.map((s) => s.versi));
  return tertinggi >= j.versi ? { aksi: "lama", versi: tertinggi } : { aksi: "baru" };
}

// ---- token foto ----
/** Token acak 128 bit (URL-safe); yang disimpan hanya hash-nya. */
const tokenAcak = () => crypto.randomBytes(16).toString("base64url");
const hashToken = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
const FOTO_TTL_DETIK = 300, FOTO_MAKS_PAKAI = 3;
/** Token foto sah: milik pemanggil, belum kedaluwarsa, sisa pakai > 0. */
const tokenFotoSah = (d, pemanggil, now) => !!d && d.pemanggil === pemanggil && typeof d.kedaluwarsa === "number" && now < d.kedaluwarsa && d.sisa > 0;

// ---- bentuk respons riwayat/tim ----
const msDari = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : typeof t === "number" ? t : null);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const jamWib = (t) => { const m = msDari(t); return m === null ? null : hhmm(A.menitWib(m)); };
/** Satu hari riwayat dari dokumen absensi (tanpa foto). */
function barisRiwayat(d) {
  const shift = shiftDariTemplate(d.templateId), m = d.masuk && !d.dibatalkan ? d.masuk : null;
  return {
    tanggal: d.tanggal, ...(shift ? { shift } : {}), status: m ? d.status : d.status === "tidak_hadir" ? "tidak_hadir" : "belum", telatMenit: d.telatMenit || 0,
    masuk: m ? { jamWib: jamWib(m.jam), zona: m.zonaNama || m.zonaId || null } : null,
    pulang: m && d.pulang ? { jamWib: jamWib(d.pulang.jam), status: d.pulangStatus || null } : null,
  };
}
function ringkasRiwayat(baris) {
  const r = { hadir: 0, tepat: 0, terlambat: 0, dinas: 0, tidakHadir: 0, pulangAwal: 0 }; // hadir = tepat + terlambat + dinas
  baris.forEach((b) => {
    if (b.status === "tepat" || b.status === "terlambat" || b.status === "dinas") r.hadir++;
    if (b.status === "tepat") r.tepat++; else if (b.status === "terlambat") r.terlambat++; else if (b.status === "dinas") r.dinas++; else if (b.status === "tidak_hadir") r.tidakHadir++;
    if (b.pulang && b.pulang.status === "awal") r.pulangAwal++;
  });
  return r;
}
/** Status anggota pada satu tanggal untuk absenTimDepo. */
const statusAnggota = (d) => (d && d.masuk && !d.dibatalkan ? d.status : d && d.status === "tidak_hadir" ? "tidak_hadir" : "belum");
function ringkasTim(anggota) {
  const r = { total: anggota.length, hadir: 0, tepat: 0, terlambat: 0, dinas: 0, belum: 0, tidakHadir: 0 };
  anggota.forEach((a) => {
    if (a.status === "tepat" || a.status === "terlambat" || a.status === "dinas") r.hadir++;
    if (a.status === "tepat") r.tepat++; else if (a.status === "terlambat") r.terlambat++; else if (a.status === "dinas") r.dinas++; else if (a.status === "belum") r.belum++; else if (a.status === "tidak_hadir") r.tidakHadir++;
  });
  return r;
}
const bulanSah = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s));
/** Semua tanggal dalam bulan YYYY-MM. */
function tanggalBulan(bulan) {
  const o = []; for (let t = `${bulan}-01`; t.startsWith(bulan); t = A.tambahHari(t, 1)) o.push(t);
  return o;
}
const idKlienSah = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(s);

module.exports = {
  KODE, GalatAbsen, httpKode, sukses, galat, dariInput, bidang, MB, MAKS_LAMPIRAN_N, MAKS_JADWAL_ENTRI, MAKS_JADWAL_HARI,
  tandaBerkas, decodeB64, cekSelfie, cekLampiran, batasLaju, langkahLaju, JENDELA_LAJU_MS,
  PERAN_ABSEN, PERAN_DEPO, normPeran, peranBoleh, TEMPLATE_DEPO, idTemplateDepo, shiftDariTemplate, templateDepoBawaan, pilihShiftDepo,
  validasiJadwal, hashIsi, jadwalPerHari, putusanVersi, tokenAcak, hashToken, FOTO_TTL_DETIK, FOTO_MAKS_PAKAI, tokenFotoSah,
  msDari, hhmm, jamWib, barisRiwayat, ringkasRiwayat, statusAnggota, ringkasTim, bulanSah, tanggalBulan, idKlienSah,
};
