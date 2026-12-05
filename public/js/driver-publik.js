// Halaman tautan driver (driver.html?t=TOKEN): tanpa login, semua lewat callable djDriver. Lokasi wajib; langkah per titik, foto, POD, lapor kendala.
import { e, tokenDariUrl, panggil, alasanDari, pesanDari, waktuTeks, tahapHtml, titikAktif, labelRute, mapsPosisi, mapsTujuan } from "./driver-umum.js";

const root = document.getElementById("dr-root"), galat = document.getElementById("dr-galat"), token = tokenDariUrl();
const KUNCI = "isl-dr-" + token.slice(0, 12), MENIT5 = 5 * 60 * 1000;
// Snapshot server tidak memuat foto/POD yang sudah terkirim, jadi hitungannya disimpan di perangkat ini.
const lokal = (() => { try { return JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch (_) { return {}; } })();
const simpanLokal = () => { try { localStorage.setItem(KUNCI, JSON.stringify(lokal)); } catch (_) { /* abaikan */ } };
lokal.foto = lokal.foto || {};
const S = { snap: null, sampai: 0, lokOk: false, pos: null, sibuk: false, status: "" };
let timerPos = null, pantauPos = null;

const kabar = (m) => { galat.textContent = m; galat.hidden = !m; };
const posKirim = () => (S.pos ? { lat: S.pos.lat, lng: S.pos.lng } : {});

function tidakAktif(er) {
  const a = alasanDari(er), judul = a === "dibatalkan" ? "Pengiriman dibatalkan" : "Tautan sudah tidak aktif";
  const isi = a === "kedaluwarsa" ? "Batas waktu pengiriman sudah lewat. Hubungi tim Tracking ISL untuk tautan baru." : a === "dicabut" ? "Tautan sudah dicabut. Hubungi tim Tracking ISL." : a === "dibatalkan" ? "Pengiriman ini dibatalkan. Hubungi tim Tracking ISL." : "Tautan tidak ditemukan. Minta tautan baru ke tim Tracking ISL.";
  clearInterval(timerPos); if (pantauPos != null && navigator.geolocation) navigator.geolocation.clearWatch(pantauPos);
  root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>${judul}</h1><p class="dr__mu">${isi}</p></section>`;
}
// Galat panggilan: tautan mati → layar tidak aktif; selain itu pesan sementara (hilang otomatis).
function tangani(er) { if (["kedaluwarsa", "dicabut", "tidak-ada", "dibatalkan"].includes(alasanDari(er))) return tidakAktif(er); kabar(pesanDari(er)); }

const sisaTeks = () => { const j = Math.max(0, Math.ceil((S.sampai - Date.now()) / 36e5)); return j > 48 ? `${Math.ceil(j / 24)} hari` : `${j} jam`; };
const langkahBerikut = (snap) => {
  const T = titikAktif(snap);
  for (let i = 0; i < T.length; i++) { const l = T[i]; if (!l.selesai) return { i, t: l, k: !l.tiba ? "tiba" : !l.mulai ? "mulai" : "selesai", n: T.length }; }
  return null;
};
const LABEL = { tiba: () => "Saya sudah tiba", mulai: (t) => (t.t === "P" ? "Mulai muat" : "Mulai bongkar"), selesai: (t) => (t.t === "P" ? "Selesai muat" : "Selesai bongkar") };

function gambar() {
  const snap = S.snap, T = titikAktif(snap), nx = langkahBerikut(snap), selesaiPod = !!lokal.pod;
  const berikut = nx ? nx.t : null, tujuan = nx ? nx.t : T.filter((x) => x.t === "D").pop() || T[T.length - 1];
  const sapa = `<section class="dr-kartu"><h1 class="dr-judul">Halo <span data-no-i18n>${e(snap.driver || "")}</span> 👋</h1><p class="dr__mu"><span data-no-i18n>${e(snap.noDo)} · ${e(snap.plat)}</span><br><span data-no-i18n>${e(labelRute(snap))}</span></p>${tahapHtml(snap, S.status)}<p class="dr__mu">🔗 Tautan aktif · sisa <b>${e(sisaTeks())}</b></p></section>`;
  let aksi;
  if (selesaiPod) aksi = `<div class="dr-ok" role="status">Pengiriman terkirim. Terima kasih 🙏</div>`;
  else if (!S.lokOk) aksi = `<section class="dr-kartu"><b>Langkah 1: nyalakan lokasi</b><p class="dr__mu">Wajib agar langkah dan foto bisa terkirim.</p><button type="button" class="dr-btn dr-btn--besar" data-a="lokasi">📍 Nyalakan lokasi</button></section>`;
  else if (nx) {
    const nf = lokal.foto[nx.i] || 0, perluFoto = nx.k === "selesai" && !nf, ket = nx.t.t === "P" ? "muat" : "bongkar";
    aksi = `<section class="dr-kartu dr-langkah"><p class="dr__mu">Titik <b>${nx.i + 1}/${nx.n}</b> · <span>${nx.t.t === "P" ? "Muat" : "Bongkar"}</span></p><b class="dr-nama" data-no-i18n>${e(nx.t.nama)}</b>
      ${perluFoto ? `<button type="button" class="dr-btn dr-btn--besar" data-a="foto" data-i="${nx.i}">📷 Foto surat jalan ${ket}</button><p class="dr__mu">Wajib ada foto sebelum selesai.</p>` : `<button type="button" class="dr-btn dr-btn--besar" data-a="langkah" data-i="${nx.i}" data-k="${nx.k}">${LABEL[nx.k](nx.t)}</button>${nx.k !== "tiba" ? `<button type="button" class="dr-btn dr-btn--garis" data-a="foto" data-i="${nx.i}">📷 Tambah foto${nf ? ` <span data-no-i18n>×${nf}</span>` : ""}</button>` : ""}`}</section>`;
  } else aksi = `<section class="dr-kartu"><b>Barang sudah diterima</b><p class="dr__mu">Foto surat jalan yang sudah ditandatangani penerima.</p><button type="button" class="dr-btn dr-btn--besar" data-a="pod">📷 Foto POD</button></section>`;
  const peta = S.lokOk && tujuan && !selesaiPod ? `<section class="dr-kartu dr-peta"><a class="dr-btn dr-btn--garis" href="${e(mapsTujuan(tujuan))}" target="_blank" rel="noopener noreferrer">🧭 Navigasi ke tujuan</a>${S.pos ? `<a class="dr-btn dr-btn--garis" href="${e(mapsPosisi(S.pos.lat, S.pos.lng))}" target="_blank" rel="noopener noreferrer">📍 Lihat posisi saya</a>` : ""}</section>` : "";
  const rute = `<section class="dr-kartu"><h2 class="dr-h2">Perjalanan</h2><ul class="dr-titik">${T.map((x, i) => { const w = x.selesai || x.mulai || x.tiba; return `<li class="dr-titik__i"><span class="dr-chip${x.selesai ? " dr-chip--ok" : w ? " dr-chip--w" : ""}">${x.selesai ? "✓" : x.t === "P" ? "Muat" : "Bongkar"}</span><span class="dr-titik__t"><b data-no-i18n>${e(x.nama)}</b><small data-no-i18n>${e(x.kota)}${x.alamat ? " · " + e(x.alamat) : ""}</small></span><small class="dr__mu" data-no-i18n>${e(waktuTeks(w))}</small></li>`; }).join("")}</ul></section>`;
  const kendala = selesaiPod ? "" : `<button type="button" class="dr-btn dr-btn--bahaya" data-a="kendala">⚠ Lapor kendala</button>`;
  root.innerHTML = sapa + aksi + peta + rute + kendala + `<p class="dr__mu dr-kaki">Tanpa aplikasi dan tanpa login. Butuh bantuan? Hubungi tim Tracking.</p>`;
}

// ---- lokasi ----
function posisiKirim() { if (S.pos) panggil("djDriver", { token, aksi: "posisi", ...posKirim() }).catch((er) => { if (alasanDari(er)) tangani(er); }); }
function nyalakanLokasi() {
  if (!navigator.geolocation) return kabar("Browser ini tidak mendukung lokasi. Buka tautan di Chrome atau Safari.");
  navigator.geolocation.getCurrentPosition((p) => {
    S.lokOk = true; S.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; kabar("");
    pantauPos = navigator.geolocation.watchPosition((q) => { S.pos = { lat: q.coords.latitude, lng: q.coords.longitude }; }, () => {}, { maximumAge: 60000 });
    posisiKirim(); timerPos = setInterval(posisiKirim, MENIT5); gambar();
  }, () => kabar("Lokasi belum aktif. Izinkan lokasi di pengaturan browser, lalu coba lagi."), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
}
// Lokasi segar saat tombol ditekan; bila gagal pakai posisi terakhir.
const posisiSegar = () => new Promise((res) => navigator.geolocation.getCurrentPosition((p) => { S.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; res(); }, () => res(), { timeout: 8000, maximumAge: 60000 }));

// ---- foto: kompres di klien ke JPEG ≤ 1 MB (server menolak lebih) ----
async function kompres(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  let sisi = 1600, q = 0.8;
  for (let n = 0; n < 12; n++) {
    const k = Math.min(1, sisi / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    if (b && b.size <= 900000) return new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.readAsDataURL(b); });
    q > 0.5 ? (q -= 0.1) : (sisi *= 0.75);
  }
  throw new Error("Foto terlalu besar. Coba foto lain.");
}
function pilihFoto() {
  return new Promise((res) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.setAttribute("capture", "environment"); i.hidden = true;
    i.onchange = () => { const f = i.files[0]; i.remove(); res(f || null); }; document.body.appendChild(i); i.click();
  });
}

// ---- aksi ----
async function jalankan(btn, fn) {
  if (S.sibuk) return; S.sibuk = true; kabar(""); const t = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "Mengirim…"; }
  try { await fn(); } catch (er) { tangani(er); } finally { S.sibuk = false; if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = t; } }
}
const kirimFoto = async (file, extra) => { const data = await kompres(file); await panggil("djDriver", { token, aksi: extra.aksi || "foto", mime: "image/jpeg", data, ...posKirim(), ...extra }); return data; };

async function langkah(btn) {
  const i = +btn.dataset.i, k = btn.dataset.k;
  await jalankan(btn, async () => { await posisiSegar(); const r = await panggil("djDriver", { token, aksi: "langkah", titik: i, langkah: k, ...posKirim() }); S.snap = r.snapshot; gambar(); });
}
async function foto(btn) {
  const i = +btn.dataset.i, f = await pilihFoto(); if (!f) return;
  await jalankan(btn, async () => { await kirimFoto(f, { titik: i, ket: titikAktif(S.snap)[i].t === "P" ? "muat" : "bongkar" }); lokal.foto[i] = (lokal.foto[i] || 0) + 1; simpanLokal(); gambar(); });
}

const dlg = () => { let d = document.getElementById("dr-dlg"); if (!d) { d = document.createElement("dialog"); d.id = "dr-dlg"; d.className = "dr-dlg"; document.body.appendChild(d); } return d; };
function lembar(html) { const d = dlg(); d.innerHTML = html; if (!d.open) d.showModal(); return d; }
const tutup = () => { const d = dlg(); if (d.open) d.close(); };

function lembarPod() {
  const tr = (S.snap.jenis || "distribusi") !== "distribusi", d = lembar(`<h2 class="dr-h2">Barang sudah diterima</h2><p class="dr__mu">Foto surat jalan yang sudah ditandatangani penerima.</p>
    <div class="dr-slot"><span id="pd-st" class="dr__mu">Belum ada foto</span><button type="button" class="dr-btn dr-btn--garis" id="pd-f">📷 Foto</button></div>
    <label class="dr-lb">Kirim POD asli ke ISL<select id="pd-c"><option value="antar"${tr ? " selected" : ""}>Antar ke garasi ISL</option><option value="ekspedisi"${tr ? "" : " selected"}>Lewat ekspedisi</option></select></label>
    <div id="pd-e" class="dr-g2"><label class="dr-lb">Ekspedisi<input id="pd-en" maxlength="60" placeholder="JNE, J&amp;T, …"></label><label class="dr-lb">No. resi<input id="pd-r" maxlength="60"></label></div>
    <label class="dr-lb">Nama penerima (opsional)<input id="pd-p" maxlength="80"></label>
    <p class="mr-galat" id="pd-g" role="alert" hidden></p>
    <div class="dr-aksi"><button type="button" class="dr-btn dr-btn--garis" id="pd-x">Batal</button><button type="button" class="dr-btn" id="pd-ok">Kirim</button></div>`);
  let file = null; const $ = (s) => d.querySelector(s), g = (m) => { $("#pd-g").textContent = m; $("#pd-g").hidden = !m; }, atur = () => { $("#pd-e").hidden = $("#pd-c").value !== "ekspedisi"; };
  atur(); $("#pd-c").onchange = atur; $("#pd-x").onclick = tutup;
  $("#pd-f").onclick = async () => { const f = await pilihFoto(); if (f) { file = f; $("#pd-st").textContent = "✓ 1 foto"; $("#pd-f").textContent = "Ganti"; } };
  $("#pd-ok").onclick = () => {
    const cara = $("#pd-c").value, eks = $("#pd-en").value.trim(), resi = $("#pd-r").value.trim();
    if (!file) return g("Foto POD bertanda tangan wajib.");
    if (cara === "ekspedisi" && (!eks || !resi)) return g("Isi nama ekspedisi dan nomor resi.");
    g(""); jalankan($("#pd-ok"), async () => { await kirimFoto(file, { aksi: "pod", cara, ekspedisi: eks, resi, penerima: $("#pd-p").value.trim() }); lokal.pod = true; simpanLokal(); tutup(); gambar(); }).then(() => { if (galat.textContent) g(galat.textContent); });
  };
}
function lembarKendala() {
  const d = lembar(`<h2 class="dr-h2">Lapor kendala</h2><p class="dr__mu">Tim Tracking langsung menerima laporan ini.</p>
    <label class="dr-lb">Apa kendalanya?<textarea id="kd-t" rows="4" maxlength="500"></textarea></label>
    <div class="dr-slot"><span id="kd-st" class="dr__mu">Foto (opsional)</span><button type="button" class="dr-btn dr-btn--garis" id="kd-f">📷 Foto</button></div>
    <p class="mr-galat" id="kd-g" role="alert" hidden></p>
    <div class="dr-aksi"><button type="button" class="dr-btn dr-btn--garis" id="kd-x">Batal</button><button type="button" class="dr-btn" id="kd-ok">Kirim laporan</button></div>`);
  let file = null; const $ = (s) => d.querySelector(s), g = (m) => { $("#kd-g").textContent = m; $("#kd-g").hidden = !m; };
  $("#kd-x").onclick = tutup; $("#kd-f").onclick = async () => { const f = await pilihFoto(); if (f) { file = f; $("#kd-st").textContent = "✓ 1 foto"; } };
  $("#kd-ok").onclick = () => {
    const teks = $("#kd-t").value.trim(); if (teks.length < 3) return g("Tulis kendalanya (minimal 3 huruf)."); g("");
    jalankan($("#kd-ok"), async () => { if (file) await kirimFoto(file, { aksi: "kendala", teks }); else await panggil("djDriver", { token, aksi: "kendala", teks, ...posKirim() }); tutup(); kabarOk("Laporan terkirim. Tim Tracking akan menghubungi Anda."); }).then(() => { if (galat.textContent) g(galat.textContent); });
  };
}
function kabarOk(m) { const p = document.createElement("div"); p.className = "dr-ok"; p.setAttribute("role", "status"); p.textContent = m; root.prepend(p); setTimeout(() => p.remove(), 8000); }

root.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-a]"); if (!b) return;
  ({ lokasi: nyalakanLokasi, langkah: () => langkah(b), foto: () => foto(b), pod: lembarPod, kendala: lembarKendala })[b.dataset.a]();
});

(async () => {
  if (!token) return tidakAktif({ details: { alasan: "tidak-ada" } });
  try {
    const r = await panggil("djDriver", { token, aksi: "lihat" });
    S.snap = r.snapshot; S.sampai = r.berlakuSampai; document.getElementById("dr-info").textContent = "Tautan driver"; document.title = (S.snap.noDo || "Pengiriman") + " — ISL HUB";
    gambar();
  } catch (er) { if (alasanDari(er)) tidakAktif(er); else { root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>Gagal memuat</h1><p class="dr__mu">Periksa sinyal, lalu buka tautan lagi.</p></section>`; kabar(pesanDari(er)); } }
})();
