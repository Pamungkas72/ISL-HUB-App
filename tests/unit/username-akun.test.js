// Jalankan: node tests/unit/username-akun.test.js (Firestore tiruan; username dari email, bentrok, validasi, cek publik, atur sendiri)
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const D = {}; // path -> data (Firestore tiruan)
const hapus = Symbol("hapus");
const ref = (p) => ({ path: p, get: async () => ({ exists: p in D, id: p.split("/").pop(), data: () => D[p], get: (k) => (D[p] || {})[k], ref: ref(p) }), set: async (v) => { D[p] = v; }, update: async (v) => { if (!(p in D)) throw new Error("tidak ada " + p); for (const [k, x] of Object.entries(v)) { if (x === hapus) delete D[p][k]; else D[p][k] = x; } }, delete: async () => { delete D[p]; } });
const fakeDb = { doc: ref, collection: (c) => ({ where: (f, _o, v) => ({ get: async () => ({ docs: Object.keys(D).filter((k) => k.startsWith(c + "/") && D[k][f] === v).map((k) => ({ id: k.split("/")[1] })) }) }) }), runTransaction: async (fn) => fn({ get: (r) => r.get(), set: (r, v) => { D[r.path] = v; } }) };
const firestore = Object.assign(() => fakeDb, { Timestamp: { fromMillis: (ms) => ({ ms }) }, FieldValue: { delete: () => hapus } });
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { onCall: (o, f) => f || o, HttpsError } : req === "firebase-admin" ? { firestore, auth: () => ({}) } : asli.call(this, req, ...r); };
const { turunkanUsername, cekUsernameDaftar, aturUsernameSaya } = require("../../functions/username-akun.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const galat = async (f) => { try { await f(); return "ok"; } catch (e) { return e.code; } };
const masuk = (uid, data, email) => { email = email || (D["pengguna/" + uid] || {}).email || "x@y.com"; return { auth: { uid, token: { email, auth_time: Date.now() / 1000 } }, data, rawRequest: { headers: {}, ip: "1.1.1.1" } }; };
(async () => {
  eq("turunan: email biasa", turunkanUsername("Budi.Santoso@gmail.com"), "budi.santoso");
  eq("turunan: karakter tak valid jadi titik, titik beruntun diringkas", turunkanUsername("budi+tes!!x@a.com"), "budi.tes.x");
  eq("turunan: tepi dibersihkan", turunkanUsername("__budi..@a.com"), "budi");
  eq("turunan: maks 30", turunkanUsername("a".repeat(40) + "@a.com").length, 30);
  eq("turunan: kurang dari 3 diisi", turunkanUsername("ab@a.com"), "ab0");
  eq("turunan: kosong jadi user", turunkanUsername("+++@a.com"), "user");
  eq("turunan: hanya angka diberi awalan u (agar tidak dibaca nomor telepon)", turunkanUsername("0812345678@a.com"), "u0812345678");
  eq("kunci login username = dj_login u_<username>", require("../../functions/dailyjob-akun-util").kunciLogin("Budi.Santoso"), "u_budi.santoso");
  D["pengguna/u1"] = { email: "budi.santoso@gmail.com", nama: "Budi", status: "menunggu", peran: null };
  D["pengguna/u2"] = { email: "budi.santoso@kantor.com", nama: "Budi 2", status: "menunggu", peran: null };
  D["pengguna/u3"] = { email: "budi.santoso@lain.com", nama: "Budi 3", status: "aktif", peran: "sales" };
  eq("kosong -> otomatis dari email (akun menunggu)", (await aturUsernameSaya(masuk("u1", { username: "" }))).username, "budi.santoso");
  eq("kunci login dipesan dengan email", D["dj_login/u_budi.santoso"], { email: "budi.santoso@gmail.com" });
  eq("profil memuat username dan alias", [D["pengguna/u1"].username, D["pengguna/u1"].alias], ["budi.santoso", ["u_budi.santoso"]]);
  eq("bentrok -> angka 2", (await aturUsernameSaya(masuk("u2", { username: "" }))).username, "budi.santoso2");
  D["pengguna/u2"].status = "aktif"; // disetujui
  eq("bentrok -> angka 3", (await aturUsernameSaya(masuk("u3", {}))).username, "budi.santoso3");
  eq("sudah punya + kosong: tidak berubah", (await aturUsernameSaya(masuk("u1", { username: "" }))).username, "budi.santoso");
  eq("diisi sendiri, terpakai -> already-exists", await galat(() => aturUsernameSaya(masuk("u2", { username: "BUDI.santoso " }))), "already-exists");
  eq("tidak valid -> invalid-argument", await galat(() => aturUsernameSaya(masuk("u2", { username: "a!" }))), "invalid-argument");
  eq("belum login -> unauthenticated", await galat(() => aturUsernameSaya({ data: {}, rawRequest: {} })), "unauthenticated");
  eq("profil belum ada -> not-found", await galat(() => aturUsernameSaya(masuk("uX", {}))), "not-found");
  eq("menunggu yang sudah punya username tidak boleh mengubah lagi", await galat(() => aturUsernameSaya(masuk("u1", { username: "budi.s" }))), "failed-precondition");
  D["pengguna/u1"].status = "aktif";
  eq("ganti sendiri: kunci lama dihapus, baru dipesan", [(await aturUsernameSaya(masuk("u1", { username: "Budi.S" }))).username, "dj_login/u_budi.santoso" in D, "dj_login/u_budi.s" in D], ["budi.s", false, true]);
  eq("nama lama kembali bebas untuk akun lain", (await aturUsernameSaya(masuk("u2", { username: "budi.santoso" }))).username, "budi.santoso");
  D["pengguna/u4"] = { email: "off@x.com", status: "nonaktif" }; D["pengguna/u5"] = { email: "Tolak@x.com", status: "ditolak" };
  eq("nonaktif tidak boleh", await galat(() => aturUsernameSaya(masuk("u4", { username: "off.off" }))), "permission-denied");
  eq("ditolak tidak boleh", await galat(() => aturUsernameSaya(masuk("u5", { username: "tolak.x" }))), "permission-denied");
  eq("email profil beda dengan token ditolak", await galat(() => aturUsernameSaya(masuk("u3", { username: "baru.xx" }, "orang@lain.com"))), "permission-denied");
  eq("username angka saja (nomor telepon) ditolak", await galat(() => aturUsernameSaya(masuk("u3", { username: "081234567890" }))), "invalid-argument");
  eq("master tanpa dokumen pengguna: dibuat lalu username diatur", (await aturUsernameSaya(masuk("uM", { username: "ega.master" }, "codcodan1@gmail.com"))).username + "|" + D["pengguna/uM"].peran, "ega.master|master");
  eq("cek publik: bebas", await cekUsernameDaftar({ data: { username: "baru.baru" }, rawRequest: { headers: {}, ip: "2.2.2.2" } }), { tersedia: true, saran: "" });
  eq("cek publik: terpakai + saran, tanpa data akun", await cekUsernameDaftar({ data: { username: "budi.santoso" }, rawRequest: { headers: {}, ip: "2.2.2.2" } }), { tersedia: false, saran: "budi.santoso2" });
  eq("cek publik: tidak valid", await galat(() => cekUsernameDaftar({ data: { username: "x" }, rawRequest: { headers: {}, ip: "2.2.2.2" } })), "invalid-argument");
  let hasil = []; for (let i = 0; i < 32; i++) hasil.push(await galat(() => cekUsernameDaftar({ data: { username: "baru.baru" }, rawRequest: { headers: {}, ip: "3.3.3.3" } })));
  eq("cek publik dibatasi per IP (ke-31 ditolak)", [hasil[29], hasil[30]], ["ok", "resource-exhausted"]);
  let ada = 0; for (let i = 0; i < 3001; i++) { try { await cekUsernameDaftar({ data: { username: "tes.tes" }, rawRequest: { headers: {}, ip: "5.5." + (i >> 8) + "." + (i & 255) } }); } catch (e) { if (e.code === "resource-exhausted") ada++; } }
  eq("batas harian global menolak setelah 3000 permintaan", ada >= 1, true);
  process.exit(gagal ? 1 : 0);
})();
