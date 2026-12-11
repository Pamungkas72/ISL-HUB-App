// Pengaturan > Biaya sistem (master dan admin): sisa saldo prabayar Google Cloud, grafik, pemakaian per layanan, riwayat top up.
// Data ditulis server; klien hanya membaca dan mencatat top up/saldo awal lewat callable. Acuan: docs/kesepakatan/biaya-sistem.md (desain B).
import { e, $, toast, bukaLayer, tutupLayer } from "./ui.js";
import { app, auth, db } from "./firebase-config.js";
import { ikon } from "./ikon.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";
import { getStorage, ref as sRef, uploadBytes } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";
import { collection, query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { dengarBiaya, pantauBiaya, galatBiaya, ms, rupiah, tglTeks, statusDari, terlambat, hariTeks } from "./biaya-sistem-status.js";

const MIN_TOPUP = 10000, MAKS_BUKTI = 5 * 1048576;
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
let R = null, TOP = null, galatTop = false, root = null, ro = null, langgananTop = false;
const hariIniWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const hp = () => matchMedia("(max-width: 760px)").matches;
const fn = (n) => httpsCallable(getFunctions(app, "asia-southeast2"), n);
const ringkasAngka = (n) => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : n >= 1e3 ? Math.round(n / 1e3).toLocaleString("id-ID") + " rb" : String(Math.round(n)); };
const gb = (n) => (Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });

/* ---------- bagian halaman ---------- */
function banner(s) {
  const hari = hariTeks(R), tgl = R.tglHabis ? tglTeks(R.tglHabis) : "";
  const ban = (kls, ik, isi) => `<div class="mr-banner bx-ban bx-ban--${kls}" data-penting>${ikon(ik, 18)}<div>${isi}</div></div>`; // data-penting: hilang otomatis 15 dtk tanpa ikut pindah ke lonceng
  if (s === "aman") return ban("ok", "cek", hari === null ? `<b>Saldo aman.</b> Perkiraan habis lebih dari 90 hari lagi.` : `<b>Saldo aman.</b> Perkiraan habis ${e(tgl)} (${hari} hari lagi).`);
  if (s === "waspada") return ban("warn", "peringatan", `<b>Saldo diperkirakan habis ${e(tgl)} (${hari} hari lagi).</b> Segera top up di Google Cloud Console agar database dan fungsi tidak berhenti.`);
  return ban("bahaya", "peringatan", `<b>${hari === null ? `Bahaya: saldo tinggal ${rupiah(R.sisa)}, kurang dari 10% saldo acuan.` : `Bahaya: saldo tinggal ${rupiah(R.sisa)}, habis ±${e(tgl)} (${hari} hari lagi).`}</b> Top up hari ini. Bila saldo habis, Google menghentikan database dan fungsi sampai saldo diisi.`);
}
const bannerTelat = () => `<div class="mr-banner bx-ban bx-ban--warn" data-penting>${ikon("peringatan", 18)}<div><b>Data biaya dari Google belum diperbarui sejak ${e(tglTeks(R.budgetDiterima, { jam: true, tahun: false }))} (lebih dari 48 jam).</b> Angka di bawah mungkin kurang dari biaya sebenarnya. Periksa sambungan Budget di Google Cloud Console.</div></div>`;

function kpi(s) {
  const hari = hariTeks(R), k = (kls, attr, nilai, label, pendek) => `<div class="bx-kpi" title="${e(label)}"><b class="${kls}"${attr ? ` data-animasi-angka="${attr}"` : ""}>${nilai}</b><span>${pendek ? `<i class="bx-l-d">${label}</i><i class="bx-l-p">${pendek}</i>` : label}</span></div>`;
  return `<div class="bx-kpis">${k(`bx-nilai bx-nilai--${s}`, "bx-sisa", rupiah(R.sisa), "Sisa saldo")}${k("", hari === null ? "" : "bx-hari", hari === null ? "> 90 hari" : `${hari} hari`, "Perkiraan habis")}${k("", "bx-bulan", rupiah(R.biayaBulan), "Biaya bulan ini")}${k("", "bx-rata", rupiah(R.rataHarian), "Rata-rata/hari (7 hari)", "Rata-rata/hari")}</div>`;
}

function pemakaian() {
  const p = R.pemakaian || {}, po = R.porsi || {}, fs = p.firestore || {}, fu = p.fungsi || {}, st = p.storage || {}, ho = p.hosting || {};
  const ada = (x) => x !== undefined && x !== null, sv = (x, f) => (ada(x) ? f(x) : "–"); // metrik yang gagal dibaca server tampil "–"
  const baris = [
    ["firestore", "Firestore (database)", `${sv(fs.baca, ringkasAngka)} baca · ${sv(fs.tulis, ringkasAngka)} tulis · ${sv(fs.hapus, ringkasAngka)} hapus`],
    ["fungsi", "Cloud Functions", `${sv(fu.panggilan, ringkasAngka)} panggilan`],
    ["storage", "Storage (foto, berkas)", `${sv(st.gb, gb)} GB tersimpan`],
    ["hosting", "Hosting", `${sv(ho.gb, gb)} GB transfer`],
    ["lainnya", "Lainnya", "Build, registry, Pub/Sub"],
  ].sort((a, b) => (Number(po[b[0]]) || 0) - (Number(po[a[0]]) || 0));
  const mobil = hp(), bln = /^\d{4}-(\d{2})/.exec(R.bulan || ""), sampai = ms(R.pemakaianDiperbarui) || ms(R.budgetDiterima);
  const sub = bln ? `${BULAN[+bln[1] - 1]}${sampai ? `, sampai ${tglTeks(sampai, { tahun: false })}` : ""}` : "";
  return `<section class="st-kartu bx-kartu" id="bx-pakai"><h3>Pemakaian per layanan</h3>${sub ? `<div class="mr-sub">${e(sub)}</div>` : ""}
    <table class="bx-tb"><thead><tr><th>Layanan</th>${mobil ? "" : "<th>Pemakaian</th>"}<th>Biaya (perkiraan)</th></tr></thead><tbody>
    ${baris.map(([k, n, u]) => `<tr><td>${n}${mobil ? `<div class="mr-sub">${e(u)}</div>` : ""}</td>${mobil ? "" : `<td class="mr-sub">${e(u)}</td>`}<td><b>${rupiah(po[k])}</b></td></tr>`).join("")}
    <tr class="bx-total"><td><b>Total</b></td>${mobil ? "" : "<td></td>"}<td><b>${rupiah(R.biayaBulan)}</b></td></tr></tbody></table>
    <p class="mr-sub bx-cat">Rupiah per layanan adalah porsi perkiraan dari total resmi Google. Angka Total adalah angka resmi.</p></section>`;
}

function riwayat() {
  const daftar = TOP === null ? null : TOP;
  const nama = (t) => { const n = String(t.olehNama || ""); return n && !n.includes("@") ? n : ""; }; // nama, tidak pernah email
  const isi = daftar === null ? `<div class="st-stat">Memuat…</div>` : daftar.length ? daftar.map((t) => `<div class="bx-li"><b>${rupiah(t.nominal)}</b><span class="mr-sub">${e(tglTeks(t.tgl))}</span><small>Dicatat${nama(t) ? " " + e(nama(t)) : ""} · ${t.bukti ? "bukti terlampir" : "tanpa bukti"}</small></div>`).join("") : `<div class="st-stat">Belum ada top up.</div>`;
  return `<section class="st-kartu bx-kartu" id="bx-riwayat"><div class="bx-baris"><h3>Riwayat top up</h3><button type="button" class="mr-btn bx-kecil" data-bx="saldo">Ubah saldo awal</button></div>
    <div class="mr-sub">Saldo awal ${rupiah(R.saldoAwal)} · ${e(tglTeks(R.saldoAwalTgl))}</div>${isi}</section>`;
}

function html() {
  if (galatBiaya() || galatTop) return `<div class="mr-galat" role="alert">Data biaya belum bisa dimuat. Muat ulang halaman.</div>`;
  if (R === null) return `<div class="st-stat">Memuat…</div>`;
  const s = statusDari(R), judul = `<section class="st-kartu bx-kartu"><h3>Biaya sistem</h3><p>Pemakaian dan sisa saldo backend (Firebase / Google Cloud). Hanya master dan admin.</p></section>`;
  if (s === "kosong") return `<div class="bx-col">${judul}<section class="st-kartu bx-kartu bx-kosong"><span class="bx-kosong__ik" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2"/></svg></span><h3>Saldo belum diatur</h3><p>Isi saldo prabayar saat ini dari Google Cloud Console › Billing › Overview. Setelah itu sisa saldo dan perkiraan habis dihitung otomatis dari biaya harian.</p><button type="button" class="mr-btn mr-btn--utama" data-bx="saldo">Isi saldo awal</button></section>
    ${R.biayaBulan != null ? `<div class="mr-banner">${ikon("info", 18)}<div>Pemakaian per layanan sudah terbaca dari Google. Biaya bulan ini ${rupiah(R.biayaBulan)}.</div></div>` : ""}</div>`;
  const telat = terlambat(R);
  return `<div class="bx-col">${judul}${telat ? bannerTelat() : banner(s)}${kpi(s)}
    <section class="st-kartu bx-kartu" id="bx-grafik"><div class="bx-baris"><h3>Saldo 6 minggu terakhir</h3><button type="button" class="mr-btn mr-btn--utama" data-bx="topup">+ Catat top up</button></div><div class="bx-fig"><svg id="bx-gfk" role="img" aria-label="Grafik saldo"></svg></div><div class="mr-sub">Garis putus-putus = perkiraan bila pemakaian tetap seperti 7 hari terakhir.</div></section>
    <div class="bx-dua">${pemakaian()}${riwayat()}</div>
    <p class="mr-sub bx-waktu">Data biaya dari Google diperbarui ${e(tglTeks(R.budgetDiterima, { jam: true, tahun: false }))} · jeda hingga 24 jam · pemakaian per layanan tiap 6 jam</p></div>`;
}

/* ---------- grafik SVG ---------- */
const bagus = (v) => { const p = Math.pow(10, Math.floor(Math.log10(v || 1))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const tik = (v) => (v >= 1e6 ? (v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "jt" : v > 0 ? Math.round(v / 1e3) + "rb" : "0");
function gambarGrafik() {
  const svg = $("#bx-gfk"); if (!svg || !R) return;
  const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
  const pts = [...(R.grafik || [])].filter((p) => p && p.tgl).sort((a, b) => (a.tgl < b.tgl ? -1 : 1)), s = statusDari(R) === "kosong" ? "aman" : statusDari(R);
  if (!pts.length) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="bx-g-t">Belum ada data grafik.</text>`; return; }
  const L = 46, Rg = 12, T = 14, B = 28, sempit = W < 520, n = pts.length, rata = Number(R.rataHarian) || 0, hari = hariTeks(R);
  const ex = rata > 0 ? (hari !== null ? Math.min(hari, 45) : 30) : 0, habis = rata > 0 && hari !== null && hari <= 45;
  const akhir = n - 1, awalSaldo = pts[akhir].saldo, nilaiAkhir = habis ? 0 : Math.max(0, awalSaldo - rata * ex);
  const maks = bagus(Math.max(...pts.map((p) => p.saldo), 1) * 1.08), dom = Math.max(1, akhir + ex);
  const x = (i) => L + (i / dom) * (W - L - Rg), y = (v) => T + (1 - Math.max(0, v) / maks) * (H - T - B);
  const lbl = (txt, px, py, anc, kls) => `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="${anc}" class="bx-g-t ${kls || ""}">${txt}</text>`;
  const lebar = (t) => String(t).length * 6.4;
  let o = [0, maks / 2, maks].map((v) => `<line x1="${L}" x2="${W - Rg}" y1="${y(v)}" y2="${y(v)}" class="bx-g-grid"/>${lbl(tik(v), 0, y(v) + 4, "start")}`).join("");
  o += `<path d="${pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(p.saldo).toFixed(1)).join("")}" class="bx-g-line"/>`;
  const xT = x(akhir), yT = y(awalSaldo), teksHari = `Hari ini ${rupiah(R.sisa ?? awalSaldo)}`, kiri = xT - 10 - lebar(teksHari) >= L;
  const kotak = [[kiri ? xT - 10 - lebar(teksHari) : xT + 10, kiri ? xT - 10 : xT + 10 + lebar(teksHari)]]; // kotak label yang sudah terpakai (hindari tabrakan)
  const bebas = (a, b) => kotak.every(([c, d]) => b < c - 6 || a > d + 6);
  if (ex) {
    const xE = x(akhir + ex), yE = y(nilaiAkhir);
    o += `<path d="M${xT.toFixed(1)},${yT.toFixed(1)}L${xE.toFixed(1)},${yE.toFixed(1)}" class="bx-g-proj bx-g-proj--${s}"/>`;
    if (habis) {
      const t = `Habis ±${tglTeks(R.tglHabis, { tahun: false })}`, w = lebar(t), a = Math.min(xE + 6, W - 4);
      o += `<circle cx="${xE.toFixed(1)}" cy="${yE.toFixed(1)}" r="5" class="bx-g-dot bx-g-dot--${s}"/>${lbl(t, a, Math.min(yE + 16, H - 4), "end", `bx-g-habis--${s}`)}`;
      kotak.push([a - w, a]);
    }
  }
  const topup = (TOP || []).filter((t) => t.tgl >= pts[0].tgl && t.tgl <= pts[akhir].tgl).sort((a, b) => (a.tgl < b.tgl ? -1 : 1));
  topup.forEach((t) => {
    const i = Math.max(0, pts.findIndex((p) => p.tgl >= t.tgl)), px = x(i), py = y(pts[i].saldo), lb = "▲ top up", a = px - 6, b = a + lebar(lb);
    const penuh = bebas(a, b) && px + 40 < W && py > T + 18, kecil = !penuh && bebas(px - 5, px + 5);
    if (penuh) { kotak.push([a, b]); o += lbl(lb, a + 6, py - 8, "start", "bx-g-top"); } else if (kecil) { kotak.push([px - 5, px + 5]); o += lbl("▲", px, py - 8, "middle", "bx-g-top"); }
  });
  o += `<circle cx="${xT.toFixed(1)}" cy="${yT.toFixed(1)}" r="5" class="bx-g-dot"/>${lbl(teksHari, kiri ? xT - 10 : xT + 10, Math.max(12, yT - 10), kiri ? "end" : "start", "bx-g-hari")}`;
  if (!sempit) [0, 14, 28].filter((i) => i < akhir).forEach((i) => { const t = tglTeks(pts[i].tgl, { tahun: false }), px = x(i); if (bebas(px - 20, px + 20) || i === 0) o += lbl(t, px, H - 6, "middle"); });
  svg.innerHTML = o;
}
function pasangGrafik() {
  if (ro) ro.disconnect();
  const fig = $(".bx-fig"); if (!fig) return;
  gambarGrafik(); ro = new ResizeObserver(() => gambarGrafik()); ro.observe(fig);
}

/* ---------- dialog ---------- */
const kepala = (judul) => `<header class="mr-panel__kepala"><div><h2>${judul}</h2></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></header>`;
/** Angka bulat dari ketikan bebas: desimal (",89" atau ".00") dibuang dulu, baru pemisah ribuan dan huruf. */
const angkaDari = (v) => { let t = String(v || "").replace(/[^\d.,]/g, ""); t = t.replace(/[.,]\d{1,2}$/, ""); const d = t.replace(/\D/g, ""); return d ? Number(d) : NaN; };
const PESAN = { "invalid-argument": "Data tidak valid. Periksa nominal dan tanggal.", "permission-denied": "Akun ini tidak boleh mengubah biaya sistem.", unauthenticated: "Sesi berakhir. Masuk ulang lalu coba lagi." };
const sebab = (er) => { const k = String((er && er.code) || ""), x = k.replace(/^functions\//, ""); return PESAN[x] || (k.startsWith("storage/") ? "Bukti belum bisa diunggah. Periksa koneksi lalu coba lagi." : "Belum tersambung ke server. Coba lagi."); };
function galat(t, sebabTeks) { const g = $("#bx-err"); if (g) { g.innerHTML = t ? `<span>${e(t)}</span>${sebabTeks ? ` <span>${e(sebabTeks)}</span>` : ""}` : ""; g.hidden = !t; } const i = $("#bx-nom"); if (i) i.setAttribute("aria-invalid", t ? "true" : "false"); }
function dialogTopup() {
  bukaLayer(`${kepala("Catat top up")}<form class="mr-panel__isi bx-form" id="bx-form" novalidate><p class="mr-sub">Catat setelah top up berhasil di Google Cloud Console. Aplikasi tidak memproses pembayaran.</p>
    <label class="mr-f"><span>Tanggal top up</span><input id="bx-tgl" type="date" value="${hariIniWib()}" max="${hariIniWib()}"></label>
    <label class="mr-f"><span>Nominal (Rp)</span><input id="bx-nom" inputmode="numeric" autocomplete="off" placeholder="mis. 200000"><small class="mr-sub" id="bx-prev" aria-live="polite"></small><em class="bx-err" id="bx-err" role="alert" hidden></em></label>
    <div class="mr-f"><span>Foto bukti (opsional)</span><input type="file" id="bx-bukti" class="bx-sr" accept="image/jpeg,image/png,image/webp,application/pdf"><label for="bx-bukti" class="bx-foto" id="bx-foto">Pilih foto atau PDF bukti transfer</label></div></form>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-bx="simpan-topup">Simpan top up</button></footer>`, { lebar: "bx" });
  pasangEnter();
}
function dialogSaldo() {
  bukaLayer(`${kepala("Saldo awal")}<form class="mr-panel__isi bx-form" id="bx-form" novalidate><p class="mr-sub">Salin angka "Saldo" dari Google Cloud Console › Billing › Overview. Mulai tanggal ini, sisa saldo = saldo awal + top up − biaya harian.</p>
    <label class="mr-f"><span>Saldo saat ini (Rp)</span><input id="bx-nom" inputmode="numeric" autocomplete="off" value="${R && R.saldoAwal != null ? Math.round(R.saldoAwal) : ""}"><small class="mr-sub" id="bx-prev" aria-live="polite"></small><em class="bx-err" id="bx-err" role="alert" hidden></em></label>
    <label class="mr-f"><span>Per tanggal</span><input id="bx-tgl" type="date" value="${(R && R.saldoAwalTgl) || hariIniWib()}" max="${hariIniWib()}"></label>
    <p class="mr-sub">Mengubah saldo awal menghitung ulang sisa saldo. Perubahan dicatat di riwayat dengan nama Anda.</p></form>
    <footer class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-bx="simpan-saldo">Simpan saldo</button></footer>`, { lebar: "bx" });
  pasangEnter();
}
/* HP: tanpa fokus otomatis (papan ketik menyembunyikan tombol Simpan); Enter di kolom nominal menyimpan. */
function pasangEnter() { const i = $("#bx-nom"); if (!i) return; if (!hp()) i.focus({ preventScroll: true }); i.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); const b = $('[data-bx^="simpan-"]'); if (b) b.click(); } }); }
let sibuk = false;
async function simpanTopup(btn) {
  const nominal = angkaDari($("#bx-nom").value), tgl = $("#bx-tgl").value, f = $("#bx-bukti").files[0];
  if (!(nominal >= MIN_TOPUP)) return galat("Isi nominal top up, minimal Rp 10.000.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return galat("Isi tanggal top up.");
  if (f && (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type) || f.size > MAKS_BUKTI)) return galat("Bukti harus foto atau PDF, maksimal 5 MB.");
  galat(""); sibuk = true; btn.disabled = true; btn.textContent = "Menyimpan…";
  try {
    let bukti = null;
    if (f) { const ext = f.type === "application/pdf" ? "pdf" : f.type.split("/")[1].replace("jpeg", "jpg"); bukti = `biaya_topup/${auth.currentUser.uid}/${Date.now()}.${ext}`; await uploadBytes(sRef(getStorage(app), bukti), f, { contentType: f.type }); }
    await fn("biayaCatatTopup")({ tgl, nominal, ...(bukti ? { bukti } : {}) });
    tutupLayer(); toast("Top up tersimpan. Status saldo dihitung ulang.");
  } catch (er) { galat("Top up belum tersimpan.", sebab(er)); btn.disabled = false; btn.textContent = "Simpan top up"; }
  sibuk = false;
}
async function simpanSaldo(btn) {
  const nominal = angkaDari($("#bx-nom").value), tgl = $("#bx-tgl").value;
  if (!Number.isFinite(nominal)) return galat("Isi saldo saat ini.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return galat("Isi tanggal saldo.");
  galat(""); sibuk = true; btn.disabled = true; btn.textContent = "Menyimpan…";
  try { await fn("biayaAturSaldo")({ nominal, tgl }); tutupLayer(); toast("Saldo awal tersimpan."); }
  catch (er) { galat("Saldo belum tersimpan.", sebab(er)); btn.disabled = false; btn.textContent = "Simpan saldo"; }
  sibuk = false;
}
document.addEventListener("click", (ev) => {
  const t = ev.target.closest("[data-bx]"); if (!t || sibuk) return;
  const a = t.dataset.bx;
  if (a === "topup") dialogTopup(); else if (a === "saldo") dialogSaldo();
  else if (a === "simpan-topup") simpanTopup(t); else if (a === "simpan-saldo") simpanSaldo(t);
});
document.addEventListener("input", (ev) => { if (ev.target.id === "bx-nom") { const n = angkaDari(ev.target.value), p = $("#bx-prev"); if (p) p.textContent = Number.isFinite(n) ? "= " + rupiah(n) : ""; } });
document.addEventListener("change", (ev) => { if (ev.target.id === "bx-bukti") { const f = ev.target.files[0], l = $("#bx-foto"); if (l) l.textContent = f ? f.name : "Pilih foto atau PDF bukti transfer"; } });
document.addEventListener("submit", (ev) => { if (ev.target.id === "bx-form") { ev.preventDefault(); const b = $('[data-bx^="simpan-"]'); if (b) b.click(); } });

/* ---------- pasang ke Pengaturan ---------- */
const segar = () => { if (root && root.isConnected) { root.innerHTML = html(); pasangGrafik(); } };
/** Dipanggil tiap render Pengaturan; el = #bx-root. */
export function isiBiaya(el) {
  root = el; pantauBiaya(); segar();
  if (!langgananTop) {
    langgananTop = true; dengarBiaya((r) => { R = r; segar(); }); if (galatBiaya()) segar();
    onSnapshot(query(collection(db, "biaya_topup"), orderBy("tgl", "desc")), (s) => { TOP = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.tgl === b.tgl ? (ms(b.dibuat) || 0) - (ms(a.dibuat) || 0) : a.tgl < b.tgl ? 1 : -1)); segar(); }, (er) => { console.warn("Riwayat top up:", er && er.code); galatTop = true; segar(); });
  }
}
