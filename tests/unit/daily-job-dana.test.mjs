// Jalankan: node tests/unit/daily-job-dana.test.mjs
import * as D from "../../public/js/daily-job-dana-hitung.js";
import { hariIni } from "../../public/js/daily-job-hitung.js";
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const lempar = (n, f, pesan) => { try { f(); gagal++; console.log("GAGAL", n, "tidak melempar"); } catch (er) { const ok = er.message.includes(pesan); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : er.message); } };
const kep = { uid: "k1", nama: "Kepala" }, ops = { uid: "o1", nama: "Ops" };
const P = (o = {}) => ({ id: "p", oleh: "o1", status: "tunggu", putaran: 0, diskusi: [], kategori: "Tol tambahan", nominal: 150000, ...o });

// angka dan rupiah
eq("angka titik ribuan", D.angka("4.500.000"), 4500000);
eq("angka kosong dan huruf", [D.angka(""), D.angka("abc"), D.angka(null)], [0, 0, 0]);
eq("rupiah", D.rupiah(4500000), "Rp 4.500.000");

// kategori bawaan per profil
eq("bawaan tracking punya TKBM dan Storing", ["TKBM / buruh", "Storing / bengkel"].every((k) => D.kategoriDana({ profil: "tracking" }).includes(k)), true);
eq("bawaan marketing punya Entertain customer", D.kategoriDana({ profil: "marketing" })[0], "Entertain customer");
eq("tanpa profil = marketing", D.kategoriDana({})[0], "Entertain customer");
eq("tracking tanpa Entertain", D.kategoriDana({ profil: "tracking" }).includes("Entertain customer"), false);
eq("kategoriDana kelompok menggantikan bawaan", D.kategoriDana({ profil: "tracking", kategoriDana: ["Bensin", "Lainnya"] }), ["Bensin", "Lainnya"]);
eq("usulan baru yang disetujui ikut", D.kategoriDana({ profil: "marketing" }, [P({ kategori: "Parkir VIP", katBaru: true, status: "disetujui" })]).includes("Parkir VIP"), true);
eq("usulan yang belum disetujui/ditolak tidak ikut", D.kategoriDana({}, [P({ kategori: "A1", katBaru: true }), P({ kategori: "B1", katBaru: true, status: "ditolak" })]).some((k) => k === "A1" || k === "B1"), false);
eq("usulan sama dengan bawaan tidak ganda", D.kategoriDana({}, [P({ kategori: "lainnya", katBaru: true, status: "disetujui" })]).filter((k) => k.toLowerCase() === "lainnya").length, 1);
eq("saring kategori", D.saringKategori(D.KATEGORI_BAWAAN.tracking, "tol"), ["Tol tambahan"]);
eq("kategori persis tanpa beda huruf", D.kategoriPersis(D.KATEGORI_BAWAAN.tracking, "ban"), "Ban");
eq("kategori tidak ada = null", D.kategoriPersis(D.KATEGORI_BAWAAN.tracking, "karaoke"), null);
eq("ikon kategori", [D.ikonKategori("Solar tambahan"), D.ikonKategori("Entertain customer"), D.ikonKategori("apa saja")], ["⛽", "🍽️", "🧾"]);

// peran
eq("peran kepala dari daftar", D.peranDana({ kepala: ["k1"] }, "k1", false), "kepala");
eq("peran master/admin = kepala", D.peranDana({ kepala: [] }, "x", true), "kepala");
eq("peran anggota = pengaju", D.peranDana({ kepala: ["k1"] }, "o1", false), "pengaju");

// aksi tersedia
const a = (p, peran, uid) => Object.entries(D.aksiDana(p, peran, uid)).filter(([, v]) => v).map(([k]) => k).join(",");
eq("kepala, tunggu: setujui, tolak, tanya", a(P(), "kepala", "k1"), "setujui,tanya,tolak");
eq("kepala, tunggu, putaran 2: tanpa tanya", a(P({ putaran: 2 }), "kepala", "k1"), "setujui,tolak");
eq("kepala, ditanya: tidak ada aksi (menunggu jawaban)", a(P({ status: "ditanya", putaran: 1 }), "kepala", "k1"), "");
eq("kepala, sudah disetujui: tidak ada aksi", a(P({ status: "disetujui" }), "kepala", "k1"), "");
eq("pengaju, ditanya: jawab", a(P({ status: "ditanya", putaran: 1 }), "pengaju", "o1"), "jawab");
eq("pengaju, tunggu: catatan/nota", a(P(), "pengaju", "o1"), "catatan");
eq("pengaju lain: tidak ada aksi", a(P({ status: "ditanya" }), "pengaju", "z9"), "");
eq("pengaju, disetujui/ditolak: tidak ada aksi", [a(P({ status: "disetujui" }), "pengaju", "o1"), a(P({ status: "ditolak" }), "pengaju", "o1")], ["", ""]);
eq("sisa tanya", [D.sisaTanya(P()), D.sisaTanya(P({ putaran: 1 })), D.sisaTanya(P({ putaran: 2 }))], [2, 1, 0]);

// transisi
eq("setuju", D.ubahSetuju(), { status: "disetujui" });
const t1 = D.ubahTanya(P(), "  Mana notanya? ", kep, 1000);
eq("tanya: status, putaran, diskusi", [t1.status, t1.putaran, t1.diskusi.length, t1.diskusi[0].oleh, t1.diskusi[0].jenis, t1.diskusi[0].teks], ["ditanya", 1, 1, "k1", "tanya", "Mana notanya?"]);
lempar("tanya tanpa komentar", () => D.ubahTanya(P(), "  ", kep), "pertanyaan");
lempar("tanya ke-3 ditolak", () => D.ubahTanya(P({ putaran: 2 }), "x", kep), "Batas 2 kali");
lempar("tanya bukan dari tunggu", () => D.ubahTanya(P({ status: "ditanya" }), "x", kep), "menunggu");
const t2 = D.ubahJawab(P({ status: "ditanya", putaran: 1, diskusi: t1.diskusi }), "Ini notanya", [{ nama: "n.jpg", path: "a/b", url: "https://x/y" }], ops, 2000);
eq("jawab: kembali ke tunggu, diskusi +1, lampiran", [t2.status, t2.diskusi.length, t2.diskusi[1].jenis, t2.diskusi[1].oleh, t2.diskusi[1].lampiran.length], ["tunggu", 2, "jawab", "o1", 1]);
const t3 = D.ubahJawab(P(), "Nota menyusul", [], ops, 3000);
eq("catatan saat tunggu: status tetap, jenis catatan", [t3.status, t3.diskusi[0].jenis], ["tunggu", "catatan"]);
eq("jawab hanya lampiran diterima", D.ubahJawab(P({ status: "ditanya" }), "", [{ nama: "n" }], ops).diskusi[0].teks, "Nota dilampirkan.");
lempar("jawab kosong", () => D.ubahJawab(P({ status: "ditanya" }), "", [], ops), "jawaban");
lempar("jawab setelah diputuskan", () => D.ubahJawab(P({ status: "disetujui" }), "x", [], ops), "diputuskan");
const t4 = D.ubahTolak(P(), "Tidak sesuai", kep, 4000);
eq("tolak: status dan alasan", [t4.status, t4.putus.alasan, t4.putus.oleh], ["ditolak", "Tidak sesuai", "k1"]);
lempar("tolak tanpa alasan", () => D.ubahTolak(P(), " ", kep), "Alasan");
lempar("tolak dari ditanya", () => D.ubahTolak(P({ status: "ditanya" }), "x", kep), "menunggu");
// alur penuh: 2 putaran lalu final
let p = P(); p = { ...p, ...D.ubahTanya(p, "q1", kep, 1) }; p = { ...p, ...D.ubahJawab(p, "j1", [], ops, 2) }; p = { ...p, ...D.ubahTanya(p, "q2", kep, 3) }; p = { ...p, ...D.ubahJawab(p, "j2", [], ops, 4) };
eq("setelah 2 putaran: tunggu, tidak bisa tanya lagi, bisa setuju/tolak", [p.status, p.putaran, D.jumlahTanya(p), a(p, "kepala", "k1")], ["tunggu", 2, 2, "setujui,tolak"]);

// formulir
const F = (o = {}) => ({ jenis: "reimburse", kategori: "Tol tambahan", untuk: "Armada B 9123 KJT", nominal: "150.000", nama: "Toko Ban Jaya", bank: "BCA", rek: "123 456", tgl: hariIni(), nota: [{ name: "n.jpg" }], ...o });
eq("form lengkap = tidak ada yang kurang", D.cekForm(F()), []);
eq("form kosong: urutan kolom wajib", D.cekForm({ jenis: "reimburse", tgl: hariIni() }), ["kategori", "untuk", "nominal", "dibayar ke", "foto nota"]);
eq("Reimburse tanpa nota kurang foto nota", D.cekForm(F({ nota: [] })), ["foto nota"]);
eq("Permintaan dana tanpa nota boleh (menyusul)", D.cekForm(F({ jenis: "permintaan", nota: [] })), []);
eq("untuk lewat job atau plat", [D.cekForm(F({ untuk: "", jobId: "j1" })), D.cekForm(F({ untuk: "", plat: "B 1 X" }))], [[], []]);
eq("tanggal depan ditolak", D.cekForm(F({ tgl: "2999-01-01" })), ["tanggal"]);
eq("rekening tanpa angka kurang", D.cekForm(F({ rek: "abc" })), ["dibayar ke"]);
const ctx = { kelompokId: "k1", uid: "o1", nama: "Ops", username: "ops", kepala: false };
const d1 = D.dokumenBaru(F({ jenis: "permintaan", ket: " " }), ctx, []);
eq("dokumen: pengaju biasa tunggu, putaran 0, tanpa putus", [d1.status, d1.putaran, d1.diskusi, "putus" in d1], ["tunggu", 0, [], false]);
eq("dokumen: nominal angka, rekening angka saja, nota menyusul", [d1.nominal, d1.dibayarKe.rek, d1.notaMenyusul, "keterangan" in d1], [150000, "123456", true, false]);
const d2 = D.dokumenBaru(F({ katBaru: true }), { ...ctx, kepala: true }, [{ nama: "n", path: "p", url: "u" }]);
eq("dokumen: kepala langsung disetujui, usulan kategori, tanpa notaMenyusul", [d2.status, d2.katBaru, "notaMenyusul" in d2, d2.nota.length], ["disetujui", true, false, 1]);
eq("dokumen: tanpa nilai undefined", Object.values(D.dokumenBaru(F(), ctx, [])).some((v) => v === undefined), false);
eq("untuk: job, armada, bebas", [D.untukDana({ jobLabel: "DO-1 · PT A", untuk: "x" }), D.untukDana({ plat: "B 1 X" }), D.untukDana({ untuk: "Kantor" })], ["DO-1 · PT A", "Armada B 1 X", "Kantor"]);

// pengelompokan per peran
const L = [P({ id: "1", status: "tunggu", dibuat: 3 }), P({ id: "2", status: "ditanya", dibuat: 2 }), P({ id: "3", status: "disetujui", dibuat: 1 }), P({ id: "4", status: "ditolak", dibuat: 4 }), P({ id: "5", status: "tunggu", dibuat: 5 })];
const g = (peran) => D.kelompokTindakan(L, peran).map((x) => x.k + ":" + x.item.map((i) => i.id).join("")).join(" | ");
eq("kepala: perlu = tunggu, proses = ditanya", g("kepala"), "perlu:51 | proses:2 | selesai:3 | ditolak:4");
eq("pengaju: perlu = ditanya, proses = tunggu", g("pengaju"), "perlu:2 | proses:51 | selesai:3 | ditolak:4");
eq("kelompok kosong tidak tampil", D.kelompokTindakan([P({ status: "tunggu" })], "kepala").map((x) => x.k), ["perlu"]);
eq("urut terbaru dulu (Timestamp juga)", D.kelompokTindakan([P({ id: "a", dibuat: { toMillis: () => 5 } }), P({ id: "b", dibuat: { seconds: 9 } })], "kepala")[0].item.map((i) => i.id), ["b", "a"]);

// total bulan dan pencarian
const bln = hariIni().slice(0, 7);
eq("total bulan tanpa yang ditolak", D.totalBulan([P({ tgl: bln + "-01", nominal: 100 }), P({ tgl: bln + "-02", nominal: 50, status: "ditolak" }), P({ tgl: "2020-01-01", nominal: 999 }), P({ tgl: bln + "-03", nominal: 25, status: "disetujui" })]), { n: 2, total: 125 });
const C = P({ kategori: "Solar tambahan", nominal: 4500000, olehNama: "Budi Santoso", dibayarKe: { nama: "SPBU Cikarang", bank: "BCA" }, jobLabel: "DO-2612-0021 · PT Sinar Jaya", diskusi: [{ teks: "Mana struknya?", jenis: "tanya" }] });
eq("cari: semua kata urutan bebas", D.cocokDana(C, "cikarang SOLAR"), true);
eq("cari: nominal dengan titik ribuan", [D.cocokDana(C, "4.500.000"), D.cocokDana(C, "4500000")], [true, true]);
eq("cari: pengaju, DO, status, diskusi", ["budi", "2612-0021", "tunggu persetujuan", "struknya"].map((q) => D.cocokDana(C, q)), [true, true, true, true]);
eq("cari: tidak cocok", D.cocokDana(C, "solar bandung"), false);
eq("cari kosong cocok semua", D.cocokDana(C, "  "), true);

console.log(gagal ? `\n${gagal} GAGAL` : "\nSemua lulus"); process.exit(gagal ? 1 : 0);
