// Logika murni Berita Acara (BA) kejadian Tracking (tanpa DOM, tanpa Firebase): jenis bawaan + template kelompok, bagian formulir, isian awal dari job, validasi terbit, (de)serialisasi dj_dok jenis "ba".
// Acuan: docs/kesepakatan/tracking-inspeksi-bast.md (Keputusan komentar prototipe BA) dan prototipe docs/kesepakatan/prototipe/bast-ba-sj.html. Tampilan: daily-job-ba.js; PDF: daily-job-ba-pdf.js.
import * as K from "./daily-job-kirim-hitung.js";
import { normNopol, idBaru, ms } from "./daily-job-bast-hitung.js";

export { normNopol, idBaru, ms };
const trim = (s) => String(s ?? "").trim();
const salin = (x) => JSON.parse(JSON.stringify(x));
export const MAKS_FOTO = 12;

/** Pilihan daftar; "Lainnya" membuka kolom ketik manual (disimpan di <kunci>_lain). */
export const OPS = {
  tab: ["Tabrakan belakang (unit ditabrak)", "Tabrakan depan", "Tabrakan samping", "Terguling", "Tergelincir", "Lainnya"],
  kor: ["Tidak ada korban jiwa", "Luka ringan", "Luka berat", "Meninggal dunia", "Lainnya"],
  peng: ["Seal", "Gembok", "Tanpa pengaman", "Lainnya"],
  seg: ["Utuh", "Rusak / terbuka", "Hilang", "Lainnya"],
  saat: ["Muat", "Perjalanan", "Bongkar", "Lainnya"],
  rugi: ["Kargo basah", "Kargo pecah / penyok", "Kargo hilang", "Unit rusak", "Lainnya"],
};
/** Bagian bertipe: kv = isian [kunci, label, opsi?]; rows = baris berulang (foto: tiap baris bisa berfoto); chk = daftar centang. */
const BRG = (lbl) => ({ rows: [["n", "Nama barang"], ["q", "Qty"], ["k", "Keterangan"]], lbl, foto: 1 });
const SEC = {
  kej: (kv) => ({ id: "kej", t: "Kejadian", kv }),
  pihak: { id: "pihak", t: "Pihak lain yang terlibat", rows: [["n", "Nama"], ["j", "Jenis kendaraan"], ["np", "Nopol"], ["t", "Kontak"]], lbl: "Tambah pihak" },
  kond: { id: "kond", t: "Kondisi unit & muatan", rows: [["b", "Bagian"], ["k", "Kerusakan"], ["e", "Estimasi biaya"]], lbl: "Tambah kondisi", foto: 1 },
  seg: { id: "seg", t: "Pengaman pintu / muatan", kv: [["jp", "Jenis pengaman", OPS.peng], ["kond", "Kondisi", OPS.seg], ["no", "No. seal"]] },
  pen: { id: "pen", t: "Penerima", kv: [["n", "Nama penerima"], ["k", "Jabatan / telp"]] },
  dok: { id: "dok", t: "Dokumen pendukung", chk: ["Surat jalan tertanda penerima", "Foto muat & bongkar", "Invoice barang", "Survei surveyor", "Laporan polisi (bila ada)", "Kronologi tertulis"] },
};
/** Jenis bawaan (kode, tidak bisa dihapus). sec = definisi bagian; disalin ke dokumen supaya BA terbit tidak berubah bila template diubah. */
export const BAWAAN = {
  Kecelakaan: { j: "BERITA ACARA KECELAKAAN LALU LINTAS", sec: [SEC.kej([["waktu", "Waktu"], ["lokasi", "Lokasi"], ["jenis", "Jenis tabrakan", OPS.tab], ["lp", "No. laporan polisi"], ["korban", "Korban", OPS.kor], ["det", "Keterangan korban"]]), SEC.pihak, SEC.kond] },
  "Kargo rusak": { j: "BERITA ACARA KERUSAKAN KARGO", sec: [SEC.kej([["saat", "Ditemukan saat", OPS.saat], ["waktu", "Waktu"], ["lokasi", "Lokasi"]]), { id: "brg", t: "Barang rusak", ...BRG("Tambah barang"), rows: [["n", "Nama barang"], ["q", "Qty"], ["k", "Kerusakan"]] }, SEC.seg, SEC.pen] },
  Kehilangan: { j: "BERITA ACARA KEHILANGAN BARANG", sec: [{ id: "brg", t: "Barang hilang", ...BRG("Tambah barang") }, { id: "ter", t: "Terakhir terlihat", kv: [["waktu", "Waktu"], ["lokasi", "Lokasi"], ["oleh", "Dipegang oleh"]] }, { id: "lp", t: "Laporan polisi", kv: [["no", "No. laporan"], ["kantor", "Kantor polisi"]] }] },
  "Klaim asuransi": { j: "BERITA ACARA KLAIM ASURANSI", sec: [SEC.kej([["waktu", "Waktu"], ["lokasi", "Lokasi"]]), { id: "pol", t: "Polis & klaim", kv: [["polis", "No. polis"], ["pen", "Penanggung"], ["nilai", "Nilai klaim"], ["jenis", "Jenis kerugian", OPS.rugi]] }, { id: "brg", t: "Barang / bagian yang diklaim", rows: [["n", "Nama barang / bagian"], ["q", "Qty"], ["k", "Kerusakan"]], lbl: "Tambah barang", foto: 1 }, SEC.dok] },
};
export const URUT_BAWAAN = Object.keys(BAWAAN);
/** Pustaka bagian universal untuk jenis buatan sendiri (template baru memilih dari sini). */
export const UNI = [
  SEC.kej([["waktu", "Waktu"], ["lokasi", "Lokasi"], ["jenis", "Jenis kejadian"], ["lp", "No. laporan polisi"]]), SEC.pihak, SEC.kond,
  { id: "brg", t: "Barang terdampak", rows: [["n", "Nama barang"], ["q", "Qty"], ["k", "Keterangan"]], lbl: "Tambah barang", foto: 1 }, SEC.seg, SEC.pen,
  { id: "pol", t: "Polis & klaim", kv: [["polis", "No. polis"], ["pen", "Penanggung"], ["nilai", "Nilai klaim"], ["jenis", "Jenis kerugian", OPS.rugi]] }, SEC.dok,
];
/** Daftar jenis tersedia: bawaan + template kelompok (kustom: [{ id, nama, judul, sec }]). Tiap entri { nama, j, sec, custom, id }. */
export const daftarJenis = (kustom = []) => [...URUT_BAWAAN.map((n) => ({ nama: n, j: BAWAAN[n].j, sec: BAWAAN[n].sec })), ...kustom.filter((k) => k && k.nama && !BAWAAN[k.nama]).map((k) => ({ nama: k.nama, j: k.judul || "BERITA ACARA " + String(k.nama).toUpperCase(), sec: k.sec || [], custom: 1, id: k.id }))];
export const judulJenis = (nama) => "BERITA ACARA " + trim(nama).toUpperCase();

const KIRIM = [["no", "No. pengiriman / DO"], ["cust", "Customer"], ["rute", "Rute"], ["unit", "Unit / driver"], ["kont", "Kontainer / seal"]];
/** Bagian tetap + bagian template: [{ id, t, kv|rows|chk|text|cus|foto|ttd, ... }] dalam urutan tampil. */
export function bagian(f) {
  return [{ id: "kirim", t: "Data pengiriman", kv: KIRIM, tetap: "kirim" }, ...f.sec.map((s) => ({ ...s })), { id: "kron", t: "Kronologi", text: 1, wajib: 1 }, ...(f.cus || []).map((c, i) => ({ id: c.id, t: c.t || "Bagian baru", cus: i })), { id: "foto", t: "Foto lampiran", foto: 1, wajib: 1 }, { id: "ttd", t: "Tanda tangan", ttd: 1, wajib: 1 }];
}
/** Pilihan "Lainnya" diganti isian manual. */
export const nilai = (o, k) => (o && o[k] === "Lainnya" && trim(o[k + "_lain"]) ? trim(o[k + "_lain"]) : trim(o && o[k]));
/** Bagian seal: gembok/tanpa pengaman tidak punya nomor seal; tanpa pengaman juga tanpa kondisi. */
export const segSkip = (s, k, d) => { if (s.id !== "seg") return false; const j = trim((d || {}).jp); return (k === "no" && !!j && j !== "Seal") || (k === "kond" && j === "Tanpa pengaman"); };

/** Foto kerusakan dari baris bagian berfoto: [{ ref: "K1", ket, url, path }]. */
export function fotoBaris(f) {
  const o = [];
  f.sec.filter((s) => s.rows && s.foto).forEach((s) => ((f.d[s.id] || []) || []).forEach((r, i) => { if (r.f && r.f.url) o.push({ ref: `K${o.length + 1}`, ket: trim(r.b || r.n) || "Bagian " + (i + 1), url: r.f.url, path: r.f.path, w: r.f.w, t: r.f.t, sec: s.id, i }); }));
  return o;
}
export const jumlahFoto = (f) => fotoBaris(f).length + (f.foto || []).filter((x) => x.url).length;

const unitTeks = (j, r) => [trim(r.plat), K.armadaLabel(r) || trim(j.kategori)].filter(Boolean).join(" ") + (trim(r.driver) ? " · " + trim(r.driver) : "");
const ruteTeks = (r) => { const t = (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D")), n = (x) => trim(x.nama) || trim(x.kota); const a = t.find((x) => x.t === "P"), b = [...t].reverse().find((x) => x.t === "D"); return a && b ? `${n(a)} → ${n(b)}` : trim(r.asal) && trim(r.tujuan) ? `${trim(r.asal)} → ${trim(r.tujuan)}` : ""; };
const kontTeks = (r) => { const l = K.kontainerList(r); return l.length ? l.map((k) => trim(k.no) + (trim(k.seal) ? " / " + trim(k.seal) : "")).filter(Boolean).join(", ") : "Tanpa kontainer"; };
const stempel = (m) => new Date(m + 7 * 36e5).toISOString().slice(0, 16).replace("T", " ");
/** Ambil data job ke BA: Data pengiriman, nopol, waktu & titik terakhir, seal, penerima, nama driver. */
export function tautJob(f, job) {
  const r = (job && job.rinci) || {}, p = r.posisi || {};
  f.jobId = job.id; f.jobNo = trim(r.noDo || job.judul); f.customer = trim(job.customer); f.np = normNopol(r.plat);
  f.kirim = { no: f.jobNo, cust: f.customer, rute: ruteTeks(r), unit: unitTeks(job, r), kont: kontTeks(r) };
  f.driver = trim(r.driver);
  const tk = f.sec.find((s) => s.kv && s.kv.some((k) => k[0] === "lokasi"));
  if (tk) { const o = f.d[tk.id] || (f.d[tk.id] = {}); if (p.w) o.waktu = stempel(+p.w) + " WIB"; if (p.lat != null) o.lokasi_k = { lat: +p.lat, lng: +p.lng }; }
  if (f.sec.some((s) => s.id === "seg")) { const seal = (K.kontainerList(r)[0] || {}).seal; f.d.seg = { ...(f.d.seg || {}), ...(seal ? { jp: "Seal", no: trim(seal) } : { jp: "Gembok", no: "" }) }; }
  if (f.sec.some((s) => s.id === "pen")) f.d.pen = { ...(f.d.pen || {}), n: f.customer };
  return f;
}
export const kerangkaData = (sec) => Object.fromEntries(sec.map((s) => [s.id, s.rows ? [] : {}]));
/** Dokumen BA baru. jenis = entri daftarJenis; job opsional (tertaut). */
export function dokBaru(kelompokId, jenis, job, awal = {}) {
  const sec = salin(jenis.sec), f = {
    id: idBaru("ba"), kelompokId, status: "draf", no: "", ent: "", pdf: "", token: "", dibuat: 0, jenis: jenis.nama, judul: jenis.j, sec, d: kerangkaData(sec), kron: "", hide: {}, cus: [], foto: [],
    jobId: "", jobNo: "", customer: "", np: "", driver: "", kirim: { no: "", cust: "", rute: "", unit: "", kont: "" }, ttdDriver: null, ttdPembuat: null, namaPembuat: "", ...awal,
  };
  return job ? tautJob(f, job) : f;
}
/** Ganti jenis: bagian dan judul mengikuti jenis baru; isian bagian ber-id sama dipertahankan (koreksi berlaku ke semua jenis). */
export function gantiJenis(f, jenis, job) {
  f.jenis = jenis.nama; f.judul = jenis.j; f.sec = salin(jenis.sec);
  f.sec.forEach((s) => { if (f.d[s.id] == null) f.d[s.id] = s.rows ? [] : {}; });
  if (job) tautJob(f, job); return f;
}
export const barisKosong = (s) => Object.fromEntries(s.rows.map(([k]) => [k, ""]));
const adaIsi = (v) => (Array.isArray(v) ? v.some(adaIsi) : v && typeof v === "object" ? Object.entries(v).some(([k, x]) => k !== "f" && adaIsi(x)) : !!trim(v) && v !== false);
/** Bagian yang akan dicetak: tidak disembunyikan dan (selain kron/foto/ttd) ada isinya. */
export const tampil = (f, s) => !f.hide[s.id] && (s.ttd || s.foto || s.id === "kirim" ? true : s.text ? !!trim(f.kron) : s.cus != null ? !!trim((f.cus[s.cus] || {}).x) : s.chk ? true : adaIsi(f.d[s.id]));
export const dirty = (f) => Object.values(f.d).some(adaIsi) || !!trim(f.kron) || f.foto.length > 0 || (f.cus || []).some((c) => trim(c.x) || trim(c.t)) || !!f.ttdDriver;

/** Daftar kekurangan sebelum terbit. punyaTtdPembuat = profil punya TTD atau kanvas sudah digambar. */
export function cekTerbit(f, punyaTtdPembuat) {
  const m = [];
  if (!trim(f.kron)) m.push("Kronologi kejadian belum diisi.");
  if (jumlahFoto(f) < 1) m.push("Minimal satu foto: foto lampiran atau foto kerusakan.");
  if (!punyaTtdPembuat) m.push("Tanda tangan pembuat belum ada. Tanda tangan di layar, atau isi TTD di profil akun.");
  return m;
}
/** Isi dokumen yang disimpan di dj_dok.data. */
export const keData = (f) => salin({ jobId: f.jobId, jobNo: f.jobNo, customer: f.customer, driver: f.driver, jenis: f.jenis, judul: f.judul, sec: f.sec, kirim: f.kirim, d: f.d, kron: f.kron, hide: f.hide, cus: f.cus, foto: f.foto, ttdDriver: f.ttdDriver, ttdPembuat: f.ttdPembuat, namaPembuat: f.namaPembuat });
/** Formulir dari rekaman dj_dok. */
export function dariDok(id, d) {
  const x = d.data || {}, jenis = { nama: x.jenis || d.sub || "Kecelakaan", j: x.judul || judulJenis(x.jenis || d.sub), sec: x.sec || (BAWAAN[x.jenis || d.sub] || BAWAAN.Kecelakaan).sec }, b = dokBaru(d.kelompokId, jenis, null, {});
  return { ...b, ...x, id, kelompokId: d.kelompokId, status: d.status, no: d.no || "", ent: d.ent || "", pdf: d.pdf || "", token: d.token || "", dibuat: ms(d.dibuat), terbit: d.terbit || null, dibuatOleh: d.dibuatOleh, namaOleh: d.namaOleh || "", np: d.np || x.np || "" };
}
export const nomorDok = (f) => trim(f.no);
export const jenisNomor = (ent) => (ent === "lpc" ? "BAFL" : "BAF");
export const namaBerkas = (f) => `BA_${String(trim(f.no) || "DRAF").replace(/[\/\\]+/g, "-").replace(/\s+/g, "")}_${trim(f.jenis).replace(/\s+/g, "")}.pdf`;
