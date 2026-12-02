// Tulis ulang nama lama -> baru pada data Daily Job yang hanya menyimpan NAMA (tanpa uid). db disuntikkan agar bisa diuji dengan tiruan.
const BATAS = 400; // di bawah batas 500 operasi per batch
const rapi = (v) => String(v == null ? "" : v).trim();
const gantiOleh = (a, dari, ke) => (Array.isArray(a) && a.some((x) => x && rapi(x.oleh) === dari) ? a.map((x) => (x && rapi(x.oleh) === dari ? { ...x, oleh: ke } : x)) : null);

/** Perubahan satu dokumen dj_job (objek field) atau null bila tidak ada yang perlu diganti. */
function ubahanJob(d, dari, ke, uid) {
  const u = {};
  if (rapi(d.pic) === dari) u.pic = ke;
  if (d.dibuatOleh === uid && d.dibuatNama !== ke) u.dibuatNama = ke;
  if (d.review && rapi(d.review.oleh) === dari) u.review = { ...d.review, oleh: ke };
  const f = gantiOleh(d.file, dari, ke), c = gantiOleh(d.catatan, dari, ke);
  if (f) u.file = f; if (c) u.catatan = c;
  return Object.keys(u).length ? u : null;
}
/** Ganti nama pada satu dokumen koleksi non-job menurut jenisnya; null bila tidak ada yang berubah. */
const UBAH = {
  dj_bagikan: (d, dari, ke) => (d.snapshot && rapi(d.snapshot.pic) === dari ? { snapshot: { ...d.snapshot, pic: ke } } : null),
  dj_armada: (d, dari, ke) => { const r = gantiOleh(d.riwayat, dari, ke); return r ? { riwayat: r } : null; },
  dj_kegiatan: (d, dari, ke) => { const u = {}; if (rapi(d.oleh) === dari) u.oleh = ke; if (rapi(d.pic) === dari) u.pic = ke; return Object.keys(u).length ? u : null; },
  dj_vendor_rek: (d, dari, ke) => (rapi(d.oleh) === dari ? { oleh: ke } : null),
};

/** Tulis ulang A -> B dalam lingkup akun uid (kelompok DJ-nya, atau job buatannya). Mengembalikan { jumlah, lewat? }. */
async function tulisUlangNama(db, { uid, dari, ke, kelompok }) {
  dari = rapi(dari); ke = rapi(ke);
  if (!dari || !ke || dari === ke) return { jumlah: 0, lewat: "nama sama atau kosong" };
  // nama lama dipakai akun aktif lain di kelompok yang sama: tidak aman diganti (bisa salah orang)
  const kembar = (await db.collection("pengguna").where("nama", "==", dari).get()).docs.filter((x) => x.id !== uid && x.get("status") === "aktif" && (!kelompok || x.get("kelompokDJ") === kelompok));
  if (kembar.length) { console.warn(`ganti_nama dilewati: "${dari}" juga dipakai akun aktif lain (${kembar.map((x) => x.id).join(",")}).`); return { jumlah: 0, lewat: "nama lama dipakai akun lain" }; }
  const ubah = new Map(); // path -> { ref, data }
  const kumpul = async (kol, filter, fn) => (await db.collection(kol).where(...filter).get()).docs.forEach((s) => { const u = fn(s.data()); if (u) ubah.set(s.ref.path, { ref: s.ref, data: { ...(ubah.get(s.ref.path) || { data: {} }).data, ...u } }); });
  const jt = (d) => ubahanJob(d, dari, ke, uid);
  if (kelompok) await kumpul("dj_job", ["kelompokId", "==", kelompok], jt);
  else { await kumpul("dj_job", ["pic", "==", dari], jt); await kumpul("dj_kegiatan", ["pic", "==", dari], (d) => UBAH.dj_kegiatan(d, dari, ke)); } // akun tanpa kelompok (master/admin): job & kegiatan mana pun yang PIC-nya nama lama (aman: nama kembar sudah dicek di atas)
  await kumpul("dj_job", ["dibuatOleh", "==", uid], jt);
  await kumpul("dj_kategori_ajuan", ["oleh", "==", uid], (d) => (d.olehNama !== ke ? { olehNama: ke } : null));
  if (kelompok) for (const kol of Object.keys(UBAH)) await kumpul(kol, ["kelompokId", "==", kelompok], (d) => UBAH[kol](d, dari, ke));
  // aktivitas job (subkoleksi) yang ditulis akun ini: penulisnya ikut nama baru
  const jobs = new Set([...ubah.keys()].filter((p) => p.startsWith("dj_job/")));
  if (kelompok) (await db.collection("dj_job").where("kelompokId", "==", kelompok).get()).docs.forEach((s) => jobs.add(s.ref.path));
  for (const p of jobs) (await db.collection(p + "/aktivitas").where("uid", "==", uid).get()).docs.forEach((s) => { if (rapi(s.data().oleh) !== ke) ubah.set(s.ref.path, { ref: s.ref, data: { oleh: ke } }); });
  const semua = [...ubah.values()];
  for (let i = 0; i < semua.length; i += BATAS) { const b = db.batch(); semua.slice(i, i + BATAS).forEach((x) => b.update(x.ref, x.data)); await b.commit(); }
  return { jumlah: semua.length };
}
module.exports = { tulisUlangNama, ubahanJob, UBAH };
