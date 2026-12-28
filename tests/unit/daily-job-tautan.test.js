// Jalankan: node tests/unit/daily-job-tautan.test.js (logika murni tautan driver/pantau, nomor, batas laju; Firestore tiruan kecil untuk callable dan pemicu)
const Module = require("module"), asli = Module._load;
class HttpsError extends Error { constructor(code, msg, det) { super(msg); this.code = code; this.details = det; } }
const toko = new Map(), simpanFile = [], DEL = { __hapus: 1 };
const ambil = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
const isi = (o, p, v) => { const k = p.split("."); let x = o; k.slice(0, -1).forEach((a) => { if (typeof x[a] !== "object" || x[a] === null) x[a] = {}; x = x[a]; }); const t = k[k.length - 1]; if (v === DEL) delete x[t]; else if (v && v.__u) x[t] = [...(x[t] || []), ...v.__u]; else x[t] = v; };
const kloning = (d) => JSON.parse(JSON.stringify(d));
const snap = (p) => ({ id: p.split("/").pop(), exists: toko.has(p), data: () => kloning(toko.get(p)), get: (f) => (toko.get(p) || {})[f], ref: ref(p) });
const ref = (p) => ({ path: p, get: async () => snap(p), set: async (d) => { toko.set(p, kloning(d)); }, create: async (d) => { if (toko.has(p)) throw Object.assign(new Error("ada"), { code: 6 }); toko.set(p, kloning(d)); },
  update: async (u) => { const d = toko.has(p) ? kloning(toko.get(p)) : {}; Object.entries(u).forEach(([k, v]) => isi(d, k, v)); toko.set(p, d); },
  collection: (n) => ({ add: async (d) => { toko.set(`${p}/${n}/${toko.size}`, kloning(d)); }, count: () => ({ get: async () => ({ data: () => ({ count: [...toko.keys()].filter((k) => k.startsWith(`${p}/${n}/`)).length }) }) }) }) });
const db = { doc: ref, collection: (n) => ({ where(f, op, v) { const c = (this.c || []).concat([[f, v]]); return { c, where: this.where, get: async () => ({ docs: [...toko.keys()].filter((k) => k.startsWith(n + "/") && c.every(([ff, vv]) => (toko.get(k) || {})[ff] === vv)).map(snap) }) }; } }),
  runTransaction: async (fn) => fn({ get: async (r) => r.get(), set: (r, d) => { toko.set(r.path, kloning(d)); }, update: (r, u) => { const d = kloning(toko.get(r.path)); Object.entries(u).forEach(([k, v]) => isi(d, k, v)); toko.set(r.path, d); } }) };
Module._load = function (req, ...r) {
  if (req === "firebase-functions/v2/https") return { onCall: (o, f) => f || o, HttpsError };
  if (req === "firebase-functions/v2/firestore") return { onDocumentWritten: (o, f) => f };
  if (req === "firebase-functions/v2/scheduler") return { onSchedule: (o, f) => f };
  if (req === "./admin-ns") return {};
  if (req === "firebase-admin") return { firestore: Object.assign(() => db, { Timestamp: { fromMillis: (ms) => ({ ms }) }, FieldValue: { delete: () => DEL, arrayUnion: (...v) => ({ __u: v }) } }), storage: () => ({ bucket: () => ({ file: (p) => ({ save: async (b, o) => { simpanFile.push({ p, n: b.length, t: o.contentType }); } }) }) }) };
  return asli.call(this, req, ...r);
};
const I = require("../../functions/dailyjob-tautan-inti.js"), T = require("../../functions/dailyjob-tautan.js"), K = require("../../functions/dailyjob-kirim-trigger.js")._uji, { hitungBatas } = require("../../functions/login-cari.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const galat = async (f) => { try { await f(); return "ok"; } catch (e) { return e.code; } };
const NOW = Date.UTC(2026, 11, 5, 3, 0), HARI = 864e5; // 5 Des 2026 10.00 WIB
const JOB = () => ({ kelompokId: "kt", customer: "PT Uji", status: "berjalan", dibuatOleh: "uStaf", rinci: { jenis: "distribusi", noDo: "ISL-DIS-2612-0001", driver: "Budi", plat: "B 1234 CD", waDriver: "08123", vendor: "CV Rahasia", rate: 900000, cost: 800000, skema: { jenis: "hybrid" }, termin: [{ n: 1 }], rateTarifMR: 1, pengurus: { nama: "Sari", wa: "0899" }, armada: { jenis: "CDD", box: "box" }, tahap: { siap: "2026-12-05", obyek: { x: 1 } }, sla: { batas: "2026-12-07" }, barang: [{ nama: "Kardus", qty: 10, satuan: "dus", harga: 5 }], titik: [{ t: "P", nama: "Gudang A", kota: "Bekasi", alamat: "Jl. A 1" }, { t: "D", nama: "Toko B", kota: "Bogor" }] } });
const KEL = { profil: "tracking", kepala: ["uKepala"], adminKel: ["uAdmin"] };
const req = (uid, data, extra = {}) => ({ auth: uid ? { uid, token: { email: `${uid}@x.id`, auth_time: Date.now() / 1000 } } : null, data, rawRequest: { ip: extra.ip || "1.1.1.1", headers: {} } });

(async () => {
  // snapshot
  const sp = JSON.stringify(I.snapshotPantau(JOB())), sd = JSON.stringify(I.snapshotDriver(JOB()));
  eq("pantau tanpa tarif, rate, vendor, nomor driver", ["900000", "800000", "Rahasia", "08123", "hybrid", "rateTarifMR", "Sari", "0899"].filter((x) => sp.includes(x)), []);
  eq("driver tanpa tarif, rate, vendor, skema, nomor driver", ["900000", "800000", "Rahasia", "08123", "hybrid", "rateTarifMR"].filter((x) => sd.includes(x)), []);
  eq("driver memuat titik, barang, pengurus, customer", [sd.includes("Toko B"), sd.includes("Kardus"), sd.includes("0899"), sd.includes("PT Uji"), sd.includes("Jl. A 1")], [true, true, true, true, true]);
  eq("barang hanya nama, qty, satuan", Object.keys(I.snapshotDriver(JOB()).barang[0]), ["nama", "qty", "satuan"]);
  eq("pantau memuat nama driver dan plat, tanpa alamat", [sp.includes("Budi"), sp.includes("B 1234 CD"), sp.includes("Jl. A 1")], [true, true, false]);
  eq("tahap hanya teks", I.snapshotPantau(JOB()).tahap, { siap: "2026-12-05" });
  // token dan masa berlaku
  const tk = I.tokenBaru(); eq("token 22 karakter acak, valid", [tk.length === 22, I.tokenValid(tk), I.tokenBaru() !== tk], [true, true, true]);
  eq("token pendek atau aneh ditolak", [I.tokenValid("abc"), I.tokenValid("a/b".padEnd(40, "x")), I.tokenValid(null)], [false, false, false]);
  eq("berlaku awal = tepat batas SLA", I.berlakuAwal(JOB(), NOW), Date.parse("2026-12-07"));
  eq("tanpa SLA: 3 hari", I.berlakuAwal({ rinci: {} }, NOW), NOW + 3 * HARI);
  const pk = { rinci: { tglKirim: "2026-12-05", titik: [{ t: "P", nama: "G" }, { t: "D", nama: "Toko", kota: "Bandung" }] } };
  eq("sebelum muat selesai: perkiraan = tgl muat + SLA zona (Sabtu +1 hari kerja = Senin) akhir hari", [I.berlakuAwal(pk, NOW), I.berlakuAwal(pk, NOW, { hari: { jabar: 2 } })], [Date.parse("2026-12-07T23:59:00+07:00"), Date.parse("2026-12-08T23:59:00+07:00")]);
  eq("zona tanpa SLA (luar Jawa): 3 hari", I.berlakuAwal({ rinci: { tglKirim: "2026-12-05", titik: [{ t: "D", kota: "Medan" }] } }, NOW), NOW + 3 * HARI);
  eq("pantau awal 30 hari", I.berlakuPantau(NOW), NOW + 30 * HARI);
  // SLA setelah muat terakhir selesai: hari kerja Senin-Sabtu, jam muat dipertahankan
  const sabtu = Date.parse("2026-12-05T03:00:00Z"), tt = (kota) => [{ t: "P", nama: "G" }, { t: "D", kota }];
  eq("SLA jabar 1 hari: Sabtu 10.00 ke Senin 23.59", I.hitungSla(tt("Bandung"), null, sabtu), { mulai: "2026-12-05T10:00+07:00", batas: "2026-12-07T23:59:00+07:00", zona: "jabar", hari: 1 });
  eq("SLA jateng 2 hari: Sabtu ke Selasa; Minggu mulai ke Selasa", [I.hitungSla(tt("Semarang"), null, sabtu).batas, I.hitungSla(tt("Semarang"), null, Date.parse("2026-12-06T03:00:00Z")).batas], ["2026-12-08T23:59:00+07:00", "2026-12-08T23:59:00+07:00"]);
  eq("SLA: pengaturan kelompok menimpa; luar Jawa tanpa SLA = null", [I.hitungSla(tt("Bandung"), { hari: { jabar: 3 } }, sabtu).batas, I.hitungSla(tt("Medan"), null, sabtu)], ["2026-12-09T23:59:00+07:00", null]);
  eq("muatTerakhir: hanya bila semua P selesai", [I.muatTerakhir([{ t: "P", selesai: "x" }, { t: "D" }], 0), I.muatTerakhir([{ t: "P", selesai: "x" }, { t: "P" }, { t: "D" }], 0), I.muatTerakhir([{ t: "P", selesai: "x" }, { t: "D", selesai: "y" }], 1)], [true, false, false]);
  // URL lokasi live: ketat
  const ok = ["https://maps.app.goo.gl/AbC123", "https://goo.gl/maps/xyz", "https://maps.google.com/?q=-6.2,106.8", "https://www.google.com/maps/@-6.2,106.8,15z", "https://google.com/maps?q=1,2", "  https://maps.app.goo.gl/x  "], no = ["http://maps.app.goo.gl/x", "https://maps.app.goo.gl.evil.com/x", "https://evil.com/maps.app.goo.gl", "https://www.google.com/search?q=maps", "https://www.google.com/mapsx", "https://user:pw@maps.app.goo.gl/x", "https://maps.app.goo.gl:8443/x", "javascript:alert(1)", "https://goo.gl.evil.com", "https://notgoogle.com/maps", "", null, 5, "https://maps.app.goo.gl/" + "a".repeat(500)];
  eq("URL live sah", ok.map((u) => !!I.urlLive(u)), ok.map(() => true));
  eq("URL live tidak sah ditolak", no.map((u) => I.urlLive(u)), no.map(() => ""));
  eq("SLA sudah lewat: minimal 1 hari dari sekarang", I.berlakuAwal({ rinci: { sla: { batas: "2026-01-01" } } }, NOW), NOW + HARI);
  eq("perpanjang +1 hari dari masa berlaku", I.berlakuPerpanjang(NOW + 2 * HARI, NOW), NOW + 3 * HARI);
  eq("perpanjang tautan yang sudah lewat: dari sekarang", I.berlakuPerpanjang(NOW - 5 * HARI, NOW), NOW + HARI);
  const doc = (o = {}) => ({ jenis: "driver", aktif: true, berlakuSampai: NOW + 1000, ...o });
  eq("tautan sah", I.cekTautan(doc(), "driver", NOW), "");
  eq("tautan tidak ada / jenis salah / dicabut / kedaluwarsa", [I.cekTautan(null, "driver", NOW), I.cekTautan(doc({ jenis: "pantau" }), "driver", NOW), I.cekTautan(doc({ aktif: false }), "driver", NOW), I.cekTautan(doc({ berlakuSampai: NOW }), "driver", NOW)], ["tidak-ada", "tidak-ada", "dicabut", "kedaluwarsa"]);
  eq("yang boleh kelola: admin kel dan kepala saja", [I.bolehKelola("uAdmin", KEL, true), I.bolehKelola("uKepala", KEL), I.bolehKelola("uStaf", KEL, true), I.bolehKelola(null, KEL)], [true, true, false, false]);
  eq("adminKel kosong: anggota boleh, bukan anggota tidak", [I.bolehKelola("uStaf", { kepala: [] }, true), I.bolehKelola("uLuar", { kepala: [] }, false)], [true, false]);
  // nomor
  eq("yymm WIB melewati tengah malam UTC", [I.yymmWib(Date.UTC(2026, 11, 5)), I.yymmWib(Date.UTC(2026, 11, 31, 18)), I.yymmWib(Date.UTC(2026, 0, 31, 17, 30))], ["2612", "2701", "2602"]);
  eq("format nomor", [I.nomorDok("DIS", "2612", 1), I.nomorDok("TRL", "2612", 21), I.nomorDok("BA", "2701", 12345)], ["ISL-DIS-2612-0001", "ISL-TRL-2612-0021", "ISL-BA-2701-12345"]);
eq("nomor BAST ISL dan LPCL terpisah formatnya", [I.nomorDok("BAST", "2612", 1), I.nomorDok("BASTL", "2612", 12), I.JENIS_NOMOR.includes("BAST"), I.JENIS_NOMOR.includes("BASTL")], ["ISL/BAST/2612/0001", "LPCL/BAST/2612/0012", true, true]);
eq("nomor Surat Jalan dan Delivery Order ISL dan LPCL", [I.nomorDok("SJ", "2612", 3), I.nomorDok("SJL", "2612", 4), I.nomorDok("DO", "2612", 5), I.nomorDok("DOL", "2612", 6), ["SJ", "SJL", "DO", "DOL"].every((j) => I.JENIS_NOMOR.includes(j))], ["ISL/SJ/2612/0003", "LPCL/SJ/2612/0004", "ISL/DO/2612/0005", "LPCL/DO/2612/0006", true]);
eq("nomor BA formal ISL dan LPCL; BA lama tetap", [I.nomorDok("BAF", "2612", 7), I.nomorDok("BAFL", "2612", 8), I.nomorDok("BA", "2612", 9), I.JENIS_NOMOR.includes("BAF"), I.JENIS_NOMOR.includes("BAFL")], ["ISL/BA/2612/0007", "LPCL/BA/2612/0008", "ISL-BA-2612-0009", true, true]);
  // foto, koordinat, langkah, posisi
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]).toString("base64"), png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]).toString("base64");
  eq("foto jpeg/png sah", [I.periksaFoto("image/jpeg", jpg).ok, I.periksaFoto("image/png", png).ok], [true, true]);
  eq("foto: MIME salah, isi tak cocok, bukan base64, kosong", [I.periksaFoto("image/gif", jpg).ok, I.periksaFoto("image/png", jpg).ok, I.periksaFoto("image/jpeg", "<?php>").ok, I.periksaFoto("image/jpeg", "").ok], [false, false, false, false]);
  const besar = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1024 * 1024)]).toString("base64");
  eq("foto di atas 1 MB ditolak; tepat 1 MB lolos", [I.periksaFoto("image/jpeg", besar).ok, I.periksaFoto("image/jpeg", Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1024 * 1024 - 3)]).toString("base64")).ok], [false, true]);
  eq("koordinat", [I.koordinat(-6.2, 106.8), I.koordinat(91, 0), I.koordinat("1", 2), I.koordinat(1)], [{ lat: -6.2, lng: 106.8 }, null, null, null]);
  eq("posisi minimal 5 menit", [I.posisiBoleh(null, NOW), I.posisiBoleh(NOW - 299000, NOW), I.posisiBoleh(NOW - 300000, NOW)], [true, false, true]);
  const t0 = JOB().rinci.titik, a = I.terapkanLangkah(t0, 0, "tiba", "2026-12-05T10:00");
  eq("langkah tiba tercatat", a.titik[0].langkah, { tiba: "2026-12-05T10:00" });
  eq("urutan: mulai sebelum tiba ditolak, selesai sebelum mulai ditolak", [!!I.terapkanLangkah(t0, 0, "mulai", "w").galat, !!I.terapkanLangkah(a.titik, 0, "selesai", "w").galat], [true, true]);
  const SJ = (ts) => ts.map((x) => ({ ...x, dok: { foto: [{ path: "p", jenis: "sj" }] } })), m0 = I.terapkanLangkah(a.titik, 0, "mulai", "m").titik;
  eq("selesai tanpa foto surat jalan ditolak", I.terapkanLangkah(m0, 0, "selesai", "s").galat, "Isi dokumentasi dan foto surat jalan dulu.");
  const c = I.terapkanLangkah(SJ(m0), 0, "selesai", "s");
  eq("selesai mengisi titik.selesai (dibaca tampilan lama)", [c.titik[0].selesai, c.titik[0].langkah.mulai], ["s", "m"]);
  eq("langkah ulang tidak menimpa", I.terapkanLangkah(a.titik, 0, "tiba", "lain").sama, true);
  eq("titik/langkah tak dikenal", [!!I.terapkanLangkah(t0, 5, "tiba", "w").galat, !!I.terapkanLangkah(t0, 0, "x", "w").galat], [true, true]);
  // indeks titik = daftar P/D (klien menyaring); entri lain dilewati
  const camp = [{ t: "X", nama: "lain" }, { t: "P", nama: "G" }, null, { t: "D", nama: "T" }], ix = I.terapkanLangkah(camp, 1, "tiba", "w");
  eq("indeks langkah memakai daftar P/D: 1 = titik D, entri X/null tak tersentuh", [ix.titik[3].langkah.tiba, ix.titik[0], ix.titik[1].langkah, I.terapkanLangkah(camp, 2, "tiba", "w").galat], ["w", { t: "X", nama: "lain" }, undefined, "Titik tidak ditemukan."]);
  // dokumentasi
  eq("periksaDok: jumlah dan kemasan wajib; kemasan dari daftar", [!!I.periksaDok({ qty: 0, kemasan: "Dus" }).galat, !!I.periksaDok({ qty: 5, kemasan: "Peti" }).galat, I.periksaDok({ qty: "12", kemasan: "Palet", seal: "S1" }).meta, I.periksaDok({ jenis: "tambahan" }).meta], [true, true, { jenis: "sj", qty: 12, kemasan: "Palet", seal: "S1" }, { jenis: "tambahan" }]);
  const dm = { jenis: "sj", qty: 3, kemasan: "Dus", seal: "SG9" }, mulai0 = [{ t: "X" }, { t: "P", langkah: { tiba: "a", mulai: "b" } }, { t: "D", langkah: { tiba: "a" } }];
  const d1 = I.terapkanDok(mulai0, 0, dm, { path: "f1", w: 1 }), d2 = I.terapkanDok(d1.titik, 0, dm, { path: "f2", w: 2 }), d3 = I.terapkanDok(d2.titik, 0, { jenis: "tambahan" }, { path: "f3", w: 3 });
  eq("dok: simpan di titik P/D yang benar; surat jalan baru menggantikan lama; tambahan ditambah", [d1.titik[1].dok.qty, d1.titik[1].dok.seal, d2.titik[1].dok.foto.map((f) => f.path), d3.titik[1].dok.foto.map((f) => f.jenis), d1.titik[0].dok], [3, "SG9", ["f2"], ["sj", "tambahan"], undefined]);
  eq("dok: belum mulai ditolak; sudah selesai ditolak; segel hanya muat", [!!I.terapkanDok(mulai0, 1, dm, { path: "x" }).galat, !!I.terapkanDok([{ t: "P", langkah: { mulai: "b", selesai: "c" } }], 0, dm, { path: "x" }).galat, I.terapkanDok([{ t: "D", langkah: { mulai: "b" } }], 0, dm, { path: "x" }).titik[0].dok.seal], [true, true, undefined]);
  eq("dok: maksimal 10 foto", !!I.terapkanDok([{ t: "P", langkah: { mulai: "b" }, dok: { foto: Array.from({ length: 10 }, () => ({ jenis: "tambahan" })) } }], 0, { jenis: "tambahan" }, { path: "x" }).galat, true);
  eq("termin diminta: hanya yang setelah POD dan belum dibayar", [I.terminDiminta([{ ke: 1, saat: "awal" }, { ke: 2, saat: "pod" }]), I.terminDiminta([{ ke: 1, saat: "awal" }]), I.terminDiminta([{ ke: 2, saat: "pod", bayar: 1 }])], [[{ ke: 1, saat: "awal" }, { ke: 2, saat: "pod", status: "diminta" }], null, null]);
  eq("nomorWa", [I.nomorWa("0812-3456-7890"), I.nomorWa("+62 812 3456 7890"), I.nomorWa("123"), I.nomorWa(null)], ["6281234567890", "6281234567890", "", ""]);
  // rate
  const ds = (r, s = {}) => ({ status: "berjalan", rinci: { rate: r, ...s } });
  eq("perluRate: baru, berubah, sudah berstatus, kosong, batal", [I.perluRate(null, ds(5)), I.perluRate(ds(5), ds(6)), I.perluRate(ds(5), ds(5)), I.perluRate(null, ds(5, { rateStatus: "tunggu" })), I.perluRate(null, ds(0)), I.perluRate(null, { ...ds(5), status: "batal" })], [true, true, false, false, false, false]);
  eq("putusan rate", [I.putusanRate(false, 700000), I.putusanRate(true, null)], [{ rateStatus: "tunggu", rateTarifMR: 700000 }, { rateStatus: "disetujui", rateTarifMR: null }]);

  // batas laju: IP + token (+ unggah), jendela 10 menit
  const sim = {}, dbb = { doc: (k) => k, runTransaction: async (fn) => fn({ get: async (k) => ({ exists: k in sim, data: () => sim[k] }), set: (k, v) => { sim[k] = v; } }) };
  const kunci = I.daftarBatas((s) => `h${s}`, "TOK", "9.9.9.9", true);
  eq("daftar batas: ip, token, unggah", kunci.map((x) => x[0].split("_")[0]), ["djip", "djtk", "djup"]);
  const lolos = []; for (let i = 0; i < I.BATAS.unggah + 1; i++) lolos.push(await galat(() => hitungBatas(dbb, "djup_x", I.BATAS.unggah, 1000 + i)));
  eq("unggah ke-21 ditolak, sebelumnya lolos", [lolos.slice(0, 20).every((x) => x === "ok"), lolos[20]], [true, "resource-exhausted"]);

  // djNomor
  toko.set("dj_kelompok/kt", KEL); toko.set("pengguna/uStaf", { status: "aktif", kelompokDJ: "kt" }); toko.set("pengguna/uLain", { status: "aktif", kelompokDJ: "lain" });
  const n1 = await T.djNomor(req("uStaf", { kelompokId: "kt", jenis: "DIS" })), n2 = await T.djNomor(req("uStaf", { kelompokId: "kt", jenis: "DIS" })), b1 = await T.djNomor(req("uStaf", { kelompokId: "kt", jenis: "BA" }));
  const yymm = I.yymmWib(Date.now());
  eq("djNomor urut per jenis", [n1.nomor, n2.nomor, b1.nomor], [`ISL-DIS-${yymm}-0001`, `ISL-DIS-${yymm}-0002`, `ISL-BA-${yymm}-0001`]);
  eq("djNomor: bukan anggota, tanpa login, jenis salah", [await galat(() => T.djNomor(req("uLain", { kelompokId: "kt", jenis: "DIS" }))), await galat(() => T.djNomor(req(null, { kelompokId: "kt", jenis: "DIS" }))), await galat(() => T.djNomor(req("uStaf", { kelompokId: "kt", jenis: "XYZ" })))], ["permission-denied", "unauthenticated", "invalid-argument"]);

  // djTautan
  toko.set("dj_job/j1", JOB()); toko.set("pengguna/uAdmin", { status: "aktif", kelompokDJ: "kt", telepon: "0812-3456-7890" });
  eq("djTautan: staf (Ops) tidak boleh cabut/perpanjang", [await galat(() => T.djTautan(req("uStaf", { jobId: "j1", aksi: "cabut", jenis: "driver" }))), await galat(() => T.djTautan(req("uStaf", { jobId: "j1", aksi: "perpanjang", jenis: "driver" })))], ["permission-denied", "permission-denied"]);
  const b = await T.djTautan(req("uAdmin", { jobId: "j1", aksi: "buat", jenis: "driver" })), tdoc = toko.get(`dj_tautan/${b.token}`);
  eq("buat: dokumen tautan + ringkas di job", [tdoc.jenis, tdoc.jobId, tdoc.kelompokId, tdoc.aktif, tdoc.berlakuSampai, toko.get("dj_job/j1").rinci.tautanDriver.token === b.token], ["driver", "j1", "kt", true, I.berlakuAwal(JOB(), tdoc.dibuat), true]); // jam nyata: batas SLA tetap bisa sudah lewat
  eq("buat lagi (masih aktif) memakai token yang sama", (await T.djTautan(req("uKepala", { jobId: "j1", aksi: "buat", jenis: "driver" }))).token, b.token);
  const p0 = tdoc.berlakuSampai, pp = await T.djTautan(req("uAdmin", { jobId: "j1", aksi: "perpanjang", jenis: "driver" }));
  eq("perpanjang +1 hari", pp.berlakuSampai, p0 + HARI);
  toko.set("pengguna/uSis", { status: "aktif", peran: "admin" }); toko.set("pengguna/uSisNon", { status: "nonaktif", peran: "admin" });
  eq("djTautan: admin sistem boleh; admin nonaktif ditolak", [(await T.djTautan(req("uSis", { jobId: "j1", aksi: "buat", jenis: "driver" }))).token === b.token, await galat(() => T.djTautan(req("uSisNon", { jobId: "j1", aksi: "buat", jenis: "driver" })))], [true, "permission-denied"]);
  const pa = await T.djTautan(req("uAdmin", { jobId: "j1", aksi: "buat", jenis: "pantau" })); eq("tautan pantau terpisah, tanpa tarif", [pa.token !== b.token, JSON.stringify(toko.get(`dj_tautan/${pa.token}`).snapshot).includes("900000")], [true, false]);
  eq("pantau: masa aktif panjang (30 hari) dan kontakAdmin dari profil admin kelompok", [toko.get(`dj_tautan/${pa.token}`).berlakuSampai > Date.now() + 29 * HARI, toko.get(`dj_tautan/${pa.token}`).snapshot.kontakAdmin], [true, "6281234567890"]);
  toko.set("dj_kelompok/kx", { profil: "tracking", kepala: ["uKosong"], adminKel: [] }); toko.set("pengguna/uKosong", { status: "aktif", kelompokDJ: "kx" }); toko.set("dj_job/jx", { ...JOB(), kelompokId: "kx" });
  const px = await T.djTautan(req("uSis", { jobId: "jx", aksi: "buat", jenis: "pantau" }));
  eq("pantau tanpa nomor admin: kontakAdmin kosong", toko.get(`dj_tautan/${px.token}`).snapshot.kontakAdmin, "");

  // djDriver
  const D = (data, ip) => T.djDriver(req(null, { token: b.token, ...data }, { ip }));
  const l = await D({ aksi: "lihat" });
  eq("lihat: snapshot driver dan dibuka tercatat", [l.snapshot.titik.length, typeof toko.get("dj_job/j1").rinci.tautanDriver.dibuka], [2, "number"]);
  eq("token salah ditolak dengan alasan", [(await D({ aksi: "lihat", token: "x".repeat(40) }).catch((e) => e.details)).alasan], ["tidak-ada"]);
  eq("langkah tiba + posisi", (await D({ aksi: "langkah", titik: 0, langkah: "tiba", lat: -6.2, lng: 106.8 })).snapshot.titik[0].tiba !== null, true);
  eq("posisi ikut tersimpan dari langkah", toko.get("dj_job/j1").rinci.posisi.lat, -6.2);
  eq("langkah di luar urutan ditolak", await galat(() => D({ aksi: "langkah", titik: 0, langkah: "selesai" })), "failed-precondition");
  eq("posisi <5 menit sejak terakhir dilewati (tidak dicatat)", (await D({ aksi: "posisi", lat: -6.3, lng: 106.9 })).dicatat, false);
  const lamaPos = toko.get("dj_job/j1"); lamaPos.rinci.posisi.w = Date.now() - 6 * 60000; toko.set("dj_job/j1", lamaPos);
  eq("posisi ≥5 menit dicatat", [(await D({ aksi: "posisi", lat: -6.3, lng: 106.9 })).dicatat, toko.get("dj_job/j1").rinci.posisi.lat], [true, -6.3]);
  eq("foto buruk ditolak, foto sah tersimpan di Storage", [await galat(() => D({ aksi: "foto", mime: "image/gif", data: jpg })), (await D({ aksi: "foto", mime: "image/jpeg", data: jpg, titik: 0 })).ok, /^dailyjob\/kt\/driver\/j1\/\d+_[0-9a-f]{8}\.jpg$/.test(simpanFile[0].p)], ["invalid-argument", true, true]);
  eq("POD: ekspedisi tanpa resi ditolak; antar sah", [await galat(() => D({ aksi: "pod", cara: "ekspedisi", ekspedisi: "JNE", mime: "image/png", data: png })), (await D({ aksi: "pod", cara: "antar", mime: "image/png", data: png })).ok, toko.get("dj_job/j1").rinci.podKirim.cara, toko.get("dj_job/j1").rinci.podFoto.length], ["invalid-argument", true, "antar", 1]);
  eq("kendala: teks wajib; tersimpan di subkoleksi", [await galat(() => D({ aksi: "kendala", teks: "a" })), (await D({ aksi: "kendala", teks: "Ban pecah" })).ok, [...toko.entries()].some(([k, v]) => k.startsWith("dj_job/j1/kendala/") && v.teks === "Ban pecah" && v.status === "buka")], ["invalid-argument", true, true]);
  const rj = toko.get("dj_job/j1").rinci, podAsal = rj.podFoto; rj.podFoto = Array.from({ length: 20 }, () => ({ path: "x" }));
  eq("POD: batas 20 foto", await galat(() => D({ aksi: "pod", cara: "antar", mime: "image/png", data: png })), "resource-exhausted"); rj.podFoto = podAsal;
  Array.from({ length: 99 }, (_, n) => toko.set(`dj_job/j1/kendala/x${n}`, { teks: "x" }));
  eq("kendala: batas 100 per job", await galat(() => D({ aksi: "kendala", teks: "Satu lagi" })), "resource-exhausted");
  [...toko.keys()].filter((k) => k.startsWith("dj_job/j1/kendala/x")).forEach((k) => toko.delete(k));
  // dokumentasi, selesai muat, SLA zona, lokasi live
  eq("selesai sebelum mulai ditolak", await galat(() => D({ aksi: "langkah", titik: 0, langkah: "selesai" })), "failed-precondition");
  await D({ aksi: "langkah", titik: 0, langkah: "mulai" });
  eq("selesai tanpa dokumentasi ditolak", await galat(() => D({ aksi: "langkah", titik: 0, langkah: "selesai" })), "failed-precondition");
  eq("dok: jumlah kosong / kemasan salah / foto buruk / titik belum mulai", [await galat(() => D({ aksi: "dok", titik: 0, qty: 0, kemasan: "Dus", mime: "image/jpeg", data: jpg })), await galat(() => D({ aksi: "dok", titik: 0, qty: 3, kemasan: "Peti", mime: "image/jpeg", data: jpg })), await galat(() => D({ aksi: "dok", titik: 0, qty: 3, kemasan: "Dus", mime: "image/gif", data: jpg })), await galat(() => D({ aksi: "dok", titik: 1, qty: 3, kemasan: "Dus", mime: "image/jpeg", data: jpg }))], ["invalid-argument", "invalid-argument", "invalid-argument", "failed-precondition"]);
  const dk = await D({ aksi: "dok", titik: 0, qty: "12", kemasan: "Karton", seal: "SG123", mime: "image/jpeg", data: jpg }), t0j = toko.get("dj_job/j1").rinci.titik[0].dok;
  eq("dok tersimpan di titik[0].dok + ringkasan di snapshot", [t0j.qty, t0j.kemasan, t0j.seal, t0j.foto[0].jenis, /^dailyjob\/kt\/driver\/j1\//.test(t0j.foto[0].path), dk.snapshot.titik[0].dok, dk.snapshot.titik[0].nFoto], [12, "Karton", "SG123", "sj", true, { qty: 12, kemasan: "Karton", seal: "SG123", sj: true, nFoto: 1 }, 2]);
  await D({ aksi: "dok", titik: 0, jenis: "tambahan", mime: "image/jpeg", data: jpg });
  eq("foto tambahan menambah foto, surat jalan tetap satu", toko.get("dj_job/j1").rinci.titik[0].dok.foto.map((f) => f.jenis), ["sj", "tambahan"]);
  const selM = await D({ aksi: "langkah", titik: 0, langkah: "selesai", lat: -6.2, lng: 106.8 }), r1 = toko.get("dj_job/j1").rinci, tdr = toko.get(`dj_tautan/${b.token}`);
  eq("muat terakhir selesai: rinci.sla dihitung, tautan driver berlaku tepat sampai batas", [/^\d{4}-\d\d-\d\dT23:59:00\+07:00$/.test(r1.sla.batas), r1.sla.zona, r1.sla.hari, tdr.berlakuSampai === Date.parse(r1.sla.batas), r1.tautanDriver.berlakuSampai === tdr.berlakuSampai, selM.berlakuSampai === tdr.berlakuSampai, tdr.berlakuSampai > Date.now()], [true, "jabodetabek", 1, true, true, true, true]);
  eq("bongkar: selesai juga butuh surat jalan tertanda penerima", [(await D({ aksi: "langkah", titik: 1, langkah: "tiba" })).ok, (await D({ aksi: "langkah", titik: 1, langkah: "mulai" })).ok, await galat(() => D({ aksi: "langkah", titik: 1, langkah: "selesai" }))], [true, true, "failed-precondition"]);
  eq("live: tautan sah tersimpan; host/skema lain ditolak", [(await D({ aksi: "live", url: "https://maps.app.goo.gl/AbC123" })).snapshot.live, toko.get("dj_job/j1").rinci.liveMaps.url, toko.get("dj_job/j1").rinci.liveMaps.w > 0, await galat(() => D({ aksi: "live", url: "https://evil.com/x" })), await galat(() => D({ aksi: "live", url: "http://maps.app.goo.gl/x" })), await galat(() => D({ aksi: "live", url: "" }))], [true, "https://maps.app.goo.gl/AbC123", true, "invalid-argument", "invalid-argument", "invalid-argument"]);
  const sn = (await D({ aksi: "lihat" })).snapshot;
  eq("snapshot driver: POD terkirim, live, jumlah foto per titik (ganti HP tetap benar)", [sn.pod, sn.live, sn.titik[0].nFoto], [true, true, 3]);
  eq("snapshot driver tetap tanpa tarif/vendor/skema", ["900000", "800000", "Rahasia", "hybrid"].filter((x) => JSON.stringify(sn).includes(x)), []);
  // POD vendor Hybrid: minta pelunasan (bawaan aktif)
  const hyb = (id, ekstra) => { toko.set(`dj_job/${id}`, { ...JOB(), rinci: { ...JOB().rinci, bayar: "cash", termin: [{ ke: 1, saat: "awal" }, { ke: 2, saat: "pod" }], ...ekstra } }); return T.djTautan(req("uAdmin", { jobId: id, aksi: "buat", jenis: "driver" })); };
  const h1 = await hyb("jh1"), h2 = await hyb("jh2"), h3 = await hyb("jh3", { skema: { jenis: "pod" } }), lihatH = async (t) => (await T.djDriver(req(null, { token: t.token, aksi: "lihat" }))).snapshot;
  eq("snapshot: opsi lunas hanya untuk Hybrid", [(await lihatH(h1)).podLunas, (await lihatH(h3)).podLunas], [true, false]);
  const podH = (t, x = {}) => T.djDriver(req(null, { token: t.token, aksi: "pod", cara: "antar", mime: "image/png", data: png, ...x }));
  await podH(h1); await podH(h2, { mintaLunas: false }); await podH(h3);
  const rj1 = toko.get("dj_job/jh1").rinci, rj2 = toko.get("dj_job/jh2").rinci, rj3 = toko.get("dj_job/jh3").rinci;
  eq("POD Hybrid: minta pelunasan bawaan aktif, termin pelunasan 'diminta'", [rj1.podKirim.mintaLunas, rj1.termin[1].status, rj1.termin[0].status], [true, "diminta", undefined]);
  eq("POD Hybrid tanpa centang / bukan Hybrid: tidak diminta", [rj2.podKirim.mintaLunas, rj2.termin[1].status, rj3.podKirim.mintaLunas, toko.get("dj_job/j1").rinci.podKirim.mintaLunas], [false, undefined, false, false]);
  eq("aksi tak dikenal", await galat(() => D({ aksi: "hapus" })), "invalid-argument");
  eq("token pantau tidak bisa dipakai di djDriver", await galat(() => T.djDriver(req(null, { token: pa.token, aksi: "lihat" }))), "permission-denied");
  const pt = await T.djPantau(req(null, { token: pa.token }));
  eq("djPantau: snapshot + posisi terakhir (tautan Maps)", [pt.snapshot.driver, pt.posisi.maps], ["Budi", "https://www.google.com/maps?q=-6.2,106.8"]);
  eq("djPantau menolak token driver", await galat(() => T.djPantau(req(null, { token: b.token }))), "permission-denied");
  await T.djTautan(req("uAdmin", { jobId: "j1", aksi: "cabut", jenis: "driver" }));
  eq("tautan dicabut tidak bisa dipakai", (await D({ aksi: "lihat" }).catch((e) => e.details)).alasan, "dicabut");
  const kd = toko.get(`dj_tautan/${b.token}`); kd.aktif = true; kd.berlakuSampai = Date.now() - 1; toko.set(`dj_tautan/${b.token}`, kd);
  eq("tautan lewat masa berlaku ditolak", (await D({ aksi: "lihat" }).catch((e) => e.details)).alasan, "kedaluwarsa");
  const lim = []; for (let i = 0; i < 305; i++) lim.push(await galat(() => T.djDriver(req(null, { token: String(i).padStart(40, "y"), aksi: "lihat" }, { ip: "7.7.7.7" }))));
  eq("batas laju per IP: setelah 300 permintaan ditolak", [lim[299], lim[300]], ["permission-denied", "resource-exhausted"]);

  const lt = []; for (let i = 0; i < 122; i++) lt.push(await galat(() => T.djDriver(req(null, { token: "z".repeat(40), aksi: "lihat" }, { ip: `8.8.${i}.1` }))));
  eq("batas laju per token: setelah 120 permintaan ditolak (IP berbeda)", [lt[119], lt[120]], ["permission-denied", "resource-exhausted"]);

  // pemicu: snapshot ikut berubah, rate, tanpa loop
  toko.clear(); toko.set("dj_kelompok/kt", KEL); toko.set("dj_job/j2", JOB());
  toko.set("dj_tautan/aktif", { jenis: "driver", jobId: "j2", aktif: true, snapshot: I.snapshotDriver(JOB()) }); toko.set("dj_tautan/mati", { jenis: "driver", jobId: "j2", aktif: false, snapshot: {} }); toko.set("dj_tautan/pnt", { jenis: "pantau", jobId: "j2", aktif: true, snapshot: I.snapshotPantau(JOB()) });
  const ubah = JOB(); ubah.rinci.driver = "Andi"; await K.segarkanTautan(db, "j2", JOB(), ubah);
  eq("snapshot tautan aktif diperbarui, yang mati tidak", [toko.get("dj_tautan/aktif").snapshot.driver, toko.get("dj_tautan/mati").snapshot, toko.get("dj_tautan/pnt").snapshot.driver], ["Andi", {}, "Andi"]);
  const kn = I.snapshotPantau(JOB(), "62811111111"); toko.set("dj_tautan/pnt", { jenis: "pantau", jobId: "j2", aktif: true, berlakuSampai: Date.now() + 29 * HARI, snapshot: kn });
  const ubah2 = JOB(); ubah2.rinci.plat = "D 1 X"; await K.segarkanTautan(db, "j2", JOB(), ubah2);
  eq("pantau: snapshot diperbarui, kontakAdmin dipertahankan", [toko.get("dj_tautan/pnt").snapshot.plat, toko.get("dj_tautan/pnt").snapshot.kontakAdmin], ["D 1 X", "62811111111"]);
  const kirim = JOB(); kirim.rinci.titik = kirim.rinci.titik.map((x) => ({ ...x, langkah: { selesai: "2026-12-05T10:00" }, selesai: "2026-12-05T10:00" })); toko.set("dj_job/j2", JOB()); await K.segarkanTautan(db, "j2", JOB(), kirim);
  const pn = toko.get("dj_tautan/pnt"), sisaP = pn.berlakuSampai - Date.now();
  eq("Terkirim: pantau berlaku sampai terkirim + 1 hari; driver tidak diubah", [sisaP > HARI - 5000 && sisaP <= HARI, toko.get("dj_job/j2").rinci.pantau.berlakuSampai === pn.berlakuSampai, toko.get("dj_tautan/aktif").berlakuSampai], [true, true, undefined]);
  const sebelum = JOB(); delete sebelum.rinci.rate; const sesudah = JOB(); delete sesudah.rinci.rateTarifMR;
  toko.set("dj_job/j2", sesudah); await K.prosesRate(db, "j2", sebelum, sesudah);
  eq("rate baru dari staf: tunggu, rateTarifMR kosong (tanpa Master Rate)", [toko.get("dj_job/j2").rinci.rateStatus, toko.get("dj_job/j2").rinci.rateTarifMR], ["tunggu", null]);
  const lagi = toko.get("dj_job/j2"); eq("rate sudah berstatus: tidak diproses lagi (tanpa loop)", I.perluRate(sebelum, lagi), false);
  const kepala = JOB(); kepala.dibuatOleh = "uKepala"; delete kepala.rinci.rateTarifMR; toko.set("dj_job/j3", kepala); await K.prosesRate(db, "j3", sebelum, kepala);
  eq("rate dari kepala langsung disetujui", toko.get("dj_job/j3").rinci.rateStatus, "disetujui");
  process.exit(gagal ? 1 : 0);
})();
