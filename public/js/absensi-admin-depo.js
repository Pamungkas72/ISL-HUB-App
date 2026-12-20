// Tim DEPO di halaman Absensi pengurus: filter kelompok, tab Tautan DEPO (HRD menautkan uid DEPO), Template DEPO, Jadwal DEPO (hanya baca).
// Acuan: docs/kesepakatan/absen-depo.md dan kontrak-fungsi-absen-depo.md. Absen DEPO selalu tercatat di ISL HUB; jadwal shift milik DEPO.
import { e, toast, bukaLayer, tutupLayer } from "./ui.js";
import { ikon } from "./ikon.js";
import { K, PERAN_DEPO, DEPO_TMPL, muatDasar, muatTautan, muatJadwalDepo, panggil } from "./absensi-admin-data.js";
import { hariIniWib, tambahHari, hariKe, NAMA_HARI, tglPendek } from "./absensi-admin-hitung.js";
import { namaZona } from "./absensi-admin-zona.js";
import { gambar } from "./absensi-admin.js";

const D = { muat: false, jMuat: false, jSiap: false, jGalat: "", jDocs: [], sibuk: false };
export const bukanDepo = (k) => k.sumber !== "depo";
/** Karyawan menurut filter kelompok (semua | hub | depo). */
export const saringKel = (l) => (K.fkel === "depo" ? l.filter((k) => !bukanDepo(k)) : K.fkel === "hub" ? l.filter(bukanDepo) : l);
export const labelPeran = (p) => PERAN_DEPO[p] || String(p || "–");
const pendekUid = (u) => (String(u).length > 12 ? `${String(u).slice(0, 5)}…${String(u).slice(-3)}` : String(u));

/** Baris pilihan kelompok (Semua, ISL HUB, Tim DEPO). */
export function htmlFilterKel() {
  const p = [["semua", "Semua"], ["hub", "Karyawan ISL HUB"], ["depo", "Tim DEPO"]];
  return `<div class="aa-pils aa-pils--kel" role="group" aria-label="Saring kelompok">${p.map(([v, l]) => `<button type="button" class="aa-pil${K.fkel === v ? " is-aktif" : ""}" data-aa="d-kel" data-v="${v}" aria-pressed="${K.fkel === v}">${e(l)}</button>`).join("")}</div>`;
}
/** Chip "Sumber: DEPO" dan "Shift n"; baris tetap ada (kosong untuk karyawan ISL HUB) supaya kartu sama tinggi. */
export const chipSumber = (k, shift) => `<span class="aa-tags">${k.sumber === "depo" ? `<i class="aa-tag aa-tag--depo">Sumber: DEPO</i>${shift ? `<i class="aa-tag">Shift ${e(shift)}</i>` : ""}` : ""}</span>`;
export const tagDepo = (k) => (k && k.sumber === "depo" ? ` <i class="aa-tag aa-tag--depo">DEPO</i>` : "");
export function kosongDepo() {
  return `<div class="aa-kosong"><p><b>Belum ada anggota Tim DEPO yang ditautkan</b></p><p>Tautkan akun DEPO di tab Tautan DEPO.</p><p><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="tab" data-tab="tautan">Buka tautan pegawai</button></p></div>`;
}

/* ---------------- Tautan DEPO ---------------- */
export async function muatTabTautan() { D.muat = true; await muatTautan(); D.muat = false; if (K.tab === "tautan") gambar(); }
export function htmlTautan() {
  const l = K.tautan.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"));
  const baris = l.map((t) => {
    const non = t.status === "nonaktif";
    return `<div class="aa-tl"><div class="aa-tl__n"><b class="aa-nm">${e(t.nama || "Tanpa nama")}</b><small class="aa-jb">${e(labelPeran(t.peran))}${t.depoId ? ` · ${e(t.depoId)}` : ""}</small><span class="aa-tags"><i class="aa-tag" title="${e(t.uidDepo)}">uid DEPO ${e(pendekUid(t.uidDepo))}</i></span></div><span class="aa-chip aa-chip--${non ? "bd" : "ok"}">${non ? "Nonaktif" : "Tertaut"}</span><button type="button" class="mr-btn aa-btn" data-aa="d-tautan-ubah" data-uid="${e(t.uidDepo)}" aria-label="Ubah tautan ${e(t.nama)}">Ubah</button></div>`;
  }).join("");
  const isi = K.tautanGalat ? `<div class="mr-galat" role="alert">${e(K.tautanGalat)}</div><p><button type="button" class="mr-btn mr-btn--utama" data-aa="d-tautan-ulang">Coba lagi</button></p>` : l.length ? baris : `<div class="aa-kosong"><p>${D.muat ? "Memuat…" : "Belum ada akun DEPO yang ditautkan. Ketuk Tautkan untuk memulai."}</p></div>`;
  return `<section class="aa-blok"><div class="aa-blok__h"><h3>Tautan pegawai DEPO</h3><button type="button" class="mr-btn mr-btn--utama aa-btn" data-aa="d-tautan-baru">${ikon("plus", 16)} Tautkan</button></div><p class="aa-cat">Satu orang = satu catatan pegawai. Hanya HRD yang menautkan.</p><div class="aa-daftar">${isi}</div></section>`;
}
function dialogTautan(uid) {
  const t = uid ? K.tautan.find((x) => x.uidDepo === uid) : null; if (uid && !t) return;
  const lain = new Set(K.tautan.filter((x) => x !== t).map((x) => x.pegawaiId)), hub = K.karyawan.filter((k) => !String(k.uid).startsWith("depo_")); // akun ISL HUB (termasuk yang sudah tertaut)
  const pilih = t ? (String(t.pegawaiId).startsWith("depo_") ? "baru" : t.pegawaiId) : "";
  const opsi = `${t ? "" : `<option value=""${pilih ? "" : " selected"} disabled>Pilih orang…</option>`}<option value="baru"${pilih === "baru" ? " selected" : ""}>Pegawai baru tanpa akun ISL HUB</option>${hub.map((k) => `<option value="${e(k.uid)}"${pilih === k.uid ? " selected" : ""}${lain.has(k.uid) ? " disabled" : ""}>${e(k.nama)} (akun ISL HUB)${lain.has(k.uid) ? " · sudah tertaut" : ""}</option>`).join("")}`;
  const peran = [...Object.keys(PERAN_DEPO), ...(t && !PERAN_DEPO[t.peran] ? [t.peran] : [])].map((v) => [v, labelPeran(v)]).map(([v, l]) => `<option value="${v}"${t && t.peran === v ? " selected" : ""}>${e(l)}</option>`).join("");
  const depoId = (t && t.depoId) || (K.tautan[0] && K.tautan[0].depoId) || "";
  bukaLayer(`<header class="mr-panel__kepala"><div><h2>${t ? "Ubah tautan" : "Tautkan pegawai DEPO"}</h2></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></header>
    <div class="mr-panel__isi aa-form" data-uid="${e(uid || "")}">
      <label class="mr-f"><span>Orang</span><select id="aa-do" data-aa="d-orang"${t ? " disabled" : ""}>${opsi}</select></label>
      <label class="mr-f"><span>Nama</span><input id="aa-dn" maxlength="60" value="${e(t ? t.nama : "")}" autocomplete="off" placeholder="mis. Budi Santoso"></label>
      <label class="mr-f"><span>uid DEPO</span><input id="aa-du" maxlength="128" value="${e(uid || "")}" autocomplete="off" placeholder="uid akun DEPO"${t ? " readonly" : ""}></label>
      <label class="mr-f"><span>ID depo</span><input id="aa-dd" maxlength="40" value="${e(depoId)}" autocomplete="off" placeholder="mis. hlc"></label>
      <div class="aa-dua-f"><label class="mr-f"><span>Peran</span><select id="aa-dp">${peran}</select></label>
      <label class="mr-f"><span>Status</span><select id="aa-ds"><option value="aktif"${t && t.status === "nonaktif" ? "" : " selected"}>Tertaut (aktif)</option><option value="nonaktif"${t && t.status === "nonaktif" ? " selected" : ""}>Nonaktif</option></select></label></div>
      <p class="aa-err" id="aa-terr" role="alert" hidden></p></div>
    <footer class="mr-panel__kaki"><span class="mr-ruang"></span><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-aa="d-tautan-simpan">Simpan</button></footer>`);
}
/** Pesan ramah dari galat already-exists ("uid-sudah-ditautkan:<nama>", "pegawai-sudah-ditautkan:<nama>"). */
export function pesanTautan(er) {
  const m = /(uid|pegawai)-sudah-ditautkan:(.*)$/.exec(String((er && er.message) || ""));
  if (m) return m[1] === "uid" ? `uid DEPO ini sudah ditautkan ke ${m[2].trim() || "pegawai lain"}.` : `Pegawai ini sudah punya tautan lain (${m[2].trim() || "uid DEPO lain"}). Satu orang hanya boleh punya satu catatan.`;
  return String(er && er.code || "").startsWith("functions/") && er.message ? er.message : "Periksa koneksi, lalu coba lagi.";
}
async function simpanTautan() {
  const f = document.querySelector("#mr-layer .aa-form"); if (!f || D.sibuk) return;
  const q = (s) => f.querySelector(s), err = q("#aa-terr"), uidLama = f.dataset.uid;
  const orang = q("#aa-do").value, nama = q("#aa-dn").value.trim(), uidDepo = q("#aa-du").value.trim(), depoId = q("#aa-dd").value.trim(), peran = q("#aa-dp").value, status = q("#aa-ds").value;
  const salah = !orang ? "Pilih orangnya dulu." : nama.length < 2 ? "Isi nama pegawai." : !/^[\w-]{3,128}$/.test(uidDepo) ? "Isi uid DEPO dengan benar (huruf, angka, - dan _)." : !depoId ? "Isi ID depo." : "";
  if (salah) { err.textContent = salah; err.hidden = false; return toast(salah, "bahaya"); }
  const tombol = document.querySelector('#mr-layer [data-aa="d-tautan-simpan"]'); tombol.disabled = true; D.sibuk = true;
  try {
    await panggil("absenPegawaiDepoSimpan", { uidDepo, nama, peran, depoId, status, ...(!uidLama && orang !== "baru" ? { pegawaiUid: orang } : {}) });
    tutupLayer(); toast(`Tautan <b>${e(nama)}</b> disimpan.`); await muatDasar();
  } catch (er) { console.error(er); const p = pesanTautan(er); err.textContent = p; err.hidden = false; tombol.disabled = false; D.sibuk = false; return toast(`<b>Tautan belum tersimpan.</b> ${e(p)}`, "bahaya"); }
  D.sibuk = false; gambar();
}

/* ---------------- Template DEPO ---------------- */
const zonaTeks = (t) => (t.semuaZona && !t.bebasLokasi && !(t.zonaIds || []).length ? "Semua zona (bawaan)" : namaZona(t));
export function htmlTemplateDepo() {
  const kartu = Object.keys(DEPO_TMPL).map((id) => {
    const t = K.template.find((x) => x.id === id), jam = `${t.mulai.replace(":", ".")}–${t.selesai.replace(":", ".")}`;
    return `<section class="aa-blok aa-tpl"><h3>${e(t.nama)}</h3><dl><dt>Jam</dt><dd>${e(jam)}</dd><dt>Zona</dt><dd title="${e(zonaTeks(t))}">${e(zonaTeks(t))}</dd><dt>Toleransi</dt><dd>${e(K.toleransi)} menit</dd><dt>Berlaku</dt><dd>Tim DEPO</dd></dl><button type="button" class="mr-btn aa-btn" data-aa="z-tmpl-ubah" data-id="${e(id)}">${ikon("edit", 16)} Ubah</button></section>`;
  }).join("");
  return `<div class="mr-banner" role="status"><span>Jadwal (siapa masuk shift berapa) dikirim DEPO. Jam dan zona diatur di sini; toleransi sama untuk semua template dan diatur di tab Zona dan jadwal.</span></div><div class="aa-tpls">${kartu}</div>`;
}

/* ---------------- Jadwal DEPO (hanya baca) ---------------- */
export async function muatTabJadwal() {
  D.jMuat = true; D.jGalat = ""; if (K.tab === "jadwal") gambar();
  const t = hariIniWib();
  try { D.jDocs = await muatJadwalDepo(t, tambahHari(t, 6)); D.jSiap = true; }
  catch (er) { console.error(er); D.jGalat = "Jadwal DEPO belum bisa dibaca. Periksa koneksi, lalu coba lagi."; }
  D.jMuat = false; if (K.tab === "jadwal") gambar();
}
export function htmlJadwal() {
  if (D.jGalat) return `<div class="mr-galat" role="alert">${e(D.jGalat)}</div><p><button type="button" class="mr-btn mr-btn--utama" data-aa="d-jadwal-ulang">Coba lagi</button></p>`;
  if (!D.jSiap || D.jMuat) return `<p class="mr-sub" role="status">Memuat…</p>`;
  if (!D.jDocs.length) return `<div class="aa-kosong"><p><b>Belum ada jadwal dari DEPO</b></p><p>Jadwal muncul setelah DEPO mengirim.</p></div>`;
  const t = hariIniWib(), hari = [0, 1, 2, 3, 4, 5, 6].map((i) => tambahHari(t, i)), nm = Object.fromEntries(K.tautan.map((x) => [x.uidDepo, x.nama]));
  const orang = [...new Set(D.jDocs.flatMap((d) => Object.keys(d.shifts || {})))].sort((a, b) => String(nm[a] || a).localeCompare(String(nm[b] || b), "id"));
  const sel = (u, h) => { const d = D.jDocs.find((x) => x.tanggal === h && u in (x.shifts || {})), sh = d && d.shifts[u]; return sh === 1 || sh === 2 ? [sh, "s" + sh] : d ? ["L", "sl"] : ["–", "sl"]; };
  const kolom = hari.map((h) => `<div class="aa-cal__h"><small>${e(NAMA_HARI[hariKe(h)])} ${e(tglPendek(h).split(" ")[0])}</small>${orang.map((u) => { const [v, c] = sel(u, h); return `<div class="aa-cal__s"><span title="${e(nm[u] || u)}">${e(String(nm[u] || pendekUid(u)).split(/\s+/)[0])}</span><i class="aa-cal__${c}">${v}</i></div>`; }).join("")}</div>`).join("");
  const versi = Math.max(...D.jDocs.map((d) => Number(d.versi) || 0)), depo = [...new Set(D.jDocs.map((d) => d.depoId).filter(Boolean))].join(", ");
  return `<section class="aa-blok"><h3>Jadwal diterima dari DEPO · hanya baca</h3><p class="aa-cat">Versi ${versi}${depo ? ` · ${e(depo)}` : ""} · 1 = Shift 1, 2 = Shift 2, L = libur</p><div class="aa-cal">${kolom}</div></section>`;
}

/* ---------------- aksi ---------------- */
export function aksiDepo(a, b) {
  if (a === "d-kel") { K.fkel = b.dataset.v; return gambar(); }
  if (a === "d-tautan-baru") return dialogTautan("");
  if (a === "d-tautan-ubah") return dialogTautan(b.dataset.uid);
  if (a === "d-tautan-simpan") return simpanTautan();
  if (a === "d-tautan-ulang") return muatTabTautan();
  if (a === "d-jadwal-ulang") return muatTabJadwal();
}
export function ubahDepo(a, b) {
  if (a !== "d-orang") return;
  const n = document.getElementById("aa-dn"), k = K.karyawan.find((x) => x.uid === b.value);
  if (n && k && !n.value.trim()) n.value = k.nama; // nama akun ISL HUB mengisi otomatis
}
