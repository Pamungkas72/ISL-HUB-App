// Logika murni Surat Jalan / Delivery Order Tracking (tanpa DOM, tanpa Firebase): isian awal dari job, rute per jenis order, opsi cetak, validasi terbit, (de)serialisasi dj_dok jenis "sj".
// Acuan: docs/kesepakatan/tracking-inspeksi-bast.md (bagian Surat Jalan) dan prototipe docs/kesepakatan/prototipe/bast-ba-sj.html. Tampilan: daily-job-sj.js; PDF: daily-job-sj-pdf.js.
import * as K from "./daily-job-kirim-hitung.js";
import { normNopol, idBaru, ms } from "./daily-job-bast-hitung.js";

export { normNopol, idBaru, ms };
export const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** Rute SJ Trailer per jenis order: [judul langkah, awalan lokasi, jenis jam: a = keluar, m = tiba+selesai, t = tiba]. */
export const RUTE = {
  Impor: [["Ambil kontainer", "CY", "a"], ["Bongkar", "Gudang penerima", "m"], ["Kembalikan kontainer kosong", "Depo", "t"]],
  Ekspor: [["Ambil kontainer kosong", "Depo", "a"], ["Muat", "Gudang pengirim", "m"], ["Antar ke CY", "CY", "t"]],
  Repo: [["Ambil kontainer", "Lokasi", "a"], ["Antar kontainer", "Lokasi", "t"]],
  Domestik: [["Ambil kontainer kosong", "Depo", "a"], ["Muat", "Gudang pengirim", "m"], ["Bongkar", "Gudang penerima", "m"], ["Kembalikan kontainer kosong", "Depo", "t"]],
};
export const JENIS_ORDER = Object.keys(RUTE);
// kunci tahap job (rinci.tahap) yang jadi waktu tiap langkah rute; kunci lama ikut dibaca
const TAHAP = { Impor: [["ambilkt", "pickup"], ["bongkar"], ["empty", "mtreturn"]], Ekspor: [["ambilempty", "ambilmt"], ["stuffing"], ["gatein"]], Repo: [["ambilkt", "pickup"], ["grounded"]], Domestik: [[], ["pickup"], ["bongkar"], []] };
export const WARNA = [["Putih", "#FFFFFF"], ["Merah", "#F6B8B8"], ["Kuning", "#F7DE8A"], ["Hijau", "#BFE3C0"], ["Biru", "#BCD6F2"]];
export const LABEL_AWAL = ["Pemilik barang", "Pengirim", "Transporter", "Penerima", "Arsip"];
export const UKURAN = { A4: ["A4 (21 × 29,7 cm)", 210, 297], CF: ["Continuous form 9,5\" × 11\"", 241.3, 279.4], Kustom: ["Kustom", 0, 0] };
export const KONTAK_AWAL = { nama: "", wa: "", email: "", promo: "Butuh trucking, trailer, gudang, atau container yard? Hubungi kami." };
export const NAMA_DOK = { Trailer: "Delivery Order", Distribusi: "Surat Jalan" };

const r0 = (j) => (j && j.rinci) || {};
const trim = (v) => String(v ?? "").trim();
/** "2026-12-07T07:30" -> "7 Des 07.30" ("" bila bukan waktu). */
export const waktuTeks = (w) => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(w || "")); return m ? `${+m[3]} ${BLN[+m[2] - 1]} ${m[4]}.${m[5]}` : ""; };
export const tglTeks = (t) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(t || "")); return m ? `${+m[3]} ${["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][+m[2] - 1]} ${m[1]}` : trim(t); };
const hariIni = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const jenisOrder = (job) => { const x = K.jenisKirim(job); return x === "distribusi" ? "" : x.charAt(0).toUpperCase() + x.slice(1); };
/** "Trailer" bila job bukan Distribusi. */
export const modeDari = (job) => (K.jenisKirim(job) === "distribusi" ? "Distribusi" : "Trailer");

/** Lokasi bawaan tiap langkah rute Trailer dari data job. */
export function lokasiTrailer(jenis, r) {
  const tujuan = [r.tujuan, ...(r.tujuanLain || [])].filter(Boolean).join(" / ");
  return ({ Impor: [r.tps || r.asal, r.consignee || tujuan, r.depo], Ekspor: [r.depo, r.asal, tujuan], Repo: [r.asal, tujuan], Domestik: [r.depo, r.asal, tujuan, r.depo] }[jenis] || []).map(trim);
}
/** Waktu tiap langkah rute Trailer dari rinci.tahap (isi otomatis dari langkah driver); "" bila belum ada. */
export function jamTrailer(jenis, r) { const m = r.tahap || {}; return (TAHAP[jenis] || []).map((ks) => waktuTeks(ks.map((k) => m[k]).find(Boolean))); }

/** Formulir SJ baru dari job (job boleh kosong: isian manual). awal menimpa bawaan. */
export function dokBaru(kelompokId, job, awal = {}) {
  const r = r0(job), mode = job ? modeDari(job) : "Trailer", jenis = jenisOrder(job) || "Impor", tl = r.titik || [], P = tl.filter((x) => x && x.t === "P"), D = tl.filter((x) => x && x.t === "D");
  const info = r.info || {}, hp = trim(r.waDriver || r.telp), ref = trim(r.noDo || (job && job.judul)), tgl = r.tglKirim || hariIni();
  const kont = K.kontainerList(r).map((k) => ({ no: k.no, seal: k.seal, size: k.size || "20", tipe: k.tipe ? k.tipe.charAt(0) + k.tipe.slice(1).toLowerCase() : "Dry", muat: r.fe === "LCL" ? "LCL" : r.fe === "MTY" ? "Kosong" : "FCL", kargo: k.dg ? "DG" : "Umum" }));
  const brgT = info.desk || info.qty || info.gw ? [{ n: trim(info.desk), q: trim(info.qty), k: trim(info.kemasan), b: trim(info.gw), v: "" }] : [];
  const nm = (x) => [trim(x.nama), trim(x.kota) && trim(x.kota) !== trim(x.nama) ? trim(x.kota) : ""].filter(Boolean).join(", ");
  const brgD = (r.barang || []).map((b) => ({ t: "1", n: trim(b.nama), q: trim(b.qty), k: trim(b.satuan), b: "", v: "" })).filter((b) => b.n);
  const drops = D.map((x) => ({ n: trim(x.nama), al: trim(x.kota) !== trim(x.nama) ? trim(x.kota) : "", tiba: waktuTeks((x.langkah || {}).tiba || x.selesai) }));
  return {
    id: idBaru("sj"), kelompokId, status: "draf", no: "", ent: "", pdf: "", token: "", dibuat: 0, jobId: (job && job.id) || "", customer: trim(job && job.customer), mode, noSrc: "sis", noFis: "", fotoFis: null,
    t: { jenis, bawa: false, tgl, ref, np: normNopol(r.plat), drv: trim(r.driver), hp, book: trim(r.bl), po: trim(info.po), inv: trim(info.inv), exp: trim(r.expDo), chasis: "", tare: "", lok: lokasiTrailer(jenis, r), jam: jamTrailer(jenis, r), kont: kont.length ? kont : [{ no: "", seal: "", size: "20", tipe: "Dry", muat: "FCL", kargo: "Umum" }], brg: brgT.length ? brgT : [{ n: "", q: "", k: "", b: "", v: "" }] },
    d: { tipe: "Reguler", drop: D.length > 1 ? "Multi" : "Single", tgl, ref, soc: "", np: normNopol(r.plat), unit: K.armadaLabel(r) || trim(job && job.kategori), drv: trim(r.driver), hp, peng: "", pick: P.map(nm).filter(Boolean).join(" / "), brk: waktuTeks(P[0] && ((P[0].langkah || {}).mulai || (P[0].langkah || {}).tiba || P[0].selesai)), drops: drops.length ? drops : [{ n: "", al: "", tiba: "" }], brg: brgD.length ? brgD : [{ t: "1", n: "", q: "", k: "", b: "", v: "" }] },
    col: { unitx: true, refc: true, barang: true, soc: true, peng: true, b_vol: true }, emp: 2,
    ck: { f: "karbon", n: 3, uk: "A4", w: "24", h: "28", lb: [...LABEL_AWAL] }, kontak: { ...KONTAK_AWAL },
    ...awal,
  };
}
export const barisBaru = { kont: () => ({ no: "", seal: "", size: "20", tipe: "Dry", muat: "FCL", kargo: "Umum" }), brgT: () => ({ n: "", q: "", k: "", b: "", v: "" }), drop: () => ({ n: "", al: "", tiba: "" }), brgD: () => ({ t: "1", n: "", q: "", k: "", b: "", v: "" }) };

/** Jenis nomor untuk callable djNomor: DO (Trailer) atau SJ (Distribusi); akhiran L untuk LPCL. */
export const jenisNomor = (f, ent) => (f.mode === "Trailer" ? "DO" : "SJ") + (ent === "lpc" ? "L" : "");
export const nopolDok = (f) => normNopol(f.mode === "Trailer" ? f.t.np : f.d.np);
export const refDok = (f) => trim(f.mode === "Trailer" ? f.t.ref : f.d.ref);
/** Nomor ganda: true bila nomor sudah dipakai dokumen LAIN yang terbit (huruf besar/kecil dan spasi diabaikan). */
export const nomorGanda = (daftar, no, idSendiri) => { const k = (s) => trim(s).toUpperCase().replace(/\s+/g, ""); return !!k(no) && (daftar || []).some((d) => d.id !== idSendiri && d.status === "terbit" && k(d.no) === k(no)); };
/** Nomor yang tercetak: nomor fisik bila dipilih, selain itu nomor sistem (kosong sebelum terbit). */
export const nomorDok = (f) => (f.noSrc === "fis" ? trim(f.noFis) : trim(f.no));
export const nomorGandaMasuk = (f, daftar) => f.noSrc === "fis" && nomorGanda(daftar, f.noFis, f.id);

/** Ukuran kertas karbon [lebar, tinggi] mm dari opsi cetak. */
export function ukuranMm(ck) {
  if (ck.uk === "Kustom") { const w = Math.min(60, Math.max(8, parseFloat(String(ck.w).replace(",", ".")) || 0)) * 10, h = Math.min(60, Math.max(8, parseFloat(String(ck.h).replace(",", ".")) || 0)) * 10; return [w, h]; }
  const u = UKURAN[ck.uk] || UKURAN.A4; return [u[1], u[2]];
}
export const lembarA5 = (n) => Math.ceil(n / 2);

/** Alasan SJ belum boleh terbit (daftar teks kosong = boleh). daftar = dokumen SJ kelompok untuk cek nomor ganda. */
export function cekTerbit(f, daftar = []) {
  const m = [], T = f.mode === "Trailer";
  if (!nopolDok(f)) m.push("Isi nomor mobil.");
  if (!trim(T ? f.t.drv : f.d.drv)) m.push("Isi nama driver.");
  if (T) {
    if (!f.t.kont.some((k) => trim(k.no))) m.push("Isi minimal satu nomor kontainer.");
    if (f.t.lok.some((l, i) => !trim(l) && !(f.t.jenis === "Domestik" && f.t.bawa && i === 0))) m.push("Lengkapi lokasi di semua langkah rute.");
  } else {
    if (!trim(f.d.pick)) m.push("Isi lokasi pick up.");
    if (f.d.drop === "Multi" ? f.d.drops.some((x) => !trim(x.n)) : !trim(f.d.drops[0] && f.d.drops[0].n)) m.push("Isi nama penerima di tiap drop.");
  }
  if (f.noSrc === "fis") { if (!trim(f.noFis)) m.push("Isi nomor dari dokumen fisik."); else if (nomorGandaMasuk(f, daftar)) m.push(`Nomor ${trim(f.noFis)} sudah dipakai dokumen lain.`); }
  return m;
}

/** Isi dokumen yang disimpan di dj_dok.data (tanpa field sementara dan tanpa undefined). */
export const keData = (f) => JSON.parse(JSON.stringify({ jobId: f.jobId, customer: f.customer, mode: f.mode, noSrc: f.noSrc, noFis: f.noFis, fotoFis: f.fotoFis, t: f.t, d: f.d, col: f.col, emp: f.emp, ck: f.ck, kontak: f.kontak }));
/** Formulir dari rekaman dj_dok. */
export function dariDok(id, d) {
  const b = dokBaru(d.kelompokId, null, {}), x = d.data || {};
  return { ...b, ...x, t: { ...b.t, ...(x.t || {}) }, d: { ...b.d, ...(x.d || {}) }, col: { ...b.col, ...(x.col || {}) }, ck: { ...b.ck, ...(x.ck || {}) }, kontak: { ...b.kontak, ...(x.kontak || {}) }, id, kelompokId: d.kelompokId, status: d.status, no: d.no || "", ent: d.ent || "", pdf: d.pdf || "", token: d.token || "", dibuat: ms(d.dibuat), terbit: d.terbit || null, dibuatOleh: d.dibuatOleh, namaOleh: d.namaOleh || "" };
}
export const namaBerkas = (f) => `${f.mode === "Trailer" ? "DO" : "SJ"}_${String(nomorDok(f) || "DRAF").replace(/[\/\\]+/g, "-").replace(/\s+/g, "")}_${nopolDok(f).replace(/\s+/g, "")}.pdf`;

/** Waktu otomatis dari langkah driver diperbarui saat terbit (job bisa maju sejak draf dibuat); isian waktu yang sudah ada tidak ditimpa dengan kosong. */
export function segarWaktu(f, job) {
  if (!job) return f; const b = dokBaru(f.kelompokId, job);
  if (f.mode === "Trailer" && b.t.jenis === f.t.jenis) f.t.jam = b.t.jam.map((x, i) => x || (f.t.jam || [])[i] || "");
  else if (f.mode === "Distribusi") { f.d.brk = b.d.brk || f.d.brk; f.d.drops = f.d.drops.map((x, i) => ({ ...x, tiba: (b.d.drops[i] && b.d.drops[i].tiba) || x.tiba })); }
  return f;
}
