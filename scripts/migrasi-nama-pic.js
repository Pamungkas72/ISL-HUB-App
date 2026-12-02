// Satukan nama PIC ganda di Daily Job (2 Des 2026): "Nadia admin" → "Nadia"; nama/alias akun master → "Ega Mulya Pamungkas".
// Mode lihat (bawaan) hanya menghitung; TERAPKAN=1 menulis. Repo publik: log hanya mencetak jumlah per aturan, tanpa nama orang.
const admin = require("firebase-admin");
require("../functions/admin-ns"); // firebase-admin 14: pulihkan admin.firestore()
admin.initializeApp({ projectId: "system-marketing-bd-isl-2026" });
const db = admin.firestore(), TERAPKAN = process.env.TERAPKAN === "1", EMAIL_MASTER = "codcodan1@gmail.com", EGA_BARU = "Ega Mulya Pamungkas", NADIA_BARU = process.env.NADIA_BARU || "Nadiya"; // ejaan yang dipakai akun dan 28 data (keputusan pemilik 2 Des 2026)
const norm = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
(async () => {
  const peng = await db.collection("pengguna").get(), master = peng.docs.find((d) => norm(d.get("email")) === EMAIL_MASTER);
  // "ega" polos hanya dianggap master bila tidak ada akun lain bernama Ega
  const egaLain = peng.docs.some((d) => d !== master && /^ega\b/.test(norm(d.get("nama"))));
  const ATURAN = [
    ["Nadia/Nadiya admin (termasuk nadia.admin, nadiyaadmin) → " + NADIA_BARU, (n) => /^nadiy?aadmin$/.test(n.replace(/[^a-z]/g, "")), NADIA_BARU],
    ["ejaan Ega lengkap → " + EGA_BARU, (n) => ["ega mulia", "ega mulya", "ega mulia pamungkas"].includes(n), EGA_BARU],
    ["nama/alias akun master → " + EGA_BARU, (n) => !!master && [norm(master.get("nama")), norm(EMAIL_MASTER.split("@")[0]), EMAIL_MASTER, "master", "akun master", "admin master"].includes(n) && n !== norm(EGA_BARU), EGA_BARU],
    ["\"Ega\" polos → " + EGA_BARU, (n) => n === "ega" && !egaLain, EGA_BARU],
  ];
  let variasiNadia = 0; const polos = { nadia: 0, nadiya: 0 }; // nilai lain yang memuat "nadia" tapi tidak diubah (dihitung saja, tanpa mencetak isinya)
  const jumlah = new Map(ATURAN.map((a) => [a[0], 0])), tulis = [];
  const baru = (v) => { const n = norm(v); if (!n) return null; const a = ATURAN.find((x) => x[1](n)); if (n === "nadia" || n === "nadiya") polos[n]++; else if (!a && /nadiy?a/.test(n)) variasiNadia++; if (!a || v === a[2]) return null; jumlah.set(a[0], jumlah.get(a[0]) + 1); return a[2]; };
  // akun: hanya akun master dan akun bernama "Nadia admin"
  for (const d of peng.docs) { const v = d.get("nama"), b = d === master ? (v !== EGA_BARU ? EGA_BARU : null) : /^nadiy?aadmin$/.test(norm(v).replace(/[^a-z]/g, "")) ? NADIA_BARU : null; if (b) { if (d !== master) baru(v); tulis.push([d.ref, { nama: b }]); } }
  let nPic = 0, nOleh = 0;
  for (const kol of ["dj_job", "dj_kegiatan"]) {
    for (const d of (await db.collection(kol).get()).docs) {
      const up = {}, b = baru(d.get("pic")); if (b) { up.pic = b; nPic++; }
      const bn = baru(d.get("dibuatNama")); if (bn) { up.dibuatNama = bn; nOleh++; } // nama pembuat job, juga tampil di job selesai
      const r = d.get("review"), rb = r && baru(r.oleh); if (rb) { up["review.oleh"] = rb; nOleh++; }
      const c = d.get("catatan"); if (Array.isArray(c)) { const c2 = c.map((x) => { const xb = x && baru(x.oleh); if (xb) nOleh++; return xb ? { ...x, oleh: xb } : x; }); if (c2.some((x, i) => x !== c[i])) up.catatan = c2; }
      if (Object.keys(up).length) tulis.push([d.ref, up]);
    }
  }
  for (const d of (await db.collectionGroup("aktivitas").get().catch(() => ({ docs: [] }))).docs) { if (!d.ref.path.startsWith("dj_job/")) continue; const b = baru(d.get("oleh")); if (b) { tulis.push([d.ref, { oleh: b }]); nOleh++; } }
  console.log(`Mode: ${TERAPKAN ? "TERAPKAN" : "LIHAT (tanpa menulis)"} · akun master ${master ? "ditemukan" : "TIDAK ditemukan"} · akun lain bernama Ega: ${egaLain ? "ADA (aturan \"Ega\" polos dilewati)" : "tidak ada"}`);
  console.log("Jumlah nilai yang diganti per aturan:"); jumlah.forEach((n, k) => console.log(`  ${n}× ${k}`));
  console.log(`Ejaan polos saat ini: "Nadia" ${polos.nadia}×, "Nadiya" ${polos.nadiya}× · varian Nadia/Nadiya lain (tidak diubah): ${variasiNadia}`);
  console.log(`Rincian: PIC ${nPic}, pembuat/penulis review/catatan/aktivitas ${nOleh}, nama akun ${tulis.filter(([r]) => r.path.startsWith("pengguna/")).length}.`);
  if (TERAPKAN) { for (let i = 0; i < tulis.length; i += 400) { const b = db.batch(); tulis.slice(i, i + 400).forEach(([ref, up]) => b.update(ref, up)); await b.commit(); } console.log(`Ditulis: ${tulis.length} dokumen.`); }
  else console.log(`Total dokumen yang akan diubah: ${tulis.length}.`);
})().catch((e) => { console.error("Gagal:", e.message); process.exit(1); });
