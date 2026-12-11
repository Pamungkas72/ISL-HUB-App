// Tes aturan Storage Daily Job (driver/ dan dana/). Jalankan: firebase emulators:exec --only firestore,storage "npm --prefix tests/rules run test:storage"
import { describe, it, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { ref, uploadBytes, getBytes } from "firebase/storage";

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
