// Pengaturan > Fitur aplikasi (master dan admin): saklar Absensi di pengaturan/fitur (rules: baca publik, tulis isKelola).
import { e, toast, konfirmasi } from "./ui.js";
import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { catatAbsensi } from "./fitur.js";

let root = null, ctx = { uid: "", nama: "" }, d = null, galat = "", sibuk = false; // d: dokumen terbaca ({} bila belum ada); null = memuat
const tglJam = (t) => { const x = t && t.toDate ? t.toDate() : t ? new Date(t) : null; return x && !isNaN(x) ? `<span>${e(x.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }))}</span> <span data-no-i18n>${e(x.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }))}</span>` : ""; }; // tanggal diterjemahkan i18n.js, jam tidak

function html() {
  const on = !!(d && d.absensi === true), terakhir = d && d.diubahOlehNama && d.diubah ? `<p class="fi-akhir mr-sub"><span>Terakhir diubah</span> <span data-no-i18n>${e(d.diubahOlehNama)}</span> · ${tglJam(d.diubah)}</p>` : "";
  return `<h3>Fitur aplikasi</h3><p class="mr-sub">Nyalakan atau matikan fitur untuk semua akun. Hanya master dan admin.</p>
    ${galat ? `<div class="mr-galat" role="alert">${e(galat)}</div>` : ""}
    <div class="fi-baris"><div class="fi-teks"><div class="fi-judul"><b>Absensi</b><span class="fi-chip${on ? " is-on" : ""}">${on ? "Aktif" : "Nonaktif"}</span></div><small class="mr-sub">Absen masuk/pulang dengan foto dan lokasi, dinas luar, laporan kehadiran.</small></div>
      <button type="button" class="fi-sw${on ? " is-on" : ""}" role="switch" aria-checked="${on}" aria-label="Absensi" data-fi="absensi" ${d && !sibuk ? "" : "disabled"}><i></i></button></div>
    <ul class="fi-dampak"><li>Disembunyikan: tombol Absen hari ini (login, Daily Job), kartu Absen di Beranda, menu Absensi untuk pengurus.</li><li>Pengingat absen, setuju otomatis, dan penandaan "tidak hadir" berhenti.</li><li>Data, zona, dan template jadwal tetap tersimpan; aktifkan lagi kapan saja.</li></ul>${terakhir}`;
}
const segar = () => { if (root && root.isConnected) root.innerHTML = html(); };

/** Dipanggil tiap render Pengaturan; el = kartu Fitur aplikasi. info: { uid, nama }. */
export async function isiFitur(el, info) {
  root = el; ctx = info; segar();
  if (!el._pasang) { el._pasang = true; el.addEventListener("click", aksi); }
  if (d) return;
  try { const s = await getDoc(doc(db, "pengaturan", "fitur")); d = s.exists() ? s.data() : {}; galat = ""; }
  catch (er) { galat = "Pengaturan fitur belum bisa dibaca. Periksa koneksi, lalu buka ulang bagian ini."; d = {}; }
  segar();
}
async function aksi(ev) {
  const t = ev.target.closest('[data-fi="absensi"]'); if (!t || !d || sibuk) return;
  const nyala = !(d.absensi === true);
  if (nyala && !(await konfirmasi("Aktifkan Absensi?", "Karyawan mulai melihat tombol absen dan menerima pengingat.", "Aktifkan"))) return;
  sibuk = true; segar();
  try {
    const baru = { absensi: nyala, diubah: serverTimestamp(), diubahOleh: ctx.uid, diubahOlehNama: ctx.nama || "Admin" };
    await setDoc(doc(db, "pengaturan", "fitur"), baru);
    d = { ...baru, diubah: new Date() }; galat = ""; catatAbsensi(nyala);
    toast(nyala ? "Absensi diaktifkan." : "Absensi dinonaktifkan.");
  } catch (er) { console.error(er); toast("<b>Pengaturan belum tersimpan.</b> Periksa koneksi, lalu coba lagi.", "bahaya"); }
  sibuk = false; segar();
}
