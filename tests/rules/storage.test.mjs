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
    await setDoc(doc(db, "pengguna/uid-b"), { email: "b@isl.test", peran: "dj", status: "aktif", kelompokDJ: "lain" });
    const s = c.storage();
    await uploadBytes(ref(s, "dailyjob/kt/driver/j1/foto.jpg"), kecil, gbr);
    await uploadBytes(ref(s, "dailyjob/kt/dana/d1/nota.jpg"), kecil, gbr);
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
  it("dana: anggota mengunggah gambar/PDF dan membaca; kelompok lain ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/d2/nota.jpg"), kecil, gbr));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/d2/nota.pdf"), kecil, { contentType: "application/pdf" }));
    await assertSucceeds(getBytes(ref(a(), "dailyjob/kt/dana/d1/nota.jpg")));
    await assertSucceeds(getBytes(ref(m(), "dailyjob/kt/dana/d1/nota.jpg")));
    await assertFails(getBytes(ref(b(), "dailyjob/kt/dana/d1/nota.jpg")));
    await assertFails(uploadBytes(ref(b(), "dailyjob/kt/dana/d2/x.jpg"), kecil, gbr));
  });
  it("dana: hanya membuat path baru, tidak menimpa (anggota maupun master)", async () => {
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/d1/nota.jpg"), kecil, gbr));
    await assertFails(uploadBytes(ref(m(), "dailyjob/kt/dana/d1/nota.jpg"), kecil, gbr));
  });
  it("dana: jenis selain gambar/PDF dan di atas 5 MB ditolak", async () => {
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/d2/x.zip"), kecil, { contentType: "application/zip" }));
    await assertFails(uploadBytes(ref(a(), "dailyjob/kt/dana/d2/besar.jpg"), new Uint8Array(5 * 1024 * 1024 + 1), gbr));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/dana/d2/lima.jpg"), new Uint8Array(4.5 * 1024 * 1024), gbr));
  });
  it("lampiran biasa dailyjob tetap: anggota menulis 4 MB, kelompok lain ditolak", async () => {
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/job1/lampiran.pdf"), kecil, { contentType: "application/pdf" }));
    await assertSucceeds(uploadBytes(ref(a(), "dailyjob/kt/umum.pdf"), kecil, { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(b(), "dailyjob/kt/job1/x.pdf"), kecil, { contentType: "application/pdf" }));
  });
});
