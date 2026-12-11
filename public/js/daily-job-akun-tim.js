// Akun tim per kelompok Daily Job: daftar anggota, Buat akun, ubah jabatan (rolling). Hanya master/admin (c.kelola) yang mengubah.
// Acuan: docs/kesepakatan/akun-tim-kelompok.md. Server: djBuatAkun, djAturAnggota (aksi "jabatan"), djDaftarTim. Logika murni: daily-job-akun-tim-hitung.js.
import { e, toast, konfirmasi } from "./ui.js";
import { panggil } from "./akun-divisi.js";
import { dialogAkunBaru } from "./dialog-akun-baru.js";
import * as A from "./daily-job-akun-tim-hitung.js";

const T = {}, X = { c: null, f: null, u: null }; // T[kelId] = { muat, anggota, galat }; f = form buat akun; u = panel ubah jabatan
const WARNA = ["#6c5ce7", "#2e9e6e", "#d9822b", "#2c7be5", "#c0392b", "#7f8c8d"];
const nm = (kel) => (A.adalahTracking(kel) ? "Tracking" : kel.nama || "kelompok");

async function muat(kel, paksa) {
  if (T[kel.id] && !paksa) return;
  T[kel.id] = { ...(T[kel.id] || { anggota: [] }), muat: !T[kel.id], galat: "" }; // muat ulang diam-diam bila data sudah ada
  try { T[kel.id].anggota = (await panggil("djDaftarTim", { kelompokId: kel.id })).anggota || []; } catch (err) { T[kel.id].galat = err.message; }
  T[kel.id].muat = false; if (X.c && X.c.kel && X.c.kel.id === kel.id) X.c.render();
}
const bisaKelola = () => !!(X.c.kelola && !X.c.kel.arsip);

/** HTML kartu "Akun tim". c = { kel, kelola, render }. Daftar dimuat sekali per kelompok (cache). */
export function htmlAkunTim(c) {
  X.c = c; pasang(); const kel = c.kel; if (!kel) return "";
  const t = T[kel.id]; if (!t) muat(kel);
  const l = A.urutAnggota((t && t.anggota) || [], kel), ok = bisaKelola();
  const baris = (a, i) => { const j = A.jabatanDari(a, kel), isi = `<span class="ad-av" style="background:${WARNA[i % 6]}">${e(A.inisial(a.nama))}</span><span class="akt-t"><b>${e(a.nama || "-")}</b><small>${e(a.email || a.username || "")}${a.kodeUnit ? ` · ${e(a.kodeUnit)}` : ""}</small></span><span class="akt-cp akt-cp--${j}">${e(A.labelJabatan(kel, j))}</span>`;
    return ok ? `<button type="button" class="akt-r" data-akt="ubah" data-x="${e(a.uid)}" aria-label="Ubah jabatan ${e(a.nama)}">${isi}<em aria-hidden="true">›</em></button>` : `<div class="akt-r">${isi}</div>`; };
  const tombol = ok && l.length ? `<button type="button" class="mr-btn mr-btn--utama akt-bt" data-akt="buat">+ Buat akun</button>` : "";
  const sub = ok ? (l.length ? "Ketuk akun untuk ubah jabatan." : `Buat akun langsung masuk kelompok ini. Aturan sama dengan Akun dan akses.`) : "Akun dibuat oleh master atau admin.";
  const badan = !t || t.muat ? `<p class="akt-cat">Memuat anggota…</p>` : t.galat ? `<p class="akt-cat">${e(t.galat)}</p>`
    : l.length ? `<div class="akt-ds">${l.map(baris).join("")}</div>` : `<div class="akt-kosong"><p>Belum ada anggota di kelompok ini.</p>${ok ? `<button type="button" class="mr-btn mr-btn--utama" data-akt="buat">+ Buat akun pertama</button>` : ""}</div>`;
  const catatan = A.adminKosong(kel) && t && !t.muat ? `<p class="akt-cat akt-cat--i">Belum ada Admin Tracking ditandai. Sementara semua anggota berhak Admin Tracking untuk order dan pembatalan.</p>` : "";
  return `<section class="akt"><div class="akt-h"><div class="akt-ht"><h3>Akun tim ${e(nm(kel))}</h3><p class="akt-cat">${e(sub)}</p></div>${tombol}</div>${badan}${catatan}</section>`;
}

/* ---------- lembar dialog (lembar bawah di HP, dialog tengah di desktop) ---------- */
function lapis(html, kelas = "") { const d = document.createElement("div"); d.className = "mr-konfirm akt-lapis " + kelas; d.innerHTML = `<div class="mr-konfirm__kotak" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(d); return d; }
const radios = (kel, pilih) => A.opsiJabatan(kel).map((o) => `<label class="akt-rd"><input type="radio" name="akt-jab" value="${o.k}"${o.k === pilih ? " checked" : ""}><span><b>${e(o.n)}</b><small>${e(o.ket)}</small></span></label>`).join("");
const jabPilih = (d) => (d.querySelector('input[name="akt-jab"]:checked') || {}).value || "ops";
const anggotaKel = () => (T[X.c.kel.id] || {}).anggota || [];
const galatIsi = (d, id, pesan) => { const i = d.querySelector("#akt-" + id), g = d.querySelector("#akt-g-" + id); if (!i || !g) return; g.textContent = pesan || ""; i.classList.toggle("akt-in--x", !!pesan); i.setAttribute("aria-invalid", pesan ? "true" : "false"); };

function bukaForm() {
  const kel = X.c.kel, d = lapis(`<h3>Buat akun · ${e(nm(kel))}</h3><div class="mr-konfirm__isi akt-fm">
    <p class="akt-cat">Langsung masuk kelompok ${e(nm(kel))}. Kode unit dibuat otomatis.</p>
    <label class="akt-f"><span>Nama lengkap</span><input id="akt-nama" class="akt-in" maxlength="80" autocomplete="off"><small class="akt-g" id="akt-g-nama" role="alert"></small></label>
    <label class="akt-f"><span>Email</span><input id="akt-email" class="akt-in" type="email" inputmode="email" autocomplete="off" autocapitalize="none"><small class="akt-g" id="akt-g-email" role="alert"></small></label>
    <label class="akt-f"><span>WhatsApp (opsional)</span><input id="akt-wa" class="akt-in" type="tel" inputmode="tel" autocomplete="off"><small class="akt-g" id="akt-g-wa" role="alert"></small></label>
    <fieldset class="akt-fs"><legend>Jabatan di ${e(nm(kel))}</legend><div class="akt-rds">${radios(kel, "ops")}</div></fieldset>
    <div class="akt-warn" id="akt-warn" hidden></div>
    <p class="akt-info">Kode unit dibuat otomatis · kata sandi sementara tampil sekali setelah akun dibuat.</p></div>
    <div class="mr-konfirm__aksi"><button type="button" class="mr-btn" data-akt="batal">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-akt="kirim" id="akt-ok">Buat akun</button></div>`, "akt-lapis--f");
  X.f = d; d.querySelector("#akt-nama").focus();
}
/** Peringatan saat memilih Head/Kepala yang sudah dipegang akun lain. */
function peringatan(d, kel, uidTarget) {
  const w = d.querySelector("#akt-warn"), lain = jabatanKepalaDipilih(d) ? A.kepalaLain(kel, anggotaKel(), uidTarget) : null;
  w.hidden = !lain; if (lain) w.innerHTML = `${A.adalahTracking(kel) ? "Head" : "Kepala"} saat ini <b>${e(lain.nama || "lama")}</b> akan menjadi ${e(A.labelJabatan(kel, "ops"))}.`;
}
const jabatanKepalaDipilih = (d) => jabPilih(d) === "kepala";

async function kirim() {
  const d = X.f, kel = X.c.kel, nama = d.querySelector("#akt-nama").value.trim(), email = d.querySelector("#akt-email").value.trim().toLowerCase(), wa = d.querySelector("#akt-wa").value.trim(), jab = jabPilih(d);
  const g = { nama: A.galatNama(nama), email: A.galatEmail(email, anggotaKel()), wa: A.galatWa(wa) };
  for (const k of Object.keys(g)) galatIsi(d, k, g[k]);
  const pertama = ["nama", "email", "wa"].find((k) => g[k]); if (pertama) return d.querySelector("#akt-" + pertama).focus();
  const b = d.querySelector("#akt-ok"); b.disabled = true; b.textContent = "Membuat…";
  try {
    const r = await panggil("djBuatAkun", { kelompokId: kel.id, nama, email, telepon: wa, jabatan: jab });
    Object.assign(kel, A.terapkanJabatan(kel, r.uid, jab)); d.remove(); X.f = null;
    const t = T[kel.id]; if (t) t.anggota = [...t.anggota, { uid: r.uid, nama: r.nama || nama, email: r.email || email, kodeUnit: r.kodeUnit, telepon: r.telepon || "", status: "aktif", akses: { dj: jab === "lihat" ? 1 : 2 } }];
    X.c.render(); muat(kel, true);
    await dialogAkunBaru({ nama: r.nama || nama, email: r.email || email, sandi: r.sandi, kode: r.kodeUnit, telepon: r.telepon, ket: A.labelJabatan(kel, jab) }, { lembar: true });
  } catch (err) {
    b.disabled = false; b.textContent = "Buat akun";
    if (err.code === "functions/already-exists") { galatIsi(d, "email", err.message || "Email ini sudah dipakai akun lain."); d.querySelector("#akt-email").focus(); }
    else toast(`<b>Akun belum dibuat.</b> ${e(err.message || err)}`, "bahaya");
  }
}

/* ---------- ubah jabatan (rolling) ---------- */
function bukaUbah(uid) {
  const kel = X.c.kel, a = anggotaKel().find((x) => x.uid === uid); if (!a) return;
  const awal = A.jabatanDari(a, kel);
  const d = lapis(`<h3>${e(a.nama)}</h3><div class="mr-konfirm__isi akt-fm"><p class="akt-cat" style="margin:0">${e(a.email || "")}${a.kodeUnit ? ` · ${e(a.kodeUnit)}` : ""} · jabatan sekarang <b>${e(A.labelJabatan(kel, awal))}</b></p>
    <fieldset class="akt-fs"><legend>Ubah jabatan di ${e(nm(kel))}</legend><div class="akt-rds">${radios(kel, awal)}</div></fieldset>
    <div class="akt-warn" id="akt-warn" hidden></div><p class="akt-info" id="akt-info"></p></div>
    <div class="mr-konfirm__aksi"><button type="button" class="mr-btn" data-akt="batal">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-akt="simpan" id="akt-ok" disabled>Simpan jabatan</button></div>`);
  X.u = { d, uid, awal }; segarUbah();
}
function segarUbah() {
  const { d, uid, awal } = X.u, kel = X.c.kel, a = anggotaKel().find((x) => x.uid === uid), baru = jabPilih(d), beda = baru !== awal;
  d.querySelector("#akt-ok").disabled = !beda; peringatan(d, kel, uid);
  d.querySelector("#akt-info").innerHTML = `Berlaku saat ${e(a.nama)} masuk berikutnya. Tercatat di riwayat akun${beda ? `: “${e(A.ringkasUbah(kel, awal, baru))}”` : ""}.`;
}
async function simpanUbah() {
  const { d, uid, awal } = X.u, kel = X.c.kel, a = anggotaKel().find((x) => x.uid === uid), baru = jabPilih(d); if (baru === awal) return;
  const lain = baru === "kepala" ? A.kepalaLain(kel, anggotaKel(), uid) : null;
  if (lain && !(await konfirmasi(`Ganti ${A.adalahTracking(kel) ? "Head" : "Kepala"} kelompok?`, `<b>${e(a.nama)}</b> menjadi <b>${e(A.labelJabatan(kel, "kepala"))}</b>. ${A.adalahTracking(kel) ? "Head" : "Kepala"} saat ini <b>${e(lain.nama || "lama")}</b> menjadi <b>${e(A.labelJabatan(kel, "ops"))}</b>.`, `Ya, ganti ${A.adalahTracking(kel) ? "Head" : "Kepala"}`))) return;
  const b = d.querySelector("#akt-ok"); b.disabled = true; b.textContent = "Menyimpan…";
  try {
    await panggil("djAturAnggota", { uid, aksi: "jabatan", jabatan: baru });
    Object.assign(kel, A.terapkanJabatan(kel, uid, baru)); a.akses = { ...(a.akses || {}), dj: baru === "lihat" ? 1 : 2 };
    d.remove(); X.u = null; toast(`Jabatan ${e(a.nama)}: ${e(A.labelJabatan(kel, baru))}.`); X.c.render(); muat(kel, true);
  } catch (err) { b.disabled = false; b.textContent = "Simpan jabatan"; toast(`<b>Jabatan belum tersimpan.</b> ${e(err.message || err)}`, "bahaya"); }
}

const tutup = () => { for (const k of ["f", "u"]) { const o = X[k]; if (o) (o.d || o).remove(); X[k] = null; } };
let terpasang = false;
function pasang() {
  if (terpasang) return; terpasang = true;
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-akt]"); if (!t || !X.c || t.disabled) return;
    const a = t.dataset.akt;
    if (a === "buat") bukaForm(); else if (a === "ubah") bukaUbah(t.dataset.x); else if (a === "batal") tutup();
    else if (a === "kirim") kirim(); else if (a === "simpan") simpanUbah();
  });
  document.addEventListener("change", (ev) => {
    if (!ev.target.matches || !ev.target.matches('input[name="akt-jab"]')) return;
    if (X.u) segarUbah(); else if (X.f) peringatan(X.f, X.c.kel, "");
  });
  document.addEventListener("focusout", (ev) => { // validasi saat blur; galat hilang begitu isian diperbaiki
    const t = ev.target, d = X.f; if (!d || !t || !t.id || !d.contains(t)) return;
    if (t.id === "akt-nama") galatIsi(d, "nama", A.galatNama(t.value)); else if (t.id === "akt-email") galatIsi(d, "email", A.galatEmail(t.value, anggotaKel())); else if (t.id === "akt-wa") galatIsi(d, "wa", A.galatWa(t.value));
  });
  document.addEventListener("input", (ev) => { const t = ev.target, d = X.f; if (d && t && t.id && d.contains(t) && t.classList.contains("akt-in--x")) galatIsi(d, t.id.slice(4), ""); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && (X.f || X.u)) tutup(); });
}
