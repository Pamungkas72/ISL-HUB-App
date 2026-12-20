// Cloud Function: master mengatur kata sandi akun lain (Firebase hanya mengizinkannya dari server).
require("firebase-functions/v2").setGlobalOptions({ maxInstances: 5, cpu: "gcf_gen1" }); // kuota CPU region 20 vCPU: deploy menyalakan semua fungsi serentak, 1 vCPU per fungsi melewati batas
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
admin.initializeApp();
const { gantiUsername } = require("./akun-username");

// Galat tak terduga: klien hanya menerima kodenya, rinciannya di log fungsi (review keamanan 14 Des 2026).
const onCallJelas = (opsi, fn) => onCall(opsi, async (req) => { try { return await fn(req); } catch (er) { if (er instanceof HttpsError) throw er; console.error(er); throw new HttpsError("internal", `Galat di server (${er.code || "tak dikenal"}). Rincian ada di log fungsi.`); } });

const EMAIL_MASTER = "codcodan1@gmail.com"; // sama dengan isMaster() di firestore.rules
const BATAS_SESI_DETIK = 87000; // 24 jam 10 menit, sama dengan sesiBerlaku()

exports.aturKataSandi = onCall({ region: "asia-southeast2" }, async (req) => {
  const a = req.auth;
  if (!a || String(a.token.email || "").toLowerCase() !== EMAIL_MASTER || Date.now() / 1000 - a.token.auth_time > BATAS_SESI_DETIK)
    throw new HttpsError("permission-denied", "Hanya master.");
  const uid = String((req.data && req.data.uid) || ""), sandi = String((req.data && req.data.sandi) || "");
  if (!uid || sandi.length < 8 || sandi.length > 128) throw new HttpsError("invalid-argument", "Kata sandi 8 sampai 128 karakter.");
  const profil = await admin.firestore().doc(`pengguna/${uid}`).get();
  if (!profil.exists) throw new HttpsError("not-found", "Akun tidak ada di daftar aplikasi.");
  const email = String(profil.get("email") || "").toLowerCase();
  if (email === EMAIL_MASTER) throw new HttpsError("permission-denied", "Akun master tidak diatur dari sini.");
  await admin.auth().updateUser(uid, { password: sandi });
  await admin.auth().revokeRefreshTokens(uid); // sesi lama akun itu berakhir
  await admin.firestore().collection("pengguna_log").add({ uid, email, aksi: "atur-sandi", dari: null, ke: null, oleh: a.token.email, waktu: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true };
});
// Master menghapus akun permanen: profil, sales_publik, dan login Firebase Authentication sekaligus.
exports.hapusAkun = onCallJelas({ region: "asia-southeast2" }, async (req) => {
  const a = req.auth;
  if (!a || String(a.token.email || "").toLowerCase() !== EMAIL_MASTER || Date.now() / 1000 - a.token.auth_time > BATAS_SESI_DETIK)
    throw new HttpsError("permission-denied", "Hanya master.");
  const uid = String((req.data && req.data.uid) || "");
  if (!uid) throw new HttpsError("invalid-argument", "uid kosong.");
  const ref = admin.firestore().doc(`pengguna/${uid}`), profil = await ref.get();
  const email = String(profil.get("email") || "").toLowerCase();
  if (email === EMAIL_MASTER || uid === a.uid) throw new HttpsError("permission-denied", "Akun master tidak bisa dihapus.");
  await admin.auth().deleteUser(uid).catch((err) => { if (err.code !== "auth/user-not-found") throw err; });
  await admin.firestore().doc(`sales_publik/${uid}`).delete();
  const kunciLogin = [...new Set([...(profil.get("alias") || []), ...(profil.get("username") ? [`u_${profil.get("username")}`] : [])])]; // lepas username dan alias login agar bisa dipakai akun lain
  await Promise.all(kunciLogin.map((k) => admin.firestore().doc(`dj_login/${k}`).delete().catch(() => {})));
  await ref.delete();
  await admin.firestore().collection("pengguna_log").add({ uid, email, aksi: "hapus", dari: { peran: profil.get("peran") ?? null, status: profil.get("status") ?? null }, ke: null, oleh: a.token.email, waktu: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true };
});
// Master mengubah nama, username, email login, dan WhatsApp akun (email login hanya bisa diganti dari server). Akun master sendiri: hanya nama, username, WhatsApp.
exports.ubahAkun = onCallJelas({ region: "asia-southeast2" }, async (req) => {
  const a = req.auth;
  if (!a || String(a.token.email || "").toLowerCase() !== EMAIL_MASTER || Date.now() / 1000 - a.token.auth_time > BATAS_SESI_DETIK)
    throw new HttpsError("permission-denied", "Hanya master.");
  const d = req.data || {}, uid = String(d.uid || ""), nama = String(d.nama || "").trim().slice(0, 80), email = String(d.email || "").trim().toLowerCase(), telepon = String(d.telepon || "").trim().slice(0, 20);
  const dirinya = uid === a.uid, ref = admin.firestore().doc(`pengguna/${uid}`), profil = await ref.get();
  if (!uid || !nama || (!dirinya && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new HttpsError("invalid-argument", "Nama dan email wajib valid.");
  if (!profil.exists && !dirinya) throw new HttpsError("not-found", "Akun tidak ada di daftar aplikasi.");
  const lama = dirinya ? EMAIL_MASTER : String(profil.get("email") || "").toLowerCase();
  if (dirinya ? email && email !== EMAIL_MASTER : lama === EMAIL_MASTER) throw new HttpsError("permission-denied", "Email dan peran akun master tidak diubah dari sini.");
  if (d.username !== undefined) await gantiUsername(admin.firestore(), admin.firestore.FieldValue, { uid, lama: profil.exists ? profil.get("username") || "" : "", baru: d.username, email: lama, alias: profil.exists ? profil.get("alias") : [] }); // sebelum nama: galat username membatalkan semuanya
  if (!dirinya && email !== lama) { await admin.auth().updateUser(uid, { email }); await admin.auth().revokeRefreshTokens(uid); }
  const isi = { nama, email: lama === EMAIL_MASTER ? lama : email, telepon: telepon || admin.firestore.FieldValue.delete() };
  if (profil.exists) await ref.update(isi); else await ref.set({ ...isi, peran: "master", status: "aktif" }); // nama_akun, sales_publik, dan catatan lama disusul pemicu sinkronNamaAkun
  await admin.firestore().collection("pengguna_log").add({ uid, email: isi.email, aksi: "ubah", dari: { nama: profil.get("nama") ?? null, email: lama }, ke: { nama, email: isi.email }, oleh: a.token.email, waktu: admin.firestore.FieldValue.serverTimestamp() });
  return { ok: true };
});
// Waktu login terakhir tiap akun (hanya master dan admin aktif); data ada di Firebase Authentication, bukan di Firestore.
exports.loginTerakhir = onCallJelas({ region: "asia-southeast2" }, async (req) => {
  const a = req.auth; if (!a) throw new HttpsError("unauthenticated", "Masuk dulu.");
  let ok = String(a.token.email || "").toLowerCase() === EMAIL_MASTER;
  if (!ok) { const p = await admin.firestore().doc(`pengguna/${a.uid}`).get(); ok = p.get("peran") === "admin" && p.get("status") === "aktif"; }
  if (!ok) throw new HttpsError("permission-denied", "Hanya master dan admin.");
  const masuk = {};
  for (let r = await admin.auth().listUsers(1000); ; r = await admin.auth().listUsers(1000, r.pageToken)) { r.users.forEach((u) => { if (u.metadata.lastSignInTime) masuk[u.uid] = new Date(u.metadata.lastSignInTime).toISOString(); }); if (!r.pageToken) break; }
  return { masuk };
});
Object.assign(exports, require("./nama-akun"));
Object.assign(exports, require("./passkey")); // login passkey (WebAuthn)
Object.assign(exports, require("./absensi")); // absensi karyawan: putus dinas, daftar, terjadwal
Object.assign(exports, require("./absen-depo")); // absen masuk/pulang/dinas untuk layar ISL HUB dan DEPO + tim depo
Object.assign(exports, require("./biaya")); // biaya sistem: saldo Google Cloud (Budget, pemakaian, notifikasi)
exports.notifDailyJob = require("./dailyjob").notifDailyJob;
exports.ingatkanPicDJ = require("./dailyjob-ingatkan").ingatkanPicDJ;
exports.notifDanaDJ = require("./dailyjob-dana").notifDanaDJ; // push pengajuan dana (dj_dana)
Object.assign(exports, require("./dailyjob-akun"));
exports.cariLogin = require("./login-cari").cariLogin;
exports.cekUsernameDj = require("./login-cari").cekUsernameDj;
exports.cerminKopDokumen = require("./dok-kop").cerminKopDokumen; // cermin kop dan cap ke dok_kop/umum untuk akun Daily Job saja
exports.cerminRingkasQt = require("./qt-ringkas-cermin").cerminRingkasQt; // cermin ringkas quotation ke qt_ringkas untuk login cepat
exports.isiRingkasQt = require("./qt-ringkas-cermin").isiRingkasQt; // isi ringkas sekali jalan, dipicu klien master/admin bila jumlah beda
exports.cekUsernameDaftar = require("./username-akun").cekUsernameDaftar;
exports.aturUsernameSaya = require("./username-akun").aturUsernameSaya;
exports.emailCustomerDailyJob = require("./dailyjob-email").emailCustomerDailyJob;
Object.assign(exports, require("./dailyjob-vendor-trigger"));
Object.assign(exports, require("./dailyjob-email-kirim"));
Object.assign(exports, { kirimLaporanBerkala: require("./notif-laporan-jalan").kirimLaporanBerkala, laporanUji: require("./notif-laporan-jalan").laporanUji });
Object.assign(exports, { hitungRuteUJ: require("./hitung-rute").hitungRuteUJ, ujiKunciGoogle: require("./hitung-rute").ujiKunciGoogle, statusKunciGoogle: require("./hitung-rute").statusKunciGoogle, petaRuteUJ: require("./peta-rute").petaRuteUJ });
Object.assign(exports, { hitungJarakMR: require("./master-rute").hitungJarakMR });
Object.assign(exports, { geocodeAlamat: require("./geocode").geocodeAlamat });
exports.tarifVendorDariJob = require("./master-rute-vendor").tarifVendorDariJob;
// Tautan driver/pantau tanpa login, nomor dokumen, dan pemicu snapshot/rate job Tracking.
const T = require("./dailyjob-tautan");
exports.djBagiBerkas = require("./bagi-berkas").djBagiBerkas; // berkas tautan /j/ dan /b/ lewat server (temuan #16)
Object.assign(exports, { djTautan: T.djTautan, djDriver: T.djDriver, djPantau: T.djPantau, djNomor: T.djNomor, kirimDariJobTracking: require("./dailyjob-kirim-trigger").kirimDariJobTracking });
