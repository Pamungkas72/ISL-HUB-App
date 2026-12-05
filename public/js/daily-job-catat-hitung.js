// Form Catat order Tracking (model C, 4 langkah; kesepakatan tracking-form-excel.md): aturan dan pembentuk data murni. Diuji tests/unit/daily-job-catat.test.mjs.
import { JENIS_DS, BOX_DS, terminHitung } from "./daily-job-kirim-hitung.js";
import { cekIso6346, bersihKontainer } from "./daily-job-iso6346.js";
import { targetTiba } from "./daily-job-sla.js";
import { MAKS_TUJUAN } from "./daily-job-trailer-hitung.js";

export { JENIS_DS, BOX_DS };
export const JENIS_TR = ["Impor", "Ekspor", "Repo", "Domestik"];
export const SASIS = ["Skeleton", "Flatbed", "Lowbed", "Dolly", "Lainnya"];
export const TPS = ["NPCT1", "JICT1", "KOJA", "TER3", "UTPK1", "Lainnya"];
export const TIPE_KT = ["DRY", "TNK", "RF", "FLT"];
export const SIZE_KT = ["20", "40", "40 OQ"];
export const FE = ["FCL", "LCL", "MTY"];
export const ENTITAS = ["ISL", "LIANI"];
// Kategori biaya tambahan bawaan per lini; dapat ditambah per kelompok lewat dj_kelompok.kategoriBiaya.{trailer|distribusi}.
export const KAT_BIAYA = { trailer: ["LOLO", "Repair", "B. Bongkar", "Gate pass", "B. Inap", "Tuslah & Kawalan", "B. Dokumen", "Parkir", "Tol", "Asuransi"], distribusi: ["TKBM / B. Bongkar", "B. Inap", "Parkir", "Tol", "Asuransi", "Kawalan", "B. Dokumen"] };
export const MAKS_BIAYA = 12, MAKS_NAMA_KAT = 40, MAKS_JML_KAT = 40; // panjang nama dan jumlah kategori per lini (sama dengan aturan Firestore)
const nk = (x) => String(x || "").trim().toLowerCase();
export const LANGKAH = ["Jenis dan rute", "Muatan dan dokumen", "Vendor dan biaya", "Ringkasan"];
export const SKEMA = { awal: "Cash di awal", pod: "Cash setelah POD", hybrid: "Hybrid DP" };
export const DP_CEPAT = [70, 50, 20];

/** Keadaan awal form; F/E bawaan FCL (Repo: MTY), entitas penagih bawaan ISL. */
export const keadaanAwal = (hari) => ({
  sub: "Distribusi", jenisTr: "Impor", customer: "", tgl: hari, noManual: false, noDo: "", pick: [""], drop: [""], barang: [{ nama: "", qty: "", satuan: "" }],
  kont: [{ no: "", seal: "", size: "20", tipe: "DRY", dg: false }], consignee: "", entitas: "ISL", bl: "", aju: "", fe: "FCL", biaya: [], tps: TPS[0], doPel: "", expDo: "", depo: "", info: { po: "", inv: "", desk: "", qty: "", kemasan: "", gw: "" },
  dsJenis: JENIS_DS[0], dsBox: BOX_DS[0], trArmada: "Trailer tronton", sasis: SASIS[0], sasisX: "",
  unit: "vendor", vendor: "", bayar: "cash", rate: "", skema: "pod", dp: 70, driver: "", wa: "", plat: "", urus: false, urusNama: "", urusWa: "",
});

/** Pemisah ribuan otomatis saat mengetik: "4500000" -> "4.500.000". */
export const ribuan = (v) => { const d = String(v ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, ""); return d.replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
export const angka = (v) => Number(String(v ?? "").replace(/\D/g, "")) || 0;

/** Trailer Impor/Ekspor/Repo = tepat 1 pick up dan 1 drop (keputusan 34). */
export const repo = (k) => k.sub === "Trailer" && k.jenisTr === "Repo";
export const satuTitik = (k) => k.sub === "Trailer" && k.jenisTr !== "Domestik";
/** Blind Van tanpa tipe box (keputusan 44). */
export const adaBox = (jenis) => jenis !== "Blind Van";
/** Label armada Distribusi, mis. "CDD Long Wing box". */
export const labelDs = (k) => [k.dsJenis, adaBox(k.dsJenis) ? k.dsBox : ""].filter(Boolean).join(" ");
export const labelTr = (k) => `${k.trArmada} · ${k.sasis === "Lainnya" ? k.sasisX.trim() || "Lainnya" : k.sasis}`;
/** Kategori lama yang dikenal daftar dan laporan (CDE Long/CDD Long dilipat ke induknya; armada lengkap ada di rinci.armada). */
export const kategoriDari = (k) => k.sub === "Trailer" ? "Trailer " + k.jenisTr : /^Grandmax|^Blind Van/.test(k.dsJenis) ? "Grand Max Blind Van" : k.dsJenis.replace(/ (S|L|Long)$/, "");

/** Semua kolom isian kontainer dibersihkan (huruf besar, tanpa spasi/strip) dan diberi tanda valid ISO 6346. */
export const barisKont = (x) => { const no = bersihKontainer(x.no); return { ...x, no, valid: !no || cekIso6346(no) }; };
/** Tempel dari Excel: kolom No. container, Size, Type, BB (pemisah tab, titik koma, koma, atau 2+ spasi). */
export function tempelKontainer(teks) {
  return String(teks || "").split(/\r?\n/).map((l) => l.split(/\t|;|,| {2,}/).map((c) => c.trim())).filter((r) => r[0])
    .map((r) => ({ no: bersihKontainer(r[0]), seal: "", size: /^40\s*oq$/i.test(r[1] || "") ? "40 OQ" : String(r[1]) === "40" ? "40" : "20", tipe: TIPE_KT.includes(String(r[2] || "").toUpperCase()) ? String(r[2]).toUpperCase() : "DRY", dg: /^(y|ya|1|dg|true)/i.test(r[3] || "") }));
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
/** Isian wajib yang masih kosong: [{ f: kunci data-k, baris: judul baris, langkah: 1-3 }], berurutan. */
export function kosong(k) {
  const a = [], tr = k.sub === "Trailer", add = (f, baris, langkah) => a.push({ f, baris, langkah });
  if (!tr && !k.customer.trim()) add("customer", "Customer", 1);
  if (k.noManual && !k.noDo.trim()) add("noDo", "No. DO", 1);
  if (!lokasi(k.pick).length) add("pick.0", "Rute", 1);
  if (!lokasi(k.drop).length) add("drop.0", "Rute", 1);
  if (tr && !kontIsi(k).length) add("kont.0.no", "Kontainer", 2);
  if (tr && !k.customer.trim()) add("customer", "Customer dan dokumen", 2);
  if (tr && !repo(k) && !k.consignee.trim()) add("consignee", "Customer dan dokumen", 2);
  if (tr && k.jenisTr === "Impor" && !k.bl.trim()) add("bl", "Customer dan dokumen", 2);
  if (k.unit === "vendor" && !k.vendor.trim()) add("vendor", "Unit, vendor, dan rate", 3);
  if (k.unit === "vendor" && k.bayar === "cash" && !angka(k.rate)) add("rate", "Unit, vendor, dan rate", 3);
  return a;
}
/** Judul baris yang wajib tapi masih kosong, berurutan seperti pesan "Lengkapi: …". */
export const kurang = (k) => [...new Set(kosong(k).map((x) => x.baris))];
/** Langkah pertama (1-3) sampai batas yang isian wajibnya belum lengkap; 0 bila semua lengkap. */
export const langkahKurang = (k, sampai = 3) => (kosong(k).find((x) => x.langkah <= sampai) || { langkah: 0 }).langkah;

export const jenisBiaya = (k) => (k.sub === "Trailer" ? "trailer" : "distribusi");
/** Daftar kategori kelompok untuk satu lini: tersimpan di kelompok, atau bawaan. */
export const kategoriBiaya = (kel, jenis) => { const d = kel && kel.kategoriBiaya && kel.kategoriBiaya[jenis]; return Array.isArray(d) && d.length ? d : KAT_BIAYA[jenis]; };
/** Daftar baru bila baris biaya memuat nama yang belum ada (maks 40 item, nama maks 40 huruf); null bila tidak ada yang baru. */
export function kategoriBaru(daftar, list) {
  const ada = new Set(daftar.map(nk)), baru = [];
  for (const b of biayaBersih(list)) if (!ada.has(nk(b.kat)) && !baru.some((x) => nk(x) === nk(b.kat))) baru.push(b.kat);
  return baru.length ? [...daftar, ...baru].slice(0, MAKS_JML_KAT) : null;
}
/** Biaya tambahan yang disimpan: nama bebas (maks 40 huruf), tanpa duplikat, nominal > 0, paling banyak 12 baris. */
export const biayaBersih = (l) => { const lihat = new Set(); return (Array.isArray(l) ? l : []).filter((b) => b && typeof b === "object").map((b) => ({ kat: String(b.kat || "").trim().slice(0, MAKS_NAMA_KAT), nom: angka(b.nom) })).filter((b) => b.kat && b.nom > 0 && !lihat.has(nk(b.kat)) && lihat.add(nk(b.kat))).slice(0, MAKS_BIAYA); };
export const totalBiaya = (l) => biayaBersih(l).reduce((a, b) => a + b.nom, 0);
/** Judul kartu lipat: "2 biaya · Rp 400.000". Kosong bila tidak ada. */
export const judulBiaya = (l) => { const n = biayaBersih(l).length; return n ? `${n} biaya · Rp ${ribuan(totalBiaya(l))}` : ""; };

/** Ringkasan nilai tiap baris (teks kosong = belum diisi). Kunci = id baris. */
export function ringkas(k) {
  const tr = k.sub === "Trailer", P = lokasi(k.pick), D = lokasi(k.drop), kt = kontIsi(k), brg = k.barang.filter((b) => b.nama.trim()), nom = angka(k.rate);
  return {
    customer: k.customer.trim(),
    tgl: [k.tgl, k.noManual ? k.noDo.trim() || "" : "No. DO otomatis"].filter(Boolean).join(" · "),
    rute: P.length || D.length ? [P.join(" + "), D.join(" + ")].filter(Boolean).join(" → ") : "",
    barang: brg.length ? `${brg.length} barang` : "",
    kontainer: kt.length ? `${kt.length} kontainer · ${kt.map((x) => x.no).join(", ")}` : "",
    dokumen: tr && (k.customer.trim() || k.consignee.trim()) ? [k.customer.trim(), k.consignee.trim(), k.entitas, k.bl.trim() && "B/L " + k.bl.trim(), k.fe].filter(Boolean).join(" · ") : "",
    biaya: judulBiaya(k.biaya),
    armada: tr ? labelTr(k) : labelDs(k),
    unit: k.unit === "internal" ? "Unit internal" : !k.vendor.trim() ? "" : [k.vendor.trim(), k.bayar === "cash" ? (nom ? "Rp " + ribuan(nom) : "Rate belum diisi") : "TOP", k.bayar === "cash" && nom ? SKEMA[k.skema] : ""].filter(Boolean).join(" · "),
    driver: [k.driver.trim(), k.plat.trim().toUpperCase(), k.wa.trim()].filter(Boolean).join(" · "),
    info: [k.info.po && "PO " + k.info.po, k.info.inv && "Inv " + k.info.inv, k.doPel && "DO " + k.doPel, k.info.desk].filter(Boolean).join(" · "),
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
  const rp = repo(k), ie = tr && k.jenisTr !== "Domestik" && !rp, bt = biayaBersih(k.biaya);
  const inf = isi(Object.fromEntries(Object.entries(k.info).filter(([a]) => !rp || ["po", "inv"].includes(a)).map(([a, v]) => [a, String(v).trim()]))); // Repo: tanpa data barang
  const dropAkhir = D[D.length - 1] || "", tgt = targetTiba(dropAkhir, k.tgl, c.sla), tglTarget = tgt ? tgt.tgl : k.tgl;
  const rinci = isi({
    form: 2, jenis, sub: tr ? "besar" : "kecil", noDo: no, noDoOto: c.noDoOto, noDoRiwayat: c.riwayat, tglKirim: k.tgl, titik,
    asal: P[0], tujuan: D[0], tujuanLain: tr && k.jenisTr === "Domestik" ? D.slice(1, MAKS_TUJUAN) : [], jenisArmada: tr ? undefined : kategori,
    armada: tr ? k.trArmada : isi({ jenis: k.dsJenis, box: adaBox(k.dsJenis) ? k.dsBox : "" }), bak: tr ? undefined : adaBox(k.dsJenis) ? k.dsBox : "", sasis: tr ? (k.sasis === "Lainnya" ? k.sasisX.trim() || "Lainnya" : k.sasis) : undefined,
    barang: tr ? [] : brg, fe: tr ? k.fe : undefined, entitas: tr ? k.entitas : undefined, aju: ie ? k.aju.trim() : "", kontainerList: tr ? kt : [], kontainer: tr && kt[0] ? kt[0].no : undefined, ukuran: tr && kt[0] ? kt[0].size : undefined,
    bl: tr && !rp ? k.bl.trim() : "", tps: tr && !rp ? k.tps : "", consignee: tr ? k.consignee.trim() : "", doPelayaran: tr ? k.doPel.trim() : "", expDo: tr ? k.expDo : "", depo: tr ? k.depo.trim() : "", info: tr && Object.keys(inf).length ? inf : undefined, biayaTambahan: bt,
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
  if (!((baru.rinci || {}).biayaTambahan || []).length && (((lama || {}).rinci || {}).biayaTambahan || []).length) o["rinci.biayaTambahan"] = []; // isi() membuang [], tetapi hapus semua biaya harus tertulis
  return o;
}
