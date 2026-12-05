// Biaya tambahan (kartu lipat Trailer dan Distribusi): chip kategori kelompok + "Kategori lain" (nama bebas), tiap kategori satu baris nominal. Dipakai form Catat order, panel Ubah di detail, dan Pengaturan kelompok.
import { e, toast } from "./ui.js";
import { db } from "./firebase-config.js";
import { doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { ribuan, totalBiaya, kategoriBiaya, kategoriBaru, MAKS_NAMA_KAT, MAKS_JML_KAT, MAKS_BIAYA, KAT_BIAYA } from "./daily-job-catat-hitung.js";

const rp = (n) => "Rp " + ribuan(n || 0);
const nk = (x) => String(x || "").trim().toLowerCase();
/** list = [{ kat, nom }] (nom teks berpemisah ribuan); daftar = kategori kelompok; lain = editor "Kategori lain" terbuka. */
export const htmlBiaya = (list, daftar, lain = false) => {
  const semua = [...daftar, ...list.map((b) => b.kat).filter((x) => !daftar.some((d) => nk(d) === nk(x)))];
  return `<small>Opsional. Ketuk kategori untuk menambah baris; ketuk lagi untuk menghapus.</small><div class="ct-seg">${semua.map((k) => { const ada = list.some((b) => nk(b.kat) === nk(k)); return `<button type="button" class="mr-chip${ada ? " is-aktif" : ""}" data-bi-kat="${e(k)}" aria-pressed="${ada}">${ada ? "✓ " : "+ "}<span data-no-i18n>${e(k)}</span></button>`; }).join("")}<button type="button" class="mr-chip" data-bi-lain aria-expanded="${lain}">+ Kategori lain</button></div>${lain ? `<div class="ct-bi ct-bi--lain"><input data-bi-nama maxlength="${MAKS_NAMA_KAT}" placeholder="Nama kategori" aria-label="Nama kategori"><input data-bi-nom2 inputmode="numeric" placeholder="Nominal" aria-label="Nominal"><button type="button" class="mr-btn mr-btn--utama" data-bi-ok>Tambah</button></div>` : ""}${list.map((b, i) => `<div class="ct-bi"><b data-no-i18n>${e(b.kat)}</b><input data-bi="${i}" value="${e(b.nom)}" inputmode="numeric" placeholder="Nominal" aria-label="${e(b.kat)}"><button type="button" class="mr-btn" data-bi-hapus="${i}" aria-label="Hapus ${e(b.kat)}">✕</button></div>`).join("")}${list.length ? `<div class="ct-bt"><span>Total biaya tambahan</span><b data-bi-total>${rp(totalBiaya(list))}</b></div>` : ""}`;
};

/** Pasang penanganan di wadah (event delegasi). ubah() dipanggil tiap isi berubah. */
export function pasangBiaya(wadah, list, daftar, ubah = () => {}) {
  let lain = false;
  const gambar = () => { wadah.innerHTML = htmlBiaya(list, daftar, lain); ubah(); };
  wadah.innerHTML = htmlBiaya(list, daftar);
  wadah.addEventListener("click", (ev) => {
    const kat = ev.target.closest("[data-bi-kat]"), hapus = ev.target.closest("[data-bi-hapus]");
    if (kat) { const i = list.findIndex((b) => nk(b.kat) === nk(kat.dataset.biKat)); if (i >= 0) list.splice(i, 1); else if (list.length >= MAKS_BIAYA) return toast(`Paling banyak ${MAKS_BIAYA} biaya.`, "bahaya"); else list.push({ kat: kat.dataset.biKat, nom: "" }); gambar(); const f = wadah.querySelector(`[data-bi="${list.length - 1}"]`); if (i < 0 && f) f.focus(); }
    else if (hapus) { list.splice(+hapus.dataset.biHapus, 1); gambar(); }
    else if (ev.target.closest("[data-bi-lain]")) { lain = !lain; gambar(); const f = wadah.querySelector("[data-bi-nama]"); if (f) f.focus(); }
    else if (ev.target.closest("[data-bi-ok]")) {
      const nama = wadah.querySelector("[data-bi-nama]").value.trim().slice(0, MAKS_NAMA_KAT), nom = wadah.querySelector("[data-bi-nom2]").value;
      if (!nama) return toast("Isi nama kategori.", "bahaya");
      const i = list.findIndex((b) => nk(b.kat) === nk(nama));
      if (i >= 0) list[i].nom = nom; else if (list.length >= MAKS_BIAYA) return toast(`Paling banyak ${MAKS_BIAYA} biaya.`, "bahaya"); else list.push({ kat: nama, nom });
      lain = false; gambar();
    }
  });
  wadah.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.dataset.biNom2 !== undefined) { t.value = ribuan(t.value); return; }
    if (t.dataset.bi === undefined) return;
    t.value = ribuan(t.value); list[+t.dataset.bi].nom = t.value;
    const tot = wadah.querySelector("[data-bi-total]"); if (tot) tot.textContent = rp(totalBiaya(list));
    ubah();
  });
}

/** Nama baru dari baris biaya masuk ke dj_kelompok.kategoriBiaya.{lini} (kedua daftar ditulis utuh). Gagal tidak membatalkan simpan order. */
export async function simpanKategoriBaru(kel, jenis, list) {
  if (!kel || !kel.id) return;
  const baru = kategoriBaru(kategoriBiaya(kel, jenis), list); if (!baru) return;
  const nilai = { trailer: kategoriBiaya(kel, "trailer"), distribusi: kategoriBiaya(kel, "distribusi"), [jenis]: baru };
  try { await updateDoc(doc(db, "dj_kelompok", kel.id), { kategoriBiaya: nilai }); kel.kategoriBiaya = nilai; } catch (err) { console.error(err); }
}

/* ---------- Pengaturan kelompok Tracking (Head): kelola daftar kategori ---------- */
const LINI = [["trailer", "Trailer"], ["distribusi", "Distribusi"]];
export const htmlKategoriBiaya = (kel) => `<section class="mr-kartu dj-kartu" data-kb-kel="${e(kel.id)}"><h3>Kategori biaya tambahan</h3><p class="mr-sub">Chip yang muncul di kartu Biaya tambahan saat Catat order. Nama baru yang diketik Admin Tracking atau Head ikut masuk otomatis.</p>${LINI.map(([j, n]) => { const l = kategoriBiaya(kel, j); return `<div class="kb-lini"><b>${n}</b>${l.map((x, i) => `<div class="kb-baris"><span data-no-i18n>${e(x)}</span><span class="mr-ruang"></span><button type="button" class="mr-btn" data-kb="naik" data-j="${j}" data-i="${i}" aria-label="Naikkan ${e(x)}"${i ? "" : " disabled"}>↑</button><button type="button" class="mr-btn" data-kb="turun" data-j="${j}" data-i="${i}" aria-label="Turunkan ${e(x)}"${i < l.length - 1 ? "" : " disabled"}>↓</button><button type="button" class="mr-btn" data-kb="hapus" data-j="${j}" data-i="${i}" aria-label="Hapus ${e(x)}">✕</button></div>`).join("")}<div class="kb-baris"><input data-kb-nama="${j}" maxlength="${MAKS_NAMA_KAT}" placeholder="Kategori baru" aria-label="Kategori baru ${n}"><button type="button" class="mr-btn mr-btn--utama" data-kb="tambah" data-j="${j}">Tambah</button><button type="button" class="mr-btn" data-kb="bawaan" data-j="${j}">Pulihkan bawaan</button></div></div>`; }).join("")}</section>`;

/** Pasang sekali: c = { kelompok: () => daftar kelompok, render() }. */
export function pasangKategoriBiaya(c) {
  document.addEventListener("click", async (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-kb]"); if (!t) return;
    const kel = c.kelompok().find((x) => x.id === t.closest("[data-kb-kel]").dataset.kbKel); if (!kel) return;
    const j = t.dataset.j, l = [...kategoriBiaya(kel, j)], i = +t.dataset.i, a = t.dataset.kb;
    if (a === "naik" && i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
    else if (a === "turun" && i < l.length - 1) [l[i + 1], l[i]] = [l[i], l[i + 1]];
    else if (a === "hapus") l.splice(i, 1);
    else if (a === "bawaan") l.splice(0, l.length, ...KAT_BIAYA[j]);
    else if (a === "tambah") {
      const f = t.closest(".kb-lini").querySelector("[data-kb-nama]"), n = f.value.trim().slice(0, MAKS_NAMA_KAT);
      if (!n) return toast("Isi nama kategori.", "bahaya");
      if (l.some((x) => nk(x) === nk(n))) return toast("Kategori sudah ada.", "bahaya");
      if (l.length >= MAKS_JML_KAT) return toast(`Paling banyak ${MAKS_JML_KAT} kategori.`, "bahaya");
      l.push(n);
    } else return;
    if (!l.length) return toast("Sisakan minimal satu kategori.", "bahaya");
    const nilai = { trailer: kategoriBiaya(kel, "trailer"), distribusi: kategoriBiaya(kel, "distribusi"), [j]: l };
    try { await updateDoc(doc(db, "dj_kelompok", kel.id), { kategoriBiaya: nilai }); kel.kategoriBiaya = nilai; toast("Kategori biaya tersimpan."); c.render(); } catch (err) { console.error(err); toast("Belum tersimpan: " + e((err && err.message) || err), "bahaya"); }
  });
}
