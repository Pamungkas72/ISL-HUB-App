// Absensi sisi karyawan (semua akun aktif): layar absen masuk/pulang (kamera depan + GPS + peta zona), formulir dinas luar, Kehadiran saya.
// Rute: #absen, #absen/saya, #absen/ajukan. Absen dan dinas ditulis hanya lewat Cloud Function (absenMasuk, absenPulang, ajukanDinas); kontrak: docs/kesepakatan/absensi-teknis.md.
import { app, db } from "./firebase-config.js";
import { collection, doc, getDoc, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { getStorage, ref as sRef, uploadBytes } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { e, toast, konfirmasi } from "./ui.js";
import { muatLeaflet, petaPin, alamatIkutPin, panggil, warnaTema } from "./peta-pin.js";
import { pasangKamera } from "./absensi-kamera.js";
import { perkecilGambar } from "./gambar.js";
import * as Push from "./absensi-push.js";
import { layarWifi } from "./absensi-wifi.js";
import { MULAI_FITUR } from "./absensi-admin-hitung.js";

const TZ = "Asia/Jakarta", MAKS_AKURASI = 100, MAKS_LAMPIRAN = 5, BATAS_LAMPIRAN = 5 * 1024 * 1024;
const TPL_BAWAAN = { id: "kantor", nama: "Kantor", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: false };
const STATUS = { tepat: ["Tepat waktu", "ok"], terlambat: ["Terlambat", "warn"], dinas: ["Dinas luar", "info"], lembur: ["Lembur", "info"], tidak_hadir: ["Tidak hadir", "bahaya"] };
const LEMBUR_ST = { menunggu: ["Lembur menunggu", "warn"], disetujui: ["Lembur disetujui", "ok"], ditolak: ["Lembur ditolak", "bahaya"] };
const DINAS_ST = { menunggu: ["Menunggu", "warn"], disetujui: ["Disetujui", "ok"], ditolak: ["Ditolak", "bahaya"] };
const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/* ---------- waktu (selalu Asia/Jakarta, sama dengan server) ---------- */
const keDate = (v) => (!v ? null : v.toDate ? v.toDate() : v.seconds !== undefined ? new Date(v.seconds * 1000) : new Date(v));
const hariIni = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const jamStr = (v) => { const d = keDate(v); return d && !isNaN(d) ? new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d) : ""; };
const menitHari = (v) => { const d = keDate(v); if (!d || isNaN(d)) return null; const [h, m] = jamStr(d).split(/[.:]/).map(Number); return h * 60 + m; };
const dow = (tgl) => new Date(tgl + "T12:00:00Z").getUTCDay() || 7;
const tambahHari = (tgl, n) => new Date(new Date(tgl + "T12:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
const tglPanjang = (tgl) => new Date(tgl + "T12:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const namaHari = (tgl) => NAMA_HARI[new Date(tgl + "T12:00:00Z").getUTCDay()];
/** Epoch ms dari tanggal + jam dinding WIB (sama dengan msWib di server). */
const msWib = (tgl, hhmm) => Date.parse(`${tgl}T${String(hhmm).padStart(5, "0")}:00+07:00`);
const malam = (t) => menitDari(t.selesai) <= menitDari(t.mulai);
const selesaiMs = (tgl, t) => msWib(malam(t) ? tambahHari(tgl, 1) : tgl, t.selesai);
/** Batas absen pulang: 00:00 hari berikutnya, atau selesai + 6 jam untuk shift lewat tengah malam. */
const batasPulangMs = (tgl, t) => (malam(t) ? selesaiMs(tgl, t) + 6 * 36e5 : msWib(tambahHari(tgl, 1), "00:00"));
/** Tanggal dokumen absen masuk: shift malam, masuk setelah 00:00 sebelum jam selesai = milik kemarin (sama dengan server). */
const tanggalDokMasuk = (t, now = new Date()) => (malam(t) && menitHari(now) < menitDari(t.selesai) ? tambahHari(hariIni(now), -1) : hariIni(now));
const titik = (hhmm) => String(hhmm || "").replace(":", ".");
const menitDari = (hhmm) => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
const hhmmDari = (mnt) => `${String(Math.floor(mnt / 60) % 24).padStart(2, "0")}.${String(mnt % 60).padStart(2, "0")}`;
const fmtJarak = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", ",")} km` : `${Math.round(m)} m`);
const jarakM = (a, b) => { const R = 6371000, r = (x) => (x * Math.PI) / 180, dl = r(b.lat - a.lat), dg = r(b.lng - a.lng), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

/* ---------- data ---------- */
const bacaDok = async (kol, id) => { const s = await getDoc(doc(db, kol, id)); return s.exists() ? { id: s.id, ...s.data() } : null; };
const bacaKol = async (kol, uid) => (await getDocs(query(collection(db, kol), where("uid", "==", uid)))).docs.map((d) => ({ id: d.id, ...d.data() }));

/** Jadwal, zona, dan status absen hari ini untuk akun uid. Dipakai layar absen dan kartu Beranda. */
async function muatDasar(uid) {
  const tgl = hariIni(), kmr = tambahHari(tgl, -1);
  const [pen, set, semuaZona] = await Promise.all([bacaDok("absensi_penugasan", uid), bacaDok("pengaturan", "absensi"), getDocs(collection(db, "absensi_zona")).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() })))]);
  const gabung = (d) => { const t = { ...TPL_BAWAAN, ...(d || {}) }; if (!Array.isArray(t.hari) || !t.hari.length) t.hari = TPL_BAWAAN.hari; return t; };
  const tpl = gabung(await bacaDok("absensi_template", (pen && pen.templateId) || "kantor"));
  const tglDok = tanggalDokMasuk(tpl);
  const [hari, kemarin, dinasSaya] = await Promise.all([bacaDok("absensi", `${uid}_${tglDok}`), tglDok === kmr ? null : bacaDok("absensi", `${uid}_${kmr}`), bacaKol("absensi_dinas", uid)]);
  const tplDari = async (d) => (!d || !d.templateId || d.templateId === tpl.id ? tpl : gabung(await bacaDok("absensi_template", d.templateId)));
  // dokumen yang masih boleh absen pulang: sudah masuk, belum pulang, belum ditutup, dan belum lewat batas (shift malam bisa dokumen kemarin)
  let dokPulang = null, tplPulang = tpl;
  for (const d of [hari, kemarin]) {
    const t = d && d.masuk && !d.pulang && !d.dibatalkan && d.pulangStatus !== "tidak_absen" ? await tplDari(d) : null;
    if (t && Date.now() < (d.lemburMulai ? selesaiMs(d.tanggal, t) + 12 * 36e5 : batasPulangMs(d.tanggal, t))) { dokPulang = d; tplPulang = t; break; }
  }
  const zonas = tpl.zonaIds && tpl.zonaIds.length ? semuaZona.filter((z) => tpl.zonaIds.includes(z.id)) : semuaZona; // jadwal tanpa daftar zona: semua zona
  const dinasTgl = dinasSaya.filter((d) => d.tanggal === tglDok);
  return { tgl, tglDok, tpl, zonas, semuaZona, toleransi: Number(set && set.toleransi) || 15, hari, dokPulang, tplPulang, dinasSaya, dinasHariIni: dinasTgl.find((d) => d.status === "menunggu" || d.status === "disetujui") || null, dinasDitolak: dinasTgl.some((d) => d.status === "ditolak"), libur: !tpl.hari.includes(dow(tglDok)) };
}

/** Ringkasan untuk kartu Absen hari ini di Beranda. */
export async function ringkasHariIni(uid) {
  const B = await muatDasar(uid), h = B.dokPulang || (B.hari && !B.hari.dibatalkan ? B.hari : null);
  return { libur: B.libur && !B.dokPulang, tpl: B.tpl, toleransi: B.toleransi, masuk: h && h.masuk ? jamStr(h.masuk.jam) : "", pulang: h && h.pulang ? jamStr(h.pulang.jam) : "", status: h ? h.status : "", dibatalkan: !!(B.hari && B.hari.dibatalkan), dinas: B.dinasHariIni ? B.dinasHariIni.namaTujuan : "" };
}

/* ---------- keadaan layar ---------- */
const S = { u: null, nama: "", root: null, no: 0, kam: null, peta: null, form: null, jam: 0, mode: "masuk", lok: null, lokGalat: "", cari: false, ev: null, paksaDinas: false, terunggah: {}, kirim: false, B: null, pasang: false, timer: 0 };
const $ = (s) => S.root.querySelector(s);
const chip = (teks, jenis = "netral") => `<span class="abs-chip abs-chip--${jenis}">${e(teks)}</span>`;

function bersih() {
  if (S.kam) S.kam.henti(); if (S.peta) { try { S.peta.m.remove(); } catch (_) { /* sudah dilepas */ } } if (S.form) S.form.hentikan();
  clearInterval(S.jam); S.kam = S.peta = S.form = null; S.lok = null; S.lokGalat = ""; S.cari = false; S.ev = null; S.paksaDinas = false; S.kirim = false;
}
const rute = () => { const [a, b] = location.hash.slice(1).split("/"); return a === "absen" ? b || "" : null; };
const ke = (h) => { location.hash = h; };

export async function mulaiAbsen(user, profil) {
  S.u = user; S.nama = (profil && profil.nama) || user.displayName || "Karyawan"; S.root = document.getElementById("modul-absen"); if (!S.root) return;
  if (!S.pasang) {
    S.pasang = true;
    addEventListener("hashchange", () => { if (rute() === null) return bersih(); jadwal(); });
    addEventListener("pagehide", bersih);
    S.root.addEventListener("click", klik);
  }
  Push.jagaPush(user.uid);
  jadwal();
}
const jadwal = () => { clearTimeout(S.timer); S.timer = setTimeout(gambar, 0); };

async function gambar() {
  const no = ++S.no, sub = rute(); if (sub === null || !S.root) return;
  bersih(); S.root.innerHTML = `<div class="abs"><div class="abs-muat" role="status"><i></i><i></i><i></i><span>Memuat…</span></div></div>`;
  try { S.B = await muatDasar(S.u.uid); } catch (er) { if (no !== S.no) return; console.warn(er); S.root.innerHTML = `<div class="abs"><div class="mr-galat" role="alert">Data absensi belum termuat. Periksa koneksi lalu coba lagi.</div><p><button type="button" class="abs-btn abs-btn--utama" data-abs="ulang">Coba lagi</button></p></div>`; return; }
  if (no !== S.no) return;
  S.mode = "masuk";
  if (sub === "saya") return layarSaya(no);
  if (sub === "ajukan") return layarAjukan();
  layarAbsen();
}

const kepala = (judul, { kembali = "", jam = true } = {}) => `<header class="abs-kepala">${kembali ? `<button type="button" class="abs-kembali" data-abs="kembali" data-ke="${kembali}" aria-label="Kembali"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>` : ""}<div class="abs-kepala__t"><small>ISL Hub · <span>${e(namaHari(S.B.tgl))}</span>, <span>${e(tglPanjang(S.B.tgl))}</span></small><h2>${e(judul)}</h2></div>${jam ? `<span class="abs-jam" data-abs-jam>${e(jamStr(new Date()))}</span>` : ""}</header>`;
const jadwalHtml = () => { const t = S.B.tpl; return `<p class="abs-jadwal"><span>Jadwal</span> <b>${e(t.nama)}</b> <span>${e(titik(t.mulai))}–${e(titik(t.selesai))}</span>${t.bebasLokasi ? ` <span>semua lokasi</span>` : ""} <span>toleransi ${S.B.toleransi} menit</span></p>`; };
function jalankanJam() { clearInterval(S.jam); const t = () => { const el = S.root.querySelector("[data-abs-jam]"); if (el) el.textContent = jamStr(new Date()); }; S.jam = setInterval(t, 20000); }

/* ---------- layar absen ---------- */
async function layarAbsen() {
  const B = S.B, h = B.hari, no = S.no;
  const huruf = (isi) => { S.root.innerHTML = `<div class="abs">${kepala("Absen hari ini", { kembali: "#beranda" })}${jadwalHtml()}${isi}</div>`; jalankanJam(); };
  const tangani = await layarWifi({ root: S.root, B, huruf: (isi, judul) => { S.root.innerHTML = `<div class="abs">${kepala(judul, { kembali: "#beranda" })}${jadwalHtml()}${isi}</div>`; jalankanJam(); }, masihAktif: () => no === S.no && rute() === "", muatUlang: jadwal, alurLama: alurAbsen, jam: jamStr, titik, selesaiMs, tglPanjang, tambahHari, absenSaya: () => bacaKol("absensi", S.u.uid), unggahBanyak: (folder, berkas) => unggahLampiran(S.u.uid, berkas, folder) });
  if (tangani || no !== S.no) return;
  if (h && h.dibatalkan) return huruf(blokDibatalkan());
  if (B.dokPulang) return huruf(blokTercatat(B.dokPulang));
  if (h && h.masuk) return huruf(blokLengkap(h)); // sudah pulang, atau ditutup tanpa absen pulang
  if (B.libur) return huruf(`<section class="abs-kartu abs-kartu--tengah"><h3>Hari ini bukan hari kerja</h3><p class="abs-ket">Jadwal Anda tidak mengharuskan absen hari ini. Tombol absen muncul lagi di hari kerja.</p><button type="button" class="abs-btn abs-btn--garis" data-abs="saya">Kehadiran saya</button></section>`);
  alurAbsen("masuk");
}
const lokasiTeks = (h) => { const z = S.B.semuaZona.find((x) => x.id === (h.masuk && h.masuk.zonaId)); return h.status === "dinas" ? "Dinas luar" : z ? z.nama : h.masuk && h.masuk.zonaId ? "Zona" : "Lokasi bebas"; };
function blokTercatat(h) {
  const dn = h.dinasId ? S.B.dinasSaya.find((d) => d.id === h.dinasId) : S.B.dinasHariIni, [lab, jenis] = STATUS[h.status] || STATUS.tepat, batas = hhmmDari(menitDari(S.B.tpl.mulai) + S.B.toleransi);
  const ket = h.status === "dinas" ? `<span>Dinas luar</span> · <span>${e(dn ? dn.namaTujuan : "")}</span>${dn ? ` · <span>${dn.status === "disetujui" ? "disetujui HRD" : "menunggu HRD, otomatis disetujui 14.00"}</span>` : ""}`
    : `<span>${e(lokasiTeks(h))}</span> · <span>${h.status === "terlambat" ? `terlambat ${h.telatMenit || 0} menit` : `tepat waktu (batas ${batas})`}</span>`;
  const tp = S.B.tplPulang, awal = Date.now() < selesaiMs(h.tanggal, tp);
  return `<section class="abs-kartu abs-tercatat abs-tercatat--${jenis}"><b>Absen masuk tercatat</b><div class="abs-besar">${e(jamStr(h.masuk.jam))}</div><div class="abs-ket">${ket}</div></section>
  <section class="abs-kartu"><h3>Absen pulang</h3><p class="abs-ket"><span>${awal ? `Pulang sebelum ${e(titik(tp.selesai))} perlu konfirmasi dan dicatat sebagai pulang awal.` : "Jam kerja sudah selesai. Absen pulang sekarang."}</span> <span>Pengingat dikirim saat jam selesai dan 30 menit sesudahnya.</span></p><button type="button" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="mulai-pulang">Absen pulang</button></section>
  <button type="button" class="abs-btn abs-btn--garis abs-btn--blok" data-abs="saya">Kehadiran saya</button>`;
}
function blokLengkap(h) {
  const a = menitHari(h.masuk.jam), b = h.pulang ? menitHari(h.pulang.jam) : null, d = a !== null && b !== null && b >= a ? `${Math.floor((b - a) / 60)}j ${(b - a) % 60}m` : "–";
  const cat = !h.pulang ? chip("Tanpa pulang", "bahaya") : h.pulangStatus === "awal" ? chip("Pulang awal", "warn") : chip("Lengkap", "ok");
  return `<section class="abs-kartu"><div class="abs-baris"><h3>Absen hari ini</h3>${cat}</div><div class="abs-tiga"><div><small>Jam masuk</small><b>${e(jamStr(h.masuk.jam))}</b></div><div><small>Jam pulang</small><b>${e(h.pulang ? jamStr(h.pulang.jam) : "–")}</b></div><div><small>Durasi</small><b>${e(d)}</b></div></div></section><button type="button" class="abs-btn abs-btn--garis abs-btn--blok" data-abs="saya">Kehadiran saya</button>`;
}
function blokDibatalkan() {
  const dn = S.B.dinasSaya.find((d) => d.tanggal === S.B.tgl && d.status === "ditolak");
  return `<div class="abs-alert abs-alert--bahaya" role="alert"><b>Dinas luar ditolak HRD</b><span>${dn && dn.catatanHrd ? `<span>Alasan:</span> <span data-no-i18n>${e(dn.catatanHrd)}.</span> ` : ""}<span>Kembali ke kantor dan absen ulang. Tidak dihitung terlambat.</span></span></div><button type="button" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="ulang-absen">Absen ulang di kantor</button>`;
}

/* ---------- alur absen (kamera + lokasi + kirim) ---------- */
function alurAbsen(mode) {
  S.mode = mode; const pulang = mode === "pulang";
  S.root.innerHTML = `<div class="abs">${kepala(pulang ? "Absen pulang" : "Absen masuk", { kembali: pulang ? "#absen" : "#beranda" })}${jadwalHtml()}<div id="abs-tawar"></div>
  <div class="abs-grid"><section class="abs-kartu"><h3>Foto</h3><div id="abs-kam"></div></section>
  <section class="abs-kartu"><h3>Lokasi</h3><div id="abs-peta" class="abs-peta" data-no-i18n></div><div id="abs-status" class="abs-status" role="status"></div><button type="button" class="abs-btn abs-btn--garis abs-btn--blok" data-abs="lokasi">Perbarui lokasi</button></section></div>
  <section id="abs-dinas" class="abs-kartu" hidden></section>
  <p id="abs-hint" class="abs-hint" role="status"></p>
  <button type="button" id="abs-kirim" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="kirim" disabled>${pulang ? "Kirim absen pulang" : "Kirim absen masuk"}</button></div>`;
  jalankanJam(); tawarPush();
  S.kam = pasangKamera($("#abs-kam"), { onUbah: gambarKirim });
  gambarPeta(); cariLokasi(); gambarStatus(); gambarKirim();
}
function tawarPush() {
  if (!Push.perluDitawari(S.u.uid)) return;
  const w = $("#abs-tawar"); Push.tandaiDitawari(S.u.uid);
  w.innerHTML = `<div class="abs-tawar"><div><b>Aktifkan pengingat absen pulang?</b><span>Notifikasi dikirim saat jam kerja selesai dan 30 menit sesudahnya.</span></div><div class="abs-tawar__aksi"><button type="button" class="abs-btn abs-btn--utama" data-abs="push-ya">Aktifkan</button><button type="button" class="abs-btn abs-btn--garis" data-abs="push-tidak">Nanti saja</button></div></div>`;
}

function cariLokasi() {
  S.lok = null; S.lokGalat = ""; S.cari = true; S.ev = null; gambarStatus(); gambarKirim();
  const no = S.no;
  if (!navigator.geolocation) { S.cari = false; S.lokGalat = "tidak-ada"; return segarkan(); }
  navigator.geolocation.getCurrentPosition((p) => { if (no !== S.no) return; S.cari = false; S.lok = { lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }; segarkan(); },
    (er) => { if (no !== S.no) return; S.cari = false; S.lokGalat = er.code === 1 ? "izin" : er.code === 3 ? "waktu" : "sinyal"; segarkan(); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
/** Hasil cek zona di klien (hanya untuk tampilan; keputusan akhir di server). */
function nilaiLokasi() {
  const l = S.lok, B = S.B; if (!l) return null;
  if (B.tpl.bebasLokasi) return { jenis: "bebas" };
  let dekat = null; B.zonas.forEach((z) => { const j = jarakM(l, z), sisa = j - (Number(z.radius) || 0); if (!dekat || sisa < dekat.sisa) dekat = { z, jarak: Math.round(j), sisa }; });
  return dekat && dekat.sisa <= 0 ? { jenis: "dalam", ...dekat } : { jenis: "luar", ...(dekat || {}) };
}
const perluFormDinas = () => S.mode === "masuk" && !!S.ev && (S.ev.jenis === "luar" || S.paksaDinas) && !S.B.dinasHariIni && !S.B.dinasDitolak;
function segarkan() { S.ev = nilaiLokasi(); gambarStatus(); gambarPetaTitik(); aturForm(); gambarKirim(); }

function gambarStatus() {
  const w = $("#abs-status"); if (!w) return;
  let k, j, t, d;
  if (S.cari) { k = "info"; j = "Mencari lokasi…"; t = "Tunggu sebentar. Izinkan lokasi bila browser bertanya."; }
  else if (S.lokGalat === "izin") { k = "bahaya"; j = "Izin lokasi ditolak"; t = ""; d = `<ol><li>Ketuk ikon gembok di kolom alamat browser.</li><li>Izinkan Lokasi untuk situs ini.</li><li>Ketuk Perbarui lokasi.</li></ol>`; }
  else if (S.lokGalat) { k = "bahaya"; j = "Lokasi belum didapat"; t = "Pastikan GPS aktif dan sinyal baik, lalu ketuk Perbarui lokasi."; }
  else if (S.lok && S.lok.akurasi > MAKS_AKURASI) { k = "warn"; j = "Akurasi lokasi kurang"; t = `Akurasi ±${S.lok.akurasi} m, perlu ${MAKS_AKURASI} m atau lebih baik. Pindah ke area terbuka lalu ketuk Perbarui lokasi.`; }
  else if (S.ev && S.ev.jenis === "bebas") { k = "info"; j = "Jadwal lokasi bebas"; t = "Absen diterima di mana pun."; }
  else if (S.ev && S.ev.jenis === "dalam") { k = "ok"; j = `Di dalam zona · ${S.ev.z.nama}`; t = `Jarak ${fmtJarak(S.ev.jarak)} dari titik zona.`; }
  else if (S.ev && S.B.dinasHariIni) { k = "info"; j = `Dinas luar terjadwal · ${S.B.dinasHariIni.namaTujuan}`; t = "Absen dicatat sebagai dinas luar."; }
  else if (S.ev && S.mode === "masuk" && S.B.dinasDitolak) { k = "bahaya"; j = "Dinas luar hari ini ditolak HRD"; t = "Absen di kantor, di dalam zona."; }
  else if (S.ev) { k = "warn"; j = "Di luar zona = dinas luar"; t = S.mode === "pulang" ? "Absen pulang tetap bisa dikirim dari lokasi ini." : "Belum ada pengajuan hari ini. Isi formulir di bawah, absen dikirim bersama pengajuan."; if (S.ev.z) d = `<small><span>Zona terdekat</span> <span>${e(S.ev.z.nama)}</span>: <span>${fmtJarak(S.ev.jarak)}</span></small>`; }
  else { k = "info"; j = "Menunggu lokasi"; t = ""; }
  const ju = j.includes(" · ") ? j.split(" · ") : [j];
  w.className = `abs-status abs-status--${k}`;
  w.innerHTML = `<b>${ju.map((x, i) => (i ? " · " : "") + `<span>${e(x)}</span>`).join("")}</b>${t ? `<span>${e(t)}</span>` : ""}${d || ""}${S.lok ? `<small class="abs-koor" data-no-i18n>±${S.lok.akurasi} m · ${S.lok.lat.toFixed(5)}, ${S.lok.lng.toFixed(5)}</small>` : ""}`;
}
function gambarKirim() {
  const b = $("#abs-kirim"), hint = $("#abs-hint"); if (!b) return;
  const ada = !!(S.kam && S.kam.ada()), ok = !!S.lok && S.lok.akurasi <= MAKS_AKURASI;
  const kurang = !ada ? "Ambil foto dulu." : !S.lok ? (S.lokGalat ? "Lokasi belum didapat." : "Menunggu lokasi.") : !ok ? "Menunggu lokasi yang lebih akurat." : "";
  b.disabled = !!kurang || S.kirim; hint.textContent = kurang;
  b.textContent = S.kirim ? "Mengirim…" : S.mode === "pulang" ? "Kirim absen pulang" : perluFormDinas() ? "Kirim absen + pengajuan dinas luar" : "Kirim absen masuk";
}

/* ---------- peta lokasi (zona = lingkaran, titik karyawan) ---------- */
async function gambarPeta() {
  const el = $("#abs-peta"), no = S.no; let L; try { L = await muatLeaflet(); } catch (_) { if (el) el.innerHTML = '<p class="abs-ket abs-ket--pad">Peta belum bisa dimuat. Absen tetap bisa dikirim.</p>'; return; }
  if (no !== S.no || !el || !el.isConnected) return;
  const m = L.map(el, { scrollWheelZoom: false }), z0 = S.B.zonas[0]; m.attributionControl.setPrefix(false); m.setView(z0 ? [z0.lat, z0.lng] : [-6.2, 106.82], 15); // lingkaran butuh peta berposisi untuk getBounds
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
  const info = warnaTema("--mr-info", "#1d5fa8"), lap = L.featureGroup().addTo(m);
  S.B.zonas.forEach((z) => { L.circle([z.lat, z.lng], { radius: Number(z.radius) || 100, color: info, weight: 2, fillColor: info, fillOpacity: 0.15 }).bindTooltip(String(z.nama || ""), { permanent: true, direction: "center", className: "abs-peta__nama" }).addTo(lap); });
  S.peta = { m, L, lap, titik: null };
  requestAnimationFrame(() => { if (S.peta && S.peta.m === m) { m.invalidateSize(); gambarPetaTitik(); } });
  if (window.ResizeObserver) new ResizeObserver(() => { if (el.isConnected && S.peta && S.peta.m === m) m.invalidateSize(); }).observe(el);
}
function gambarPetaTitik() {
  const P = S.peta; if (!P) return; const { m, L, lap } = P;
  if (P.titik) { m.removeLayer(P.titik); P.titik = null; }
  let batas = lap.getLayers().length ? lap.getBounds() : null;
  if (S.lok) {
    const dalam = S.ev && (S.ev.jenis === "dalam" || S.ev.jenis === "bebas"), w = warnaTema(dalam ? "--success" : "--accent", "#2e9e6d");
    P.titik = L.circleMarker([S.lok.lat, S.lok.lng], { radius: 8, color: warnaTema("--surface", "#fff"), weight: 3, fillColor: w, fillOpacity: 1 }).addTo(m);
    batas = batas ? batas.extend([S.lok.lat, S.lok.lng]) : L.latLngBounds([[S.lok.lat, S.lok.lng], [S.lok.lat, S.lok.lng]]);
  }
  if (batas) m.fitBounds(batas, { padding: [24, 24], maxZoom: 17 }); else m.setView([-6.2, 106.82], 11);
}

/* ---------- formulir dinas luar (di layar absen atau halaman ajukan) ---------- */
const LAMPIRAN_IKON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
function formDinasHtml({ ajukan }) {
  const hi = S.B.tgl, f = (id, label, isi, cls = "") => `<div class="abs-f ${cls}"><label for="${id}">${label}</label>${isi}</div>`, inp = (id, t = "text", x = "") => `<input class="abs-in" id="${id}" type="${t}" autocomplete="off" ${x}>`;
  return `<div class="abs-form"><h3>Formulir dinas luar</h3><div class="mr-galat abs-galat" role="alert" hidden></div>
  ${ajukan ? f("abf-tanggal", "Tanggal (hari ini s.d. 7 hari ke depan)", inp("abf-tanggal", "date", `min="${hi}" max="${tambahHari(hi, 7)}" value="${hi}"`)) : ""}
  ${f("abf-jenis", "Jenis tujuan", `<select class="abs-in" id="abf-jenis"><option value="customer">Customer</option><option value="vendor">Vendor</option><option value="lainnya">Lainnya</option></select>`, "abs-f--lebar")}
  ${f("abf-tujuan", "Nama customer/vendor", inp("abf-tujuan", "text", 'maxlength="120"'), "abs-f--lebar")}
  ${f("abf-kontak", "Nama kontak", inp("abf-kontak", "text", 'maxlength="80"'), "abs-f--sisi")}${f("abf-hp", "No. HP", inp("abf-hp", "tel", 'inputmode="tel" maxlength="20"'), "abs-f--sisi")}
  ${f("abf-alamat", "Alamat", inp("abf-alamat", "text", 'maxlength="240"') + `<div class="abs-saran" hidden></div>`)}
  <div class="abs-f"><label id="abf-peta-l">Titik lokasi</label><div id="abf-peta" class="abs-peta abs-peta--form" role="application" aria-labelledby="abf-peta-l" data-no-i18n></div><small>Ketuk peta atau geser pin untuk mengatur titik.</small></div>
  ${f("abf-butuh", "Tujuan/kebutuhan", inp("abf-butuh", "text", 'maxlength="200"'))}
  ${f("abf-alasan", "Alasan", `<textarea class="abs-in abs-in--area" id="abf-alasan" rows="3" maxlength="500"></textarea>`)}
  <div class="abs-f"><label id="abf-lamp-l">Lampiran (foto, undangan, PO, dll.)</label><div class="abs-lamp" id="abf-lamp" aria-labelledby="abf-lamp-l"><label class="abs-lamp__tambah" tabindex="0" aria-label="Tambah lampiran">${LAMPIRAN_IKON}<input id="abf-berkas" type="file" accept="image/*,application/pdf" multiple hidden></label></div><small>Maksimal 5 berkas, masing-masing 5 MB.</small></div></div>`;
}
/** wadah sudah berisi formDinasHtml. titikAwal: {lat,lng} (posisi GPS) atau null. */
function pasangFormDinas(wadah, { ajukan, titikAwal }) {
  const q = (s) => wadah.querySelector(s), berkas = []; let pos = titikAwal ? { lat: titikAwal.lat, lng: titikAwal.lng } : null, manual = false, peta = null, mati = false;
  const alamat = alamatIkutPin({ input: q("#abf-alamat"), saran: q(".abs-saran") });
  petaPin(q("#abf-peta"), { pins: pos ? [{ id: "dinas", label: "•", ...pos }] : [], buatSaatKlik: { id: "dinas", label: "•" }, onGeser: (_, lat, lng) => { pos = { lat, lng }; manual = true; tandai("#abf-peta", false); alamat.geser(lat, lng); } }).then((p) => {
    peta = p; if (mati && p) return setTimeout(() => p.hapus(), 100); if (p && !pos) { const z = S.B.zonas[0]; p.m.setView(z ? [z.lat, z.lng] : [-6.2, 106.82], z ? 14 : 11); }
  });
  if (pos) alamat.geser(pos.lat, pos.lng);
  const tandai = (sel, salah) => { const el = q(sel); if (el) { el.classList.toggle("is-salah", salah); el.setAttribute("aria-invalid", salah ? "true" : "false"); } };
  wadah.addEventListener("input", (ev) => { if (ev.target.classList.contains("abs-in")) tandai("#" + ev.target.id, false); });
  const gambarLamp = () => {
    wadah.querySelectorAll(".abs-lamp__item").forEach((x) => { const i = x.querySelector("img"); if (i) URL.revokeObjectURL(i.src); x.remove(); });
    const tambah = q(".abs-lamp__tambah"); tambah.hidden = berkas.length >= MAKS_LAMPIRAN;
    berkas.forEach((f, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "abs-lamp__item"; b.title = f.name; b.setAttribute("aria-label", "Hapus lampiran"); b.dataset.i = i; b.innerHTML = String(f.type).startsWith("image/") ? `<img alt="" src="${URL.createObjectURL(f)}"><span aria-hidden="true">×</span>` : `<em data-no-i18n>PDF</em><span aria-hidden="true">×</span>`; tambah.before(b); });
  };
  q("#abf-lamp").addEventListener("click", (ev) => { const b = ev.target.closest(".abs-lamp__item"); if (b) { berkas.splice(Number(b.dataset.i), 1); gambarLamp(); } });
  q("#abf-lamp").addEventListener("keydown", (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches(".abs-lamp__tambah")) { ev.preventDefault(); q("#abf-berkas").click(); } });
  q("#abf-berkas").addEventListener("change", async (ev) => {
    for (const f0 of [...ev.target.files]) {
      if (berkas.length >= MAKS_LAMPIRAN) { toast("Maksimal 5 lampiran.", "bahaya"); break; }
      const f = String(f0.type).startsWith("image/") ? await perkecilGambar(f0) : f0;
      if (!/^(image\/|application\/pdf$)/.test(f.type)) { toast("Lampiran harus foto atau PDF.", "bahaya"); continue; }
      if (f.size > BATAS_LAMPIRAN) { toast(`<b data-no-i18n>${e(f0.name)}</b> lebih dari 5 MB.`, "bahaya"); continue; }
      berkas.push(f);
    }
    ev.target.value = ""; gambarLamp();
  });
  const v = (id) => (q(id).value || "").trim();
  return {
    berkas: () => berkas.slice(), hentikan: () => { mati = true; alamat.bersih(); if (peta) setTimeout(() => peta.hapus(), 100); }, // ditunda: peta-pin memanggil invalidateSize di frame berikutnya
    setTitikAwal: (lat, lng) => { if (manual || !peta) return; pos = { lat, lng }; peta.setPin("dinas", lat, lng); peta.m.setView([lat, lng], 16); alamat.geser(lat, lng); },
    nilai() {
      const d = { jenisTujuan: v("#abf-jenis"), namaTujuan: v("#abf-tujuan"), kontakNama: v("#abf-kontak"), kontakHp: v("#abf-hp"), alamat: v("#abf-alamat"), kebutuhan: v("#abf-butuh"), alasan: v("#abf-alasan") };
      if (ajukan) d.tanggal = v("#abf-tanggal");
      const salah = [["#abf-tujuan", !d.namaTujuan], ["#abf-kontak", !d.kontakNama], ["#abf-hp", !/^\+?[\d\s-]{8,18}$/.test(d.kontakHp)], ["#abf-alamat", !d.alamat], ["#abf-peta", !pos], ["#abf-butuh", !d.kebutuhan], ["#abf-alasan", !d.alasan]];
      if (ajukan) { const hi = S.B.tgl; salah.unshift(["#abf-tanggal", !(d.tanggal >= hi && d.tanggal <= tambahHari(hi, 7))]); }
      salah.forEach(([s, x]) => tandai(s, x));
      const g = q(".abs-galat"), pertama = salah.find((x) => x[1]);
      g.hidden = !pertama; if (pertama) { g.textContent = pertama[0] === "#abf-peta" ? "Pilih titik lokasi di peta." : pertama[0] === "#abf-hp" ? "Isi nomor HP yang benar." : pertama[0] === "#abf-tanggal" ? "Pilih tanggal dari hari ini sampai 7 hari ke depan." : "Lengkapi isian bertanda merah."; const el = q(pertama[0]); if (el) { el.scrollIntoView({ block: "center" }); if (el.focus) el.focus(); } return null; }
      return { ...d, lat: pos.lat, lng: pos.lng };
    },
  };
}
function aturForm() {
  const w = $("#abs-dinas"); if (!w) return;
  if (perluFormDinas()) {
    if (!S.form) { w.hidden = false; w.innerHTML = formDinasHtml({ ajukan: false }); S.form = pasangFormDinas(w, { ajukan: false, titikAwal: S.lok }); }
    else if (S.lok) S.form.setTitikAwal(S.lok.lat, S.lok.lng);
  } else if (S.form) { S.form.hentikan(); S.form = null; w.hidden = true; w.innerHTML = ""; }
}

/* ---------- kirim ---------- */
const unggah = async (path, blob) => { await uploadBytes(sRef(getStorage(app), path), blob, { contentType: blob.type || "image/jpeg" }); return path; };
const aman = (n) => String(n).replace(/[^\w.-]+/g, "_").slice(-60);
async function unggahLampiran(uid, berkas, folder = "absensi_dinas") {
  if (!berkas.length) return [];
  const id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 16);
  return Promise.all(berkas.map((f, i) => unggah(`${folder}/${uid}/${id}/${i}-${aman(f.name)}`, f)));
}
async function kirim(awal = false) {
  if (S.kirim) return; const mode = S.mode, uid = S.u.uid, tgl = S.B.tgl;
  if (!S.kam || !S.kam.ada() || !S.lok || S.lok.akurasi > MAKS_AKURASI) return;
  let dinas = null; if (perluFormDinas()) { dinas = S.form.nilai(); if (!dinas) return; }
  S.kirim = true; gambarKirim();
  try {
    const blob = S.kam.blob(), ter = S.terunggah[mode];
    const tglFoto = mode === "pulang" ? ((S.B.dokPulang || S.B.hari || {}).tanggal || tgl) : S.B.tglDok; // tanggal dokumen absen (shift malam bisa kemarin)
    const foto = ter && ter.blob === blob ? ter.path : await unggah(`absensi/${uid}/${tglFoto}/${mode}-${Date.now()}.jpg`, blob); S.terunggah[mode] = { blob, path: foto }; // nama unik per foto, tidak menimpa
    const dasar = { lat: S.lok.lat, lng: S.lok.lng, akurasi: S.lok.akurasi, foto };
    if (mode === "pulang") await panggil("absenPulang", { ...dasar, awal });
    else await panggil("absenMasuk", dinas ? { ...dasar, dinas: { ...dinas, tanggal: S.B.tglDok, lampiran: await unggahLampiran(uid, S.form.berkas()) } } : dasar);
    toast(mode === "pulang" ? "<b>Absen pulang tercatat.</b>" : "<b>Absen masuk tercatat.</b>"); S.terunggah = {};
    S.kirim = false; S.mode = "masuk"; gambar();
  } catch (er) { S.kirim = false; gambarKirim(); await galat(er); }
}
async function galat(er) {
  const pesan = String((er && er.message) || ""), kode = String((er && er.code) || "");
  if (/perlu-dinas/.test(pesan)) { S.paksaDinas = true; aturForm(); gambarKirim(); return toast("<b>Di luar zona.</b><br>Lengkapi formulir dinas luar, lalu kirim lagi.", "bahaya"); }
  if (/akurasi/.test(pesan)) { toast("<b>Akurasi lokasi kurang.</b><br>Pindah ke area terbuka, lokasi diperbarui otomatis.", "bahaya"); return cariLokasi(); }
  if (/lembur-berjalan/.test(pesan)) return toast("Lembur sedang berjalan. Tutup lewat formulir lembur di HP terdaftar.", "bahaya");
  if (/terlalu-pagi/.test(pesan)) return toast("<b>Belum waktunya absen.</b><br>Absen masuk paling awal 2 jam sebelum jam masuk.", "bahaya");
  if (/libur/.test(pesan)) { toast("<b>Hari ini libur.</b><br>Absen tidak diperlukan.", "bahaya"); return gambar(); }
  if (/pulang-awal/.test(pesan)) { if (await konfirmasi("Pulang lebih awal?", `Jam kerja baru selesai ${e(titik(S.B.tplPulang.selesai))}. Absen pulang akan dicatat sebagai pulang awal.`, "Ya, pulang awal", "Batal")) return kirim(true); return; }
  if (/dinas-ditolak/.test(pesan)) { toast("Dinas luar hari ini ditolak HRD. Absen di kantor.", "bahaya"); return gambar(); }
  if (/already-exists/.test(kode)) { toast(S.mode === "pulang" ? "<b>Absen pulang sudah tercatat.</b>" : "<b>Absen masuk sudah tercatat.</b><br>Yang berlaku absen pertama.", "bahaya"); return gambar(); }
  if (/^Foto/.test(pesan)) delete S.terunggah[S.mode]; // foto ditolak server (tidak sah/kedaluwarsa): percobaan berikut unggah nama baru
  if (/^storage\//.test(kode)) return toast("<b>Foto belum terunggah.</b><br>Periksa koneksi lalu kirim lagi.", "bahaya");
  toast(`<b>Absen belum terkirim.</b><br>${e(pesan || "Coba lagi sebentar lagi.")}`, "bahaya");
}

/* ---------- Kehadiran saya ---------- */
function hitungKpi(docs, B) {
  const awalBln = B.tgl.slice(0, 7), bln = docs.filter((d) => !d.dibatalkan && String(d.tanggal || "").startsWith(awalBln));
  let hk = 0; for (let t = awalBln + "-01" > MULAI_FITUR ? awalBln + "-01" : MULAI_FITUR; t <= B.tgl; t = tambahHari(t, 1)) if (B.tpl.hari.includes(dow(t))) hk++;
  const n = (s) => bln.filter((d) => d.status === s).length, masuk = bln.filter((d) => d.status !== "lembur").map((d) => menitHari(d.masuk && d.masuk.jam)).filter((x) => x !== null), rata = masuk.length ? Math.round(masuk.reduce((a, b) => a + b, 0) / masuk.length) : null;
  const telat = bln.reduce((a, d) => a + (d.status === "terlambat" ? Number(d.telatMenit) || 0 : 0), 0), hadir = n("tepat") + n("terlambat") + n("dinas");
  return { hk, hadir, tepat: n("tepat"), telat: n("terlambat"), telatMenit: telat, dinas: n("dinas"), tidak: n("tidak_hadir"), rata };
}
const kpiHtml = (k, B) => [
  [`${k.hadir}/${k.hk}`, "Hadir", `dari ${k.hk} hari`, ""], [k.tepat, "Tepat waktu", k.hadir ? `${Math.round((k.tepat / k.hadir) * 100)}% dari hadir` : "belum ada hadir", "ok"],
  [k.telat, "Terlambat", `${k.telatMenit} menit total`, k.telat ? "warn" : ""], [k.dinas, "Dinas luar", "bulan ini", "info"],
  [k.tidak, "Tidak hadir", "hari kerja", k.tidak ? "bahaya" : ""], [k.rata === null ? "–" : hhmmDari(k.rata), "Rata masuk", `jadwal ${titik(B.tpl.mulai)}`, ""],
].map(([a, l, ket, w]) => `<div class="abs-kpi"><b class="${w ? "abs-w-" + w : ""}" ${l === "Rata masuk" ? "" : `data-animasi-angka="abs:${l}"`}>${e(a)}</b><small title="${e(l === "Rata masuk" ? "Rata-rata jam masuk" : l)}">${e(l)}</small><span>${e(ket)}</span></div>`).join("");
const barisRiwayat = (d) => { const [lab, jenis] = STATUS[d.status] || ["", "netral"], j = d.masuk ? `${jamStr(d.masuk.jam)}–${d.pulang ? jamStr(d.pulang.jam) : "…"}` : "–"; return `<div class="abs-r"><span class="abs-r__t"><b>${e(namaHari(d.tanggal))}</b><small>${e(tglPanjang(d.tanggal))}</small></span><span class="abs-r__j">${e(j)}</span>${chip(...(LEMBUR_ST[d.lembur] || [lab, jenis]))}</div>`; };

async function layarSaya(no) {
  const B = S.B; let docs = []; try { docs = await bacaKol("absensi", S.u.uid); } catch (er) { console.warn(er); }
  if (no !== S.no) return;
  // dinas ditolak dan tidak absen ulang: setelah harinya lewat dihitung tidak hadir
  docs = docs.filter((d) => d.tanggal).map((d) => (d.dibatalkan && d.tanggal < B.tgl ? { ...d, dibatalkan: false, status: "tidak_hadir", masuk: null, pulang: null } : d)).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const k = hitungKpi(docs, B), riw = docs.filter((d) => !d.dibatalkan).slice(0, 10), dn = B.dinasSaya.filter((d) => d.tanggal >= B.tgl).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const bln = new Date(B.tgl + "T12:00:00Z").toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
  S.rows = docs; // dipakai tarik data
  S.root.innerHTML = `<div class="abs">${kepala("Kehadiran saya", { kembali: "#absen", jam: false })}<p class="abs-jadwal"><span>${e(bln)}</span> <span>bulan berjalan</span> <span>Jadwal</span> <b>${e(B.tpl.nama)}</b> <span>${e(titik(B.tpl.mulai))}–${e(titik(B.tpl.selesai))}</span></p>
  <div class="abs-kpis">${kpiHtml(k, B)}</div>
  <div class="abs-grid abs-grid--saya"><section class="abs-kartu"><h3>Riwayat</h3>${riw.length ? riw.map(barisRiwayat).join("") : '<p class="abs-ket">Belum ada riwayat absen bulan ini.</p>'}</section>
  <div class="abs-kol"><section class="abs-kartu"><h3>Dinas luar terjadwal</h3>${dn.length ? dn.map((d) => { const [l, j] = DINAS_ST[d.status] || ["", "netral"]; return `<div class="abs-r abs-r--dinas"><span class="abs-r__t"><b>${e(d.namaTujuan)}</b><small>${e(tglPanjang(d.tanggal))}</small></span>${chip(l, j)}</div>`; }).join("") : '<p class="abs-ket">Belum ada dinas luar terjadwal.</p>'}<button type="button" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="ajukan">Ajukan dinas luar (maks. 7 hari ke depan)</button></section>
  <section class="abs-kartu"><h3>Tarik data saya</h3><div class="abs-dua"><div class="abs-f"><label for="abt-dari">Dari</label><input class="abs-in" id="abt-dari" type="date" value="${B.tgl.slice(0, 7)}-01" max="${B.tgl}"></div><div class="abs-f"><label for="abt-sampai">Sampai</label><input class="abs-in" id="abt-sampai" type="date" value="${B.tgl}" max="${B.tgl}"></div></div><div class="abs-dua"><button type="button" class="abs-btn abs-btn--utama" data-abs="pdf">PDF</button><button type="button" class="abs-btn abs-btn--garis" data-abs="excel">Excel</button></div><small class="abs-ket">Hanya data akun Anda sendiri.</small></section></div></div></div>`;
}
async function tarik(jenis) {
  const B = S.B, dari = $("#abt-dari").value, sampai = $("#abt-sampai").value;
  if (!dari || !sampai || dari > sampai) return toast("Periode tidak benar: tanggal awal harus sebelum tanggal akhir.", "bahaya");
  const rows = (S.rows || []).filter((d) => !d.dibatalkan && d.tanggal >= dari && d.tanggal <= sampai).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  if (!rows.length) return toast("Belum ada data kehadiran pada periode ini.", "bahaya");
  const baris = rows.map((d) => ({ tanggal: d.tanggal, hari: namaHari(d.tanggal), masuk: d.masuk ? jamStr(d.masuk.jam) : "", pulang: d.pulang ? jamStr(d.pulang.jam) : "", status: (STATUS[d.status] || [""])[0], telat: d.status === "terlambat" ? Number(d.telatMenit) || 0 : 0, lokasi: d.masuk ? lokasiTeks(d) : "", catatan: d.pulangStatus === "awal" ? "Pulang awal" : d.pulangStatus === "tidak_absen" ? "Tidak absen pulang" : "" }));
  const n = (s) => baris.filter((b) => b.status === s).length, ringkas = [["Hari tercatat", baris.length], ["Tepat waktu", n("Tepat waktu")], ["Terlambat", n("Terlambat")], ["Dinas luar", n("Dinas luar")], ["Tidak hadir", n("Tidak hadir")]];
  const o = { nama: S.nama, dari, sampai, jadwal: `${B.tpl.nama} ${titik(B.tpl.mulai)}–${titik(B.tpl.selesai)}`, baris, ringkas };
  const tb = S.root.querySelector(`[data-abs="${jenis}"]`); if (tb) tb.disabled = true;
  try { const M = await import("./absensi-laporan-saya.js"); await (jenis === "pdf" ? M.unduhPdfSaya(o) : M.unduhExcelSaya(o)); toast(jenis === "pdf" ? "PDF kehadiran diunduh." : "Excel kehadiran diunduh."); }
  catch (er) { console.error(er); toast(`<b>Berkas belum jadi.</b><br>${e(er.message || er)}`, "bahaya"); } finally { if (tb) tb.disabled = false; }
}

/* ---------- ajukan dinas luar (tanpa absen) ---------- */
function layarAjukan() {
  S.root.innerHTML = `<div class="abs">${kepala("Ajukan dinas luar", { kembali: "#absen/saya", jam: false })}<section class="abs-kartu" id="abs-dinas">${formDinasHtml({ ajukan: true })}</section><button type="button" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="kirim-ajuan">Kirim pengajuan</button></div>`;
  S.form = pasangFormDinas($("#abs-dinas"), { ajukan: true, titikAwal: null });
}
async function kirimAjuan() {
  const b = $('[data-abs="kirim-ajuan"]'), d = S.form && S.form.nilai(); if (!d || b.disabled) return;
  b.disabled = true; b.textContent = "Mengirim…";
  try {
    const lampiran = await unggahLampiran(S.u.uid, S.form.berkas());
    await panggil("ajukanDinas", { ...d, lampiran });
    bersih(); S.root.innerHTML = `<div class="abs">${kepala("Dinas luar", { jam: false })}<div class="abs-alert abs-alert--warn" role="status"><b>Pengajuan terkirim</b><span>HRD mendapat notifikasi. Bila belum ditanggapi sampai pukul 14.00 di hari H, otomatis disetujui.</span></div><button type="button" class="abs-btn abs-btn--utama abs-btn--blok" data-abs="saya">Kehadiran saya</button><a class="abs-btn abs-btn--garis abs-btn--blok" href="app.html#beranda">Ke Beranda</a></div>`;
  } catch (er) {
    b.disabled = false; b.textContent = "Kirim pengajuan";
    const pesan = String((er && er.message) || ""); toast(`<b>Pengajuan belum terkirim.</b><br>${e(/already-exists/.test(String(er && er.code)) ? "Sudah ada pengajuan dinas luar aktif pada tanggal itu." : pesan || "Coba lagi sebentar lagi.")}`, "bahaya");
  }
}

/* ---------- klik ---------- */
async function klik(ev) {
  const t = ev.target.closest("[data-abs]"); if (!t) return; const a = t.dataset.abs;
  if (a === "kembali") ke(t.dataset.ke);
  else if (a === "saya") ke("#absen/saya");
  else if (a === "ajukan") ke("#absen/ajukan");
  else if (a === "ulang") jadwal();
  else if (a === "lokasi") cariLokasi();
  else if (a === "kirim") kirim(false);
  else if (a === "kirim-ajuan") kirimAjuan();
  else if (a === "mulai-pulang") alurAbsen("pulang");
  else if (a === "ulang-absen") { S.B.hari = null; alurAbsen("masuk"); }
  else if (a === "pdf" || a === "excel") tarik(a);
  else if (a === "push-ya") { try { await Push.aktifkanPush(S.u.uid); toast("Pengingat absen pulang aktif di perangkat ini."); } catch (er) { toast(`<b>Pengingat belum aktif.</b><br>${e(er.message || er)}`, "bahaya"); } const w = $("#abs-tawar"); if (w) w.innerHTML = ""; }
  else if (a === "push-tidak") { const w = $("#abs-tawar"); if (w) w.innerHTML = ""; }
}
