// Logika murni tautan driver/pantau dan nomor dokumen Daily Job Tracking (tanpa Firebase; diuji tests/unit/daily-job-tautan.test.js).
const crypto = require("crypto");
const SLA = require("./dailyjob-sla-inti");

const MAKS_FOTO_DOK = 10, HARI = 864e5, MIN_POSISI_MS = 5 * 60 * 1000, MAKS_FOTO = 1024 * 1024, WIB_MS = 7 * 36e5;
const BATAS = { ip: 300, token: 120, unggah: 20 }; // permintaan per 10 menit; unggah foto lebih ketat
const EXT = { "image/jpeg": "jpg", "image/png": "png" }, MAGIC = { "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47] };
<<<<<<< HEAD
const JENIS_NOMOR = ["DIS", "TRL", "BA", "BAST", "BASTL", "SJ", "SJL", "DO", "DOL", "BAF", "BAFL"], LANGKAH = ["tiba", "mulai", "selesai"], KEMASAN = ["Karton", "Dus", "Koli", "Palet", "Sak", "Drum", "Lainnya"], PANTAU_HARI = 30;
=======
const JENIS_NOMOR = ["DIS", "TRL", "BA", "BAST", "BASTL", "SJ", "SJL", "DO", "DOL"], LANGKAH = ["tiba", "mulai", "selesai"], KEMASAN = ["Karton", "Dus", "Koli", "Palet", "Sak", "Drum", "Lainnya"], PANTAU_HARI = 30;
>>>>>>> origin/main
const HOST_LIVE = ["maps.app.goo.gl", "maps.google.com"], HOST_GOOGLE = ["www.google.com", "google.com"]; // google.com hanya jalur /maps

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
function snapshotPantau(job, kontakAdmin) {
  const r = (job && job.rinci) || {};
  return { kontakAdmin: /^62\d{7,13}$/.test(kontakAdmin || "") ? kontakAdmin : "", customer: teks(job && job.customer), noDo: teks(r.noDo, 60), jenis: teks(r.jenis, 20), status: teks(job && job.status, 20), tglKirim: teks(r.tglKirim, 10), driver: teks(r.driver, 80), plat: teks(r.plat, 20), tahap: tahapAman(r.tahap),
    titik: (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D")).slice(0, 30).map((x) => ({ t: x.t, nama: teks(x.nama, 120), kota: teks(x.kota, 80), ...langkahTitik(x) })) };
}
const titikPD = (t) => (Array.isArray(t) ? t : []).filter((x) => x && (x.t === "P" || x.t === "D"));
const nFotoTitik = (r, i) => (r.fotoDriver || []).filter((f) => f && f.titik === i).length + ((((titikPD(r.titik)[i] || {}).dok || {}).foto || []).length); // foto lepas + foto dokumentasi
const dokRingkas = (d) => (d ? { qty: angka(d.qty), kemasan: teks(d.kemasan, 20), seal: teks(d.seal, 30), sj: dokSj({ dok: d }), nFoto: (d.foto || []).length } : null);
const dokSj = (x) => !!(x && x.dok && (x.dok.foto || []).some((f) => f && f.jenis === "sj"));
/** Vendor cash skema Hybrid: driver boleh minta pelunasan saat kirim POD (kesepakatan 27c). */
const bisaLunas = (r) => !!r.vendor && r.bayar === "cash" && !!r.skema && r.skema.jenis === "hybrid";
/** Snapshot driver: data kerja driver (titik, tahap, barang, kontak pengurus); tetap tanpa rate, biaya, skema bayar, atau vendor. */
function snapshotDriver(job) {
  const r = (job && job.rinci) || {}, p = r.pengurus || {}, a = r.armada || {};
  return { customer: teks(job && job.customer), noDo: teks(r.noDo, 60), jenis: teks(r.jenis, 20), tglKirim: teks(r.tglKirim, 10), driver: teks(r.driver, 80), plat: teks(r.plat, 20), tahap: tahapAman(r.tahap), armada: { jenis: teks(a.jenis, 40), box: teks(a.box, 40) },
    pengurus: { nama: teks(p.nama, 80), wa: teks(p.wa, 20) },
    titik: titikPD(r.titik).slice(0, 30).map((x, i) => ({ t: x.t, nama: teks(x.nama, 120), kota: teks(x.kota, 80), alamat: teks(x.alamat, 300), ...langkahTitik(x), nFoto: nFotoTitik(r, i), dok: dokRingkas(x.dok) })),
    pod: (r.podFoto || []).length > 0, live: !!(r.liveMaps && r.liveMaps.url), podLunas: bisaLunas(r), mintaLunas: !!(r.podKirim && r.podKirim.mintaLunas),
    barang: (r.barang || []).slice(0, 50).map((b) => ({ nama: teks(b && b.nama, 120), qty: teks(b && b.qty, 20), satuan: teks(b && b.satuan, 20) })),
    kontainer: (r.kontainerList || []).slice(0, 20).map((k) => ({ no: teks(k && k.no, 20), size: teks(k && k.size, 10), tipe: teks(k && k.tipe, 20), dg: !!(k && k.dg), seal: teks(k && k.seal, 30) })) };
}

const batasSla = (job) => { const b = job && job.rinci && job.rinci.sla && job.rinci.sla.batas, t = typeof b === "number" ? b : Date.parse(b); return Number.isFinite(t) ? t : null; };
const tujuanAkhir = (job) => { const d = titikPD(job && job.rinci && job.rinci.titik).filter((x) => x.t === "D").pop(); return d ? d.kota || d.nama || "" : ""; };
/** Perkiraan batas sebelum muat selesai: tanggal muat + SLA zona drop terakhir (hari kerja), akhir hari WIB; null bila zona tanpa SLA. */
function perkiraanBatas(job, sla) {
  const tgl = String((job && job.rinci && job.rinci.tglKirim) || "").slice(0, 10), z = SLA.zonaKota(tujuanAkhir(job), sla), h = z ? SLA.hariSla(sla, z) : null;
  return /^\d{4}-\d\d-\d\d$/.test(tgl) && h ? Date.parse(`${SLA.tambahHariKerja(tgl, h)}T23:59:00+07:00`) : null;
};
/** Masa berlaku awal tautan driver = batas SLA zona (pasti bila muat sudah selesai, perkiraan bila belum); tanpa SLA 3 hari; minimal 1 hari agar tautan baru tidak langsung mati. */
const berlakuAwal = (job, now, sla) => Math.max(batasSla(job) ?? perkiraanBatas(job, sla) ?? now + 3 * HARI, now + HARI);
/** Pantau customer: panjang dulu; dipendekkan ke terkirim + 1 hari saat Terkirim (trigger). */
const berlakuPantau = (now) => now + PANTAU_HARI * HARI;
/** Terkirim = flag atau semua titik P/D selesai (sama dengan K.terkirim di aplikasi). */
const terkirim = (job) => { const r = (job && job.rinci) || {}, t = titikPD(r.titik); return !!r.terkirim || (t.length > 0 && t.every((x) => !!((x.langkah || {}).selesai || x.selesai))); };
/** Batas SLA setelah titik muat terakhir selesai: { mulai, batas, zona, hari } (ISO WIB) atau null. Batas = akhir hari 23.59 WIB (keputusan pemilik 5 Des 2026). */
function hitungSla(titik, sla, selesaiMs) {
  const z = SLA.zonaKota(tujuanAkhir({ rinci: { titik } }), sla), h = z ? SLA.hariSla(sla, z) : null; if (!h) return null;
  const w = stempelWib(selesaiMs);
  return { mulai: `${w}+07:00`, batas: `${SLA.tambahHariKerja(w.slice(0, 10), h)}T23:59:00+07:00`, zona: z, hari: h };
}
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
<<<<<<< HEAD
// BAST, Surat Jalan (SJ), Delivery Order (DO), BA formal (BAF → ISL/BA/YYMM/0001): akhiran L (BASTL, SJL, DOL, BAFL) = entitas LPCL: LPCL/BAST/YYMM/0001. Jenis lain (termasuk BA lama) tetap ISL-JENIS-YYMM-0001.
const nomorDok = (jenis, yymm, n) => { const u = String(n).padStart(4, "0"), m = /^(BAST|SJ|DO|BA)(F?)(L?)$/.exec(jenis); return m && (m[1] !== "BA" || m[2]) ? `${m[3] ? "LPCL" : "ISL"}/${m[1]}/${yymm}/${u}` : `ISL-${jenis}-${yymm}-${u}`; };
=======
// BAST, Surat Jalan (SJ), Delivery Order (DO): ISL/BAST/YYMM/0001; akhiran L (BASTL, SJL, DOL) = entitas LPCL: LPCL/BAST/YYMM/0001. Jenis lain tetap ISL-JENIS-YYMM-0001.
const nomorDok = (jenis, yymm, n) => { const u = String(n).padStart(4, "0"), m = /^(BAST|SJ|DO)(L?)$/.exec(jenis); return m ? `${m[2] ? "LPCL" : "ISL"}/${m[1]}/${yymm}/${u}` : `ISL-${jenis}-${yymm}-${u}`; };
>>>>>>> origin/main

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

/** Terapkan langkah titik ke-i dari daftar titik P/D (indeks sama dengan klien). Mengembalikan { titik } atau { galat }; langkah yang sudah tercatat tidak ditimpa. Selesai butuh foto surat jalan. */
function terapkanLangkah(titik, i, langkah, waktu) {
  const arr = Array.isArray(titik) ? titik : [], px = arr.map((x, n) => (x && (x.t === "P" || x.t === "D") ? n : -1)).filter((n) => n >= 0), n = Number.isInteger(i) ? px[i] : undefined, x = n === undefined ? null : arr[n];
  if (!x) return { galat: "Titik tidak ditemukan." };
  if (!LANGKAH.includes(langkah)) return { galat: "Langkah tidak dikenal." };
  const l = x.langkah || {}, k = LANGKAH.indexOf(langkah);
  if (l[langkah]) return { titik: arr, sama: true };
  if (k > 0 && !l[LANGKAH[k - 1]]) return { galat: langkah === "mulai" ? "Tekan Saya sudah tiba dulu." : "Tekan Mulai dulu." };
  if (langkah === "selesai" && !dokSj(x)) return { galat: "Isi dokumentasi dan foto surat jalan dulu." };
  const baru = { ...x, langkah: { ...l, [langkah]: waktu } }; if (langkah === "selesai") baru.selesai = waktu; // selesai juga dibaca tampilan lama
  return { titik: arr.map((t, m) => (m === n ? baru : t)) };
}
/** Muat terakhir selesai: titik ini P dan semua P sudah selesai (dipakai menghitung SLA). */
const muatTerakhir = (titik, i) => { const t = titikPD(titik); return !!t[i] && t[i].t === "P" && t.filter((x) => x.t === "P").every((x) => !!((x.langkah || {}).selesai || x.selesai)); };
/** Masukan dokumentasi: foto surat jalan wajib berisi jumlah > 0 dan kemasan dari daftar; "tambahan" hanya foto. Mengembalikan { meta } atau { galat }. */
function periksaDok(d) {
  const jenis = d.jenis === "tambahan" ? "tambahan" : "sj"; if (jenis === "tambahan") return { meta: { jenis } };
  const qty = angka(d.qty), kemasan = String(d.kemasan || "");
  if (!(qty > 0) || qty > 1e7) return { galat: "Isi jumlah barang." };
  if (!KEMASAN.includes(kemasan)) return { galat: "Pilih kemasan." };
  return { meta: { jenis, qty, kemasan, seal: teks(d.seal, 30).trim() } };
}
/** Simpan dokumentasi titik ke-i (P/D): foto surat jalan menggantikan yang lama; foto tambahan maks 10. Titik harus sudah mulai dan belum selesai. */
function terapkanDok(titik, i, meta, foto) {
  const arr = Array.isArray(titik) ? titik : [], px = arr.map((x, n) => (x && (x.t === "P" || x.t === "D") ? n : -1)).filter((n) => n >= 0), n = Number.isInteger(i) ? px[i] : undefined, x = n === undefined ? null : arr[n];
  if (!x) return { galat: "Titik tidak ditemukan." };
  const l = x.langkah || {}; if (!l.mulai) return { galat: x.t === "P" ? "Tekan Mulai muat dulu." : "Tekan Mulai bongkar dulu." };
  if (l.selesai || x.selesai) return { galat: "Titik ini sudah selesai." };
  const d = x.dok || {}, ada = (d.foto || []).some((f) => f && f.jenis === "sj");
  if (!foto && (meta.jenis !== "sj" || !ada)) return { galat: meta.jenis === "sj" ? "Foto surat jalan wajib." : "Foto kosong." }; // tanpa foto baru hanya mengubah isian surat jalan yang sudah ada
  const lama = foto ? (d.foto || []).filter((f) => f && !(meta.jenis === "sj" && f.jenis === "sj")) : d.foto || [];
  if (foto && lama.length >= MAKS_FOTO_DOK) return { galat: "Jumlah foto sudah mencapai batas." };
  const baru = { ...d, ...(meta.jenis === "sj" ? { qty: meta.qty, kemasan: meta.kemasan, ...(x.t === "P" && meta.seal ? { seal: meta.seal } : {}) } : {}), foto: foto ? [...lama, { ...foto, jenis: meta.jenis }] : lama };
  return { titik: arr.map((t, m) => (m === n ? { ...x, dok: baru } : t)) };
}
/** Tautan lokasi live Google Maps yang sah (https, host dikenal, tanpa kredensial/port) atau "". */
function urlLive(v) {
  const s = typeof v === "string" ? v.trim() : ""; if (!s || s.length > 500) return "";
  let u; try { u = new URL(s); } catch (_) { return ""; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return "";
  const maps = u.pathname === "/maps" || u.pathname.startsWith("/maps/");
  return HOST_LIVE.includes(u.hostname) || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps/")) || (HOST_GOOGLE.includes(u.hostname) && maps) ? u.href : "";
}
/** Termin pelunasan (setelah POD) ditandai "diminta" bila belum dibayar; null bila tidak ada yang berubah. */
function terminDiminta(termin) {
  const a = Array.isArray(termin) ? termin : []; let ubah = false;
  const b = a.map((t) => { if (t && t.saat === "pod" && !t.status && !t.bayar) { ubah = true; return { ...t, status: "diminta" }; } return t; });
  return ubah ? b : null;
}
/** Nomor WA ke bentuk 62… atau "". */
const nomorWa = (no) => { const d = String(no || "").replace(/\D/g, ""), n = d.startsWith("0") ? "62" + d.slice(1) : d.startsWith("62") ? d : d.length >= 8 ? "62" + d : ""; return /^62\d{7,13}$/.test(n) ? n : ""; };

/** Rate baru perlu diproses bila terisi > 0, berubah dari sebelumnya, belum punya rateStatus, dan job tidak batal. */
const perluRate = (sebelum, sesudah) => { const r = sesudah && sesudah.rinci; return !!r && sesudah.status !== "batal" && angka(r.rate) > 0 && !r.rateStatus && angka(r.rate) !== angka(sebelum && sebelum.rinci && sebelum.rinci.rate); };
/** Putusan rate: pencatat kepala langsung disetujui, selain itu menunggu Head; tarifMR = pembanding Master Rate (null bila tidak ada). */
const putusanRate = (pencatatKepala, tarif) => ({ rateStatus: pencatatKepala ? "disetujui" : "tunggu", rateTarifMR: angka(tarif) > 0 ? angka(tarif) : null });

module.exports = { bisaLunas, KEMASAN, PANTAU_HARI, titikPD, perkiraanBatas, berlakuPantau, terkirim, hitungSla, muatTerakhir, periksaDok, terapkanDok, urlLive, terminDiminta, nomorWa, HARI, MIN_POSISI_MS, MAKS_FOTO, BATAS, JENIS_NOMOR, LANGKAH, angka, teks, sama, tokenBaru, tokenValid, snapshotPantau, snapshotDriver, berlakuAwal, berlakuPerpanjang, cekTautan, bolehKelola, yymmWib, stempelWib, nomorDok, daftarBatas, periksaFoto, koordinat, posisiBoleh, terapkanLangkah, perluRate, putusanRate };
