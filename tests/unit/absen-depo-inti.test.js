// Jalankan: node tests/unit/absen-depo-inti.test.js (fungsi murni absen DEPO; tanpa Firebase)
const assert = require("assert");
const D = require("../../functions/absen-depo-inti.js");
const A = require("../../functions/absensi-inti.js");

// kode galat: HTTP sesuai kontrak, kode tak dikenal jadi GALAT_SERVER
const http = { TOKEN_TIDAK_VALID: 401, TOKEN_KEDALUWARSA: 401, AKUN_BELUM_TERTAUT: 403, AKUN_NONAKTIF: 403, PERAN_DITOLAK: 403, ASAL_DITOLAK: 403, ABSENSI_NONAKTIF: 409, DATA_TIDAK_VALID: 400, FOTO_TIDAK_VALID: 400, AKURASI_BURUK: 422, TIDAK_TERJADWAL: 422, SUDAH_MASUK: 409, BELUM_MASUK: 409, SUDAH_PULANG: 409, BATAS_PULANG_LEWAT: 409, PULANG_AWAL: 409, DI_LUAR_ZONA: 422, DINAS_DITOLAK: 409, DINAS_SUDAH_ADA: 409, PENGAJUAN_TIDAK_DITEMUKAN: 404, VERSI_LAMA: 409, TERLALU_SERING: 429, GALAT_SERVER: 500 };
for (const [k, v] of Object.entries(http)) assert.strictEqual(D.httpKode(k), v, k);
assert.strictEqual(Object.keys(D.KODE).length, Object.keys(http).length);
assert.strictEqual(D.httpKode("ASING"), 500);
assert.deepStrictEqual(D.sukses({ a: 1 }), { ok: true, data: { a: 1 } });
const g = D.galat("DI_LUAR_ZONA", { jarak: 250, zona: "Kantor" });
assert.deepStrictEqual([g.ok, g.kode, g.rinci.jarak, typeof g.pesan], [false, "DI_LUAR_ZONA", 250, "string"]);
assert.strictEqual(D.galat("ASING").kode, "GALAT_SERVER");
assert.strictEqual(new D.GalatAbsen("ASING").kode, "GALAT_SERVER");
// GalatInput membawa bidang -> DATA_TIDAK_VALID
const gi = D.dariInput((() => { try { A.koordinat(99, 0); } catch (e) { return e; } })());
assert.ok(gi instanceof D.GalatAbsen && gi.kode === "DATA_TIDAK_VALID" && gi.rinci.bidang === "lat");

// berkas base64: tanda berkas, ukuran, kosong
const jpg = (n) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n)]);
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(4)]);
const pdf = Buffer.from("%PDF-1.4 x");
assert.deepStrictEqual([jpg(4), png, webp, pdf].map((b) => D.tandaBerkas(b).jenis), ["jpeg", "png", "webp", "pdf"]);
assert.strictEqual(D.tandaBerkas(Buffer.from("<svg></svg>")), null);
assert.strictEqual(D.tandaBerkas(Buffer.alloc(0)), null);
const b64 = (b) => b.toString("base64");
const kode = (fn) => { try { fn(); } catch (e) { return e.kode; } return null; };
assert.ok(D.cekSelfie(b64(jpg(100))).length > 0);
assert.ok(D.cekSelfie("data:image/jpeg;base64," + b64(jpg(100))).length > 0);
assert.strictEqual(kode(() => D.cekSelfie(b64(png))), "FOTO_TIDAK_VALID"); // selfie harus JPEG
assert.strictEqual(kode(() => D.cekSelfie("")), "FOTO_TIDAK_VALID");
assert.strictEqual(kode(() => D.cekSelfie(undefined)), "FOTO_TIDAK_VALID");
assert.strictEqual(kode(() => D.cekSelfie("bukan base64!!")), "FOTO_TIDAK_VALID");
assert.ok(D.cekSelfie(b64(jpg(D.MB - 4))).length === D.MB); // tepat 1 MB
assert.strictEqual(kode(() => D.cekSelfie(b64(jpg(D.MB - 3)))), "FOTO_TIDAK_VALID"); // 1 MB + 1 byte
assert.strictEqual(kode(() => D.cekSelfie("A".repeat(3e6))), "FOTO_TIDAK_VALID"); // ditolak sebelum decode
// lampiran: maks 3, tipe boleh, nama dibersihkan, ekstensi mengikuti isi
assert.deepStrictEqual(D.cekLampiran(undefined), []);
const lm = D.cekLampiran([{ nama: "../../a b.exe", base64: b64(png) }, { nama: "x.jpg", base64: b64(pdf) }, { base64: b64(webp) }]);
assert.deepStrictEqual(lm.map((l) => l.nama), ["1-a_b.png", "2-x.pdf", "3-berkas.webp"]);
assert.strictEqual(lm[1].mime, "application/pdf");
assert.throws(() => D.cekLampiran(Array(4).fill({ base64: b64(png) })), (e) => e.kode === "DATA_TIDAK_VALID" && e.rinci.bidang === "lampiran");
assert.strictEqual(kode(() => D.cekLampiran([{ nama: "a", base64: b64(Buffer.from("MZ....")) }])), "FOTO_TIDAK_VALID");
assert.strictEqual(kode(() => D.cekLampiran(["x"])), "DATA_TIDAK_VALID");

// batas laju: jendela 60 dtk, absenCatat 6, lainnya 20
assert.deepStrictEqual([D.batasLaju("absenCatat"), D.batasLaju("absenRiwayatSaya")], [6, 20]);
let e; const t0 = 1e12;
for (let i = 0; i < 6; i++) { const r = D.langkahLaju(e, t0 + i * 1000, 6); assert.ok(r.ok); e = r.e; }
const tolak = D.langkahLaju(e, t0 + 10e3, 6);
assert.deepStrictEqual([tolak.ok, tolak.tungguDetik], [false, 50]);
assert.ok(D.langkahLaju(e, t0 + 60e3, 6).ok && D.langkahLaju(e, t0 + 60e3, 6).e.n === 1); // jendela baru
assert.ok(!D.langkahLaju(e, t0 + 59999, 6).ok);
assert.ok(D.langkahLaju(e, t0 - 1, 6).ok); // jam mundur: mulai ulang, bukan terkunci

// peran: tiga peran absen; hanya Kepala Depo untuk tim dan foto; Owner/Admin Pusat ditolak
assert.deepStrictEqual(["Krani", "Admin Depo", "Kepala Depo"].map((p) => D.peranBoleh(p, "absenCatat")), [true, true, true]);
assert.deepStrictEqual(["Owner", "Admin Pusat", "x", null].map((p) => D.peranBoleh(p, "absenCatat")), [false, false, false, false]);
assert.deepStrictEqual(["Krani", "Admin Depo", "Kepala Depo", "Owner"].map((p) => D.peranBoleh(p, "absenTimDepo")), [false, false, true, false]);
assert.ok(D.peranBoleh("Kepala Depo", "absenFoto") && !D.peranBoleh("Krani", "absenFoto"));
assert.ok(D.peranBoleh("kepala_depo", "absenTimDepo") && D.peranBoleh(" ADMIN DEPO ", "absenRiwayatSaya"));
assert.strictEqual(D.normPeran("admin-pusat"), "Admin Pusat");

// shift -> template: bawaan depo-shift-1/2, hari 1..7, semua zona
const s1 = D.templateDepoBawaan("depo-shift-1"), s2 = D.templateDepoBawaan("depo-shift-2");
assert.deepStrictEqual([s1.mulai, s1.selesai, s2.mulai, s2.selesai], ["09:00", "21:00", "21:00", "09:00"]);
assert.deepStrictEqual([s1.hari.length, s1.semuaZona, s1.bebasLokasi, D.idTemplateDepo(2)], [7, true, false, "depo-shift-2"]);
assert.strictEqual(D.templateDepoBawaan("kantor"), null);
assert.deepStrictEqual(["depo-shift-1", "depo-shift-2", "depo-shift-3", "kantor", null].map(D.shiftDariTemplate), [1, 2, null, null, null]);
assert.ok(A.lewatTengahMalam(s2) && !A.lewatTengahMalam(s1));
// pilih shift: shift 2 kemarin berjalan sampai 09:00; selain itu shift hari ini; tanpa shift = null
const H = "2026-12-12";
assert.deepStrictEqual(D.pilihShiftDepo(H, null, 2, 60), { tgl: "2026-12-11", shift: 2 }); // 01:00 -> milik kemarin
assert.deepStrictEqual(D.pilihShiftDepo(H, 1, 2, 539), { tgl: "2026-12-11", shift: 2 });
assert.deepStrictEqual(D.pilihShiftDepo(H, 1, 2, 540), { tgl: H, shift: 1 }); // 09:00 shift 1 hari ini
assert.deepStrictEqual(D.pilihShiftDepo(H, 2, 1, 1300), { tgl: H, shift: 2 });
assert.strictEqual(D.pilihShiftDepo(H, null, 1, 600), null);
assert.strictEqual(D.pilihShiftDepo(H, null, null, 600), null);
assert.strictEqual(D.pilihShiftDepo(H, 3, null, 600), null);

// jadwalDepoTerima: validasi badan
const ok = { depoId: "depo-a", versi: 3, dari: "2026-12-01", sampai: "2026-12-31", entri: [{ uidDepo: "u2", tanggal: "2026-12-02", shift: 2 }, { uidDepo: "u1", tanggal: "2026-12-01", shift: 1 }, { uidDepo: "u1", tanggal: "2026-12-02", shift: null }] };
const j = D.validasiJadwal(ok);
assert.deepStrictEqual(j.entri.map((x) => x.uidDepo + x.tanggal), ["u12026-12-01", "u12026-12-02", "u22026-12-02"]); // disortir
const bid = (b) => { try { D.validasiJadwal(b); } catch (er) { return er.rinci.bidang; } return null; };
assert.strictEqual(bid({ ...ok, depoId: "a b" }), "depoId");
assert.strictEqual(bid({ ...ok, versi: 1.5 }), "versi"); assert.strictEqual(bid({ ...ok, versi: "3" }), "versi"); assert.strictEqual(bid({ ...ok, versi: -1 }), "versi");
assert.strictEqual(bid({ ...ok, dari: "2026-13-01" }), "dari");
assert.strictEqual(bid({ ...ok, sampai: "2026-11-30" }), "sampai"); // sampai < dari
assert.strictEqual(bid({ ...ok, sampai: "2027-02-02" }), "sampai"); // selisih 63 hari
assert.strictEqual(bid({ ...ok, sampai: "2027-02-01" }), null); // selisih tepat 62 hari masih sah
assert.strictEqual(bid({ ...ok, entri: Array(121).fill(ok.entri[0]) }), "entri");
assert.strictEqual(bid({ ...ok, entri: Array.from({ length: 120 }, (_, i) => ({ uidDepo: "u" + i, tanggal: "2026-12-01", shift: 1 })) }), null);
assert.strictEqual(bid({ ...ok, entri: [{ uidDepo: "u1", tanggal: "2026-12-01", shift: 3 }] }), "entri.shift");
assert.strictEqual(bid({ ...ok, entri: [{ uidDepo: "u1", tanggal: "2026-12-01", shift: "1" }] }), "entri.shift");
assert.strictEqual(bid({ ...ok, entri: [{ uidDepo: "u1", tanggal: "2027-01-01", shift: 1 }] }), "entri.tanggal"); // di luar rentang
assert.strictEqual(bid({ ...ok, entri: [{ uidDepo: "a.b", tanggal: "2026-12-01", shift: 1 }] }), "entri.uidDepo");
assert.strictEqual(bid({ ...ok, entri: [ok.entri[1], ok.entri[1]] }), "entri"); // ganda
assert.strictEqual(bid(null), "badan"); assert.strictEqual(bid([]), "badan");
// hash isi: stabil terhadap urutan entri, berubah bila isi berubah, tidak bergantung versi
const h = D.hashIsi(j);
assert.strictEqual(h, D.hashIsi(D.validasiJadwal({ ...ok, entri: ok.entri.slice().reverse(), versi: 9 })));
assert.notStrictEqual(h, D.hashIsi(D.validasiJadwal({ ...ok, entri: [...ok.entri.slice(0, 2)] })));
assert.strictEqual(h.length, 64);
// jadwal per hari: seluruh rentang ditimpa, libur (null) tidak muncul
const ph = D.jadwalPerHari(D.validasiJadwal({ ...ok, sampai: "2026-12-03" }));
assert.deepStrictEqual(ph, { "2026-12-01": { u1: 1 }, "2026-12-02": { u2: 2 }, "2026-12-03": {} });
// putusan versi: baru / duplikat / lama
const j3 = { versi: 3 }, tersimpan = (v, hh = "x") => ({ versi: v, hash: hh });
assert.strictEqual(D.putusanVersi(j3, "a", [], 3).aksi, "baru");
assert.strictEqual(D.putusanVersi(j3, "a", [tersimpan(2, "z"), tersimpan(2, "z"), tersimpan(2, "z")], 3).aksi, "baru"); // versi naik
assert.strictEqual(D.putusanVersi(j3, "a", [tersimpan(3, "a"), tersimpan(3, "a"), tersimpan(3, "a")], 3).aksi, "duplikat");
const lama = D.putusanVersi(j3, "a", [tersimpan(3, "b"), tersimpan(3, "b"), tersimpan(3, "b")], 3);
assert.deepStrictEqual([lama.aksi, lama.versi], ["lama", 3]); // versi sama isi beda
assert.strictEqual(D.putusanVersi(j3, "a", [tersimpan(5, "a")], 1).aksi, "lama"); // versi turun
// entri [] = hapus semua shift pada rentang: setiap tanggal ditimpa {}
const kosong = D.jadwalPerHari(D.validasiJadwal({ ...ok, sampai: "2026-12-03", entri: [] }));
assert.deepStrictEqual(kosong, { "2026-12-01": {}, "2026-12-02": {}, "2026-12-03": {} });
assert.strictEqual(D.hashIsi(D.validasiJadwal({ ...ok, entri: [] })) === D.hashIsi(D.validasiJadwal(ok)), false);
assert.strictEqual(D.putusanVersi(j3, "a", [tersimpan(3, "a")], 3).aksi, "lama"); // sebagian ada, bukan duplikat penuh

// token foto: 128 bit, hash 64 hex, terikat pemanggil, 5 menit, <= 3 kali
const tk = D.tokenAcak();
assert.ok(/^[A-Za-z0-9_-]{22}$/.test(tk) && tk !== D.tokenAcak()); // 16 byte base64url
assert.ok(/^[0-9a-f]{64}$/.test(D.hashToken(tk)) && D.hashToken(tk) !== tk);
const dt = { pemanggil: "p1", sisa: 3, kedaluwarsa: 1000 + D.FOTO_TTL_DETIK * 1000 };
assert.deepStrictEqual([D.FOTO_TTL_DETIK, D.FOTO_MAKS_PAKAI], [300, 3]);
assert.ok(D.tokenFotoSah(dt, "p1", 1000) && !D.tokenFotoSah(dt, "p2", 1000) && !D.tokenFotoSah(dt, "p1", dt.kedaluwarsa) && !D.tokenFotoSah({ ...dt, sisa: 0 }, "p1", 1000) && !D.tokenFotoSah(null, "p1", 1000));

// riwayat: baris, ringkasan, status anggota
const ms = (iso) => Date.parse(iso);
const dok = (o) => ({ tanggal: "2026-12-11", templateId: "depo-shift-2", status: "terlambat", telatMenit: 20, pulangStatus: null, dibatalkan: false, masuk: { jam: ms("2026-12-11T14:20:00Z"), zonaId: "z1", zonaNama: "Depo A" }, pulang: null, ...o });
const b1 = D.barisRiwayat(dok({}));
assert.deepStrictEqual([b1.shift, b1.status, b1.masuk.jamWib, b1.masuk.zona, b1.pulang], [2, "terlambat", "21:20", "Depo A", null]);
const b2 = D.barisRiwayat(dok({ status: "tepat", telatMenit: 0, templateId: "kantor", pulang: { jam: ms("2026-12-11T10:00:00Z") }, pulangStatus: "awal" }));
assert.deepStrictEqual([b2.shift, b2.pulang], [undefined, { jamWib: "17:00", status: "awal" }]);
const b3 = D.barisRiwayat(dok({ status: "tidak_hadir", masuk: null }));
assert.deepStrictEqual([b3.status, b3.masuk], ["tidak_hadir", null]);
assert.strictEqual(D.barisRiwayat(dok({ dibatalkan: true })).status, "belum");
assert.deepStrictEqual(D.ringkasRiwayat([b1, b2, b3, { status: "dinas", pulang: null }, { status: "tepat", pulang: null }]), { hadir: 4, tepat: 2, terlambat: 1, dinas: 1, tidakHadir: 1, pulangAwal: 1 });
assert.deepStrictEqual(["tepat", "dinas"].concat(null).map((s) => D.statusAnggota(s ? dok({ status: s }) : null)), ["tepat", "dinas", "belum"]);
assert.strictEqual(D.statusAnggota(dok({ status: "tidak_hadir", masuk: null })), "tidak_hadir");
assert.deepStrictEqual(D.ringkasTim([{ status: "tepat" }, { status: "terlambat" }, { status: "belum" }, { status: "tidak_hadir" }, { status: "dinas" }]), { total: 5, hadir: 3, tepat: 1, terlambat: 1, dinas: 1, belum: 1, tidakHadir: 1 });
// bulan dan idKlien
assert.ok(D.bulanSah("2026-12") && !D.bulanSah("2026-13") && !D.bulanSah("2026-1") && !D.bulanSah(undefined));
assert.strictEqual(D.tanggalBulan("2026-02").length, 28); assert.strictEqual(D.tanggalBulan("2026-12")[30], "2026-12-31");
assert.ok(D.idKlienSah("3f2b7c1e-9a4d-4e8b-b1c2-0a1b2c3d4e5f") && !D.idKlienSah("pendek") && !D.idKlienSah("a b c d e f g h") && !D.idKlienSah(12345678));
console.log("absen-depo-inti: lulus");
