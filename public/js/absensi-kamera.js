// Kamera absen: kamera depan (selfie) bawaan, ganti ke belakang, pratinjau langsung, tombol ambil. Tanpa unggah galeri.
// getUserMedia gagal (izin ditolak / tidak ada kamera) -> input file capture="user". Foto dikompres ke <= 1 MB.
import { perkecilGambar } from "./gambar.js";

const BATAS = 1024 * 1024;

/** Kompres hingga <= 1 MB: turunkan sisi terpanjang dan kualitas bertahap (gambar.js tidak menjamin batas). */
export async function kompresFoto(blob) {
  let f = blob instanceof File ? blob : new File([blob], "foto.jpg", { type: blob.type || "image/jpeg" });
  for (const [maks, kualitas] of [[1280, 0.75], [1024, 0.65], [800, 0.55], [640, 0.5]]) {
    f = await perkecilGambar(f, { maks, kualitas });
    if (f.size <= BATAS) break;
  }
  return f;
}

/** wadah: elemen kosong tempat kamera digambar. onUbah(blob|null) dipanggil saat foto diambil atau diulang. */
export function pasangKamera(wadah, { onUbah = () => {} } = {}) {
  let stream = null, depan = true, foto = null, urlFoto = "", mati = false;
  wadah.innerHTML = `<div class="abs-kam">
    <video class="abs-kam__video is-cermin" autoplay playsinline muted></video>
    <img class="abs-kam__hasil" alt="Foto absen" hidden>
    <div class="abs-kam__bantu" hidden></div>
    <span class="abs-kam__cap">Kamera depan · wajah + lokasi</span>
  </div>
  <div class="abs-kam__aksi">
    <button type="button" class="abs-btn abs-btn--garis" data-k="ganti">Ganti kamera</button>
    <button type="button" class="abs-btn abs-btn--utama" data-k="ambil">Ambil foto</button>
    <button type="button" class="abs-btn abs-btn--garis" data-k="ulang" hidden>Ulangi foto</button>
    <label class="abs-btn abs-btn--utama" data-k="berkas" hidden>Buka kamera<input type="file" accept="image/*" capture="user" hidden></label>
  </div>`;
  const $ = (s) => wadah.querySelector(s), video = $("video"), img = $(".abs-kam__hasil"), bantu = $(".abs-kam__bantu"), cap = $(".abs-kam__cap");
  const tampil = (k, v) => { const el = $(`[data-k="${k}"]`); if (el) el.hidden = !v; };

  const henti = () => { mati = true; if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; };
  const setFoto = (f) => {
    if (urlFoto) URL.revokeObjectURL(urlFoto);
    foto = f; urlFoto = f ? URL.createObjectURL(f) : "";
    img.hidden = !f; if (f) img.src = urlFoto; video.hidden = !!f;
    tampil("ambil", !f && !!stream); tampil("ganti", !f && !!stream); tampil("ulang", !!f); tampil("berkas", !f && !stream);
    cap.hidden = !!f; onUbah(f);
  };
  const galat = (er) => {
    const izin = er && (er.name === "NotAllowedError" || er.name === "SecurityError");
    bantu.hidden = false; video.hidden = true;
    bantu.innerHTML = izin
      ? `<b>Izin kamera ditolak.</b><ol><li>Ketuk ikon gembok di kolom alamat browser.</li><li>Izinkan Kamera untuk situs ini.</li><li>Muat ulang halaman, atau pakai tombol Buka kamera.</li></ol>`
      : `<b>Kamera belum bisa dibuka.</b><span>Pakai kamera bawaan perangkat lewat tombol Buka kamera.</span>`;
    tampil("ambil", false); tampil("ganti", false); tampil("berkas", true);
  };
  async function mulai() {
    if (mati) return;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return galat(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: depan ? "user" : { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
      if (mati) return s.getTracks().forEach((t) => t.stop());
      stream = s; $('[data-k="ambil"]').disabled = true; video.onloadeddata = () => { $('[data-k="ambil"]').disabled = false; }; // tombol aktif setelah gambar pertama tampil
      video.srcObject = s; bantu.hidden = true; video.hidden = !!foto;
      video.classList.toggle("is-cermin", depan); cap.textContent = depan ? "Kamera depan · wajah + lokasi" : "Kamera belakang";
      tampil("ambil", !foto); tampil("ganti", !foto); tampil("berkas", false);
    } catch (er) { stream = null; galat(er); }
  }
  async function ambil() {
    if (!stream || !video.videoWidth) return;
    const c = document.createElement("canvas"); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext("2d").drawImage(video, 0, 0); // tanpa cermin: foto asli
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92)); if (!blob) return;
    setFoto(await kompresFoto(blob));
  }
  wadah.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-k]"); if (!b) return;
    if (b.dataset.k === "ambil") ambil();
    else if (b.dataset.k === "ganti") { depan = !depan; mulai(); }
    else if (b.dataset.k === "ulang") { setFoto(null); if (!stream) mulai(); }
  });
  wadah.querySelector('input[type="file"]').addEventListener("change", async (ev) => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = ""; if (!f || !String(f.type).startsWith("image/")) return;
    try { setFoto(await kompresFoto(f)); } catch (_) { bantu.hidden = false; bantu.innerHTML = "<b>Foto belum bisa diproses.</b><span>Coba ambil lagi.</span>"; }
  });
  mulai();
  return { henti, ada: () => !!foto, blob: () => foto, ulang: () => setFoto(null) };
}
