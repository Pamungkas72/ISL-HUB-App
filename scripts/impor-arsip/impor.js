// Impor SEKALI Excel DATABASE TRUCKING (2024-2026, hasil konversi.py) ke koleksi dj_arsip kelompok Tracking (bukan dj_job, agar Daily Job tidak membaca ribuan dokumen): SEMUA masuk Arsip (batal = Dibatalkan).
// Bawaan --uji (hanya menghitung); tulis hanya dengan --tulis. Aman diulang: ID tetap, dokumen yang sudah ada dilewati (create saja).
// Repo publik: log hanya mencetak jumlah, tanpa nama customer, nomor kontainer, atau plat.
const fs = require("fs"), path = require("path");

const BERKAS = path.join(__dirname, "database-trucking.json"), NAMA = "Import Excel";
const wkt = (t, j) => (t ? `${t}T${j || "00:00"}` : "");
const KATEGORI = { impor: "Trailer Impor", ekspor: "Trailer Ekspor", repo: "Trailer Repo", domestik: "Trailer Domestik" };
// Kunci tahap per jenis (sama dengan DAFTAR di daily-job-kirim-hitung.js): awal (order/ambil/jalan) dan akhir (bongkar/POD).
const TAHAP_AWAL = { impor: ["siap", "ambilkt", "jalan"], ekspor: ["siap", "ambilempty", "stuffing", "jalan"], repo: ["siap", "pickup", "ambilkt", "jalan"], domestik: ["siap", "pickup", "jalan"] };
const TAHAP_BONGKAR = { impor: ["bongkar"], ekspor: ["gatein"], repo: ["grounded"], domestik: ["bongkar"] };
const TAHAP_AKHIR = { impor: ["empty", "pod"], ekspor: ["pod"], repo: ["pod"], domestik: ["pod"] };

const idJob = (x) => x.id;

/** Kategori Distribusi dari armada (CDE/CDD/Fuso/Tronton/Grand Max Blind Van); tak dikenali = CDD. */
const kategoriDistribusi = (a) => (a ? (a.jenis === "Blind Van" ? "Grand Max Blind Van" : a.jenis.replace(/ Long$/, "")) : "CDD");

/** Dokumen dj_arsip (bentuk sama dengan dj_job + bulan "YYYY-MM") dari satu rekaman konversi (murni). Semua arsip: selesai, atau batal bila STATUS Excel batal/cancel. */
function susunDok(x, kelompokId, sumber) {
  const dis = x.jenis === "distribusi", batal = !!x.batal, internal = x.vendor === "Internal", kategori = dis ? kategoriDistribusi(x.armada) : KATEGORI[x.jenis];
  const noDo = x.kontainer || x.bl || x.plat || "", mulai = wkt(x.tgl), akhir = wkt(x.tglOut || x.tgl, x.tglOut ? x.jamOut : ""), bongkar = wkt(x.tglBongkar || x.tglIn || x.tgl, x.tglBongkar ? "" : x.tglIn ? x.jamIn : "");
  const titik = [...(x.pick ? [{ t: "P", nama: x.pick, kota: x.pick, selesai: batal ? null : akhir }] : []), ...x.tujuan.map((n) => ({ t: "D", nama: n, kota: n, selesai: batal ? null : akhir }))];
  const tahap = {};
  if (!dis) {
    TAHAP_AWAL[x.jenis].forEach((k) => (tahap[k] = mulai));
    if (!batal) { TAHAP_BONGKAR[x.jenis].forEach((k) => (tahap[k] = bongkar)); TAHAP_AKHIR[x.jenis].forEach((k) => (tahap[k] = akhir)); }
  } else tahap.siap = mulai;
  const kont = x.kontainer ? [{ no: x.kontainer, size: x.ukuran, tipe: x.tipe }] : [];
  const rinci = {
    form: 2, jenis: x.jenis, sub: dis ? "kecil" : "besar", noDo, tglKirim: x.tgl, titik, asal: x.pick, tujuan: x.tujuan[0], tujuanLain: x.tujuan.slice(1),
    ...(dis ? { jenisArmada: kategori, armada: x.armada || undefined, bak: x.armada ? x.armada.box : undefined, armadaAsli: x.armadaAsli, ...(x.jobAsli !== "ONCALL" ? { jenisAsli: x.jobAsli } : {}) }
      : { muatan: x.fe || "FCL", kontainerList: kont, kontainer: x.kontainer, ukuran: x.ukuran, bl: x.bl, aju: x.aju, fe: x.fe, depo: x.depo, ...(x.feAsli ? { feAsli: x.feAsli } : {}) }),
    consignee: x.consignee, entitas: x.entitas, vendor: x.vendor, ...(internal ? {} : { bayar: "top" }), rate: x.rate || undefined, cost: x.rate || undefined,
    plat: x.plat, driver: x.driver, biayaTambahan: x.biaya.length ? x.biaya : undefined, noInvoice: x.noInvoice, catatan: x.catatan, statusAsli: x.statusAsli, sjEir: x.sjEir,
    tahap, pod: batal ? "belum" : "kembali", tglPod: batal ? undefined : x.tglOut || x.tgl, tagihan: batal ? "belum" : "konfirmasi", emailCust: false, // tanpa email ke customer
    ...(batal ? { batal: { alasan: x.batal, oleh: "impor", w: mulai } } : {}),
  };
  Object.keys(rinci).forEach((k) => (rinci[k] === "" || rinci[k] === undefined || (Array.isArray(rinci[k]) && !rinci[k].length && k === "tujuanLain")) && delete rinci[k]);
  const cust = x.customer || "-";
  return {
    judul: [noDo, cust].filter(Boolean).join(" · "), kategori, kategoriAjuan: null, customer: cust, rinci, pic: NAMA, kelompokId, deskripsi: "",
    tglMasuk: x.tgl, tglMulai: x.tgl, tglTarget: null, status: batal ? "batal" : "selesai", alasanTunda: null, targetTingkat: 1, tglSelesai: batal ? null : x.tglOut || x.tgl,
    prioritas: "sedang", bobot: 2, file: [], tautan: [], catatan: [], dibuatOleh: "impor", dibuatNama: NAMA, dibuatPada: x.tgl,
    bulan: x.tgl.slice(0, 7), arsip: true, diimpor: true, impor: { sumber, sheet: x.sheet, baris: x.baris },
  };
}

/** Periksa data sebelum menulis: ID unik, tanggal ISO, jenis dikenal. Mengembalikan daftar masalah (kosong = lolos). */
function periksa(daftar) {
  const m = [], id = new Set(), iso = /^\d{4}-\d{2}-\d{2}$/;
  for (const x of daftar) {
    if (id.has(x.id)) m.push(`ID ganda (${x.sheet} baris ${x.baris})`); id.add(x.id);
    if (!/^imp-trk-[0-9a-f]{10}$/.test(x.id) || !iso.test(x.tgl) || (x.tglOut && !iso.test(x.tglOut)) || !(x.jenis === "distribusi" || KATEGORI[x.jenis])) m.push(`data tidak sah (${x.sheet} baris ${x.baris})`);
  }
  return m;
}

async function cariKelompok(db) {
  const s = (await db.collection("dj_kelompok").where("profil", "==", "tracking").get()).docs.filter((d) => d.get("arsip") !== true);
  if (s.length !== 1) throw new Error(`kelompok profil Tracking: ditemukan ${s.length}, harus tepat 1 (tidak ditebak)`);
  return s[0].id;
}

const muatAdmin = () => { const admin = require("firebase-admin"); require("../../functions/admin-ns"); return admin; }; // lazy: uji unit tidak butuh firebase-admin; admin-ns memulihkan admin.firestore() (v14)

async function jalankan(db, { tulis }) {
  const { sumber, job } = JSON.parse(fs.readFileSync(BERKAS, "utf8")), masalah = periksa(job);
  if (masalah.length) throw new Error("data tidak lolos pemeriksaan: " + masalah.slice(0, 5).join("; "));
  const kelompokId = await cariKelompok(db), refs = job.map((x) => db.collection("dj_arsip").doc(idJob(x))), ada = new Set();
  for (let i = 0; i < refs.length; i += 300) (await db.getAll(...refs.slice(i, i + 300), { fieldMask: [] })).forEach((d) => d.exists && ada.add(d.id));
  const baru = job.filter((x) => !ada.has(idJob(x))), per = (l) => ["distribusi", "impor", "ekspor", "repo", "domestik"].map((j) => `${j} ${l.filter((x) => x.jenis === j).length}`).join(", ");
  console.log(`Mode: ${tulis ? "TULIS" : "UJI (tanpa menulis)"} · kelompok Tracking ditemukan (1)`);
  console.log(`Data Excel: ${job.length} job = semua arsip (batal ${job.filter((x) => x.batal).length}) · ${per(job)}`);
  console.log(`${tulis ? "Akan dibuat" : "Akan dibuat bila --tulis"}: ${baru.length} (${per(baru)}) · dilewati (sudah ada): ${ada.size}`);
  if (!tulis) return { dibuat: 0, dilewati: ada.size };
  const stamp = muatAdmin().firestore.FieldValue.serverTimestamp();
  for (let i = 0; i < baru.length; i += 400) {
    const b = db.batch();
    baru.slice(i, i + 400).forEach((x) => { const d = susunDok(x, kelompokId, sumber); b.create(db.collection("dj_arsip").doc(idJob(x)), { ...d, impor: { ...d.impor, pada: stamp }, diubah: stamp }); });
    await b.commit();
  }
  console.log(`Selesai: dibuat ${baru.length}, dilewati ${ada.size}.`);
  return { dibuat: baru.length, dilewati: ada.size };
}

module.exports = { idJob, susunDok, periksa, jalankan };

if (require.main === module) {
  const tulis = process.argv.includes("--tulis");
  const admin = muatAdmin(); admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || "system-marketing-bd-isl-2026" });
  jalankan(admin.firestore(), { tulis }).catch((e) => { console.error("Gagal:", e.message); process.exit(1); });
}
