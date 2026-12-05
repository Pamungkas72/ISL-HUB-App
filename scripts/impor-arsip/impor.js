// Impor SEKALI rekap Excel Trailer (PSA BDP, 644 kontainer) ke dj_job kelompok Tracking: 608 arsip (ada TGL OUT) + 36 job aktif.
// Bawaan --uji (hanya menghitung); tulis hanya dengan --tulis. Aman diulang: ID tetap, dokumen yang sudah ada dilewati (create saja).
// Repo publik: log hanya mencetak jumlah, tanpa nama customer, nomor kontainer, atau plat.
const fs = require("fs"), path = require("path");

const BERKAS = path.join(__dirname, "psa-bdp-2026-12-04.json"), NAMA = "Import Excel";
const wkt = (t, j) => (t ? `${t}T${j || "00:00"}` : "");

/** ID dokumen tetap: imp-psa-<kontainer>-<yyyymmdd masuk>. */
const idJob = (x) => `imp-psa-${x.kontainer}-${x.tglIn.replace(/-/g, "")}`;

/** Dokumen dj_job dari satu baris Excel (murni). Selesai (ada TGL OUT) = arsip; tanpa TGL OUT = berjalan, sudah masuk dan belum keluar. */
function susunDok(x, kelompokId, sumber) {
  const masuk = wkt(x.tglIn, x.jamIn), keluar = wkt(x.tglOut, x.jamOut), selesai = !!x.tglOut, internal = x.unit === "internal";
  const kont = { no: x.kontainer, size: x.ukuran, tipe: x.tipe, ...(x.dg ? { dg: true } : {}) };
  // noDo = No. B/L (acuan di daftar, seperti contoh arsip Excel di uji-kirim-ui); tahap Impor berurutan: masuk = tahap sampai "Bongkar" selesai (berikutnya Kembali empty); keluar = Kembali empty + POD.
  const tahap = { siap: masuk, ambilkt: masuk, jalan: masuk, bongkar: masuk, ...(selesai ? { empty: keluar, pod: keluar } : {}) };
  const rinci = {
    form: 2, jenis: "impor", sub: "besar", muatan: "FCL", tglKirim: x.tglIn, kontainerList: [kont], kontainer: x.kontainer, ukuran: x.ukuran,
    noDo: x.bl, bl: x.bl, tps: x.tps, forwarder: x.forwarder, plat: x.platIn, platKeluar: x.platOut, vendor: internal ? "Internal" : "Vendor", ...(internal ? {} : { bayar: "top" }),
    tahap, pod: selesai ? "kembali" : "belum", tglPod: selesai ? x.tglOut : undefined, tagihan: selesai ? "konfirmasi" : "belum", emailCust: false, // tanpa email ke customer
  };
  Object.keys(rinci).forEach((k) => (rinci[k] === "" || rinci[k] === undefined) && delete rinci[k]);
  return {
    judul: `${x.kontainer} · ${x.customer}`, kategori: "Trailer Impor", kategoriAjuan: null, customer: x.customer, rinci, pic: NAMA, kelompokId, deskripsi: "",
    tglMasuk: x.tglIn, tglMulai: x.tglIn, tglTarget: null, status: selesai ? "selesai" : "proses", alasanTunda: null, targetTingkat: 1, tglSelesai: selesai ? x.tglOut : null,
    prioritas: "sedang", bobot: 2, file: [], tautan: [], catatan: [], dibuatOleh: "impor", dibuatNama: NAMA, dibuatPada: x.tglIn,
    ...(selesai ? { arsip: true } : {}), diimpor: true, impor: { sumber, baris: x.baris, ...(x.party ? { party: x.party } : {}) },
  };
}

/** Periksa data sebelum menulis: ID unik, tanggal ISO, kontainer terisi. Mengembalikan daftar masalah (kosong = lolos). */
function periksa(daftar) {
  const m = [], id = new Set(), iso = /^\d{4}-\d{2}-\d{2}$/;
  for (const x of daftar) {
    const i = idJob(x); if (id.has(i)) m.push(`ID ganda (baris ${x.baris})`); id.add(i);
    if (!x.kontainer || !x.customer || !iso.test(x.tglIn) || (x.tglOut && (!iso.test(x.tglOut) || x.tglOut < x.tglIn))) m.push(`data tidak sah (baris ${x.baris})`);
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
  const kelompokId = await cariKelompok(db), refs = job.map((x) => db.collection("dj_job").doc(idJob(x))), ada = new Set();
  for (let i = 0; i < refs.length; i += 300) (await db.getAll(...refs.slice(i, i + 300), { fieldMask: [] })).forEach((d) => d.exists && ada.add(d.id));
  const baru = job.filter((x) => !ada.has(idJob(x))), arsip = job.filter((x) => x.tglOut).length;
  console.log(`Mode: ${tulis ? "TULIS" : "UJI (tanpa menulis)"} · kelompok Tracking ditemukan (1)`);
  console.log(`Data Excel: ${job.length} kontainer = ${arsip} arsip + ${job.length - arsip} aktif`);
  console.log(`${tulis ? "Akan dibuat" : "Akan dibuat bila --tulis"}: ${baru.length} (arsip ${baru.filter((x) => x.tglOut).length}, aktif ${baru.filter((x) => !x.tglOut).length}) · dilewati (sudah ada): ${ada.size}`);
  if (!tulis) return { dibuat: 0, dilewati: ada.size };
  const stamp = muatAdmin().firestore.FieldValue.serverTimestamp();
  for (let i = 0; i < baru.length; i += 400) {
    const b = db.batch();
    baru.slice(i, i + 400).forEach((x) => { const d = susunDok(x, kelompokId, sumber); b.create(db.collection("dj_job").doc(idJob(x)), { ...d, impor: { ...d.impor, pada: stamp }, diubah: stamp }); });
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
