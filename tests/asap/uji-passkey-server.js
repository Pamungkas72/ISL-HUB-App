// Uji fungsi murni passkey (tanpa Firebase): origin yang diizinkan dan hak kelola.
const assert = require("assert"), Module = require("module"), asli = Module._load;
Module._load = function (req, ...r) { return req === "firebase-functions/v2/https" ? { HttpsError: Error } : asli.call(this, req, ...r); }; // CI tidak memasang dependensi functions
const { originDiizinkan: o, bolehKelolaLain: k, EMAIL_MASTER } = require("../../functions/passkey-util");
const web = "system-marketing-bd-isl-2026.web.app";
assert.deepStrictEqual(o(`https://${web}`, ""), { origin: `https://${web}`, rpID: web });
assert.strictEqual(o("https://system-marketing-bd-isl-2026.firebaseapp.com", "").rpID, "system-marketing-bd-isl-2026.firebaseapp.com");
assert.strictEqual(o("http://localhost:5000", "").rpID, "localhost");
assert.strictEqual(o(`http://${web}`, ""), null, "http non-localhost ditolak");
assert.strictEqual(o("https://jahat.com", ""), null);
assert.strictEqual(o(`https://${web}.jahat.com`, ""), null);
assert.strictEqual(o(undefined, ""), null);
assert.strictEqual(o("bukan-url", ""), null);
assert.strictEqual(o("https://hub.isl.co.id", "hub.isl.co.id, lain.com").rpID, "hub.isl.co.id");
assert.strictEqual(o("https://hub.isl.co.id", ""), null);
const T = (email, master) => ({ email, master }), anggota = { peran: "sales", email: "s@b.c" }, admin = { peran: "admin", status: "aktif" };
assert.strictEqual(k(T(EMAIL_MASTER.toUpperCase()), null, null), true);
assert.strictEqual(k(T("lain@b.c", true), null, null), true, "klaim master");
assert.strictEqual(k(T("lain@b.c", "true"), null, anggota), false, "klaim bukan true ditolak");
for (const s of [{ peran: "master" }, { peran: "admin" }, { peran: "lihat", email: EMAIL_MASTER }, null]) assert.strictEqual(k(T("a@b.c"), admin, s), false, "admin tidak mengurus master, admin lain, atau akun tanpa profil");
assert.strictEqual(k(T("a@b.c"), admin, anggota), true);
assert.strictEqual(k(T("a@b.c"), { peran: "admin", status: "nonaktif" }, anggota), false);
assert.strictEqual(k(T("a@b.c"), { peran: "sales", status: "aktif" }, anggota), false);
assert.strictEqual(k(T("a@b.c"), null, anggota), false);
console.log("uji-passkey-server: lulus");
