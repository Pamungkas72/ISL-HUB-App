// ===========================================================
// APP-BOOT — halaman app.html: Customer, Lembar Rekap, Laporan Order dan Laba, Quotation.
// Urutan: login -> data Master Rate -> data Fase 2 -> pasang tampilan (app-core.js) -> rute.
// Data Master Rate dibaca lewat db.js yang sama dengan halaman Master Rate.
// ===========================================================
import * as SatuanKelola from "./satuan-kelola.js";
window.ISLSatuanKelola = SatuanKelola;
import { watchAuthState, logoutUser } from "./auth.js";
import { auth, db } from "./firebase-config.js";
import { collection, getDocs, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
/* Penyimpanan menu Uang Jalan (master dan admin): rute, driver, slip, dan pengaturan umum. Aturan: firestore.rules (uj_*). */
window.__islUJ = {
  muat: async () => {
    const ambil = async (k) => (await getDocs(collection(db, k))).docs.map((d) => ({ ...d.data(), id: d.id }));
    const [rute, driver, slip, peng] = await Promise.all([ambil("uj_rute"), ambil("uj_driver"), ambil("uj_slip"), getDoc(doc(db, "uj_pengaturan", "umum")).then((d) => (d.exists() ? d.data() : null))]);
    return { rute, driver, slip, peng };
  },
  simpan: (kol, id, data) => setDoc(doc(db, kol, id), { ...data, diubah: serverTimestamp() }),
  hapus: (kol, id) => deleteDoc(doc(db, kol, id)),
};
import "./rute-customer-ui.js";
import { renderNav } from "./nav.js";
import { adalahMaster, emailMasterBelumDiisi, labelAkun } from "./config-akses.js";
import { mulaiNamaAkun } from "./nama-akun.js";
import { adalahSales, adaAksesLain } from "./akses.js";
import * as MRDB from "./db.js";
import { berlakuSampai } from "./pengingat.js";
window.ISLBerlakuTarif = berlakuSampai; // dipakai app-core.js secara sinkron (tarif kedaluwarsa tidak dihitung), tanpa menunggu impor dinamis
import { buatKunci, slug } from "./kunci.js";
import { URUTAN_LINI } from "./standar.js";
import * as store from "./app-store.js";
import { ambilSalinan, simpanSalinan, bannerSinkron } from "./cache-lokal.js";
import { bukaBuku, penuhDari } from "./sinkron-delta.js";
import { hapusLatarGambar, kecilkanBerkas, BATAS_BERKAS, BATAS_MENTAH, fmtUkuran, muatPdfjs } from "./gambar.js";
window.__islFile = { kecilkan: kecilkanBerkas, BATAS: BATAS_BERKAS, MENTAH: BATAS_MENTAH, fmt: fmtUkuran, pdfjs: muatPdfjs }; // pemampat unggahan, dipakai app-core.js
window.__islHapusLatar = hapusLatarGambar; // dipakai app-core.js dan sales.js untuk tanda tangan dan cap
import { toast } from "./ui.js";
import { absensiAktif } from "./fitur.js";
import "./riwayat.js";

/* Halaman yang dipulihkan dari riwayat (tombol kembali) bisa tampil dari memori tanpa memeriksa login lagi.
   Karena itu halaman dimuat ulang, supaya gerbang login berjalan lagi dan akun yang sudah keluar diarahkan ke halaman masuk. */
window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
const sisaHash = () => location.hash.slice(1).split("/").slice(1).map((x) => { try { return decodeURIComponent(x); } catch (_) { return ""; } }); // hash rusak (%E2%80) tidak boleh melempar
const RUTE = ["customer", "quotation", "performa", "laporan"];
const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

function tampilGalat(pesan) {
  const r = document.querySelector(".app-main");
  r.innerHTML = `<div style="padding:40px;max-width:640px"><h2 style="margin:0 0 8px">Halaman belum bisa dimuat</h2><p style="color:#5b6977;line-height:1.6">${pesan}</p><p><button class="mr-btn mr-btn--utama" id="boot-muat-ulang">Muat ulang</button> <a class="mr-btn" href="dashboard.html">Ke Beranda</a></p></div>`;
  r.querySelector("#boot-muat-ulang").addEventListener("click", () => location.reload()); // tanpa onclick: CSP skrip tanpa unsafe-inline
}
/* Skrip besar mulai diunduh sejak awal, bersamaan dengan data; dijalankan berurutan setelah data siap (pasangSkrip). */
const SKRIP_BESAR = ["js/logo.js", "js/formulir-lini.js", "js/pembuat-format.js", "js/sales.js", "js/dok-inti.js", "js/app-core.js"];
function pramuatSkrip() { SKRIP_BESAR.forEach((src) => { const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = src; document.head.appendChild(l); }); }
function pasangSkrip(src) { return new Promise((ok, gagal) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error("Gagal memuat " + src)); document.body.appendChild(s); }); }


/* Data Master Rate untuk modul quotation (window.__islMR). */
function bangunMR({ mr, ref }, user) {
  const urut = new Map(URUTAN_LINI.map((id, i) => [id, i]));
  return {
    tarif: mr.tarif.map((t) => ({ ...t, kunci: t.kunci || t.id })), vendor: mr.vendor, hargaStandar: mr.hargaStandar || [],
    lini: mr.lini.slice().sort((a, b) => (urut.get(a.id) ?? 99) - (urut.get(b.id) ?? 99) || String(a.nama || a.id).localeCompare(String(b.nama || b.id), "id")),
    satuan: mr.satuan, ref: { zona: [], lokasiDistribusi: [], depo: [], warehouse: [], openYard: [], ...ref, gagal: !!ref.gagal }, user: { email: user.email },
  };
}
/* Lonceng (notifikasi.js) membaca ulang data yang sama; ia memakai buku hasil login ini supaya ikut delta, bukan baca penuh. */
let bukuSiap;
const resetBuku = () => { window.__islBukuSinkron = null; window.__islBukuSiap = new Promise((ok) => { bukuSiap = ok; }); }; // login/ganti akun: buku akun lama tidak boleh terpakai
resetBuku();
const catatBuku = (d) => { window.__islBukuSinkron = d.buku; bukuSiap(); };
/* Setelah salinan lokal dipakai: ambil data terbaru dari server, lalu ganti isi layar dan buka simpan. */
async function segarkanDiBelakang(kunci, serverP, user) {
  try {
    const d = await serverP;
    window.__islMR = bangunMR(d, user);
    window.__ISL_DATA = d.fase2;
    window.__islMuatCU(d.fase2);
    window.__islMuatQT(d.fase2);
    simpanSalinan(kunci, d, penuhDari(d.buku));
    catatBuku(d);
    window.__islSegar = true;
    if (window.__islSeedJikaPerlu) window.__islSeedJikaPerlu();
    if (window.__islMigrasiAset) window.__islMigrasiAset(); // jalur salinan: migrasi TTD/cap setelah data server tiba
    const rapi = window.__islSegarkan ? window.__islSegarkan() : false;
    if (rapi) { bannerSinkron("Data terbaru dimuat", "ok"); setTimeout(() => { const el = document.getElementById("sinkron-banner"); if (el) el.hidden = true; }, 2500); }
    else bannerSinkron("Ada data terbaru. Selesaikan draf, lalu muat ulang halaman.", "info");
    window.dispatchEvent(new Event("isl:data-segar")); // Beranda menggambar ulang kartu dari data terbaru
  } catch (e) {
    console.error("Gagal memperbarui data dari server:", e);
    bannerSinkron("Gagal memperbarui dari server. Simpan diblokir sampai muat ulang halaman.", "gagal");
  }
}

/* Anggota tim Daily Job (peran dj): tidak memuat Master Rate, Customer, atau Quotation (aturan server juga menolaknya). Hanya modul Daily Job. */
function mulaiAnggotaDJ(user, profil) {
  window.__ISL_KELOLA = false;
  window.__ISL = { email: user.email, uid: user.uid, master: false, kelola: false, admin: false, sales: false, peran: "dj", nama: profil.nama || user.displayName || "" };
  const diDJ = () => location.hash.split("/")[0] === "#dailyjob"; // "#dailyjob/saring/backlog" dst. tetap dibaca modul
  const diAbsen = () => location.hash.split("/")[0] === "#absen"; // semua karyawan absen: #absen, #absen/saya, #absen/ajukan
  const tampil = () => {
    const absen = diAbsen();
    ["mr-root", "mr-kontainer", "nf-halaman", "st-root", "bd-root"].forEach((id) => document.getElementById(id)?.classList.add("hidden"));
    document.getElementById("dj-root")?.classList.toggle("hidden", absen);
    document.getElementById("modul-absen")?.classList.toggle("hidden", !absen);
    const h = document.querySelector(".app-topbar h1"); if (h) h.textContent = absen ? "Absen" : "Daily Job";
    document.title = (absen ? "Absen" : "Daily Job") + " — ISL HUB"; window.__rute = absen ? "absen" : "dailyjob"; renderNav("dailyjob");
  };
  const mulaiAbsen = () => import("./absensi-karyawan.js").then((m) => m.mulaiAbsen(user, profil)).catch((err) => { console.error(err); toast("Absen belum bisa dibuka. Muat ulang aplikasi.", "bahaya"); });
  const absenMati = () => { toast("Absensi sedang nonaktif.", "peringatan"); location.hash = "#dailyjob"; };
  window.addEventListener("hashchange", () => {
    if (diAbsen()) { absensiAktif().then((on) => { if (!diAbsen()) return; if (on) { tampil(); mulaiAbsen(); } else absenMati(); }); return; }
    if (!diDJ()) { location.hash = "#dailyjob"; return; }
    const dariAbsen = !document.getElementById("modul-absen")?.classList.contains("hidden"); tampil();
    if (dariAbsen || location.hash.includes("/")) import("./daily-job.js").then((m) => m.mulaiDailyJob(user, profil));
  });
  if (!diDJ() && !diAbsen()) location.hash = "#dailyjob";
  if (diAbsen()) absensiAktif().then((on) => { if (on) { tampil(); mulaiAbsen(); } else absenMati(); }); else tampil();
  import("./daily-job.js").then((m) => { m.mulaiDailyJob(user, profil); m.pasangPengingat(user, profil); }).catch((err) => { console.error(err); toast("Daily Job belum bisa dibuka. Muat ulang aplikasi.", "bahaya"); });
}

let mulai = false;
watchAuthState(
  async (user, profil) => {
    if (mulai) return; mulai = true; resetBuku();
    setTimeout(() => import("./passkey.js").then((m) => m.tawarkanBila(user)).catch(() => {}), 2500); // tawaran biometrik sekali setelah login sandi
    document.getElementById("user-email").textContent = labelAkun(user.email, user.displayName, profil); mulaiNamaAkun(user, profil);
    try {
      if (profil && profil.peran === "dj" && profil.status === "aktif" && !adaAksesLain(profil)) return mulaiAnggotaDJ(user, profil); // anggota tim: hanya Daily Job, tanpa memuat data lain
      pramuatSkrip();
      const master = adalahMaster(user.email);
      if (emailMasterBelumDiisi()) console.warn("EMAIL_MASTER belum diisi di config-akses.js: semua akun hanya bisa melihat.");
      const sales = adalahSales(profil);
      const admin = !!profil && profil.peran === "admin" && profil.status === "aktif";
      const kelola = master || admin; // pemilik atau admin: boleh mengurus Master Rate dan modal tarif
      const hrd = !!profil && profil.peran === "hrd" && profil.status === "aktif"; // HRD: hanya Beranda, Absensi, Pengaturan pribadi
      const pengurusAbsensi = master || admin || hrd; // pengurus Absensi (kontrak: absensi-teknis.md)
      window.__ISL_KELOLA = kelola;
      /* Layanan dari halaman Template per lini bisnis masuk ke Master Rate sebagai tarif baru tanpa vendor (belum_ditentukan). */
      const tarifTambah = async ({ lini, layanan, nama, satuanKode, ref, modal }) => {
        const kunci = buatKunci(lini, "belum_ditentukan", null, layanan, {}, satuanKode, null);
        const baris = { liniBisnisId: lini, vendorId: "belum_ditentukan", lokasiId: null, layanan, layananNama: nama, dimensi: {}, satuanKode, mataUang: "IDR", nilaiAsing: null, modal, hargaJualSaran: null, metodeHarga: null, hargaJualReferensi: ref, referensiSumber: ref != null ? "Template per lini bisnis" : null, customerId: null, berlakuDari: null, berlakuSampai: null, aktif: true, catatan: "Ditambahkan dari Template per lini bisnis." };
        const h = await MRDB.terapkanBanyak([{ jenis: "baru", kunci, baris }], { oleh: user.email, sumber: "template_tambah" });
        if (h.gagal.length) throw new Error(h.gagal[0].alasan);
        return { ...baris, kunci, id: kunci };
      };
      /* Modal yang diisi di quotation disetujui ikut masuk Master Rate: vendor (pilih yang ada atau buat draf), tarif, dan jual rekomendasi. */
      const modalKeMR = async ({ lini, vendorId, vendorBaru, layanan, nama, satuanKode, modal }) => {
        const m = window.__islMR; let vid = vendorId;
        if (!vid) {
          const dasar = slug(vendorBaru); let id = dasar, n = 2; while ((m.vendor || []).some((v) => v.id === id)) id = dasar + "_" + n++;
          const data = { nama: vendorBaru, namaLengkap: vendorBaru, jenisBadanUsaha: "", alamatKantor: "", mapsUrl: "", emailUmum: "", website: "", kontak: [], terminBayar: null, warnaHue: null, liniBisnis: [lini], aktif: true, status: "draf", catatan: "Dibuat otomatis dari quotation (modal diisi setelah disetujui).", pic: null, legalitas: [], tnc: [] };
          (m.vendor = m.vendor || []).push(await MRDB.simpanVendor(id, data, { baru: true, oleh: user.email })); vid = id;
        } else {
          const v = (m.vendor || []).find((x) => x.id === vid);
          if (v && !(v.liniBisnis || []).includes(lini)) Object.assign(v, await MRDB.simpanVendor(vid, { liniBisnis: [...(v.liniBisnis || []), lini] }, { baru: false, oleh: user.email }));
        }
        const kunci = buatKunci(lini, vid, null, layanan, {}, satuanKode, null), ada = (m.tarif || []).find((t) => t.kunci === kunci);
        let item = null;
        if (ada) {
          const p = [];
          if ((ada.modal ?? null) !== modal) p.push({ field: "modal", lama: ada.modal ?? null, baru: modal });
          if (p.length) item = { jenis: "ubah", kunci, perubahan: p, liniBisnisId: lini, vendorId: vid };
        } else item = { jenis: "baru", kunci, baris: { liniBisnisId: lini, vendorId: vid, lokasiId: null, layanan, layananNama: nama, dimensi: {}, satuanKode, mataUang: "IDR", nilaiAsing: null, modal, hargaJualSaran: null, metodeHarga: "tetap", hargaJualReferensi: null, referensiSumber: null, customerId: null, berlakuDari: null, berlakuSampai: null, aktif: true, catatan: "Ditambahkan dari quotation yang sudah disetujui." } };
        if (item) {
          const h = await MRDB.terapkanBanyak([item], { oleh: user.email, sumber: "quotation" });
          if (h.gagal.length) throw new Error(h.gagal[0].alasan);
          if (item.jenis === "baru") m.tarif.push({ ...item.baris, kunci, id: kunci, diperbaruiPada: new Date().toISOString(), diperbaruiOleh: user.email });
          else item.perubahan.forEach((c) => { ada[c.field] = c.baru; });
        }
        return { kunci, vendorId: vid };
      };
      window.__ISL = {
        email: user.email, master, kelola, admin, hariIni, uid: user.uid, sales, peran: (profil && profil.peran) || (master ? "master" : "lihat"), nama: (profil && profil.nama) || user.displayName || "", telepon: (profil && profil.telepon) || "", ttdSales: (profil && profil.ttd) || "", kodeSales: (profil && profil.kodeSales) || "",
        tulis: store.tulis, muatLengkapQt: store.muatLengkap, muatQtLama: store.muatQtLama, hapusQt: store.hapusEksplisit, statusQtLama: store.statusQtLama, unggahBlob: store.unggahBlob, diagnosa: store.diagnosa, buatLini: MRDB.buatJikaBelumAda, simpanMarkupLini: MRDB.simpanMarkupLini,
        tarifTambah, modalKeMR,
        navAktif: (id) => renderNav(id === "quotation" || id === "customer" || id === "performa" ? id : "customer"),
      };
      renderNav(RUTE.includes(location.hash.slice(1).split("/")[0]) ? location.hash.slice(1).split("/")[0] : "customer");
      // Data dibaca dari server (Master Rate dan Fase 2 bersamaan). Kalau ada salinan lokal dari kunjungan sebelumnya,
      // halaman tampil dari salinan dulu; server dibaca di belakang layar dan simpan diblokir sampai data itu tiba.
      const kunci = "app:" + user.uid + ":" + (master ? "m" : admin ? "a" : sales ? "s" : "l");
      // dasar = buku dari salinan lokal: koleksi yang ada di buku hanya mengunduh dokumen berubah (sinkron-delta.js)
      const ambilServer = async (dasar) => {
        const buku = bukaBuku(dasar);
        const [[mr, ref], fase2] = await Promise.all([
          Promise.all([MRDB.muatSemua({ buku }), MRDB.muatReferensi({ buku }).catch(() => ({ zona: [], lokasiDistribusi: [], depo: [], warehouse: [], openYard: [], gagal: true }))]),
          store.muatSemua({ master, sales, admin, uid: user.uid, buku }),
        ]);
        return { mr, ref, fase2, buku: buku.ekspor() };
      };
      const pasangData = (d) => { window.__islMR = bangunMR(d, user); window.__ISL_DATA = d.fase2; };
      /* Koleksi yang ditolak aturan untuk akun ini: sebutkan namanya, halaman lain tetap berjalan. */
      /* Akun yang aksesnya sengaja dibatasi (ada modul bernilai 0) wajar ditolak di sebagian koleksi: tanpa peringatan. Selain itu peringatan tampil 10 detik lalu hilang sendiri. */
      const tampilkanTidakTerbaca = () => {
        const t = window.__islTidakTerbaca; if (!t || !t.size) return;
        const dibatasi = !!profil && !!profil.akses && Object.values(profil.akses).some((v) => v === 0);
        if (dibatasi) { console.info("Koleksi di luar akses akun ini:", [...t].join(", ")); return; }
        bannerSinkron("Sebagian data tidak bisa dibaca akun ini. Beri tahu pemilik bila ada yang kurang.", "info", 10);
      };
      const salinan = await ambilSalinan(kunci);
      window.__islSegar = false; window.__islDataSiap = false; window.__islDataGalat = false; // simpan tertahan sampai data server tiba; app-core membaca ini saat dimuat
      if (window.ISLCadangan && master) window.ISLCadangan.daftarSumber("fase2", () => { const d = window.__ISL_REG ? window.__ISL_REG.ambil() : null; if (d) d.qt_quotations = d.qt_quotations.filter((q) => !q._ringkas); return d; });
      const sinyal = (n) => window.dispatchEvent(new Event(n));
      const batas = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("Waktu habis memuat data")), 30000))]);
      let nSkrip = 0, skripP = null; // skrip dijalankan berurutan; yang sudah terpasang tidak diulang saat "Coba lagi"
      const muatSkrip = () => skripP || (skripP = (async () => { while (nSkrip < SKRIP_BESAR.length) { await pasangSkrip(SKRIP_BESAR[nSkrip]); nSkrip++; } })().catch((e) => { skripP = null; throw e; }));
      const terapkan = (d) => { pasangData(d); window.__islMuatCU(d.fase2); window.__islMuatQT(d.fase2); }; // app-core dimuat sebelum data ada, jadi dipanggil eksplisit
      const tandaiSiap = () => { window.__islDataSiap = true; window.__islDataGalat = false; MRDB.muatPolaSk().then((p) => { window.__islSkPola = p; }).catch(() => {}); sinyal("isl:data-siap"); };
      /* Data dan skrip besar diambil bersamaan; rute tidak menunggu (kerangka tampil sampai isl:data-siap). */
      const siapkan = async () => {
        window.__islDataGalat = false; sinyal("isl:data-memuat");
        /* Gagal sesaat (jaringan baru tersambung, server lambat) dicoba sekali lagi otomatis sebelum galat ditampilkan. */
        for (let ke = 1; ke <= 2; ke++) {
          const serverP = batas(ambilServer(salinan && salinan.buku)); serverP.catch(() => {});
          try {
            if (salinan) {
              await muatSkrip(); terapkan(salinan); bannerSinkron("Menampilkan data tersimpan. Memperbarui dari server…", "info", 10); tampilkanTidakTerbaca(); tandaiSiap();
              segarkanDiBelakang(kunci, serverP, user);
            } else {
              const [d] = await Promise.all([serverP, muatSkrip()]);
              terapkan(d); simpanSalinan(kunci, d, penuhDari(d.buku)); catatBuku(d); window.__islSegar = true;
              if (window.__islSeedJikaPerlu) window.__islSeedJikaPerlu();
              if (window.__islMigrasiAset) window.__islMigrasiAset();
              tampilkanTidakTerbaca(); tandaiSiap();
            }
            return;
          } catch (e) {
            console.error("Data belum termuat (percobaan " + ke + "):", e);
            if (ke < 2 && !window.__islDataSiap) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
            window.__islDataGalat = true; sinyal("isl:data-galat"); return;
          }
        }
      };
      window.__islCobaLagi = siapkan;
      /* Halaman yang dulu berdiri sendiri (Beranda, Master Rate, Pengaturan) sekarang rute di dalam shell ini.
         Pindah menu tidak lagi memuat ulang halaman, sehingga tidak ada layar kosong dan jeda besar. */
      const MODUL = {
        beranda: { kontainer: "bd-root", muat: () => import("./dashboard.js"), mulai: "mulaiBeranda", judul: "Beranda" },
        "master-rate": { kontainer: "mr-kontainer", muat: () => import("./master-rate.js"), mulai: "mulaiMR", judul: "Master Rate" },
        pemberitahuan: { kontainer: "nf-halaman", muat: () => import("./pemberitahuan.js"), mulai: "mulaiPemberitahuan", judul: "Pemberitahuan" },
        dailyjob: { kontainer: "dj-root", muat: () => import("./daily-job.js"), mulai: "mulaiDailyJob", judul: "Daily Job" },
        legal: { kontainer: "lg-root", muat: () => import("./legal.js"), mulai: "mulaiLegal", judul: "Legal" },
        absen: { kontainer: "modul-absen", muat: () => import("./absensi-karyawan.js"), mulai: "mulaiAbsen", judul: "Absen" }, // semua akun aktif; #absen/saya dan #absen/ajukan dibaca modulnya
        absensi: { kontainer: "modul-absensi", muat: () => import("./absensi-admin.js"), mulai: "mulaiAbsensi", judul: "Absensi" }, // pengurus saja
        pengaturan: { kontainer: "st-root", muat: () => import("./pengaturan.js"), mulai: "mulaiPengaturan", judul: "Pengaturan" },
      };
      const KONTAINER_CUSTOMER = ["cu-root", "qt-root", "lp-root", "lr-root", "pf-root"];
      /* Kerangka "Memuat data…" untuk rute yang butuh data Master Rate/Quotation sebelum data siap. */
      const dm = document.createElement("div"); dm.id = "dm-root"; dm.className = "app-content mr hidden"; document.getElementById("bd-root").after(dm);
      const butuhData = (id) => id === "master-rate" || !MODUL[id];
      const JUDUL_DATA = { customer: "Customer", quotation: "Quotation", laporan: "Laporan Order dan Laba", rekap: "Lembar Rekap", performa: "Dashboard Performa", "master-rate": "Master Rate" };
      const gambarMuat = () => {
        if (dm.classList.contains("hidden")) return;
        const kartu = '<div class="dm-kartu"><span class="dm-sk" style="width:55%;height:14px"></span><span class="dm-sk" style="width:80%;height:12px"></span><span class="dm-sk" style="width:35%;height:12px"></span></div>'.repeat(5);
        dm.innerHTML = window.__islDataGalat
          ? '<div class="mr-galat" role="alert">Data quotation belum termuat. Periksa koneksi lalu coba lagi.</div><p><button type="button" class="mr-btn mr-btn--utama" data-dm="ulang">Coba lagi</button></p>'
          : `<div class="dm-redup" role="status">${dm.dataset.teks}</div>${kartu}`;
      };
      dm.addEventListener("click", (e) => { if (e.target.closest("[data-dm=ulang]") && window.__islCobaLagi) { window.__islCobaLagi(); gambarMuat(); } });
      const tampilMuat = (id, teks) => {
        window.__rute = id;
        [...KONTAINER_CUSTOMER, ...Object.values(MODUL).map((x) => x.kontainer)].forEach((k) => document.getElementById(k)?.classList.add("hidden"));
        dm.dataset.teks = teks; dm.classList.remove("hidden"); gambarMuat();
        const h = document.querySelector(".app-topbar h1"); if (h) h.textContent = JUDUL_DATA[id] || "Customer";
        document.title = (JUDUL_DATA[id] || "Customer") + " — ISL HUB"; renderNav(id === "quotation" || id === "performa" || id === "master-rate" ? id : "customer");
      };
      ["isl:data-memuat", "isl:data-galat"].forEach((n) => window.addEventListener(n, gambarMuat));
      window.addEventListener("isl:data-siap", () => { if (butuhData(location.hash.slice(1).split("/")[0])) rute(); });
      const tampilModul = (id) => {
        const m = MODUL[id];
        window.__rute = id;
        KONTAINER_CUSTOMER.forEach((k) => document.getElementById(k)?.classList.add("hidden"));
        Object.values(MODUL).forEach((x) => document.getElementById(x.kontainer)?.classList.toggle("hidden", x.kontainer !== m.kontainer));
        const h = document.querySelector(".app-topbar h1"); if (h) h.textContent = m.judul;
        document.title = m.judul + " — ISL HUB";
        renderNav(id === "absen" ? "beranda" : id);
        m.muat().then((mod) => mod[m.mulai](user, profil)).catch((err) => { console.error(err); toast("Halaman belum bisa dibuka. Muat ulang aplikasi.", "bahaya"); });
      };
      const rute = () => {
        dm.classList.add("hidden");
        const id = location.hash.slice(1).split("/")[0]; // "#master-rate/tarif-vendor": bagian setelah "/" dibaca halaman itu sendiri
        if (hrd && !["beranda", "absen", "absensi", "pengaturan"].includes(id)) { location.hash = "#beranda"; return; } // HRD tidak membuka modul lain
        if (id === "absensi" && !pengurusAbsensi) { location.hash = "#beranda"; return; }
        if (MODUL[id]) {
          if (sales && id !== "beranda" && id !== "dailyjob" && id !== "pengaturan" && id !== "legal" && id !== "absen") { location.hash = "#quotation"; return; } // akun sales tidak punya menu ini
          if (id === "legal" && !kelola && !sales) { location.hash = "#beranda"; return; } // Legal: master, admin, dan sales (MOM)
          if (id === "pemberitahuan" && !kelola) { location.hash = "#beranda"; return; } // halaman penuh hanya untuk master dan admin
          if (id === "master-rate" && !window.__islDataSiap) return tampilMuat(id, "Memuat data…");
          if (id === "absen") return absensiAktif().then((on) => { if (location.hash.slice(1).split("/")[0] !== "absen") return; if (on) tampilModul(id); else { toast("Absensi sedang nonaktif.", "peringatan"); location.hash = "#beranda"; } });
          return tampilModul(id);
        }
        Object.values(MODUL).forEach((x) => document.getElementById(x.kontainer)?.classList.add("hidden"));
        /* Dashboard Performa untuk pemilik, admin, dan sales. */
        const sisa = sisaHash(); // dibaca sebelum __pindahHalaman merapikan hash
        const ok = RUTE.includes(id) && id !== "performa" && (id !== "laporan" || kelola || sales); // Dashboard Performa ditutup (19 Nov 2026); kode dan data tetap ada. Laporan: master, admin, sales
        if (!window.__islDataSiap) return tampilMuat(ok ? id : "customer", id === "quotation" ? "Memuat data quotation…" : "Memuat data…");
        window.__rute = ok ? id : "customer";
        window.__pindahHalaman(ok ? id : "customer");
        if (ok && window.__islDeepLink) window.__islDeepLink(id, sisa); // sisa hash: saringan atau form baru
      };
      import("./daily-job.js").then((m) => m.pasangPengingat(user, profil)).catch(() => {}); // pengingat catat job 09.00, 14.00, 17.00
      window.addEventListener("hashchange", rute); rute(); if (!hrd) siapkan(); // rute tampil dulu (kerangka), data menyusul; HRD tidak membaca data Master Rate/Quotation (aturan server menolaknya)
    } catch (e) {
      console.error(e);
      /* Akun yang belum diizinkan aturan server (mis. aturan admin belum di-deploy) dijelaskan dengan bahasa biasa. */
      const izin = e && (e.code === "permission-denied" || /permission|insufficient|false for '(list|get)'/i.test(String(e.message || "")));
      /* Aturan server menolak token yang login-nya lebih dari 24 jam 10 menit lalu. Kalau begitu, cukup masuk ulang. */
      if (izin && auth.currentUser) {
        try {
          const tok = await auth.currentUser.getIdTokenResult();
          if (Date.now() - Date.parse(tok.authTime) > 24 * 60 * 60 * 1000 + 10 * 60 * 1000) { await logoutUser(); location.href = "index.html"; return; }
        } catch (_) { /* abaikan: tampilkan pesan biasa */ }
      }
      tampilGalat(izin
        ? "Akun ini belum diizinkan membaca sebagian data di server. Pemilik perlu memasang aturan Firestore dan Storage terbaru: <code>firebase deploy --only firestore:rules,storage</code>, lalu muat ulang."
        : "Terjadi kendala saat memuat data: " + String(e.message || e).replace(/</g, "&lt;") + "<br>Cek koneksi internet dan pastikan aturan Firestore dan Storage sudah dipasang.");
    }
  },
  () => { window.location.href = "index.html"; }
);
