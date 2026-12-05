// Pengajuan dana Daily Job (murni, diuji tests/unit/daily-job-dana.test.mjs): status, diskusi Tanya maks. 2 putaran, kategori bawaan, pengelompokan per peran.
// Selaras dengan rules dj_dana (firestore.rules): kepala hanya dari 'tunggu'; pengaju hanya menambah satu diskusi.
import { hariIni } from "./daily-job-hitung.js";

export const MAKS_PUTARAN = 2;
export const JENIS = { permintaan: "Permintaan dana", reimburse: "Reimburse" };
/** [label, nada chip]. Finance ditunda: alur berhenti di 'disetujui'. */
export const STATUS = { tunggu: ["Tunggu persetujuan", "warn"], ditanya: ["Ditanya kepala", "warn"], disetujui: ["Disetujui", "ok"], ditolak: ["Ditolak", "bahaya"] };
export const KATEGORI_BAWAAN = {
  tracking: ["TKBM / buruh", "Tol tambahan", "Parkir / retribusi", "Inap / menginap", "Lift on/off", "Solar tambahan", "Ban", "Storing / bengkel", "Driver pengganti", "Lainnya"],
  marketing: ["Entertain customer", "Transport / perjalanan", "Akomodasi", "Hadiah / souvenir", "Event / pameran", "Lainnya"],
};
const IKON = [["tkbm", "👷"], ["tol", "🛣️"], ["parkir", "🅿️"], ["inap", "🛏️"], ["akomodasi", "🛏️"], ["lift", "🏗️"], ["solar", "⛽"], ["ban", "🛞"], ["storing", "🔧"], ["driver", "🧑‍✈️"], ["entertain", "🍽️"], ["transport", "🚗"], ["hadiah", "🎁"], ["event", "🎪"]];
export const ikonKategori = (k) => { const n = String(k || "").toLowerCase(); const x = IKON.find(([a]) => n.includes(a)); return x ? x[1] : "🧾"; };

const norm = (t) => String(t ?? "").toLowerCase().replace(/(\d)\.(?=\d{3}\b)/g, "$1").replace(/\s+/g, " ").trim();
/** "4.500.000" atau "4500000" jadi 4500000; bukan angka = 0. */
export const angka = (s) => { const n = parseInt(String(s ?? "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : 0; };
export const rupiah = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");
/** Milidetik dari Timestamp Firestore, angka, atau ISO. */
export const ms = (t) => (t == null ? 0 : typeof t === "number" ? t : t.toMillis ? t.toMillis() : t.seconds != null ? t.seconds * 1000 : Date.parse(t) || 0);

/** Kategori kelompok: dj_kelompok.kategoriDana, atau bawaan per profil. Usulan baru yang sudah disetujui kepala ikut masuk. */
export function kategoriDana(kel, dana = []) {
  const k = kel || {}, dasar = Array.isArray(k.kategoriDana) && k.kategoriDana.length ? k.kategoriDana : KATEGORI_BAWAAN[k.profil === "tracking" ? "tracking" : "marketing"];
  const tambah = dana.filter((p) => p.katBaru && p.status === "disetujui" && p.kategori).map((p) => p.kategori);
  const lihat = new Set(); return [...dasar, ...tambah].filter((x) => { const n = norm(x); if (!n || lihat.has(n)) return false; lihat.add(n); return true; });
}
/** Kategori yang cocok dengan ketikan (urutan tetap). */
export const saringKategori = (daftar, q) => { const n = norm(q); return n ? daftar.filter((x) => norm(x).includes(n)) : daftar; };
/** Nama kategori resmi bila ketikan persis sama (tanpa beda huruf), selain itu null. */
export const kategoriPersis = (daftar, q) => daftar.find((x) => norm(x) === norm(q)) || null;

/** Kepala = master/admin atau yang ditetapkan di dj_kelompok.kepala; selain itu pengaju. */
export const peranDana = (kel, uid, kelola) => (kelola || ((kel || {}).kepala || []).includes(uid) ? "kepala" : "pengaju");
export const jumlahTanya = (p) => (p.diskusi || []).filter((d) => d.jenis === "tanya").length;
export const sisaTanya = (p) => Math.max(0, MAKS_PUTARAN - (p.putaran || 0));

/** Aksi yang tersedia (sama dengan rules dj_dana). */
export function aksiDana(p, peran, uid) {
  const o = { setujui: false, tanya: false, tolak: false, jawab: false, catatan: false };
  if (peran === "kepala" && p.status === "tunggu") { o.setujui = o.tolak = true; o.tanya = sisaTanya(p) > 0; }
  if (p.oleh === uid) { if (p.status === "ditanya") o.jawab = true; else if (p.status === "tunggu") o.catatan = true; }
  return o;
}

const butuh = (teks, pesan) => { const t = String(teks || "").trim(); if (!t) throw new Error(pesan); return t; };
const item = (jenis, teks, pelaku, now, lampiran) => ({ oleh: pelaku.uid, nama: pelaku.nama || "", jenis, teks, w: now, ...(lampiran && lampiran.length ? { lampiran } : {}) });
/** Perubahan dokumen untuk tiap aksi. 'diubah' (cap waktu server) ditambahkan pemanggil. Melempar Error berpesan Indonesia bila tidak sah. */
export const ubahSetuju = () => ({ status: "disetujui" });
export function ubahTanya(p, teks, pelaku, now = Date.now()) {
  if (p.status !== "tunggu") throw new Error("Hanya pengajuan yang menunggu yang bisa ditanya.");
  if (sisaTanya(p) <= 0) throw new Error("Batas 2 kali tanya sudah habis. Setujui atau tolak.");
  const t = butuh(teks, "Tulis pertanyaan untuk pengaju.");
  return { status: "ditanya", putaran: (p.putaran || 0) + 1, diskusi: [...(p.diskusi || []), item("tanya", t, pelaku, now)] };
}
export function ubahTolak(p, alasan, pelaku, now = Date.now()) {
  if (p.status !== "tunggu") throw new Error("Hanya pengajuan yang menunggu yang bisa ditolak.");
  return { status: "ditolak", putus: { alasan: butuh(alasan, "Alasan menolak wajib diisi."), oleh: pelaku.uid, nama: pelaku.nama || "", w: now } };
}
/** Pengaju menjawab pertanyaan (ditanya jadi tunggu lagi) atau menambah catatan/nota saat menunggu. */
export function ubahJawab(p, teks, lampiran, pelaku, now = Date.now()) {
  if (!["ditanya", "tunggu"].includes(p.status)) throw new Error("Pengajuan ini sudah diputuskan.");
  const t = String(teks || "").trim(); if (!t && !(lampiran || []).length) throw new Error("Tulis jawaban atau lampirkan nota.");
  return { status: p.status === "ditanya" ? "tunggu" : p.status, diskusi: [...(p.diskusi || []), item(p.status === "ditanya" ? "jawab" : "catatan", t || "Nota dilampirkan.", pelaku, now, lampiran)] };
}

/** Kolom yang masih kosong di formulir (urutan tampil); kosong = siap diajukan. */
export function cekForm(f) {
  const o = [];
  if (!String(f.kategori || "").trim()) o.push("kategori");
  if (!(f.jobId || f.plat || String(f.untuk || "").trim())) o.push("untuk");
  if (angka(f.nominal) <= 0) o.push("nominal");
  if (!String(f.nama || "").trim() || !String(f.bank || "").trim() || !digitRek(f.rek)) o.push("dibayar ke");
  if (!f.tgl || f.tgl > hariIni()) o.push("tanggal");
  if (f.jenis === "reimburse" && !(f.nota || []).length) o.push("foto nota");
  return o;
}
const digitRek = (s) => String(s || "").replace(/\D/g, "");
const bersih = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
/** Dokumen dj_dana baru. Dibuat kepala langsung disetujui (keputusan 7). nota = [{nama, path, url}] hasil unggah. */
export function dokumenBaru(f, { kelompokId, uid, nama, username, kepala }, nota = []) {
  const kat = String(f.kategori).trim(), baru = !!f.katBaru;
  return bersih({
    kelompokId, oleh: uid, olehNama: nama, olehUsername: username, status: kepala ? "disetujui" : "tunggu", putaran: 0, diskusi: [],
    jenis: f.jenis, kategori: kat, ...(baru ? { katBaru: true } : {}), jobId: f.jobId, jobLabel: f.jobLabel, plat: f.plat, untuk: String(f.untuk || "").trim(),
    nominal: angka(f.nominal), dibayarKe: { nama: f.nama.trim(), bank: f.bank.trim(), rek: digitRek(f.rek) }, tgl: f.tgl, keterangan: String(f.ket || "").trim(),
    nota, ...(f.jenis === "permintaan" && !nota.length ? { notaMenyusul: true } : {}),
  });
}
/** Tampilan "untuk" satu baris: job, armada, atau teks bebas. */
export const untukDana = (p) => p.jobLabel || (p.plat ? "Armada " + p.plat : p.untuk || "–");

/** Kelompok tampilan desain B per peran. Kepala: Perlu tindakan = tunggu; pengaju: = ditanya. Disetujui = Selesai (Finance ditunda). */
export function kelompokTindakan(daftar, peran) {
  const kp = peran === "kepala", urut = [...daftar].sort((a, b) => ms(b.dibuat) - ms(a.dibuat));
  const G = [["perlu", "Perlu tindakan", (p) => p.status === (kp ? "tunggu" : "ditanya")], ["proses", "Proses", (p) => p.status === (kp ? "ditanya" : "tunggu")], ["selesai", "Selesai", (p) => p.status === "disetujui"], ["ditolak", "Ditolak", (p) => p.status === "ditolak"]];
  return G.map(([k, judul, f]) => ({ k, judul, item: urut.filter(f) })).filter((g) => g.item.length);
}
/** Total nominal bulan (yyyy-mm) dari tanggal pengajuan, tanpa yang ditolak. */
export function totalBulan(daftar, bln = hariIni().slice(0, 7)) {
  const l = daftar.filter((p) => p.status !== "ditolak" && String(p.tgl || "").slice(0, 7) === bln);
  return { n: l.length, total: l.reduce((a, p) => a + (Number(p.nominal) || 0), 0) };
}

/** Teks untuk pencarian luas (keputusan 25): kategori, keterangan, dibayar ke, pengaju, nominal, status, job/DO terkait, isi diskusi. */
const teksDana = (p) => [p.kategori, JENIS[p.jenis], p.keterangan, p.untuk, p.jobLabel, p.plat, (p.dibayarKe || {}).nama, (p.dibayarKe || {}).bank, p.olehNama, p.olehUsername, p.nominal, (STATUS[p.status] || [])[0], ...(p.diskusi || []).map((d) => d.teks), (p.putus || {}).alasan].join(" ");
export function cocokDana(p, q) {
  const kata = norm(q).split(" ").filter(Boolean); if (!kata.length) return true;
  const h = norm(teksDana(p)); return kata.every((w) => h.includes(w));
}
