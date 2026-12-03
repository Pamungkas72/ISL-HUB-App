// Hitungan Master Uang Jalan (tab di Master Rate). Murni, tanpa DOM/Firebase; diuji di tests/unit/uang-jalan-master.test.mjs.
// BBM = (jarak PP / rasio) x solar. Total = BBM + tol + mel + opsional aktif + komponen lain, lalu dibulatkan (atau angka manual).
import { slug } from "./kunci.js";

export const SOLAR_AWAL = 6800, BULAT_AWAL = 1000;
// rasio = km per liter (bawaan, bisa diubah di Pengaturan tab). Long dan Trailer: perkiraan awal, koreksi lewat Pengaturan.
export const ARMADA = [
  { k: "bv", nama: "Grand Max Blind Van", pendek: "Blind Van", grup: "Mobil kecil", rasio: 10 },
  { k: "cde", nama: "CDE Standar", pendek: "CDE Std", grup: "Mobil kecil", rasio: 7 },
  { k: "cdel", nama: "CDE Long", pendek: "CDE Long", grup: "Mobil kecil", rasio: 6 },
  { k: "cdd", nama: "CDD Standar", pendek: "CDD Std", grup: "Mobil kecil", rasio: 5 },
  { k: "cddl", nama: "CDD Long", pendek: "CDD Long", grup: "Mobil kecil", rasio: 4.5 },
  { k: "fu", nama: "Fuso", pendek: "Fuso", grup: "Mobil kecil", rasio: 4 },
  { k: "tr", nama: "Tronton", pendek: "Tronton", grup: "Mobil kecil", rasio: 3 },
  { k: "te", nama: "Trailer Engkel", pendek: "Trl Engkel", grup: "Mobil besar", rasio: 3 },
  { k: "tt", nama: "Trailer Tronton", pendek: "Trl Tronton", grup: "Mobil besar", rasio: 2.5 },
  // lama: tetap dikenali agar data lama terbaca, tidak muncul sebagai pilihan baru
  { k: "t20", nama: "Trailer 20ft (lama)", pendek: "Trailer 20", grup: "Lama", rasio: 3, lama: true },
  { k: "t40", nama: "Trailer 40ft (lama)", pendek: "Trailer 40", grup: "Lama", rasio: 2.5, lama: true },
];
export const GRUP_BARU = ["Mobil kecil", "Mobil besar"];
export const ARMADA_BARU = ARMADA.filter((a) => !a.lama);
// Ukuran kontainer: isian opsional, hanya untuk armada trailer (kepala truk).
export const KONTAINER = [{ k: "", n: "Tanpa kontainer" }, { k: "20", n: "20ft" }, { k: "40", n: "40ft" }, { k: "2x20", n: "2×20ft" }];
export const adaTrailer = (k) => { const a = ARMADA.find((x) => x.k === k); return !!a && a.grup !== "Mobil kecil"; };
export const namaKontainer = (k) => (KONTAINER.find((x) => x.k === k) || KONTAINER[0]).n;
// Komponen opsional: nominal 0 = tidak dipakai. Insentif hanya berlaku untuk driver tidak digaji.
export const OPSIONAL = [
  { k: "tkbm", n: "TKBM", ket: "Tenaga kerja bongkar muat" },
  { k: "checker", n: "Checker", ket: "" },
  { k: "helper", n: "Helper", ket: "Kru tambahan di truk" },
  { k: "asuransi", n: "Asuransi", ket: "Nominal per trip" },
  { k: "insentif", n: "Insentif driver", ket: "Hanya driver tidak digaji, per trip" },
];

export const armadaDari = (k) => ARMADA.find((a) => a.k === k) || null;
export const rp = (n) => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
export const angkaRp = (v) => { const n = parseInt(String(v ?? "").replace(/[^0-9]/g, ""), 10); return isFinite(n) ? n : 0; }; // titik ribuan diabaikan
export const desimal = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".").replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
export const rasioAwal = (k, peng) => desimal((peng && peng.rasio && peng.rasio[k]) || (armadaDari(k) || {}).rasio || 0);

// Kode project: huruf besar; kosong = "UMUM" (baris lama tanpa kode).
export const normKode = (v) => String(v ?? "").trim().toUpperCase().replace(/\s+/g, "-");
export const kodeTampil = (v) => normKode(v) || "UMUM";
// Kunci baris master: rute x armada x kode project. UMUM/kosong tanpa akhiran, jadi kunci lama tetap sama.
export const kunciUJ = (pickup, tujuan, armada, kode = "") => `${slug(pickup)}__${slug(tujuan)}__${slug(armada)}${kodeTampil(kode) === "UMUM" ? "" : "__" + slug(kodeTampil(kode))}`;
export const namaRute = (pickup, tujuan) => `${String(pickup).trim()} → ${String(tujuan).trim()}`;

// Jenis tarif: "murni" (BBM+tol+mel) atau "additional" (+ TKBM/asuransi/insentif/helper/checker/kolom tambahan). Baris lama tanpa jenis dihitung dari isinya.
export const JENIS = [{ k: "murni", n: "Murni" }, { k: "additional", n: "Additional" }];
export const TAMBAHAN_IMPOR = [["tkbm", "TKBM"], ["asuransi", "Asuransi"], ["insentif", "Insentif driver"]];
export const namaTambahan = (r) => (r.rincian === false ? TAMBAHAN_IMPOR.filter(([k]) => (r.tambahan || {})[k]).map(([, n]) => n)
  : [...OPSIONAL.filter((c) => angkaRp((r.opsi || {})[c.k]) > 0 && !(c.k === "insentif" && r.digaji !== false)).map((c) => c.n), ...(r.lain || []).filter((c) => c.nama && angkaRp(c.v) > 0).map((c) => c.nama)]);
export const jenisDari = (r) => r.jenis || (namaTambahan(r).length ? "additional" : "murni");
/* i: { jarak, rasio, solar, bbmNominal, tol, mel, digaji, opsi:{tkbm,checker,helper,asuransi,insentif}, lain:[{nama,v}], bulat, manual }
   Keluaran: baris rincian (untuk slip/pratinjau), subtotal, pembulatan, total, dan penanda manual. */
export function hitung(i) {
  const jarak = desimal(i.jarak), rasio = desimal(i.rasio), solar = angkaRp(i.solar), nom = angkaRp(i.bbmNominal); // bbmNominal (dari impor Excel) menggantikan BBM hitungan
  const liter = nom > 0 ? 0 : jarak > 0 && rasio > 0 ? jarak / rasio : 0, bbm = nom > 0 ? nom : Math.round(liter * solar);
  const o = i.opsi || {}, baris = [{ k: "bbm", n: "BBM", v: bbm, liter }, { k: "tol", n: "Tol", v: angkaRp(i.tol) }, { k: "mel", n: "Biaya mel", v: angkaRp(i.mel) }];
  const murni = i.jenis === "murni"; // murni = hanya BBM, tol, mel; komponen additional dipaksa 0
  OPSIONAL.forEach((c) => { if (murni || (c.k === "insentif" && i.digaji)) return; const v = angkaRp(o[c.k]); if (v > 0) baris.push({ k: c.k, n: c.n, v }); });
  (murni ? [] : i.lain || []).forEach((c) => { const v = angkaRp(c.v); if (c && c.nama && v > 0) baris.push({ k: "x:" + c.nama, n: c.nama, v }); });
  const subtotal = baris.reduce((a, b) => a + b.v, 0), step = angkaRp(i.bulat), bulatTotal = step > 0 ? Math.round(subtotal / step) * step : subtotal, manual = angkaRp(i.manual);
  return { liter, bbm, baris, subtotal, pembulatan: bulatTotal - subtotal, hitungTotal: bulatTotal, total: manual > 0 ? manual : bulatTotal, manual: manual > 0 };
}

// Ringkas satu baris master untuk daftar: "BBM 285.600 · Tol 135.000 · Mel 50.000 · Helper, Asuransi".
export function rincianSingkat(h) {
  const f = (n) => Math.round(n).toLocaleString("id-ID"), b = (k) => (h.baris.find((x) => x.k === k) || { v: 0 }).v, lain = h.baris.filter((x) => !["bbm", "tol", "mel"].includes(x.k)).map((x) => x.n);
  return `BBM ${f(b("bbm"))} · Tol ${f(b("tol"))} · Mel ${f(b("mel"))}${lain.length ? " · " + lain.join(", ") : ""}`;
}

// ---------- jarak & tol otomatis (Google Routes): golongan tol per armada, faktor per golongan, polyline ----------
// Golongan bawaan; faktor = pengali tarif Gol I. Keduanya bisa diubah di Pengaturan Uang Jalan (uj_pengaturan: golongan, faktorGol).
export const GOL_AWAL = { bv: 1, cde: 1, cdel: 1, cdd: 2, cddl: 2, fu: 2, tr: 3, te: 3, tt: 3, t20: 3, t40: 3 };
export const FAKTOR_GOL_AWAL = { 1: 1, 2: 1.5, 3: 1.5, 4: 2, 5: 2 };
export const golArmada = (k, peng) => Math.min(5, Math.max(1, parseInt((peng && peng.golongan && peng.golongan[k]) || GOL_AWAL[k] || 1, 10) || 1));
export const faktorGol = (g, peng) => desimal(peng && peng.faktorGol && peng.faktorGol[g]) || FAKTOR_GOL_AWAL[g] || 1;
// Tol PP = tarif Gol I sekali jalan x faktor golongan armada x 2; null bila Google tidak memberi tarif.
export const tolDipakai = (tolGol1, armada, peng) => (tolGol1 === null || tolGol1 === undefined || !isFinite(tolGol1) ? null : Math.round(tolGol1 * faktorGol(golArmada(armada, peng), peng) * 2));
export const jarakPP = (kmSekali) => Math.round(2 * (Number(kmSekali) || 0));
export const durasiTeks = (menit) => { const m = Math.round(menit || 0), j = Math.floor(m / 60); return j ? `${j} j ${m % 60} m` : `${m} m`; };
// Decode encoded polyline Google (presisi 1e5) menjadi [[lat, lng], ...].
export function decodePolyline(t) {
  const s = String(t || ""), out = []; let i = 0, lat = 0, lng = 0;
  const baca = () => { let h = 0, g = 0, b; do { b = s.charCodeAt(i++) - 63; h |= (b & 31) << g; g += 5; } while (b >= 32); return h & 1 ? ~(h >> 1) : h >> 1; };
  while (i < s.length) { lat += baca(); lng += baca(); out.push([lat / 1e5, lng / 1e5]); }
  return out;
}

// ---------- kalkulator (grid): satu baris = satu rute; kolom tambahan = komponen bebas ----------
// baris: { kode, rute, armada, kontainer, jarak, solar, rasio, mel, insentif, tol, x:{idKolom:nominal} }; kolom: [{id,nama}]; tpl: template project (uj_project) atau null.
export const rasioEfektif = (r, tpl, peng) => desimal(r.rasio) || desimal(tpl && tpl.rasio && tpl.rasio[r.armada]) || rasioAwal(r.armada, peng);
export const solarEfektif = (r, peng) => angkaRp(r.solar) || angkaRp(peng && peng.solar) || SOLAR_AWAL;
export function hitungGrid(r, kolom, peng, tpl) { // r.jenis "murni": insentif dan kolom tambahan tidak dihitung
  const lain = (kolom || []).map((c) => ({ nama: c.nama, v: (r.x || {})[c.id] })).filter((c) => c.nama && String(c.nama).trim());
  const h = hitung({ jarak: r.jarak, rasio: rasioEfektif(r, tpl, peng), solar: solarEfektif(r, peng), tol: r.tol, mel: r.mel, digaji: false, jenis: r.jenis, opsi: { insentif: r.insentif }, lain, bulat: peng && peng.bulat !== undefined ? peng.bulat : BULAT_AWAL });
  return { ...h, rasio: rasioEfektif(r, tpl, peng), solar: solarEfektif(r, peng) };
}
// "Cikarang → Subang" / "A - B" / "A ke B" / "A->B" menjadi pick up dan tujuan; tanpa pemisah, tujuan kosong.
export function pecahRute(t) {
  const m = String(t ?? "").split(/\s*(?:→|->|=>|\bke\b|\s-\s)\s*/i).map((x) => x.trim()).filter(Boolean);
  return { pickup: m[0] || "", tujuan: m.slice(1).join(" - ") };
}
// Salinan satu baris untuk tiap armada baru (rasio ikut armada), untuk membandingkan uang jalan antar armada.
// Tol otomatis ikut golongan armada: hitung ulang dari tarif Gol I (tolGol1); tanpa tolGol1, label auto dilepas dan nilai dibiarkan.
export function tolAuto(r, armada, peng) {
  if (!r.at) return {};
  const t = r.tolGol1 === undefined ? null : tolDipakai(r.tolGol1, armada, peng);
  return t === null ? { at: false } : { tol: Math.round(t).toLocaleString("id-ID"), at: true };
}
export function semuaArmada(r, idBaru, peng, tpls = {}) {
  return ARMADA_BARU.map((a, i) => ({ ...r, ...tolAuto(r, a.k, peng), id: idBaru(i), armada: a.k, rasio: "", kontainer: adaTrailer(a.k) ? r.kontainer || "" : "", pilih: a.k === r.armada, x: { ...(r.x || {}) } }));
}
// Template project dari satu baris: nilai bawaan mel/insentif/tol + rasio armada + kolom tambahan.
export const templateDariBaris = (r, kolom, nama, tplLama) => ({ kode: normKode(r.kode), nama: nama || (tplLama && tplLama.nama) || normKode(r.kode), rasio: { ...((tplLama && tplLama.rasio) || {}), ...(desimal(r.rasio) ? { [r.armada]: desimal(r.rasio) } : {}) },
  komponen: { mel: angkaRp(r.mel), insentif: angkaRp(r.insentif), tol: angkaRp(r.tol) }, kolomTambahan: (kolom || []).filter((c) => c.nama && c.nama.trim()).map((c) => ({ nama: c.nama.trim(), nominal: angkaRp((r.x || {})[c.id]) })) });
// Teks ringkas untuk WhatsApp/email: satu blok per baris.
export function teksRingkas(rows, kolom, peng, tpls = {}, tgl = "") {
  const f = (n) => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
  const blok = rows.map((r) => { const h = hitungGrid(r, kolom, peng, tpls[normKode(r.kode)]), a = armadaDari(r.armada);
    return [`${kodeTampil(r.kode)} | ${r.rute || "-"}`, `${a ? a.nama : r.armada}${r.kontainer ? " · " + namaKontainer(r.kontainer) : ""}`, ...h.baris.map((b) => `- ${b.n}${b.k === "bbm" && h.liter ? ` (${Math.round(h.liter * 10) / 10} L × ${f(h.solar)})` : ""}: ${f(b.v)}`), `Total: ${f(h.total)}`].join("\n"); });
  return `Rincian Uang Jalan${tgl ? " · " + tgl : ""}\n\n${blok.join("\n\n")}${rows.length > 1 ? `\n\nJumlah: ${f(rows.reduce((a, r) => a + hitungGrid(r, kolom, peng, tpls[normKode(r.kode)]).total, 0))}` : ""}`;
}

// ---------- Pengaturan biaya Master Rute: pengingat cek 3 bulanan (solar dan tarif penyeberangan, bukan tol) ----------
export const BATAS_CEK_HARI = 90;
// Kembalikan yang sudah lewat 90 hari sejak dicek: [{ k: "solar"|"penyeberangan", hari, tgl }]. Tanggal belum pernah diisi = belum dihitung.
export function cekBiayaLewat(p, sekarang = new Date()) {
  const umur = (t) => { const d = Date.parse(String(t || "").slice(0, 10) + "T00:00:00"); return isNaN(d) ? null : Math.floor((sekarang - d) / 864e5); };
  return [["dicekSolar", "solar"], ["dicekKapal", "penyeberangan"]].map(([f, k]) => ({ k, hari: umur(p && p[f]), tgl: String((p && p[f]) || "").slice(0, 10) })).filter((x) => x.hari !== null && x.hari > BATAS_CEK_HARI);
}
