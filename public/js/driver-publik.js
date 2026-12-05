// Halaman tautan driver (driver.html?t=TOKEN): tanpa login, semua lewat callable djDriver. Lokasi wajib; langkah per titik, foto, POD, lapor kendala.
import { e, tokenDariUrl, panggil, alasanDari, pesanDari, waktuTeks, tahapHtml, titikAktif, labelRute, mapsPosisi, mapsTujuan } from "./driver-umum.js";

const root = document.getElementById("dr-root"), galat = document.getElementById("dr-galat"), token = tokenDariUrl();
const MENIT5 = 5 * 60 * 1000, KEMASAN = ["Karton", "Dus", "Koli", "Palet", "Sak", "Drum", "Lainnya"];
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
  const snap = S.snap, T = titikAktif(snap), nx = langkahBerikut(snap), selesaiPod = !!snap.pod; // foto, dok, POD, live dibaca dari server: ganti HP tetap benar
  const berikut = nx ? nx.t : null, tujuan = nx ? nx.t : T.filter((x) => x.t === "D").pop() || T[T.length - 1];
  const sapa = `<section class="dr-kartu"><h1 class="dr-judul">Halo <span data-no-i18n>${e(snap.driver || "")}</span> 👋</h1><p class="dr__mu"><span data-no-i18n>${e(snap.noDo)} · ${e(snap.plat)}</span><br><span data-no-i18n>${e(labelRute(snap))}</span></p>${tahapHtml(snap, S.status)}<p class="dr__mu">🔗 Tautan aktif · sisa <b>${e(sisaTeks())}</b></p></section>`;
  const live = !S.lokOk || selesaiPod ? "" : snap.live ? `<p class="dr-live-ok" role="status">✓ Lokasi live Google Maps sudah dibagikan</p>` : `<section class="dr-kartu dr-live"><b>Langkah 2: bagikan lokasi live</b><ol class="dr-cara"><li>Buka Google Maps</li><li>Pilih Bagikan lokasi</li><li>Salin tautannya, tempel di bawah</li></ol><label class="dr-lb">Tautan lokasi live<input id="lv-u" inputmode="url" autocomplete="off" placeholder="https://maps.app.goo.gl/…"></label><button type="button" class="dr-btn dr-btn--garis" data-a="live">Kirim tautan live</button></section>`;
  let aksi;
  if (selesaiPod) aksi = `<div class="dr-ok" role="status">Pengiriman terkirim. Terima kasih 🙏</div>`;
  else if (!S.lokOk) aksi = `<section class="dr-kartu"><b>Langkah 1: nyalakan lokasi</b><p class="dr__mu">Wajib agar langkah dan foto bisa terkirim.</p><button type="button" class="dr-btn dr-btn--besar" data-a="lokasi">📍 Nyalakan lokasi</button></section>`;
  else if (nx) {
    const ket = nx.t.t === "P" ? "muat" : "bongkar", dokOk = !!(nx.t.dok && nx.t.dok.sj), perluDok = nx.k === "selesai" && !dokOk;
    aksi = `<section class="dr-kartu dr-langkah"><p class="dr__mu">Titik <b>${nx.i + 1}/${nx.n}</b> · <span>${nx.t.t === "P" ? "Muat" : "Bongkar"}</span></p><b class="dr-nama" data-no-i18n>${e(nx.t.nama)}</b>
      ${perluDok ? `<button type="button" class="dr-btn dr-btn--besar" data-a="dok" data-i="${nx.i}">${LABEL.selesai(nx.t)}</button><p class="dr__mu">Isi foto surat jalan ${ket} dulu.</p>` : `<button type="button" class="dr-btn dr-btn--besar" data-a="langkah" data-i="${nx.i}" data-k="${nx.k}">${LABEL[nx.k](nx.t)}</button>${nx.k === "selesai" ? `<p class="dr__mu">✓ Dokumentasi sudah tersimpan.</p><button type="button" class="dr-btn dr-btn--garis" data-a="dok" data-i="${nx.i}">Ubah dokumentasi</button>` : ""}`}</section>`;
  } else aksi = `<section class="dr-kartu"><b>Barang sudah diterima</b><p class="dr__mu">Foto surat jalan yang sudah ditandatangani penerima.</p><button type="button" class="dr-btn dr-btn--besar" data-a="pod">📷 Foto POD</button></section>`;
  const peta = S.lokOk && tujuan && !selesaiPod ? `<section class="dr-kartu dr-peta"><a class="dr-btn dr-btn--garis" href="${e(mapsTujuan(tujuan))}" target="_blank" rel="noopener noreferrer">🧭 Navigasi ke tujuan</a>${S.pos ? `<a class="dr-btn dr-btn--garis" href="${e(mapsPosisi(S.pos.lat, S.pos.lng))}" target="_blank" rel="noopener noreferrer">📍 Lihat posisi saya</a>` : ""}</section>` : "";
  const rute = `<section class="dr-kartu"><h2 class="dr-h2">Perjalanan</h2><ul class="dr-titik">${T.map((x, i) => { const w = x.selesai || x.mulai || x.tiba; return `<li class="dr-titik__i"><span class="dr-chip${x.selesai ? " dr-chip--ok" : w ? " dr-chip--w" : ""}">${x.selesai ? "✓" : x.t === "P" ? "Muat" : "Bongkar"}</span><span class="dr-titik__t"><b data-no-i18n>${e(x.nama)}</b><small data-no-i18n>${e(x.kota)}${x.alamat ? " · " + e(x.alamat) : ""}</small></span><small class="dr__mu" data-no-i18n>${e(waktuTeks(w))}</small></li>`; }).join("")}</ul></section>`;
  const kendala = selesaiPod ? "" : `<button type="button" class="dr-btn dr-btn--bahaya" data-a="kendala">⚠ Lapor kendala</button>`;
  root.innerHTML = sapa + live + aksi + peta + rute + kendala + `<p class="dr__mu dr-kaki">Tanpa aplikasi dan tanpa login. Butuh bantuan? Hubungi tim Tracking.</p>`;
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
const kirimFoto = async (file, extra) => { const data = await kompres(file); return panggil("djDriver", { token, aksi: extra.aksi || "foto", mime: "image/jpeg", data, ...posKirim(), ...extra }); };

async function langkah(btn) {
  const i = +btn.dataset.i, k = btn.dataset.k;
  await jalankan(btn, async () => { await posisiSegar(); const r = await panggil("djDriver", { token, aksi: "langkah", titik: i, langkah: k, ...posKirim() }); S.snap = r.snapshot; if (r.berlakuSampai) S.sampai = r.berlakuSampai; gambar(); });
}
// Tautan Google Maps bisa tertempel bersama teks lain; ambil URL https pertama (server tetap memvalidasi ketat).
async function kirimLive(btn) {
  const v = (document.getElementById("lv-u") || {}).value || "", m = v.match(/https:\/\/[^\s]+/i);
  if (!v.trim()) return kabar("Tempel tautan lokasi live dari Google Maps.");
  await jalankan(btn, async () => { const r = await panggil("djDriver", { token, aksi: "live", url: m ? m[0] : v.trim() }); S.snap = r.snapshot; gambar(); });
}

const dlg = () => { let d = document.getElementById("dr-dlg"); if (!d) { d = document.createElement("dialog"); d.id = "dr-dlg"; d.className = "dr-dlg"; document.body.appendChild(d); } return d; };
function lembar(html) { const d = dlg(); d.innerHTML = html; if (!d.open) d.showModal(); return d; }
const tutup = () => { const d = dlg(); if (d.open) d.close(); };

function lembarDok(i) {
  const t = titikAktif(S.snap)[i], muat = t.t === "P", dk = t.dok || {}, d = lembar(`<h2 class="dr-h2">${muat ? "Dokumentasi selesai muat" : "Dokumentasi selesai bongkar"}</h2><p class="dr__mu" data-no-i18n>${e(t.nama)}</p>
    <div class="dr-slot"><span id="dk-st" class="dr__mu">${muat ? "Foto surat jalan (wajib)" : "Foto surat jalan tertanda penerima (wajib)"}</span><button type="button" class="dr-btn dr-btn--garis" id="dk-f">📷 Foto</button></div>
    <div class="dr-g2"><label class="dr-lb">${muat ? "Jumlah muat" : "Jumlah diterima"}<input id="dk-q" type="number" inputmode="decimal" min="0" step="any" value="${dk.qty || ""}"></label><label class="dr-lb">Kemasan<select id="dk-k">${KEMASAN.map((k) => `<option value="${k}"${k === (dk.kemasan || "Karton") ? " selected" : ""}>${k}</option>`).join("")}</select></label></div>
    ${muat ? `<label class="dr-lb">No. segel (opsional)<input id="dk-s" maxlength="30" autocomplete="off" value="${e(dk.seal || "")}" data-no-i18n></label>` : ""}
    <details class="dr-lipat"><summary>Foto tambahan (opsional)</summary><div class="dr-slot"><span id="dk-tt" class="dr__mu">Barang, kondisi, dokumen lain</span><button type="button" class="dr-btn dr-btn--garis" id="dk-t">📷 Tambah</button></div></details>
    <p class="mr-galat" id="dk-g" role="alert" hidden></p>
    <div class="dr-aksi"><button type="button" class="dr-btn dr-btn--garis" id="dk-x">Batal</button><button type="button" class="dr-btn" id="dk-ok">${muat ? "Simpan dan selesai muat" : "Simpan dan selesai bongkar"}</button></div>`);
  let file = null; const extra = [], $ = (q) => d.querySelector(q), g = (m) => { $("#dk-g").textContent = m; $("#dk-g").hidden = !m; };
  if (dk.sj) $("#dk-st").textContent = "✓ Foto sudah ada (pilih untuk mengganti)";
  $("#dk-x").onclick = tutup;
  $("#dk-f").onclick = async () => { const f = await pilihFoto(); if (f) { file = f; $("#dk-st").textContent = "✓ 1 foto"; $("#dk-f").textContent = "Ganti"; } };
  $("#dk-t").onclick = async () => { const f = await pilihFoto(); if (f && extra.length < 5) { extra.push(f); $("#dk-tt").textContent = `✓ ${extra.length} foto tambahan`; } };
  $("#dk-ok").onclick = () => {
    const qty = parseFloat(String($("#dk-q").value).replace(",", "."));
    if (!file && !dk.sj) return g("Foto surat jalan wajib.");
    if (!(qty > 0)) return g("Isi jumlah barang."); g("");
    jalankan($("#dk-ok"), async () => {
      await posisiSegar();
      const meta = { aksi: "dok", titik: i, qty, kemasan: $("#dk-k").value, seal: muat ? $("#dk-s").value.trim() : "" };
      let r = file ? await kirimFoto(file, meta) : await panggil("djDriver", { token, ...meta, ...posKirim() }); // tanpa foto baru: hanya ubah isian (foto surat jalan sudah ada)
      while (extra.length) { r = await kirimFoto(extra[0], { aksi: "dok", titik: i, jenis: "tambahan" }); extra.shift(); } // foto tambahan terkirim dibuang dari antrean agar tidak terunggah ulang saat coba lagi
      if (r) S.snap = r.snapshot;
      const l = await panggil("djDriver", { token, aksi: "langkah", titik: i, langkah: "selesai", ...posKirim() }); S.snap = l.snapshot; if (l.berlakuSampai) S.sampai = l.berlakuSampai; tutup(); gambar();
    }).then(() => { if (galat.textContent) g(galat.textContent); });
  };
}
function lembarPod() {
  const tr = (S.snap.jenis || "distribusi") !== "distribusi", d = lembar(`<h2 class="dr-h2">Barang sudah diterima</h2><p class="dr__mu">Foto surat jalan yang sudah ditandatangani penerima.</p>
    <div class="dr-slot"><span id="pd-st" class="dr__mu">Belum ada foto</span><button type="button" class="dr-btn dr-btn--garis" id="pd-f">📷 Foto</button></div>
    <label class="dr-lb">Kirim POD asli ke ISL<select id="pd-c"><option value="antar"${tr ? " selected" : ""}>Antar ke garasi ISL</option><option value="ekspedisi"${tr ? "" : " selected"}>Lewat ekspedisi</option></select></label>
    <div id="pd-e" class="dr-g2"><label class="dr-lb">Ekspedisi<input id="pd-en" maxlength="60" placeholder="JNE, J&amp;T, …"></label><label class="dr-lb">No. resi<input id="pd-r" maxlength="60"></label></div>
    <label class="dr-lb">Nama penerima (opsional)<input id="pd-p" maxlength="80"></label>
    ${S.snap.podLunas ? `<label class="dr-cek"><input type="checkbox" id="pd-l" checked><span><b>Minta pelunasan</b><small>Sisa pembayaran diminta setelah POD asli diterima ISL.</small></span></label>` : ""}
    <p class="mr-galat" id="pd-g" role="alert" hidden></p>
    <div class="dr-aksi"><button type="button" class="dr-btn dr-btn--garis" id="pd-x">Batal</button><button type="button" class="dr-btn" id="pd-ok">Kirim</button></div>`);
  let file = null; const $ = (s) => d.querySelector(s), g = (m) => { $("#pd-g").textContent = m; $("#pd-g").hidden = !m; }, atur = () => { $("#pd-e").hidden = $("#pd-c").value !== "ekspedisi"; };
  atur(); $("#pd-c").onchange = atur; $("#pd-x").onclick = tutup;
  $("#pd-f").onclick = async () => { const f = await pilihFoto(); if (f) { file = f; $("#pd-st").textContent = "✓ 1 foto"; $("#pd-f").textContent = "Ganti"; } };
  $("#pd-ok").onclick = () => {
    const cara = $("#pd-c").value, eks = $("#pd-en").value.trim(), resi = $("#pd-r").value.trim();
    if (!file) return g("Foto POD bertanda tangan wajib.");
    if (cara === "ekspedisi" && (!eks || !resi)) return g("Isi nama ekspedisi dan nomor resi.");
    g(""); jalankan($("#pd-ok"), async () => { await kirimFoto(file, { aksi: "pod", cara, ekspedisi: eks, resi, penerima: $("#pd-p").value.trim(), ...(S.snap.podLunas ? { mintaLunas: $("#pd-l").checked } : {}) }); S.snap.pod = true; tutup(); gambar(); }).then(() => { if (galat.textContent) g(galat.textContent); });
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
  ({ lokasi: nyalakanLokasi, langkah: () => langkah(b), dok: () => lembarDok(+b.dataset.i), live: () => kirimLive(b), pod: lembarPod, kendala: lembarKendala })[b.dataset.a]();
});

(async () => {
  if (!token) return tidakAktif({ details: { alasan: "tidak-ada" } });
  try {
    const r = await panggil("djDriver", { token, aksi: "lihat" });
    S.snap = r.snapshot; S.sampai = r.berlakuSampai; document.getElementById("dr-info").textContent = "Tautan driver"; document.title = (S.snap.noDo || "Pengiriman") + " — ISL HUB";
    gambar();
  } catch (er) { if (alasanDari(er)) tidakAktif(er); else { root.innerHTML = `<section class="dr-kartu dr-pesan"><h1>Gagal memuat</h1><p class="dr__mu">Periksa sinyal, lalu buka tautan lagi.</p></section>`; kabar(pesanDari(er)); } }
})();
