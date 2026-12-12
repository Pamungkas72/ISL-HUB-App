import { renderNav } from "./nav.js";
import { navItems as semuaNav, SEMBUNYI_PERAN } from "./nav-config.js";
import { labelAkun } from "./config-akses.js";
import { mulaiNamaAkun } from "./nama-akun.js";
import { itemTersembunyi, levelAkses, MODUL_NAV } from "./akses.js";
import { semuaItem, muatUlang, bukaTujuan } from "./notifikasi.js";
import { db } from "./firebase-config.js";
import { absensiAktif } from "./fitur.js";
import * as H from "./daily-job-hitung.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// Dipanggil router (app.html#beranda). Login dan peran sudah diperiksa di app-boot.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rp = (n) => (n >= 1e9 ? `Rp ${(n / 1e9).toFixed(2).replace(".", ",")} M` : n >= 1e6 ? `Rp ${Math.round(n / 1e6).toLocaleString("id-ID")} jt` : `Rp ${Math.round(n).toLocaleString("id-ID")}`);
const PER = [["bulan", "Bulan ini", "Revenue bulan ini"], ["3bulan", "3 bulan", "Revenue 3 bulan terakhir"], ["tahun", "Tahun ini", "Revenue tahun ini"]];
const St = { per: "bulan", ubahTarget: false, notif: [], dj: null, abs: null, navItems: semuaNav, nama: "", peran: "" };
let root = null, user = null;

const singkat = (t) => (String(t).length > 40 ? String(t).slice(0, 39).trimEnd() + "…" : String(t));
const sapa = () => { const j = new Date().getHours(); return j < 11 ? "Selamat pagi" : j < 15 ? "Selamat siang" : j < 19 ? "Selamat sore" : "Selamat malam"; };
const tanggal = () => new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const ada = (id) => St.navItems.some((i) => i.id === id); // modul yang tidak bisa dibuka akun tidak ditautkan
// Kartu KPI: tautan bila ada tujuan (h) dan label aksi (a); angka dianimasikan dari 0.
const kpi = (l, v, d, c = "", h = "", a = "") => { const isi = `<small>${l}</small><b data-animasi-angka="kpi:${l}">${v}</b><span class="${c}">${d}</span>`; return h && a ? `<a class="bd-kpi bd-kpi--tautan" href="app.html${h}">${isi}<span class="bd-kpi__aksi">${a} ›</span></a>` : `<div class="bd-kpi">${isi}</div>`; };

function blokRevenue(r, peran) {
  const pr = r.target > 0 ? Math.min(100, Math.round((r.omzet / r.target) * 100)) : null, label = PER.find((p) => p[0] === St.per)[2];
  const naik = r.lalu ? Math.round(((r.omzet - r.lalu) / r.lalu) * 100) : null;
  const sisa = r.sisaHari && r.target > r.omzet ? ` · sisa ${r.sisaHari} hari, butuh ${rp((r.target - r.omzet) / r.sisaHari)}/hari` : "";
  const bagi = St.per === "bulan" ? 1 : St.per === "3bulan" ? 3 : 12;
  const target = St.ubahTarget
    ? `<form class="bd-tg" data-bd-form><label>Target revenue per bulan (Rp)<input name="t" inputmode="numeric" data-ribuan-live value="${esc(String(Math.round(r.target / bagi) || ""))}" autocomplete="off"></label><button class="mr-btn mr-btn--utama" type="submit">Simpan</button><button class="mr-btn" type="button" data-bd="batal">Batal</button></form>`
    : `<small>${pr === null ? "Target belum diatur" : `${pr}% dari target ${rp(r.target)}${esc(sisa)}`}${peran === "master" ? ` · <button class="bd-link" data-bd="target">${r.target > 0 ? "Ubah" : "Atur target"}</button>` : ""}</small>`;
  const lap = `<a class="bd-link bd-link--lap" href="app.html#laporan">Lihat laporan ›</a>`;
  return `<section class="bd-kartu bd-rev"><div class="bd-rev__atas"><div><small>${label}${r.dariOrder ? "" : " (disetujui)"}</small><div class="bd-rev__nilai" data-animasi-angka="rev">${rp(r.omzet)}${naik === null ? "" : ` <em class="${naik >= 0 ? "up" : "dn"}">${naik >= 0 ? "▲" : "▼"} ${Math.abs(naik)}%</em>`}</div>${target}${St.ubahTarget ? "" : lap}</div>
    <div class="bd-seg" role="tablist">${PER.map((p) => `<button type="button" role="tab" aria-selected="${p[0] === St.per}" data-bd-per="${p[0]}">${p[1]}</button>`).join("")}</div></div>${pr === null ? "" : `<div class="bd-bar bd-bar--besar"><i style="width:${pr}%"></i></div>`}</section>`;
}
function spark(pts, bawah) {
  const mx = Math.max(...pts, 1), w = 84, h = 26, d = pts.map((v, i) => `${i ? "L" : "M"}${((i * w) / (pts.length - 1)).toFixed(1)} ${(h - 2 - (v / mx) * (h - 6)).toFixed(1)}`).join(" ");
  return `<svg class="bd-spark ${bawah ? "is-bawah" : ""}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}"/></svg>`;
}
function blokLini(r) {
  const mx = Math.max(...r.lini.map((l) => l.omzet), 1), pct = (l) => (l.margin === null ? "" : `<span class="bd-pil ${l.bawahTarget ? "is-bawah" : ""}">${Math.round(l.margin)}%</span>`);
  const isi = r.lini.length ? `<div class="bd-tabel${r.margin === null ? " bd-tabel--tm" : ""}"><div class="bd-tabel__h"><span>Lini bisnis</span><span>Revenue</span><span>Porsi</span>${r.margin !== null ? "<span>Margin</span>" : ""}<span>Order</span><span>Tren</span><span></span></div>${r.lini.map((l) => `<div class="bd-tabel__r"><b>${esc(l.nama)}</b><span class="bd-rv">${rp(l.omzet)}</span><div class="bd-bar"><i class="${l.bawahTarget ? "is-bawah" : ""}" style="width:${Math.round((l.omzet / mx) * 100)}%"></i></div>${r.margin !== null ? pct(l) : ""}<span class="bd-od">${l.order} order</span>${spark(l.tren, l.bawahTarget)}<a class="bd-lap" href="app.html#laporan/lini/${encodeURIComponent(l.nama)}" aria-label="Laporan ${esc(l.nama)}"><span class="bd-lap__t">Laporan</span> ›</a></div>`).join("")}</div>${r.margin !== null ? `<small class="bd-cat">Margin oranye = di bawah target margin lini. Porsi = perbandingan dengan lini terbesar.</small>` : ""}` : `<p class="bd-kosong">Belum ada revenue pada periode ini.</p>`;
  return `<section class="bd-kartu"><h3>Performa per lini bisnis<a href="app.html#laporan">Laporan ›</a></h3>${isi}</section>`;
}
function blokDJ() {
  if (!St.dj || !St.dj.length) return "";
  return `<section class="bd-blok"><h3 class="bd-jud">Daily Job per kelompok${ada("dailyjob") ? `<a href="app.html#dailyjob">Semua kelompok ›</a>` : ""}</h3><div class="bd-dj">${St.dj.map((k) => `<${ada("dailyjob") ? `a href="app.html#dailyjob/kelompok/${encodeURIComponent(k.id)}"` : "div"} class="bd-kartu bd-djk"><div class="bd-djk__h"><b>${esc(k.nama)}</b>${ada("dailyjob") ? "<span>Buka ›</span>" : ""}</div><div class="bd-djk__g">${[["Masuk", k.masuk], ["Selesai", k.selesai], ["Backlog", k.backlog], ["Terlambat", k.terlambat]].map((x) => `<div><small>${x[0]}</small><b class="${x[0] === "Terlambat" && x[1] ? "dn" : ""}">${x[1]}</b></div>`).join("")}</div><div class="bd-bar"><i style="width:${k.persenTepat ?? 0}%"></i></div><small data-animasi-angka="djp:${esc(k.id)}">${k.persenTepat === null ? "Belum ada job selesai bulan ini" : `${k.persenTepat}% job selesai tepat waktu`}</small></${ada("dailyjob") ? "a" : "div"}>`).join("")}</div></section>`;
}
function blokTugas() {
  const L = St.notif.filter((i) => i.level !== "info").concat(St.notif.filter((i) => i.level === "info")).slice(0, 5);
  return `<section class="bd-kartu"><h3>Perlu tindakan${St.notif.length > 5 && window.__ISL_KELOLA ? `<a href="app.html#pemberitahuan">Semua (${St.notif.length}) ›</a>` : ""}</h3>${L.length ? L.map((i) => `<button type="button" class="bd-tugas" data-bd-buka="${esc(i.id)}"><i class="bd-d bd-d--${i.level}"></i><span><b>${esc(i.judul)}</b><small>${esc(i.ket)}</small></span><span class="bd-tugas__aksi">${esc(i.aksi || "Buka")} ›</span></button>`).join("") : `<p class="bd-kosong">Semua aman. Tidak ada yang perlu ditindaklanjuti.</p>`}</section>`;
}
function pintasan(peran) {
  const ada = (id) => St.navItems.some((i) => i.id === id), ikon = (id) => (St.navItems.find((i) => i.id === id) || semuaNav.find((i) => i.id === id) || {}).icon || "";
  const lv = (id) => (MODUL_NAV[id] ? levelAkses(window.__ISL_PROFIL, MODUL_NAV[id]) : 2); // Kelola = boleh membuat; Lihat = hanya membuka
  const bq = lv("quotation") >= 2, bd = lv("dailyjob") >= 2; // boleh membuat: tautan langsung ke form baru
  const d = [["quotation", bq ? "Buat quotation" : "Quotation", bq ? "#quotation/baru" : "#quotation", bq], ["dailyjob", bd ? "Catat Daily Job" : "Daily Job", bd ? "#dailyjob/catat" : "#dailyjob"], ["customer", "Customer", "#customer"], [peran === "sales" ? "legal" : "master-rate", peran === "sales" ? "MOM" : "Master Rate", peran === "sales" ? "#legal" : "#master-rate"]].filter((x) => ada(x[0]));
  if (!d.length) return ""; // akun tanpa modul apa pun: tanpa kartu Pintasan
  return `<section class="bd-kartu"><h3>Pintasan</h3><div class="bd-pin">${d.map((x) => `<a href="app.html${x[2]}" class="${x[3] ? "is-utama" : ""}"><svg viewBox="0 0 24 24">${ikon(x[0])}</svg>${x[1]}</a>`).join("")}</div></section>`;
}

/* Kartu penjualan sebelum data Quotation siap: kerangka berukuran sama (kelas dm-* di tambahan.css); galat bila gagal muat. */
const sk = (l, t) => `<span class="dm-sk" style="width:${l}%;height:${t}px"></span>`;
function kerangkaJual() {
  if (window.__islDataGalat) return `<div class="mr-galat" role="alert">Data quotation belum termuat. Periksa koneksi lalu coba lagi.</div><p><button type="button" class="mr-btn mr-btn--utama" data-bd="ulang">Coba lagi</button></p>`;
  const k = `<div class="bd-kpi bd-kpi--muat">${sk(55, 22)}${sk(80, 12)}${sk(45, 11)}</div>`;
  return `<div class="dm-redup" role="status">Memuat data penjualan…</div><div class="bd-kpis">${k.repeat(4)}</div><section class="bd-kartu bd-rev bd-rev--muat">${sk(30, 14)}${sk(90, 12)}${sk(70, 12)}</section><section class="bd-kartu bd-lini--muat">${sk(30, 14)}${sk(80, 12)}${sk(70, 12)}</section>`;
}
/* Kartu Absen hari ini (semua akun aktif); data dari absensi-karyawan.js, dimuat belakangan. */
function blokAbsen() {
  const a = St.abs; if (!a) return "";
  const [lab, jenis] = a.dibatalkan ? ["Dinas ditolak", "bahaya"] : a.libur ? ["Libur", "netral"] : !a.masuk ? ["Belum absen", "warn"] : a.pulang ? ["Lengkap", "ok"] : a.status === "terlambat" ? ["Terlambat", "warn"] : a.status === "dinas" ? ["Dinas luar", "info"] : ["Sudah masuk", "ok"];
  const utama = a.libur || (a.masuk && a.pulang) ? "" : `<a class="abs-btn abs-btn--utama" href="app.html#absen">${a.dibatalkan ? "Absen ulang" : !a.masuk ? "Absen masuk" : "Absen pulang"}</a>`;
  const info = a.dinas ? `<span>Dinas luar hari ini</span> · <span>${esc(a.dinas)}</span>` : a.libur ? `<span>Hari ini bukan hari kerja jadwal Anda</span>` : "";
  return `<section class="bd-kartu abs-bd"><h3>Absen hari ini<span class="abs-chip abs-chip--${jenis}">${lab}</span></h3>
    <div class="abs-bd__tengah"><div class="abs-bd__g"><div><small>Jam masuk</small><b>${esc(a.masuk || "–")}</b></div><div><small>Jam pulang</small><b>${esc(a.pulang || "–")}</b></div></div>
    <small class="abs-bd__info"><span>Jadwal</span> ${esc(a.tpl.nama)} ${esc(String(a.tpl.mulai).replace(":", "."))}–${esc(String(a.tpl.selesai).replace(":", "."))} · <span>toleransi ${a.toleransi} menit</span></small><small class="abs-bd__info">${info}</small></div>
    <div class="abs-bd__aksi">${utama}<a class="abs-btn abs-btn--garis" href="app.html#absen/saya">Kehadiran saya</a></div></section>`;
}
function gambar() {
  const pr = window.__ISL || {}, peran = pr.master ? "master" : pr.admin ? "admin" : pr.sales ? "sales" : "lihat", punyaRev = peran !== "lihat" && !!window.__islBeranda && !!window.__islDataSiap, muatJual = peran !== "lihat" && !punyaRev;
  const r = punyaRev ? window.__islBeranda.ringkas(St.per) : null, mendesak = St.notif.filter((i) => i.level === "bahaya").length, aksi = St.notif.filter((i) => i.level === "warn").length;
  const nama = (St.nama || "").split(/\s+/)[0], dj = St.dj || [], djTot = dj.reduce((a, k) => ({ b: a.b + k.backlog, t: a.t + k.terlambat, s: a.s + k.selesai, p: a.p + k.tepat }), { b: 0, t: 0, s: 0, p: 0 });
  const first = St.notif.find((i) => i.level === "bahaya") || St.notif[0];
  const hero = St.notif.length ? `<div class="bd-hero"><div><h2>${mendesak + aksi || St.notif.length} hal perlu tindakan hari ini</h2><p>${mendesak} mendesak · ${aksi} perlu aksi</p></div>${first ? `<button type="button" class="bd-hero__b" data-bd-buka="${esc(first.id)}">Buka yang paling mendesak: <span class="bd-hero__j">${esc(first.judul)}</span> ›</button>` : ""}</div>` : "";
  const q = (h, a) => (ada("quotation") ? [h, a] : ["", ""]), dja = (h, a) => (ada("dailyjob") ? [h, a] : ["", ""]), lap = ["#laporan", "Lihat laporan"];
  const lq = (n, t) => (n ? t.replace("#", n) : "Lihat quotation");
  const kDJ = dj.length ? kpi("Job tepat waktu", djTot.s ? `${Math.round((djTot.p / djTot.s) * 100)}%` : "—", "semua kelompok", "up", ...dja("#dailyjob", "Buka Daily Job")) + kpi("Backlog Daily Job", djTot.b, `${djTot.t} terlambat`, djTot.t ? "dn" : "", ...(djTot.t ? dja("#dailyjob/saring/terlambat", `Buka ${djTot.t} terlambat`) : dja("#dailyjob/saring/backlog", "Lihat backlog"))) : "";
  const kpis = r ? (peran === "sales"
    ? kpi("Quotation saya", r.aktif, `${r.draf} draf`, "", ...q("#quotation/status/draf", r.draf ? `Lanjutkan ${r.draf} draf` : "Lihat quotation")) + kpi("Menunggu respons", r.menunggu, "status terkirim", r.menunggu ? "dn" : "", ...q("#quotation/status/terkirim", lq(r.menunggu, "Lihat # quotation"))) + kpi("Disetujui", r.setuju, `${r.tolak} ditolak`, "up", ...q("#quotation/status/disetujui", "Lihat yang menang")) + (kDJ || kpi("Order dari QT", r.order, "periode ini", "", ...lap))
    : (r.margin !== null ? kpi("Margin rata-rata", `${r.margin.toFixed(0)}%`, "dari modal", "", ...lap) : kpi("Order", r.order, "periode ini", "", ...lap)) + kpi("Quotation menang", `${r.setuju} / ${r.setuju + r.tolak}`, r.setuju + r.tolak ? `Win rate ${Math.round((r.setuju / (r.setuju + r.tolak)) * 100)}%` : "belum ada", "up", ...q("#quotation/status/disetujui", "Lihat yang menang")) + (kDJ || kpi("Menunggu respons", r.menunggu, "status terkirim", r.menunggu ? "dn" : "", ...q("#quotation/status/terkirim", lq(r.menunggu, "Lihat # quotation"))) + kpi("Quotation aktif", r.aktif, `${r.draf} draf`, "", ...q("#quotation/status/draf", r.draf ? `Lanjutkan ${r.draf} draf` : "Lihat quotation")))) : "";
  root.innerHTML = `<div class="bd-top"><div><h1>${sapa()}${nama ? ", " + esc(nama) : ""}</h1><small>${tanggal()}</small></div></div>${hero}${blokAbsen()}
    ${r ? `<div class="bd-kpis">${kpis}</div>${blokRevenue(r, peran)}${blokLini(r)}` : muatJual ? kerangkaJual() : ""}${blokDJ()}
    <div class="bd-dua"><div>${blokTugas()}</div><div class="bd-kol">${pintasan(peran)}</div></div>`;
}

/* Daily Job: KPI bulan ini per kelompok. Master/admin semua kelompok; anggota hanya kelompoknya (aturan sama dengan halaman Daily Job). */
async function muatDJ(profil, kelola) {
  const kel = (profil && profil.kelompokDJ) || null; if (!kelola && !kel) return [];
  const ks = (await getDocs(collection(db, "dj_kelompok"))).docs.map((d) => ({ id: d.id, ...d.data() })).filter((k) => kelola || k.id === kel);
  const js = (await getDocs(kelola ? collection(db, "dj_job") : query(collection(db, "dj_job"), where("kelompokId", "==", kel)))).docs.map((d) => H.dariDok(d.id, d.data()));
  const r = H.rentang("bulan");
  return ks.sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id")).map((k) => { const x = H.hitungKpi(js.filter((j) => j.kelompokId === k.id), r); return { id: k.id, nama: k.nama || "Kelompok", masuk: x.masuk, selesai: x.selesai, tepat: x.tepat, backlog: x.backlog, terlambat: x.terlambat, persenTepat: x.persenTepat }; });
}

export async function mulaiBeranda(u, profil) {
  user = u; root = document.getElementById("bd-root");
  const nm = document.getElementById("user-email"); if (nm) nm.textContent = labelAkun(u.email, u.displayName, profil); mulaiNamaAkun(u, profil);
  St.navItems = semuaNav.filter((i) => !itemTersembunyi(profil, i) && !(MODUL_NAV[i.id] && profil && levelAkses(profil, MODUL_NAV[i.id]) === 0)); // modul yang dimatikan tidak tampil (sama dengan menu)
  St.nama = (profil && profil.nama) || u.displayName || "";
  if (!root.dataset.pasang) {
    root.dataset.pasang = "1";
    root.addEventListener("click", async (e) => {
      const t = e.target.closest("[data-bd-per],[data-bd],[data-bd-buka]"); if (!t) return;
      if (t.dataset.bd === "ulang") { if (window.__islCobaLagi) window.__islCobaLagi(); }
      else if (t.dataset.bdPer) { St.per = t.dataset.bdPer; gambar(); }
      else if (t.dataset.bd === "target") { St.ubahTarget = true; gambar(); }
      else if (t.dataset.bd === "batal") { St.ubahTarget = false; gambar(); }
      else if (t.dataset.bdBuka) { const i = St.notif.find((x) => x.id === t.dataset.bdBuka); if (i) bukaTujuan(i.tujuan); }
    });
    // data Quotation tiba / gagal / dimuat ulang / diperbarui dari server: gambar ulang kartu bila Beranda sedang tampil
    ["isl:data-siap", "isl:data-galat", "isl:data-memuat", "isl:data-segar"].forEach((n) => window.addEventListener(n, () => { if (window.__rute === "beranda" && !root.classList.contains("hidden")) gambar(); }));
    root.addEventListener("submit", async (e) => {
      if (!e.target.matches("[data-bd-form]")) return; e.preventDefault();
      const n = Number(String(new FormData(e.target).get("t")).replace(/\D/g, ""));
      try { await window.__islBeranda.simpanTarget(n); St.ubahTarget = false; gambar(); } catch (er) { alert("Target belum tersimpan: " + (er && er.message)); }
    });
  }
  delete root.dataset.sudahMasuk; renderNav("beranda"); gambar(); // buka ulang Beranda: kartu muncul berurutan lagi
  try { await muatUlang(false); St.notif = semuaItem(); gambar(); } catch (e) { console.warn("Pemberitahuan Beranda belum termuat:", e); }
  try { St.dj = await muatDJ(profil, !!window.__ISL_KELOLA); gambar(); } catch (e) { console.warn("Daily Job Beranda belum termuat:", e); }
  try { if (await absensiAktif()) { St.abs = await (await import("./absensi-karyawan.js")).ringkasHariIni(u.uid); gambar(); } else St.abs = null; } catch (e) { console.warn("Absen hari ini belum termuat:", e); }
}
