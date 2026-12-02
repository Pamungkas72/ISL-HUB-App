// Jalankan: node tests/unit/nama-akun-tulis.test.js (Firestore tiruan di memori; tanpa jaringan)
const { tulisUlangNama } = require("../../functions/nama-akun-tulis.js");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : JSON.stringify(a) + " != " + JSON.stringify(b)); };

function tiruan(data) { // data: { koleksi: { id: {...} } }
  const ref = (k, id) => ({ path: `${k}/${id}` });
  return { data, commits: [], collection: (k) => ({ where: (f, op, v) => ({ get: async () => ({ docs: Object.entries(data[k] || {}).filter(([, d]) => d[f] === v).map(([id, d]) => ({ id, ref: ref(k, id), data: () => d, get: (x) => d[x] })) }) }) }),
    batch() { const ops = []; return { update: (r, d) => ops.push([r, d]), commit: async () => { this.commits.push(ops.length); ops.forEach(([r, d]) => { const i = r.path.lastIndexOf("/"), k = r.path.slice(0, i), id = r.path.slice(i + 1); Object.assign(data[k][id], d); }); } }; } };
}
const dasar = () => ({
  pengguna: { u1: { nama: "Budi", status: "aktif", kelompokDJ: "k1" }, u2: { nama: "Sari", status: "aktif", kelompokDJ: "k1" } },
  dj_job: {
    a: { kelompokId: "k1", pic: "Budi", dibuatOleh: "u1", dibuatNama: "Budi", review: { nilai: "setuju", oleh: "Budi" }, file: [{ nama: "f", oleh: "Budi" }, { nama: "g", oleh: "Sari" }], catatan: [{ teks: "x", oleh: "Budi" }] },
    b: { kelompokId: "k1", pic: "Sari", dibuatOleh: "u2", dibuatNama: "Sari" },
    c: { kelompokId: "k2", pic: "Budi", dibuatOleh: "u1", dibuatNama: "Budi" }, // kelompok lain, tetapi dibuat akun ini
    d: { kelompokId: "k2", pic: "Budi", dibuatOleh: "u9" }, // kelompok lain, bukan buatannya: tidak disentuh
  },
  dj_bagikan: { t1: { kelompokId: "k1", snapshot: { pic: "Budi", judul: "J" } } },
  dj_armada: { r1: { kelompokId: "k1", riwayat: [{ oleh: "Budi" }, { oleh: "Sari" }] } },
  dj_kegiatan: { g1: { kelompokId: "k1", oleh: "Budi", pic: "Budi" } },
  "dj_job/a/aktivitas": { x1: { uid: "u1", oleh: "Budi" }, x2: { uid: "u2", oleh: "Sari" } }, dj_vendor_rek: { v1: { kelompokId: "k1", oleh: "Budi" } },
  dj_kategori_ajuan: { j1: { oleh: "u1", olehNama: "Budi" } },
});
(async () => {
  let db = tiruan(dasar()); db.data.pengguna.u1.nama = "Budi Baru"; // pemicu berjalan setelah nama berubah
  let r = await tulisUlangNama(db, { uid: "u1", dari: "Budi", ke: "Budi Baru", kelompok: "k1" }), d = db.data;
  eq("job di kelompok: pic, review, file, catatan diganti", [d.dj_job.a.pic, d.dj_job.a.review.oleh, d.dj_job.a.file.map((x) => x.oleh), d.dj_job.a.catatan[0].oleh], ["Budi Baru", "Budi Baru", ["Budi Baru", "Sari"], "Budi Baru"]);
  eq("dibuatNama ikut", [d.dj_job.a.dibuatNama, d.dj_job.c.dibuatNama], ["Budi Baru", "Budi Baru"]);
  eq("job orang lain tidak disentuh", [d.dj_job.b.pic, d.dj_job.d.pic], ["Sari", "Budi"]);
  eq("job kelompok lain buatannya: pic diganti", d.dj_job.c.pic, "Budi Baru");
  eq("bagikan, armada, kegiatan, rekening, ajuan", [d.dj_bagikan.t1.snapshot, d.dj_armada.r1.riwayat.map((x) => x.oleh), d.dj_kegiatan.g1.oleh, d.dj_vendor_rek.v1.oleh, d.dj_kategori_ajuan.j1.olehNama], [{ pic: "Budi Baru", judul: "J" }, ["Budi Baru", "Sari"], "Budi Baru", "Budi Baru", "Budi Baru"]);
  eq("jumlah dokumen (a, c, bagikan, armada, kegiatan, rekening, ajuan, aktivitas)", r.jumlah, 8);

  db = tiruan(dasar()); db.data.pengguna.u3 = { nama: "Budi", status: "aktif", kelompokDJ: "k1" }; db.data.pengguna.u1.nama = "Budi Baru";
  r = await tulisUlangNama(db, { uid: "u1", dari: "Budi", ke: "Budi Baru", kelompok: "k1" });
  eq("nama lama dipakai akun aktif lain di kelompok sama: dilewati", [r.jumlah, r.lewat, db.data.dj_job.a.pic], [0, "nama lama dipakai akun lain", "Budi"]);
  db = tiruan(dasar()); db.data.pengguna.u3 = { nama: "Budi", status: "nonaktif", kelompokDJ: "k1" };
  eq("akun kembar nonaktif tidak menghalangi", (await tulisUlangNama(db, { uid: "u1", dari: "Budi", ke: "Baru", kelompok: "k1" })).jumlah > 0, true);
  eq("nama sama atau kosong: tidak ada tulis", [(await tulisUlangNama(tiruan(dasar()), { uid: "u1", dari: "A", ke: "A" })).jumlah, (await tulisUlangNama(tiruan(dasar()), { uid: "u1", dari: "", ke: "B" })).jumlah], [0, 0]);

  const besar = { dj_job: {}, pengguna: {} }; for (let i = 0; i < 950; i++) besar.dj_job["j" + i] = { kelompokId: "k1", pic: "Budi" };
  db = tiruan(besar); r = await tulisUlangNama(db, { uid: "u1", dari: "Budi", ke: "Baru", kelompok: "k1" });
  eq("batch maksimal 400 operasi", [r.jumlah, db.commits], [950, [400, 400, 150]]);
  { const db2 = tiruan(dasar()), d2 = db2.data; await tulisUlangNama(db2, { uid: "u1", dari: "Budi", ke: "Budi Baru", kelompok: "k1" });
    eq("kegiatan: pic ikut diganti", d2.dj_kegiatan.g1.pic, "Budi Baru");
    eq("aktivitas job: penulis akun ini diganti, orang lain tidak", [d2["dj_job/a/aktivitas"].x1.oleh, d2["dj_job/a/aktivitas"].x2.oleh], ["Budi Baru", "Sari"]);
    const db3 = tiruan(dasar()), d3 = db3.data; d3.pengguna.m = { nama: "Budi Baru", status: "aktif" }; delete d3.pengguna.u1; // akun tanpa kelompok (master)
    await tulisUlangNama(db3, { uid: "m", dari: "Budi", ke: "Budi Baru", kelompok: null });
    eq("tanpa kelompok: job kelompok mana pun dengan PIC nama lama diganti", [d3.dj_job.a.pic, d3.dj_job.c.pic, d3.dj_job.d.pic, d3.dj_job.b.pic], ["Budi Baru", "Budi Baru", "Budi Baru", "Sari"]);
    eq("tanpa kelompok: kegiatan ikut", d3.dj_kegiatan.g1.pic, "Budi Baru"); }
  console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS"); process.exit(gagal ? 1 : 0);
})();
