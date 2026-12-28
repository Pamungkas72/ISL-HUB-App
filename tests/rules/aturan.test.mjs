// Tes aturan Firestore per peran (master, admin, sales, lihat saja) di emulator.
// Dijalankan dari repo: firebase emulators:exec --only firestore "npm --prefix tests/rules test"
// Setiap tes menulis ke emulator lokal saja; tidak menyentuh proyek Firebase sungguhan.
import { describe, it, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, getDocs, collection, updateDoc, deleteDoc, deleteField, serverTimestamp, writeBatch } from "firebase/firestore";

const RULES = process.env.ISL_RULES || new URL("../../firestore.rules", import.meta.url);
const MASTER = "codcodan1@gmail.com";
const sekarang = () => Math.floor(Date.now() / 1000);

let env;
// auth_time dipakai aturan sesi (24 jam 10 menit); default = waktu sekarang.
const ctx = (uid, email, authTime = sekarang()) => env.authenticatedContext(uid, { email, auth_time: authTime }).firestore();
const master = () => ctx("uid-master", MASTER);
const admin = () => ctx("uid-admin", "admin@isl.test");
const sales = () => ctx("uid-sales", "sales@isl.test");
const lihat = () => ctx("uid-lihat", "lihat@isl.test");
const djq = () => ctx("uid-djq", "djq@isl.test");       // peran dj + akses eksplisit qt/cu Kelola
const djpolos = () => ctx("uid-djpolos", "djpolos@isl.test");
const djv = () => ctx("uid-djv", "djv@isl.test");       // peran dj + qt Lihat
const lihatq = () => ctx("uid-lihatq", "lihatq@isl.test"); // peran lihat + qt Kelola
const dj1 = () => ctx("uid-dj1", "dj1@isl.test");
const sales2 = () => ctx("uid-sales2", "sales2@isl.test");

const kegiatan = (quotationId, pemilikUid, oleh) => ({ quotationId, pemilikUid, tanggal: "2026-10-30", jenis: "kunjungan", omzet: 0, catatan: "uji", oleh, dibuat: "2026-10-30" });
const volume = (quotationId, pemilikUid, oleh) => ({ quotationId, barisId: "b1", pemilikUid, customerId: "c1", customerNama: "PT Uji", liniKey: "depo", liniNama: "Depo", item: "Stripping", satuan: "per kontainer 20ft", jual: 100000, volume: 2, tanggal: "2026-10-30", catatan: "", oleh, dibuat: "2026-10-30" });

before(async () => {
  env = await initializeTestEnvironment({ projectId: "isl-uji-aturan", firestore: { rules: readFileSync(RULES, "utf8"), host: "127.0.0.1", port: 8080 } });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const isi = (path, data) => setDoc(doc(db, path), data);
    await isi("pengguna/uid-admin", { email: "admin@isl.test", nama: "Admin", peran: "admin", status: "aktif" });
    await isi("pengguna/uid-sales", { email: "sales@isl.test", nama: "Sales", peran: "sales", status: "aktif", kodeSales: "BD" });
    await isi("pengguna/uid-lihat", { email: "lihat@isl.test", nama: "Lihat", peran: "lihat", status: "aktif" });
    await isi("pengguna/uid-dj1", { email: "dj1@isl.test", nama: "DJ1", peran: "sales", status: "aktif", kelompokDJ: "k1" });
    await isi("pengguna/uid-sales2", { email: "sales2@isl.test", nama: "S2", peran: "sales", status: "aktif", kelompokDJ: "k1" });
    await isi("pengguna/uid-anggota", { email: "anggota@dj.isl-hub.app", nama: "Anggota", peran: "dj", status: "aktif", kelompokDJ: "k1", username: "anggota" });
    await isi("dj_login/u_anggota", { email: "anggota@dj.isl-hub.app" });
    await isi("pengguna/uid-dj2", { email: "dj2@isl.test", nama: "DJ2", peran: "lihat", status: "aktif", kelompokDJ: "k2" });
    await isi("dj_job/j-k1", { kelompokId: "k1", judul: "Job k1", status: "baru" });
    await isi("dj_job/j-k2", { kelompokId: "k2", judul: "Job k2", status: "baru" });
    await isi("dj_kelompok/k1", { nama: "Marketing", kepala: ["uid-dj1"] });
    await isi("dj_job/j-akt", { kelompokId: "k1", judul: "Job akt", status: "baru" });
    await isi("dj_bagikan/tokenAktif00000000000001", { jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj1", aktif: true, berlakuSampai: Date.now() + 864e5, unduh: true, snapshot: { judul: "x" } });
    await isi("dj_bagikan/tokenKedaluwarsa000000001", { jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj1", aktif: true, berlakuSampai: Date.now() - 1000, unduh: true, snapshot: { judul: "x" } });
    await isi("dj_bagikan/tokenDicabut00000000000001", { jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj1", aktif: false, berlakuSampai: Date.now() + 864e5, unduh: true, snapshot: { judul: "x" } });
    await isi("pengguna/uid-djq", { email: "djq@isl.test", nama: "DJ Quotation", peran: "dj", status: "aktif", kelompokDJ: "k1", akses: { mr: 0, qt: 2, cu: 2, dj: 2, lg: 0 } });
    await isi("pengguna/uid-djpolos", { email: "djpolos@isl.test", nama: "DJ Polos", peran: "dj", status: "aktif", kelompokDJ: "k1", akses: { mr: 0, qt: 0, cu: 0, dj: 2, lg: 0 } });
    await isi("pengguna/uid-djv", { email: "djv@isl.test", nama: "DJ Lihat", peran: "dj", status: "aktif", kelompokDJ: "k1", akses: { mr: 0, qt: 1, cu: 0, dj: 2, lg: 0 } });
    await isi("pengguna/uid-lihatq", { email: "lihatq@isl.test", nama: "Lihat Kelola", peran: "lihat", status: "aktif", akses: { qt: 2, cu: 2 } });
    await isi("master_tarif/t-uji", { nama: "Tarif uji", hargaMin: 1000 });
    await isi("qt_quotations/q-djq", { pemilikUid: "uid-djq", status: "draf", customerId: "c1", baris: [] });
    await isi("pengguna/uid-pending", { email: "pending@isl.test", nama: "Pendaftar", peranDiminta: "sales", peran: null, status: "menunggu" });
    await isi("qt_quotations/q-sales", { pemilikUid: "uid-sales", status: "disetujui", nomor: "001/QL", customerId: "c1", baris: [] });
    await isi("qt_quotations/q-draf-sales", { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] });
    await isi("qt_quotations/q-admin", { pemilikUid: "uid-admin", status: "disetujui", nomor: "002/QL", customerId: "c1", baris: [] });
    await isi("qt_templates/t-sales", { pemilikUid: "uid-sales", nama: "Template sales" });
    await isi("qt_templates/t-admin", { pemilikUid: "uid-admin", nama: "Template admin" });
    // fixture khusus uji penghapusan (admin tidak boleh menghapus; 3 Nov 2026)
    await isi("qt_quotations/h-draf-admin", { pemilikUid: "uid-admin", status: "draf", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-draf-sales-a", { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-draf-sales-b", { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-ditolak", { pemilikUid: "uid-sales", status: "ditolak", nomor: "003/QL", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-tdk-dipakai", { pemilikUid: "uid-sales", status: "tidak_dipakai", nomor: "004/QL", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-ditolak-master", { pemilikUid: "uid-sales", status: "ditolak", nomor: "005/QL", customerId: "c1", baris: [] });
    await isi("qt_quotations/h-terkirim-sales", { pemilikUid: "uid-sales", status: "terkirim", nomor: "006/QL", customerId: "c1", baris: [], dokumenModel: { nomor: "006/QL" } });
    await isi("qt_ringkas/q-sales", { pemilikUid: "uid-sales", status: "disetujui", baris: [] });
    await isi("qt_quotations/r-draf-sales", { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] });
    await isi("qt_ringkas/r-draf-sales", { pemilikUid: "uid-sales", status: "draf", baris: [] });
    await isi("qt_ringkas/q-admin", { pemilikUid: "uid-admin", status: "disetujui", baris: [] });
    await isi("qt_templates/h-tpl-admin", { pemilikUid: "uid-admin", nama: "Template admin hapus" });
    await isi("qt_templates/h-tpl-sales", { pemilikUid: "uid-sales", nama: "Template sales hapus" });
    await isi("qt_riwayat/h-rw-admin", { pemilikUid: "uid-admin", nomor: "R1", customerNama: "PT Uji" });
    await isi("qt_riwayat/h-rw-sales", { pemilikUid: "uid-sales", nomor: "R2", customerNama: "PT Uji" });
    await isi("qt_riwayat/h-rw-master", { pemilikUid: "uid-sales", nomor: "R3", customerNama: "PT Uji" });
    await isi("satuan_baku/h-sat-admin", { nama: "per uji admin" });
    await isi("satuan_baku/h-sat-master", { nama: "per uji master" });
    for (const k of ["profil_fasilitas", "open_yard_lokasi"]) for (const w of ["admin", "master"]) await isi(`${k}/h-lok-${w}`, { nama: "Lokasi uji " + w });
    await isi("qt_kegiatan/h-k-sales", kegiatan("q-sales", "uid-sales", "sales@isl.test"));
    await isi("cu_customers/c1", { nama: "PT Uji", status: "aktif" });
    await isi("cu_customers/c2", { nama: "PT Hapus", status: "aktif" });
    await isi("cu_rates/r1", { cid: "c1", quotationId: "q-sales", jual: 1000, pemilikUid: "uid-sales" });
    await isi("cu_rates/r-admin", { cid: "c1", quotationId: "q-admin", jual: 900, pemilikUid: "uid-admin" });
    await isi("cu_customers/c-prospek", { nama: "PT Prospek", status: "prospek", persetujuan: "disetujui" });
    await isi("cu_customers/c-draf-sales", { nama: "PT Baru", status: "prospek", persetujuan: "menunggu", diajukanUid: "uid-sales" });
    await isi("cu_customers/c-draf-lain", { nama: "PT Lain", status: "prospek", persetujuan: "menunggu", diajukanUid: "uid-admin" });
    await isi("qt_kegiatan/k-admin", kegiatan("q-sales", "uid-sales", "admin@isl.test"));
    await isi("qt_kegiatan/k-sales", kegiatan("q-sales", "uid-sales", "sales@isl.test"));
  });
});
after(async () => { await env.cleanup(); });

describe("Template: admin membaca semua untuk memeriksa modal; sales hanya miliknya", () => {
  it("admin membaca template milik sales", () => assertSucceeds(getDoc(doc(admin(), "qt_templates/t-sales"))));
  it("sales tidak membaca template milik admin", () => assertFails(getDoc(doc(sales(), "qt_templates/t-admin"))));
  it("sales membaca template miliknya", () => assertSucceeds(getDoc(doc(sales(), "qt_templates/t-sales"))));
});

describe("Hapus customer: hanya master", () => {
  it("admin tidak bisa menghapus customer", () => assertFails(deleteDoc(doc(admin(), "cu_customers/c2"))));
  it("sales tidak bisa menghapus customer", () => assertFails(deleteDoc(doc(sales(), "cu_customers/c2"))));
  it("master bisa menghapus customer", () => assertSucceeds(deleteDoc(doc(master(), "cu_customers/c2"))));
});

describe("Sales: draf customer sendiri boleh dihapus; rate hanya miliknya", () => {
  it("sales menghapus draf customer miliknya", () => assertSucceeds(deleteDoc(doc(sales(), "cu_customers/c-draf-sales"))));
  it("sales tidak menghapus draf customer orang lain", () => assertFails(deleteDoc(doc(sales(), "cu_customers/c-draf-lain"))));
  it("sales membaca rate miliknya", () => assertSucceeds(getDoc(doc(sales(), "cu_rates/r1"))));
  it("sales tidak membaca rate milik admin", () => assertFails(getDoc(doc(sales(), "cu_rates/r-admin"))));
  it("admin membaca semua rate", () => assertSucceeds(getDoc(doc(admin(), "cu_rates/r1"))));
});

describe("Sales: customer disetujui hanya boleh naik prospek ke aktif", () => {
  // Tandai diabaikan (status tersimpan): sales hanya miliknya, lihat saja tidak
  it("sales menandai quotation terkirim miliknya diabaikan", () => assertSucceeds(updateDoc(doc(sales(), "qt_quotations/h-terkirim-sales"), { status: "diabaikan" })));
  it("sales lain tidak menandai quotation orang lain diabaikan", () => assertFails(updateDoc(doc(sales2(), "qt_quotations/h-terkirim-sales"), { status: "diabaikan" })));
  it("lihat saja tidak menandai quotation diabaikan", () => assertFails(updateDoc(doc(lihat(), "qt_quotations/h-terkirim-sales"), { status: "diabaikan" })));
  it("master menandai quotation terkirim diabaikan", () => assertSucceeds(updateDoc(doc(master(), "qt_quotations/h-terkirim-sales"), { status: "diabaikan" })));
  it("sales tidak mengambil alih riwayat PDF orang lain (setDoc dengan pemilikUid sendiri)", () => assertFails(setDoc(doc(sales2(), "qt_riwayat/h-rw-sales"), { pemilikUid: "uid-sales2", nomor: "R2", customerNama: "PT Uji", status: "diabaikan" })));
  it("sales tidak memindahkan riwayat PDF miliknya ke orang lain", () => assertFails(updateDoc(doc(sales(), "qt_riwayat/h-rw-sales"), { pemilikUid: "uid-sales2" })));
  it("sales menandai riwayat PDF miliknya diabaikan", () => assertSucceeds(updateDoc(doc(sales(), "qt_riwayat/h-rw-sales"), { status: "diabaikan" })));
  it("sales lain tidak menandai riwayat PDF orang lain diabaikan", () => assertFails(updateDoc(doc(sales2(), "qt_riwayat/h-rw-sales"), { status: "diabaikan" })));
  it("sales menaikkan prospek menjadi aktif", () => assertSucceeds(updateDoc(doc(sales(), "cu_customers/c-prospek"), { status: "aktif" })));
  it("sales tidak menonaktifkan customer aktif", () => assertFails(updateDoc(doc(sales(), "cu_customers/c1"), { status: "nonaktif" })));
  it("sales tidak mengubah nama customer disetujui", () => assertFails(updateDoc(doc(sales(), "cu_customers/c1"), { nama: "PT Lain" })));
});

describe("Divisi non-Daily Job: hanya master dan admin", () => {
  it("admin membuat divisi", () => assertSucceeds(setDoc(doc(admin(), "divisi/d1"), { nama: "Finance", presetId: "finance", kepala: [], dibuat: "2026-11-25" })));
  it("sales tidak membuat divisi", () => assertFails(setDoc(doc(sales(), "divisi/d2"), { nama: "X", kepala: [] })));
  it("kunci tak dikenal ditolak", () => assertFails(setDoc(doc(admin(), "divisi/d3"), { nama: "X", izin: 1 })));
  it("sales tidak membaca divisi", () => assertFails(getDoc(doc(sales(), "divisi/d1"))));
  it("admin menandai anggota dengan divisiId", () => assertSucceeds(updateDoc(doc(admin(), "pengguna/uid-lihat"), { divisiId: "d1" })));
  it("sales tidak mengubah divisiId sendiri", () => assertFails(updateDoc(doc(sales(), "pengguna/uid-sales"), { divisiId: "d1" })));
});

describe("Izin per modul penuh (tidak terkunci peran dasar)", () => {
  it("dj dengan Quotation Kelola membuat quotation miliknya", () => assertSucceeds(setDoc(doc(djq(), "qt_quotations/n-djq"), { pemilikUid: "uid-djq", status: "draf", customerId: "c1", baris: [] })));
  it("dj dengan Quotation Kelola tidak membuat atas nama orang lain", () => assertFails(setDoc(doc(djq(), "qt_quotations/n-lain"), { pemilikUid: "uid-sales", status: "draf", baris: [] })));
  it("dj polos tidak membuat quotation", () => assertFails(setDoc(doc(djpolos(), "qt_quotations/n-polos"), { pemilikUid: "uid-djpolos", status: "draf", baris: [] })));
  it("dj Kelola hanya membaca quotation miliknya", () => assertSucceeds(getDoc(doc(djq(), "qt_quotations/q-djq"))));
  it("dj Kelola tidak membaca quotation orang lain", () => assertFails(getDoc(doc(djq(), "qt_quotations/q-sales"))));
  it("dj dengan Quotation Lihat membaca semua quotation", () => assertSucceeds(getDoc(doc(djv(), "qt_quotations/q-sales"))));
  it("dj dengan Quotation Lihat tidak membuat quotation", () => assertFails(setDoc(doc(djv(), "qt_quotations/n-djv"), { pemilikUid: "uid-djv", status: "draf", baris: [] })));
  it("dj dengan akses quotation membaca tarif", () => assertSucceeds(getDoc(doc(djq(), "master_tarif/t-uji"))));
  it("dj polos tidak membaca tarif", () => assertFails(getDoc(doc(djpolos(), "master_tarif/t-uji"))));
  it("lihat dengan Quotation Kelola membuat quotation miliknya", () => assertSucceeds(setDoc(doc(lihatq(), "qt_quotations/n-lihatq"), { pemilikUid: "uid-lihatq", status: "draf", customerId: "c1", baris: [] })));
  it("lihat tanpa Kelola tetap tidak membuat quotation", () => assertFails(setDoc(doc(lihat(), "qt_quotations/n-lihat"), { pemilikUid: "uid-lihat", status: "draf", baris: [] })));
});

describe("Koreksi rate: sales tidak bisa mengubah isi rate", () => {
  it("sales tidak bisa mengubah harga rate miliknya", () => assertFails(updateDoc(doc(sales(), "cu_rates/r1"), { jual: 2000 })));
});

describe("Catat kegiatan: admin dan sales pada quotation disetujui", () => {
  it("admin mencatat di quotation disetujui milik sales", () => assertSucceeds(setDoc(doc(admin(), "qt_kegiatan/ka1"), kegiatan("q-sales", "uid-sales", "admin@isl.test"))));
  it("admin tidak mencatat di quotation yang belum disetujui", () => assertFails(setDoc(doc(admin(), "qt_kegiatan/ka2"), kegiatan("q-draf-sales", "uid-sales", "admin@isl.test"))));
  it("sales mencatat di quotation miliknya yang disetujui", () => assertSucceeds(setDoc(doc(sales(), "qt_kegiatan/ks1"), kegiatan("q-sales", "uid-sales", "sales@isl.test"))));
  it("sales tidak mencatat di quotation admin", () => assertFails(setDoc(doc(sales(), "qt_kegiatan/ks2"), kegiatan("q-admin", "uid-admin", "sales@isl.test"))));
  it("lihat saja tidak mencatat", () => assertFails(setDoc(doc(lihat(), "qt_kegiatan/kl1"), kegiatan("q-sales", "uid-sales", "lihat@isl.test"))));
  it("admin tidak menghapus catatan yang dicatatnya sendiri (hapus hanya master)", () => assertFails(deleteDoc(doc(admin(), "qt_kegiatan/k-admin"))));
  it("admin tidak menghapus catatan yang dicatat sales", () => assertFails(deleteDoc(doc(admin(), "qt_kegiatan/k-sales"))));
  it("master menghapus catatan sales", () => assertSucceeds(deleteDoc(doc(master(), "qt_kegiatan/k-sales"))));
});

describe("Catat volume: admin pada quotation disetujui", () => {
  it("admin mencatat volume di quotation disetujui milik sales", () => assertSucceeds(setDoc(doc(admin(), "qt_volume/v1"), volume("q-sales", "uid-sales", "admin@isl.test"))));
  it("admin tidak menghapus volume yang dicatatnya (hapus hanya master)", () => assertFails(deleteDoc(doc(admin(), "qt_volume/v1"))));
});

describe("Log perubahan akun: hanya ditambah oleh staf", () => {
  const log = { uid: "uid-pending", email: "pending@isl.test", aksi: "setujui", dari: { peran: null, status: "menunggu" }, ke: { peran: "sales", status: "aktif" }, oleh: "admin@isl.test", waktu: serverTimestamp() };
  it("admin mencatat log akun", () => assertSucceeds(setDoc(doc(admin(), "pengguna_log/l1"), log)));
  it("log dengan kolom tambahan ditolak", () => assertFails(setDoc(doc(admin(), "pengguna_log/l2"), { ...log, extra: 1 })));
  it("log tidak bisa diubah, bahkan oleh master", () => assertFails(updateDoc(doc(master(), "pengguna_log/l1"), { aksi: "x" })));
  it("log tidak bisa dihapus", () => assertFails(deleteDoc(doc(master(), "pengguna_log/l1"))));
  it("sales tidak membaca log", () => assertFails(getDoc(doc(sales(), "pengguna_log/l1"))));
  it("master membaca log", () => assertSucceeds(getDoc(doc(master(), "pengguna_log/l1"))));
});

describe("Persetujuan akun oleh admin", () => {
  it("admin menyetujui pendaftar sebagai sales tanpa target", () => assertSucceeds(updateDoc(doc(admin(), "pengguna/uid-pending"), { peran: "sales", kodeSales: "CD", status: "aktif", disetujuiPada: serverTimestamp() })));
  it("admin tidak bisa mengisi target bulanan", () => assertFails(updateDoc(doc(admin(), "pengguna/uid-sales"), { targetBulanan: 5000000 })));
});

describe("Batas sesi di server (24 jam 10 menit)", () => {
  it("token login tiga hari lalu ditolak meski akun master", () => assertFails(getDocs(collection(ctx("uid-master", MASTER, sekarang() - 3 * 86400), "cu_customers"))));
  it("token segar diterima", () => assertSucceeds(getDocs(collection(master(), "cu_customers"))));
});

describe("Penghapusan hanya master: admin boleh mengedit, tidak boleh menghapus (3 Nov 2026)", () => {
  it("admin tidak menghapus draf miliknya sendiri", () => assertFails(deleteDoc(doc(admin(), "qt_quotations/h-draf-admin"))));
  it("admin tidak menghapus draf milik sales", () => assertFails(deleteDoc(doc(admin(), "qt_quotations/h-draf-sales-a"))));
  it("admin tidak menghapus quotation ditolak", () => assertFails(deleteDoc(doc(admin(), "qt_quotations/h-ditolak"))));
  it("admin tidak menghapus quotation tidak dipakai", () => assertFails(deleteDoc(doc(admin(), "qt_quotations/h-tdk-dipakai"))));
  it("admin tetap boleh mengubah draf (mengedit)", () => assertSucceeds(updateDoc(doc(admin(), "qt_quotations/h-draf-admin"), { judul: "Diubah admin" })));
  it("master menghapus draf", () => assertSucceeds(deleteDoc(doc(master(), "qt_quotations/h-draf-admin"))));
  it("master menghapus quotation ditolak", () => assertSucceeds(deleteDoc(doc(master(), "qt_quotations/h-ditolak-master"))));
  it("sales tetap boleh menghapus draf miliknya (tidak berubah)", () => assertSucceeds(deleteDoc(doc(sales(), "qt_quotations/h-draf-sales-b"))));
  it("sales tidak menghapus quotation terkirim miliknya", () => assertFails(deleteDoc(doc(sales(), "qt_quotations/h-terkirim-sales"))));

  it("admin tidak menghapus template miliknya", () => assertFails(deleteDoc(doc(admin(), "qt_templates/h-tpl-admin"))));
  it("admin tetap boleh mengubah template miliknya", () => assertSucceeds(updateDoc(doc(admin(), "qt_templates/h-tpl-admin"), { nama: "Template admin diubah" })));
  it("sales tetap boleh menghapus template miliknya (tidak berubah)", () => assertSucceeds(deleteDoc(doc(sales(), "qt_templates/h-tpl-sales"))));
  it("master menghapus template admin", () => assertSucceeds(deleteDoc(doc(master(), "qt_templates/h-tpl-admin"))));

  it("admin tidak menghapus riwayat", () => assertFails(deleteDoc(doc(admin(), "qt_riwayat/h-rw-admin"))));
  it("admin tidak menghapus riwayat milik sales", () => assertFails(deleteDoc(doc(admin(), "qt_riwayat/h-rw-sales"))));
  it("admin tetap boleh mengubah riwayat", () => assertSucceeds(updateDoc(doc(admin(), "qt_riwayat/h-rw-admin"), { nomor: "R1-ubah" })));
  it("sales tetap boleh menghapus riwayat miliknya (tidak berubah)", () => assertSucceeds(deleteDoc(doc(sales(), "qt_riwayat/h-rw-sales"))));
  it("master menghapus riwayat", () => assertSucceeds(deleteDoc(doc(master(), "qt_riwayat/h-rw-master"))));

  it("admin menambah dan mengubah satuan", async () => {
    await assertSucceeds(setDoc(doc(admin(), "satuan_baku/h-sat-baru"), { nama: "per baru" }));
    await assertSucceeds(updateDoc(doc(admin(), "satuan_baku/h-sat-baru"), { nama: "per baru diubah" }));
  });
  it("admin tidak menghapus satuan", () => assertFails(deleteDoc(doc(admin(), "satuan_baku/h-sat-admin"))));
  it("master menghapus satuan", () => assertSucceeds(deleteDoc(doc(master(), "satuan_baku/h-sat-master"))));
  for (const k of ["profil_fasilitas", "open_yard_lokasi"]) {
    it(`admin menambah dan mengubah ${k}, tidak menghapus`, async () => {
      await assertSucceeds(setDoc(doc(admin(), `${k}/h-lok-baru`), { nama: "Lokasi baru" }));
      await assertSucceeds(updateDoc(doc(admin(), `${k}/h-lok-baru`), { nama: "Lokasi diubah" }));
      await assertFails(deleteDoc(doc(admin(), `${k}/h-lok-admin`)));
    });
    it(`master menghapus ${k}`, () => assertSucceeds(deleteDoc(doc(master(), `${k}/h-lok-master`))));
  }

  it("sales tetap boleh menghapus catatan kegiatan miliknya (tidak berubah)", () => assertSucceeds(deleteDoc(doc(sales(), "qt_kegiatan/h-k-sales"))));
});

describe("Sembunyikan dari tampilan akun (admin dan sales), disimpan di profil sendiri", () => {
  const ref = (uid) => `pengguna/${uid}`;
  it("admin menyimpan daftar sembunyi di profilnya sendiri", () => assertSucceeds(updateDoc(doc(admin(), ref("uid-admin")), { sembunyi: { quotation: ["q1", "q2"], template: ["t1"] } })));
  it("sales menyimpan daftar sembunyi di profilnya sendiri", () => assertSucceeds(updateDoc(doc(sales(), ref("uid-sales")), { sembunyi: { riwayat: ["r1"], preset: ["p1"], satuan: ["pertitik"] } })));
  it("admin tidak mengubah daftar sembunyi akun lain", () => assertFails(updateDoc(doc(admin(), ref("uid-sales")), { sembunyi: { quotation: ["x"] } })));
  it("jenis di luar daftar ditolak", () => assertFails(updateDoc(doc(admin(), ref("uid-admin")), { sembunyi: { rahasia: ["x"] } })));
  it("sembunyi harus berupa peta, bukan teks", () => assertFails(updateDoc(doc(admin(), ref("uid-admin")), { sembunyi: "semua" })));
  it("lebih dari 500 item per jenis ditolak", () => assertFails(updateDoc(doc(admin(), ref("uid-admin")), { sembunyi: { quotation: Array.from({ length: 501 }, (_, i) => "q" + i) } })));
  it("sembunyi tidak bisa dipakai untuk menyelipkan peran", () => assertFails(updateDoc(doc(admin(), ref("uid-admin")), { sembunyi: { quotation: [] }, peran: "sales" })));
  it("akun lihat saja tidak menyimpan daftar sembunyi", () => assertFails(updateDoc(doc(lihat(), ref("uid-lihat")), { sembunyi: { quotation: ["q1"] } })));
  it("menyembunyikan tidak menghapus quotation (dokumen tetap terbaca master)", () => assertSucceeds(getDoc(doc(master(), "qt_quotations/q-admin"))));
});

describe("Pendaftaran akun: hanya sales, dengan nomor WhatsApp", () => {
  const baru = (uid, extra = {}) => ({ email: uid + "@isl.test", nama: "Baru", peranDiminta: "sales", peran: null, status: "menunggu", dibuat: serverTimestamp(), ...extra });
  it("sales baru mendaftar dengan telepon", () => assertSucceeds(setDoc(doc(ctx("u-d1", "u-d1@isl.test"), "pengguna/u-d1"), baru("u-d1", { telepon: "6281234567890" }))));
  it("pendaftaran tanpa telepon tetap boleh (akun lama)", () => assertSucceeds(setDoc(doc(ctx("u-d2", "u-d2@isl.test"), "pengguna/u-d2"), baru("u-d2"))));
  it("pendaftar tidak boleh memakai email orang lain di profilnya", () => assertFails(setDoc(doc(ctx("u-d6", "u-d6@isl.test"), "pengguna/u-d6"), baru("u-d6", { email: "korban@isl.test" }))));
  it("email profil harus huruf kecil sama dengan email token", () => assertFails(setDoc(doc(ctx("u-d7", "u-d7@isl.test"), "pengguna/u-d7"), baru("u-d7", { email: "U-D7@isl.test" }))));
  it("pendaftar tidak menulis username atau alias sendiri", () => assertFails(setDoc(doc(ctx("u-d8", "u-d8@isl.test"), "pengguna/u-d8"), baru("u-d8", { username: "u-d8" }))));
  it("meminta peran CS ditolak", () => assertFails(setDoc(doc(ctx("u-d3", "u-d3@isl.test"), "pengguna/u-d3"), baru("u-d3", { peranDiminta: "cs" }))));
  it("meminta peran admin ditolak", () => assertFails(setDoc(doc(ctx("u-d4", "u-d4@isl.test"), "pengguna/u-d4"), baru("u-d4", { peranDiminta: "admin" }))));
  it("telepon lebih dari 15 karakter ditolak", () => assertFails(setDoc(doc(ctx("u-d5", "u-d5@isl.test"), "pengguna/u-d5"), baru("u-d5", { telepon: "1".repeat(16) }))));
  it("master membuat akun manual dengan telepon", () => assertSucceeds(setDoc(doc(master(), "pengguna/u-m1"), { email: "m1@isl.test", nama: "Manual", peranDiminta: "sales", peran: "sales", status: "aktif", dibuat: serverTimestamp(), disetujuiPada: serverTimestamp(), kodeSales: "MAN", targetBulanan: null, dibuatOleh: "manual", telepon: "6281200000000" })));
});

describe("Daily Job: akses per kelompok", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), dj2 = () => ctx("uid-dj2", "dj2@isl.test"), job = (k, judul = "Baru") => ({ kelompokId: k, judul, status: "baru" });
  const arm = (k) => ({ kelompokId: k, plat: "B 1234 XYZ", jenisArmada: "CDD" });
  it("anggota membuat dan membaca armada kelompoknya", async () => { await assertSucceeds(setDoc(doc(dj1(), "dj_armada/a1"), arm("k1"))); await assertSucceeds(getDoc(doc(dj1(), "dj_armada/a1"))); });
  it("kegiatan: anggota menulis dan membaca kelompoknya, bukan kelompok lain", async () => { const g = (k) => ({ kelompokId: k, judul: "Survei", jenis: "survei", tgl: "2026-11-25" }); await assertSucceeds(setDoc(doc(dj1(), "dj_kegiatan/g1"), g("k1"))); await assertSucceeds(getDoc(doc(dj1(), "dj_kegiatan/g1"))); await assertFails(getDoc(doc(dj2(), "dj_kegiatan/g1"))); await assertFails(setDoc(doc(dj1(), "dj_kegiatan/g2"), g("k2"))); });
  it("daftar rute: anggota Tracking baca dan tambah rute baru (tracking), tanpa baca atau ubah tagihan", async () => { const r = { kunciCust: "abc", customerId: null, rute: "A → B", jenisArmada: "CDD", sumber: "tracking", dibuat: 1 }; await assertSucceeds(setDoc(doc(dj1(), "cu_rute/r1"), r)); await assertSucceeds(getDoc(doc(dj1(), "cu_rute/r1"))); await assertFails(setDoc(doc(dj1(), "cu_rute/r2"), { ...r, sumber: "excel" })); await assertFails(setDoc(doc(dj1(), "cu_rute/r3"), { ...r, tagihan: 5 })); await assertFails(setDoc(doc(dj1(), "cu_rute/r1"), { ...r, rute: "X → Y" })); await assertFails(getDoc(doc(dj1(), "cu_rute_tagihan/r1"))); await assertFails(setDoc(doc(dj1(), "cu_rute_tagihan/r1"), { kunciCust: "abc", tagihan: 5 })); });
  it("profil sendiri dan penghitung quotation: ukuran dan nilai dibatasi", async () => {
    await assertSucceeds(updateDoc(doc(sales(), "pengguna/uid-sales"), { ttd: "data:image/png;base64,AAAA" }));
    await assertFails(updateDoc(doc(sales(), "pengguna/uid-sales"), { ttd: "x".repeat(700001) }));
    await assertFails(updateDoc(doc(sales(), "pengguna/uid-sales"), { ttd: 5 }));
    await assertSucceeds(setDoc(doc(sales(), "qt_counters/2099"), { nilai: 3 }));
    await assertFails(setDoc(doc(sales(), "qt_counters/2098"), { nilai: 999999999 }));
    await assertFails(updateDoc(doc(sales(), "qt_counters/2099"), { nilai: 100000 }));
  });
  it("tautan publik: masa berlaku lebih dari 367 hari ditolak", async () => {
    const t = (n) => ({ jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj1", aktif: true, berlakuSampai: Date.now() + n * 864e5, unduh: true, snapshot: { judul: "x" }, diubah: 1 });
    await assertSucceeds(setDoc(doc(dj1(), "dj_bagikan/tokenMasaUji0000000000001"), t(365)));
    await assertFails(setDoc(doc(dj1(), "dj_bagikan/tokenMasaUji0000000000002"), t(3650)));
    await assertFails(updateDoc(doc(dj1(), "dj_bagikan/tokenMasaUji0000000000001"), { berlakuSampai: Date.now() + 3650 * 864e5 }));
    const d = (n) => ({ dokId: "d1", kelompokId: "k1", judul: "BAST", no: "1", ent: "isl", pdfPath: "dailyjob/k1/dok/d1/bast.pdf", dibuatOleh: "uid-dj1", aktif: true, berlakuSampai: Date.now() + n * 864e5, diubah: 1 });
    await assertSucceeds(setDoc(doc(dj1(), "dj_dok_bagi/tokenMasaUji0000000000003"), d(30)));
    await assertFails(setDoc(doc(dj1(), "dj_dok_bagi/tokenMasaUji0000000000004"), d(9999)));
  });
  it("daftar rute: akun menunggu persetujuan dan nonaktif ditolak baca dan tulis", async () => {
    await env.withSecurityRulesDisabled(async (c) => { const db0 = c.firestore(); await setDoc(doc(db0, "pengguna/uid-rute-tunggu"), { email: "tunggu@isl.test", nama: "Tunggu", peranDiminta: "sales", peran: null, status: "menunggu" }); await setDoc(doc(db0, "pengguna/uid-rute-off"), { email: "off@isl.test", nama: "Off", peran: "dj", status: "nonaktif", kelompokDJ: "k1" }); await setDoc(doc(db0, "cu_rute/r-ada"), { kunciCust: "abc", rute: "A → B", sumber: "excel" }); });
    const r = { kunciCust: "abc", customerId: null, rute: "A → B", jenisArmada: "CDD", sumber: "tracking", dibuat: 1 };
    for (const db of [ctx("uid-rute-tunggu", "tunggu@isl.test"), ctx("uid-rute-off", "off@isl.test")]) {
      await assertFails(getDoc(doc(db, "cu_rute/r-ada"))); await assertFails(getDocs(collection(db, "cu_rute"))); await assertFails(setDoc(doc(db, "cu_rute/r-baru"), r));
    }
  });
  it("rekening vendor: anggota membuat dan membaca kelompoknya, bukan kelompok lain; tidak mengubah", async () => { const rk = (k) => ({ kelompokId: k, kunciVendor: "x", vendor: "CV X", bank: "BCA", noRekening: "123", namaPemilik: "A", dibuat: 1, oleh: "u" }); await assertSucceeds(setDoc(doc(dj1(), "dj_vendor_rek/x_123"), rk("k1"))); await assertSucceeds(getDoc(doc(dj1(), "dj_vendor_rek/x_123"))); await assertFails(getDoc(doc(dj2(), "dj_vendor_rek/x_123"))); await assertFails(setDoc(doc(dj1(), "dj_vendor_rek/y_1"), rk("k2"))); await assertFails(setDoc(doc(dj1(), "dj_vendor_rek/x_123"), { ...rk("k1"), noRekening: "999" })); });
  it("kepala kelompok hanya mengubah target SLA kelompoknya", async () => { await assertSucceeds(updateDoc(doc(dj1(), "dj_kelompok/k1"), { sla: { hari: { jabar: 2 }, kota: {} } })); await assertFails(updateDoc(doc(dj1(), "dj_kelompok/k1"), { nama: "Baru" })); await assertFails(updateDoc(doc(dj2(), "dj_kelompok/k1"), { sla: { hari: { jabar: 5 } } })); });
  it("antrean email: anggota hanya membaca, tidak menulis", async () => { await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_email/e1"), { kelompokId: "k1", status: "antre" })); await assertSucceeds(getDoc(doc(dj1(), "dj_email/e1"))); await assertFails(getDoc(doc(dj2(), "dj_email/e1"))); await assertFails(setDoc(doc(dj1(), "dj_email/e2"), { kelompokId: "k1" })); });
  it("anggota tidak membuat armada di kelompok lain", () => assertFails(setDoc(doc(dj1(), "dj_armada/a2"), arm("k2"))));
  it("anggota tidak membuat armada tanpa plat", () => assertFails(setDoc(doc(dj1(), "dj_armada/a3"), { kelompokId: "k1", plat: "" })));
  it("anggota kelompok lain tidak membaca armada k1", async () => { await assertSucceeds(setDoc(doc(dj1(), "dj_armada/a4"), arm("k1"))); await assertFails(getDoc(doc(dj2(), "dj_armada/a4"))); });
  it("anggota membaca job kelompoknya", () => assertSucceeds(getDoc(doc(dj1(), "dj_job/j-k1"))));
  it("anggota tidak membaca job kelompok lain", () => assertFails(getDoc(doc(dj1(), "dj_job/j-k2"))));
  it("anggota menyaring daftar job kelompoknya", async () => { const { query, where } = await import("firebase/firestore"); await assertSucceeds(getDocs(query(collection(dj1(), "dj_job"), where("kelompokId", "==", "k1")))); });
  it("anggota membaca semua job tanpa saringan ditolak", () => assertFails(getDocs(collection(dj1(), "dj_job"))));
  it("anggota membuat job di kelompoknya", () => assertSucceeds(setDoc(doc(dj1(), "dj_job/n1"), job("k1"))));
  it("anggota tidak membuat job di kelompok lain", () => assertFails(setDoc(doc(dj1(), "dj_job/n2"), job("k2"))));
  it("anggota tidak memindahkan job ke kelompok lain", () => assertFails(updateDoc(doc(dj1(), "dj_job/j-k1"), { kelompokId: "k2" })));
  it("anggota mengubah job kelompoknya", () => assertSucceeds(updateDoc(doc(dj1(), "dj_job/j-k1"), { status: "selesai" })));
  it("anggota kelompok lain tidak mengubah job k1", () => assertFails(updateDoc(doc(dj2(), "dj_job/j-k1"), { status: "selesai" })));
  it("judul kosong ditolak", () => assertFails(setDoc(doc(dj1(), "dj_job/n3"), job("k1", ""))));
  it("akun tanpa kelompok tidak membaca job", () => assertFails(getDoc(doc(sales(), "dj_job/j-k1"))));
  it("master membaca semua kelompok", () => assertSucceeds(getDoc(doc(master(), "dj_job/j-k2"))));
  it("anggota tidak menulis jeda pengingat (pengingatTerakhir)", () => assertFails(updateDoc(doc(dj1(), "dj_job/j-k1"), { pengingatTerakhir: { email: 1 } })));
  it("master pun tidak menulis jeda pengingat dari klien", () => assertFails(updateDoc(doc(master(), "dj_job/j-k1"), { "pengingatTerakhir.wa": 1 })));
  it("admin mengubah job kelompok mana pun", () => assertSucceeds(updateDoc(doc(admin(), "dj_job/j-k2"), { status: "proses" })));
  it("anggota tidak membuat kelompok", () => assertFails(setDoc(doc(dj1(), "dj_kelompok/x"), { nama: "X", dibuat: "2026-11-13" })));
  it("akun aktif membaca daftar kelompok", () => assertSucceeds(getDoc(doc(sales(), "dj_kelompok/k1"))));
  it("admin membuat kelompok", () => assertSucceeds(setDoc(doc(admin(), "dj_kelompok/k3"), { nama: "BD", dibuat: "2026-11-13" })));
  it("admin menetapkan kelompok akun sales", () => assertSucceeds(updateDoc(doc(admin(), "pengguna/uid-sales"), { kelompokDJ: "k1" })));
  it("anggota tidak mengganti kelompoknya sendiri", () => assertFails(updateDoc(doc(dj1(), "pengguna/uid-dj1"), { kelompokDJ: "k2" })));
});

describe("Daily Job: token notifikasi push", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), tok = (uid, t = "tok-123") => ({ uid, token: t, agen: "uji", diubah: serverTimestamp() });
  it("akun mendaftarkan token perangkatnya", () => assertSucceeds(setDoc(doc(dj1(), "dj_token/uid-dj1_abc"), tok("uid-dj1"))));
  it("akun tidak mendaftarkan token atas nama akun lain", () => assertFails(setDoc(doc(dj1(), "dj_token/uid-dj2_abc"), tok("uid-dj2"))));
  it("id token harus berawalan uid sendiri", () => assertFails(setDoc(doc(dj1(), "dj_token/xyz"), tok("uid-dj1"))));
  it("token terlalu panjang ditolak", () => assertFails(setDoc(doc(dj1(), "dj_token/uid-dj1_long"), tok("uid-dj1", "x".repeat(401)))));
  it("akun membaca dan menghapus tokennya sendiri", async () => { await assertSucceeds(getDoc(doc(dj1(), "dj_token/uid-dj1_abc"))); await assertSucceeds(deleteDoc(doc(dj1(), "dj_token/uid-dj1_abc"))); });
  it("akun lain tidak membaca token orang", async () => { await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_token/uid-dj1_x"), tok("uid-dj1"))); await assertFails(getDoc(doc(sales(), "dj_token/uid-dj1_x"))); });
  it("akun yang menunggu persetujuan tidak mendaftarkan token", async () => { await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "pengguna/uid-tunggu-dj"), { email: "t@isl.test", nama: "T", peranDiminta: "sales", peran: null, status: "menunggu" })); await assertFails(setDoc(doc(ctx("uid-tunggu-dj", "t@isl.test"), "dj_token/uid-tunggu-dj_a"), tok("uid-tunggu-dj"))); });
});

describe("Daily Job: komentar, penilaian kepala divisi, tautan bagikan", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), dj2 = () => ctx("uid-dj2", "dj2@isl.test"), anon = () => env.unauthenticatedContext().firestore();
  const akt = (uid, extra = {}) => ({ uid, oleh: "Uji", peran: "anggota", jenis: "komentar", teks: "Halo", nilai: "", waktu: Date.now(), ...extra });
  it("anggota kelompok mengomentari job", () => assertSucceeds(setDoc(doc(sales2(), "dj_job/j-akt/aktivitas/a1"), akt("uid-sales2"))));
  it("anggota biasa tidak boleh menilai", () => assertFails(setDoc(doc(sales2(), "dj_job/j-akt/aktivitas/a2"), akt("uid-sales2", { nilai: "revisi" }))));
  it("kepala divisi (ditetapkan) tidak boleh menilai", () => assertFails(setDoc(doc(dj1(), "dj_job/j-akt/aktivitas/a3"), akt("uid-dj1", { peran: "kepala", nilai: "revisi" }))));
  it("master boleh menilai", () => assertSucceeds(setDoc(doc(master(), "dj_job/j-akt/aktivitas/a4"), akt("uid-master", { peran: "kepala", nilai: "setuju" }))));
  it("komentar atas nama orang lain ditolak", () => assertFails(setDoc(doc(dj1(), "dj_job/j-akt/aktivitas/a5"), akt("uid-lain"))));
  it("kelompok lain tidak membaca atau mengomentari", async () => { await assertFails(getDoc(doc(dj2(), "dj_job/j-akt/aktivitas/a1"))); await assertFails(setDoc(doc(dj2(), "dj_job/j-akt/aktivitas/a6"), akt("uid-dj2"))); });
  it("aktivitas tidak bisa diubah", () => assertFails(updateDoc(doc(dj1(), "dj_job/j-akt/aktivitas/a3"), { teks: "ubah" })));
  it("hanya kepala yang mengisi review pada job", async () => { await assertFails(updateDoc(doc(sales2(), "dj_job/j-akt"), { review: { nilai: "setuju" } })); await assertSucceeds(updateDoc(doc(dj1(), "dj_job/j-akt"), { review: { nilai: "setuju" } })); });
  it("tautan aktif bisa dibuka tanpa login", () => assertSucceeds(getDoc(doc(anon(), "dj_bagikan/tokenAktif00000000000001"))));
  it("tautan kedaluwarsa ditolak", () => assertFails(getDoc(doc(anon(), "dj_bagikan/tokenKedaluwarsa000000001"))));
  it("tautan dicabut ditolak", () => assertFails(getDoc(doc(anon(), "dj_bagikan/tokenDicabut00000000000001"))));
  it("daftar tautan tidak bisa dibaca tanpa login", () => assertFails(getDocs(collection(anon(), "dj_bagikan"))));
  it("anggota kelompok membuat tautan", () => assertSucceeds(setDoc(doc(dj1(), "dj_bagikan/tokenBaru0000000000000001"), { jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj1", aktif: true, berlakuSampai: Date.now() + 864e5, unduh: false, snapshot: { judul: "x" }, diubah: Date.now() })));
  it("kelompok lain tidak membuat tautan untuk job k1", () => assertFails(setDoc(doc(dj2(), "dj_bagikan/tokenBaru0000000000000002"), { jobId: "j-k1", kelompokId: "k1", dibuatOleh: "uid-dj2", aktif: true, berlakuSampai: Date.now() + 864e5, unduh: false, snapshot: { judul: "x" } })));
  it("tautan job: pembuat dan jobId tidak bisa diganti; aktif wajib boolean", async () => {
    await assertFails(updateDoc(doc(dj1(), "dj_bagikan/tokenAktif00000000000001"), { dibuatOleh: "uid-lain" }));
    await assertFails(updateDoc(doc(dj1(), "dj_bagikan/tokenAktif00000000000001"), { jobId: "j-lain" }));
    await assertFails(updateDoc(doc(dj1(), "dj_bagikan/tokenAktif00000000000001"), { aktif: "ya" }));
  });
  it("anggota mencabut tautan kelompoknya", () => assertSucceeds(updateDoc(doc(dj1(), "dj_bagikan/tokenAktif00000000000001"), { aktif: false })));
  it("admin membuat kelompok dengan awalan kode dan arsip", () => assertSucceeds(setDoc(doc(admin(), "dj_kelompok/k5"), { nama: "Star", dibuat: "2026-11-20", awalan: "STR", arsip: false })));
  it("awalan kode kelompok harus 2-4 huruf besar", async () => { await assertFails(setDoc(doc(admin(), "dj_kelompok/k6"), { nama: "X", dibuat: "2026-11-20", awalan: "str1" })); await assertFails(setDoc(doc(admin(), "dj_kelompok/k6"), { nama: "X", dibuat: "2026-11-20", arsip: "ya" })); });
  it("admin menetapkan kepala divisi", () => assertSucceeds(setDoc(doc(admin(), "dj_kelompok/k4"), { nama: "X", dibuat: "2026-11-14", kepala: ["uid-dj1"] })));
});

describe("Daily Job: BAST (dj_dok) dan tautan publik (dj_dok_bagi)", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), dj2 = () => ctx("uid-dj2", "dj2@isl.test"), ang = () => ctx("uid-anggota", "anggota@dj.isl-hub.app"), anon = () => env.unauthenticatedContext().firestore();
  const dok = (uid, extra = {}) => ({ kelompokId: "k1", jenis: "bast", sub: "Serah unit", status: "draf", ent: "isl", no: "", np: "B 1234 XY", unit: "van", data: { areas: [] }, dibuatOleh: uid, namaOleh: "Uji", dibuat: Date.now(), diubah: Date.now(), terbit: null, pdf: "", token: "", ...extra });
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore(), isi = (p, d) => setDoc(doc(db, p), d);
      await isi("dj_dok/d-draf", dok("uid-sales2"));
      await isi("dj_dok/d-draf2", dok("uid-sales2"));
      await isi("dj_dok/d-terbit", dok("uid-sales2", { status: "terbit", no: "ISL/BAST/2612/0001", terbit: Date.now() }));
      await isi("dj_dok/d-hapus", dok("uid-sales2"));
      await isi("dj_dok_bagi/bAktif000000000000000001", { dokId: "d-terbit", kelompokId: "k1", judul: "BAST", no: "x", ent: "isl", pdfUrl: "https://x/y.pdf", dibuatOleh: "uid-sales2", aktif: true, berlakuSampai: Date.now() + 864e5, diubah: 1 });
      await isi("dj_dok_bagi/bLewat000000000000000001", { dokId: "d-terbit", kelompokId: "k1", judul: "BAST", no: "x", ent: "isl", pdfUrl: "https://x/y.pdf", dibuatOleh: "uid-sales2", aktif: true, berlakuSampai: Date.now() - 1000, diubah: 1 });
    });
  });
  it("anggota membuat draf", () => assertSucceeds(setDoc(doc(sales2(), "dj_dok/d-baru"), dok("uid-sales2"))));
  it("anggota dj (akun tim) membuat draf", () => assertSucceeds(setDoc(doc(ang(), "dj_dok/d-baru2"), dok("uid-anggota"))));
  it("orang luar kelompok ditolak membuat dan membaca", async () => { await assertFails(setDoc(doc(dj2(), "dj_dok/d-luar"), dok("uid-dj2"))); await assertFails(getDoc(doc(dj2(), "dj_dok/d-draf"))); });
  it("tanpa login ditolak", () => assertFails(getDoc(doc(anon(), "dj_dok/d-draf"))));
  it("membuat langsung berstatus terbit ditolak", () => assertFails(setDoc(doc(sales2(), "dj_dok/d-x"), dok("uid-sales2", { status: "terbit", no: "A" }))));
  it("membuat atas nama orang lain ditolak", () => assertFails(setDoc(doc(sales2(), "dj_dok/d-y"), dok("uid-lain"))));
  it("field di luar skema ditolak", () => assertFails(setDoc(doc(sales2(), "dj_dok/d-z"), dok("uid-sales2", { aneh: 1 }))));
  it("Surat Jalan (jenis sj) bisa dibuat anggota sebagai draf", () => assertSucceeds(setDoc(doc(sales2(), "dj_dok/d-sj"), dok("uid-sales2", { jenis: "sj", sub: "Trailer", unit: "impor", np: "B 9123 KYX", data: { mode: "Trailer", t: {} } }))));
  it("Surat Jalan langsung terbit atau jenis lain ditolak", async () => { await assertFails(setDoc(doc(sales2(), "dj_dok/d-sj2"), dok("uid-sales2", { jenis: "sj", status: "terbit", no: "ISL/DO/2612/0001" }))); await assertFails(setDoc(doc(sales2(), "dj_dok/d-sj3"), dok("uid-sales2", { jenis: "invoice" }))); });
  it("Surat Jalan: terbit butuh nomor, anggota kelompok lain ditolak", async () => { await assertSucceeds(setDoc(doc(sales2(), "dj_dok/d-sj4"), dok("uid-sales2", { jenis: "sj", sub: "Distribusi", unit: "multi" }))); await assertFails(updateDoc(doc(sales2(), "dj_dok/d-sj4"), { status: "terbit", no: "" })); await assertSucceeds(updateDoc(doc(sales2(), "dj_dok/d-sj4"), { status: "terbit", no: "SJ 004512", terbit: Date.now() })); await assertFails(setDoc(doc(dj2(), "dj_dok/d-sj5"), dok("uid-dj2", { jenis: "sj" }))); });
  it("pembuat menerbitkan dengan nomor", () => assertSucceeds(updateDoc(doc(sales2(), "dj_dok/d-draf"), { status: "terbit", no: "ISL/BAST/2612/0002", terbit: Date.now() })));
  it("terbit tanpa nomor ditolak", () => assertFails(updateDoc(doc(sales2(), "dj_dok/d-draf2"), { status: "terbit", no: "" })));
  it("kepala mengubah draf anggota", () => assertSucceeds(updateDoc(doc(dj1(), "dj_dok/d-draf2"), { np: "B 9 ZZ" })));
  it("setelah terbit isi tidak bisa diubah", () => assertFails(updateDoc(doc(sales2(), "dj_dok/d-terbit"), { np: "B 1 AA" })));
  it("setelah terbit nomor dan status tidak bisa diubah", async () => { await assertFails(updateDoc(doc(sales2(), "dj_dok/d-terbit"), { no: "lain" })); await assertFails(updateDoc(doc(sales2(), "dj_dok/d-terbit"), { status: "draf" })); });
  it("setelah terbit pdf dan token boleh dilampirkan", () => assertSucceeds(updateDoc(doc(sales2(), "dj_dok/d-terbit"), { pdf: "dailyjob/k1/dok/d-terbit/bast.pdf", token: "tokenAbc", diubah: Date.now() })));
  it("hapus hanya master", async () => { await assertFails(deleteDoc(doc(sales2(), "dj_dok/d-hapus"))); await assertFails(deleteDoc(doc(admin(), "dj_dok/d-hapus"))); await assertSucceeds(deleteDoc(doc(master(), "dj_dok/d-hapus"))); });
  it("tautan BAST aktif dibuka tanpa login", () => assertSucceeds(getDoc(doc(anon(), "dj_dok_bagi/bAktif000000000000000001"))));
  it("tautan BAST kedaluwarsa ditolak", () => assertFails(getDoc(doc(anon(), "dj_dok_bagi/bLewat000000000000000001"))));
  it("daftar tautan BAST ditolak", () => assertFails(getDocs(collection(anon(), "dj_dok_bagi"))));
  it("anggota membuat tautan BAST", () => assertSucceeds(setDoc(doc(sales2(), "dj_dok_bagi/bBaru000000000000000001"), { dokId: "d-terbit", kelompokId: "k1", judul: "BAST", no: "x", ent: "isl", pdfPath: "dailyjob/k1/dok/d-terbit/bast.pdf", dibuatOleh: "uid-sales2", aktif: true, berlakuSampai: Date.now() + 864e5, diubah: Date.now() })));
  it("tautan BAST: hanya path PDF Daily Job; pdfUrl baru, path lain, pembuat dan dokId ditolak (temuan #16)", async () => {
    const d = (o) => ({ dokId: "d-terbit", kelompokId: "k1", judul: "BAST", no: "x", ent: "isl", pdfPath: "dailyjob/k1/dok/d1/bast.pdf", dibuatOleh: "uid-sales2", aktif: true, berlakuSampai: Date.now() + 864e5, diubah: 1, ...o });
    await assertFails(setDoc(doc(sales2(), "dj_dok_bagi/bJahat00000000000000001"), d({ pdfUrl: "https://firebasestorage.googleapis.com/v0/b/system-marketing-bd-isl-2026.firebasestorage.app/o/dailyjob%2Fk1%2Fdok%2Fd1%2Fbast.pdf?alt=media&token=1a2b-3c4d" })));
    await assertFails(setDoc(doc(sales2(), "dj_dok_bagi/bJahat00000000000000002"), d({ pdfPath: "rahasia/ttd.png" })));
    await assertFails(setDoc(doc(sales2(), "dj_dok_bagi/bJahat00000000000000003"), d({ pdfPath: "dailyjob/k1/dana/u/nota.pdf" })));
    await assertFails(setDoc(doc(sales2(), "dj_dok_bagi/bJahat00000000000000004"), d({ aktif: "ya" })));
    await assertSucceeds(setDoc(doc(sales2(), "dj_dok_bagi/bSah000000000000000000001"), d({})));
    await assertFails(updateDoc(doc(sales2(), "dj_dok_bagi/bSah000000000000000000001"), { dibuatOleh: "uid-lain" }));
    await assertFails(updateDoc(doc(sales2(), "dj_dok_bagi/bSah000000000000000000001"), { pdfUrl: "https://evil.test/x.pdf" }));
    await assertFails(updateDoc(doc(sales2(), "dj_dok_bagi/bSah000000000000000000001"), { pdfUrl: "https://firebasestorage.googleapis.com/v0/b/system-marketing-bd-isl-2026.firebasestorage.app/o/dailyjob%2Fk1%2Fdok%2Fd1%2Fbast.pdf?alt=media&token=1a2b-3c4d" }));
    await assertSucceeds(setDoc(doc(sales2(), "dj_dok_bagi/bAktif000000000000000001"), d({ dokId: "d-terbit", berlakuSampai: Date.now() + 2 * 864e5 })));
  });
  it("kelompok lain tidak membuat tautan BAST k1", () => assertFails(setDoc(doc(dj2(), "dj_dok_bagi/bBaru000000000000000002"), { dokId: "d-terbit", kelompokId: "k1", judul: "BAST", no: "x", ent: "isl", pdfPath: "dailyjob/k1/dok/d-terbit/bast.pdf", dibuatOleh: "uid-dj2", aktif: true, berlakuSampai: Date.now() + 864e5 })));
});

describe("Daily Job: Berita Acara (dj_dok jenis ba) dan template jenis BA (dj_ba_jenis)", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), dj2 = () => ctx("uid-dj2", "dj2@isl.test"), ang = () => ctx("uid-anggota", "anggota@dj.isl-hub.app"), sales2 = () => ctx("uid-sales2", "sales2@isl.test");
  const ba = (uid, extra = {}) => ({ kelompokId: "k1", jenis: "ba", sub: "Kecelakaan", status: "draf", ent: "isl", no: "", np: "B 1234 XY", unit: "", data: { kron: "x" }, dibuatOleh: uid, namaOleh: "Uji", dibuat: Date.now(), diubah: Date.now(), terbit: null, pdf: "", token: "", ...extra });
  const jenis = (extra = {}) => ({ kelompokId: "k1", nama: "Banjir", judul: "BERITA ACARA BANJIR", sec: [{ id: "kej", t: "Kejadian" }], dibuatOleh: "uid-dj1", dibuat: Date.now(), diubah: Date.now(), ...extra });
  before(async () => { await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_ba_jenis/t1"), jenis())); });
  it("anggota membuat draf BA; anggota akun tim juga", async () => { await assertSucceeds(setDoc(doc(sales2(), "dj_dok/ba-1"), ba("uid-sales2"))); await assertSucceeds(setDoc(doc(ang(), "dj_dok/ba-2"), ba("uid-anggota"))); });
  it("BA langsung terbit atau tanpa nomor saat terbit ditolak", async () => { await assertFails(setDoc(doc(sales2(), "dj_dok/ba-3"), ba("uid-sales2", { status: "terbit", no: "ISL/BA/2612/0001" }))); await assertFails(updateDoc(doc(sales2(), "dj_dok/ba-1"), { status: "terbit", no: "" })); });
  it("pembuat menerbitkan BA dengan nomor, lalu terkunci", async () => { await assertSucceeds(updateDoc(doc(sales2(), "dj_dok/ba-1"), { status: "terbit", no: "ISL/BA/2612/0001", terbit: Date.now() })); await assertFails(updateDoc(doc(sales2(), "dj_dok/ba-1"), { np: "B 9 ZZ" })); });
  it("orang luar kelompok tidak membuat BA", () => assertFails(setDoc(doc(dj2(), "dj_dok/ba-4"), ba("uid-dj2"))));
  it("anggota kelompok membaca template; orang luar ditolak", async () => { await assertSucceeds(getDoc(doc(sales2(), "dj_ba_jenis/t1"))); await assertFails(getDoc(doc(dj2(), "dj_ba_jenis/t1"))); });
  it("kepala kelompok dan master membuat template", async () => { await assertSucceeds(setDoc(doc(dj1(), "dj_ba_jenis/t2"), jenis())); await assertSucceeds(setDoc(doc(master(), "dj_ba_jenis/t3"), jenis({ dibuatOleh: "uid-master" }))); });
  it("anggota biasa (Ops) tidak membuat template", async () => { await assertFails(setDoc(doc(sales2(), "dj_ba_jenis/t4"), jenis({ dibuatOleh: "uid-sales2" }))); await assertFails(setDoc(doc(ang(), "dj_ba_jenis/t5"), jenis({ dibuatOleh: "uid-anggota" }))); });
  it("template: kepala mengubah, anggota biasa tidak; field aneh ditolak", async () => { await assertSucceeds(updateDoc(doc(dj1(), "dj_ba_jenis/t1"), { judul: "BA BANJIR 2" })); await assertFails(updateDoc(doc(sales2(), "dj_ba_jenis/t1"), { judul: "x" })); await assertFails(setDoc(doc(dj1(), "dj_ba_jenis/t6"), jenis({ aneh: 1 }))); });
  it("hapus template hanya master", async () => { await assertFails(deleteDoc(doc(dj1(), "dj_ba_jenis/t2"))); await assertSucceeds(deleteDoc(doc(master(), "dj_ba_jenis/t2"))); });
});

describe("Daily Job: Pengaturan Tracking (dj_atur)", () => {
  const dj1 = () => ctx("uid-dj1", "dj1@isl.test"), dj2 = () => ctx("uid-dj2", "dj2@isl.test"), ang = () => ctx("uid-anggota", "anggota@dj.isl-hub.app"), sales2 = () => ctx("uid-sales2", "sales2@isl.test");
  const cek = [{ n: "Eksterior", items: ["Lampu"] }], kon = { nama: "Rina", wa: "0812", email: "r@isl.test", promo: "Hubungi kami." };
  const op = (uid, o = {}) => ({ diubahOleh: uid, diubah: Date.now(), ...o });
  before(async () => { await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_atur/k1"), { cek: { cdd: cek }, sla: { jam: 24, target: 95 }, diubahOleh: "x" })); });
  it("anggota kelompok membaca; orang luar ditolak", async () => { await assertSucceeds(getDoc(doc(sales2(), "dj_atur/k1"))); await assertSucceeds(getDoc(doc(ang(), "dj_atur/k1"))); await assertFails(getDoc(doc(dj2(), "dj_atur/k1"))); });
  it("kepala mengubah bagian operasional (kontak, cek)", async () => {
    await assertSucceeds(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { kontak: kon })));
    await assertSucceeds(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { cek: { cdd: [...cek, { n: "Baru", items: ["X"] }] } })));
  });
  it("kepala juga mengubah bagian kritikal (sla, dana, bagi)", async () => {
    await assertSucceeds(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { sla: { jam: 48, target: 90 } })));
    await assertSucceeds(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { dana: { batasHead: 1 } })));
    await assertSucceeds(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { bagi: { hari: 30 } })));
  });
  it("Admin Tracking eksplisit (adminKel) mengubah sla; anggota biasa tetap ditolak", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_kelompok/k1"), { nama: "Marketing", kepala: ["uid-dj1"], adminKel: ["uid-djpolos"] }));
    await assertSucceeds(updateDoc(doc(ctx("uid-djpolos", "djpolos@isl.test"), "dj_atur/k1"), op("uid-djpolos", { sla: { jam: 36, target: 90 } })));
    await assertFails(updateDoc(doc(sales2(), "dj_atur/k1"), op("uid-sales2", { sla: { jam: 12, target: 90 } })));
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_kelompok/k1"), { nama: "Marketing", kepala: ["uid-dj1"] })); // kembalikan: adminKel kosong
  });
  it("kepala tidak menghapus kunci atau jenis unit yang sudah ada", async () => {
    await assertFails(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { sla: deleteField() })));
    await assertFails(updateDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { cek: { van: cek } })));
  });
  it("anggota biasa (Ops) tidak menulis apa pun", async () => { await assertFails(updateDoc(doc(sales2(), "dj_atur/k1"), op("uid-sales2", { kontak: kon }))); await assertFails(setDoc(doc(ang(), "dj_atur/k9"), op("uid-anggota", { kontak: kon }))); });
  it("admin mengubah bagian kritikal; nilai di luar batas ditolak", async () => {
    await assertSucceeds(updateDoc(doc(admin(), "dj_atur/k1"), op("uid-admin", { sla: { jam: 48, target: 90 }, dana: { batasHead: 7500000 }, bagi: { hari: 90 } })));
    await assertFails(updateDoc(doc(admin(), "dj_atur/k1"), op("uid-admin", { bagi: { hari: 900 } })));
    await assertFails(updateDoc(doc(admin(), "dj_atur/k1"), op("uid-admin", { kontak: { ...kon, nama: "x".repeat(61) } })));
    await assertFails(updateDoc(doc(admin(), "dj_atur/k1"), op("uid-admin", { rahasia: 1 })));
  });
  it("admin tidak menghapus kunci; master boleh", async () => {
    await assertFails(updateDoc(doc(admin(), "dj_atur/k1"), op("uid-admin", { dana: deleteField() })));
    await assertSucceeds(updateDoc(doc(master(), "dj_atur/k1"), op("uid-master", { dana: deleteField() })));
  });
  it("hapus dokumen hanya master", async () => { await assertFails(deleteDoc(doc(admin(), "dj_atur/k1"))); await assertSucceeds(deleteDoc(doc(master(), "dj_atur/k1"))); });
  it("kepala membuat dokumen baru (operasional dan kritikal)", async () => {
    await assertSucceeds(setDoc(doc(dj1(), "dj_atur/k1"), op("uid-dj1", { sla: { jam: 24, target: 95 }, kontak: kon })));
  });
});

describe("Daily Job: akun anggota tim (peran dj) hanya Daily Job", () => {
  const ang = () => ctx("uid-anggota", "anggota@dj.isl-hub.app"), anon = () => env.unauthenticatedContext().firestore();
  it("anggota dj membaca kop dokumen (dok_kop) tetapi tidak menulisnya", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dok_kop/umum"), { kop: { tagline: "x" }, cap: null, logo: null }));
    await assertSucceeds(getDoc(doc(ang(), "dok_kop/umum")));
    await assertFails(setDoc(doc(ang(), "dok_kop/umum"), { kop: {} }));
    await assertFails(setDoc(doc(master(), "dok_kop/umum"), { kop: {} }));
  });
  it("tanpa login tidak membaca dok_kop", () => assertFails(getDoc(doc(anon(), "dok_kop/umum"))));
  it("anggota membaca job kelompoknya", () => assertSucceeds(getDoc(doc(ang(), "dj_job/j-k1"))));
  it("anggota membuat dan menilai: komentar boleh, penilaian tidak", async () => { await assertSucceeds(setDoc(doc(ang(), "dj_job/j-akt/aktivitas/ag1"), { uid: "uid-anggota", oleh: "Anggota", peran: "anggota", jenis: "komentar", teks: "ok", nilai: "", waktu: 1 })); await assertFails(setDoc(doc(ang(), "dj_job/j-akt/aktivitas/ag2"), { uid: "uid-anggota", oleh: "Anggota", peran: "anggota", jenis: "komentar", teks: "ok", nilai: "setuju", waktu: 1 })); });
  it("anggota membaca daftar kelompok", () => assertSucceeds(getDoc(doc(ang(), "dj_kelompok/k1"))));
  it("anggota tidak membaca tarif", () => assertFails(getDoc(doc(ang(), "master_tarif/apa-saja"))));
  it("anggota tidak membaca customer", () => assertFails(getDocs(collection(ang(), "cu_customers"))));
  it("anggota tidak membaca quotation", () => assertFails(getDoc(doc(ang(), "qt_quotations/q-sales"))));
  it("anggota tidak membaca akun orang lain", () => assertFails(getDoc(doc(ang(), "pengguna/uid-sales"))));
  it("anggota membaca profilnya sendiri", () => assertSucceeds(getDoc(doc(ang(), "pengguna/uid-anggota"))));
  it("anggota tidak mengubah peran atau kelompoknya", async () => { await assertFails(updateDoc(doc(ang(), "pengguna/uid-anggota"), { peran: "sales" })); await assertFails(updateDoc(doc(ang(), "pengguna/uid-anggota"), { kelompokDJ: "k2" })); });
  it("anggota mendaftarkan token notifikasi", () => assertSucceeds(setDoc(doc(ang(), "dj_token/uid-anggota_t1"), { uid: "uid-anggota", token: "tk", agen: "uji", diubah: 1 })));
  it("alias login tidak bisa dibaca klien, login pun (lewat callable cariLogin)", async () => { await assertFails(getDoc(doc(anon(), "dj_login/u_anggota"))); await assertFails(getDoc(doc(dj1(), "dj_login/u_anggota"))); });
  it("batas_login tertutup untuk klien", async () => { await assertFails(getDoc(doc(ang(), "batas_login/ip_x"))); await assertFails(setDoc(doc(ang(), "batas_login/ip_x"), { n: 0, kedaluwarsa: 0 })); });
  it("alias login tidak bisa didaftar atau ditulis", async () => { await assertFails(getDocs(collection(anon(), "dj_login"))); await assertFails(setDoc(doc(dj1(), "dj_login/u_palsu"), { email: "x@y.z" })); });
  it("kelompok lain tidak membaca job anggota", () => assertFails(getDoc(doc(ctx("uid-dj2", "dj2@isl.test"), "dj_job/j-k1"))));
});

describe("Daily Job: tingkat penetap target (master > admin > kepala > anggota)", () => {
  const sal2 = () => ctx("uid-sales2", "sales2@isl.test"), kep = () => ctx("uid-dj1", "dj1@isl.test"), adm = () => ctx("uid-admin", "admin@isl.test"), mas = () => ctx("uid-master", MASTER);
  const baru = (id, tingkat) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_job/" + id), { kelompokId: "k1", judul: "T", status: "baru", tglTarget: "2026-11-20", targetTingkat: tingkat }));
  it("anggota membuat job dengan target sendiri (tingkat 1)", () => assertSucceeds(setDoc(doc(sal2(), "dj_job/tg1"), { kelompokId: "k1", judul: "T", status: "baru", tglTarget: "2026-11-20", targetTingkat: 1 })));
  it("anggota tidak boleh mengaku tingkat lebih tinggi", () => assertFails(setDoc(doc(sal2(), "dj_job/tg2"), { kelompokId: "k1", judul: "T", status: "baru", tglTarget: "2026-11-20", targetTingkat: 3 })));
  it("anggota mengubah target miliknya (tingkat 1)", async () => { await baru("tg3", 1); await assertSucceeds(updateDoc(doc(sal2(), "dj_job/tg3"), { tglTarget: "2026-11-25", targetTingkat: 1 })); });
  it("kepala divisi tidak bisa menetapkan target tingkat 2", async () => { await baru("tg4", 1); await assertFails(updateDoc(doc(kep(), "dj_job/tg4"), { tglTarget: "2026-11-22", targetTingkat: 2 })); });
  it("anggota tidak bisa mengubah target yang ditetapkan kepala", async () => { await baru("tg5", 2); await assertFails(updateDoc(doc(sal2(), "dj_job/tg5"), { tglTarget: "2026-11-30", targetTingkat: 1 })); });
  it("anggota tidak bisa menurunkan tingkat target", async () => { await baru("tg6", 2); await assertFails(updateDoc(doc(sal2(), "dj_job/tg6"), { targetTingkat: 1 })); });
  it("anggota tetap bisa mengubah isian lain pada job bertarget terkunci", async () => { await baru("tg7", 2); await assertSucceeds(updateDoc(doc(sal2(), "dj_job/tg7"), { status: "proses" })); });
  it("admin mengubah target tingkat 2", async () => { await baru("tg8", 2); await assertSucceeds(updateDoc(doc(adm(), "dj_job/tg8"), { tglTarget: "2026-11-28", targetTingkat: 3 })); });
  it("master mengubah target admin (tingkat 3)", async () => { await baru("tg9", 3); await assertSucceeds(updateDoc(doc(mas(), "dj_job/tg9"), { tglTarget: "2026-12-01", targetTingkat: 4 })); });
  it("admin tidak bisa mengubah target yang ditetapkan master", async () => { await baru("tg10", 4); await assertFails(updateDoc(doc(adm(), "dj_job/tg10"), { tglTarget: "2026-12-05", targetTingkat: 3 })); });
  it("kepala divisi tidak bisa mengubah target admin", async () => { await baru("tg11", 3); await assertFails(updateDoc(doc(kep(), "dj_job/tg11"), { tglTarget: "2026-12-06", targetTingkat: 2 })); });
  it("hanya satu kepala divisi per kelompok", async () => { await assertFails(setDoc(doc(adm(), "dj_kelompok/kx"), { nama: "X", dibuat: "2026-11-14", kepala: ["a", "b"] })); await assertSucceeds(setDoc(doc(adm(), "dj_kelompok/ky"), { nama: "Y", dibuat: "2026-11-14", kepala: ["a"], bawaan: true })); });
});

describe("Legal: kontrak (master dan admin) dan MOM (pemilik; final terkunci)", () => {
  const mom = (pemilik, status = "draf") => ({ pemilikUid: pemilik, status, judul: "Rapat", tanggal: "2026-11-19" });
  const seed = (path, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
  it("kontrak: admin dan master boleh, sales dan lihat tidak", async () => {
    await assertSucceeds(setDoc(doc(admin(), "lg_kontrak/k1"), { pihak: "PT A", jenis: "customer" }));
    await assertSucceeds(getDoc(doc(master(), "lg_kontrak/k1")));
    await assertFails(getDoc(doc(sales(), "lg_kontrak/k1")));
    await assertFails(getDoc(doc(lihat(), "lg_kontrak/k1")));
    await assertFails(setDoc(doc(sales(), "lg_kontrak/k2"), { pihak: "PT B" }));
  });
  it("perusahaan grup: hanya master dan admin", async () => {
    await assertSucceeds(setDoc(doc(admin(), "lg_perusahaan/p1"), { nama: "PT ISL", tipe: "induk" }));
    await assertSucceeds(getDoc(doc(master(), "lg_perusahaan/p1")));
    await assertFails(getDoc(doc(sales(), "lg_perusahaan/p1")));
    await assertFails(setDoc(doc(sales(), "lg_perusahaan/p2"), { nama: "X" }));
  });
  it("MOM: sales membuat draf miliknya, tidak atas nama orang lain atau langsung final", async () => {
    await assertSucceeds(setDoc(doc(sales(), "lg_mom/m1"), mom("uid-sales")));
    await assertFails(setDoc(doc(sales(), "lg_mom/m2"), mom("uid-admin")));
    await assertFails(setDoc(doc(sales(), "lg_mom/m3"), mom("uid-sales", "final")));
  });
  it("MOM: sales hanya membaca miliknya; admin membaca semua; lihat tidak", async () => {
    await seed("lg_mom/m-admin", mom("uid-admin"));
    await assertSucceeds(getDoc(doc(sales(), "lg_mom/m1")));
    await assertFails(getDoc(doc(sales(), "lg_mom/m-admin")));
    await assertSucceeds(getDoc(doc(admin(), "lg_mom/m1")));
    await assertFails(getDoc(doc(lihat(), "lg_mom/m1")));
  });
  it("MOM: draf bisa difinalkan pemiliknya, lalu terkunci dari pemilik", async () => {
    await assertSucceeds(updateDoc(doc(sales(), "lg_mom/m1"), { status: "final", nomor: "MOM/ISL/XI/2026/001" }));
    await assertFails(updateDoc(doc(sales(), "lg_mom/m1"), { judul: "Diubah" }));
    await assertFails(deleteDoc(doc(sales(), "lg_mom/m1")));
    await assertSucceeds(updateDoc(doc(admin(), "lg_mom/m1"), { judul: "Koreksi admin" }));
  });
  it("MOM: draf boleh dihapus pemiliknya, bukan sales lain", async () => {
    await seed("lg_mom/m-del", mom("uid-sales"));
    await assertFails(deleteDoc(doc(sales2(), "lg_mom/m-del")));
    await assertSucceeds(deleteDoc(doc(sales(), "lg_mom/m-del")));
  });
  it("penghitung nomor MOM tidak bisa turun; saran peserta milik sendiri", async () => {
    await assertSucceeds(setDoc(doc(sales(), "lg_counters/mom-2026"), { nilai: 5 }));
    await assertFails(setDoc(doc(sales(), "lg_counters/mom-2026"), { nilai: 2 }));
    await assertSucceeds(setDoc(doc(sales(), "lg_peserta/uid-sales"), { nama: ["Pak Iwan"] }));
    await assertFails(getDoc(doc(admin(), "lg_peserta/uid-sales")));
  });
});

describe("Izin per modul (pengguna.akses): hanya membatasi", () => {
  const atur = (uid, akses) => env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "pengguna/" + uid), { akses }));
  const hapusAkses = (uid) => env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "pengguna/" + uid), { akses: {} }));
  const draf = { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] };
  after(async () => { for (const u of ["uid-sales", "uid-lihat", "uid-admin", "uid-dj1"]) await hapusAkses(u); });

  it("tanpa akses: perilaku lama (sales membaca quotation miliknya)", async () => { await hapusAkses("uid-sales"); await assertSucceeds(getDoc(doc(sales(), "qt_quotations/q-sales"))); });
  it("sales qt=1 membaca tapi tidak membuat quotation", async () => {
    await atur("uid-sales", { qt: 1 });
    await assertSucceeds(getDoc(doc(sales(), "qt_quotations/q-sales")));
    await assertFails(setDoc(doc(sales(), "qt_quotations/q-baru-1"), draf));
  });
  it("sales qt=0 tidak membaca quotation miliknya", async () => { await atur("uid-sales", { qt: 0 }); await assertFails(getDoc(doc(sales(), "qt_quotations/q-sales"))); });
  it("sales qt=2 tetap bisa membuat quotation", async () => { await atur("uid-sales", { qt: 2 }); await assertSucceeds(setDoc(doc(sales(), "qt_quotations/q-baru-2"), draf)); });
  it("lihat mr=0 qt=0: tidak membaca master_tarif; qt=1: membaca (dipakai quotation)", async () => {
    await atur("uid-lihat", { mr: 0, qt: 0 }); await assertFails(getDoc(doc(lihat(), "master_tarif/t1")));
    await atur("uid-lihat", { mr: 0, qt: 1 }); await assertSucceeds(getDoc(doc(lihat(), "master_tarif/t1")));
  });
  it("lihat cu=0 qt=0: tidak membaca customer", async () => { await atur("uid-lihat", { cu: 0, qt: 0 }); await assertFails(getDoc(doc(lihat(), "cu_customers/c1"))); });
  it("admin mr=1: membaca tetapi tidak mengubah master_tarif", async () => {
    await atur("uid-admin", { mr: 1 });
    await assertSucceeds(getDoc(doc(admin(), "master_tarif/t1")));
    await assertFails(setDoc(doc(admin(), "master_tarif/t-baru"), { nama: "x" }));
    await hapusAkses("uid-admin"); await assertSucceeds(setDoc(doc(admin(), "master_tarif/t-baru"), { nama: "x" }));
  });
  it("admin lg=0: tidak membaca kontrak legal", async () => { await atur("uid-admin", { lg: 0 }); await assertFails(getDoc(doc(admin(), "lg_kontrak/k1"))); await hapusAkses("uid-admin"); });
  it("daily job dj=1: membaca job kelompoknya tetapi tidak mengubah; dj=0: tidak membaca", async () => {
    await atur("uid-dj1", { dj: 1 });
    await assertSucceeds(getDoc(doc(dj1(), "dj_job/j-k1")));
    await assertFails(updateDoc(doc(dj1(), "dj_job/j-k1"), { judul: "Ubah" }));
    await atur("uid-dj1", { dj: 0 }); await assertFails(getDoc(doc(dj1(), "dj_job/j-k1")));
  });
  it("master tidak pernah dibatasi", async () => { await assertSucceeds(updateDoc(doc(master(), "dj_job/j-k1"), { tglTarget: "2026-12-31", targetTingkat: 4 })); });
  it("admin mengatur akses sales; tidak mengatur akses admin lain; sales tidak mengubah aksesnya sendiri", async () => {
    await assertSucceeds(updateDoc(doc(admin(), "pengguna/uid-sales"), { akses: { qt: 2 } }));
    await assertFails(updateDoc(doc(sales(), "pengguna/uid-sales"), { akses: { qt: 2, mr: 2 } }));
    await assertFails(updateDoc(doc(sales(), "pengguna/uid-lihat"), { akses: {} }));
    await assertSucceeds(updateDoc(doc(master(), "pengguna/uid-admin"), { akses: { mr: 1 } }));
  });
});

describe("Master Uang Jalan (uj_master, uj_riwayat): master dan admin tulis, hanya master hapus", () => {
  const baris = { pickup: "Cikarang", tujuan: "Subang", armada: "cdd", total: 646000 };
  it("master dan admin menulis dan membaca baris", async () => { await assertSucceeds(setDoc(doc(master(), "uj_master/u1"), baris)); await assertSucceeds(setDoc(doc(admin(), "uj_master/u2"), baris)); await assertSucceeds(getDoc(doc(admin(), "uj_master/u1"))); });
  it("hapus baris hanya master (admin ditolak)", async () => { await assertFails(deleteDoc(doc(admin(), "uj_master/u2"))); await assertSucceeds(deleteDoc(doc(master(), "uj_master/u2"))); });
  it("sales dan lihat saja tidak membaca atau menulis", async () => { await assertFails(getDoc(doc(sales(), "uj_master/u1"))); await assertFails(setDoc(doc(sales(), "uj_master/u3"), baris)); await assertFails(setDoc(doc(lihat(), "uj_master/u4"), baris)); });
  it("riwayat: admin menambah, tidak bisa mengubah atau menghapus", async () => { await assertSucceeds(setDoc(doc(admin(), "uj_riwayat/r1"), { kunci: "u1", lama: 1 })); await assertFails(updateDoc(doc(admin(), "uj_riwayat/r1"), { lama: 2 })); await assertFails(deleteDoc(doc(admin(), "uj_riwayat/r1"))); });
});

describe("Template project Uang Jalan (uj_project): sama seperti uj_master", () => {
  const t = { kode: "PRJ-IND01", rasio: { cdd: 5 } };
  it("master dan admin menulis dan membaca; hapus hanya master", async () => { await assertSucceeds(setDoc(doc(master(), "uj_project/PRJ-IND01"), t)); await assertSucceeds(setDoc(doc(admin(), "uj_project/PRJ-X"), t)); await assertSucceeds(getDoc(doc(admin(), "uj_project/PRJ-IND01"))); await assertFails(deleteDoc(doc(admin(), "uj_project/PRJ-X"))); await assertSucceeds(deleteDoc(doc(master(), "uj_project/PRJ-X"))); });
  it("sales dan lihat saja ditolak", async () => { await assertFails(getDoc(doc(sales(), "uj_project/PRJ-IND01"))); await assertFails(setDoc(doc(lihat(), "uj_project/Z"), t)); });
});

describe("Notifikasi email: pengaturan dan antrean", () => {
  const sedia = (st) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_email/n1"), { kelompokId: "k1", status: st, kirimPada: 1 }));
  it("pengaturan: master dan admin tulis dan baca; sales, lihat, dj ditolak", async () => {
    await assertSucceeds(setDoc(doc(master(), "notif_pengaturan/k1"), { kejadian: {} })); await assertSucceeds(setDoc(doc(admin(), "notif_pengaturan/k1"), { kejadian: {} })); await assertSucceeds(getDoc(doc(admin(), "notif_pengaturan/k1")));
    for (const k of [sales(), lihat()]) await assertFails(getDoc(doc(k, "notif_pengaturan/k1")));
    for (const k of [sales(), lihat(), dj1()]) await assertFails(setDoc(doc(k, "notif_pengaturan/k1"), { kejadian: { x: 1 } }));
    await assertSucceeds(getDoc(doc(dj1(), "notif_pengaturan/k1"))); // kepala k1 boleh membaca (mengubah sakelar non-kritis)
  });
  it("antre boleh dibatalkan master dan admin", async () => { await sedia("antre"); await assertSucceeds(updateDoc(doc(admin(), "dj_email/n1"), { status: "batal" })); });
  it("gagal boleh dikirim ulang (antre + kirimPada)", async () => { await sedia("gagal"); await assertSucceeds(updateDoc(doc(master(), "dj_email/n1"), { status: "antre", kirimPada: 5 })); });
  it("status lain atau kolom lain ditolak", async () => {
    await sedia("antre"); await assertFails(updateDoc(doc(admin(), "dj_email/n1"), { status: "terkirim" })); await assertFails(updateDoc(doc(admin(), "dj_email/n1"), { status: "batal", ke: "x@y.id" }));
    await sedia("terkirim"); await assertFails(updateDoc(doc(admin(), "dj_email/n1"), { status: "antre" }));
  });
  it("kuota: master dan admin membaca; tidak ada yang menulis; sales dan anggota tidak membaca", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "notif_kuota/h_2026-11-26"), { n: 3 }));
    await assertSucceeds(getDoc(doc(master(), "notif_kuota/h_2026-11-26"))); await assertSucceeds(getDoc(doc(admin(), "notif_kuota/h_2026-11-26")));
    await assertFails(setDoc(doc(master(), "notif_kuota/h_2026-11-26"), { n: 0 })); await assertFails(getDoc(doc(sales(), "notif_kuota/h_2026-11-26"))); await assertFails(getDoc(doc(dj1(), "notif_kuota/h_2026-11-26")));
  });
  it("biaya sistem: master dan admin membaca; sales dan lihat ditolak; klien tidak menulis", async () => {
    for (const k of ["biaya_sistem/ringkas", "biaya_harian/2026-12-11", "biaya_topup/t1", "biaya_log/l1"]) {
      await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), k), { n: 1 }));
      await assertSucceeds(getDoc(doc(master(), k))); await assertSucceeds(getDoc(doc(admin(), k)));
      await assertFails(getDoc(doc(sales(), k))); await assertFails(getDoc(doc(lihat(), k))); await assertFails(getDoc(doc(dj1(), k)));
      await assertFails(setDoc(doc(master(), k), { n: 2 })); await assertFails(setDoc(doc(admin(), k), { n: 2 })); await assertFails(deleteDoc(doc(master(), k)));
    }
  });
  it("batas kuota disimpan di notif_pengaturan/_kuota: master dan admin saja", async () => { await assertSucceeds(setDoc(doc(admin(), "notif_pengaturan/_kuota"), { batasHari: 80, batasBulan: 2500 })); await assertFails(setDoc(doc(sales(), "notif_pengaturan/_kuota"), { batasHari: 9999 })); });
  it("anggota dan sales tidak mengubah antrean", async () => { await sedia("antre"); await assertFails(updateDoc(doc(dj1(), "dj_email/n1"), { status: "batal" })); await assertFails(updateDoc(doc(sales(), "dj_email/n1"), { status: "batal" })); });
});

describe("Bahasa tampilan per akun", () => {
  const anggota = () => ctx("uid-anggota", "anggota@dj.isl-hub.app");
  it("akun aktif (lihat, anggota DJ) boleh mengubah pengaturanPribadi.bahasa miliknya", async () => {
    for (const [k, uid] of [[lihat, "uid-lihat"], [anggota, "uid-anggota"]]) { await assertSucceeds(updateDoc(doc(k(), "pengguna/" + uid), { "pengaturanPribadi.bahasa": "en" })); await assertSucceeds(updateDoc(doc(k(), "pengguna/" + uid), { "pengaturanPribadi.bahasa": "id" })); }
  });
  it("nilai selain id/en, kunci lain, atau akun orang lain ditolak", async () => {
    await assertFails(updateDoc(doc(lihat(), "pengguna/uid-lihat"), { "pengaturanPribadi.bahasa": "fr" }));
    await assertFails(updateDoc(doc(lihat(), "pengguna/uid-lihat"), { "pengaturanPribadi.lain": 1 }));
    await assertFails(updateDoc(doc(lihat(), "pengguna/uid-lihat"), { "pengaturanPribadi.bahasa": "en", peran: "admin" }));
    await assertFails(updateDoc(doc(lihat(), "pengguna/uid-anggota"), { "pengaturanPribadi.bahasa": "en" }));
  });
});

describe("Direktori nama akun (nama_akun)", () => {
  const anggota = () => ctx("uid-anggota", "anggota@dj.isl-hub.app"), pending = () => ctx("uid-pending", "pending@isl.test");
  before(() => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "nama_akun/uid-sales"), { nama: "Sales", username: "", email: "sales@isl.test", peran: "sales" })));
  it("akun aktif (master, admin, sales, lihat, anggota DJ) membaca", async () => { for (const k of [master, admin, sales, lihat, anggota]) await assertSucceeds(getDoc(doc(k(), "nama_akun/uid-sales"))); });
  it("akun belum disetujui tidak membaca", async () => { // akun sendiri: uid-pending sudah disetujui oleh tes sebelumnya
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "pengguna/uid-tunggu-na"), { email: "tunggu-na@isl.test", nama: "Tunggu", peranDiminta: "sales", peran: null, status: "menunggu" }));
    await assertFails(getDoc(doc(ctx("uid-tunggu-na", "tunggu-na@isl.test"), "nama_akun/uid-sales")));
  });
  it("klien tidak boleh menulis atau menghapus (hanya server)", async () => {
    for (const k of [master, admin, sales]) { await assertFails(setDoc(doc(k(), "nama_akun/uid-x"), { nama: "X" })); await assertFails(updateDoc(doc(k(), "nama_akun/uid-sales"), { nama: "X" })); await assertFails(deleteDoc(doc(k(), "nama_akun/uid-sales"))); }
  });
});

describe("Kunci Google Maps (pengaturan_server/google) dan cache_rute", () => {
  const sah = () => ({ apiKey: "AIza-uji", diubahOleh: "Master", diubahPada: serverTimestamp() });
  it("master boleh menulis kunci dengan field yang benar", async () => { await assertSucceeds(setDoc(doc(master(), "pengaturan_server/google"), sah())); });
  it("master tetap tidak bisa membaca kunci (server saja)", async () => { await assertFails(getDoc(doc(master(), "pengaturan_server/google"))); });
  it("field di luar apiKey/diubahOleh/diubahPada ditolak, dan dokumen lain ditolak", async () => {
    await assertFails(setDoc(doc(master(), "pengaturan_server/google"), { ...sah(), x: 1 }));
    await assertFails(setDoc(doc(master(), "pengaturan_server/lain"), sah()));
  });
  it("admin dan sales tidak bisa menulis maupun membaca", async () => {
    for (const k of [admin, sales]) { await assertFails(setDoc(doc(k(), "pengaturan_server/google"), sah())); await assertFails(getDoc(doc(k(), "pengaturan_server/google"))); }
  });
  it("cache_rute tertutup untuk semua klien", async () => { for (const k of [master, admin]) { await assertFails(getDoc(doc(k(), "cache_rute/h1"))); await assertFails(setDoc(doc(k(), "cache_rute/h1"), { x: 1 })); } });
  it("mr_jarak tertutup untuk semua klien", async () => { for (const k of [master, admin]) { await assertFails(getDoc(doc(k(), "mr_jarak/h1"))); await assertFails(setDoc(doc(k(), "mr_jarak/h1"), { x: 1 })); } });
});

describe("Tanda tangan email (pengaturan_umum/tanda_tangan_email)", () => {
  const sah = () => ({ nama: "Ega", jabatan: "Marketing", jabatanEn: "Marketing", telp: "(021) 2249 5947", wa: "0812", email: "market@isl.test", alamat: "Jakarta", layanan: ["depo", "customs"], diubah: serverTimestamp() });
  const ref = (k) => doc(k(), "pengaturan_umum/tanda_tangan_email");
  it("master boleh menulis dan membaca", async () => { await assertSucceeds(setDoc(ref(master), sah())); await assertSucceeds(getDoc(ref(master))); });
  it("admin boleh membaca tapi tidak menulis", async () => { await assertSucceeds(getDoc(ref(admin))); await assertFails(setDoc(ref(admin), sah())); });
  it("sales tidak bisa membaca maupun menulis", async () => { await assertFails(getDoc(ref(sales))); await assertFails(setDoc(ref(sales), sah())); });
  it("field asing, tipe salah, teks > 200, layanan tak dikenal ditolak", async () => {
    await assertFails(setDoc(ref(master), { ...sah(), x: 1 }));
    await assertFails(setDoc(ref(master), { ...sah(), nama: 5 }));
    await assertFails(setDoc(ref(master), { ...sah(), alamat: "a".repeat(201) }));
    await assertFails(setDoc(ref(master), { ...sah(), layanan: ["depo", "script"] }));
    await assertFails(setDoc(ref(master), { ...sah(), layanan: "depo" }));
  });
  it("dokumen lain dan hapus ditolak", async () => { await assertFails(setDoc(doc(master(), "pengaturan_umum/lain"), sah())); await assertFails(deleteDoc(ref(master))); });
});

describe("Harga jual standar per layanan (harga_standar): semua akun membaca, master dan admin menulis, hanya master menghapus", () => {
  const sah = () => ({ lini: "depo", kunci: "depo|k:lolo|ukuran=20ft|per_kontainer|", harga: 450000, diubahOleh: "Ega", diubahPada: serverTimestamp() });
  const ref = (db, id = "hs-uji") => doc(db, "harga_standar", id);
  before(async () => { await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "harga_standar/hs-ada"), { lini: "depo", kunci: "depo|k:lolo|ukuran=40ft|per_kontainer|", harga: 600000, diubahOleh: "Ega", diubahPada: new Date() }); }); });
  it("master dan admin menulis", async () => { await assertSucceeds(setDoc(ref(master()), sah())); await assertSucceeds(setDoc(ref(admin(), "hs-admin"), sah())); });
  it("sales dan lihat saja membaca tetapi tidak menulis", async () => {
    await assertSucceeds(getDoc(doc(sales(), "harga_standar/hs-ada"))); await assertSucceeds(getDoc(doc(lihat(), "harga_standar/hs-ada")));
    await assertFails(setDoc(ref(sales(), "hs-s"), sah())); await assertFails(setDoc(ref(lihat(), "hs-l"), sah()));
    await assertFails(updateDoc(doc(sales(), "harga_standar/hs-ada"), { harga: 1, diubahPada: serverTimestamp() })); await assertFails(deleteDoc(doc(sales(), "harga_standar/hs-ada")));
  });
  it("harga harus angka > 0 dan <= 1e12", async () => {
    for (const harga of [0, -5, 1e13, "450000", null]) await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), harga }));
    await assertSucceeds(setDoc(ref(master(), "hs-maks"), { ...sah(), harga: 1e12 }));
  });
  it("field dikunci: tidak boleh ada tambahan atau kurang, tipe harus benar", async () => {
    await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), x: 1 }));
    const { diubahOleh, ...kurang } = sah(); await assertFails(setDoc(ref(master(), "hs-bad"), kurang));
    await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), lini: 5 })); await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), kunci: "" }));
  });
  it("diubahOleh nama akun, bukan email; diubahPada waktu server", async () => {
    await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), diubahOleh: "ega@isl.test" }));
    await assertFails(setDoc(ref(master(), "hs-bad"), { ...sah(), diubahPada: new Date("2020-01-01") }));
  });
  it("hanya master menghapus (kembali otomatis); admin ditolak", async () => { await assertFails(deleteDoc(ref(admin(), "hs-admin"))); await assertSucceeds(deleteDoc(ref(master()))); await assertSucceeds(deleteDoc(ref(master(), "hs-admin"))); });
});

describe("Pengaturan biaya Master Rute (uj_pengaturan, mr_penyeberangan, mr_tarif_tol, mr_biaya_riwayat)", () => {
  const kapal = { id: "merak-bakauheni", asal: "Merak", tujuan: "Bakauheni", wilayah: "Banten → Lampung", tarif: { V: 835300, VI: 1285200, VII: 1860400, VIII: 2452400 }, sumber: "asdp", diperbarui: "2026-12-03" };
  const tol = { id: "jakarta-cikampek", koridor: "Trans Jawa", nama: "Jakarta–Cikampek", tarif: { I: 15000, II: 22500, III: 22500, IV: 30000, V: 30000 } };
  it("uj_pengaturan: master dan admin menulis; tipe field baru dicek", async () => {
    await assertSucceeds(setDoc(doc(master(), "uj_pengaturan/umum"), { solar: 6800, insentifArmada: { cde: 150000 }, komponen: [{ nama: "Mel", satuan: "rit", nilai: 100000 }], dicekSolar: "2026-12-03", dicekKapal: "2026-12-03" }, { merge: true }));
    await assertSucceeds(setDoc(doc(admin(), "uj_pengaturan/umum"), { solar: 6900 }, { merge: true }));
    await assertFails(setDoc(doc(master(), "uj_pengaturan/umum"), { insentifArmada: "x" }, { merge: true }));
    await assertFails(setDoc(doc(master(), "uj_pengaturan/umum"), { komponen: "x" }, { merge: true }));
    await assertFails(setDoc(doc(master(), "uj_pengaturan/umum"), { dicekSolar: 20261203 }, { merge: true }));
    await assertFails(setDoc(doc(sales(), "uj_pengaturan/umum"), { solar: 1 }, { merge: true }));
    await assertFails(getDoc(doc(lihat(), "uj_pengaturan/umum")));
  });
  it("mr_penyeberangan: master dan admin menulis dan membaca; hapus hanya master; sales ditolak", async () => {
    await assertSucceeds(setDoc(doc(master(), "mr_penyeberangan/merak-bakauheni"), kapal));
    await assertSucceeds(setDoc(doc(admin(), "mr_penyeberangan/x2"), { ...kapal, id: "x2" }));
    await assertSucceeds(getDoc(doc(admin(), "mr_penyeberangan/merak-bakauheni")));
    await assertFails(deleteDoc(doc(admin(), "mr_penyeberangan/x2")));
    await assertSucceeds(deleteDoc(doc(master(), "mr_penyeberangan/x2")));
    await assertFails(getDoc(doc(sales(), "mr_penyeberangan/merak-bakauheni")));
    await assertFails(setDoc(doc(sales(), "mr_penyeberangan/x3"), kapal));
  });
  it("mr_penyeberangan: field asing, tarif bukan angka, tarif negatif, atau golongan asing ditolak", async () => {
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k1"), { ...kapal, rahasia: 1 }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k2"), { ...kapal, tarif: { V: "1", VI: 1, VII: 1, VIII: 1 } }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k3"), { ...kapal, tarif: { V: -1, VI: 1, VII: 1, VIII: 1 } }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k4"), { ...kapal, tarif: { V: 1, IX: 1 } }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k5"), { ...kapal, asal: "" }));
    await assertSucceeds(setDoc(doc(master(), "mr_penyeberangan/k6"), { ...kapal, id: "k6", latAsal: -5.9, lngAsal: 106, latTujuan: -5.8, lngTujuan: 105.7, pulauAsal: "Jawa", pulauTujuan: "Sumatera", aktif: false }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k7"), { ...kapal, latAsal: 95 }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k8"), { ...kapal, lngTujuan: "106" }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k9"), { ...kapal, aktif: "ya" }));
    await assertFails(setDoc(doc(master(), "mr_penyeberangan/k10"), { ...kapal, pulauAsal: 5 }));
  });
  it("mr_harga: master/admin menulis, hapus hanya master, harga dan armada dicek, sales ditolak", async () => {
    const h = { asalId: "p1", asalNama: "Depo Cikarang", kode: "33.74", kota: "Kota Semarang", armada: "cdd", harga: 2970000, diubahOleh: "Ega", diubahPada: "2026-12-03T00:00:00Z" };
    await assertSucceeds(setDoc(doc(master(), "mr_harga/p1__33.74__cdd"), h));
    await assertSucceeds(setDoc(doc(admin(), "mr_harga/p1__33.74__fu"), { ...h, armada: "fu" }));
    await assertSucceeds(getDoc(doc(admin(), "mr_harga/p1__33.74__cdd")));
    await assertFails(deleteDoc(doc(admin(), "mr_harga/p1__33.74__fu")));
    await assertSucceeds(deleteDoc(doc(master(), "mr_harga/p1__33.74__fu")));
    await assertFails(setDoc(doc(master(), "mr_harga/x1"), { ...h, harga: "1" }));
    await assertFails(setDoc(doc(master(), "mr_harga/x2"), { ...h, harga: 0 }));
    await assertFails(setDoc(doc(master(), "mr_harga/x3"), { ...h, armada: "t20" }));
    await assertFails(setDoc(doc(master(), "mr_harga/x4"), { ...h, rahasia: 1 }));
    await assertFails(getDoc(doc(sales(), "mr_harga/p1__33.74__cdd")));
    await assertFails(setDoc(doc(sales(), "mr_harga/x5"), h));
  });
  it("mr_harga_jual: semua akun aktif membaca, hanya master/admin menulis, isi hanya h dan n", async () => {
    const j = { n: ["Depo Cikarang"], h: { "33_74": { cdd: 2100000, fu: 2500000, t: 1796000000000 } } };
    await assertSucceeds(setDoc(doc(master(), "mr_harga_jual/depo"), j));
    await assertSucceeds(setDoc(doc(admin(), "mr_harga_jual/depo2"), j));
    await assertSucceeds(getDoc(doc(sales(), "mr_harga_jual/depo")));
    await assertSucceeds(getDocs(collection(sales(), "mr_harga_jual")));
    await assertFails(setDoc(doc(sales(), "mr_harga_jual/x1"), j));
    await assertFails(updateDoc(doc(sales(), "mr_harga_jual/depo"), { n: ["x"] }));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "mr_harga_jual/depo")));
    await assertFails(setDoc(doc(master(), "mr_harga_jual/x2"), { ...j, modal: 1 }));
    await assertFails(setDoc(doc(master(), "mr_harga_jual/x3"), { ...j, h: "bukan map" }));
    await assertFails(deleteDoc(doc(admin(), "mr_harga_jual/depo2")));
    await assertSucceeds(deleteDoc(doc(master(), "mr_harga_jual/depo2")));
  });
  it("mr_tarif_tol: master dan admin menulis; hapus hanya master; golongan I-V saja", async () => {
    await assertSucceeds(setDoc(doc(master(), "mr_tarif_tol/jakarta-cikampek"), tol));
    await assertSucceeds(setDoc(doc(admin(), "mr_tarif_tol/t2"), { ...tol, id: "t2" }));
    await assertFails(deleteDoc(doc(admin(), "mr_tarif_tol/t2")));
    await assertSucceeds(deleteDoc(doc(master(), "mr_tarif_tol/t2")));
    await assertFails(setDoc(doc(master(), "mr_tarif_tol/t3"), { ...tol, tarif: { I: 1, VI: 2 } }));
    await assertFails(setDoc(doc(master(), "mr_tarif_tol/t4"), { ...tol, tarif: { I: "15000" } }));
    await assertFails(setDoc(doc(master(), "mr_tarif_tol/t5"), { ...tol, nama: "" }));
    await assertFails(getDoc(doc(sales(), "mr_tarif_tol/jakarta-cikampek")));
    await assertFails(setDoc(doc(lihat(), "mr_tarif_tol/t6"), tol));
  });
  it("mr_biaya_riwayat: admin menambah dan membaca; tidak bisa diubah atau dihapus; sales ditolak", async () => {
    const r = { jenis: "solar", teks: "Solar Rp6.800 → Rp7.000", dampak: "+2%", dampakPct: 2, oleh: "Ega", waktu: "2026-12-03T00:00:00.000Z" };
    await assertSucceeds(setDoc(doc(admin(), "mr_biaya_riwayat/r1"), r));
    await assertSucceeds(getDoc(doc(master(), "mr_biaya_riwayat/r1")));
    await assertFails(updateDoc(doc(admin(), "mr_biaya_riwayat/r1"), { teks: "x" }));
    await assertFails(deleteDoc(doc(master(), "mr_biaya_riwayat/r1")));
    await assertFails(setDoc(doc(sales(), "mr_biaya_riwayat/r2"), r));
    await assertFails(setDoc(doc(admin(), "mr_biaya_riwayat/r3"), { ...r, aneh: 1 }));
  });
  it("mr_jarak tetap tertutup untuk klien", async () => { await assertFails(getDoc(doc(master(), "mr_jarak/h1"))); await assertFails(setDoc(doc(master(), "mr_jarak/h1"), { a: 1 })); });
});

describe("Tarif vendor aktual (mr_tarif_vendor, mr_tarif_vendor_ok, mr_peta_kota)", () => {
  const tv = { jobId: "j1", vendor: "CV Maju", vendorNorm: "maju", unit: "tt", cost: 3000000, status: "perlu-cek", alasan: "", asalKode: null, tujuanKode: "35.78", dicekOleh: null, dicekPada: null };
  const seed = () => env.withSecurityRulesDisabled(async (c) => { const f = c.firestore(); await setDoc(doc(f, "mr_tarif_vendor/tv1"), tv); await setDoc(doc(f, "mr_tarif_vendor_ok/ok1"), { cost: 1, tgl: "2026-12-01", jobId: "j1" }); await setDoc(doc(f, "mr_peta_kota/jakarta"), { kode: "31.71" }); });
  it("baca: master dan admin ya; sales, lihat saja, dan anonim tidak", async () => {
    await seed();
    for (const p of ["mr_tarif_vendor/tv1", "mr_tarif_vendor_ok/ok1", "mr_peta_kota/jakarta"]) {
      await assertSucceeds(getDoc(doc(master(), p))); await assertSucceeds(getDoc(doc(admin(), p)));
      await assertFails(getDoc(doc(sales(), p))); await assertFails(getDoc(doc(lihat(), p))); await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), p)));
    }
  });
  it("mr_tarif_vendor: klien tidak membuat atau menghapus", async () => {
    await seed();
    await assertFails(setDoc(doc(master(), "mr_tarif_vendor/baru"), tv)); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor/baru"), tv));
    await assertFails(deleteDoc(doc(master(), "mr_tarif_vendor/tv1"))); await assertFails(deleteDoc(doc(admin(), "mr_tarif_vendor/tv1")));
  });
  it("mr_tarif_vendor: admin mengubah status, alasan, kode kab/kota; sales ditolak", async () => {
    await seed();
    await assertSucceeds(updateDoc(doc(admin(), "mr_tarif_vendor/tv1"), { status: "dikecualikan", alasan: "bukan kenaikan", dicekOleh: "Admin", dicekPada: "2026-12-03" }));
    await assertSucceeds(updateDoc(doc(master(), "mr_tarif_vendor/tv1"), { status: "ok", asalKode: "31.74", tujuanKode: null }));
    await assertFails(updateDoc(doc(sales(), "mr_tarif_vendor/tv1"), { status: "ok" }));
    await assertFails(updateDoc(doc(lihat(), "mr_tarif_vendor/tv1"), { status: "ok" }));
  });
  it("mr_tarif_vendor: field terlarang atau nilai tak sah ditolak", async () => {
    await seed();
    const u = (d) => updateDoc(doc(admin(), "mr_tarif_vendor/tv1"), d);
    await assertFails(u({ cost: 1 })); await assertFails(u({ vendor: "X" })); await assertFails(u({ naik: { lama: 1 } })); await assertFails(u({ unit: "te" }));
    await assertFails(u({ status: "disetujui" })); await assertFails(u({ alasan: "x".repeat(201) })); await assertFails(u({ alasan: 5 }));
    await assertFails(u({ asalKode: "12345678901" })); await assertFails(u({ tujuanKode: 31 }));
    await assertSucceeds(u({ alasan: "x".repeat(200) }));
  });
  it("mr_tarif_vendor_ok: master dan admin menulis angka sah; sales, field asing, dan hapus ditolak", async () => {
    const ok = { cost: 3300000, tgl: "2026-12-03", jobId: "j2" };
    await assertSucceeds(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok2"), ok)); await assertSucceeds(setDoc(doc(master(), "mr_tarif_vendor_ok/ok2"), { ...ok, cost: 0 }));
    await assertFails(setDoc(doc(sales(), "mr_tarif_vendor_ok/ok3"), ok)); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok3"), { ...ok, cost: -1 })); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok3"), { ...ok, cost: "1" }));
    await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok3"), { ...ok, tgl: "2026-12-03T00:00" })); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok3"), { ...ok, jobId: "j".repeat(61) })); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok3"), { ...ok, x: 1 }));
    await assertSucceeds(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok4"), { ...ok, rute: "31.74__35.78__tt" })); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok5"), { ...ok, rute: 5 })); await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/ok5"), { ...ok, rute: "r".repeat(41) }));
    await assertFails(deleteDoc(doc(master(), "mr_tarif_vendor_ok/ok2")));
  });
  // Bentuk persis tulisan helper db-firebase (ubahTarifVendorMR / simpanHargaJualMR): merge + cap(oleh).
  const cap = () => ({ diperbaruiPada: serverTimestamp(), diperbaruiOleh: "uid1", diperbaruiOlehNama: "Admin" });
  it("helper klien: ok, peta, tarif_vendor, harga_jual lolos dengan cap audit", async () => {
    await seed();
    await assertSucceeds(setDoc(doc(admin(), "mr_tarif_vendor_ok/okh"), { cost: 3300000, tgl: "2026-12-03", jobId: "j2", ...cap() }, { merge: true }));
    await assertSucceeds(setDoc(doc(master(), "mr_tarif_vendor_ok/ok1"), { cost: 5, tgl: "2026-12-03", jobId: "j9", ...cap() }, { merge: true }));
    await assertSucceeds(setDoc(doc(admin(), "mr_peta_kota/bekasi"), { kode: "32.75", ...cap() }, { merge: true }));
    await assertSucceeds(setDoc(doc(admin(), "mr_tarif_vendor/tv1"), { status: "ok", dicekOleh: "Admin", dicekPada: "2026-12-03T01:00:00.000Z" }, { merge: true }));
    await assertSucceeds(setDoc(doc(admin(), "mr_harga_jual/depo"), { n: ["Depo"], h: { "31.71": { tt: 4000000, t: 1 } }, ...cap() }, { merge: true }));
    await assertFails(setDoc(doc(admin(), "mr_tarif_vendor_ok/okx"), { cost: 1, tgl: "2026-12-03", jobId: "j", ...cap(), diperbaruiOleh: "x".repeat(121) }));
    await assertFails(setDoc(doc(admin(), "mr_peta_kota/x"), { kode: "1", ...cap(), diperbaruiPada: "bukan waktu" }));
    await assertFails(setDoc(doc(sales(), "mr_peta_kota/x"), { kode: "1", ...cap() }));
  });
  it("mr_peta_kota: master dan admin menulis kode sah; sales dan field asing ditolak", async () => {
    await assertSucceeds(setDoc(doc(admin(), "mr_peta_kota/bekasi-raya"), { kode: "32.75" })); await assertSucceeds(deleteDoc(doc(admin(), "mr_peta_kota/bekasi-raya")));
    await assertFails(setDoc(doc(sales(), "mr_peta_kota/x"), { kode: "1" })); await assertFails(setDoc(doc(admin(), "mr_peta_kota/x"), { kode: "12345678901" })); await assertFails(setDoc(doc(admin(), "mr_peta_kota/x"), { kode: 5 })); await assertFails(setDoc(doc(admin(), "mr_peta_kota/x"), { kode: "1", z: 1 }));
  });
});

// ---- Tracking: Admin Tracking, rinci job, kendala/BA/posisi, dana, tautan, notifikasi (5 Des 2026) ----
describe("Daily Job Tracking: aturan baru", () => {
  const kep = () => ctx("uid-tkep", "tkep@isl.test"), adm = () => ctx("uid-tadm", "tadm@isl.test"), ops = () => ctx("uid-tops", "tops@isl.test"), lain = () => ctx("uid-tlain", "tlain@isl.test");
  const fin = () => ctx("uid-fin", "fin@isl.test"), mas = () => master(), adminSis = () => admin();
  const job = (extra = {}) => ({ kelompokId: "kt", judul: "Kirim", status: "baru", ...extra });
  const dana = (oleh, extra = {}) => ({ kelompokId: "kt", oleh, status: "tunggu", putaran: 0, diskusi: [], jenis: "permintaan", kategori: "Solar", nominal: 1000, ...extra });
  before(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore(), isi = (p, d) => setDoc(doc(db, p), d);
      await isi("pengguna/uid-tkep", { email: "tkep@isl.test", nama: "Kep", peran: "dj", status: "aktif", kelompokDJ: "kt" });
      await isi("pengguna/uid-tadm", { email: "tadm@isl.test", nama: "Adm", peran: "dj", status: "aktif", kelompokDJ: "kt" });
      await isi("pengguna/uid-tops", { email: "tops@isl.test", nama: "Ops", peran: "dj", status: "aktif", kelompokDJ: "kt" });
      await isi("pengguna/uid-tlain", { email: "tlain@isl.test", nama: "Lain", peran: "dj", status: "aktif", kelompokDJ: "k1" });
      await isi("pengguna/uid-fin", { email: "fin@isl.test", nama: "Fin", peran: "finance", status: "aktif" });
      await isi("dj_kelompok/kt", { nama: "Tracking", profil: "tracking", kepala: ["uid-tkep"], adminKel: ["uid-tadm"] });
      await isi("dj_job/t1", job({ rinci: { rateStatus: "tunggu", noDoRiwayat: [], sla: { level: 1, batas: 5 }, posisi: { lat: 1 }, rateTarifMR: 100, tautanDriver: { dibuka: 5 } } }));
      await isi("dj_job/t-arsip", job({ arsip: true }));
      await isi("dj_arsip/ar1", job({ arsip: true, bulan: "2026-01" }));
      await isi("dj_job/t1/kendala/kd1", { uid: "uid-tops", oleh: "Ops", status: "buka", teks: "ban bocor", dibuat: 1 });
      await isi("dj_job/t1/ba/b1", { jenis: "kendala" });
      await isi("dj_job/t1/posisi/p1", { lat: 1, lng: 2 });
      await isi("dj_dana/d-ops", dana("uid-tops"));
      await isi("dj_dana/d-tanya", dana("uid-tops", { status: "ditanya", putaran: 1, diskusi: [{ u: "uid-tkep", t: "?" }] }));
      await isi("dj_dana/d-putaran2", dana("uid-tops", { putaran: 2, diskusi: [{ u: "a" }, { u: "b" }] }));
      await isi("dj_dana/d-final", dana("uid-tops", { status: "disetujui" }));
      await isi("dj_tautan/tokAktif", { aktif: true, berlakuSampai: new Date(Date.now() + 864e5) });
      await isi("dj_tautan/tokLewat", { aktif: true, berlakuSampai: new Date(Date.now() - 1000) });
      await isi("dj_tautan/tokMati", { aktif: false, berlakuSampai: new Date(Date.now() + 864e5) });
      await isi("notif_pengaturan/kt", { sakelar: { rekapHarian: true, emailStatus: true }, slaWilayah: [] });
    });
  });

  it("dj_kelompok: hanya master menulis adminKel; admin sistem tidak", async () => {
    await assertSucceeds(updateDoc(doc(mas(), "dj_kelompok/kt"), { adminKel: ["uid-tadm", "uid-tops"] }));
    await assertFails(updateDoc(doc(adminSis(), "dj_kelompok/kt"), { adminKel: ["uid-tops"] }));
    await assertFails(setDoc(doc(adminSis(), "dj_kelompok/kx"), { nama: "X", adminKel: ["uid-tops"] }));
    await assertSucceeds(setDoc(doc(mas(), "dj_kelompok/kx"), { nama: "X", profil: "tracking", adminKel: ["uid-tops"], kategoriDana: ["Tol"] }));
    await updateDoc(doc(mas(), "dj_kelompok/kt"), { adminKel: ["uid-tadm"] });
  });
  it("dj_kelompok: admin sistem mengubah kategoriDana dan sla; kepala hanya sla", async () => {
    await assertSucceeds(updateDoc(doc(adminSis(), "dj_kelompok/kt"), { kategoriDana: ["Tol", "Solar"], sla: { wilayah: [{ n: "Bali", hari: 4 }] } }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_kelompok/kt"), { kategoriDana: ["Tol", "Solar", "Parkir"] }));
    await assertFails(updateDoc(doc(kep(), "dj_kelompok/kt"), { kategoriDana: Array.from({ length: 61 }, (_, i) => "k" + i) }));
    await assertFails(updateDoc(doc(kep(), "dj_kelompok/kt"), { kategoriDana: "X" }));
    await assertFails(updateDoc(doc(kep(), "dj_kelompok/kt"), { nama: "Baru", kategoriDana: ["X"] }));
    await assertFails(updateDoc(doc(ops(), "dj_kelompok/kt"), { kategoriDana: ["X"] }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_kelompok/kt"), { sla: { wilayah: [] } }));
  });

  it("job Tracking: create hanya Admin Tracking atau kepala; Ops ditolak; Marketing tetap bebas", async () => {
    await assertSucceeds(setDoc(doc(adm(), "dj_job/c-adm"), job()));
    await assertSucceeds(setDoc(doc(kep(), "dj_job/c-kep"), job()));
    await assertFails(setDoc(doc(ops(), "dj_job/c-ops"), job()));
    await assertSucceeds(setDoc(doc(ctx("uid-sales2", "sales2@isl.test"), "dj_job/c-mkt"), { kelompokId: "k1", judul: "Mkt", status: "baru" }));
  });
  it("job: Ops boleh update langkah; ubah No. DO dan batal hanya Admin Tracking atau kepala", async () => {
    await assertSucceeds(updateDoc(doc(ops(), "dj_job/t1"), { status: "jalan", "rinci.langkah": 2 }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t1"), { "rinci.noDoRiwayat": ["A"] }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t1"), { "rinci.batal": { alasan: "x" } }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_job/t1"), { "rinci.noDoRiwayat": ["A"] }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.batal": { alasan: "x", oleh: "uid-tkep" } }));
    await assertFails(updateDoc(doc(lain(), "dj_job/t1"), { "rinci.noDoRiwayat": ["B"] }));
  });
  it("job: rate/cost berubah oleh non-kepala wajib setuju ulang; Ops boleh mencabut 'disetujui'", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_job/t-rate"), job({ rinci: { rate: 100, cost: 50, rateStatus: "disetujui" } })));
    await assertFails(updateDoc(doc(ops(), "dj_job/t-rate"), { "rinci.rate": 200 }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t-rate"), { "rinci.cost": 60, "rinci.rateStatus": "diajukan" }));
    await assertSucceeds(updateDoc(doc(ops(), "dj_job/t-rate"), { "rinci.rate": 200, "rinci.rateStatus": "tunggu" }));
    await assertSucceeds(updateDoc(doc(ops(), "dj_job/t-rate"), { "rinci.cost": 70, "rinci.rateStatus": deleteField() }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t-rate"), { "rinci.rate": 300, "rinci.rateStatus": "disetujui" }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t-rate"), { "rinci.rate": 400 }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t-rate"), { "rinci.rateStatus": "tunggu" })); // 'disetujui' dicabut tanpa mengubah rate: hanya kepala
  });
  it("job Tracking: status batal dan hapus hanya Admin Tracking, kepala, master", async () => {
    await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore(); for (const i of ["t-b1", "t-b2", "t-b3", "t-d1", "t-d2", "t-d3"]) await setDoc(doc(db, "dj_job/" + i), job()); });
    await assertFails(updateDoc(doc(ops(), "dj_job/t-b1"), { status: "batal" }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_job/t-b1"), { status: "batal" }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t-b2"), { status: "batal" }));
    await assertSucceeds(updateDoc(doc(mas(), "dj_job/t-b3"), { status: "batal" }));
    await assertSucceeds(updateDoc(doc(ops(), "dj_job/t-b1"), { judul: "Ubah judul" })); // sudah batal: bukan perubahan ke batal
    await assertFails(deleteDoc(doc(ops(), "dj_job/t-d1")));
    await assertSucceeds(deleteDoc(doc(adm(), "dj_job/t-d1")));
    await assertSucceeds(deleteDoc(doc(kep(), "dj_job/t-d2")));
    await assertSucceeds(deleteDoc(doc(mas(), "dj_job/t-d3")));
  });
  it("job: noDo, noDoOto, dokNomor hanya Admin Tracking atau kepala", async () => {
    for (const f of ["rinci.noDo", "rinci.noDoOto", "rinci.dokNomor"]) {
      await assertFails(updateDoc(doc(ops(), "dj_job/t1"), { [f]: "X1" }));
      await assertSucceeds(updateDoc(doc(adm(), "dj_job/t1"), { [f]: "X1" }));
    }
  });
  it("job: rateStatus 'disetujui' hanya kepala", async () => {
    await assertFails(updateDoc(doc(adm(), "dj_job/t1"), { "rinci.rateStatus": "disetujui" }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t1"), { "rinci.rateStatus": "disetujui" }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_job/t1"), { "rinci.rateStatus": "diajukan" }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.rateStatus": "disetujui" }));
    await assertFails(updateDoc(doc(adm(), "dj_job/t1"), { "rinci.rateStatus": "tunggu" }));
    await assertFails(setDoc(doc(adm(), "dj_job/c-rate"), job({ rinci: { rateStatus: "disetujui" } })));
  });
  it("job: field server (rateTarifMR, sla.level, posisi, tautanDriver.dibuka) tidak bisa diubah klien, master pun", async () => {
    for (const f of ["rinci.rateTarifMR", "rinci.sla.level", "rinci.posisi", "rinci.tautanDriver.dibuka"]) {
      await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { [f]: 99 }));
      await assertFails(updateDoc(doc(mas(), "dj_job/t1"), { [f]: 99 }));
    }
    await assertFails(setDoc(doc(adm(), "dj_job/c-srv"), job({ rinci: { posisi: { lat: 1 } } })));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.sla.batas": 6 }));
  });
  const bt = (n) => Array.from({ length: n }, (_, i) => ({ kat: "K" + i, nom: 1000 * (i + 1) }));
  it("job: biayaTambahan diubah kepala atau Admin Tracking; Ops dan kelompok lain ditolak", async () => {
    await assertSucceeds(updateDoc(doc(adm(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "LOLO", nom: 150000 }, { kat: "Parkir", nom: 0 }] }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": bt(12) }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "LOLO", nom: 1 }] }));
    await assertFails(updateDoc(doc(lain(), "dj_job/t1"), { "rinci.biayaTambahan": [] }));
    await assertSucceeds(updateDoc(doc(ops(), "dj_job/t1"), { "rinci.catatan": "ok" })); // field lain tetap bebas bagi Ops
  });
  it("job: biayaTambahan maksimal 12 baris, nom angka >= 0, kat teks", async () => {
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": bt(13) }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "LOLO", nom: -1 }] }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "LOLO", nom: "100" }] }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: 5, nom: 1 }] }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "x".repeat(41), nom: 1 }] }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": [{ kat: "Kategori buatan sendiri", nom: 1 }] }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.biayaTambahan": "banyak" }));
  });
  it("job: buat dengan biayaTambahan sah (maks 12 baris); ubah entitas/fe di luar daftar ditolak", async () => {
    await assertSucceeds(setDoc(doc(adm(), "dj_job/c-biaya"), job({ rinci: { entitas: "LIANI", fe: "MTY", biayaTambahan: bt(2) } })));
    await assertFails(setDoc(doc(adm(), "dj_job/c-biaya2"), job({ rinci: { biayaTambahan: bt(13) } })));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { "rinci.fe": "XYZ" }));
  });
  it("dj_kelompok: kategoriBiaya ditulis Head dan Admin Tracking (map trailer/distribusi, daftar <= 40); Ops dan lain ditolak", async () => {
    const kb = { trailer: ["LOLO", "Tol"], distribusi: ["Parkir"] };
    await assertSucceeds(updateDoc(doc(kep(), "dj_kelompok/kt"), { kategoriBiaya: kb }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { ...kb, trailer: [...kb.trailer, "Baru"] } }));
    await assertSucceeds(updateDoc(doc(adminSis(), "dj_kelompok/kt"), { kategoriBiaya: kb }));
    await assertFails(updateDoc(doc(ops(), "dj_kelompok/kt"), { kategoriBiaya: kb }));
    await assertFails(updateDoc(doc(lain(), "dj_kelompok/kt"), { kategoriBiaya: kb }));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { trailer: Array.from({ length: 41 }, (_, i) => "k" + i) } }));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { lain: ["x"] } }));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: "x" }));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { nama: "Baru", kategoriBiaya: kb }));
  });
  it("dj_arsip: anggota membaca arsip kelompoknya (kueri kelompok + bulan), kelompok lain tidak, tulis ditolak semua klien termasuk master", async () => {
    const { query, where } = await import("firebase/firestore");
    await assertSucceeds(getDoc(doc(ops(), "dj_arsip/ar1")));
    await assertSucceeds(getDocs(query(collection(ops(), "dj_arsip"), where("kelompokId", "==", "kt"), where("bulan", "==", "2026-01"))));
    await assertSucceeds(getDocs(query(collection(kep(), "dj_arsip"), where("kelompokId", "==", "kt"))));
    await assertSucceeds(getDoc(doc(mas(), "dj_arsip/ar1")));
    await assertFails(getDoc(doc(lain(), "dj_arsip/ar1")));
    await assertFails(getDocs(collection(ops(), "dj_arsip")));
    for (const c of [kep(), adm(), mas(), adminSis()]) {
      await assertFails(setDoc(doc(c, "dj_arsip/baru"), job({ arsip: true })));
      await assertFails(updateDoc(doc(c, "dj_arsip/ar1"), { status: "x" }));
      await assertFails(deleteDoc(doc(c, "dj_arsip/ar1")));
    }
  });
  it("job: biayaTambahan bukan list ditolak saat buat; kategoriBiaya hanya kelompok Tracking dan item teks <= 40", async () => {
    await assertFails(setDoc(doc(adm(), "dj_job/c-bt-str"), job({ rinci: { biayaTambahan: "xx" } })));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { trailer: [5], distribusi: [] } }));
    await assertFails(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { trailer: ["ok", "x".repeat(41)], distribusi: [] } }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_kelompok/kt"), { kategoriBiaya: { trailer: ["ok", "Tol"], distribusi: ["Parkir"] } }));
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "dj_kelompok/km"), { nama: "Marketing", profil: "marketing", kepala: ["uid-tkep"], adminKel: [] }));
    await assertFails(updateDoc(doc(kep(), "dj_kelompok/km"), { kategoriBiaya: { trailer: ["ok"], distribusi: [] } }));
  });
  it("job arsip: hanya baca bagi klien, master boleh", async () => {
    await assertSucceeds(getDoc(doc(ops(), "dj_job/t-arsip")));
    await assertFails(updateDoc(doc(kep(), "dj_job/t-arsip"), { status: "x" }));
    await assertFails(deleteDoc(doc(adm(), "dj_job/t-arsip")));
    await assertFails(setDoc(doc(kep(), "dj_job/c-arsip"), job({ arsip: true })));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1"), { arsip: true }));
    await assertSucceeds(updateDoc(doc(mas(), "dj_job/t-arsip"), { status: "x" }));
  });

  it("kendala: anggota membuat; Admin Tracking dan kepala mengubah status; Ops dan kelompok lain ditolak", async () => {
    await assertSucceeds(setDoc(doc(ops(), "dj_job/t1/kendala/kd2"), { uid: "uid-tops", oleh: "Ops", status: "buka", teks: "x", dibuat: 1 }));
    await assertFails(setDoc(doc(lain(), "dj_job/t1/kendala/kd3"), { uid: "uid-tlain", status: "buka" }));
    await assertFails(updateDoc(doc(ops(), "dj_job/t1/kendala/kd1"), { status: "selesai" }));
    await assertSucceeds(updateDoc(doc(adm(), "dj_job/t1/kendala/kd1"), { status: "selesai" }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_job/t1/kendala/kd1"), { status: "terbuka" }));
    await assertFails(updateDoc(doc(kep(), "dj_job/t1/kendala/kd1"), { oleh: "Palsu" }));
    await assertSucceeds(getDoc(doc(ops(), "dj_job/t1/kendala/kd1")));
    await assertFails(getDoc(doc(lain(), "dj_job/t1/kendala/kd1")));
  });
  it("kendala create: kunci terbatas, status 'buka', uid sendiri, dari bukan 'driver'", async () => {
    const kd = (o = {}) => ({ uid: "uid-tops", oleh: "Ops", status: "buka", teks: "x", dibuat: 1, ...o });
    await assertFails(setDoc(doc(ops(), "dj_job/t1/kendala/k-a"), kd({ status: "selesai" })));
    await assertFails(setDoc(doc(ops(), "dj_job/t1/kendala/k-b"), kd({ uid: "uid-tkep" })));
    await assertFails(setDoc(doc(ops(), "dj_job/t1/kendala/k-c"), kd({ dari: "driver" })));
    await assertFails(setDoc(doc(ops(), "dj_job/t1/kendala/k-d"), kd({ ekstra: 1 })));
    await assertFails(setDoc(doc(ops(), "dj_job/t1/kendala/k-e"), { uid: "uid-tops", teks: "x" }));
    await assertSucceeds(setDoc(doc(ops(), "dj_job/t1/kendala/k-f"), kd({ dari: "staf" })));
  });
  it("BA: Admin Tracking dan kepala menulis, Ops hanya membaca", async () => {
    await assertFails(setDoc(doc(adm(), "dj_job/t1/ba/b2"), { jenis: "laka" })); // jalur lama ditutup 28 Des 2026 (BA di dj_dok)
    await assertFails(updateDoc(doc(kep(), "dj_job/t1/ba/b1"), { jenis: "info" }));
    await assertFails(setDoc(doc(ops(), "dj_job/t1/ba/b3"), { jenis: "x" }));
    await assertSucceeds(getDoc(doc(ops(), "dj_job/t1/ba/b1")));
    await assertFails(getDoc(doc(lain(), "dj_job/t1/ba/b1")));
  });
  it("posisi: anggota membaca, tidak ada yang menulis", async () => {
    await assertSucceeds(getDoc(doc(ops(), "dj_job/t1/posisi/p1")));
    await assertFails(getDoc(doc(lain(), "dj_job/t1/posisi/p1")));
    await assertFails(setDoc(doc(mas(), "dj_job/t1/posisi/p2"), { lat: 1 }));
    await assertFails(setDoc(doc(kep(), "dj_job/t1/posisi/p2"), { lat: 1 }));
  });

  it("dana create: status tunggu; disetujui hanya bila pembuat kepala; kelompok lain dan atas nama orang lain ditolak", async () => {
    await assertSucceeds(setDoc(doc(ops(), "dj_dana/n1"), dana("uid-tops")));
    await assertFails(setDoc(doc(ops(), "dj_dana/n2"), dana("uid-tops", { status: "disetujui" })));
    await assertSucceeds(setDoc(doc(kep(), "dj_dana/n3"), dana("uid-tkep", { status: "disetujui" })));
    await assertFails(setDoc(doc(lain(), "dj_dana/n4"), dana("uid-tlain")));
    await assertFails(setDoc(doc(ops(), "dj_dana/n5"), dana("uid-tkep")));
    await assertFails(setDoc(doc(ops(), "dj_dana/n6"), dana("uid-tops", { putaran: 1 })));
  });
  it("dana create: kunci asing, nominal tidak sah, jenis, kategori, nota ditolak", async () => {
    await assertFails(setDoc(doc(ops(), "dj_dana/v1"), dana("uid-tops", { diperiksa: true })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v2"), dana("uid-tops", { nominal: 0 })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v3"), dana("uid-tops", { nominal: "1000" })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v4"), dana("uid-tops", { jenis: "hibah" })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v5"), dana("uid-tops", { kategori: 5 })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v6"), dana("uid-tops", { kategori: "x".repeat(61) })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v7"), dana("uid-tops", { nota: "x" })));
    await assertFails(setDoc(doc(ops(), "dj_dana/v8"), dana("uid-tops", { nota: Array.from({ length: 11 }, () => ({})) })));
    await assertSucceeds(setDoc(doc(ops(), "dj_dana/v9"), dana("uid-tops", { jenis: "reimburse", nota: [{ nama: "a" }], dibayarKe: { nama: "x" }, tgl: "2026-12-01", katBaru: true })));
  });
  it("dana kepala: setujui, tanya (putaran < 2, diskusi +1), tolak wajib alasan", async () => {
    await assertSucceeds(updateDoc(doc(kep(), "dj_dana/d-ops"), { status: "ditanya", putaran: 1, diskusi: [{ oleh: "uid-tkep", t: "nota?" }] }));
    await assertFails(updateDoc(doc(kep(), "dj_dana/d-putaran2"), { status: "ditanya", putaran: 3, diskusi: [{ u: "a" }, { u: "b" }, { oleh: "uid-tkep" }] }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_dana/d-putaran2"), { status: "ditolak", putus: { alasan: "tidak sesuai" } }));
    await assertFails(updateDoc(doc(kep(), "dj_dana/n1"), { status: "ditolak" }));
    await assertFails(updateDoc(doc(kep(), "dj_dana/n1"), { status: "ditolak", putus: { alasan: "" } }));
    await assertFails(updateDoc(doc(kep(), "dj_dana/n1"), { status: "disetujui", nominal: 9 }));
    await assertSucceeds(updateDoc(doc(kep(), "dj_dana/n1"), { status: "disetujui" }));
  });
  it("dana pengaju: hanya menambah diskusi dan 'ditanya' menjadi 'tunggu'; tidak menyetujui sendiri atau mengubah nominal", async () => {
    await assertFails(updateDoc(doc(ops(), "dj_dana/d-tanya"), { status: "disetujui", diskusi: [{ u: "uid-tkep", t: "?" }, { oleh: "uid-tops", t: "ok" }] }));
    await assertFails(updateDoc(doc(ops(), "dj_dana/d-tanya"), { nominal: 1 }));
    await assertFails(updateDoc(doc(ops(), "dj_dana/d-final"), { status: "tunggu", diskusi: [{ u: "x" }] }));
    await assertFails(updateDoc(doc(lain(), "dj_dana/d-tanya"), { diskusi: [{ u: "uid-tkep", t: "?" }, { oleh: "uid-tlain" }] }));
    await assertFails(updateDoc(doc(ops(), "dj_dana/d-tanya"), { status: "tunggu", diskusi: [{ u: "uid-tkep", t: "?" }, { oleh: "uid-tkep", t: "palsu" }] }));
    await assertFails(updateDoc(doc(ops(), "dj_dana/d-tanya"), { status: "tunggu", diskusi: [{ u: "uid-tkep", t: "?" }, { t: "tanpa oleh" }] }));
    await assertSucceeds(updateDoc(doc(ops(), "dj_dana/d-tanya"), { status: "tunggu", diskusi: [{ u: "uid-tkep", t: "?" }, { oleh: "uid-tops", t: "ini nota" }] }));
  });
  it("dana baca: pengaju, kepala, master, finance; anggota lain dan kelompok lain tidak; hapus ditolak semua", async () => {
    const { query, where } = await import("firebase/firestore");
    await assertSucceeds(getDoc(doc(ops(), "dj_dana/d-final")));
    await assertSucceeds(getDoc(doc(kep(), "dj_dana/d-final")));
    await assertSucceeds(getDoc(doc(mas(), "dj_dana/d-final")));
    await assertSucceeds(getDoc(doc(fin(), "dj_dana/d-final")));
    await assertFails(getDoc(doc(adm(), "dj_dana/d-final")));
    await assertFails(getDoc(doc(lain(), "dj_dana/d-final")));
    await assertSucceeds(getDocs(query(collection(kep(), "dj_dana"), where("kelompokId", "==", "kt"))));
    await assertSucceeds(getDocs(query(collection(ops(), "dj_dana"), where("oleh", "==", "uid-tops"))));
    await assertFails(deleteDoc(doc(mas(), "dj_dana/d-final")));
    await assertFails(deleteDoc(doc(ops(), "dj_dana/d-final")));
  });

  it("dj_tautan: baca dan tulis klien ditolak (hanya server)", async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, "dj_tautan/tokAktif"))); // hanya lewat Cloud Function (audit 17 Des 2026)
    await assertFails(getDoc(doc(anon, "dj_tautan/tokLewat")));
    await assertFails(getDoc(doc(anon, "dj_tautan/tokMati")));
    await assertFails(getDocs(collection(anon, "dj_tautan")));
    await assertFails(setDoc(doc(mas(), "dj_tautan/baru"), { aktif: true }));
  });
  it("dj_nomor: klien tidak membaca atau menulis", async () => {
    await assertFails(getDoc(doc(mas(), "dj_nomor/kt_DIS_2612")));
    await assertFails(setDoc(doc(mas(), "dj_nomor/kt_DIS_2612"), { n: 1 }));
  });

  it("notif_pengaturan: master penuh; kepala hanya kunci non-kritis dan slaWilayah; Ops tidak", async () => {
    await assertSucceeds(updateDoc(doc(mas(), "notif_pengaturan/kt"), { "sakelar.emailStatus": false }));
    await assertSucceeds(updateDoc(doc(kep(), "notif_pengaturan/kt"), { "sakelar.rekapHarian": false, "sakelar.jamTenang": { dari: "20:00", sampai: "06:00" }, slaWilayah: [{ n: "Bali", hari: 4 }], diubahOleh: "uid-tkep" }));
    await assertFails(updateDoc(doc(kep(), "notif_pengaturan/kt"), { "sakelar.emailStatus": true, diubahOleh: "uid-tkep" }));
    await assertFails(updateDoc(doc(kep(), "notif_pengaturan/kt"), { templat: "x", diubahOleh: "uid-tkep" }));
    await assertFails(updateDoc(doc(kep(), "notif_pengaturan/kt"), { "sakelar.rekapHarian": true, diubahOleh: "uid-tops" }));
    await assertFails(updateDoc(doc(kep(), "notif_pengaturan/kt"), { slaWilayah: "bukan list", diubahOleh: "uid-tkep" }));
    await assertFails(updateDoc(doc(ops(), "notif_pengaturan/kt"), { "sakelar.rekapHarian": true, diubahOleh: "uid-tops" }));
    await assertFails(getDoc(doc(ops(), "notif_pengaturan/kt")));
    await assertSucceeds(getDoc(doc(kep(), "notif_pengaturan/kt")));
    await assertFails(setDoc(doc(kep(), "notif_pengaturan/baru"), { sakelar: {} }));
  });
});

describe("Ringkas quotation: baca seperti quotation, tulis hanya bersama quotation dalam batch", () => {
  it("sales membaca ringkas miliknya", () => assertSucceeds(getDoc(doc(sales(), "qt_ringkas/q-sales"))));
  it("sales tidak membaca ringkas milik orang lain", () => assertFails(getDoc(doc(sales(), "qt_ringkas/q-admin"))));
  it("akun tanpa akses qt tidak membaca ringkas", () => assertFails(getDoc(doc(djpolos(), "qt_ringkas/q-sales"))));
  it("sales menulis ringkas tanpa quotation dalam batch ditolak", () => assertFails(setDoc(doc(sales(), "qt_ringkas/baru-x"), { pemilikUid: "uid-sales", status: "draf", baris: [] })));
  it("sales menulis ringkas bersama quotation miliknya diterima", async () => {
    const db = sales(), b = writeBatch(db), d = { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] };
    b.set(doc(db, "qt_quotations/baru-s"), d); b.set(doc(db, "qt_ringkas/baru-s"), d);
    await assertSucceeds(b.commit());
  });
  it("sales tidak menulis ringkas dengan pemilik orang lain", async () => {
    const db = sales(), b = writeBatch(db);
    b.set(doc(db, "qt_quotations/baru-s2"), { pemilikUid: "uid-sales", status: "draf", baris: [] }); b.set(doc(db, "qt_ringkas/baru-s2"), { pemilikUid: "uid-admin", status: "draf", baris: [] });
    await assertFails(b.commit());
  });
  it("staf menulis ringkas bersama quotation diterima", async () => {
    const db = admin(), b = writeBatch(db), d = { pemilikUid: "uid-admin", status: "draf", customerId: "c1", baris: [] };
    b.set(doc(db, "qt_quotations/baru-a"), d); b.set(doc(db, "qt_ringkas/baru-a"), d);
    await assertSucceeds(b.commit());
  });
  it("akun tanpa akses qt menulis ringkas bersama quotation ditolak", async () => {
    const db = djpolos(), b = writeBatch(db), d = { pemilikUid: "uid-djpolos", status: "draf", baris: [] };
    b.set(doc(db, "qt_quotations/baru-p"), d); b.set(doc(db, "qt_ringkas/baru-p"), d);
    await assertFails(b.commit());
  });
  it("sales menghapus ringkas bersama quotation drafnya diterima; tanpa itu ditolak", async () => {
    await assertFails(deleteDoc(doc(sales(), "qt_ringkas/q-sales")));
    const db = sales(), b = writeBatch(db);
    b.delete(doc(db, "qt_quotations/r-draf-sales")); b.delete(doc(db, "qt_ringkas/r-draf-sales"));
    await assertSucceeds(b.commit());
  });
  it("sales mengubah status ringkas berbeda dari quotation ditolak", async () => {
    const db = sales(), b = writeBatch(db);
    b.set(doc(db, "qt_quotations/baru-s3"), { pemilikUid: "uid-sales", status: "draf", baris: [] }); b.set(doc(db, "qt_ringkas/baru-s3"), { pemilikUid: "uid-sales", status: "disetujui", baris: [] });
    await assertFails(b.commit());
  });
  it("sales menghapus draf bersama ringkas yang tidak ada diterima", async () => {
    await isi0("qt_quotations/r-draf-sales2", { pemilikUid: "uid-sales", status: "draf", customerId: "c1", baris: [] });
    const db = sales(), b = writeBatch(db);
    b.delete(doc(db, "qt_quotations/r-draf-sales2")); b.delete(doc(db, "qt_ringkas/r-draf-sales2"));
    await assertSucceeds(b.commit());
  });
  const isi0 = (path, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
  const massal = async (db, uid, n) => {
    const b = writeBatch(db);
    for (let i = 0; i < n; i++) { const d = { pemilikUid: uid, status: "draf", customerId: "c1", baris: [] }; b.set(doc(db, "qt_quotations/m" + uid + i), d); b.set(doc(db, "qt_ringkas/m" + uid + i), d); }
    return b.commit();
  };
  it("staf menulis batch 25 quotation + ringkas diterima", () => assertSucceeds(massal(admin(), "uid-admin", 25)));
  it("sales menulis batch 25 quotation + ringkas diterima", () => assertSucceeds(massal(sales(), "uid-sales", 25)));
  it("sales menulis batch 10 quotation + ringkas diterima", () => assertSucceeds(massal(sales(), "uid-sales", 10)));
});

describe("Absensi (11 Des 2026)", () => {
  const isi0 = (path, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
  const hrd = () => ctx("uid-hrd", "hrd@isl.test"), kar = () => ctx("uid-kar", "kar@isl.test"), kar2 = () => ctx("uid-kar2", "kar2@isl.test");
  const zona = { nama: "Kantor Pusat", lat: -6.2, lng: 106.8, radius: 100 };
  const tpl = { nama: "Kantor", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: ["z1"], bebasLokasi: false };
  before(async () => {
    await isi0("pengguna/uid-hrd", { email: "hrd@isl.test", nama: "HRD", peran: "hrd", status: "aktif" });
    await isi0("pengguna/uid-kar", { email: "kar@isl.test", nama: "Karyawan", peran: "sales", status: "aktif" });
    await isi0("pengguna/uid-kar2", { email: "kar2@isl.test", nama: "Karyawan2", peran: "dj", status: "aktif", kelompokDJ: "k1" });
    await isi0("absensi/uid-kar_2026-12-11", { uid: "uid-kar", nama: "Karyawan", tanggal: "2026-12-11", status: "tepat" });
    await isi0("absensi_dinas/d1", { uid: "uid-kar", tanggal: "2026-12-11", status: "menunggu" });
    await isi0("absensi_zona/z1", zona);
  });
  it("karyawan membaca absen dan dinas miliknya; milik orang lain ditolak", async () => {
    await assertSucceeds(getDoc(doc(kar(), "absensi/uid-kar_2026-12-11")));
    await assertSucceeds(getDoc(doc(kar(), "absensi_dinas/d1")));
    await assertFails(getDoc(doc(kar2(), "absensi/uid-kar_2026-12-11")));
    await assertFails(getDoc(doc(kar2(), "absensi_dinas/d1")));
  });
  it("getDoc dokumen yang belum ada: pemilik (awalan id uid) boleh, milik orang lain ditolak", async () => {
    await assertSucceeds(getDoc(doc(kar(), "absensi/uid-kar_2026-12-20")));
    await assertSucceeds(getDoc(doc(kar2(), "absensi/uid-kar2_2026-12-20")));
    await assertFails(getDoc(doc(kar(), "absensi/uid-kar2_2026-12-20")));
    await assertFails(getDoc(doc(kar2(), "absensi/uid-kar_2026-12-20")));
    await assertSucceeds(getDoc(doc(kar2(), "absensi_penugasan/uid-kar2")));
    const { query, where } = await import("firebase/firestore");
    await assertSucceeds(getDocs(query(collection(kar(), "absensi"), where("uid", "==", "uid-kar"))));
  });
  it("HRD, admin, master membaca semua absen", async () => {
    for (const d of [hrd(), admin(), master()]) await assertSucceeds(getDoc(doc(d, "absensi/uid-kar_2026-12-11")));
    await assertSucceeds(getDocs(collection(hrd(), "absensi")));
  });
  it("absen dan dinas tidak bisa ditulis klien, siapa pun", async () => {
    for (const d of [kar(), hrd(), admin(), master()]) {
      await assertFails(setDoc(doc(d, "absensi/uid-kar_2026-12-12"), { uid: "uid-kar", status: "tepat" }));
      await assertFails(setDoc(doc(d, "absensi_dinas/baru"), { uid: "uid-kar", status: "disetujui" }));
    }
    await assertFails(updateDoc(doc(master(), "absensi/uid-kar_2026-12-11"), { status: "dinas" }));
    await assertFails(deleteDoc(doc(master(), "absensi_dinas/d1")));
  });
  it("lembur: pemilik dan pengurus membaca, tidak ada yang menulis; jaringan dan HP tertutup", async () => {
    await isi0("absensi_lembur/uid-kar_2026-12-11", { uid: "uid-kar", status: "menunggu" });
    await isi0("absensi_jaringan/lantai-1", { nama: "Lantai 1", kunci: "203.0.113.5" });
    await isi0("absensi_perangkat/uid-kar", { uid: "uid-kar", hash: "x" });
    await assertSucceeds(getDoc(doc(kar(), "absensi_lembur/uid-kar_2026-12-11")));
    await assertSucceeds(getDoc(doc(hrd(), "absensi_lembur/uid-kar_2026-12-11")));
    await assertFails(getDoc(doc(kar2(), "absensi_lembur/uid-kar_2026-12-11")));
    for (const d of [kar(), hrd(), master()]) {
      await assertFails(updateDoc(doc(d, "absensi_lembur/uid-kar_2026-12-11"), { status: "disetujui" }));
      await assertFails(getDoc(doc(d, "absensi_jaringan/lantai-1")));
      await assertFails(getDoc(doc(d, "absensi_perangkat/uid-kar")));
    }
  });
  it("zona dan template: semua akun aktif membaca; hanya pengurus menulis", async () => {
    await assertSucceeds(getDoc(doc(kar(), "absensi_zona/z1")));
    await assertSucceeds(getDoc(doc(kar2(), "absensi_zona/z1")));
    await assertFails(setDoc(doc(kar(), "absensi_zona/z2"), zona));
    for (const [i, d] of [hrd(), admin(), master()].entries()) await assertSucceeds(setDoc(doc(d, "absensi_zona/z-baru" + i), zona));
    await assertSucceeds(setDoc(doc(hrd(), "absensi_template/kantor"), tpl));
    await assertFails(setDoc(doc(kar(), "absensi_template/kantor"), tpl));
  });
  it("zona dan template tidak valid ditolak", async () => {
    await assertFails(setDoc(doc(hrd(), "absensi_zona/zx"), { ...zona, radius: 5 }));
    await assertFails(setDoc(doc(hrd(), "absensi_zona/zx"), { ...zona, lat: 200 }));
    await assertFails(setDoc(doc(hrd(), "absensi_zona/zx"), { ...zona, ekstra: 1 }));
    await assertFails(setDoc(doc(hrd(), "absensi_template/tx"), { ...tpl, mulai: "25:00" }));
    await assertFails(setDoc(doc(hrd(), "absensi_template/tx"), { ...tpl, hari: [] }));
    await assertFails(setDoc(doc(hrd(), "absensi_template/tx"), { ...tpl, zonaIds: [] })); // bukan bebas lokasi wajib punya zona
    await assertSucceeds(setDoc(doc(hrd(), "absensi_template/tx"), { ...tpl, zonaIds: [], bebasLokasi: true }));
    await assertFails(deleteDoc(doc(hrd(), "absensi_template/kantor")));
  });
  it("penugasan: pemilik membaca miliknya, pengurus menulis", async () => {
    await assertSucceeds(setDoc(doc(hrd(), "absensi_penugasan/uid-kar"), { templateId: "kantor" }));
    await assertSucceeds(getDoc(doc(kar(), "absensi_penugasan/uid-kar")));
    await assertFails(getDoc(doc(kar2(), "absensi_penugasan/uid-kar")));
    await assertFails(setDoc(doc(kar(), "absensi_penugasan/uid-kar"), { templateId: "bebas" }));
  });
  it("pengaturan/absensi: pengurus menulis, karyawan membaca", async () => {
    await assertSucceeds(setDoc(doc(hrd(), "pengaturan/absensi"), { toleransi: 15 }));
    await assertSucceeds(getDoc(doc(kar(), "pengaturan/absensi")));
    await assertFails(setDoc(doc(kar(), "pengaturan/absensi"), { toleransi: 999 }));
    await assertFails(setDoc(doc(hrd(), "pengaturan/absensi"), { toleransi: 999 }));
    await assertFails(setDoc(doc(hrd(), "pengaturan/lain"), { toleransi: 5 }));
  });
  it("pengaturan/fitur: baca publik; tulis hanya master/admin dengan kunci dan tipe sah", async () => {
    const f = (uid, x = {}) => ({ absensi: true, diubah: serverTimestamp(), diubahOleh: uid, diubahOlehNama: "Ega", ...x });
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), "pengaturan/fitur")));
    await assertSucceeds(setDoc(doc(master(), "pengaturan/fitur"), f("uid-master")));
    await assertSucceeds(setDoc(doc(admin(), "pengaturan/fitur"), f("uid-admin", { absensi: false })));
    await assertFails(setDoc(doc(hrd(), "pengaturan/fitur"), f("uid-hrd")));
    await assertFails(setDoc(doc(kar(), "pengaturan/fitur"), f("uid-kar")));
    await assertFails(setDoc(doc(master(), "pengaturan/fitur"), f("uid-lain")));
    await assertFails(setDoc(doc(master(), "pengaturan/fitur"), f("uid-master", { absensi: "ya" })));
    await assertFails(setDoc(doc(master(), "pengaturan/fitur"), f("uid-master", { ekstra: 1 })));
    await assertFails(deleteDoc(doc(master(), "pengaturan/fitur")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "pengaturan/absensi"))); // dokumen lain tetap tertutup
  });
  it("absensi_token: pemilik aktif (termasuk peran dj) mendaftar tokennya sendiri saja", async () => {
    const t = (uid) => ({ uid, token: "tok", agen: "uji", diubah: serverTimestamp() });
    await assertSucceeds(setDoc(doc(kar(), "absensi_token/uid-kar_abc"), t("uid-kar")));
    await assertSucceeds(setDoc(doc(kar2(), "absensi_token/uid-kar2_abc"), t("uid-kar2")));
    await assertFails(setDoc(doc(kar(), "absensi_token/uid-kar2_xyz"), t("uid-kar2")));
    await assertFails(getDoc(doc(kar2(), "absensi_token/uid-kar_abc")));
  });
  it("HRD: master membuat profil hrd; admin tidak; HRD tidak membaca modul lain", async () => {
    await assertSucceeds(setDoc(doc(master(), "pengguna/uid-hrd2"), { email: "h2@isl.test", nama: "H2", peran: "hrd", status: "aktif", dibuat: "x" }));
    await assertFails(setDoc(doc(admin(), "pengguna/uid-hrd3"), { email: "h3@isl.test", nama: "H3", peran: "hrd", status: "aktif", dibuat: "x" }));
    await assertFails(getDoc(doc(hrd(), "pengguna/uid-kar"))); // daftar karyawan lewat callable absensiKaryawan
    await assertSucceeds(getDoc(doc(hrd(), "pengguna/uid-hrd")));
    await assertFails(getDoc(doc(hrd(), "master_tarif/t-uji")));
    await assertFails(getDoc(doc(hrd(), "qt_quotations/q-sales")));
    await assertSucceeds(getDoc(doc(admin(), "master_tarif/t-uji")));
  });
});

describe("Penanda sinkron delta (diubahServer): tulis biasa tetap lolos di aturan yang membatasi kunci", () => {
  before(async () => { await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore(), isi = (p, d) => setDoc(doc(db, p), d);
    await isi("qt_quotations/ds-terkirim", { pemilikUid: "uid-sales", status: "terkirim", nomor: "DS/QL", customerId: "c1", baris: [] });
    await isi("cu_customers/ds-prospek", { nama: "PT DS", status: "prospek", persetujuan: "disetujui" });
    await isi("cu_rates/ds-r", { cid: "c1", quotationId: "q-sales", jual: 1000, pemilikUid: "uid-sales" });
    await isi("harga_standar/ds-hs", { lini: "depo", kunci: "depo|ds|", harga: 1000, diubahOleh: "Ega", diubahPada: new Date() });
  }); });
  it("harga_standar menerima diubahServer = waktu server, menolak nilai lain", async () => {
    const sah = { lini: "depo", kunci: "depo|ds|", harga: 1200, diubahOleh: "Ega", diubahPada: serverTimestamp() };
    await assertSucceeds(setDoc(doc(master(), "harga_standar/ds-hs"), { ...sah, diubahServer: serverTimestamp() }));
    await assertFails(setDoc(doc(master(), "harga_standar/ds-hs"), { ...sah, diubahServer: new Date("2020-01-01") }));
  });
  it("sales menaikkan prospek menjadi aktif beserta diubahServer", () => assertSucceeds(updateDoc(doc(sales(), "cu_customers/ds-prospek"), { status: "aktif", diubahServer: serverTimestamp() })));
  it("sales menandai rate miliknya digantikan beserta diubahServer", () => assertSucceeds(updateDoc(doc(sales(), "cu_rates/ds-r"), { digantikanOleh: "r2", diubahServer: serverTimestamp() })));
  it("diubahServer tidak membuka field lain untuk sales", async () => {
    await assertFails(updateDoc(doc(sales(), "cu_rates/ds-r"), { jual: 5, diubahServer: serverTimestamp() }));
    await assertFails(updateDoc(doc(sales(), "cu_customers/ds-prospek"), { nama: "X", diubahServer: serverTimestamp() }));
  });
  it("admin menandai quotation terkirim tidak dipakai beserta diubahServer", () => assertSucceeds(updateDoc(doc(admin(), "qt_quotations/ds-terkirim"), { status: "tidak_dipakai", ditandaiPada: serverTimestamp(), ditandaiOleh: "admin@isl.test", diubahServer: serverTimestamp() })));
  it("diubahServer bernilai lain (masa depan/angka) ditolak di semua koleksi login; hapus tetap boleh", async () => {
    for (const nilai of [9999, new Date("2099-01-01")]) {
      await assertFails(setDoc(doc(master(), "master_tarif/ds-t"), { nama: "x", diubahServer: nilai }));
      await assertFails(setDoc(doc(master(), "cu_customers/ds-c"), { nama: "x", diubahServer: nilai }));
      await assertFails(setDoc(doc(master(), "qt_ringkas/ds-r"), { pemilikUid: "uid-master", diubahServer: nilai }));
      await assertFails(setDoc(doc(master(), "qt_quotations_modal/ds-m"), { nilai: {}, diubahServer: nilai }));
    }
    await assertSucceeds(setDoc(doc(master(), "master_tarif/ds-t"), { nama: "x", diubahServer: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(master(), "qt_counters/ds-n"), { nilai: 1, diubahServer: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(master(), "master_tarif/ds-t")));
  });
});

describe("Dokumen sumber tarif (master_tarif_sumber)", () => {
  const f = { files: [{ path: "tarif_sumber/k1/a.pdf", nama: "a.pdf", ukuran: 10, tipe: "application/pdf", jenis: "Quotation resmi" }] };
  const seed = () => env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "master_tarif_sumber/k1"), f); });
  it("baca dan tulis: master dan admin ya; sales, lihat saja, anonim tidak", async () => {
    await seed();
    await assertSucceeds(getDoc(doc(master(), "master_tarif_sumber/k1"))); await assertSucceeds(getDoc(doc(admin(), "master_tarif_sumber/k1")));
    await assertSucceeds(setDoc(doc(admin(), "master_tarif_sumber/k2"), f)); await assertSucceeds(setDoc(doc(master(), "master_tarif_sumber/k3"), f));
    for (const d of [sales(), lihat(), env.unauthenticatedContext().firestore()]) { await assertFails(getDoc(doc(d, "master_tarif_sumber/k1"))); await assertFails(setDoc(doc(d, "master_tarif_sumber/k4"), f)); }
  });
  it("bentuk: field asing dan lebih dari 5 file ditolak", async () => {
    await assertFails(setDoc(doc(master(), "master_tarif_sumber/k5"), { ...f, lain: 1 }));
    await assertFails(setDoc(doc(master(), "master_tarif_sumber/k5"), { files: Array(6).fill(f.files[0]) }));
    await assertFails(setDoc(doc(master(), "master_tarif_sumber/k5"), { files: "x" }));
  });
});

// ---- Pengerasan 28 Des 2026: klaim master, peringkat, kepemilikan rate, batas isian ----
describe("Pengerasan 28 Des 2026", () => {
  const klaim = (nilai, t = sekarang()) => env.authenticatedContext("uid-klaim", { email: "lain@isl.test", auth_time: t, master: nilai }).firestore();
  it("klaim master setara email master; nilai lain, tanpa klaim, dan sesi kedaluwarsa ditolak", async () => {
    await assertSucceeds(getDoc(doc(klaim(true), "vendor_rahasia/v1"))); await assertSucceeds(getDoc(doc(klaim(true), "master_modal/m1")));
    for (const n of [false, "true", 1]) await assertFails(getDoc(doc(klaim(n), "vendor_rahasia/v1")));
    await assertFails(getDoc(doc(klaim(true, sekarang() - 90000), "vendor_rahasia/v1")));
    await assertFails(getDoc(doc(env.authenticatedContext("uid-anon", { auth_time: sekarang() }).firestore(), "vendor_rahasia/v1"))); // token tanpa email
  });
  it("peringkat performa: sales tidak bisa menulis miliknya sendiri, admin bisa", async () => {
    const d = { uid: "uid-sales", bulan: "2026-12", poin: 9999 };
    await assertFails(setDoc(doc(sales(), "performa/2026-12_uid-sales"), d)); await assertSucceeds(setDoc(doc(admin(), "performa/2026-12_uid-sales"), d));
  });
  it("rate dan paket dari sales wajib atas namanya sendiri", async () => {
    for (const k of ["cu_rates", "cu_paket"]) {
      await assertSucceeds(setDoc(doc(sales(), `${k}/kr-a`), { cid: "c1", quotationId: "q-sales", pemilikUid: "uid-sales" }));
      await assertFails(setDoc(doc(sales(), `${k}/kr-b`), { cid: "c1", quotationId: "q-sales", pemilikUid: "uid-sales2" }));
      await assertFails(setDoc(doc(sales(), `${k}/kr-c`), { cid: "c1", quotationId: "q-admin", pemilikUid: "uid-sales" }));
    }
  });
  it("customer dari sales: nama wajib teks dan dibatasi", async () => {
    const c = (x) => ({ nama: "PT Uji", persetujuan: "menunggu", diajukanUid: "uid-sales", ...x });
    await assertSucceeds(setDoc(doc(sales(), "cu_customers/kc-a"), c({})));
    for (const nama of ["", 5, "x".repeat(301)]) { await assertFails(setDoc(doc(sales(), "cu_customers/kc-b"), c({ nama }))); await assertFails(updateDoc(doc(sales(), "cu_customers/kc-a"), { nama })); }
    await assertSucceeds(updateDoc(doc(sales(), "cu_customers/kc-a"), { nama: "PT Uji Dua" }));
  });
  it("pendaftar baru: nama wajib teks maksimal 200 huruf", async () => {
    const p = (nama) => ({ email: "baru@isl.test", nama, peranDiminta: "sales", peran: null, status: "menunggu" }), db = () => ctx("uid-baru28", "baru@isl.test");
    await assertFails(setDoc(doc(db(), "pengguna/uid-baru28"), p("x".repeat(201)))); await assertFails(setDoc(doc(db(), "pengguna/uid-baru28"), p({ a: 1 })));
    await assertSucceeds(setDoc(doc(db(), "pengguna/uid-baru28"), p("Baru")));
  });
  it("koleksi yang tidak dikenal ditolak, admin dan master pun", async () => {
    for (const db of [admin(), master()]) { await assertFails(getDoc(doc(db, "koleksi_baru/x"))); await assertFails(setDoc(doc(db, "koleksi_baru/x"), { a: 1 })); }
  });
});
