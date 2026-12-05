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
