// Impor/ekspor Excel Master Uang Jalan. Rencana (buatRencana) murni dan diuji di tests/unit/uang-jalan-impor.test.mjs; baca/tulis file memakai window.XLSX.
// Satu sheet "Uang Jalan": kolom wajib Pick up, Tujuan, Armada, Uang jalan (atau minimal satu rincian). Rincian opsional: Jarak, Driver, BBM/Solar, Tol, Mel, TKBM, Checker, Helper, Asuransi, Insentif.
// Aturan: Uang jalan terisi = angka resmi (rincian hanya keterangan, selisih diberi peringatan); kosong = rincian dijumlah. Hasil impor bersumber "impor" (tidak ikut hitung ulang otomatis).
import { slug } from "./kunci.js";
import { ARMADA, ARMADA_BARU, OPSIONAL, armadaDari, angkaRp, desimal, hitung, rasioAwal, kunciUJ, namaRute, normKode, pecahRute, TAMBAHAN_IMPOR, jenisDari, namaTambahan } from "./uang-jalan-hitung.js";

export const KOLOM = ["Pick up", "Tujuan", "Armada", "Uang jalan", "Jarak PP (km)", "Driver", "BBM / Solar", "Tol", "Mel", "TKBM", "Checker", "Helper", "Asuransi", "Insentif driver", "Catatan"];
const ALIAS = { pickup: ["pick up", "pickup", "asal", "dari"], tujuan: ["tujuan", "tujuan akhir", "drop"], armada: ["armada", "jenis armada", "kendaraan", "unit"], total: ["uang jalan", "total", "total uang jalan", "nominal"],
  jarak: ["jarak pp (km)", "jarak pp", "jarak (km)", "jarak"], driver: ["driver", "status driver"], bbm: ["bbm / solar", "bbm/solar", "bbm", "solar"], tol: ["tol"], mel: ["mel", "biaya mel", "retribusi"], tkbm: ["tkbm"], checker: ["checker"],
  helper: ["helper"], asuransi: ["asuransi"], insentif: ["insentif driver", "insentif"], catatan: ["catatan", "keterangan"] };
const NAMA_KOLOM = {}; Object.entries(ALIAS).forEach(([k, l]) => l.forEach((a) => { NAMA_KOLOM[a] = k; }));
const ALT_ARMADA = { grand_max: "bv", grandmax: "bv", gm_blind_van: "bv", blind_van: "bv", cde: "cde", cdd: "cdd", cde_std: "cde", cdd_std: "cdd", "20ft": "t20", "40ft": "t40", trailer_20: "t20", trailer_40: "t40", trailer20: "t20", trailer40: "t40", trailer_40ft: "t40", trailer_20ft: "t20", engkel: "te", trailer_engkel: "te", trailer_tronton: "tt" };

export function cariArmada(t) {
  const s = slug(t);
  return ARMADA.find((a) => [a.k, a.nama, a.pendek].some((x) => slug(x) === s)) || armadaDari(ALT_ARMADA[s]) || null;
}
// Ubah baris hasil sheet_to_json (kunci = judul kolom apa adanya) menjadi kunci baku; kolom tak dikenal diabaikan.
export function petakanKolom(objs) {
  return objs.map((r) => { const o = {}; Object.entries(r).forEach(([k, v]) => { const n = NAMA_KOLOM[String(k).trim().toLowerCase().replace(/\s+/g, " ")]; if (n) o[n] = typeof v === "string" ? v.trim() : v; }); return o; });
}
// Angka Rupiah dari sel: angka, "200.000", "Rp 200.000". Kosong = 0 (tidak diisi). Huruf atau negatif = tidak valid.
const nominal = (v) => {
  if (v === "" || v === undefined || v === null) return { ok: true, v: 0, ada: false };
  if (typeof v === "number") return isFinite(v) && v >= 0 ? { ok: true, v: Math.round(v), ada: v > 0 } : { ok: false };
  const t = String(v).trim(); if (!/^(rp\.?\s*)?[\d.,\s]+$/i.test(t)) return { ok: false };
  const n = angkaRp(t); return { ok: true, v: n, ada: n > 0 };
};
const kmVal = (v) => { if (v === "" || v === undefined || v === null) return { ok: true, v: 0 }; if (typeof v === "number") return v >= 0 ? { ok: true, v } : { ok: false }; return /^[\d.,\s]+(km)?$/i.test(String(v).trim()) ? { ok: true, v: desimal(v) } : { ok: false }; };
const kosong = (b) => Object.values(b).every((v) => v === "" || v === undefined || v === null);

const FIELD = [["Uang jalan", (d) => d.total, "rp"], ["Jarak PP", (d) => d.jarak, "km"], ["Driver", (d) => (d.digaji ? "Digaji" : "Tidak digaji")], ["BBM", (d) => d.bbm, "rp"], ["Tol", (d) => d.tol, "rp"], ["Mel", (d) => d.mel, "rp"],
  ...OPSIONAL.map((c) => [c.n, (d) => (d.opsi || {})[c.k] || 0, "rp"]), ["Catatan", (d) => d.catatan || ""]];
const tampilNilai = (v, jenis) => (jenis === "rp" ? (v ? "Rp" + Math.round(v).toLocaleString("id-ID") : "–") : jenis === "km" ? (v ? v + " km" : "–") : v === "" ? "–" : String(v));
// Nilai tampil lama dari baris master (rincian dihitung ulang dari isinya).
const dasarLama = (r) => { const h = hitung({ ...r, opsi: r.opsi, manual: r.manual }); return { total: r.total, jarak: r.jarak || 0, digaji: r.digaji !== false, bbm: r.rincian === false ? 0 : h.bbm, tol: r.rincian === false ? 0 : angkaRp(r.tol), mel: r.rincian === false ? 0 : angkaRp(r.mel), opsi: r.rincian === false ? {} : r.opsi || {}, catatan: r.catatan || "" }; };

/* barisExcel: hasil petakanKolom. ref: { master: Map(kunci -> baris master), peng: {solar, rasio} }.
   Status: baru | ubah | sama | kembar (rute+armada muncul lagi di file) | error. data = baris master yang akan disimpan (untuk baru/ubah). */
export function buatRencana(barisExcel, ref) {
  const hasil = [], dilihat = new Set(), peng = ref.peng || {};
  barisExcel.forEach((b, i) => {
    if (kosong(b)) return;
    const no = i + 2, r = { no, status: "error", kunci: "", ringkas: "", alasan: "", peringatan: "", perubahan: [], data: null, lama: null }, salah = (m) => { r.alasan = m; hasil.push(r); };
    const pickup = String(b.pickup ?? "").trim(), tujuan = String(b.tujuan ?? "").trim(), a = b.armada ? cariArmada(b.armada) : null;
    r.ringkas = [pickup && tujuan ? namaRute(pickup, tujuan) : pickup || tujuan, a ? a.nama : String(b.armada ?? "")].filter(Boolean).join(" · ");
    if (!pickup || !tujuan) return salah("Pick up dan Tujuan wajib diisi.");
    if (!b.armada) return salah("Armada wajib diisi.");
    if (!a) return salah(`Armada "${b.armada}" tidak dikenal. Pakai: ${ARMADA.filter((x) => !x.lama).map((x) => x.nama).join(", ")}.`);
    const k = kunciUJ(pickup, tujuan, a.k); r.kunci = k;
    for (const [kolom, nilai] of [["Uang jalan", b.total], ["BBM / Solar", b.bbm], ["Tol", b.tol], ["Mel", b.mel], ...OPSIONAL.map((c) => [c.n, b[c.k]])]) if (!nominal(nilai).ok) return salah(`Kolom ${kolom}: "${nilai}" bukan angka Rupiah yang valid (tanpa huruf, tidak negatif).`);
    const jr = kmVal(b.jarak); if (!jr.ok) return salah(`Kolom Jarak PP: "${b.jarak}" bukan angka kilometer yang valid.`);
    const n = (v) => nominal(v).v, lama = ref.master.get(k) || null, opsi = Object.fromEntries(OPSIONAL.map((c) => [c.k, n(b[c.k])]));
    let digaji = lama ? lama.digaji !== false : true;
    const drv = String(b.driver ?? "").trim().toLowerCase();
    if (drv) { if (/^(tidak|non|bukan|borongan|mitra)/.test(drv)) digaji = false; else if (/^(digaji|gaji|ya|internal)/.test(drv)) digaji = true; else return salah(`Kolom Driver: "${b.driver}" tidak dikenal. Isi "Digaji" atau "Tidak digaji".`); }
    else if (opsi.insentif > 0) digaji = false; // insentif terisi tanpa keterangan driver = driver tidak digaji
    if (digaji && opsi.insentif > 0) return salah("Insentif hanya untuk driver tidak digaji (kolom Driver diisi Digaji).");
    const bbmNom = n(b.bbm), jarak = jr.v || (lama ? lama.jarak || 0 : 0), total = n(b.total);
    const adaRincian = bbmNom > 0 || n(b.tol) > 0 || n(b.mel) > 0 || Object.values(opsi).some((v) => v > 0) || (total === 0 && jarak > 0 && jr.v > 0);
    const rasio = (lama && lama.rasio) || rasioAwal(a.k, peng), solar = peng.solar || (lama && lama.solar) || 0;
    const h = hitung({ jarak, rasio, solar, bbmNominal: bbmNom, tol: n(b.tol), mel: n(b.mel), digaji, opsi, bulat: 0 });
    if (!total && !(adaRincian && h.subtotal > 0)) return salah("Isi kolom Uang jalan, atau minimal satu rincian (BBM, Tol, Mel, TKBM, dst.).");
    const manual = total || h.subtotal;
    if (total && adaRincian && h.subtotal > 0 && h.subtotal !== total) r.peringatan = `Rincian berjumlah Rp${h.subtotal.toLocaleString("id-ID")}, berbeda Rp${Math.abs(total - h.subtotal).toLocaleString("id-ID")} dari Uang jalan. Uang jalan yang dipakai.`;
    r.data = { pickup, tujuan, rute: namaRute(pickup, tujuan), armada: a.k, armadaNama: a.nama, grup: a.grup, digaji, jarak, rasio, solar, bbmNominal: bbmNom, tol: n(b.tol), mel: n(b.mel), opsi, lain: (lama && lama.lain) || [], bulat: 0, manual, bbm: adaRincian ? h.bbm : 0,
      subtotal: adaRincian ? h.subtotal : 0, pembulatan: 0, total: manual, sumber: "impor", rincian: adaRincian, catatan: String(b.catatan ?? "").trim() || (lama && lama.catatan) || "" };
    if (dilihat.has(k)) { r.status = "kembar"; r.alasan = "Rute dan armada ini muncul lebih dari sekali di file; baris pertama yang dipakai."; return hasil.push(r); }
    dilihat.add(k);
    if (!lama) { r.status = "baru"; return hasil.push(r); }
    const L = dasarLama(lama), B = dasarLama(r.data);
    r.lama = lama; r.perubahan = FIELD.map(([label, f, j]) => ({ label, lama: tampilNilai(f(L), j), baru: tampilNilai(f(B), j), beda: f(L) !== f(B) })).filter((x) => x.beda);
    r.status = r.perubahan.length ? "ubah" : "sama"; hasil.push(r);
  });
  return hasil;
}

// ---------- berkas Excel (window.XLSX) ----------
const xlsx = () => { if (!window.XLSX) throw new Error("Pustaka Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman."); return window.XLSX; };
export async function bacaFile(file) {
  const X = xlsx(), wb = X.read(await file.arrayBuffer(), { type: "array" }), nama = wb.SheetNames.includes("Uang Jalan") ? "Uang Jalan" : wb.SheetNames[0];
  const objs = X.utils.sheet_to_json(wb.Sheets[nama], { defval: "", raw: true });
  return objs.some((r) => Object.keys(r).some((k) => /^(kode project|rute)$/i.test(k.trim()))) ? petakanRute(objs) : petakanKolom(objs); // bentuk baru (satu baris per rute) dikenali dari judul kolom
}
const LEBAR = [18, 18, 22, 14, 13, 14, 13, 11, 11, 11, 11, 11, 11, 14, 28];
function simpanBuku(sheetData, namaFile) {
  const X = xlsx(), ws = X.utils.json_to_sheet(sheetData, { header: KOLOM }), wb = X.utils.book_new();
  ws["!cols"] = LEBAR.map((wch) => ({ wch }));
  const petunjuk = X.utils.aoa_to_sheet([
    ["Cara memakai file ini"],
    ["1. Isi sheet 'Uang Jalan'. Satu baris = satu rute + satu armada. Wajib: Pick up, Tujuan, Armada, dan Uang jalan (atau minimal satu rincian)."],
    ["2. Cukup isi Uang jalan untuk nominal langsung (mis. A → B, CDD Standar, 200000), tanpa rincian."],
    ["3. Bila ada rincian, isi kolom BBM / Solar, Tol, Mel, TKBM, Checker, Helper, Asuransi, Insentif driver (Rupiah). Kosong = tidak dipakai."],
    ["4. Uang jalan terisi = angka resmi. Uang jalan kosong = rincian dijumlahkan. Bila keduanya terisi tapi berbeda, pratinjau memberi peringatan dan Uang jalan yang dipakai."],
    ["5. BBM / Solar kosong tetapi Jarak PP (km) terisi: BBM dihitung sistem dari rasio armada x harga solar."],
    ["6. Driver: kosongkan atau 'Digaji' untuk driver digaji; 'Tidak digaji' bila ada Insentif driver. Insentif tidak berlaku untuk driver digaji."],
    ["7. Rute + armada yang sudah ada akan ditawarkan sebagai Ubah (angka lama dan baru terlihat di pratinjau); baris master yang tidak ada di file tidak disentuh. Hasil impor ditandai sumber 'Impor' dan tidak ikut hitung ulang otomatis."],
    [],
    ["Contoh isi"], ["Pick up", "Tujuan", "Armada", "Uang jalan", "BBM / Solar", "Tol", "Mel", "Helper"],
    ["Cikarang", "Subang", "CDD Standar", 200000], ["Jakarta", "Cikarang", "Fuso", "", 204000, 135000, 75000, 100000],
    [],
    ["Armada yang dikenal"], ...ARMADA.filter((a) => !a.lama).map((a) => [a.nama]),
  ]);
  X.utils.book_append_sheet(wb, ws, "Uang Jalan"); X.utils.book_append_sheet(wb, petunjuk, "Petunjuk"); X.writeFile(wb, namaFile);
}
export const unduhTemplate = (namaFile) => simpanBuku([], namaFile);
export function eksporData(rows, namaFile) {
  simpanBuku(rows.map((r) => {
    const h = hitung({ ...r, opsi: r.opsi, manual: r.manual }), rin = r.rincian !== false, o = r.opsi || {}, v = (x) => (rin && x ? x : "");
    return { "Pick up": r.pickup, Tujuan: r.tujuan, Armada: r.armadaNama, "Uang jalan": r.total, "Jarak PP (km)": r.jarak || "", Driver: r.digaji === false ? "Tidak digaji" : "Digaji", "BBM / Solar": v(h.bbm), Tol: v(angkaRp(r.tol)), Mel: v(angkaRp(r.mel)),
      TKBM: v(o.tkbm), Checker: v(o.checker), Helper: v(o.helper), Asuransi: v(o.asuransi), "Insentif driver": v(o.insentif), Catatan: r.catatan || "" };
  }), namaFile);
}

// ---------- template baru: satu baris per rute, kolom unit berisi total uang jalan ----------
export const KOLOM_RUTE = ["Kode project", "Rute", "Jarak PP (km)", "Jenis tarif", "TKBM (Ya/Tidak)", "Asuransi (Ya/Tidak)", "Insentif driver (Ya/Tidak)", ...ARMADA_BARU.map((a) => (a.k === "bv" ? "Blind Van" : a.nama)), "Keterangan"];
const ALIAS_RUTE = { "kode project": "kode", kode: "kode", rute: "rute", "jarak pp (km)": "jarak", "jarak pp": "jarak", "jenis tarif": "jenis", jenis: "jenis", "tkbm (ya/tidak)": "tkbm", tkbm: "tkbm", "asuransi (ya/tidak)": "asuransi", asuransi: "asuransi", "insentif driver (ya/tidak)": "insentif", "insentif driver": "insentif", insentif: "insentif", keterangan: "catatan", catatan: "catatan" };
export function petakanRute(objs) {
  return objs.map((r) => { const o = { __rute: true, unit: {} }; Object.entries(r).forEach(([k, v]) => { const n = ALIAS_RUTE[String(k).trim().toLowerCase().replace(/\s+/g, " ")], val = typeof v === "string" ? v.trim() : v; if (n) o[n] = val; else { const a = cariArmada(k); if (a && !a.lama) o.unit[a.k] = val; } }); return o; });
}
const yaTidak = (v) => { const t = String(v ?? "").trim().toLowerCase(); if (!t || /^(tidak|t|no|n|0|false|-)$/.test(t)) return { ok: true, v: false }; return /^(ya|y|yes|1|true|x|v)$/.test(t) ? { ok: true, v: true } : { ok: false }; };
const FIELD_RUTE = [["Uang jalan", (d) => d.total, "rp"], ["Jenis tarif", (d) => (d.jenis === "murni" ? "Murni" : "Additional")], ["Komponen additional", (d) => namaTambahan(d).join(", ")], ["Jarak PP", (d) => d.jarak, "km"], ["Keterangan", (d) => d.catatan || ""]];
/* barisExcel: hasil petakanRute. Satu baris Excel menjadi beberapa baris master (satu per unit terisi). Status sama seperti buatRencana. */
export function buatRencanaRute(barisExcel, ref) {
  const hasil = [], dilihat = new Set(), peng = ref.peng || {};
  barisExcel.forEach((b, i) => {
    if (kosong({ ...b, unit: "", __rute: "" }) && Object.values(b.unit || {}).every((v) => v === "" || v === undefined)) return;
    const no = i + 2, kode = normKode(b.kode), p = pecahRute(b.rute), rute = p.pickup && p.tujuan ? namaRute(p.pickup, p.tujuan) : String(b.rute ?? "").trim();
    const gagal = (m) => hasil.push({ no, status: "error", kunci: "", ringkas: [kode, rute].filter(Boolean).join(" · "), alasan: m, peringatan: "", perubahan: [], data: null, lama: null });
    if (!kode) return gagal("Kode project wajib diisi (mis. PRJ-IND01).");
    if (!p.pickup || !p.tujuan) return gagal('Rute wajib diisi dengan format "Pick up → Tujuan" (mis. Cikarang → Subang).');
    const jr = kmVal(b.jarak); if (!jr.ok) return gagal(`Jarak PP: "${b.jarak}" bukan angka kilometer yang valid.`);
    const jt = String(b.jenis ?? "").trim().toLowerCase(), flags = {};
    if (jt && !/^(murni|additional|adisional|tambahan)$/.test(jt)) return gagal(`Jenis tarif: "${b.jenis}" tidak dikenal. Isi Murni atau Additional.`);
    for (const [k, n] of TAMBAHAN_IMPOR) { const y = yaTidak(b[k]); if (!y.ok) return gagal(`${n}: "${b[k]}" tidak valid. Isi Ya atau Tidak.`); flags[k] = y.v; }
    const unit = [];
    for (const [k, v] of Object.entries(b.unit || {})) { const nm = nominal(v), a = armadaDari(k); if (!nm.ok) return gagal(`${a.nama}: "${v}" bukan nominal yang valid (angka tanpa huruf, tidak negatif).`); if (nm.ada) unit.push([a, nm.v]); }
    if (!unit.length) return gagal("Isi minimal satu unit (Blind Van, CDE, CDD, Fuso, Tronton, Trailer) dengan nominal uang jalan.");
    const murni = jt === "murni" || (!jt && !Object.values(flags).some(Boolean)), peringatan = murni && Object.values(flags).some(Boolean) ? "Jenis Murni: penanda TKBM/Asuransi/Insentif diabaikan." : "";
    unit.forEach(([a, total]) => {
      const k = kunciUJ(p.pickup, p.tujuan, a.k, kode), lama = ref.master.get(k) || null, tambahan = murni ? { tkbm: false, asuransi: false, insentif: false } : flags;
      const r = { no, status: "baru", kunci: k, ringkas: `${kode} · ${rute} · ${a.nama}`, alasan: "", peringatan, perubahan: [], lama,
        data: { kodeProject: kode, kontainer: "", pickup: p.pickup, tujuan: p.tujuan, rute, armada: a.k, armadaNama: a.nama, grup: a.grup, jenis: murni ? "murni" : "additional", tambahan, digaji: !tambahan.insentif, jarak: jr.v || (lama && lama.jarak) || 0, rasio: (lama && lama.rasio) || rasioAwal(a.k, peng), solar: peng.solar || (lama && lama.solar) || 0,
          bbmNominal: 0, tol: 0, mel: 0, opsi: { tkbm: 0, checker: 0, helper: 0, asuransi: 0, insentif: 0 }, lain: [], bulat: 0, manual: total, bbm: 0, subtotal: 0, pembulatan: 0, total, sumber: "impor", rincian: false, catatan: String(b.catatan ?? "").trim() } };
      if (dilihat.has(k)) { r.status = "kembar"; r.alasan = "Kode project, rute, dan armada ini muncul lebih dari sekali di file; baris pertama yang dipakai."; return hasil.push(r); }
      dilihat.add(k);
      if (lama) { const L = { ...lama, jenis: jenisDari(lama) }; r.perubahan = FIELD_RUTE.map(([label, f, j]) => ({ label, lama: tampilNilai(f(L), j), baru: tampilNilai(f(r.data), j), beda: f(L) !== f(r.data) })).filter((x) => x.beda); r.status = r.perubahan.length ? "ubah" : "sama"; }
      hasil.push(r);
    });
  });
  return hasil;
}
export const buatRencanaAuto = (baris, ref) => (baris.length && baris[0].__rute ? buatRencanaRute(baris, ref) : buatRencana(baris, ref));

export function unduhTemplateRute(namaFile) {
  const X = xlsx(), contoh = [
    { "Kode project": "PRJ-IND01", Rute: "Cikarang → Tg. Priok", "Jarak PP (km)": 120, "Jenis tarif": "Murni", "CDD Standar": 798000, Fuso: 950000, Keterangan: "Contoh rute murni" },
    { "Kode project": "PRJ-SMG02", Rute: "Cikarang → Semarang", "Jarak PP (km)": 980, "Jenis tarif": "Additional", "TKBM (Ya/Tidak)": "Ya", "Asuransi (Ya/Tidak)": "Ya", "Insentif driver (Ya/Tidak)": "Tidak", "Trailer Engkel": 4500000, "Trailer Tronton": 5200000, Keterangan: "Contoh dengan komponen additional" }];
  const ws = X.utils.json_to_sheet(contoh, { header: KOLOM_RUTE }), wb = X.utils.book_new();
  ws["!cols"] = KOLOM_RUTE.map((k, i) => ({ wch: i === 1 ? 26 : i === KOLOM_RUTE.length - 1 ? 30 : Math.max(12, k.length + 2) })); ws["!freeze"] = { xSplit: 0, ySplit: 1 };
  const petunjuk = X.utils.aoa_to_sheet([["Cara memakai template"], ["1. Satu baris = satu rute. Kolom unit (Blind Van … Trailer Tronton) berisi uang jalan total per trip; kosongkan unit yang tidak dipakai."], ["2. Kode project dan Rute wajib. Rute ditulis \"Pick up → Tujuan\" (boleh juga A - B atau A ke B)."],
    ["3. Jenis tarif: Murni (hanya BBM, tol, mel) atau Additional (ditambah TKBM, asuransi, insentif driver, dst.). Penanda Ya/Tidak hanya dipakai untuk Additional."], ["4. Satu baris Excel menjadi beberapa baris master, satu per unit yang terisi."], ["5. Rincian angka per komponen tidak ada di file ini; baris hasil impor bertanda Impor dan bisa dirinci lewat Kalkulator."], ["6. Rute + unit + kode project yang sudah ada tampil sebagai Ubah di pratinjau; file tidak dipakai untuk menghapus."]]);
  petunjuk["!cols"] = [{ wch: 110 }]; X.utils.book_append_sheet(wb, ws, "Uang Jalan"); X.utils.book_append_sheet(wb, petunjuk, "Petunjuk"); X.writeFile(wb, namaFile);
}

// Ekspor = bentuk template baru (satu baris per rute, kolom per armada) supaya hasilnya bisa diimpor ulang. Beda jenis/penanda/keterangan = baris Excel terpisah.
export function eksporMatriks(rows, namaFile) {
  const X = xlsx(), grup = new Map(), nama = (a) => (a.k === "bv" ? "Blind Van" : a.nama);
  rows.forEach((r) => {
    const jenis = jenisDari(r), tb = jenis === "murni" ? [] : namaTambahan(r), yt = (n) => (tb.includes(n) ? "Ya" : "Tidak");
    const kode = normKode(r.kodeProject) || "UMUM", kunci = [kode, r.rute, jenis, TAMBAHAN_IMPOR.map(([, n]) => yt(n)).join(), r.catatan || ""].join("|");
    if (!grup.has(kunci)) grup.set(kunci, { "Kode project": kode, Rute: r.rute, "Jarak PP (km)": r.jarak || "", "Jenis tarif": jenis === "murni" ? "Murni" : "Additional", "TKBM (Ya/Tidak)": yt("TKBM"), "Asuransi (Ya/Tidak)": yt("Asuransi"), "Insentif driver (Ya/Tidak)": yt("Insentif driver"), Keterangan: r.catatan || "" });
    const g = grup.get(kunci), a = armadaDari(r.armada); if (a) g[nama(a)] = r.total; if (!g["Jarak PP (km)"] && r.jarak) g["Jarak PP (km)"] = r.jarak;
  });
  const ws = X.utils.json_to_sheet([...grup.values()], { header: KOLOM_RUTE }), wb = X.utils.book_new();
  ws["!cols"] = KOLOM_RUTE.map((k, i) => ({ wch: i === 1 ? 26 : i === KOLOM_RUTE.length - 1 ? 30 : Math.max(12, k.length + 2) })); ws["!freeze"] = { xSplit: 0, ySplit: 1 };
  X.utils.book_append_sheet(wb, ws, "Uang Jalan"); X.writeFile(wb, namaFile);
}
