// Tes aturan Storage Daily Job (driver/ dan dana/). Jalankan: firebase emulators:exec --only firestore,storage "npm --prefix tests/rules run test:storage"
import { describe, it, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes, getBytes, listAll } from "firebase/storage";

const MASTER = "codcodan1@gmail.com";
const sekarang = () => Math.floor(Date.now() / 1000);
let env;
const st = (uid, email) => env.authenticatedContext(uid, { email, auth_time: sekarang() }).storage();
const gbr = { contentType: "image/jpeg" };
const kecil = new Uint8Array(10);

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "isl-uji-aturan",
    firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync(new URL("../../storage.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 9199 },
  });
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, "pengguna/uid-a"), { email: "a@isl.test", peran: "dj", status: "aktif", kelompokDJ: "kt" });
    await setDoc(doc(db, "pengguna/uid-k"), { email: "k@isl.test", peran: "dj", status: "aktif", kelompokDJ: "kt" });
    await setDoc(doc(db, "pengguna/uid-c"), { email: "c@isl.test", peran: "dj", status: "aktif", kelompokDJ: "kt" });
    await setDoc(doc(db, "dj_kelompok/kt"), { nama: "KT", kepala: ["uid-k"] });
    await setDoc(doc(db, "pengguna/uid-b"), { email: "b@isl.test", peran: "dj", status: "aktif", kelompokDJ: "lain" });
    const s = c.storage();
    await uploadBytes(ref(s, "dailyjob/kt/driver/j1/foto.jpg"), kecil, gbr);
    await uploadBytes(ref(s, "dailyjob/kt/dana/uid-a/d1/nota.jpg"), kecil, gbr);
  });
});
after(async () => { await env.cleanup(); });

describe("Storage Daily Job: driver/ dan dana/", () => {
  const a = () => st("uid-a", "a@isl.test"), b = () => st("uid-b", "b@isl.test"), m = () => st("uid-m", MASTER);
  it("driver: anggota dan master membaca; kelompok lain ditolak", async () => {
    await assertSucceeds(getBytes(ref(a(), "dailyjob/kt/driver/j1/foto.jpg")));
    await assertSucceeds(getBytes(ref(m(), "dailyjob/kt/driver/j1/foto.jpg")));
    await assertFails(getBytes(ref(b(), "dailyjob/kt/driver/j1/foto.jpg")));
  });
  it("driver: tidak ada yang menulis dari klien, master pun", async () => {
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/driver/j1/baru.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(m(), "dailyjob/kt/driver/j1/baru.jpg"), kecil, gbr));
  });
  const k = () => st("uid-k", "k@isl.test"), c = () => st("uid-c", "c@isl.test");
  const N = "dailyjob/kt/dana/uid-a/d1/nota.jpg";
  it("dana: pemilik unggah ke foldernya sendiri dan membaca; rekan sekelompok dan kelompok lain ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d2/nota.jpg"), kecil, gbr));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d2/nota.pdf"), kecil, { contentType: "application/pdf" }));
    await assertSucceeds(getBytes(ref(a(), N)));
    await assertFails(getBytes(ref(c(), N)));
    await assertFails(getBytes(ref(b(), N)));
    await assertFails(uploadBytes(ref(b(), "dailyjob/kt/dana/uid-b/d2/x.jpg"), kecil, gbr));
  });
  it("dana: tidak bisa unggah ke folder akun lain", async () => {
    await assertFails(uploadBytes(ref(c(), "dailyjob/kt/dana/uid-a/d3/x.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(k(), "dailyjob/kt/dana/uid-a/d3/x.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(m(), "dailyjob/kt/dana/uid-a/d3/x.jpg"), kecil, gbr));
  });
  it("dana: kepala kelompok dan master membaca", async () => {
    await assertSucceeds(getBytes(ref(k(), N)));
    await assertSucceeds(getBytes(ref(m(), N)));
  });
  it("dana: hanya membuat path baru, tidak menimpa", async () => {
    await assertFails(uploadBytes(ref(a(), N), kecil, gbr));
  });
  it("dana: jenis selain gambar/PDF dan di atas 5 MB ditolak", async () => {
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d2/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d2/besar.jpg"), new Uint8Array(5 * 1024 * 1024 + 1), gbr));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d2/lima.jpg"), new Uint8Array(4.5 * 1024 * 1024), gbr));
  });
  it("lampiran biasa dailyjob tetap: anggota menulis 4 MB, kelompok lain ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/job1/lampiran.pdf"), kecil, { contentType: "application/pdf" }));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/umum.pdf"), kecil, { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(b(), "dailyjob/kt/job1/x.pdf"), kecil, { contentType: "application/pdf" }));
  });
  it("gambar hanya format raster: SVG dan HTML ditolak (audit 17 Des 2026)", async () => {
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/job1/x.svg"), kecil, { contentType: "image/svg+xml" }));
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/uid-a/d4/x.svg"), kecil, { contentType: "image/svg+xml" }));
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/job1/x.html"), kecil, { contentType: "text/html" }));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/job1/x.png"), kecil, { contentType: "image/png" }));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/job1/x.webp"), kecil, { contentType: "image/webp" }));
  });
});

describe("Storage Absensi: foto absen dan lampiran dinas", () => {
  const kar = () => st("uid-kar", "kar@isl.test"), lain = () => st("uid-lain", "lain@isl.test"), hrd = () => st("uid-hrd", "hrd@isl.test"), m = () => st("uid-m", MASTER);
  const F = "absensi/uid-kar/2026-12-11/masuk-1765440000000.jpg", D = "absensi_dinas/uid-kar/d1/surat.pdf";
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "pengguna/uid-kar"), { email: "kar@isl.test", peran: "sales", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-lain"), { email: "lain@isl.test", peran: "dj", status: "aktif", kelompokDJ: "kt" });
      await setDoc(doc(db, "pengguna/uid-hrd"), { email: "hrd@isl.test", peran: "hrd", status: "aktif" });
      await uploadBytes(ref(c.storage(), "absensi/uid-kar/2026-12-10/masuk-1765350000000.jpg"), kecil, gbr);
      await uploadBytes(ref(c.storage(), D), kecil, { contentType: "application/pdf" });
    });
  });
  it("foto: pemilik membuat path baru; tidak menimpa; milik orang lain dan nama lain ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(kar(), F), kecil, gbr));
    await assertFails(uploadBytes(ref(kar(), F), kecil, gbr));
    await assertFails(uploadBytes(ref(lain(), "absensi/uid-kar/2026-12-12/masuk-1765526400000.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(m(), "absensi/uid-kar/2026-12-12/masuk-1765526400000.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(kar(), "absensi/uid-kar/2026-12-12/lain.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(kar(), "absensi/uid-kar/kemarin/masuk-1765526400000.jpg"), kecil, gbr));
    for (const n of ["masuk.jpg", "masuk-ulang.jpg", "pulang-12.jpg", "masuk-1765526400000.png", "masuk-1765526400000.jpg.exe"]) await assertFails(uploadBytes(ref(kar(), "absensi/uid-kar/2026-12-12/" + n), kecil, gbr));
    await assertSucceeds(uploadBytes(ref(kar(), "absensi/uid-kar/2026-12-11/masuk-1765440999999.jpg"), kecil, gbr)); // percobaan baru = nama baru
  });
  it("foto: di atas 1 MB atau bukan gambar ditolak", async () => {
    await assertFails(uploadBytes(ref(kar(), "absensi/uid-kar/2026-12-13/masuk-1765612800000.jpg"), new Uint8Array(1024 * 1024 + 1), gbr));
    await assertFails(uploadBytes(ref(kar(), "absensi/uid-kar/2026-12-13/pulang-1765612800000.jpg"), kecil, { contentType: "application/pdf" }));
  });
  it("foto: baca oleh pemilik, HRD, master; akun lain ditolak", async () => {
    const p = "absensi/uid-kar/2026-12-10/masuk-1765350000000.jpg";
    for (const s of [kar(), hrd(), m()]) await assertSucceeds(getBytes(ref(s, p)));
    await assertFails(getBytes(ref(lain(), p)));
  });
  it("dinas: pemilik unggah gambar/PDF maks. 5 MB; baca pemilik, HRD, master", async () => {
    await assertSucceeds(uploadBytes(ref(kar(), "absensi_dinas/uid-kar/d2/foto.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(kar(), "absensi_dinas/uid-kar/d2/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(lain(), "absensi_dinas/uid-kar/d3/foto.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(kar(), D), kecil, { contentType: "application/pdf" }));
    for (const s of [kar(), hrd(), m()]) await assertSucceeds(getBytes(ref(s, D)));
    await assertFails(getBytes(ref(lain(), D)));
  });
});

describe("Storage Absensi: lampiran lembur", () => {
  const kar = () => st("uid-kar", "kar@isl.test"), lain = () => st("uid-lain", "lain@isl.test"), P = "absensi_lembur/uid-kar/l1/surat.pdf", pdf = { contentType: "application/pdf" };
  it("pemilik membuat sekali; akun lain, tipe lain, dan timpa ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(kar(), P), kecil, pdf));
    await assertFails(uploadBytes(ref(kar(), P), kecil, pdf));
    await assertFails(uploadBytes(ref(kar(), "absensi_lembur/uid-kar/l1/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(lain(), "absensi_lembur/uid-kar/l2/surat.pdf"), kecil, pdf));
    await assertFails(getBytes(ref(lain(), P)));
  });
});

describe("Storage Biaya sistem: bukti top up", () => {
  const m = () => st("uid-m", MASTER), adm = () => st("uid-adm", "adm@isl.test"), sal = () => st("uid-sal", "sal@isl.test");
  const pdf = { contentType: "application/pdf" };
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "pengguna/uid-adm"), { email: "adm@isl.test", peran: "admin", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-sal"), { email: "sal@isl.test", peran: "sales", status: "aktif" });
      await uploadBytes(ref(c.storage(), "biaya_topup/uid-adm/lama.pdf"), kecil, pdf);
    });
  });
  it("master dan admin mengunggah ke folder uid sendiri (jpg/png/webp/pdf) dan membaca", async () => {
    await assertSucceeds(uploadBytes(ref(m(), "biaya_topup/uid-m/a.jpg"), kecil, gbr));
    await assertSucceeds(uploadBytes(ref(m(), "biaya_topup/uid-m/b.pdf"), kecil, pdf));
    await assertSucceeds(uploadBytes(ref(adm(), "biaya_topup/uid-adm/c.png"), kecil, { contentType: "image/png" }));
    await assertSucceeds(uploadBytes(ref(adm(), "biaya_topup/uid-adm/d.webp"), kecil, { contentType: "image/webp" }));
    await assertSucceeds(getBytes(ref(adm(), "biaya_topup/uid-adm/lama.pdf"))); await assertSucceeds(getBytes(ref(m(), "biaya_topup/uid-adm/lama.pdf")));
  });
  it("folder uid orang lain, peran lain, tipe/ukuran/nama salah, dan menimpa ditolak", async () => {
    await assertFails(uploadBytes(ref(m(), "biaya_topup/uid-adm/x.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(sal(), "biaya_topup/uid-sal/x.jpg"), kecil, gbr)); await assertFails(getBytes(ref(sal(), "biaya_topup/uid-adm/lama.pdf")));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/x.gif"), kecil, { contentType: "image/gif" }));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/besar.jpg"), new Uint8Array(5 * 1024 * 1024 + 1), gbr));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/lama.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/x.exe"), kecil, gbr));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/palsu.pdf"), kecil, gbr)); // tipe tidak cocok ekstensi
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/palsu.jpg"), kecil, pdf));
    await assertFails(uploadBytes(ref(adm(), "biaya_topup/uid-adm/palsu.png"), kecil, gbr));
  });
});

describe("Storage quotation: PDF hanya pemilik/staf; dokumen customer tidak ditimpa sales", () => {
  const m = () => st("uid-m", MASTER), adm = () => st("uid-adm", "adm@isl.test"), sal = () => st("uid-sal", "sal@isl.test"), sal2 = () => st("uid-sal2", "sal2@isl.test"), lih = () => st("uid-lih", "lih@isl.test");
  const pdf = { contentType: "application/pdf" };
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "pengguna/uid-adm"), { email: "adm@isl.test", peran: "admin", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-sal"), { email: "sal@isl.test", peran: "sales", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-sal2"), { email: "sal2@isl.test", peran: "sales", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-lih"), { email: "lih@isl.test", peran: "lihat", status: "aktif" });
      await setDoc(doc(db, "qt_quotations/qsal"), { pemilikUid: "uid-sal", status: "terkirim" });
      await setDoc(doc(db, "qt_riwayat/rwsal"), { pemilikUid: "uid-sal" });
      const s = c.storage();
      for (const p of ["quotation_pdf/qsal.pdf", "quotation_riwayat/rwsal.pdf", "dokumen/dok_customer/c1/1_a.pdf"]) await uploadBytes(ref(s, p), kecil, pdf);
    });
  });
  it("quotation_pdf: pemilik, staf, dan lihat saja membaca; sales lain ditolak", async () => {
    for (const s of [sal(), m(), adm(), lih()]) await assertSucceeds(getBytes(ref(s, "quotation_pdf/qsal.pdf")));
    await assertFails(getBytes(ref(sal2(), "quotation_pdf/qsal.pdf")));
    await assertFails(listAll(ref(sal(), "quotation_pdf")));
  });
  it("quotation_pdf: pemilik menulis PDF dan -final; sales lain dan lihat saja ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(sal(), "quotation_pdf/qsal.pdf"), kecil, pdf));
    await assertSucceeds(uploadBytes(ref(sal(), "quotation_pdf/qsal-final.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(sal2(), "quotation_pdf/qsal.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(sal2(), "quotation_pdf/qtidakada.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(lih(), "quotation_pdf/qsal.pdf"), kecil, pdf));
    await assertSucceeds(uploadBytes(ref(adm(), "quotation_pdf/qsal.pdf"), kecil, pdf));
  });
  it("quotation_riwayat: sales membuat baru, tidak menimpa; sales lain tidak membaca", async () => {
    await assertSucceeds(uploadBytes(ref(sal2(), "quotation_riwayat/rwbaru.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(sal2(), "quotation_riwayat/rwsal.pdf"), kecil, pdf));
    await assertSucceeds(getBytes(ref(sal(), "quotation_riwayat/rwsal.pdf")));
    await assertFails(getBytes(ref(sal2(), "quotation_riwayat/rwsal.pdf")));
  });
  it("dokumen customer: akun aktif membaca; sales menambah berkas baru tetapi tidak menimpa", async () => {
    await assertSucceeds(getBytes(ref(sal2(), "dokumen/dok_customer/c1/1_a.pdf")));
    await assertSucceeds(uploadBytes(ref(sal(), "dokumen/dok_customer/c1/2_b.pdf"), kecil, pdf));
    await assertFails(uploadBytes(ref(sal(), "dokumen/dok_customer/c1/1_a.pdf"), kecil, pdf));
    await assertSucceeds(uploadBytes(ref(adm(), "dokumen/dok_customer/c1/1_a.pdf"), kecil, pdf));
  });
});

describe("Storage tarif_sumber: dokumen sumber tarif vendor (master/admin)", () => {
  const m = () => st("uid-m", MASTER), adm = () => st("uid-adm", "adm@isl.test"), sal = () => st("uid-sal", "sal@isl.test"), lih = () => st("uid-lih", "lih@isl.test"), mnt = () => st("uid-mnt", "mnt@isl.test");
  const pdf = { contentType: "application/pdf" }, xlsx = { contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "pengguna/uid-adm"), { email: "adm@isl.test", peran: "admin", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-sal"), { email: "sal@isl.test", peran: "sales", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-lih"), { email: "lih@isl.test", peran: "lihat", status: "aktif" });
      await setDoc(doc(db, "pengguna/uid-mnt"), { email: "mnt@isl.test", peran: "admin", status: "menunggu" });
      await uploadBytes(ref(c.storage(), "tarif_sumber/k1/lama.pdf"), kecil, pdf);
    });
  });
  it("master dan admin mengunggah (foto, PDF, Excel, CSV) dan membaca", async () => {
    await assertSucceeds(uploadBytes(ref(m(), "tarif_sumber/k1/a.jpg"), kecil, gbr));
    await assertSucceeds(uploadBytes(ref(adm(), "tarif_sumber/k1/b.pdf"), kecil, pdf));
    await assertSucceeds(uploadBytes(ref(adm(), "tarif_sumber/k1/c.xlsx"), kecil, xlsx));
    await assertSucceeds(uploadBytes(ref(m(), "tarif_sumber/k1/d.csv"), kecil, { contentType: "text/csv" }));
    await assertSucceeds(getBytes(ref(adm(), "tarif_sumber/k1/lama.pdf"))); await assertSucceeds(getBytes(ref(m(), "tarif_sumber/k1/lama.pdf")));
  });
  it("sales, lihat saja, dan admin menunggu tidak bisa membaca maupun mengunggah", async () => {
    for (const s of [sal(), lih(), mnt()]) {
      await assertFails(getBytes(ref(s, "tarif_sumber/k1/lama.pdf")));
      await assertFails(uploadBytes(ref(s, "tarif_sumber/k1/x.pdf"), kecil, pdf));
    }
  });
  it("tipe salah, terlalu besar, dan menimpa ditolak; hapus hanya master", async () => {
    await assertFails(uploadBytes(ref(adm(), "tarif_sumber/k1/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(adm(), "tarif_sumber/k1/besar.pdf"), new Uint8Array(4 * 1024 * 1024 + 1), pdf));
    await assertFails(uploadBytes(ref(adm(), "tarif_sumber/k1/lama.pdf"), kecil, pdf));
    const { deleteObject } = await import("firebase/storage");
    await assertFails(deleteObject(ref(adm(), "tarif_sumber/k1/lama.pdf")));
    await assertSucceeds(deleteObject(ref(m(), "tarif_sumber/k1/lama.pdf")));
  });
});

describe("Storage tolak bawaan dan match per folder (28 Des 2026)", () => {
  const m = () => st("uid-m", MASTER), adm = () => st("uid-adm", "adm@isl.test"), sal = () => st("uid-sal", "sal@isl.test"), dj = () => st("uid-a", "a@isl.test"), mnt = () => st("uid-mnt", "mnt@isl.test");
  const F = ["open_yard", "vendor_dokumen", "profil_fasilitas"], tanpaLogin = () => env.unauthenticatedContext().storage();
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => { for (const f of [...F, "folder_baru", "dokumen"]) await uploadBytes(ref(c.storage(), `${f}/x1/a.jpg`), kecil, gbr); });
  });
  it("folder yang tidak terdaftar ditolak untuk semua, master pun", async () => {
    for (const s of [m(), adm(), sal(), tanpaLogin()]) { await assertFails(getBytes(ref(s, "folder_baru/x1/a.jpg"))); await assertFails(uploadBytes(ref(s, "folder_baru/x1/b.jpg"), kecil, gbr)); }
    await assertFails(uploadBytes(ref(m(), "di-akar.jpg"), kecil, gbr));
  });
  it("berkas Master Rate: akun aktif membuka, admin mengunggah; sales, Daily Job, menunggu, dan tanpa login ditolak sesuai haknya", async () => {
    for (const f of F) {
      await assertSucceeds(getBytes(ref(sal(), `${f}/x1/a.jpg`))); await assertSucceeds(uploadBytes(ref(adm(), `${f}/x1/b.jpg`), kecil, gbr));
      await assertFails(uploadBytes(ref(sal(), `${f}/x1/c.jpg`), kecil, gbr)); await assertFails(uploadBytes(ref(adm(), `${f}/x1/d.svg`), kecil, { contentType: "image/svg+xml" }));
      for (const s of [dj(), mnt(), tanpaLogin()]) await assertFails(getBytes(ref(s, `${f}/x1/a.jpg`)));
    }
  });
  it("daftar isi folder hanya staf: sales tidak bisa menelusuri dokumen orang lain", async () => {
    for (const f of [...F, "dokumen"]) { await assertFails(listAll(ref(sal(), `${f}/x1`))); await assertSucceeds(listAll(ref(adm(), `${f}/x1`))); }
  });
  it("diagnostik hanya master; klaim master setara email master", async () => {
    const png = { contentType: "image/png" }, k = (v) => env.authenticatedContext("uid-klaim", { email: "lain@isl.test", auth_time: sekarang(), master: v }).storage();
    await assertSucceeds(uploadBytes(ref(m(), "diagnostik/uji.png"), kecil, png)); await assertFails(uploadBytes(ref(adm(), "diagnostik/uji2.png"), kecil, png));
    await assertSucceeds(uploadBytes(ref(k(true), "vendor_rahasia/v1/a.pdf"), kecil, { contentType: "application/pdf" })); await assertFails(getBytes(ref(k(false), "vendor_rahasia/v1/a.pdf")));
  });
});
