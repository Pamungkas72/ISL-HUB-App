// ===========================================================
// ABSENSI (pengurus: master, admin, HRD) — Hari ini, Persetujuan dinas luar, Zona dan jadwal, Laporan.
// Acuan: docs/kesepakatan/absensi.md dan absensi-teknis.md. Tab Zona dan Laporan ada di absensi-admin-zona.js dan absensi-admin-laporan.js.
// Absen dan keputusan dinas ditulis server (callable putuskanDinas); zona, template, penugasan ditulis langsung ke Firestore.
// ===========================================================
import { e, toast, bukaLayer, tutupLayer } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { absensiAktif } from "./fitur.js";
import { collection, getDocs, query, where, limit } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { K, muatDasar, urlBerkas, panggil, zonaDari, zonaKantor, catatPeta, lepasPeta, muatJadwalDepo, adaDepo } from "./absensi-admin-data.js";
import { hariIniWib, tglHari, tglPenuh, hariKe, NAMA_HARI, ringkasHariIni, jamWib, labelStatus, nadaStatus, fmtJarak, jarakM } from "./absensi-admin-hitung.js";
import { gambarZona, aksiZona, ubahZona, sesudahZona } from "./absensi-admin-zona.js";
import { gambarLaporan, aksiLaporan, ubahLaporan } from "./absensi-admin-laporan.js";
import { htmlFilterKel, saringKel, chipSumber, tagDepo, kosongDepo, htmlTautan, htmlTemplateDepo, htmlJadwal, muatTabTautan, muatTabJadwal, aksiDepo, ubahDepo } from "./absensi-admin-depo.js";
import { muatLeaflet, warnaTema } from "./peta-pin.js";

const TAB = [["hari", "Hari ini"], ["setuju", "Persetujuan"], ["zona", "Zona dan jadwal"], ["laporan", "Laporan"], ["tautan", "Tautan DEPO"], ["tmpl", "Template DEPO"], ["jadwal", "Jadwal DEPO"]];
const H = { absen: {}, dinas: {}, muat: false }; // tab Hari ini
const P = { daftar: [], saring: "menunggu", pilih: "", muat: false, jumlahMenunggu: 0, sibuk: false, peta: null }; // tab Persetujuan
const ar = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const hp = () => window.matchMedia("(max-width: 760px)").matches;
const huruf = (n) => (String(n || "?").trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("") || "?").toUpperCase();
const karyawanDari = (uid) => K.karyawan.find((k) => k.uid === uid) || null;
const nama = (uid, cadangan) => (karyawanDari(uid) || {}).nama || cadangan || "Tanpa nama";

export async function mulaiAbsensi(user, profil) {
  const root = document.getElementById("modul-absensi"); if (!root) return;
  K.u = user; K.profil = profil;
  absensiAktif().then((on) => { if (K.fitur !== on) { K.fitur = on; gambar(); } }); // banner hanya setelah terbukti nonaktif (tanpa kedipan)
  if (K.root !== root) { K.root = root; pasangAksi(root); const lapis = document.getElementById("mr-layer"); if (lapis) { pasangAksi(lapis); lapis.addEventListener("click", (ev) => { if (ev.target.closest('[data-aksi="tutup-layer"]')) tutupLayer({ pengguna: true }); }); } }
  const dari = (location.hash.split("/")[1] || "").trim();
  if (TAB.some(([id]) => id === dari)) K.tab = dari;
  gambar();
  if (!K.siap) await muatDasar();
  gambar();
  muatTabAktif();
}
const muatTabAktif = () => { if (K.tab === "tautan") muatTabTautan(); if (K.tab === "jadwal") muatTabJadwal(); if (K.tab === "hari") muatHari(); if (K.tab === "setuju") muatDinas(); else if (!P.muat && !P.daftar.length) muatDinas(true); };

/* ---------------- kerangka ---------------- */
export function gambar() {
  const r = K.root; if (!r) return;
  const menunggu = P.daftar.filter((x) => x.status === "menunggu").length;
  const tabs = TAB.map(([id, l]) => `<button type="button" role="tab" class="aa-tab${K.tab === id ? " is-aktif" : ""}" data-aa="tab" data-tab="${id}" aria-selected="${K.tab === id}">${e(l)}${id === "setuju" && menunggu ? ` <span class="aa-n">(${menunggu})</span>` : ""}</button>`).join("");
  let isi = "";
  if (K.galat) isi = `<div class="mr-galat" role="alert">${e(K.galat)}</div><p><button type="button" class="mr-btn mr-btn--utama" data-aa="ulang">Coba lagi</button></p>`;
  else if (!K.siap) isi = `<p class="mr-sub" role="status">Memuat…</p>`;
  else isi = K.tab === "hari" ? htmlHari() : K.tab === "setuju" ? htmlSetuju() : K.tab === "zona" ? gambarZona() : K.tab === "tautan" ? htmlTautan() : K.tab === "tmpl" ? htmlTemplateDepo() : K.tab === "jadwal" ? htmlJadwal() : gambarLaporan();
  const aktifId = document.activeElement && document.activeElement.id;
  lepasPeta(r);
  r.innerHTML = `<div class="aa">${K.fitur === false ? `<div class="mr-banner" role="status"><span>Absensi nonaktif. Karyawan tidak melihat tombol absen dan tidak menerima pengingat. Aktifkan di Pengaturan › Fitur aplikasi.</span></div>` : ""}<p class="aa-tgl">${e(tglPenuhHari(hariIniWib()))}</p><div class="aa-tabs" role="tablist" aria-label="Bagian Absensi">${tabs}</div>${isi}</div>`;
  if (aktifId) { const el = document.getElementById(aktifId); if (el) el.focus({ preventScroll: true }); }
  if (K.siap && !K.galat) { if (K.tab === "hari") muatFoto(r); if (K.tab === "setuju") petaDetail(); if (K.tab === "zona") sesudahZona(); }
}
const tglPenuhHari = (s) => `${["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"][hariKe(s)]}, ${tglPenuh(s)}`;

/* ---------------- Hari ini ---------------- */
async function muatHari() {
  const t = hariIniWib(); H.muat = true;
  try {
    const [a, d] = await Promise.all([getDocs(query(collection(db, "absensi"), where("tanggal", "==", t))), getDocs(query(collection(db, "absensi_dinas"), where("tanggal", "==", t)))]);
    H.absen = Object.fromEntries(ar(a).map((x) => [x.uid, x])); H.dinas = Object.fromEntries(ar(d).map((x) => [x.id, x])); H.galat = "";
    if (adaDepo()) await muatJadwalDepo(t, t).catch((er) => { console.warn(er); H.galat = "Jadwal DEPO hari ini belum bisa dibaca, sehingga anggota Tim DEPO yang belum absen mungkin belum tampil."; });
  } catch (er) { console.error(er); H.galat = "Data absensi hari ini belum bisa dibaca. Periksa koneksi, lalu coba lagi."; }
  H.muat = false; if (K.tab === "hari") gambar();
}
function lokasiTeks(a) {
  if (!a || !a.masuk) return "–";
  const m = a.masuk, z = zonaDari(m.zonaId);
  if (a.status === "dinas") { const d = H.dinas[a.dinasId]; return `${(d && d.namaTujuan) || "Dinas luar"}${m.jarak != null ? ` (${fmtJarak(m.jarak)})` : ""}`; }
  if (z) return `${z.nama}${m.jarak != null ? ` · ${fmtJarak(m.jarak)}` : ""}`;
  return "Semua lokasi";
}
function htmlHari() {
  const t = hariIniWib(), rk = ringkasHariIni({ karyawan: saringKel(K.karyawan), absen: H.absen, penugasan: K.penugasan, templates: K.template, tanggal: t, jadwalDepo: K.jadwalDepo });
  const kpi = [["Hadir", rk.hadir, "", "Sudah absen masuk, termasuk terlambat dan dinas luar"], ["Terlambat", rk.terlambat, "wn", "Masuk lewat dari jam mulai ditambah toleransi"], ["Dinas luar", rk.dinas, "in", "Absen di luar zona dengan pengajuan dinas"], ["Belum absen", rk.belum, "bd", "Terjadwal hari ini, belum absen masuk"]]
    .map(([l, n, c, tip]) => `<div class="aa-kpi${c ? " aa-kpi--" + c : ""}" title="${e(tip)}"><b data-animasi-angka>${n}</b><span>${e(l)}</span></div>`).join("");
  const akhirPekan = hariKe(t) > 5;
  const baris = rk.baris.slice().sort((x, y) => x.k.nama.localeCompare(y.k.nama, "id"));
  const sel = (r) => {
    const a = r.a, foto = a && a.masuk && a.masuk.foto;
    return { nama: r.k.nama, jab: r.k.jabatan, masuk: a && a.masuk ? jamWib(a.masuk.jam) : "–", pulang: a && a.pulang ? jamWib(a.pulang.jam) : "–", lok: lokasiTeks(a), st: labelStatus(a && a.masuk ? a : a && a.status === "tidak_hadir" ? a : null), nada: nadaStatus(a && a.masuk ? a : null), foto, uid: r.k.uid, k: r.k, shift: (a && a.shift) || K.jadwalDepo[r.k.uid + "_" + t] || "" };
  };
  const fotoBtn = (c) => `<button type="button" class="aa-foto${c.foto ? "" : " aa-foto--kosong"}" ${c.foto ? `data-aa="foto" data-uid="${e(c.uid)}" aria-label="Lihat foto ${e(c.nama)}"` : "disabled aria-hidden=\"true\" tabindex=\"-1\""}>${c.foto ? `<img alt="" data-path="${e(c.foto)}">` : ""}<i>${e(huruf(c.nama))}</i></button>`;
  const cs = baris.map(sel), tag = cs.some((c) => c.k.sumber === "depo"); // baris chip hanya bila ada anggota DEPO; semua kartu ikut sama tinggi
  const tabel = `<div class="aa-tabelwrap"><table class="aa-tabel${tag ? " aa-tabel--tag" : ""}"><thead><tr><th>Karyawan</th><th>Jam masuk</th><th>Jam pulang</th><th>Lokasi</th><th>Status</th><th>Foto</th></tr></thead><tbody>${cs.map((c) => `<tr><td><b class="aa-nm">${e(c.nama)}</b><small class="aa-jb">${e(c.jab)}</small>${tag ? chipSumber(c.k, c.shift) : ""}</td><td>${e(c.masuk)}</td><td>${e(c.pulang)}</td><td class="aa-lok" title="${e(c.lok)}">${e(c.lok)}</td><td><span class="aa-chip aa-chip--${c.nada}">${e(c.st)}</span></td><td>${fotoBtn(c)}</td></tr>`).join("")}</tbody></table></div>`;
  const kartu = `<div class="aa-kartulist${tag ? " aa-kartulist--tag" : ""}">${cs.map((c) => `<div class="aa-kartu">${fotoBtn(c)}<div class="aa-kartu__isi"><b class="aa-nm">${e(c.nama)}</b><small class="aa-jb">${e(c.lok)}</small><small class="aa-jb">Masuk ${e(c.masuk)} · Pulang ${e(c.pulang)}</small>${tag ? chipSumber(c.k, c.shift) : ""}</div><span class="aa-chip aa-chip--${c.nada}">${e(c.st)}</span></div>`).join("")}</div>`;
  return `${H.galat ? `<div class="mr-galat" role="alert">${e(H.galat)}</div>` : ""}${akhirPekan ? `<div class="mr-banner"><span>Akhir pekan: tidak ada jadwal absen. Yang tampil hanya karyawan yang tetap absen hari ini.</span></div>` : ""}
    ${htmlFilterKel()}<div class="aa-kpis">${kpi}</div>
    ${cs.length ? `<div class="aa-hdw">${tabel}</div><div class="aa-hhp">${kartu}</div>` : K.fkel === "depo" && !K.karyawan.some((k) => k.sumber === "depo") ? kosongDepo() : `<div class="aa-kosong"><p>${H.muat ? "Memuat…" : "Belum ada karyawan yang terjadwal hari ini."}</p></div>`}
    <p class="aa-cat"><button type="button" class="mr-btn aa-btn" data-aa="segar-hari">${ikon("riwayat", 14)} Segarkan</button></p>`;
}
/** Foto kecil dimuat setelah tabel tampil (URL Storage per berkas). */
function muatFoto(r) { r.querySelectorAll("img[data-path]").forEach((im) => { urlBerkas(im.dataset.path).then((u) => { im.onerror = () => im.remove(); im.src = u; }).catch(() => { im.remove(); }); }); }
async function lihatFoto(uid) {
  const a = H.absen[uid]; if (!a) return;
  const bagian = [["Masuk", a.masuk], ["Pulang", a.pulang]].filter(([, x]) => x && x.foto);
  const lapis = document.createElement("div"); lapis.className = "aa-lb"; lapis.setAttribute("role", "dialog"); lapis.setAttribute("aria-modal", "true");
  lapis.innerHTML = `<div class="aa-lb__k"><div class="aa-lb__h"><b>${e(nama(uid, a.nama))}</b><button type="button" class="mr-ikonbtn" data-lb="x" aria-label="Tutup">${ikon("tutup", 18)}</button></div><div class="aa-lb__g">${bagian.map(([l, x]) => `<figure><img alt="Foto ${e(l)} ${e(nama(uid, a.nama))}" data-path="${e(x.foto)}"><figcaption>${e(l)} ${e(jamWib(x.jam))}</figcaption></figure>`).join("")}</div></div>`;
  document.body.appendChild(lapis);
  const tutup = () => { document.removeEventListener("keydown", esc, true); lapis.remove(); }, esc = (ev) => { if (ev.key === "Escape") tutup(); };
  document.addEventListener("keydown", esc, true);
  lapis.addEventListener("click", (ev) => { if (ev.target === lapis || ev.target.closest("[data-lb=x]")) tutup(); });
  lapis.querySelectorAll("img").forEach((im) => urlBerkas(im.dataset.path).then((u) => { im.src = u; }).catch(() => { im.alt = "Foto belum bisa dimuat"; }));
  lapis.querySelector("[data-lb=x]").focus();
}

/* ---------------- Persetujuan ---------------- */
async function muatDinas(senyap) {
  P.muat = true; if (!senyap && K.tab === "setuju") gambar();
  try {
    const st = P.saring === "semua" ? null : P.saring;
    const q = st ? query(collection(db, "absensi_dinas"), where("status", "==", st), limit(100)) : query(collection(db, "absensi_dinas"), limit(100));
    const baru = ar(await getDocs(q));
    P.daftar = [...P.daftar.filter((x) => !baru.some((y) => y.id === x.id)), ...baru]; P.galat = "";
    if (!senyap || !P.pilih) P.pilih = (tampil()[0] || {}).id || "";
  } catch (er) { console.error(er); P.galat = "Pengajuan dinas luar belum bisa dibaca. Periksa koneksi, lalu coba lagi."; }
  P.muat = false; gambar();
}
const tampil = () => P.daftar.filter((x) => P.saring === "semua" || x.status === P.saring).sort((a, b) => (a.status === "menunggu" ? 0 : 1) - (b.status === "menunggu" ? 0 : 1) || String(a.tanggal).localeCompare(String(b.tanggal)));
const JENIS = { customer: "Customer", vendor: "Vendor", lainnya: "Lainnya" };
const STATUS = { menunggu: ["Menunggu · otomatis 14.00 hari H", "wn"], disetujui: ["Disetujui", "ok"], ditolak: ["Ditolak", "bd"] };
const namaBerkas = (p) => String(p).split("/").pop();
const ket = (d) => (d.status === "disetujui" && d.otomatis ? "Disetujui otomatis 14.00" : STATUS[d.status] ? STATUS[d.status][0] : d.status);
function htmlSetuju() {
  const chips = [["menunggu", "Menunggu"], ["disetujui", "Disetujui"], ["ditolak", "Ditolak"], ["semua", "Semua"]].map(([v, l]) => `<button type="button" class="aa-pil${P.saring === v ? " is-aktif" : ""}" data-aa="saring" data-v="${v}" aria-pressed="${P.saring === v}">${e(l)}</button>`).join("");
  const dl = tampil(), d = dl.find((x) => x.id === P.pilih) || null;
  const kartu = dl.map((x) => `<button type="button" class="aa-aju${x.id === P.pilih ? " is-aktif" : ""}" data-aa="aju" data-id="${e(x.id)}" aria-pressed="${x.id === P.pilih}"><span class="aa-aju__a"><b class="aa-nm">${e(nama(x.uid, x.nama))}${tagDepo(karyawanDari(x.uid))}</b><small>${e(tglHari(x.tanggal))}</small></span><span class="aa-aju__b">${e(x.namaTujuan || "–")}</span><span class="aa-aju__c"><b class="aa-st aa-st--${(STATUS[x.status] || ["", "gr"])[1]}">${e(x.status === "menunggu" ? "Menunggu · otomatis 14.00 hari H" : ket(x))}</b><small>${(x.lampiran || []).length} lampiran</small></span></button>`).join("");
  const daftar = P.galat ? `<div class="mr-galat" role="alert">${e(P.galat)}</div>` : dl.length ? kartu : `<div class="aa-kosong"><p>${P.muat ? "Memuat…" : P.saring === "menunggu" ? "Tidak ada pengajuan yang menunggu keputusan." : "Belum ada pengajuan di sini."}</p></div>`;
  return `<p class="aa-cat">Pengajuan bisa dibuat sampai 7 hari ke depan. Bila belum ditanggapi sampai pukul 14.00 di hari H, otomatis disetujui.</p>
    <div class="aa-pils" role="group" aria-label="Saring pengajuan">${chips}</div>
    <div class="aa-dua"><div class="aa-aju-daftar">${daftar}</div><div class="aa-detail-wrap">${d && !hp() ? htmlDetail(d) : `<div class="aa-kosong aa-hdw"><p>${dl.length ? "Pilih pengajuan di kiri." : ""}</p></div>`}</div></div>`;
}
function htmlDetail(d) {
  const kt = zonaKantor(), jarak = kt && d.lat != null ? fmtJarak(jarakM(d.lat, d.lng, kt.lat, kt.lng)) : "";
  const k = karyawanDari(d.uid), [, w] = STATUS[d.status] || ["", "gr"], sendiri = d.uid === K.u.uid, putus = d.status !== "menunggu";
  const f = (l, v, lebar) => `<div${lebar ? ' class="aa-f--lebar"' : ""}><small>${e(l)}</small><span>${e(v || "–")}</span></div>`;
  const lamp = (d.lampiran || []).map((p, i) => `<a class="aa-lamp" id="aa-lamp-${i}" data-path="${e(p)}" href="#" target="_blank" rel="noopener" aria-label="Buka lampiran ${e(namaBerkas(p))}"><i>${/\.pdf$/i.test(p) ? "PDF" : "IMG"}</i><span>${e(namaBerkas(p))}</span></a>`).join("") || `<span class="aa-cat">Tidak ada lampiran.</span>`;
  const aksi = putus
    ? `<p class="aa-cat">${d.diputusOleh ? `Diputus oleh ${e(nama(d.diputusOleh, "pengurus"))}` : d.otomatis ? "Disetujui otomatis pukul 14.00 hari H" : "Sudah diputus"}${d.catatanHrd ? ` · Catatan: ${e(d.catatanHrd)}` : ""}</p>`
    : `<div class="aa-aksi"><label class="mr-f"><span>Catatan HRD (wajib bila menolak)</span><input id="aa-cat" data-aa="cat" maxlength="300" placeholder="mis. survei bisa diwakili tim gudang" autocomplete="off" ${sendiri || P.sibuk ? "disabled" : ""}><small class="aa-err" id="aa-err" hidden></small></label>
       ${sendiri ? `<p class="aa-cat">Ini pengajuan Anda sendiri. Keputusannya diambil master atau HRD lain.</p>` : ""}
       <div class="aa-dua-btn"><button type="button" class="mr-btn aa-btn aa-btn--tolak" data-aa="tolak" data-id="${e(d.id)}" ${sendiri || P.sibuk ? "disabled" : ""}>Tolak</button><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="setuju" data-id="${e(d.id)}" ${sendiri || P.sibuk ? "disabled" : ""}>Setujui</button></div></div>`;
  return `<section class="aa-detail" aria-label="Detail pengajuan dinas luar">
    <div class="aa-detail__h"><b>${e(nama(d.uid, d.nama))}${tagDepo(k)}${k && k.jabatan ? ` · ${e(k.jabatan)}` : ""}</b><span class="aa-st aa-st--${w}">${e(ket(d))}</span></div>
    <div class="aa-grid">${f("Tanggal", d.tanggal ? `${NAMA_HARI[hariKe(d.tanggal)]}, ${tglPenuh(d.tanggal)}` : "")}${f("Jenis tujuan", JENIS[d.jenisTujuan] || d.jenisTujuan)}${f("Nama customer/vendor", d.namaTujuan)}${f("Kontak", [d.kontakNama, d.kontakHp].filter(Boolean).join(" · "))}${f("Alamat", d.alamat, 1)}${f("Tujuan/kebutuhan", d.kebutuhan)}${f("Alasan", d.alasan)}</div>
    <div class="aa-peta" id="aa-peta" data-id="${e(d.id)}" role="img" aria-label="Peta titik tujuan"></div>
    <p class="aa-cat aa-peta-ket">${d.lat != null ? `Titik tujuan${jarak ? ` · ${e(jarak)} dari kantor` : ""}` : "Titik tujuan belum diisi"}</p>
    <small class="aa-lbl">Lampiran</small><div class="aa-lamps">${lamp}</div>${aksi}</section>`;
}
/** Peta mini baca saja: titik tujuan dan lingkaran zona kantor. */
async function petaDetail() {
  const el = K.root && K.root.querySelector("#aa-peta") || document.querySelector("#mr-layer #aa-peta"); if (!el) return;
  const d = P.daftar.find((x) => x.id === el.dataset.id); if (!d) return;
  const lamp = (el.closest(".aa-detail") || document).querySelectorAll(".aa-lamp[data-path]");
  lamp.forEach((a) => urlBerkas(a.dataset.path).then((u) => { a.href = u; if (/\.(jpe?g|png|webp|gif)$/i.test(a.dataset.path)) { a.classList.add("aa-lamp--img"); const im = document.createElement("img"); im.alt = ""; im.onerror = () => { im.remove(); a.classList.remove("aa-lamp--img"); a.querySelector("i").textContent = "IMG"; }; im.src = u; a.querySelector("i").textContent = ""; a.querySelector("i").appendChild(im); } }).catch(() => { a.classList.add("aa-lamp--galat"); a.removeAttribute("href"); a.title = "Lampiran belum bisa dibuka"; }));
  if (d.lat == null) { el.classList.add("aa-peta--kosong"); return; }
  let L; try { L = await muatLeaflet(); } catch (er) { el.innerHTML = '<p class="aa-cat galat-otomatis">Peta belum bisa dimuat.</p>'; return; }
  if (!el.isConnected) return;
  lepasPeta(el.parentElement);
  const m = catatPeta(L.map(el, { scrollWheelZoom: false, zoomControl: false, attributionControl: false })); P.peta = m;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(m);
  const warna = warnaTema("--accent", "#F7941D"), pts = [[d.lat, d.lng]];
  L.circleMarker([d.lat, d.lng], { radius: 9, color: warnaTema("--surface", "#fff"), weight: 2, fillColor: warna, fillOpacity: 1 }).addTo(m);
  const kt = zonaKantor(); if (kt) { L.circle([kt.lat, kt.lng], { radius: kt.radius || 100, color: warnaTema("--mr-info", "#1d5fa8"), weight: 2, fillOpacity: 0.12 }).addTo(m); pts.push([kt.lat, kt.lng]); }
  pts.length > 1 ? m.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 16, animate: false }) : m.setView(pts[0], 15, { animate: false });
  requestAnimationFrame(() => { if (el.isConnected) m.invalidateSize(); });
}
async function putuskan(id, setuju) {
  const d = P.daftar.find((x) => x.id === id); if (!d || P.sibuk) return;
  const wadah = document.querySelector("#mr-layer .aa-detail") || K.root.querySelector(".aa-detail"), cat = wadah && wadah.querySelector("#aa-cat"), err = wadah && wadah.querySelector("#aa-err");
  const catatan = cat ? cat.value.trim() : "";
  if (!setuju && !catatan) { if (err) { err.textContent = "Isi catatan HRD dulu agar karyawan tahu alasan penolakan."; err.hidden = false; } if (cat) cat.focus(); return toast("Isi catatan HRD dulu agar karyawan tahu alasan penolakan.", "bahaya"); }
  P.sibuk = true; rerender();
  try {
    await panggil("putuskanDinas", { id, setuju, catatan });
    Object.assign(d, { status: setuju ? "disetujui" : "ditolak", catatanHrd: catatan, diputusOleh: K.u.uid, otomatis: false });
    toast(setuju ? `Dinas luar <b>${e(nama(d.uid, d.nama))}</b> disetujui.` : `Ditolak. <b>${e(nama(d.uid, d.nama))}</b> diminta kembali ke kantor.`);
    if (hp()) tutupLayer();
    P.pilih = (tampil()[0] || {}).id || "";
  } catch (er) { console.error(er); toast(`<b>Keputusan belum tersimpan.</b> ${e(String(er.code || "").startsWith("functions/") ? er.message : "Periksa koneksi, lalu coba lagi.")}`, "bahaya"); }
  P.sibuk = false; rerender();
}
function rerender() { gambar(); if (hp() && document.querySelector("#mr-layer .aa-detail")) { const d = P.daftar.find((x) => x.id === P.pilih); if (d) { const l = document.querySelector("#mr-layer .aa-isi"); if (l) l.innerHTML = htmlDetail(d); petaDetail(); } } }
function bukaDetailHp(id) {
  P.pilih = id; const d = P.daftar.find((x) => x.id === id); if (!d) return;
  bukaLayer(`<header class="mr-panel__kepala"><div><h2>Pengajuan dinas luar</h2></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></header><div class="mr-panel__isi aa-isi">${htmlDetail(d)}</div>`, { onTutup: () => lepasPeta(document.getElementById("mr-layer")) });
  petaDetail();
}

/* ---------------- aksi (delegasi klik) ---------------- */
function pasangAksi(el) {
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-aa]"); if (!b) return;
    const a = b.dataset.aa;
    if (a === "tab") { K.tab = b.dataset.tab; history.replaceState(null, "", "#absensi/" + K.tab); gambar(); return muatTabAktif(); }
    if (a === "ulang") { K.siap = false; K.galat = ""; gambar(); return muatDasar().then(() => { gambar(); muatTabAktif(); }); }
    if (a === "segar-hari") return muatHari();
    if (a === "foto") return lihatFoto(b.dataset.uid);
    if (a === "saring") { P.saring = b.dataset.v; P.pilih = ""; return muatDinas(); }
    if (a === "aju") { if (hp()) return bukaDetailHp(b.dataset.id); P.pilih = b.dataset.id; return gambar(); }
    if (a === "setuju" || a === "tolak") return putuskan(b.dataset.id, a === "setuju");
    if (a.startsWith("z-")) return aksiZona(a, b, ev);
    if (a.startsWith("d-")) return aksiDepo(a, b);
    if (a.startsWith("l-")) return aksiLaporan(a, b, ev);
  });
  el.addEventListener("change", (ev) => { const b = ev.target.closest("[data-aa]"); if (!b) return; if (b.dataset.aa.startsWith("z-")) ubahZona(b.dataset.aa, b); if (b.dataset.aa.startsWith("l-")) ubahLaporan(b.dataset.aa, b); if (b.dataset.aa.startsWith("d-")) ubahDepo(b.dataset.aa, b); });
  el.addEventListener("input", (ev) => { const b = ev.target.closest("[data-aa]"); if (b && b.dataset.aa === "cat") { const er = el.querySelector("#aa-err"); if (er) er.hidden = true; } });
}
