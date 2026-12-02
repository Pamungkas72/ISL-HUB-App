// Satukan nama PIC ganda di Daily Job (2 Des 2026): "Nadia admin" → "Nadia"; nama/alias akun master → "Ega Mulya Pamungkas".
// Mode lihat (bawaan) hanya menghitung; TERAPKAN=1 menulis. Log publik: hanya nama yang cocok aturan/kata kunci yang dicetak.
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "system-marketing-bd-isl-2026" });
const db = admin.firestore(), TERAPKAN = process.env.TERAPKAN === "1", EMAIL_MASTER = "codcodan1@gmail.com";
const norm = (s) => String(s || "").trim().replace(/\s+/g, " ").toLowerCase();
const samar = (s) => (/[@\d]/.test(s) ? "[alias email]" : s);
(async () => {
  const peng = await db.collection("pengguna").get(), master = peng.docs.find((d) => norm(d.get("email")) === EMAIL_MASTER);
  const EGA = new Set(["ega", "ega mulia", "ega mulya", "ega mulya pamungkas", "ega mulia pamungkas", "master", "akun master", "admin master"]);
  if (master) { EGA.add(norm(master.get("nama"))); EGA.add(norm(EMAIL_MASTER.split("@")[0])); EGA.add(EMAIL_MASTER); }
  EGA.delete("");
  const baru = (v) => { const n = norm(v); if (!n) return null; if (n === "nadia admin") return "Nadia"; if (EGA.has(n) && v !== "Ega Mulya Pamungkas") return "Ega Mulya Pamungkas"; if (n === "nadia" && v !== "Nadia") return "Nadia"; return null; };
  const curiga = (v) => /ega|master|nadia|cod/i.test(v || "");
  const rekap = new Map(), lain = new Map(), tulis = [];
  const catat = (kol, v, b) => { const k = `${kol}: "${samar(v)}" → "${b}"`; rekap.set(k, (rekap.get(k) || 0) + 1); };
  // akun: nama tampil
  for (const d of peng.docs) { const v = d.get("nama"), b = baru(v) || (d.id === (master && master.id) && v !== "Ega Mulya Pamungkas" ? "Ega Mulya Pamungkas" : null); if (b) { catat("pengguna.nama", v, b); tulis.push([d.ref, { nama: b }]); } }
  for (const kol of ["dj_job", "dj_kegiatan"]) {
    const s = await db.collection(kol).get();
    for (const d of s.docs) {
      const up = {}, v = d.get("pic"), b = baru(v);
      if (b) { catat(kol + ".pic", v, b); up.pic = b; } else if (v && curiga(v)) lain.set(`${kol}.pic "${samar(v)}"`, (lain.get(`${kol}.pic "${samar(v)}"`) || 0) + 1);
      const r = d.get("review"); if (r && baru(r.oleh)) { catat(kol + ".review.oleh", r.oleh, baru(r.oleh)); up["review.oleh"] = baru(r.oleh); }
      const c = d.get("catatan"); if (Array.isArray(c) && c.some((x) => x && baru(x.oleh))) { c.forEach((x) => x && baru(x.oleh) && catat(kol + ".catatan.oleh", x.oleh, baru(x.oleh))); up.catatan = c.map((x) => (x && baru(x.oleh) ? { ...x, oleh: baru(x.oleh) } : x)); }
      if (Object.keys(up).length) tulis.push([d.ref, up]);
    }
  }
  const akt = await db.collectionGroup("aktivitas").get().catch(() => ({ docs: [] }));
  for (const d of akt.docs) { const b = baru(d.get("oleh")); if (b && d.ref.path.startsWith("dj_job/")) { catat("dj_job/*/aktivitas.oleh", d.get("oleh"), b); tulis.push([d.ref, { oleh: b }]); } }
  console.log(`Mode: ${TERAPKAN ? "TERAPKAN" : "LIHAT (tanpa menulis)"} · akun master ${master ? "ditemukan" : "TIDAK ditemukan"}`);
  console.log("\nAkan diganti:"); [...rekap].sort().forEach(([k, n]) => console.log(`  ${n}× ${k}`)); if (!rekap.size) console.log("  (tidak ada)");
  console.log("\nNama mirip yang TIDAK diubah (periksa):"); [...lain].forEach(([k, n]) => console.log(`  ${n}× ${k}`)); if (!lain.size) console.log("  (tidak ada)");
  if (TERAPKAN) { for (let i = 0; i < tulis.length; i += 400) { const b = db.batch(); tulis.slice(i, i + 400).forEach(([ref, up]) => b.update(ref, up)); await b.commit(); } console.log(`\nDitulis: ${tulis.length} dokumen.`); }
  else console.log(`\nTotal dokumen yang akan diubah: ${tulis.length}.`);
})().catch((e) => { console.error("Gagal:", e.message); process.exit(1); });
