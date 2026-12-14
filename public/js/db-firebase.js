// ===========================================================
// DB-FIREBASE — semua baca/tulis Firestore untuk Master Rate.
//
// ATURAN UTAMA: tidak ada simpan yang "diam-diam".
//  1. Setiap tulis ditunggu sampai server mengonfirmasi (ada batas waktu).
//  2. Setelah itu dokumen DIBACA ULANG dari server dan dibandingkan
//     dengan yang dimaksud. Beda = dianggap GAGAL dan dilaporkan.
//  3. Perubahan harga dan catatan riwayatnya ditulis dalam satu batch
//     (atomik): keduanya tersimpan atau keduanya tidak.
// ===========================================================
import { db, app, auth } from "./firebase-config.js";
import { kecilkanBerkas } from "./gambar.js";
import { adalahMaster } from "./config-akses.js";
import "./harga-standar.js";
import { olahSnap } from "./sinkron-delta.js";
import {
  collection,
  doc,
  getDocs,
  getDocFromServer,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  deleteField,
  arrayUnion,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref as sRef, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";

export const MODE = "firebase";

// Saat data di layar masih dari salinan lokal, semua penulisan ditolak sampai data terbaru dari server tiba.
const pastikanSegar = () => { if (window.__islSegar === false) throw new Error("Data di layar masih dari salinan lokal. Tunggu sampai muncul \"Data terbaru\", lalu simpan lagi."); };
const KOLEKSI = {
  tarif: "master_tarif",
  riwayat: "master_tarif_riwayat",
  vendor: "vendor",
  lini: "lini_bisnis",
  satuan: "satuan_baku",
  hargaStandar: "harga_standar", // harga jual standar per layanan: semua akun Master Rate/Quotation membaca, hanya master/admin menulis
  modal: "master_modal", // modal tarif: hanya akun master yang boleh baca (aturan Firestore). Sales hanya melihat tarif tanpa modal + hargaMin.
};
const masterSekarang = () => { try { return adalahMaster(auth.currentUser && auth.currentUser.email); } catch (_) { return false; } };
/* Pemilik atau admin (window.__ISL_KELOLA, diisi saat halaman dimuat). Modal tarif dan pemisahannya boleh diurus keduanya. */
const kelolaSekarang = () => (window.__ISL_KELOLA !== undefined ? !!window.__ISL_KELOLA : masterSekarang());
let cacheTarget = {};
/* batas harga aman untuk akun sales: modal + target markup lini, dibulatkan ke atas Rp1.000. Bukan modal itu sendiri.
   Markup bawaan satu sumber di harga-standar.js (Depo 20%, lini lain 15%). */
const hargaMinDari = (modal, liniId) => { const m = Number(modal); if (!(m > 0)) return null; const t = cacheTarget[liniId]; const H = window.ISLHargaStandar; return H.bulat(m * (1 + (t === undefined || t === null || t === "" ? H.markupBawaan(liniId) : Number(t)) / 100)); };

// Tanggal lokal "YYYY-MM-DD". Dipakai untuk diverifikasiPada (acuan pengingat verifikasi ulang tarif ke vendor).
export const hariIniLokal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const BATAS_WAKTU_MS = 20000;
const UKURAN_BATCH = 200; // tiap item = 2 tulisan (tarif + riwayat), batas Firestore 500

// ---------- util ----------
function dengBatasWaktu(promise, label) {
  let t;
  const batas = new Promise((_, rej) => {
    t = setTimeout(
      () => rej(new Error(`${label}: server tidak mengonfirmasi dalam ${BATAS_WAKTU_MS / 1000} detik (cek koneksi). Perubahan BELUM dianggap tersimpan.`)),
      BATAS_WAKTU_MS
    );
  });
  return Promise.race([promise, batas]).then((v) => { if (/^(Simpan|Hapus)/.test(label) && window.ISLCadangan) window.ISLCadangan.tandai("master"); return v; }).finally(() => clearTimeout(t));
}

function normalisasi(data) {
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = v && typeof v.toDate === "function" ? v.toDate().toISOString() : v;
  }
  return out;
}

// Firestore mengembalikan isi map dengan kunci terurut alfabet, jadi perbandingan
// TIDAK boleh bergantung pada urutan kunci (kalau tidak, simpan yang berhasil
// dilaporkan gagal). Urutan elemen array tetap diperhitungkan.
function urutkan(v) {
  if (Array.isArray(v)) return v.map(urutkan);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, urutkan(v[k])]));
  return v === undefined ? null : v;
}
// Firestore menolak nilai undefined di mana pun dalam dokumen ("Unsupported field value: undefined").
// Dokumen lama (mis. vendor hasil impor terminal) sering tidak punya sebagian isian, sehingga form
// mengirim undefined. Ganti dengan null supaya simpan tidak gagal.
export function tanpaUndefined(v) {
  if (v === undefined) return null;
  if (Array.isArray(v)) return v.map(tanpaUndefined);
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tanpaUndefined(x)]));
  return v;
}
export function sama(a, b) {
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  return JSON.stringify(urutkan(a)) === JSON.stringify(urutkan(b));
}

// buku (sinkron-delta.js) opsional: dengan buku, koleksi dibaca delta bila salinan ada. Penanda diubahServer tidak masuk memori.
async function bacaKoleksi(nama, buku) {
  const penuh = async () => olahSnap((await getDocs(collection(db, nama))).docs, (isi, id) => ({ id, ...normalisasi(isi) }));
  try { return buku ? await buku.baca(nama, { kol: nama, ubah: (isi, id) => ({ id, ...normalisasi(isi) }), batas: (p) => dengBatasWaktu(p, "Sinkron " + nama) }, penuh) : (await penuh()).docs; }
  catch (e) { const izin = e && (e.code === "permission-denied" || /permission|insufficient/i.test(String(e.message || ""))); if (!izin) throw e; (window.__islTidakTerbaca = window.__islTidakTerbaca || new Set()).add(nama); console.warn("Koleksi ditolak aturan:", nama); return []; }
}

async function dalamKelompok(items, jumlah, fn) {
  const hasil = [];
  for (let i = 0; i < items.length; i += jumlah) {
    hasil.push(...(await Promise.all(items.slice(i, i + jumlah).map(fn))));
  }
  return hasil;
}

// ---------- baca ----------
export async function muatSemua({ buku = null } = {}) {
  const [tarif, vendor, lini, satuan, hargaStandar] = await Promise.all([
    bacaKoleksi(KOLEKSI.tarif, buku),
    bacaKoleksi(KOLEKSI.vendor, buku),
    bacaKoleksi(KOLEKSI.lini, buku),
    bacaKoleksi(KOLEKSI.satuan, buku),
    bacaKoleksi(KOLEKSI.hargaStandar, buku).catch(() => []), // aturan belum dipasang: tanpa harga standar, saran memakai cadangan otomatis
  ]);
  cacheTarget = Object.fromEntries(lini.map((l) => [l.id, l.targetMargin]));
  if (kelolaSekarang()) {
    try {
      const md = await bacaKoleksi(KOLEKSI.modal, buku), peta = new Map(md.map((x) => [x.id, x.modal]));
      tarif.forEach((t) => { if (peta.has(t.id) && peta.get(t.id) !== null && peta.get(t.id) !== undefined) t.modal = peta.get(t.id); });
    } catch (e) { console.warn("master_modal belum bisa dibaca (aturan Firestore terbaru belum dipasang?):", e && e.code); }
  }
  return { tarif, vendor, lini, satuan, hargaStandar };
}

// Daftar zona trucking, lokasi distribusi, depo, fasilitas gudang, dan lokasi open yard
// (untuk pilihan di form tambah item dan tab Lokasi)
export async function muatReferensi({ buku = null } = {}) {
  const [zona, lokasi, depo, wh, oy, profil] = await Promise.all([
    bacaKoleksi("trucking_trailer_zona", buku),
    bacaKoleksi("distribusi_kecil_lokasi", buku),
    bacaKoleksi("depo_lokasi", buku),
    bacaKoleksi("warehouse_fasilitas", buku),
    bacaKoleksi("open_yard_lokasi", buku),
    bacaKoleksi("profil_fasilitas", buku).catch(() => []),
  ]);
  return {
    zona: zona.map((d) => ({ id: d.id, nama: d.namaZona || d.id, provinsi: d.provinsi || "" })),
    lokasiDistribusi: lokasi.map((d) => ({ id: d.id, nama: d.namaLokasi || d.id, provinsi: d.provinsi || "" })),
    depo: depo.map((d) => ({ id: d.id, nama: d.nama || d.id })),
    warehouse: wh.map((d) => ({ id: d.id, nama: d.id, liniBisnisId: d.liniBisnisId })),
    openYard: oy.map((d) => ({ ...d, nama: d.namaLokasi || d.id, provinsi: "" })),
    profil: profil.map((d) => ({ ...d })),
  };
}

export async function muatRiwayat(kunci) {
  const snap = await getDocs(query(collection(db, KOLEKSI.riwayat), where("kunci", "==", kunci)));
  const hasil = [];
  snap.forEach((d) => hasil.push({ id: d.id, ...normalisasi(d.data()) }));
  hasil.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  return hasil;
}

// ---------- tulis tarif ----------
// Nama penyunting disimpan di samping email: tampilan "Diperbarui" dan riwayat memakai nama, bukan email.
const namaSaya = () => String((window.__ISL && window.__ISL.nama) || "").trim();
const cap = (oleh) => ({ diperbaruiPada: serverTimestamp(), diperbaruiOleh: oleh, diperbaruiOlehNama: namaSaya() });
// Dokumen non-mr_*/uj_* ikut penanda sinkron delta (diubahServer); mr_*/uj_* berkunci hasOnly di aturan dan tetap memakai cap() polos.
const capLogin = (oleh) => ({ ...cap(oleh), diubahServer: serverTimestamp() });
function siapkanItem(batch, item, oleh, sumber) {
  const refTarif = doc(db, KOLEKSI.tarif, item.kunci);
  const refRiwayat = doc(collection(db, KOLEKSI.riwayat));
  const stempel = capLogin(oleh);

  if (item.jenis === "baru") {
    const { modal: modalBaru, ...sisa } = tanpaUndefined(item.baris);
    const tanpaModal = { ...sisa, diverifikasiPada: sisa.diverifikasiPada || hariIniLokal() };
    const baris = { ...tanpaModal, kunci: item.kunci, ...stempel, hargaMin: hargaMinDari(modalBaru, item.baris.liniBisnisId) };
    batch.set(refTarif, baris);
    const refModal = doc(db, KOLEKSI.modal, item.kunci);
    if (modalBaru !== undefined && modalBaru !== null) batch.set(refModal, { modal: modalBaru, ...stempel });
    batch.set(refRiwayat, {
      kunci: item.kunci,
      liniBisnisId: item.baris.liniBisnisId,
      vendorId: item.baris.vendorId,
      jenis: "dibuat",
      perubahan: [{ field: "modal", lama: null, baru: item.baris.modal ?? null }],
      sumber,
      oleh, olehNama: namaSaya(),
      tanggal: serverTimestamp(),
    });
    return { refTarif, refRiwayat, harapan: { ...tanpaModal, hargaMin: baris.hargaMin }, refModal, harapanModal: modalBaru ?? null };
  }

  const set = {};
  item.perubahan.forEach((p) => (set[p.field] = p.baru));
  const refModal = doc(db, KOLEKSI.modal, item.kunci), adaModal = Object.prototype.hasOwnProperty.call(set, "modal"), modalUbah = set.modal;
  delete set.modal;
  if (adaModal && set.diverifikasiPada === undefined) set.diverifikasiPada = hariIniLokal(); // modal diperbarui = harga baru dari vendor = terverifikasi
  const ekstra = {};
  if (adaModal) { ekstra.modal = deleteField(); ekstra.hargaMin = hargaMinDari(modalUbah, item.liniBisnisId); set.hargaMin = ekstra.hargaMin; delete ekstra.hargaMin; batch.set(refModal, { modal: modalUbah ?? null, ...stempel }); }
  batch.update(refTarif, { ...set, ...ekstra, ...stempel });
  batch.set(refRiwayat, {
    kunci: item.kunci,
    liniBisnisId: item.liniBisnisId || null,
    vendorId: item.vendorId || null,
    jenis: "diubah",
    perubahan: item.perubahan,
    sumber,
    oleh, olehNama: namaSaya(),
    tanggal: serverTimestamp(),
  });
  return { refTarif, refRiwayat, harapan: set, refModal: adaModal ? refModal : null, harapanModal: modalUbah ?? null };
}

async function verifikasi(siap) {
  const [tarifSrv, riwSrv] = await Promise.all([getDocFromServer(siap.refTarif), getDocFromServer(siap.refRiwayat)]);
  if (!tarifSrv.exists()) return "dokumen tarif tidak ditemukan di server setelah disimpan";
  if (!riwSrv.exists()) return "catatan riwayat tidak ditemukan di server setelah disimpan";
  const aktual = tarifSrv.data();
  for (const [f, v] of Object.entries(siap.harapan)) {
    if (!sama(aktual[f], v)) return `field "${f}" di server (${JSON.stringify(aktual[f])}) tidak sama dengan yang disimpan (${JSON.stringify(v)})`;
  }
  if (aktual.modal !== undefined && siap.refModal) return "modal masih tertulis di dokumen tarif (seharusnya hanya di koleksi master_modal)";
  if (siap.refModal) {
    const m = await getDocFromServer(siap.refModal);
    if (siap.harapanModal !== null && (!m.exists() || !sama(m.data().modal, siap.harapanModal))) return "modal di koleksi master_modal tidak sama dengan yang disimpan";
  }
  return null;
}

// item: {jenis:"ubah"|"baru", kunci, perubahan?, baris?, liniBisnisId?, vendorId?}
// Mengembalikan {berhasil:[kunci], gagal:[{kunci, alasan}]}
export async function terapkanBanyak(items, { oleh, sumber, onProgress }) {
  pastikanSegar();
  const berhasil = [];
  const gagal = [];
  let selesai = 0;

  // baris baru: pastikan benar-benar belum ada di server (tidak menimpa)
  const baru = items.filter((i) => i.jenis === "baru");
  const adaDiServer = new Set();
  await dalamKelompok(baru, 20, async (i) => {
    const s = await dengBatasWaktu(getDocFromServer(doc(db, KOLEKSI.tarif, i.kunci)), "Cek duplikat");
    if (s.exists()) adaDiServer.add(i.kunci);
  });
  const layak = [];
  for (const i of items) {
    if (i.jenis === "baru" && adaDiServer.has(i.kunci)) {
      gagal.push({ kunci: i.kunci, alasan: "sudah ada di database (dilewati agar tidak menimpa)" });
      selesai++;
    } else layak.push(i);
  }

  for (let a = 0; a < layak.length; a += UKURAN_BATCH) {
    const potong = layak.slice(a, a + UKURAN_BATCH);
    const batch = writeBatch(db);
    const siap = potong.map((it) => siapkanItem(batch, it, oleh, sumber));
    try {
      await dengBatasWaktu(batch.commit(), "Simpan");
    } catch (e) {
      potong.forEach((it) => gagal.push({ kunci: it.kunci, alasan: e.message }));
      selesai += potong.length;
      onProgress && onProgress(selesai, items.length);
      continue;
    }
    const hasilCek = await dalamKelompok(siap, 20, (s) => verifikasi(s).catch((e) => `gagal membaca ulang: ${e.message}`));
    potong.forEach((it, idx) => (hasilCek[idx] ? gagal.push({ kunci: it.kunci, alasan: hasilCek[idx] }) : berhasil.push(it.kunci)));
    selesai += potong.length;
    onProgress && onProgress(selesai, items.length);
  }
  return { berhasil, gagal };
}

// ---------- vendor & lini bisnis ----------
async function simpanDokumen(koleksi, id, dataMentah, { baru, oleh }) {
  try { return await simpanDokumenInti(koleksi, id, dataMentah, { baru, oleh }); }
  catch (err) { throw galatIzin(err); }
}
async function simpanDokumenInti(koleksi, id, dataMentah, { baru, oleh }) {
  pastikanSegar();
  const data = tanpaUndefined(dataMentah);
  const ref = doc(db, koleksi, id);
  if (baru) {
    const s = await dengBatasWaktu(getDocFromServer(ref), "Cek duplikat");
    if (s.exists()) throw new Error(`ID "${id}" sudah dipakai.`);
  }
  const batch = writeBatch(db);
  const payload = { ...data, ...capLogin(oleh) };
  batch.set(ref, payload, { merge: true });
  await dengBatasWaktu(batch.commit(), "Simpan");
  const srv = await dengBatasWaktu(getDocFromServer(ref), "Verifikasi");
  if (!srv.exists()) throw new Error("Dokumen tidak ditemukan di server setelah disimpan.");
  const aktual = srv.data();
  for (const [f, v] of Object.entries(data)) {
    if (!sama(aktual[f], v)) throw new Error(`Verifikasi gagal pada field "${f}".`);
  }
  const { diubahServer, ...isiAktual } = aktual; // penanda tidak masuk memori
  return { id, ...normalisasi(isiAktual) };
}

// Satuan baku: nama bisa diubah (kode tetap, tarif menyimpan kode). Penghapusan dicek pemanggil (dipakai tarif?).
export const ubahSatuan = (kode, nama, { oleh }) => simpanDokumen("satuan_baku", kode, { nama }, { baru: false, oleh });
export const hapusSatuan = (kode) => hapusDokumen("satuan_baku", kode);
export const simpanVendor = (id, data, opsi) => simpanDokumen(KOLEKSI.vendor, id, data, opsi);
export const simpanLini = (id, data, opsi) => simpanDokumen(KOLEKSI.lini, id, data, opsi);

// Harga jual standar satu layanan (kunci dari harga-standar.js). harga null = hapus (kembali otomatis). Hanya master/admin; dicatat nama akun, bukan email.
export async function simpanHargaStandar(lini, kunci, harga) {
  try {
    pastikanSegar();
    if (!kelolaSekarang()) throw new Error("Hanya akun master atau admin yang bisa mengubah harga jual standar.");
    const H = window.ISLHargaStandar, ref = doc(db, KOLEKSI.hargaStandar, H.idDok(kunci)), batch = writeBatch(db);
    if (harga === null) { if (!masterSekarang()) throw new Error("Hanya akun master yang bisa menghapus harga jual standar (admin boleh mengubah angkanya)."); batch.delete(ref); }
    else {
      if (!(harga > 0 && harga <= 1e12)) throw new Error("Harga standar harus angka lebih dari 0.");
      batch.set(ref, { lini, kunci, harga, diubahOleh: namaSaya() || "Pengguna", diubahPada: serverTimestamp(), diubahServer: serverTimestamp() });
    }
    await dengBatasWaktu(batch.commit(), "Simpan harga standar");
    const srv = await dengBatasWaktu(getDocFromServer(ref), "Verifikasi");
    if (harga === null ? srv.exists() : !srv.exists() || srv.data().harga !== harga) throw new Error("Verifikasi gagal: harga standar di server tidak sama dengan yang disimpan.");
    if (!srv.exists()) return null; const { diubahServer, ...isiSrv } = srv.data(); return { id: ref.id, ...normalisasi(isiSrv) };
  } catch (err) { throw galatIzin(err); }
}

// ---------- Uang Jalan (tab Master Rate): uj_master = satu baris per rute x armada, uj_riwayat = angka lama, uj_pengaturan/umum = solar, pembulatan, rasio ----------
export const muatUangJalan = async () => {
  const [master, proyek, peng] = await Promise.all([bacaKoleksi("uj_master"), bacaKoleksi("uj_project"), getDocFromServer(doc(db, "uj_pengaturan", "umum")).then((d) => (d.exists() ? normalisasi(d.data()) : null)).catch(() => null)]);
  return { master, proyek, peng };
};
// Harga solar baru: entri riwayat ditambahkan lewat arrayUnion (tidak menimpa riwayat dari perangkat lain).
export async function simpanSolarUJ(entri, solar, { oleh }) {
  try {
    pastikanSegar(); const ref = doc(db, "uj_pengaturan", "umum"), b = writeBatch(db);
    b.set(ref, { solar, dicekSolar: new Date().toISOString().slice(0, 10), riwayatSolar: arrayUnion(tanpaUndefined(entri)), ...cap(oleh) }, { merge: true });
    await dengBatasWaktu(b.commit(), "Simpan");
  } catch (err) { throw galatIzin(err); }
}
// Pengaturan biaya Master Rute: penyeberangan (mr_penyeberangan), tarif ruas tol (mr_tarif_tol), riwayat perubahan (mr_biaya_riwayat).
// Harga manual Daftar harga Master Rute: mr_harga/{asalId__kode__armada} {harga, diubahOleh, diubahPada}; ditulis lewat simpanBiayaMR (dok).
export const muatHargaMR = () => bacaKoleksi("mr_harga");
export const muatBiayaMR = async () => { const [kapal, tol, riw] = await Promise.all([bacaKoleksi("mr_penyeberangan"), bacaKoleksi("mr_tarif_tol"), bacaKoleksi("mr_biaya_riwayat")]); return { kapal, tol, riw }; };
// Harga jual saran untuk sales: mr_harga_jual/{asalId} { n: [nama asal], h: { kode_: { bv..tt: harga, t: millis } } }. Tanpa data modal. Sales hanya membaca.
export const muatHargaJualMR = () => bacaKoleksi("mr_harga_jual");
export async function simpanHargaJualMR(asalId, { n, ubah = {}, hapus = [] }, { oleh }) {
  try {
    pastikanSegar(); const h = { ...ubah }; hapus.forEach((k) => { h[k] = deleteField(); });
    const b = writeBatch(db); b.set(doc(db, "mr_harga_jual", asalId), { n, h, ...cap(oleh) }, { merge: true });
    await dengBatasWaktu(b.commit(), "Simpan");
  } catch (err) { throw galatIzin(err); }
}
// Satu batch: pengaturan umum (peng), satu dokumen (dok: { kol, id, data } atau { kol, id, hapus: true }), dan catatan riwayat. Riwayat memuat nama akun, bukan email.
export async function simpanBiayaMR({ peng, dok, riwayat = [] }, { oleh, nama }) {
  try {
    pastikanSegar(); const b = writeBatch(db), waktu = new Date().toISOString();
    if (peng) b.set(doc(db, "uj_pengaturan", "umum"), { ...tanpaUndefined(peng), ...cap(oleh) }, { merge: true });
    if (dok && dok.hapus) b.delete(doc(db, dok.kol, dok.id)); else if (dok) b.set(doc(db, dok.kol, dok.id), { ...tanpaUndefined(dok.data), ...cap(oleh) }, { merge: true });
    riwayat.forEach((r, i) => b.set(doc(db, "mr_biaya_riwayat", "r" + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5)), { ...tanpaUndefined(r), oleh: nama || "Pengguna", waktu, ...cap(oleh) }));
    await dengBatasWaktu(b.commit(), "Simpan");
  } catch (err) { throw galatIzin(err); }
}
// Tarif vendor aktual (ditulis server dari job selesai): mr_tarif_vendor/{jobId}, mr_tarif_vendor_ok/{vendorNorm__asalKode__tujuanKode__unit}, mr_peta_kota/{teksNorm}. Baca/tulis: master/admin saja.
export const muatTarifVendorMR = async () => { const [tv, ok, peta] = await Promise.all([bacaKoleksi("mr_tarif_vendor"), bacaKoleksi("mr_tarif_vendor_ok"), bacaKoleksi("mr_peta_kota")]); return { tv, ok, peta }; };
// Satu batch: ubah beberapa catatan (hanya status, alasan, dicekOleh, dicekPada, asalKode, tujuanKode) + tarif terkonfirmasi (ok) + pemetaan kota (peta).
export async function ubahTarifVendorMR({ ubah = [], ok = null, oks = [], peta = null }, { oleh }) {
  try {
    pastikanSegar(); const b = writeBatch(db);
    ubah.forEach((u) => b.set(doc(db, "mr_tarif_vendor", u.id), tanpaUndefined(u.data), { merge: true }));
    [...(ok ? [ok] : []), ...oks].forEach((o) => b.set(doc(db, "mr_tarif_vendor_ok", o.id), { ...tanpaUndefined(o.data), ...cap(oleh) }, { merge: true }));
    if (peta) b.set(doc(db, "mr_peta_kota", peta.id), { ...tanpaUndefined(peta.data), ...cap(oleh) }, { merge: true });
    await dengBatasWaktu(b.commit(), "Simpan");
  } catch (err) { throw galatIzin(err); }
}
export const kunciTarifOkMR = (r, asalKode = r.asalKode, tujuanKode = r.tujuanKode) => [r.vendorNorm, asalKode, tujuanKode, r.unit].join("__");
// Kunci pembanding antarvendor (field rute pada tarif terkonfirmasi, dipakai server untuk median pencilan).
export const ruteTarifMR = (r) => [r.asalKode, r.tujuanKode, r.unit].join("__");
// Konfirmasi kenaikan: catatan berstatus ok; cost jadi tarif terkonfirmasi hanya bila >= tarif terkonfirmasi saat ini (dibaca dari server; pengiriman lama yang lebih murah tidak menurunkannya). Mengembalikan true bila tarif terkonfirmasi ditulis.
export async function konfirmasiKenaikanMR(r, { oleh, nama }) {
  pastikanSegar(); const id = kunciTarifOkMR(r), s = await dengBatasWaktu(getDocFromServer(doc(db, "mr_tarif_vendor_ok", id)), "Cek tarif"), tulis = !s.exists() || !(Number(s.data().cost) > r.cost);
  await ubahTarifVendorMR({ ubah: [{ id: r.id, data: { status: "ok", dicekOleh: nama || "Pengguna", dicekPada: new Date().toISOString() } }], ok: tulis ? { id, data: { cost: r.cost, tgl: r.tgl, jobId: r.jobId || r.id, rute: ruteTarifMR(r) } } : null }, { oleh });
  return tulis;
}
// Bukan kenaikan / Kecualikan: pengiriman dikecualikan dari statistik dan rekomendasi. ok = tarif terkonfirmasi pengganti (bila pengiriman ini dasar tarif), satu batch.
export const kecualikanKenaikanMR = (r, alasan, { oleh, nama }, ok = null) => ubahTarifVendorMR({ ubah: [{ id: r.id, data: { status: "dikecualikan", alasan, dicekOleh: nama || "Pengguna", dicekPada: new Date().toISOString() } }], ok }, { oleh });
// Pakai lagi: status kembali ok; tarif terkonfirmasi hanya dibuat bila kunci ini belum punya (dibaca dari server). Mengembalikan true bila dibuat.
export async function pakaiLagiMR(r, { oleh, nama }) {
  pastikanSegar(); const id = kunciTarifOkMR(r), buat = !!(r.asalKode && r.tujuanKode) && !(await dengBatasWaktu(getDocFromServer(doc(db, "mr_tarif_vendor_ok", id)), "Cek tarif")).exists();
  await ubahTarifVendorMR({ ubah: [{ id: r.id, data: { status: "ok", alasan: "", dicekOleh: nama || "Pengguna", dicekPada: new Date().toISOString() } }], ok: buat ? { id, data: { cost: r.cost, tgl: r.tgl, jobId: r.jobId || r.id, rute: ruteTarifMR(r) } } : null }, { oleh });
  return buat;
}
// Petakan teks kota bebas ke kab/kota: simpan pemetaan dan isi kode pada catatan yang cocok. daftar = [{ id, sisi: "asal"|"tujuan" }].
// oks = tarif terkonfirmasi awal untuk kunci yang baru dikenali dan belum punya (satu batch dengan pemetaan).
export const petakanKotaMR = (teksNorm, kode, daftar, { oleh }, oks = []) => ubahTarifVendorMR({ ubah: daftar.map((d) => ({ id: d.id, data: { [d.sisi === "asal" ? "asalKode" : "tujuanKode"]: kode } })), oks, peta: { id: teksNorm, data: { kode } } }, { oleh });
// Isi awal dari berkas statis saat koleksi kosong (maks 400 dokumen per batch).
export async function isiAwalMR(kol, daftar, { oleh }) {
  try {
    pastikanSegar();
    for (let i = 0; i < daftar.length; i += 400) { const b = writeBatch(db); daftar.slice(i, i + 400).forEach((d) => b.set(doc(db, kol, d.id), { ...tanpaUndefined(d), ...cap(oleh) })); await dengBatasWaktu(b.commit(), "Simpan"); }
  } catch (err) { throw galatIzin(err); }
}
export const simpanUJ = (id, data, opsi) => simpanDokumen("uj_master", id, data, opsi);
// uj_project/{kode}: template komponen per kode project (rasio, mel, insentif, tol, kolom tambahan)
export const simpanProjectUJ = (kode, data, opsi) => simpanDokumen("uj_project", kode, data, opsi);
export const simpanPengUJ = (data, { oleh }) => simpanDokumen("uj_pengaturan", "umum", data, { baru: false, oleh });
export const catatRiwayatUJ = (data, { oleh }) => simpanDokumen("uj_riwayat", "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), { ...data, tanggal: new Date().toISOString() }, { baru: true, oleh });
export async function muatRiwayatUJ(kunci) {
  const snap = await getDocs(query(collection(db, "uj_riwayat"), where("kunci", "==", kunci)));
  const hasil = []; snap.forEach((d) => hasil.push({ id: d.id, ...normalisasi(d.data()) }));
  return hasil.sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

// Markup lini diatur dari halaman Quotation. Setelah markup berubah, batas harga aman (hargaMin)
// semua tarif di lini itu dihitung ulang supaya lampu margin akun sales tidak memakai angka lama.
export async function simpanMarkupLini(liniId, markup, { oleh }) {
  if (!kelolaSekarang()) throw new Error("Hanya akun master atau admin yang bisa mengubah markup.");
  const hasil = await simpanLini(liniId, { targetMargin: markup }, { baru: false, oleh });
  cacheTarget[liniId] = markup;
  const [snap, md] = await Promise.all([getDocs(query(collection(db, KOLEKSI.tarif), where("liniBisnisId", "==", liniId))), bacaKoleksi(KOLEKSI.modal)]);
  const peta = new Map(md.map((x) => [x.id, x.modal])), kerja = [];
  snap.forEach((d) => { const x = d.data(), m = x.modal !== undefined ? x.modal : peta.get(d.id), hm = hargaMinDari(m, liniId); if (!sama(x.hargaMin ?? null, hm)) kerja.push({ id: d.id, hm }); });
  for (let a = 0; a < kerja.length; a += 400) {
    const batch = writeBatch(db);
    kerja.slice(a, a + 400).forEach((k) => batch.update(doc(db, KOLEKSI.tarif, k.id), { hargaMin: k.hm, diubahServer: serverTimestamp() }));
    await dengBatasWaktu(batch.commit(), "Simpan batas harga aman");
  }
  return { lini: hasil, diperbarui: kerja.length };
}

// Membuat zona/lokasi baru kalau belum ada. Yang sudah ada TIDAK diubah.
const KOLEKSI_LOKASI = ["trucking_trailer_zona", "distribusi_kecil_lokasi", "open_yard_lokasi", "lini_bisnis", "satuan_baku"];
export async function buatJikaBelumAda(koleksi, id, data, { oleh }) {
  pastikanSegar();
  if (!KOLEKSI_LOKASI.includes(koleksi)) throw new Error(`Koleksi "${koleksi}" tidak diizinkan.`);
  const ref = doc(db, koleksi, id);
  const s = await dengBatasWaktu(getDocFromServer(ref), "Cek lokasi");
  if (s.exists()) return { sudahAda: true };
  await simpanDokumen(koleksi, id, data, { baru: true, oleh });
  return { sudahAda: false };
}

// ---------- riwayat per lini (untuk laporan) ----------
export async function muatRiwayatLini(liniId) {
  const snap = await getDocs(query(collection(db, KOLEKSI.riwayat), where("liniBisnisId", "==", liniId)));
  const hasil = [];
  snap.forEach((d) => hasil.push({ id: d.id, ...normalisasi(d.data()) }));
  return hasil;
}

// ---------- ubah identitas tarif (layanan, lokasi, satuan, dimensi, vendor, lini) ----------
// Kunci tarif dibentuk dari identitasnya. Kalau identitas berubah, kuncinya ikut berubah:
// tarif baru dibuat, tarif lama dan modalnya dihapus, dan riwayat dicatat, semua dalam satu batch.
// Kunci baru tidak boleh sudah ada. Setelah tulis, kedua dokumen dibaca ulang dari server.
export async function ubahIdentitasTarif(kunciLama, baris, modal, { oleh, perubahan }) {
  const kunciBaru = baris.kunci;
  const pindah = kunciBaru !== kunciLama;
  if (pindah) {
    const ada = await dengBatasWaktu(getDocFromServer(doc(db, KOLEKSI.tarif, kunciBaru)), "Cek kunci baru");
    if (ada.exists()) throw new Error("Sudah ada tarif dengan identitas ini. Ubah isiannya, atau edit tarif yang sudah ada.");
  }
  const { kunci, ...isi } = tanpaUndefined(baris);
  const stempel = capLogin(oleh);
  const refTarif = doc(db, KOLEKSI.tarif, kunciBaru);
  const refModal = doc(db, KOLEKSI.modal, kunciBaru);
  const batch = writeBatch(db);
  batch.set(refTarif, { ...isi, kunci: kunciBaru, hargaMin: hargaMinDari(modal, isi.liniBisnisId), ...stempel });
  if (modal !== null && modal !== undefined) batch.set(refModal, { modal, ...stempel });
  else batch.delete(refModal);
  if (pindah) {
    batch.delete(doc(db, KOLEKSI.tarif, kunciLama));
    batch.delete(doc(db, KOLEKSI.modal, kunciLama));
  }
  batch.set(doc(collection(db, KOLEKSI.riwayat)), {
    kunci: kunciBaru, kunciLama: pindah ? kunciLama : null, liniBisnisId: isi.liniBisnisId, vendorId: isi.vendorId,
    jenis: "diubah", perubahan, sumber: "edit_identitas", oleh, olehNama: namaSaya(), tanggal: serverTimestamp(),
  });
  await dengBatasWaktu(batch.commit(), "Simpan perubahan identitas");

  const srv = await dengBatasWaktu(getDocFromServer(refTarif), "Verifikasi");
  if (!srv.exists()) throw new Error("Tarif tidak ditemukan di server setelah disimpan.");
  const aktual = srv.data();
  for (const [f, v] of Object.entries(isi)) {
    if (!sama(aktual[f], v)) throw new Error(`Verifikasi gagal pada field "${f}".`);
  }
  if (pindah) {
    const lama = await dengBatasWaktu(getDocFromServer(doc(db, KOLEKSI.tarif, kunciLama)), "Verifikasi");
    if (lama.exists()) throw new Error("Tarif lama masih ada di server setelah dipindah.");
  }
  return { kunci: kunciBaru };
}

// ---------- hapus PERMANEN ----------
// Setiap item yang dihapus meninggalkan catatan "dihapus" di riwayat berisi SALINAN
// lengkap item itu, jadi riwayat tidak yatim dan harga terakhir tetap bisa dilihat.
// Setelah itu dokumen dibaca ulang dari server untuk memastikan benar-benar hilang.
export async function hapusBanyak(kunciList, { oleh, onProgress }) {
  pastikanSegar();
  const berhasil = [];
  const gagal = [];
  let selesai = 0;
  for (let a = 0; a < kunciList.length; a += 100) {
    const potong = kunciList.slice(a, a + 100);
    const snaps = await Promise.all(potong.map((k) => dengBatasWaktu(getDocFromServer(doc(db, KOLEKSI.tarif, k)), "Baca item")));
    const snapModal = await Promise.all(potong.map((k) => getDocFromServer(doc(db, KOLEKSI.modal, k)).catch(() => null)));
    const batch = writeBatch(db);
    const siap = [];
    potong.forEach((k, i) => {
      if (!snaps[i].exists()) {
        gagal.push({ kunci: k, alasan: "sudah tidak ada di database" });
        return;
      }
      const { diubahServer, ...data } = snaps[i].data(); // snapshot riwayat tanpa penanda sinkron
      const mLama = snapModal[i] && snapModal[i].exists() ? snapModal[i].data().modal : undefined;
      if (mLama !== undefined) data.modal = mLama;
      const refRiwayat = doc(collection(db, KOLEKSI.riwayat));
      batch.delete(snaps[i].ref || doc(db, KOLEKSI.tarif, k));
      batch.delete(doc(db, KOLEKSI.modal, k));
      batch.set(refRiwayat, {
        kunci: k,
        liniBisnisId: data.liniBisnisId || null,
        vendorId: data.vendorId || null,
        jenis: "dihapus",
        perubahan: [{ field: "modal", lama: data.modal ?? null, baru: null }],
        snapshot: data,
        sumber: "hapus",
        oleh, olehNama: namaSaya(),
        tanggal: serverTimestamp(),
      });
      siap.push({ k, refTarif: doc(db, KOLEKSI.tarif, k), refRiwayat });
    });
    if (siap.length) {
      try {
        await dengBatasWaktu(batch.commit(), "Hapus");
        const cek = await Promise.all(siap.map(async (x) => ({ x, t: await getDocFromServer(x.refTarif), r: await getDocFromServer(x.refRiwayat) })));
        cek.forEach(({ x, t, r }) => {
          if (t.exists()) gagal.push({ kunci: x.k, alasan: "masih ada di server setelah dihapus" });
          else if (!r.exists()) gagal.push({ kunci: x.k, alasan: "terhapus tetapi catatan riwayat tidak ditemukan" });
          else berhasil.push(x.k);
        });
      } catch (e) {
        siap.forEach((x) => gagal.push({ kunci: x.k, alasan: e.message }));
      }
    }
    selesai += potong.length;
    onProgress && onProgress(selesai, kunciList.length);
  }
  return { berhasil, gagal };
}

// Hapus dokumen master kecil (vendor, lini bisnis, lokasi open yard). Pemeriksaan
// "masih dipakai atau tidak" dilakukan di tampilan sebelum fungsi ini dipanggil.
const KOLEKSI_HAPUS = ["uj_master", "vendor", "vendor_rahasia", "lini_bisnis", "open_yard_lokasi", "profil_fasilitas", "satuan_baku"];
export async function hapusDokumen(koleksi, id) {
  pastikanSegar();
  if (!KOLEKSI_HAPUS.includes(koleksi)) throw new Error(`Koleksi "${koleksi}" tidak boleh dihapus dari sini.`);
  const ref = doc(db, koleksi, id);
  const batch = writeBatch(db);
  batch.delete(ref);
  await dengBatasWaktu(batch.commit(), "Hapus");
  const srv = await dengBatasWaktu(getDocFromServer(ref), "Verifikasi");
  if (srv.exists()) throw new Error("Dokumen masih ada di server setelah dihapus.");
}

// ---------- data sensitif vendor (rekening, kontrak): hanya akun master ----------
export async function muatVendorRahasia(id) {
  try {
    const s = await dengBatasWaktu(getDocFromServer(doc(db, "vendor_rahasia", id)), "Baca data rahasia vendor");
    return s.exists() ? normalisasi(s.data()) : null;
  } catch (e) {
    if (/permission/i.test(String(e.code) + e.message)) return null; // bukan master: memang tidak boleh melihat
    throw e;
  }
}
export const simpanVendorRahasia = (id, data, opsi) => simpanDokumen("vendor_rahasia", id, data, { baru: false, ...opsi });

// ---------- lokasi open yard ----------
export const simpanProfilFasilitas = (id, data, opsi) => simpanDokumen("profil_fasilitas", id, data, opsi);
export const simpanLokasiOpenYard = (id, data, opsi) => simpanDokumen("open_yard_lokasi", id, data, opsi);

// ---------- file (foto lokasi, dokumen vendor) ----------
const BATAS_UNGGAH_MS = 90000;
// Galat izin dari Firebase ditampilkan dalam bahasa yang bisa dipahami pengguna.
const galatIzin = (err) => (err && (err.code === "permission-denied" || err.code === "storage/unauthorized")
  ? new Error("Akun ini belum punya izin untuk menyimpan data ini. Hubungi owner untuk memberi peran yang sesuai.")
  : err);

export async function unggahFile(path, file, { oleh }) {
  const r = sRef(getStorage(app), path);
  file = await kecilkanBerkas(file); // batas 4 MB berlaku di semua jalur unggah
  try {
    await Promise.race([
      uploadBytes(r, file, { contentType: file.type, customMetadata: { oleh: oleh || "" } }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("Unggah file tidak selesai dalam 90 detik (cek koneksi atau Firebase Storage). File BELUM tersimpan.")), BATAS_UNGGAH_MS)),
    ]);
  } catch (err) { throw galatIzin(err); }
  const url = await dengBatasWaktu(getDownloadURL(r), "Ambil tautan file");
  return { url, path, nama: file.name, ukuran: file.size, tipe: file.type };
}
export async function hapusFile(path) {
  try {
    await dengBatasWaktu(deleteObject(sRef(getStorage(app), path)), "Hapus file");
  } catch (e) {
    if (e && e.code === "storage/object-not-found") return;
    throw e;
  }
}

// ---------- dokumen sumber tarif vendor (master/admin) ----------
// Daftar file di master_tarif_sumber/{kunci}; file di Storage tarif_sumber/{kunci}/. Hanya path disimpan; tautan unduh diminta saat dibuka (tidak ikut tersimpan).
export async function muatSumberTarif(kunci) {
  try {
    const s = await dengBatasWaktu(getDocFromServer(doc(db, "master_tarif_sumber", kunci)), "Baca dokumen sumber");
    return s.exists() ? (s.data().files || []) : [];
  } catch (err) { if (/permission/i.test(String(err.code) + err.message)) return []; throw err; }
}
export const simpanSumberTarif = (kunci, files, opsi) => simpanDokumen("master_tarif_sumber", kunci, { files }, { baru: false, ...opsi });
export const hapusSumberTarif = async (kunci) => { try { await dengBatasWaktu(deleteDoc(doc(db, "master_tarif_sumber", kunci)), "Hapus daftar sumber"); } catch (err) { throw galatIzin(err); } };
export async function urlSumberTarif(path) {
  if (!/^tarif_sumber\/[^/]+\/[^/]+$/.test(String(path))) throw new Error("Jalur file tidak valid.");
  try { return await dengBatasWaktu(getDownloadURL(sRef(getStorage(app), path)), "Buka file sumber"); } catch (err) { throw galatIzin(err); }
}

// Katalog layanan tambahan (dibuat dari formulir penawaran per lini). Dipakai Master Rate untuk daftar tipe body tambahan.
export async function muatKatalogLayanan(lini) {
  try {
    const snap = await dengBatasWaktu(getDocs(query(collection(db, "layanan_tambahan"), where("lini", "==", lini))), "Baca katalog");
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn("Katalog layanan tidak terbaca:", e && e.code); return []; }
}

// Pola pengenalan S&K vendor (global). Bawaan ada di js/sk-parser.js; yang tersimpan di sini menggantikannya.
export async function muatPolaSk() {
  try { const s = await dengBatasWaktu(getDocFromServer(doc(db, "sk_pola", "global")), "Baca pola S&K"); return s.exists() ? (s.data().pola || []) : []; }
  catch (e) { console.warn("Pola S&K tidak terbaca:", e && e.code); return []; }
}
export const simpanPolaSk = (pola, { oleh }) => simpanDokumen("sk_pola", "global", { pola }, { baru: false, oleh });


// ---------- pemisahan modal (sekali jalan) dan penyegaran batas harga aman ----------
// Memindahkan modal dari dokumen master_tarif ke master_tarif/master_modal (hanya master yang bisa baca) dan mengisi hargaMin.
export async function hitungModalBelumDipisah() {
  const [snap, md] = await Promise.all([getDocs(collection(db, KOLEKSI.tarif)), getDocs(collection(db, KOLEKSI.modal)).catch(() => ({ size: 0, forEach() {} }))]);
  let inline = 0, tanpaBatas = 0; snap.forEach((d) => { const x = d.data(); if (x.modal !== undefined) inline++; else if (x.hargaMin === undefined) tanpaBatas++; });
  return { inline, tanpaBatas, total: snap.size, terpisah: md.size || 0 };
}
export async function pisahkanModal({ oleh, onProgress }) {
  pastikanSegar();
  if (!kelolaSekarang()) throw new Error("Hanya pemilik atau admin yang bisa memisahkan modal.");
  const lini = await bacaKoleksi(KOLEKSI.lini); cacheTarget = Object.fromEntries(lini.map((l) => [l.id, l.targetMargin]));
  const [snap, md] = await Promise.all([getDocs(collection(db, KOLEKSI.tarif)), bacaKoleksi(KOLEKSI.modal)]);
  const peta = new Map(md.map((x) => [x.id, x.modal])), kerja = [];
  snap.forEach((d) => { const x = d.data(); const m = x.modal !== undefined ? x.modal : peta.get(d.id); const hm = hargaMinDari(m, x.liniBisnisId); if (x.modal !== undefined || !sama(x.hargaMin ?? null, hm)) kerja.push({ id: d.id, inline: x.modal !== undefined, modal: m, hm }); });
  let selesai = 0;
  for (let a = 0; a < kerja.length; a += 200) {
    const potong = kerja.slice(a, a + 200), batch = writeBatch(db);
    potong.forEach((k) => {
      const upd = { hargaMin: k.hm };
      if (k.inline) { upd.modal = deleteField(); if (k.modal !== null && k.modal !== undefined) batch.set(doc(db, KOLEKSI.modal, k.id), { modal: k.modal, diperbaruiPada: serverTimestamp(), diubahServer: serverTimestamp(), diperbaruiOleh: oleh }); }
      upd.diubahServer = serverTimestamp(); batch.update(doc(db, KOLEKSI.tarif, k.id), upd);
    });
    await dengBatasWaktu(batch.commit(), "Simpan pemisahan modal"); selesai += potong.length; onProgress && onProgress(selesai, kerja.length);
  }
  const sisa = await hitungModalBelumDipisah();
  if (sisa.inline) throw new Error(`${sisa.inline} tarif masih menyimpan modal di dokumen tarif setelah dipisahkan.`);
  return { diproses: kerja.length };
}
