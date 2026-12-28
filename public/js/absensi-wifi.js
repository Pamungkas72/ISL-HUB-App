// Absen lewat WiFi kantor + lembur, desain "satu tombol" (docs/kesepakatan/absensi-wifi.md). Dipanggil absensi-karyawan.js; alamat jaringan hanya dinilai server.
import { e, toast, konfirmasi } from "./ui.js";
import { panggil } from "./peta-pin.js";
import { perkecilGambar } from "./gambar.js";

let C = null, st = null, W = null; // C = konteks layar absen, W = isian wizard lembur
const KUNCI = "isl-hp-absen";
function idHp() {
  let t = localStorage.getItem(KUNCI);
  if (!/^[a-f0-9]{64}$/.test(t || "")) { t = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem(KUNCI, t); }
  return t;
}
const diHp = () => /Android|iPhone|iPad/i.test(navigator.userAgent);
const api = (aksi, data = {}) => panggil("absenKantor", { aksi, perangkat: idHp(), ...data });
const gps = () => new Promise((ok, no) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }), () => no(new Error("lokasi")), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }) : no(new Error("lokasi"))));
const tombol = (aksi, teks, utama) => `<button type="button" class="abs-btn abs-btn--blok${utama ? " abs-btn--utama" : " abs-btn--garis"}" data-aw="${aksi}">${teks}</button>`;
const bulat = (besar, judul, ket = "", warna = "") => `<div class="abs-bulat${warna ? " abs-bulat--" + warna : ""}"><b>${e(besar)}</b><span>${judul}</span>${ket ? `<small>${ket}</small>` : ""}</div>`;
const jaringanKet = () => (st.jaringan ? `<span>WiFi kantor</span> · <span data-no-i18n>${e(st.jaringan)}</span>` : `<span>Di luar WiFi kantor</span>`);
const kartu = (judul, ket, isi = "") => `<section class="abs-kartu"><h3>${judul}</h3><p class="abs-ket">${ket}</p>${isi}</section>`;
const lembar = (isi) => `<div class="abs-lembar">${isi}</div>`;
const pesanGalat = (er) => {
  const m = String((er && er.message) || "");
  if (/lembur-berjalan/.test(m)) return "Lembur sedang berjalan. Tutup lewat formulir lembur di HP terdaftar.";
  if (/di-luar-jaringan/.test(m)) return "Sambungkan ke WiFi kantor dulu. Data seluler tidak dihitung.";
  if (/di-luar-zona/.test(m)) return "Lokasi Anda di luar zona kantor.";
  if (/terlalu-pagi/.test(m)) return "Absen masuk paling awal 2 jam sebelum jam masuk.";
  if (m === "akurasi") return "Akurasi lokasi kurang. Pindah dekat jendela lalu coba lagi.";
  if (m === "lokasi") return "Lokasi belum didapat. Aktifkan GPS dan izinkan lokasi.";
  return m || "Coba lagi sebentar lagi.";
};
const gagal = (er) => toast(`<b>Belum tercatat.</b><br><span>${e(pesanGalat(er))}</span>`, "bahaya");

/** true bila layar ini ditangani WiFi; false = pakai alur lama (selfie + GPS). */
export async function layarWifi(ctx) {
  C = ctx; W = null;
  if (!diHp() || (C.B.hari && C.B.hari.dibatalkan)) return false;
  if (!C.root.dataset.aw) { C.root.dataset.aw = "1"; C.root.addEventListener("click", klik); C.root.addEventListener("input", isi); C.root.addEventListener("change", pilihBerkas); }
  try { st = await api("status"); } catch (er) { console.warn(er); return false; }
  if (!C.masihAktif()) return true;
  if (!st || !st.jaringanAda) return false;
  const B = C.B, d = B.dokPulang;
  if (st.perangkat !== "ok") {
    if (!d && ((B.hari && B.hari.masuk) || B.libur)) return false;
    return tampilDaftar(d ? "lama-pulang" : "lama"), true;
  }
  if (!d && B.hari && B.hari.masuk) return false;
  if (!d && B.libur) { if (!st.jaringan) return false; C.huruf(bulat(C.jam(new Date()), "Hari libur", jaringanKet()) + kartu("Masuk untuk lembur?", "Hari libur tidak tercatat otomatis.", tombol("mulai", "Mulai lembur", true)), "Absen"); await susulan(); return true; }
  if (!d) { await (st.jaringan ? masukOtomatis() : tampilLuar()); await susulan(); return true; }
  const tp = B.tplPulang, habis = Date.now() >= C.selesaiMs(d.tanggal, tp), masuk = C.jam(d.masuk.jam);
  if (d.lemburMulai) C.huruf(bulat(C.jam(new Date()), "Lembur berjalan", jaringanKet(), "w") + tombol("wizard", "Selesai lembur", true), "Lembur");
  else if (habis) C.huruf(bulat(C.titik(tp.selesai), "Waktunya pulang", "", "w") + lembar(`<h3>${st.jaringan ? "Masih di kantor. Lembur?" : "Di luar WiFi kantor"}</h3><p class="abs-ket"><span>Masuk</span> <span>${e(masuk)}</span></p>${st.jaringan ? tombol("mulai", "Ya, saya lembur", true) + tombol("pulang", "Tidak, absen pulang") : tombol("lama-pulang", "Absen pulang dengan selfie + GPS", true)}`), "Absen");
  else C.huruf(bulat(masuk, d.status === "terlambat" ? "Hadir · terlambat" : "Hadir", jaringanKet(), d.status === "terlambat" ? "w" : "") + (st.jaringan ? tombol("pulang", "Absen pulang") : tombol("lama-pulang", "Absen pulang dengan selfie + GPS")) + tombol("saya", "Kehadiran saya"), "Absen");
  await susulan();
  return true;
}
async function masukOtomatis() {
  C.huruf(bulat("…", "Mencatat kehadiran…", jaringanKet()), "Absen");
  try {
    const r = await api("masuk", await gps());
    toast("<b>Hadir tercatat otomatis.</b>");
    if (C.masihAktif()) C.muatUlang();
    return r;
  } catch (er) {
    if (C.masihAktif()) tampilLuar(pesanGalat(er));
  }
}
function tampilLuar(alasan) {
  C.huruf(bulat(C.jam(new Date()), "Belum hadir", jaringanKet(), "w") + kartu("Belum terdeteksi di kantor", `<span>${e(alasan || "Sambungkan ke WiFi kantor. Data seluler tidak dihitung.")}</span>`, tombol("ulang", "Periksa lagi", true) + tombol("lama", "Absen dengan selfie + GPS")), "Absen");
}
function tampilDaftar(lama) {
  const m = st.perangkat, cadangan = tombol(lama, lama === "lama" ? "Absen dengan selfie + GPS" : "Absen pulang dengan selfie + GPS");
  C.huruf(m === "belum"
    ? kartu("Daftarkan HP ini", "Satu HP untuk satu karyawan. Ganti HP perlu persetujuan HRD. Lokasi hanya dibaca saat absen.", tombol("daftar", "Daftarkan HP ini", true) + cadangan)
    : kartu("HP ini bukan HP terdaftar", m === "menunggu" ? "Permintaan ganti HP menunggu persetujuan HRD." : "Akun Anda terdaftar di HP lain.", (m === "lain" ? tombol("daftar", "Ajukan ganti HP", true) : "") + cadangan), "Absen");
}
/** Lembur yang lupa ditutup (maks. 7 hari): tawarkan isian susulan. */
async function susulan() {
  const batas = C.tambahHari(C.B.tgl, -7), buka = C.B.dokPulang && C.B.dokPulang.tanggal;
  let docs = []; try { docs = await C.absenSaya(); } catch (er) { return console.warn(er); }
  const d = docs.find((x) => x.lemburMulai && !x.pulang && (!x.lembur || x.lembur === "ditolak") && x.tanggal >= batas && x.tanggal !== buka);
  const w = C.root.querySelector(".abs"); if (!d || !w || !C.masihAktif()) return;
  w.querySelector(".abs-kepala").insertAdjacentHTML("afterend", `<div class="abs-alert abs-alert--warn" role="status"><b>Lembur belum ditutup</b><span>${e(C.tglPanjang(d.tanggal))}</span>${tombol("susulan:" + d.tanggal, "Isi jam pulang susulan", true)}</div>`);
}

/* ---------- wizard lembur: pekerjaan, lampiran, jam pulang ---------- */
const bukaWizard = (tanggalSusulan) => { W = { langkah: 1, pekerjaan: "", penugas: "", jam: "", alasan: "", berkas: [], susulan: tanggalSusulan || "", terunggah: null }; wizard(); };
function wizard() {
  const n = W.langkah, baris = `<div class="abs-langkah" aria-hidden="true">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="is-isi"' : ""}></i>`).join("")}</div>`;
  const f = (id, label, html) => `<div class="abs-f"><label for="${id}">${label}</label>${html}</div>`;
  let badan;
  if (n === 1) badan = `<h3>1 dari 3 · Pekerjaan</h3>${f("abl-kerja", "Pekerjaan yang dikerjakan", `<textarea class="abs-in abs-in--area" id="abl-kerja" data-w="pekerjaan" rows="3" maxlength="500">${e(W.pekerjaan)}</textarea>`)}${f("abl-tugas", "Ditugaskan oleh", `<input class="abs-in" id="abl-tugas" data-w="penugas" list="abl-orang" maxlength="100" autocomplete="off" placeholder="Ketik atau pilih" value="${e(W.penugas)}">`)}<datalist id="abl-orang"><option value="Inisiatif sendiri"></option>${(st.penugas || []).map((x) => `<option value="${e(x)}"></option>`).join("")}</datalist><button type="button" class="abs-pil" data-aw="inisiatif">Inisiatif sendiri</button>${tombol("lanjut", "Lanjut: lampiran", true)}`;
  else if (n === 2) badan = `<h3>2 dari 3 · Lampiran</h3><p class="abs-ket">Foto atau dokumen, maksimal 5 berkas, masing-masing 5 MB. Boleh dilewati.</p>${W.berkas.map((b, i) => `<div class="abs-r"><span class="abs-r__t"><b data-no-i18n>${e(b.name)}</b></span><button type="button" class="abs-pil" data-aw="buang:${i}">Hapus</button></div>`).join("")}<label class="abs-btn abs-btn--garis abs-btn--blok">Tambah lampiran<input type="file" id="abl-berkas" accept="image/*,application/pdf" multiple hidden></label>${tombol("lanjut", "Lanjut: jam pulang", true)}`;
  else badan = W.susulan
    ? `<h3>3 dari 3 · Jam pulang susulan</h3><p class="abs-ket">${e(C.tglPanjang(W.susulan))}</p>${f("abl-jam", "Jam pulang", `<input class="abs-in" type="time" id="abl-jam" data-w="jam" value="${e(W.jam)}">`)}${f("abl-alasan", "Alasan susulan", `<input class="abs-in" id="abl-alasan" data-w="alasan" maxlength="300" value="${e(W.alasan)}">`)}${tombol("kirim", "Kirim lembur susulan", true)}`
    : `<h3>3 dari 3 · Jam pulang</h3><div class="abs-besar">${e(C.jam(new Date()))}</div><p class="abs-ket">${jaringanKet()}</p>${tombol("kirim", "Absen pulang + kirim lembur", true)}`;
  C.huruf(lembar(baris + badan + (n > 1 ? tombol("mundur", "Kembali") : "")), "Lembur");
}
function isi(ev) { const k = ev.target.dataset && ev.target.dataset.w; if (k && W) W[k] = ev.target.value; }
async function pilihBerkas(ev) {
  if (ev.target.id !== "abl-berkas" || !W) return;
  for (const f0 of [...ev.target.files]) {
    if (W.berkas.length >= 5) { toast("Maksimal 5 lampiran.", "bahaya"); break; }
    const f = String(f0.type).startsWith("image/") ? await perkecilGambar(f0) : f0;
    if (!/^(image\/(jpeg|png|webp|gif|heic|bmp)|application\/pdf)$/.test(f.type)) { toast("Lampiran harus foto atau PDF.", "bahaya"); continue; }
    if (f.size > 5 * 1024 * 1024) { toast(`<b data-no-i18n>${e(f0.name)}</b> <span>lebih dari 5 MB.</span>`, "bahaya"); continue; }
    W.berkas.push(f); W.terunggah = null;
  }
  wizard();
}
async function kirimLembur(b) {
  if (W.susulan && (!W.jam || !W.alasan.trim())) return toast("Isi jam pulang dan alasan susulan.", "bahaya");
  b.disabled = true;
  try {
    W.terunggah = W.terunggah || (await C.unggahBanyak("absensi_lembur", W.berkas));
    const dasar = { pekerjaan: W.pekerjaan, penugas: W.penugas, lampiran: W.terunggah };
    if (W.susulan) await api("susulan", { ...dasar, tanggal: W.susulan, jam: W.jam, alasan: W.alasan });
    else await api("lembur", { ...dasar, ...(await gps()) });
    W = null;
    C.huruf(kartu("Lembur terkirim", "Menunggu persetujuan HRD.", tombol("ulang", "Selesai", true)), "Lembur");
  } catch (er) { b.disabled = false; gagal(er); }
}

async function klik(ev) {
  const b = ev.target.closest("[data-aw]"); if (!b || b.disabled) return;
  const [a, arg] = b.dataset.aw.split(":");
  if (a === "ulang") return C.muatUlang();
  if (a === "saya") return void (location.hash = "#absen/saya");
  if (a === "lama" || a === "lama-pulang") return C.alurLama(a === "lama" ? "masuk" : "pulang");
  if (a === "wizard") return bukaWizard();
  if (a === "susulan") return bukaWizard(arg);
  if (!W) {
    b.disabled = true;
    try {
      if (a === "daftar") { await api("daftar", { agen: navigator.userAgent.slice(0, 120) }); return C.muatUlang(); }
      const lok = await gps();
      try { await api(a, lok); }
      catch (er) {
        if (!/pulang-awal/.test(String(er.message))) throw er;
        if (!(await konfirmasi("Pulang lebih awal?", "Absen pulang akan dicatat sebagai pulang awal.", "Ya, pulang awal", "Batal"))) { b.disabled = false; return; }
        await api(a, { ...lok, awal: true });
      }
      if (a === "pulang") toast("<b>Absen pulang tercatat.</b>");
      return C.muatUlang();
    } catch (er) { b.disabled = false; return gagal(er); }
  }
  if (a === "inisiatif") { W.penugas = "Inisiatif sendiri"; return wizard(); }
  if (a === "buang") { W.berkas.splice(Number(arg), 1); W.terunggah = null; return wizard(); }
  if (a === "mundur") { W.langkah--; return wizard(); }
  if (a === "lanjut") { if (W.langkah === 1 && (!W.pekerjaan.trim() || !W.penugas.trim())) return toast("Isi pekerjaan dan siapa yang menugaskan.", "bahaya"); W.langkah++; return wizard(); }
  if (a === "kirim") return kirimLembur(b);
}
