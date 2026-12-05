// Logika murni tautan driver/pantau dan nomor dokumen Daily Job Tracking (tanpa Firebase; diuji tests/unit/daily-job-tautan.test.js).
const crypto = require("crypto");

const HARI = 864e5, MIN_POSISI_MS = 5 * 60 * 1000, MAKS_FOTO = 1024 * 1024, WIB_MS = 7 * 36e5;
const BATAS = { ip: 300, token: 120, unggah: 20 }; // permintaan per 10 menit; unggah foto lebih ketat
const EXT = { "image/jpeg": "jpg", "image/png": "png" }, MAGIC = { "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47] };
const JENIS_NOMOR = ["DIS", "TRL", "BA"], LANGKAH = ["tiba", "mulai", "selesai"];

const angka = (v) => { const n = typeof v === "number" ? v : Number(String(v == null ? "" : v).replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };
const teks = (v, maks = 200) => String(v == null ? "" : v).slice(0, maks);
const urut = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, urut(o[k])])) : Array.isArray(o) ? o.map(urut) : o);
const sama = (a, b) => JSON.stringify(urut(a)) === JSON.stringify(urut(b));

const tokenBaru = () => crypto.randomBytes(16).toString("base64url"); // 16 byte acak = 22 karakter (tautan pendek /d/, /p/)
const tokenValid = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{22,64}$/.test(t);

/** Tahap hanya berisi tanggal teks; nilai lain dibuang. */
const tahapAman = (t) => Object.fromEntries(Object.entries(t && typeof t === "object" ? t : {}).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, v.slice(0, 40)]));
const langkahTitik = (x) => { const l = (x && x.langkah) || {}; return { tiba: l.tiba || null, mulai: l.mulai || null, selesai: l.selesai || x.selesai || null }; };

/** Snapshot pantau customer: TANPA tarif, rate, vendor, dan nomor driver (kesepakatan 31). */
function snapshotPantau(job) {
  const r = (job && job.rinci) || {};
  return { customer: teks(job && job.customer), noDo: teks(r.noDo, 60), jenis: teks(r.jenis, 20), status: teks(job && job.status, 20), tglKirim: teks(r.tglKirim, 10), driver: teks(r.driver, 80), plat: teks(r.plat, 20), tahap: tahapAman(r.tahap),
    titik: (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D")).slice(0, 30).map((x) => ({ t: x.t, nama: teks(x.nama, 120), kota: teks(x.kota, 80), ...langkahTitik(x) })) };
}
/** Snapshot driver: data kerja driver (titik, tahap, barang, kontak pengurus); tetap tanpa rate, biaya, skema bayar, atau vendor. */
function snapshotDriver(job) {
  const r = (job && job.rinci) || {}, p = r.pengurus || {}, a = r.armada || {};
  return { customer: teks(job && job.customer), noDo: teks(r.noDo, 60), jenis: teks(r.jenis, 20), tglKirim: teks(r.tglKirim, 10), driver: teks(r.driver, 80), plat: teks(r.plat, 20), tahap: tahapAman(r.tahap), armada: { jenis: teks(a.jenis, 40), box: teks(a.box, 40) },
    pengurus: { nama: teks(p.nama, 80), wa: teks(p.wa, 20) },
    titik: (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D")).slice(0, 30).map((x) => ({ t: x.t, nama: teks(x.nama, 120), kota: teks(x.kota, 80), alamat: teks(x.alamat, 300), ...langkahTitik(x) })),
    barang: (r.barang || []).slice(0, 50).map((b) => ({ nama: teks(b && b.nama, 120), qty: teks(b && b.qty, 20), satuan: teks(b && b.satuan, 20) })),
    kontainer: (r.kontainerList || []).slice(0, 20).map((k) => ({ no: teks(k && k.no, 20), size: teks(k && k.size, 10), tipe: teks(k && k.tipe, 20), dg: !!(k && k.dg), seal: teks(k && k.seal, 30) })) };
}

const batasSla = (job) => { const b = job && job.rinci && job.rinci.sla && job.rinci.sla.batas, t = typeof b === "number" ? b : Date.parse(b); return Number.isFinite(t) ? t : null; };
/** Masa berlaku awal: batas SLA + 1 hari (tanpa SLA: 3 hari dari sekarang); minimal 1 hari agar tautan baru tidak langsung mati. */
const berlakuAwal = (job, now) => Math.max((batasSla(job) ?? now + 3 * HARI) + HARI, now + HARI);
/** Perpanjang +1 hari dari masa berlaku terakhir atau sekarang, mana yang lebih lambat. */
const berlakuPerpanjang = (lama, now) => Math.max(Number(lama) || 0, now) + HARI;

/** Alasan tautan tidak boleh dipakai ("" bila sah): tidak-ada | dicabut | kedaluwarsa. */
function cekTautan(d, jenis, now) {
  if (!d || d.jenis !== jenis) return "tidak-ada";
  if (!d.aktif) return "dicabut";
  return d.berlakuSampai > now ? "" : "kedaluwarsa";
}
/** Hanya Admin Tracking kelompok itu atau kepala kelompok job. */
const bolehKelola = (uid, kel, anggota) => !!uid && !!kel && ((anggota && (!(kel.adminKel || []).length || kel.adminKel.includes(uid))) || (kel.kepala || []).includes(uid));

const yymmWib = (ms) => { const d = new Date(ms + WIB_MS).toISOString(); return d.slice(2, 4) + d.slice(5, 7); };
const stempelWib = (ms) => new Date(ms + WIB_MS).toISOString().slice(0, 16); // "YYYY-MM-DDTHH:mm" seperti langkah lain
/** "ISL-DIS-2612-0001"; BA memakai ISL-BA-... */
const nomorDok = (jenis, yymm, n) => `ISL-${jenis}-${yymm}-${String(n).padStart(4, "0")}`;

/** Batas per permintaan: [kunci, batas] untuk IP dan token (unggah foto/POD/kendala punya hitungan sendiri). */
const daftarBatas = (hash, token, ip, unggah) => [[`djip_${hash(ip)}`, BATAS.ip], [`djtk_${hash(token)}`, BATAS.token], ...(unggah ? [[`djup_${hash(token)}`, BATAS.unggah]] : [])];

/** Periksa kiriman foto sebelum disimpan: JPEG/PNG, maks 1 MB setelah dibaca, tanda berkas cocok dengan jenisnya. */
function periksaFoto(mime, b64) {
  const ext = EXT[mime]; if (!ext) return { ok: false, alasan: "Foto harus JPEG atau PNG." };
  if (typeof b64 !== "string" || !b64) return { ok: false, alasan: "Foto kosong." };
  if (b64.length > Math.ceil((MAKS_FOTO * 4) / 3) + 4) return { ok: false, alasan: "Foto lebih dari 1 MB." }; // cek panjang sebelum membaca
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return { ok: false, alasan: "Foto tidak valid." };
  const buf = Buffer.from(b64, "base64");
  if (buf.length > MAKS_FOTO) return { ok: false, alasan: "Foto lebih dari 1 MB." };
  if (!MAGIC[mime].every((b, i) => buf[i] === b)) return { ok: false, alasan: "Isi foto tidak sesuai jenisnya." };
  return { ok: true, ext, buf };
}
/** Koordinat sah {lat,lng} atau null (keduanya wajib angka dalam rentang). */
function koordinat(lat, lng) {
  const a = typeof lat === "number" ? lat : NaN, o = typeof lng === "number" ? lng : NaN;
  return Number.isFinite(a) && Number.isFinite(o) && Math.abs(a) <= 90 && Math.abs(o) <= 180 ? { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(o * 1e6) / 1e6 } : null;
}
/** Posisi dicatat bila sudah ≥5 menit sejak yang terakhir (w = ms). */
const posisiBoleh = (w, now) => !w || now - Number(w) >= MIN_POSISI_MS;

/** Terapkan langkah titik ke-i (urutan tiba → mulai → selesai). Mengembalikan { titik } atau { galat }; langkah yang sudah tercatat tidak ditimpa. */
function terapkanLangkah(titik, i, langkah, waktu) {
  const arr = Array.isArray(titik) ? titik : [], x = arr[i];
  if (!Number.isInteger(i) || !x || (x.t !== "P" && x.t !== "D")) return { galat: "Titik tidak ditemukan." };
  if (!LANGKAH.includes(langkah)) return { galat: "Langkah tidak dikenal." };
  const l = x.langkah || {}, k = LANGKAH.indexOf(langkah);
  if (l[langkah]) return { titik: arr, sama: true };
  if (k > 0 && !l[LANGKAH[k - 1]]) return { galat: langkah === "mulai" ? "Tekan Saya sudah tiba dulu." : "Tekan Mulai dulu." };
  const baru = { ...x, langkah: { ...l, [langkah]: waktu } }; if (langkah === "selesai") baru.selesai = waktu; // selesai juga dibaca tampilan lama
  return { titik: arr.map((t, n) => (n === i ? baru : t)) };
}

/** Rate baru perlu diproses bila terisi > 0, berubah dari sebelumnya, belum punya rateStatus, dan job tidak batal. */
const perluRate = (sebelum, sesudah) => { const r = sesudah && sesudah.rinci; return !!r && sesudah.status !== "batal" && angka(r.rate) > 0 && !r.rateStatus && angka(r.rate) !== angka(sebelum && sebelum.rinci && sebelum.rinci.rate); };
/** Putusan rate: pencatat kepala langsung disetujui, selain itu menunggu Head; tarifMR = pembanding Master Rate (null bila tidak ada). */
const putusanRate = (pencatatKepala, tarif) => ({ rateStatus: pencatatKepala ? "disetujui" : "tunggu", rateTarifMR: angka(tarif) > 0 ? angka(tarif) : null });

module.exports = { HARI, MIN_POSISI_MS, MAKS_FOTO, BATAS, JENIS_NOMOR, LANGKAH, angka, teks, sama, tokenBaru, tokenValid, snapshotPantau, snapshotDriver, berlakuAwal, berlakuPerpanjang, cekTautan, bolehKelola, yymmWib, stempelWib, nomorDok, daftarBatas, periksaFoto, koordinat, posisiBoleh, terapkanLangkah, perluRate, putusanRate };
