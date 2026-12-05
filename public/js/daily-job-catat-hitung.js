// Form Catat order Tracking (desain C "baris ketuk", keputusan 47): aturan dan pembentuk data murni. Diuji tests/unit/daily-job-catat.test.mjs.
import { JENIS_DS, BOX_DS, terminHitung } from "./daily-job-kirim-hitung.js";
import { cekIso6346, bersihKontainer } from "./daily-job-iso6346.js";
import { targetTiba } from "./daily-job-sla.js";
import { MAKS_TUJUAN } from "./daily-job-trailer-hitung.js";

export { JENIS_DS, BOX_DS };
export const JENIS_TR = ["Impor", "Ekspor", "Repo", "Domestik"];
export const SASIS = ["Skeleton", "Flatbed", "Lowbed", "Dolly", "Lainnya"];
export const TPS = ["NPCT1", "JICT1", "KOJA", "TER3", "UTPK1", "Lainnya"];
export const TIPE_KT = ["DRY", "TNK", "MTY", "FLT", "RF"];
export const SKEMA = { awal: "Cash di awal", pod: "Cash setelah POD", hybrid: "Hybrid DP" };
export const DP_CEPAT = [70, 50, 20];

/** Keadaan awal form; Trailer selalu FCL (keputusan 45). */
export const keadaanAwal = (hari) => ({
  sub: "Distribusi", jenisTr: "Impor", customer: "", tgl: hari, noManual: false, noDo: "", pick: [""], drop: [""], barang: [{ nama: "", qty: "", satuan: "" }],
  kont: [{ no: "", seal: "", size: "20", tipe: "DRY", dg: false }], consignee: "", bl: "", tps: TPS[0], doPel: "", expDo: "", depo: "", info: { po: "", inv: "", desk: "", qty: "", kemasan: "", gw: "" },
  dsJenis: JENIS_DS[0], dsBox: BOX_DS[0], trArmada: "Trailer tronton", sasis: SASIS[0], sasisX: "",
  unit: "vendor", vendor: "", bayar: "cash", rate: "", skema: "pod", dp: 70, driver: "", wa: "", plat: "", urus: false, urusNama: "", urusWa: "",
});

/** Pemisah ribuan otomatis saat mengetik: "4500000" -> "4.500.000". */
export const ribuan = (v) => { const d = String(v ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, ""); return d.replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
export const angka = (v) => Number(String(v ?? "").replace(/\D/g, "")) || 0;

/** Trailer Impor/Ekspor/Repo = tepat 1 pick up dan 1 drop (keputusan 34). */
export const satuTitik = (k) => k.sub === "Trailer" && k.jenisTr !== "Domestik";
/** Blind Van tanpa tipe box (keputusan 44). */
export const adaBox = (jenis) => jenis !== "Blind Van";
/** Label armada Distribusi, mis. "CDD Long Wing box". */
export const labelDs = (k) => [k.dsJenis, adaBox(k.dsJenis) ? k.dsBox : ""].filter(Boolean).join(" ");
export const labelTr = (k) => `${k.trArmada} · ${k.sasis === "Lainnya" ? k.sasisX.trim() || "Lainnya" : k.sasis}`;
/** Kategori lama yang dikenal daftar dan laporan (CDE Long/CDD Long dilipat ke induknya; armada lengkap ada di rinci.armada). */
export const kategoriDari = (k) => k.sub === "Trailer" ? "Trailer " + k.jenisTr : k.dsJenis === "Blind Van" ? "Grand Max Blind Van" : k.dsJenis.replace(/ Long$/, "");

/** Semua kolom isian kontainer dibersihkan (huruf besar, tanpa spasi/strip) dan diberi tanda valid ISO 6346. */
export const barisKont = (x) => { const no = bersihKontainer(x.no); return { ...x, no, valid: !no || cekIso6346(no) }; };
/** Tempel dari Excel: kolom No. container, Size, Type, BB (pemisah tab, titik koma, koma, atau 2+ spasi). */
export function tempelKontainer(teks) {
  return String(teks || "").split(/\r?\n/).map((l) => l.split(/\t|;|,| {2,}/).map((c) => c.trim())).filter((r) => r[0])
    .map((r) => ({ no: bersihKontainer(r[0]), seal: "", size: String(r[1]) === "40" ? "40" : "20", tipe: TIPE_KT.includes(String(r[2] || "").toUpperCase()) ? String(r[2]).toUpperCase() : "DRY", dg: /^(y|ya|1|dg|true)/i.test(r[3] || "") }));
}
export const kontIsi = (k) => k.kont.filter((x) => x.no.trim());
export const kontSalah = (k) => kontIsi(k).filter((x) => !cekIso6346(x.no)).length;

/** Master/admin sistem, kepala kelompok, atau Admin Tracking (adminKel kosong = semua anggota); sama dengan aturan firestore (53). */
export function bolehCatat({ kelola, uid, kelompok, anggota }) {
  if (kelola) return true; const k = kelompok || {};
  if ((k.kepala || []).includes(uid)) return true;
  return !!anggota && (!(k.adminKel || []).length || k.adminKel.includes(uid));
}
export const nomorJenis = (k) => (k.sub === "Trailer" ? "TRL" : "DIS");
export const prefixNo = (k, yymm) => `ISL-${nomorJenis(k)}-${yymm}-`;
export const yymmDari = (hari) => String(hari || "").slice(2, 4) + String(hari || "").slice(5, 7);

const isi = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)));
const lokasi = (l) => l.map((x) => x.trim()).filter(Boolean);
/** Baris yang wajib tapi masih kosong, berurutan seperti bilah "Lengkapi: …". Label = judul baris. */
export function kurang(k) {
  const a = [], tr = k.sub === "Trailer";
  if (!k.customer.trim()) a.push("Customer");
  if (k.noManual && !k.noDo.trim()) a.push("No. DO");
  if (!lokasi(k.pick).length || !lokasi(k.drop).length) a.push("Rute");
  if (tr && !kontIsi(k).length) a.push("Kontainer");
  if (tr && !k.consignee.trim()) a.push("Dokumen dan consignee");
  if (k.unit === "vendor" && (!k.vendor.trim() || (k.bayar === "cash" && !angka(k.rate)))) a.push("Unit, vendor, dan rate");
  return a;
}

/** Ringkasan nilai tiap baris (teks kosong = belum diisi). Kunci = id baris. */
export function ringkas(k) {
  const tr = k.sub === "Trailer", P = lokasi(k.pick), D = lokasi(k.drop), kt = kontIsi(k), brg = k.barang.filter((b) => b.nama.trim()), nom = angka(k.rate);
  return {
    customer: k.customer.trim(),
    tgl: [k.tgl, k.noManual ? k.noDo.trim() || "" : "No. DO otomatis"].filter(Boolean).join(" · "),
    rute: P.length || D.length ? [P.join(" + "), D.join(" + ")].filter(Boolean).join(" → ") : "",
    barang: brg.length ? `${brg.length} barang` : "",
    kontainer: kt.length ? `${kt.length} kontainer · ${kt.map((x) => x.no).join(", ")}` : "",
    dokumen: k.consignee.trim() ? [k.consignee.trim(), k.bl.trim() && "B/L " + k.bl.trim()].filter(Boolean).join(" · ") : "",
    armada: tr ? labelTr(k) : labelDs(k),
    unit: k.unit === "internal" ? "Unit internal" : !k.vendor.trim() ? "" : [k.vendor.trim(), k.bayar === "cash" ? (nom ? "Rp " + ribuan(nom) : "Rate belum diisi") : "TOP", k.bayar === "cash" && nom ? SKEMA[k.skema] : ""].filter(Boolean).join(" · "),
    driver: [k.driver.trim(), k.plat.trim().toUpperCase(), k.wa.trim()].filter(Boolean).join(" · "),
    info: [k.info.po && "PO " + k.info.po, k.info.inv && "Inv " + k.info.inv, k.info.desk].filter(Boolean).join(" · "),
  };
}

/** Riwayat nomor DO: lama -> baru, oleh siapa, kapan (keputusan 13). Kosong bila tidak berubah. */
export const riwayatNoDo = (lama, baru, oleh, w) => (String(lama || "") === String(baru || "") ? null : { dari: String(lama || ""), ke: String(baru || ""), oleh, w });

/** Waktu WIB "yyyy-mm-ddThh:mm" dari ms epoch. */
export const waktuWib = (ms) => new Date(ms + 7 * 36e5).toISOString().slice(0, 16);

/** Dokumen dj_job baru. c = { kelompokId, uid, nama, hari, sekarang(ms), noDo (final), noDoOto, riwayat[], sla, targetTingkat }. Tanpa field server (rateStatus, rateTarifMR, posisi, sla.level). */
export function susunJob(k, c) {
  const tr = k.sub === "Trailer", P = lokasi(k.pick), D = lokasi(k.drop), titik = [...P.map((n) => ({ t: "P", nama: n, kota: n, selesai: null })), ...D.map((n) => ({ t: "D", nama: n, kota: n, selesai: null }))];
  const kt = kontIsi(k).map((x) => isi({ no: x.no, size: x.size, tipe: x.tipe, dg: x.dg ? true : undefined, seal: x.seal.trim() })), vendor = k.unit === "vendor" ? k.vendor.trim() : "";
  const cash = !!vendor && k.bayar === "cash", rate = cash ? angka(k.rate) : 0, skema = cash ? isi({ jenis: k.skema, dp: k.skema === "hybrid" ? Math.min(95, Math.max(5, Math.round(+k.dp) || 70)) : undefined }) : null;
  const jenis = tr ? k.jenisTr.toLowerCase() : "distribusi", kategori = kategoriDari(k), no = String(c.noDo || "").trim(), ada = !!(vendor || k.plat.trim() || k.driver.trim());
  const brg = k.barang.map((b) => isi({ nama: b.nama.trim(), qty: b.qty.trim(), satuan: b.satuan.trim() })).filter((b) => b.nama);
  const inf = isi(Object.fromEntries(Object.entries(k.info).map(([a, v]) => [a, String(v).trim()])));
  const dropAkhir = D[D.length - 1] || "", tgt = targetTiba(dropAkhir, k.tgl, c.sla), tglTarget = tgt ? tgt.tgl : k.tgl;
  const rinci = isi({
    form: 2, jenis, sub: tr ? "besar" : "kecil", noDo: no, noDoOto: c.noDoOto, noDoRiwayat: c.riwayat, tglKirim: k.tgl, titik,
    asal: P[0], tujuan: D[0], tujuanLain: tr && k.jenisTr === "Domestik" ? D.slice(1, MAKS_TUJUAN) : [], jenisArmada: tr ? undefined : kategori,
    armada: tr ? k.trArmada : isi({ jenis: k.dsJenis, box: adaBox(k.dsJenis) ? k.dsBox : "" }), bak: tr ? undefined : adaBox(k.dsJenis) ? k.dsBox : "", sasis: tr ? (k.sasis === "Lainnya" ? k.sasisX.trim() || "Lainnya" : k.sasis) : undefined,
    barang: tr ? [] : brg, muatan: tr ? "FCL" : undefined, kontainerList: tr ? kt : [], kontainer: tr && kt[0] ? kt[0].no : undefined, ukuran: tr && kt[0] ? kt[0].size : undefined,
    bl: tr ? k.bl.trim() : "", tps: tr ? k.tps : "", consignee: tr ? k.consignee.trim() : "", doPelayaran: tr ? k.doPel.trim() : "", expDo: tr ? k.expDo : "", depo: tr ? k.depo.trim() : "", info: tr && Object.keys(inf).length ? inf : undefined,
    vendor, bayar: vendor ? k.bayar : undefined, rate: rate || undefined, cost: rate || undefined, skema, termin: cash ? terminHitung(rate, skema.jenis, skema.dp) : [],
    driver: k.driver.trim(), telp: k.wa.trim(), waDriver: k.wa.trim(), plat: k.plat.trim().toUpperCase(), pengurus: k.urus && (k.urusNama.trim() || k.urusWa.trim()) ? isi({ nama: k.urusNama.trim(), wa: k.urusWa.trim() }) : undefined,
    pod: "belum", tagihan: "belum", emailCust: true, tahap: ada ? { siap: waktuWib(c.sekarang) } : undefined,
  });
  if (rinci.skema && !Object.keys(rinci.skema).length) delete rinci.skema;
  return {
    judul: [no, k.customer.trim()].filter(Boolean).join(" · "), kategori, kategoriAjuan: null, customer: k.customer.trim(), rinci, pic: c.nama, kelompokId: c.kelompokId, deskripsi: "",
    tglMasuk: c.hari, tglMulai: null, tglTarget, status: "proses", alasanTunda: null, targetTingkat: c.targetTingkat || 1, tglSelesai: null, prioritas: "sedang", bobot: 2,
    file: [], tautan: [], catatan: [], dibuatOleh: c.uid, dibuatNama: c.nama, dibuatPada: c.hari,
  };
}

const rpS = (n) => (n >= 1e6 ? "Rp " + (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : "Rp " + ribuan(n));
/** Keterangan satu baris di bawah skema bayar: nominal DP dan sisa untuk Hybrid. */
export function infoSkema(k) {
  const n = angka(k.rate);
  if (k.skema === "hybrid") { const dp = Math.min(95, Math.max(5, Math.round(+k.dp) || 70)), a = Math.round((n * dp) / 100); return n ? `DP ${dp}% ${rpS(a)} · sisa ${rpS(n - a)} setelah POD` : `DP ${dp}% di awal · sisa setelah POD`; }
  return k.skema === "awal" ? "Transfer penuh sebelum berangkat" : "Transfer penuh setelah POD kembali";
}

/** Perubahan per jalur untuk updateDoc: "rinci.x" per kunci, bukan menulis ulang seluruh rinci dari salinan lama. Hanya kunci yang berbeda. */
export function jalurUbah(lama, baru) {
  const o = {}, s = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [kunci, v] of Object.entries(baru)) { if (kunci === "rinci") continue; if (!s(v, (lama || {})[kunci])) o[kunci] = v; }
  for (const [kunci, v] of Object.entries(baru.rinci || {})) if (!s(v, ((lama || {}).rinci || {})[kunci])) o["rinci." + kunci] = v;
  return o;
}
