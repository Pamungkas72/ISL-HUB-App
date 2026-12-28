// Jalankan: node tests/unit/uang-jalan-peta.test.mjs [folder-hasil]. Peta rute di PDF Rincian Uang Jalan: pengambilan per baris, tata letak PDF, dan inti server (fetch/Firestore tiruan).
import { createRequire } from "module"; import fs from "fs"; const require = createRequire(import.meta.url); const V = "../../public/vendor/";
const { jsPDF } = require(V + "jspdf.umd.min.js"); globalThis.window = { jspdf: { jsPDF } }; globalThis.jspdf = { jsPDF }; require(V + "jspdf.plugin.autotable.min.js");
const { buatPdfRincian } = await import("../../public/js/uang-jalan-pdf.js"), { ambilPetaBaris } = await import("../../public/js/uang-jalan-peta.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const hasilDir = process.argv[2], JPG = process.env.PETA_JPG && fs.existsSync(process.env.PETA_JPG) ? fs.readFileSync(process.env.PETA_JPG).toString("base64") : "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
const baris = (i, rute, o = {}) => ({ id: "b" + i, pilih: true, kode: "PRJ-IND0" + i, rute, armada: "cdd", kontainer: "", jenis: "additional", jarak: "118", solar: "", rasio: "", mel: "50.000", insentif: "", tol: "185.000", x: {}, ...o });
const rows = [baris(1, "Cikarang - Tanjung Priok"), baris(2, "Cikarang - Bogor"), baris(3, "")];
const pdfStr = (peta) => buatPdfRincian(rows, [], {}, {}, "Uji", peta).output(), jumlahGambar = (s) => (s.match(/\/Subtype\s*\/Image/g) || []).length;

// --- ambil per baris (callable tiruan)
const log = []; const kirim = async (d) => { log.push(d); if (d.asal === "Cikarang" && d.tujuan === "Bogor") throw Object.assign(new Error("tidak ada rute"), { code: "functions/not-found" }); return { gambar: JPG, tipe: "image/jpeg", jarakKm: 59 }; };
let r1 = await ambilPetaBaris(rows, { kirim });
eq("baris 1 dapat gambar+jarak", [!!r1.peta[0] && r1.peta[0].gambar.startsWith("data:image/jpeg;base64,"), r1.peta[0].jarakKm], [true, 59]);
eq("baris gagal biasa = null, teks kosong tidak memanggil server, tanpa galat konfigurasi", [r1.peta[1], r1.peta[2], log.length, r1.galat], [null, null, 2, ""]);
log.length = 0; r1 = await ambilPetaBaris([{ ...rows[0], pl: "abc", plTeks: rows[0].rute, plKm: 59 }], { kirim });
eq("jalur tersimpan dipakai (polyline, bukan asal-tujuan)", log[0], { polyline: "abc", jarakKm: 59 });
log.length = 0; await ambilPetaBaris([{ ...rows[0], pl: "abc", plTeks: "rute lain" }], { kirim });
eq("jalur basi (teks rute berubah) -> asal-tujuan", [log[0].asal, log[0].tujuan], ["Cikarang", "Tanjung Priok"]);
const fp = async () => { throw Object.assign(new Error("Maps Static API belum diaktifkan di Google Cloud."), { code: "functions/failed-precondition" }); };
const r2 = await ambilPetaBaris(Array.from({ length: 8 }, (_, i) => baris(i, "A - B")), { kirim: fp, lanjar: 3 });
eq("failed-precondition: pesan dibawa dan sisa baris dihentikan", [r2.galat, r2.peta.every((x) => x === null)], ["Maps Static API belum diaktifkan di Google Cloud.", true]);
let aktif = 0, puncak = 0; await ambilPetaBaris(Array.from({ length: 9 }, (_, i) => baris(i, "A - B")), { lanjar: 3, kirim: async () => { puncak = Math.max(puncak, ++aktif); await new Promise((r) => setTimeout(r, 5)); aktif--; return { gambar: JPG, jarakKm: 1 }; } });
eq("paralel dibatasi 3", puncak, 3);

// --- PDF
const peta = [{ gambar: "data:image/jpeg;base64," + JPG, jarakKm: 58.9 }, null, null];
const sDengan = pdfStr(peta), sTanpa = pdfStr(null);
eq("PDF dengan peta memuat 1 gambar; tanpa argumen peta tidak ada gambar", [jumlahGambar(sDengan), jumlahGambar(sTanpa)], [1, 0]);
eq("keterangan peta ID + kotak 'Peta tidak tersedia' (2 baris)", [/Peta rute · 58,9 km sekali jalan · © Google/.test(sDengan), (sDengan.match(/Peta tidak tersedia/g) || []).length], [true, 2]);
eq("tanpa peta: tidak ada teks peta", /Peta rute|Peta tidak tersedia/.test(sTanpa), false);
window.ISLBahasa = { baca: () => "en" }; const sEn = pdfStr(peta); delete window.ISLBahasa;
eq("keterangan EN", [/Route map · 58\.9 km one way · © Google/.test(sEn), /Map unavailable/.test(sEn), /Peta tidak tersedia/.test(sEn)], [true, true, false]);
// tabel panjang yang pindah halaman: peta tetap di halaman awal blok (gambar muncul di halaman 1, bukan halaman 2)
const kol = Array.from({ length: 45 }, (_, i) => ({ id: "k" + i, nama: "Biaya " + i })), panjang = { ...baris(9, "Cikarang - Tanjung Priok"), x: Object.fromEntries(kol.map((k) => [k.id, "10.000"])) };
const dp = buatPdfRincian([baris(1, "A - B"), baris(2, "C - D"), baris(3, "E - F"), panjang], kol, {}, {}, "Uji", [peta[0], peta[0], peta[0], peta[0]]);
const hal = dp.internal.getNumberOfPages(), perHal = dp.internal.pages.slice(1).map((p) => (p.join("\n").match(/ Do\b/g) || []).length);
eq("tabel panjang: >1 halaman, 4 gambar peta tergambar (tidak hilang/dobel)", [hal > 1, perHal.reduce((a, b) => a + b, 0)], [true, 4]);
if (hasilDir) { fs.mkdirSync(hasilDir, { recursive: true }); fs.writeFileSync(hasilDir + "/rincian-uj-peta.pdf", Buffer.from(buatPdfRincian(rows, [], {}, {}, "Uji", peta).output("arraybuffer"))); window.ISLBahasa = { baca: () => "en" }; fs.writeFileSync(hasilDir + "/rincian-uj-peta-en.pdf", Buffer.from(buatPdfRincian(rows, [], {}, {}, "Uji", peta).output("arraybuffer"))); delete window.ISLBahasa; }

// --- server
const Module = require("module"), asli = Module._load; class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
const toko = new Map(), snap = (p) => ({ exists: toko.has(p), get: (f) => (toko.get(p) || {})[f] });
const db = { doc: (p) => ({ get: async () => snap(p), set: async (d) => { toko.set(p, d); } }) };
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { onCall: (o, f) => f || o, HttpsError } : ["firebase-admin", "./admin-ns"].includes(req) ? { firestore: Object.assign(() => db, { FieldValue: { increment: (v) => v }, Timestamp: { fromMillis: (ms) => ({ ms }) } }) } : asli.call(this, req, ...r); };
const S = require("../../functions/peta-rute.js"), kode = async (p) => { try { await p; return "ok"; } catch (e) { return e.code + "|" + e.message; } };
const t = Array.from({ length: 3000 }, (_, i) => [-6.2 + i * 1e-4, 106.8 + i * 1.3e-4]), poly = S.encode(t);
eq("encode/decode bolak-balik", S.decode(S.encode([[-6.2, 106.8], [-6.25, 106.9]])), [[-6.2, 106.8], [-6.25, 106.9]]);
const sd = S.sederhanakan(poly); eq("polyline panjang disederhanakan, ujung tetap", [poly.length > 4000, sd.poly.length <= 4000, sd.titik[0], sd.titik[sd.titik.length - 1]], [true, true, S.decode(poly)[0], S.decode(poly).pop()]);
let u = null, balas = { ok: true, status: 200, arrayBuffer: async () => Buffer.from("JPEGDATA"), text: async () => "" }; const ambil = async (url) => { u = url; return balas; };
eq("kunci kosong: failed-precondition", (await kode(S.ambilPeta(db, poly, { ambil }))).split("|")[0], "failed-precondition");
toko.set("pengaturan_server/google", { apiKey: "KUNCI-UJI" });
const h = await S.ambilPeta(db, poly, { ambil, sekarang: 1000 }), q = new URL(u).searchParams;
eq("hasil base64 + bukan cache", [h.gambar, h.cache], [Buffer.from("JPEGDATA").toString("base64"), false]);
eq("parameter Static Maps", [q.get("size"), q.get("scale"), q.get("format"), q.get("language"), q.get("key"), /^color:0x[0-9a-f]+\|weight:\d+\|enc:/.test(q.get("path")), q.getAll("markers").map((m) => m.slice(0, 19))], ["640x420", "2", "jpg", "id", "KUNCI-UJI", true, ["color:green|label:A", "color:red|label:B|-"]]);
eq("URL di bawah batas 16384 karakter", u.length < 16384, true);
u = null; const h2 = await S.ambilPeta(db, poly, { ambil, sekarang: 2000 }); eq("kedua kali dari cache (tanpa panggilan Google)", [h2.cache, u], [true, null]);
await S.ambilPeta(db, poly, { ambil, sekarang: 1000 + 31 * 864e5 }); eq("cache kedaluwarsa 30 hari: panggil lagi", u !== null, true);
balas = { ok: false, status: 403, text: async () => "The Google Maps Platform server rejected your request. Maps Static API has not been used" };
eq("403 -> failed-precondition + pesan Static API", await kode(S.ambilPeta(db, S.encode([[-6.1, 106.1], [-6.2, 106.2]]), { ambil })), "failed-precondition|Maps Static API belum diaktifkan di Google Cloud.");
balas = { ok: false, status: 403, text: async () => "API key not valid" };
eq("403 kunci tidak valid -> pesan kunci ditolak", (await kode(S.ambilPeta(db, S.encode([[-6.3, 106.3], [-6.4, 106.4]]), { ambil }))).split("|")[1], "Kunci Google Maps ditolak. Periksa kunci di Pengaturan.");
eq("polyline kosong: invalid-argument", (await kode(S.ambilPeta(db, "", { ambil }))).split("|")[0], "invalid-argument");
process.exit(gagal ? 1 : 0);
