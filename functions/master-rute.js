// Jarak darat Master Rute: hanya ruas darat (jarak laut tidak dihitung); antar pulau lewat rantai penyeberangan. Cache 30 hari di mr_jarak (server saja).
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
require("./admin-ns");
const crypto = require("crypto");
const { hitungBatas } = require("./login-cari");
const HR = require("./hitung-rute");

const CACHE_MS = 30 * 24 * 3600 * 1000, MAKS_TUJUAN = 50, BATAS_JAM = 30, JAM_MS = 3600 * 1000, FAKTOR_JALAN = 1.3;
const GOLONGAN = ["I", "II", "III", "IV", "V"], FAKTOR_GOL = { I: 1, II: 1.5, III: 1.5, IV: 2, V: 2 }; // perkiraan: Google hanya memberi tarif golongan I
const GOL_TIPE = { bv: "I", cde: "I", cdd: "II", fu: "II", tr: "III", te: "IV", tt: "V" }, BUFFER_KM = 25;
const muat = (...p) => { for (const f of p) { try { return require(f); } catch (e) { /* coba berikutnya */ } } return []; };
const penyeberanganBawaan = () => muat("./data/penyeberangan.json", "../public/data/penyeberangan.json");
const tarifTolBawaan = () => muat("./data/tarif-tol.json", "../public/data/tarif-tol.json");
const wilayahBawaan = () => muat("./data/wilayah-kabkota.json", "../public/data/wilayah-kabkota.json");

// Pelabuhan yang kab/kota terdekatnya salah pulau (Gilimanuk dekat Banyuwangi); field pulauAsal/pulauTujuan di data tetap diutamakan.
const PULAU_PASTI = { "ketapang-gilimanuk": ["Jawa", "Bali"] };
const rad = (d) => (d * Math.PI) / 180;
function haversine(a, b) {
  const dl = rad(b.lat - a.lat), dg = rad(b.lng - a.lng), x = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dg / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x)));
}
const pt = (v) => (v && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)) && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 ? { lat: Number(v.lat), lng: Number(v.lng) } : null);
/** Pulau kab/kota terdekat dari titik. */
function pulauTerdekat(p, wilayah) {
  let best = null, d = Infinity;
  for (const w of wilayah) { const x = haversine(p, w); if (x < d) { d = x; best = w.pulau; } }
  return best;
}
/** Rantai lintasan terpendek (BFS antar pulau); null bila tak terhubung, [] bila pulau sama. Tiap langkah: { id, muat, bongkar }. */
function pilihRantai(asal, tujuan, pulauA, pulauT, ferries, wilayah) {
  if (!pulauA || !pulauT || pulauA === pulauT) return [];
  const tepi = [];
  for (const f of ferries) {
    const a = { lat: Number(f.latAsal), lng: Number(f.lngAsal) }, b = { lat: Number(f.latTujuan), lng: Number(f.lngTujuan) };
    if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) continue;
    const ps = PULAU_PASTI[f.id] || [], pa = f.pulauAsal || ps[0] || pulauTerdekat(a, wilayah), pb = f.pulauTujuan || ps[1] || pulauTerdekat(b, wilayah);
    if (!pa || !pb || pa === pb) continue;
    tepi.push({ id: f.id, dari: pa, ke: pb, muat: a, bongkar: b }, { id: f.id, dari: pb, ke: pa, muat: b, bongkar: a });
  }
  const induk = new Map([[pulauA, null]]), antri = [pulauA];
  while (antri.length) {
    const p = antri.shift(); if (p === pulauT) break;
    for (const e of tepi.filter((x) => x.dari === p)) if (!induk.has(e.ke)) { induk.set(e.ke, p); antri.push(e.ke); }
  }
  if (!induk.has(pulauT)) return null;
  const jalur = []; for (let p = pulauT; induk.get(p) !== null; p = induk.get(p)) jalur.unshift([induk.get(p), p]);
  const rantai = []; let posisi = asal;
  jalur.forEach(([dari, ke], i) => {
    const pilih = tepi.filter((e) => e.dari === dari && e.ke === ke), akhir = i === jalur.length - 1;
    const skor = (e) => haversine(posisi, e.muat) + (akhir ? haversine(e.bongkar, tujuan) : 0);
    const e = pilih.reduce((m, x) => (skor(x) < skor(m) ? x : m));
    rantai.push({ id: e.id, muat: e.muat, bongkar: e.bongkar }); posisi = e.bongkar;
  });
  return rantai;
}
/** Ruas darat: asal -> muat1, bongkar1 -> muat2, ..., bongkarN -> tujuan. */
function ruasDarat(asal, tujuan, rantai) {
  const t = [asal]; for (const s of rantai) t.push(s.muat, s.bongkar); t.push(tujuan);
  const r = []; for (let i = 0; i < t.length; i += 2) r.push([t[i], t[i + 1]]);
  return r;
}
/** Titik ke koordinat datar (km) terhadap asal lokal; cukup akurat untuk koridor puluhan km. */
const datar = (p, o) => [(p.lng - o.lng) * 111.32 * Math.cos(rad(o.lat)), (p.lat - o.lat) * 110.57];
/** Estimasi tol satu ruas dari tabel ruas tol: ruas dihitung bila kedua gerbangnya terproyeksi di antara asal dan tujuan (toleransi 5%) dan titik tengahnya <= 25 km dari garis ruas. Null bila tabel kosong. */
/** Tabel (array, atau objek { ruas }) -> array ruas; tarif null diisi rata-rata tarif/km golongan itu pada koridor yang sama (cadangan: semua koridor) x panjangKm, dibulatkan Rp500, ditandai perkiraan (juga sumber "perkiraan"). */
const adaTarif = (r) => !!(r.tarif && Object.values(r.tarif).some((v) => Number(v) > 0)); // tarif 0 dari isi awal Firestore = belum ada data
function siapkanTabel(tabel) {
  const l = Array.isArray(tabel) ? tabel : tabel && Array.isArray(tabel.ruas) ? tabel.ruas : [];
  const pasti = l.filter((r) => adaTarif(r) && r.sumber !== "perkiraan" && Number(r.panjangKm) > 0), rata = (arr, g) => { const km = arr.reduce((x, r) => x + Number(r.panjangKm), 0); return km ? arr.reduce((x, r) => x + (Number(r.tarif[g]) || 0), 0) / km : null; };
  return l.map((r) => {
    if (adaTarif(r)) return r.sumber === "perkiraan" ? { ...r, perkiraan: true } : r;
    const sama = pasti.filter((x) => x.koridor === r.koridor), tarif = {};
    for (const g of GOLONGAN) { const v = rata(sama.length ? sama : pasti, g); tarif[g] = v === null ? 0 : Math.round((v * Number(r.panjangKm || 0)) / 500) * 500; }
    return { ...r, tarif, perkiraan: true };
  });
}
function estimasiTolTabel(a, b, tabel0, info = {}) {
  const tabel = siapkanTabel(tabel0); if (!tabel.length) return null; info.perkiraan = info.perkiraan || [];
  const [bx, by] = datar(b, a), pj = bx * bx + by * by, tot = Object.fromEntries(GOLONGAN.map((g) => [g, 0])), dipakai = new Set();
  const proj = (p) => { const [x, y] = datar(p, a); const t = pj ? (x * bx + y * by) / pj : 0, px = t * bx, py = t * by; return { t, d: Math.hypot(x - px, y - py) }; };
  for (const r of tabel) {
    const g1 = pt({ lat: r.latDari, lng: r.lngDari }), g2 = pt({ lat: r.latKe, lng: r.lngKe }); if (!g1 || !g2 || dipakai.has(r.id)) continue;
    const p1 = proj(g1), p2 = proj(g2), pm = proj({ lat: (g1.lat + g2.lat) / 2, lng: (g1.lng + g2.lng) / 2 });
    if (p1.t < -0.05 || p1.t > 1.05 || p2.t < -0.05 || p2.t > 1.05 || pm.d > BUFFER_KM) continue;
    dipakai.add(r.id); if (r.perkiraan) info.perkiraan.push(r.id); for (const g of GOLONGAN) tot[g] += Number((r.tarif || {})[g]) || 0;
  }
  return tot;
}
const jumlahTol = (x, y) => (x === null || y === null ? null : Object.fromEntries(GOLONGAN.map((g) => [g, x[g] + y[g]])));
const tolDariGoogle = (t1) => (t1 === null ? null : Object.fromEntries(GOLONGAN.map((g) => [g, Math.round(t1 * FAKTOR_GOL[g])])));
const bulat3 = (v) => Number(v).toFixed(3);
const kunciJarak = (asal, kode) => crypto.createHash("sha256").update(`${bulat3(asal.lat)},${bulat3(asal.lng)}|${String(kode)}`).digest("hex").slice(0, 40);

/** Inti: satu tujuan. ctx: { db, ferries, wilayah, adaKunci, ambil, sekarang, pulauAsal } */
async function hitungSatu(ctx, asal, t) {
  const { db, sekarang } = ctx, tuj = pt(t), kode = String(t.kode || "");
  if (!kode || !tuj) throw new HttpsError("invalid-argument", "Tujuan butuh kode dan koordinat.");
  const ref = db.doc(`mr_jarak/${kunciJarak(asal, kode)}`), c = await ref.get();
  if (c.exists && c.get("kedaluwarsa") > sekarang) return { ...c.get("hasil"), kode, cache: true };
  const pulauT = t.pulau || pulauTerdekat(tuj, ctx.wilayah);
  const rantai = pilihRantai(asal, tuj, ctx.pulauAsal, pulauT, ctx.ferries, ctx.wilayah), ids = (rantai || []).map((s) => s.id);
  const ruas = rantai ? ruasDarat(asal, tuj, rantai) : [[asal, tuj]];
  let km = 0, tol = Object.fromEntries(GOLONGAN.map((g) => [g, 0])), google = !!rantai && ctx.adaKunci, adaTabel = false, adaGoogle = false, perkiraan = [];
  for (const [a, b] of ruas) {
    let r = null;
    if (google) { try { r = await HR.hitungRute(db, "", "", { asalLL: a, tujuanLL: b, sekarang, ambil: ctx.ambil }); } catch (er) { console.error("mr-jarak", er && er.code); google = false; } }
    km += r ? r.jarakKm : haversine(a, b) * FAKTOR_JALAN; // ruas yang gagal memakai estimasi garis lurus
    let tl = r ? tolDariGoogle(r.tolGol1) : null;
    if (tl) adaGoogle = true; else { const info = {}; tl = estimasiTolTabel(a, b, ctx.tarifTol, info); perkiraan.push(...info.perkiraan || []); if (tl) adaTabel = true; }
    tol = jumlahTol(tol, tl);
  }
  const hasil = { jarakKm: Math.round(km * 10) / 10, tolPerGol: tol, sumberTol: tol === null ? null : adaTabel ? "tabel" : "google", tolPerkiraan: perkiraan.length > 0, tolRuasPerkiraan: perkiraan, penyeberangan: ids, sumber: google ? "google" : "estimasi" };
  if (google) await ref.set({ hasil, kedaluwarsa: sekarang + CACHE_MS, hapusPada: admin.firestore.Timestamp.fromMillis(sekarang + CACHE_MS) }); // estimasi tidak di-cache agar Google dicoba lagi
  return { ...hasil, kode, cache: false, ...(rantai ? {} : { catatan: "tanpa-lintasan" }) };
}

/** Penyeberangan: koleksi mr_penyeberangan (diedit master/admin) lalu berkas bawaan. */
async function bacaPenyeberangan(db) {
  try { const s = await db.collection("mr_penyeberangan").get(); const l = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((f) => f.aktif !== false); if (l.length) return l; } catch (er) { console.error("mr-penyeberangan", er && er.message); }
  return penyeberanganBawaan();
}

/** Tabel ruas tol: koleksi mr_tarif_tol (menimpa berkas bila ada isinya), lalu berkas bawaan; kosong bila tak ada. */
async function bacaTarifTol(db) {
  try { const s = await db.collection("mr_tarif_tol").get(); const l = s.docs.map((d) => ({ id: d.id, ...d.data() })); if (l.length) return l; } catch (er) { /* pakai berkas */ }
  return tarifTolBawaan();
}

async function hitungJarak(db, data, { ambil = fetch, sekarang = Date.now(), wilayah = wilayahBawaan(), ferries = null, tarifTol = null } = {}) {
  data = data || {};
  const asal = pt(data.asal), tujuan = data.tujuan;
  if (!asal) throw new HttpsError("invalid-argument", "Asal butuh koordinat.");
  if (!Array.isArray(tujuan) || !tujuan.length) throw new HttpsError("invalid-argument", "Isi minimal satu tujuan.");
  if (tujuan.length > MAKS_TUJUAN) throw new HttpsError("invalid-argument", `Maksimal ${MAKS_TUJUAN} tujuan per permintaan.`);
  let adaKunci = true; try { await HR.bacaKunci(db); } catch (er) { adaKunci = false; }
  const ctx = { db, wilayah, adaKunci, ambil, sekarang, ferries: ferries || await bacaPenyeberangan(db), tarifTol: tarifTol || await bacaTarifTol(db), pulauAsal: data.asal.pulau || pulauTerdekat(asal, wilayah) };
  const hasil = [];
  const armada = Array.isArray(data.armada) ? data.armada.filter((k) => GOL_TIPE[k]) : [];
  for (const t of tujuan) {
    const h = await hitungSatu(ctx, asal, t || {});
    hasil.push(armada.length ? { ...h, tolPerArmada: Object.fromEntries(armada.map((k) => [k, h.tolPerGol ? h.tolPerGol[GOL_TIPE[k]] : null])) } : h);
  }
  return { hasil };
}

const hitungJarakMR = HR.bungkus(async (req) => {
  const db = admin.firestore(); await HR.bolehKelola(req, db);
  await hitungBatas(db, `mrjarak_${req.auth.uid}`, BATAS_JAM, Date.now(), JAM_MS);
  return hitungJarak(db, req.data);
});

module.exports = { estimasiTolTabel, GOL_TIPE, hitungJarakMR, hitungJarak, pilihRantai, ruasDarat, haversine, pulauTerdekat, kunciJarak };
