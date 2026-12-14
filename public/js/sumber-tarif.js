// Dokumen sumber tarif vendor (Master Rate): foto/screenshot chat, PDF, Excel. Opsional; hanya master/admin yang melihat (aturan Storage tarif_sumber/).
// Mode langsung (kunci ada, form Ubah): tiap file terunggah begitu dipilih. Mode antrean (form Tambah): file ditahan, dikirim lewat kirim(kunci) setelah tarif tersimpan.
import { e, $, toast, konfirmasi } from "./ui.js";
import { ikon } from "./ikon.js";

const JENIS = ["Quotation resmi", "Riwayat chat", "Excel", "Lainnya"], MAKS = 5, BATAS = 4 * 1024 * 1024;
const TIPE = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel", csv: "text/csv" };
const ekst = (n) => (String(n).split(".").pop() || "").toLowerCase();
const tipeFile = (f) => (String(f.type).startsWith("image/") && f.type !== "image/gif" ? f.type : TIPE[ekst(f.name)] || "");
const jenisAwal = (f) => { const t = ekst(f.name || f.nama); return t === "pdf" ? JENIS[0] : /^(xlsx|xls|csv)$/.test(t) ? JENIS[2] : /^(jpe?g|png|webp|heic)$/.test(t) ? JENIS[1] : JENIS[3]; };
const label = (n) => { const t = ekst(n); return t === "pdf" ? "PDF" : /^(xlsx|xls|csv)$/.test(t) ? "XLS" : "FOTO"; };
const ukuran = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");

export const htmlSumber = (p) => `<section class="mr-f mr-f--lebar st-box" id="${p}-sumber"><span>Dokumen sumber tarif <em class="st-opsi">(opsional)</em></span>
  <div class="st-dz"><b>Quotation, riwayat chat, atau file Excel dari vendor</b><small>Foto (termasuk screenshot chat), PDF, atau Excel · maks. ${MAKS} file · 4 MB per file · hanya master dan admin yang bisa membukanya</small>
    <div class="st-aksi"><label class="mr-btn mr-btn--kecil mr-unggah">${ikon("upload", 14)}Pilih file<input type="file" multiple accept="image/*,.pdf,.xlsx,.xls,.csv" hidden data-st-file></label><label class="mr-btn mr-btn--kecil mr-unggah st-foto">${ikon("foto", 14)}Ambil foto<input type="file" accept="image/*" capture="environment" hidden data-st-file></label></div></div>
  <div class="st-daftar" data-st-daftar></div><p class="mr-galat" data-st-galat hidden></p></section>`;

// opsi: {DB, S, kunci (null = antrean)}; kembali {kirim(kunci), jumlah()}
export async function pasangSumber(panel, p, { DB, S, kunci }) {
  const root = $(`#${p}-sumber`, panel); if (!root) return { kirim: async () => ({ gagal: 0 }), jumlah: () => 0 };
  const daftar = $("[data-st-daftar]", root), galat = $("[data-st-galat]", root), master = !!S.master;
  let simpan = [], antre = [], sibuk = 0; // simpan = meta tersimpan; antre = {file, jenis}
  const oleh = () => (S.user && S.user.email) || "";
  const pesan = (t) => { galat.textContent = t; galat.hidden = !t; };
  const gambar = () => {
    const chip = (j, a, i, k) => `<button type="button" class="st-jenis ${j === a ? "is-aktif" : ""}" data-st-jenis="${k}:${i}" data-j="${e(j)}">${e(j)}</button>`;
    const baris = [...simpan.map((m, i) => ({ k: "s", i, n: m.nama, j: m.jenis, info: `${ukuran(m.ukuran || 0)} · tersimpan${m.oleh ? " · " + m.oleh : ""}` })), ...antre.map((m, i) => ({ k: "a", i, n: m.file.name, j: m.jenis, info: `${ukuran(m.file.size)} · akan diunggah saat tarif disimpan` }))];
    daftar.innerHTML = baris.map((b) => `<div class="st-baris"><span class="st-th">${label(b.n)}</span><div class="st-n"><b title="${e(b.n)}">${e(b.n)}</b><small>${e(b.info)}</small><div class="st-jenisbar">${JENIS.map((j) => chip(j, b.j, b.i, b.k)).join("")}</div></div>
      <div class="st-btn">${b.k === "s" ? `<button type="button" class="mr-btn mr-btn--kecil" data-st-lihat="${b.i}">${ikon("file", 13)}Lihat</button>` : ""}${b.k === "a" || master ? `<button type="button" class="mr-ikonbtn" data-st-hapus="${b.k}:${b.i}" aria-label="Hapus ${e(b.n)}">${ikon("tong", 15)}</button>` : ""}</div></div>`).join("") || `<p class="mr-sub st-kosong">Belum ada dokumen sumber.</p>`;
  };
  const tulis = () => DB.simpanSumberTarif(kunci, simpan, { oleh: oleh() });
  const unggah = async (k, item) => {
    const nama = String(item.file.name).replace(/[^A-Za-z0-9._-]/g, "_").slice(-80);
    const f = tipeFile(item.file) === item.file.type ? item.file : new File([item.file], item.file.name, { type: tipeFile(item.file) });
    const h = await DB.unggahFile(`tarif_sumber/${k}/${Date.now()}_${nama}`, f, { oleh: oleh() });
    return { path: h.path, nama: item.file.name, ukuran: h.ukuran, tipe: h.tipe, jenis: item.jenis, oleh: (window.__ISL && window.__ISL.nama) || "", pada: new Date().toISOString() };
  };
  if (kunci) { try { simpan = await DB.muatSumberTarif(kunci); } catch (err) { pesan("Daftar dokumen sumber gagal dimuat: " + err.message); } }
  gambar();

  root.addEventListener("change", async (ev) => {
    const el = ev.target; if (!el.matches("[data-st-file]")) return;
    const pilih = [...el.files]; el.value = ""; pesan("");
    for (const f of pilih) {
      if (simpan.length + antre.length >= MAKS) { pesan(`Maksimal ${MAKS} file per tarif.`); break; }
      if (!tipeFile(f)) { pesan(`“${f.name}” tidak didukung. Pakai foto, PDF, atau Excel (.xlsx, .xls, .csv).`); continue; }
      if (!String(f.type).startsWith("image/") && f.size > BATAS) { pesan(`“${f.name}” ${ukuran(f.size)} melebihi 4 MB. Kecilkan dulu lalu unggah lagi.`); continue; }
      const item = { file: f, jenis: jenisAwal(f) };
      if (!kunci) { antre.push(item); gambar(); continue; }
      sibuk++; root.classList.add("is-sibuk");
      try { simpan.push(await unggah(kunci, item)); await tulis(); toast(`<b>Dokumen sumber terunggah.</b> ${e(f.name)}`, "ok"); }
      catch (err) { simpan = await DB.muatSumberTarif(kunci).catch(() => simpan); pesan(`Gagal mengunggah “${f.name}”: ${err.message}`); }
      finally { sibuk--; if (!sibuk) root.classList.remove("is-sibuk"); gambar(); }
    }
    gambar();
  });
  root.addEventListener("click", async (ev) => {
    const j = ev.target.closest("[data-st-jenis]"), l = ev.target.closest("[data-st-lihat]"), h = ev.target.closest("[data-st-hapus]");
    if (j) { const [k, i] = j.dataset.stJenis.split(":"); const m = (k === "s" ? simpan : antre)[+i]; if (!m || m.jenis === j.dataset.j) return; const lama = m.jenis; m.jenis = j.dataset.j; gambar();
      if (k === "s") try { await tulis(); } catch (err) { m.jenis = lama; gambar(); pesan("Gagal menyimpan jenis: " + err.message); } }
    else if (l) { const m = simpan[+l.dataset.stLihat]; try { const w = window.open("", "_blank", "noopener"); const u = await DB.urlSumberTarif(m.path); if (w) w.location = u; else location.href = u; } catch (err) { pesan("File tidak bisa dibuka: " + err.message); } }
    else if (h) { const [k, i] = h.dataset.stHapus.split(":");
      if (k === "a") { antre.splice(+i, 1); gambar(); return; }
      const m = simpan[+i]; if (!master || !m || !(await konfirmasi("Hapus dokumen sumber?", `<b>${e(m.nama)}</b> dihapus permanen dari tarif ini.`, "Ya, hapus"))) return;
      try { await DB.hapusFile(m.path); simpan.splice(+i, 1); await tulis(); toast("<b>Dokumen sumber dihapus.</b>", "ok"); } catch (err) { pesan("Gagal menghapus: " + err.message); }
      gambar(); }
  });
  return {
    jumlah: () => simpan.length + antre.length,
    async kirim(k) { // mode antrean: panggil setelah tarif tersimpan
      let gagal = 0; for (const item of antre) { try { simpan.push(await unggah(k, item)); } catch (err) { gagal++; } }
      antre = []; if (simpan.length) { try { await DB.simpanSumberTarif(k, simpan, { oleh: oleh() }); } catch (err) { gagal = Math.max(gagal, 1); } }
      return { gagal };
    },
  };
}
