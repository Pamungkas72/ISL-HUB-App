// Tarif vendor aktual (Master Rute): job Daily Job Distribusi/Trailer yang selesai dicatat ke mr_tarif_vendor (trigger dj_job). Acuan: docs/kesepakatan/tarif-vendor.md.
// Pengaman salah ketik: pengiriman PERTAMA sebuah kunci yang cost-nya >2x atau <0,5x median tarif terkonfirmasi vendor lain (rute+unit sama) ditandai "perlu-cek" + pencilan, tanpa tarif terkonfirmasi sampai dikonfirmasi master/admin.
// Kenaikan cost dari tarif terkonfirmasi (mr_tarif_vendor_ok) ditandai "perlu-cek" + push dan email (antrean dj_email) ke master/admin, sekali per job. Diuji tests/unit/master-rute-vendor.test.js.
const crypto = require("crypto");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
require("./admin-ns");
const { tokenTerbaru, TOKEN_MATI } = require("./dailyjob");
const U = require("./dailyjob-akun-util");

const REGION = "asia-southeast2", EMAIL_MASTER = "codcodan1@gmail.com", URL_APP = "https://system-marketing-bd-isl-2026.web.app/app.html#master-rate/tarif-vendor";
const KAT_DISTRIBUSI = ["CDE", "CDD", "Fuso", "Tronton", "Grand Max Blind Van"], JENIS_TRAILER = ["impor", "ekspor", "repo", "domestik"];
const SINGKAT = { jkt: "jakarta", jaksel: "jakarta selatan", jakut: "jakarta utara", jakbar: "jakarta barat", jaktim: "jakarta timur", jakpus: "jakarta pusat", sby: "surabaya", bdg: "bandung", smg: "semarang", tgr: "tangerang", tng: "tangerang", tangsel: "tangerang selatan", bks: "bekasi", bgr: "bogor", dpk: "depok", yk: "yogyakarta", jogja: "yogyakarta", jogjakarta: "yogyakarta", mks: "makassar", mdn: "medan", plg: "palembang", bjm: "banjarmasin", bpp: "balikpapan", pkb: "pekanbaru", sda: "sidoarjo", krw: "karawang" };
const UNIT_LABEL = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "Fuso", tr: "Tronton", te: "Trailer 20'", tt: "Trailer 40'" };

/** Kunci teks kota: huruf kecil, tanpa tanda baca, singkatan umum dibuka, "kabupaten/kab." jadi "kab", kata "administrasi/adm" dibuang; kata disambung "-" (aman jadi id dokumen mr_peta_kota). */
function normKota(t) {
  const kata = String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => (w === "kabupaten" || w === "kab" ? "kab" : SINGKAT[w] || w));
  return kata.join(" ").split(" ").filter((w) => w !== "administrasi" && w !== "adm" && w !== "kotamadya").join("-");
}
const tanpaJenis = (n) => n.split("-").filter((w) => w !== "kota" && w !== "kab").join("-");
const jenisDari = (n) => (n.split("-").includes("kab") ? "kab" : n.split("-").includes("kota") ? "kota" : "");
const berisi = (besar, kecil) => !!kecil && `-${besar}-`.includes(`-${kecil}-`);
const bagianWilayah = (w) => { const n = normKota(w.nama); return { kode: w.kode, n: tanpaJenis(n), jenis: jenisDari(n) }; };

/** Teks kota -> kode kab/kota (string) atau null. Urutan: mr_peta_kota (peta = { teksNorm: kode }), nama sama persis (jenis kota/kab membantu), lalu mengandung yang tunggal. */
function cariKode(teks, wilayah, peta, cache) {
  const kunci = normKota(teks); if (!kunci) return null;
  if (peta && peta[kunci]) return peta[kunci];
  const daftar = cache || wilayah.map(bagianWilayah), n = tanpaJenis(kunci), jenis = jenisDari(kunci); if (!n) return null;
  let cocok = daftar.filter((w) => w.n === n); if (cocok.length > 1 && jenis) cocok = cocok.filter((w) => w.jenis === jenis);
  if (cocok.length === 1) return cocok[0].kode; if (cocok.length > 1) return null;
  cocok = daftar.filter((w) => berisi(w.n, n)); if (cocok.length === 1) return cocok[0].kode; if (cocok.length > 1) return null;
  cocok = daftar.filter((w) => berisi(n, w.n)); return cocok.length === 1 ? cocok[0].kode : null;
}

const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
const vendorNorm = (s) => norm(s).replace(/\b(pt|cv|ud)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
const internal = (v) => !v || /^internal$/i.test(String(v).trim());
const angka = (v) => { const n = typeof v === "number" ? v : Number(String(v == null ? "" : v).replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };
const teksTitik = (t) => (t && typeof t === "object" ? t.kota || t.nama : t) || "";

/** Divisi trucking job: "distribusi" (kategori CDE/CDD/Fuso/Tronton/Grand Max Blind Van, atau punya titik P/D), "trailer" (kategori "Trailer ...", atau rinci.jenis impor/ekspor/repo/domestik), selain itu "". */
function divisiJob(j) {
  const r = j.rinci || {}, kat = j.kategori || "";
  if (/^trailer/i.test(kat) || JENIS_TRAILER.includes(r.jenis)) return "trailer";
  if (KAT_DISTRIBUSI.includes(kat) || (Array.isArray(r.titik) && r.titik.some((x) => x && (x.t === "P" || x.t === "D")))) return "distribusi";
  return "";
}
/** Nama unit -> bv|cde|cdd|fu|tr|te|tt ("" bila tidak dikenali). Trailer dari rinci.ukuran (20 = te; 40 dan 40HC = tt). */
function unitDari(divisi, j) {
  const r = j.rinci || {};
  if (divisi === "trailer") { const u = String(r.ukuran || "").toLowerCase(); return /^20/.test(u) ? "te" : /^40/.test(u) ? "tt" : ""; }
  const n = String(r.jenisArmada || j.kategori || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (/blind ?van|grand ?max|^bv$/.test(n)) return "bv"; if (/\bcde\b|engkel/.test(n)) return "cde"; if (/\bcdd\b|double/.test(n)) return "cdd"; if (/fuso/.test(n)) return "fu"; if (/tronton/.test(n)) return "tr"; return "";
}
/** Rute teks (asal, tujuan) per divisi: Distribusi dari titik P pertama dan D terakhir (asalTitik/tujuanTitik sebagai cadangan); Trailer dari rinci.asal dan rinci.tujuan. */
function ruteTeks(divisi, j) {
  const r = j.rinci || {};
  if (divisi === "trailer") return { asal: String(r.asal || "").trim(), tujuan: String(r.tujuan || "").trim() };
  const t = (r.titik || []).filter((x) => x && (x.t === "P" || x.t === "D")), p = t.find((x) => x.t === "P"), d = [...t].reverse().find((x) => x.t === "D");
  return { asal: String((p && (p.kota || p.nama)) || teksTitik(r.asalTitik) || "").trim(), tujuan: String((d && (d.kota || d.nama)) || teksTitik(r.tujuanTitik) || "").trim() };
}
/** Data pengiriman yang layak dicatat (tanpa kode kota) atau null: selesai, Distribusi/Trailer, bukan impor Excel, vendor non-internal, cost > 0, unit dikenali. */
function kualifikasi(j) {
  if (!j || j.status !== "selesai" || j.diimpor || j.impor) return null;
  const r = j.rinci || {}, divisi = divisiJob(j); if (!divisi || internal(r.vendor)) return null;
  const cost = angka(r.cost), unit = unitDari(divisi, j), rute = ruteTeks(divisi, j); if (!(cost > 0) || !unit) return null;
  const dok = Array.isArray(r.dokNomor) && r.dokNomor.find((x) => x && x.no);
  return { vendor: String(r.vendor).trim(), vendorNorm: vendorNorm(r.vendor), asalTeks: rute.asal, tujuanTeks: rute.tujuan, unit, cost, tgl: String(r.tglKirim || j.tglMasuk || "").slice(0, 10), noDo: String(r.noDo || (dok && dok.no) || "").trim(), customer: String(j.customer || "").trim(), divisi, bayar: r.bayar === "top" ? "top" : "cash" };
}

const rp = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
const tglId = (s) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "-");
/** Subjek dan isi email kenaikan (Indonesia, teks biasa; tanda tangan ditambah pengirim antrean). */
function susunEmail(rec, namaAsal, namaTujuan) {
  const subjek = `Tarif vendor naik: ${rec.vendor} · ${namaAsal} → ${namaTujuan} · ${UNIT_LABEL[rec.unit]}`, n = rec.naik;
  const isi = [`Tarif vendor ${rec.vendor} naik untuk rute ${namaAsal} → ${namaTujuan} (${UNIT_LABEL[rec.unit]}).`, "",
    `Tarif lama: ${rp(n.lama)}`, `Tarif baru: ${rp(rec.cost)}`, `Selisih: +${rp(n.selisih)} (+${n.persen}%)`, `Tanggal kirim: ${tglId(rec.tgl)}`, `No. DO: ${rec.noDo || "-"}`, `Customer: ${rec.customer || "-"}`, "",
    "Cek di ISL Hub (menu Master Rate, tab Master Rute, Tarif vendor, Perlu cek):", URL_APP].join("\n");
  return { subjek, isi };
}

/** Subjek dan isi email pencilan (pengiriman pertama jauh dari median tarif vendor lain). */
function susunEmailPencilan(rec, namaAsal, namaTujuan) {
  const p = rec.pencilan, arah = rec.cost > p.median ? "di atas" : "di bawah", subjek = `Tarif vendor perlu dicek: ${rec.vendor} · ${namaAsal} → ${namaTujuan} · ${UNIT_LABEL[rec.unit]}`;
  const isi = [`Cost vendor ${rec.vendor} untuk rute ${namaAsal} → ${namaTujuan} (${UNIT_LABEL[rec.unit]}) berbeda jauh dari median tarif vendor lain di rute dan unit yang sama (jauh ${arah} median).`, "",
    `Cost pengiriman ini: ${rp(rec.cost)}`, `Median vendor lain: ${rp(p.median)} (${p.rasio}x)`, `Tanggal kirim: ${tglId(rec.tgl)}`, `No. DO: ${rec.noDo || "-"}`, `Customer: ${rec.customer || "-"}`, "",
    "Bila ini salah ketik, pilih Bukan kenaikan (Kecualikan). Bila benar, pilih Konfirmasi.", "Cek di ISL Hub (menu Master Rate, tab Master Rute, Tarif vendor, Perlu cek):", URL_APP].join("\n");
  return { subjek, isi };
}

const urut = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, urut(o[k])])) : o);
const SAMA = (a, b) => JSON.stringify(urut(a)) === JSON.stringify(urut(b));
const nilai = (d, k) => (d && d[k] !== undefined ? d[k] : null);
const PENCILAN_ATAS = 2, PENCILAN_BAWAH = 0.5;
const medianDari = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** Pencilan {median, rasio} bila cost > 2x atau < 0,5x median; null bila tanpa pembanding atau wajar. */
const cekPencilan = (cost, median) => (median > 0 && (cost > median * PENCILAN_ATAS || cost < median * PENCILAN_BAWAH) ? { median, rasio: Math.round((cost / median) * 100) / 100 } : null);
/** Hitung dokumen baru. Mengembalikan { rec, ok (dokumen tarif terkonfirmasi yang perlu ditulis, atau null), kunciOk, naikBaru (true bila perlu notifikasi) }. Murni. */
function hitung(q, kode, lama, okDoc, jobId, median = null) {
  const rec = { jobId, ...q, asalKode: kode.asal, tujuanKode: kode.tujuan, status: "ok", naik: null, pencilan: nilai(lama, "pencilan"), alasan: "", dicekOleh: null, dicekPada: null, notif: !!(lama && lama.notif) };
  const adaKode = !!(kode.asal && kode.tujuan), kunciOk = adaKode ? `${q.vendorNorm}__${kode.asal}__${kode.tujuan}__${q.unit}` : null;
  const tetap = lama && lama.cost === q.cost && lama.vendorNorm === q.vendorNorm && lama.unit === q.unit && lama.asalKode === kode.asal && lama.tujuanKode === kode.tujuan; // tak berubah: keputusan master/admin dipertahankan
  if (tetap) Object.assign(rec, { status: lama.status || "ok", naik: nilai(lama, "naik"), alasan: lama.alasan || "", dicekOleh: nilai(lama, "dicekOleh"), dicekPada: nilai(lama, "dicekPada") });
  if (!adaKode) return { rec, ok: null, kunciOk, naikBaru: false };
  const baseline = { cost: q.cost, tgl: q.tgl, jobId, rute: `${kode.asal}__${kode.tujuan}__${q.unit}` };
  if (!okDoc) { // pengiriman pertama kunci ini
    if (tetap && lama.status === "dikecualikan") return { rec, ok: null, kunciOk, naikBaru: false }; // dikecualikan master: tidak membentuk tarif
    const p = tetap && lama.status === "ok" ? null : cekPencilan(q.cost, median); // yang sudah dikonfirmasi master tidak ditandai lagi
    if (p) { rec.status = "perlu-cek"; rec.pencilan = p; rec.naik = null; const baru = !rec.notif; rec.notif = true; return { rec, ok: null, kunciOk, naikBaru: baru, pencilan: true }; }
    return { rec: tetap ? { ...rec, pencilan: null } : { ...rec, status: "ok", naik: null, pencilan: null }, ok: baseline, kunciOk, naikBaru: false }; // tarif terkonfirmasi, tanpa notifikasi
  }
  if (okDoc.jobId === jobId && okDoc.cost !== q.cost) return { rec: { ...rec, status: "ok", naik: null, pencilan: null }, ok: baseline, kunciOk, naikBaru: false }; // job pembentuk tarif diubah: tarif ikut
  if (tetap) return { rec, ok: null, kunciOk, naikBaru: false };
  if (q.cost > okDoc.cost) {
    const selisih = q.cost - okDoc.cost; rec.status = "perlu-cek"; rec.pencilan = null; rec.naik = { lama: okDoc.cost, selisih, persen: Math.round((selisih / okDoc.cost) * 1000) / 10 };
    const baru = !rec.notif; rec.notif = true; return { rec, ok: null, kunciOk, naikBaru: baru };
  }
  return { rec: { ...rec, status: "ok", naik: null, pencilan: null }, ok: null, kunciOk, naikBaru: false };
}

const wilayahBawaan = () => { for (const f of ["./data/wilayah-kabkota.json", "../public/data/wilayah-kabkota.json"]) { try { return require(f); } catch (e) { /* coba berikutnya */ } } return []; };
let cacheW = null, cacheDaf = null, cacheDafDari = null; // daftar wilayah siap pakai, dihitung sekali per proses
const dafWilayah = (wil) => (cacheDafDari === wil ? cacheDaf : (cacheDaf = wil.map(bagianWilayah), cacheDafDari = wil, cacheDaf));

/** Penerima: master + admin aktif yang punya akses Master Rate (akses.mr tidak ditetapkan = tanpa batas, 0 = tidak); uid (push) dan alamat email sah (bukan email sintetis akun divisi). */
async function penerima(db) {
  const uids = new Set(), email = new Set([EMAIL_MASTER]);
  (await db.collection("pengguna").get()).docs.forEach((d) => {
    const p = d.data(); if (!p || p.status !== "aktif") return;
    const em = String(p.email || "").toLowerCase(); if (em !== EMAIL_MASTER && !(p.peran === "admin" && !(p.akses && Number(p.akses.mr) === 0))) return;
    uids.add(d.id); const a = [p.emailKontak, p.email].map((x) => String(x || "").trim()).find((x) => U.emailValid(x) && !x.toLowerCase().endsWith("@" + U.DOMAIN)); if (a) email.add(a.toLowerCase());
  });
  return { uids, email: [...email] };
}
/** Satu notifikasi per kenaikan (kunci tarif + cost baru), bukan per job: 10 job di cost naik yang sama = 1 push + 1 email. */
const kunciNotif = (kunciOk, cost) => `${crypto.createHash("sha1").update(String(kunciOk)).digest("hex").slice(0, 16)}_${cost}`;
/** Push (token dj_token penerima) dan email (antrean dj_email, id tetap per kenaikan) untuk satu kenaikan. */
async function beritahu(db, rec, namaAsal, namaTujuan, now, kunciOk) {
  const pen = !!rec.pencilan && !rec.naik, kn = kunciNotif(pen ? kunciOk + "#p" : kunciOk, rec.cost), { uids, email } = await penerima(db), em = pen ? susunEmailPencilan(rec, namaAsal, namaTujuan) : susunEmail(rec, namaAsal, namaTujuan);
  let baru = true;
  await db.collection("dj_email").doc(`tarif_${kn}`).create({ jobId: rec.jobId, kelompokId: null, tahap: pen ? "tarif-pencilan" : "tarif-naik", bahasa: "id", customer: rec.customer || "", ke: email.join(", "), kepada: email, subjek: em.subjek, isi: em.isi, status: "antre", kirimPada: now, dibuat: now }).catch((er) => { if (er.code !== 6) throw er; baru = false; });
  if (!baru) return; // kenaikan ini sudah diberitahukan lewat job lain
  const { tetap, usang } = tokenTerbaru((await db.collection("dj_token").get()).docs); await Promise.all(usang.map((d) => d.ref.delete()));
  const mine = tetap.filter((d) => uids.has(d.get("uid")));
  if (mine.length) {
    const r = await admin.messaging().sendEachForMulticast({ tokens: mine.map((d) => d.get("token")), data: { title: pen ? "Tarif vendor perlu dicek" : "Tarif vendor naik", body: pen ? `${rec.vendor} · ${namaAsal} → ${namaTujuan} · ${UNIT_LABEL[rec.unit]}: ${rp(rec.cost)}, median vendor lain ${rp(rec.pencilan.median)}` : `${rec.vendor} · ${namaAsal} → ${namaTujuan} · ${UNIT_LABEL[rec.unit]}: ${rp(rec.naik.lama)} → ${rp(rec.cost)} (+${rec.naik.persen}%)`, tag: `tarif-${kn}`, url: "app.html#master-rate/tarif-vendor" }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
    await Promise.all(r.responses.map((x, i) => (!x.success && x.error && TOKEN_MATI.includes(x.error.code) ? mine[i].ref.delete() : null)));
  }
  console.log(`tarif vendor naik: push ${mine.length} perangkat, email ${email.length} alamat`); // hanya hitungan, tanpa nama atau alamat
}
const namaKab = (kode, wil, teks) => { const w = wil.find((x) => x.kode === kode); return w ? w.nama.replace(/^(Kota Administrasi|Kota|Kabupaten)\s+/i, "") : teks; };

/** Inti trigger: sinkronkan mr_tarif_vendor/{jobId} dengan keadaan job saat ini. */
async function proses(db, jobId, job, opsi = {}) {
  const now = opsi.sekarang || Date.now(), wil = opsi.wilayah || cacheW || (cacheW = wilayahBawaan()), ref = db.doc(`mr_tarif_vendor/${jobId}`);
  const q = kualifikasi(job), lama = (await ref.get()), ld = lama.exists ? lama.data() : null;
  if (!q) { if (ld) await ref.delete(); return "hapus"; }
  const daf = dafWilayah(wil), peta = {}, cari = async (t) => { const k = normKota(t); if (!k) return null; const p = await db.doc(`mr_peta_kota/${k}`).get(); if (p.exists && p.data().kode) peta[k] = p.data().kode; return cariKode(t, wil, peta, daf); };
  const sama = (t, k) => ld && ld[k] && normKota(ld[k === "asalKode" ? "asalTeks" : "tujuanTeks"]) === normKota(t); // kode yang dipetakan master pada catatan ini dipertahankan bila teksnya sama
  const kode = { asal: (await cari(q.asalTeks)) || (sama(q.asalTeks, "asalKode") ? ld.asalKode : null), tujuan: (await cari(q.tujuanTeks)) || (sama(q.tujuanTeks, "tujuanKode") ? ld.tujuanKode : null) };
  let okDoc = null, okRef = null;
  if (kode.asal && kode.tujuan) { okRef = db.doc(`mr_tarif_vendor_ok/${q.vendorNorm}__${kode.asal}__${kode.tujuan}__${q.unit}`); const s = await okRef.get(); okDoc = s.exists ? s.data() : null; }
  let median = null; // pembanding hanya untuk pengiriman pertama kunci: median tarif terkonfirmasi vendor lain di rute+unit sama
  if (okRef && !okDoc) { const s = await db.collection("mr_tarif_vendor_ok").where("rute", "==", `${kode.asal}__${kode.tujuan}__${q.unit}`).get(); median = medianDari(s.docs.filter((d) => !d.id.startsWith(q.vendorNorm + "__")).map((d) => Number(d.data().cost)).filter((c) => c > 0)); }
  let h = hitung(q, kode, ld, okDoc, jobId, median);
  if (h.ok && okRef) {
    if (okDoc) await okRef.set(h.ok);
    else { // pengiriman pertama: create() agar dua job serentak tidak saling menimpa; yang kalah membaca ulang dan dibandingkan sebagai kenaikan biasa
      try { await okRef.create(h.ok); } catch (er) { if (er.code !== 6) throw er; okDoc = (await okRef.get()).data(); h = hitung(q, kode, ld, okDoc, jobId, median); if (h.ok) await okRef.set(h.ok); }
    }
  }
  const awal = ld ? (({ diperbarui, ...x }) => x)(ld) : null;
  if (!SAMA(awal, JSON.parse(JSON.stringify(h.rec)))) await ref.set({ ...h.rec, diperbarui: admin.firestore.FieldValue.serverTimestamp() });
  if (h.naikBaru) await beritahu(db, h.rec, namaKab(kode.asal, wil, q.asalTeks), namaKab(kode.tujuan, wil, q.tujuanTeks), now, h.kunciOk);
  return h.rec.status;
}

/** Tarif Master Rate terkonfirmasi (mr_tarif_vendor_ok) untuk vendor, rute, dan unit job Tracking yang belum selesai; null bila internal, rute belum terpetakan, atau belum ada tarif. */
async function tarifTerkonfirmasi(db, job, wilayah) {
  const r = job.rinci || {}, divisi = divisiJob(job); if (!divisi || internal(r.vendor)) return null;
  const unit = unitDari(divisi, job), rute = ruteTeks(divisi, job), wil = wilayah || cacheW || (cacheW = wilayahBawaan()), daf = dafWilayah(wil); if (!unit) return null;
  const cari = async (t) => { const k = normKota(t); if (!k) return null; const p = await db.doc(`mr_peta_kota/${k}`).get(); return cariKode(t, wil, p.exists && p.data().kode ? { [k]: p.data().kode } : {}, daf); };
  const asal = await cari(rute.asal), tujuan = await cari(rute.tujuan); if (!asal || !tujuan) return null;
  const s = await db.doc(`mr_tarif_vendor_ok/${vendorNorm(r.vendor)}__${asal}__${tujuan}__${unit}`).get(), c = s.exists ? Number(s.data().cost) : 0; return c > 0 ? c : null;
}

exports.tarifVendorDariJob = onDocumentWritten({ document: "dj_job/{id}", region: REGION }, async (ev) => {
  const sesudah = ev.data.after.exists ? ev.data.after.data() : null, sebelum = ev.data.before.exists ? ev.data.before.data() : null;
  if (!kualifikasi(sebelum) && !kualifikasi(sesudah)) return; // tidak pernah/tidak lagi layak: tanpa baca Firestore
  await proses(admin.firestore(), ev.params.id, sesudah);
});
exports.tarifTerkonfirmasi = tarifTerkonfirmasi;
exports._uji = { normKota, cariKode, kualifikasi, unitDari, divisiJob, hitung, proses, susunEmail, susunEmailPencilan, kunciNotif, medianDari, cekPencilan };
