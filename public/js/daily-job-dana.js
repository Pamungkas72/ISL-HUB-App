// Pengajuan dana Daily Job untuk semua kelompok (keputusan 6-12, 14, 49): tab Dana desain B (kelompok tindakan, panel lengket di desktop, lembar bawah di HP)
// dan formulir baris ketuk. Hitungan murni: daily-job-dana-hitung.js. Aturan data: firestore.rules (dj_dana) dan storage.rules (dailyjob/{kel}/dana/{uid}/{id}/).
import { e, $, toast } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { unggahBlob } from "./app-store.js";
import { collection, getDocs, doc, setDoc, updateDoc, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { namaDari } from "./nama-akun.js";
import { BANK, norm as normVendor } from "./daily-job-rekening.js";
import { hariIni } from "./daily-job-hitung.js";
import * as D from "./daily-job-dana-hitung.js";

const X = { kel: "", daftar: [], muat: false, galat: "", cari: "", sel: "", aksi: null, f: null, buka: "", sheet: "", kirim: false, c: null };
const aman = (u) => (/^https?:\/\//i.test(String(u || "")) ? e(u) : "#"); // hanya tautan http(s) yang dibuka
const tglId = (v) => { const m = typeof v === "string" && /^\d{4}-\d\d-\d\d/.test(v) ? Date.parse(v.slice(0, 10) + "T00:00:00Z") : D.ms(v); return m ? new Date(m).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : ""; };
const pr = (c) => D.peranDana(c.kel, c.u.uid, c.kelola);
const nama = (p) => namaDari({ uid: p.oleh, nama: p.olehNama });
const KUNCI = { kategori: "kat", untuk: "untuk", nominal: "nominal", "dibayar ke": "bayar", tanggal: "tgl", "foto nota": "nota" };

/* ---------- data ---------- */
/** Kepala dan master/admin membaca seluruh kelompok; anggota hanya pengajuannya sendiri (sesuai rules). */
async function muat(c) {
  const kid = c.kelId; X.kel = kid; X.muat = true; X.galat = ""; X.daftar = []; X.sel = ""; c.render();
  try {
    const col = collection(db, "dj_dana"), q = pr(c) === "kepala" ? query(col, where("kelompokId", "==", kid)) : query(col, where("kelompokId", "==", kid), where("oleh", "==", c.u.uid));
    const s = await getDocs(q); if (X.kel !== kid) return;
    X.daftar = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) { console.error(err); X.galat = "Pengajuan dana belum bisa dibaca. Pemilik perlu memasang aturan Firestore terbaru (firebase deploy --only firestore:rules,storage)."; }
  X.muat = false; c.render();
}
/** Dipanggil saat tab Dana dibuka: muat ulang dari server. */
export const segarkanDana = () => { X.kel = ""; };
async function unggah(kid, uid, id, files) {
  const out = [];
  for (const [i, f] of [...files].entries()) { const path = `dailyjob/${kid}/dana/${uid}/${id}/${Date.now()}-${i}-${f.name.replace(/[^\w.\-]+/g, "_")}`; out.push({ nama: f.name, path, url: await unggahBlob(path, f, f.type || "application/octet-stream") }); }
  return out;
}
const lampiranHtml = (l) => (l || []).map((x) => `<a class="dn-lamp" href="${aman(x.url)}" target="_blank" rel="noopener">${e(x.nama || "Nota")}</a>`).join("");

/* ---------- daftar (desain B) ---------- */
function baris(p, c) {
  const [lab, nada] = D.STATUS[p.status] || ["–", "mu"];
  return `<button type="button" class="dn-r${X.sel === p.id && !c.hp ? " is-on" : ""}" data-dj="dn-buka" data-id="${e(p.id)}"><i class="dn-ik dn-ik--${nada}" aria-hidden="true">${D.ikonKategori(p.kategori)}</i><span class="dn-r__t"><small>${[D.untukDana(p) === "–" ? "" : D.untukDana(p), nama(p), tglId(p.dibuat || p.tgl)].filter(Boolean).map(e).join(" · ")}</small><b>${e(p.kategori)}</b></span><span class="dn-r__k"><b class="dn-num">${e(D.rupiah(p.nominal))}</b><span class="dj-chip dj-chip--${nada}">${lab}</span></span></button>`;
}
const kv = (l, v) => (v ? `<div><span>${l}</span><b>${v}</b></div>` : "");
const AKSI = { tanya: ["Pertanyaan untuk pengaju *", "Kirim pertanyaan"], tolak: ["Alasan menolak *", "Tolak pengajuan"], jawab: ["Jawaban *", "Kirim jawaban"], catatan: ["Catatan atau nota susulan", "Kirim"] };
const JUDUL_Q = { tanya: "Pertanyaan", jawab: "Jawaban", catatan: "Catatan" };
function htmlPanel(p, c) {
  const a = D.aksiDana(p, pr(c), c.u.uid), [lab, nada] = D.STATUS[p.status] || ["–", "mu"], bayar = p.dibayarKe || {}, ak = X.aksi && X.aksi.id === p.id ? X.aksi.jenis : "";
  const dsk = (p.diskusi || []).map((d) => `<div class="dn-q dn-q--${e(d.jenis)}"><b>${JUDUL_Q[d.jenis] || "Catatan"}</b><p>${e(d.teks)}</p>${lampiranHtml(d.lampiran)}<small>${e(namaDari({ uid: d.oleh, nama: d.nama }))} · <span>${e(tglId(d.w))}</span></small></div>`).join("");
  const tombol = X.kirim ? " disabled" : "";
  const btn = (k, t, kls = "") => `<button type="button" class="mr-btn ${kls}" data-dj="${k}"${tombol}>${t}</button>`;
  const aksi = [a.setujui && btn("dn-setuju", "Setujui", "mr-btn--utama"), a.tanya && `<button type="button" class="mr-btn" data-dj="dn-aksi" data-v="tanya"${tombol}>Tanya <span>(${D.sisaTanya(p)}×)</span></button>`, a.tolak && `<button type="button" class="mr-btn mr-btn--bahaya" data-dj="dn-aksi" data-v="tolak"${tombol}>Tolak</button>`, a.jawab && `<button type="button" class="mr-btn mr-btn--utama" data-dj="dn-aksi" data-v="jawab"${tombol}>Jawab</button>`, a.catatan && `<button type="button" class="mr-btn" data-dj="dn-aksi" data-v="catatan"${tombol}>Kirim nota atau catatan</button>`].filter(Boolean).join("");
  const form = ak ? `<div class="dn-aksi-f"><label class="mr-f"><span>${AKSI[ak][0]}</span><textarea id="dn-teks" rows="3" maxlength="500">${e(X.aksi.teks || "")}</textarea></label>${ak === "jawab" || ak === "catatan" ? `<label class="mr-f"><span>Lampiran nota (opsional)</span><input type="file" id="dn-lamp" multiple accept="image/*,application/pdf"></label>` : ""}<div class="dn-aksi-f__b"><button type="button" class="mr-btn" data-dj="dn-aksi-batal">Batal</button><button type="button" class="mr-btn mr-btn--utama" data-dj="dn-aksi-ok"${tombol}>${AKSI[ak][1]}</button></div></div>` : "";
  return `<div class="dn-hd"><i class="dn-ik dn-ik--${nada}" aria-hidden="true">${D.ikonKategori(p.kategori)}</i><div><b>${e(p.kategori)} · <span class="dn-num">${e(D.rupiah(p.nominal))}</span></b><div class="mr-sub">${e(D.JENIS[p.jenis] || "")} · ${e(D.untukDana(p))}</div></div></div>
  <div class="dn-st"><span class="dj-chip dj-chip--${nada}">${lab}</span>${p.katBaru ? `<span class="dj-chip dj-chip--mu">Kategori baru</span>` : ""}${p.putaran ? `<span class="dj-chip dj-chip--mu">Tanya ${p.putaran}/${D.MAKS_PUTARAN}</span>` : ""}</div>
  <div class="dn-kv">${kv("Pengaju", `${e(nama(p))}${p.olehUsername ? ` <small>@${e(p.olehUsername)}</small>` : ""} · <span>${e(tglId(p.dibuat))}</span>`)}${kv("Tanggal", `<span>${e(tglId(p.tgl))}</span>`)}${kv("Dibayar ke", `${e(bayar.nama || "")}<small>${e([bayar.bank, bayar.rek].filter(Boolean).join(" · "))}</small>`)}${kv("Keterangan", e(p.keterangan))}${kv("Nota", lampiranHtml(p.nota) || (p.notaMenyusul ? `<span class="dj-chip dj-chip--warn">Menyusul</span>` : ""))}</div>
  ${a.setujui && p.katBaru ? `<p class="dn-info">Kategori “${e(p.kategori)}” baru diusulkan. Menyetujui pengajuan ini menambahkannya ke daftar kategori kelompok.</p>` : ""}
  ${p.status === "ditolak" && p.putus ? `<div class="dn-q dn-q--tolak"><b>Alasan penolakan</b><p>${e(p.putus.alasan)}</p><small>${e(namaDari({ uid: p.putus.oleh, nama: p.putus.nama }))}</small></div>` : ""}
  ${dsk ? `<div class="dn-dsk"><h4>Diskusi</h4>${dsk}</div>` : ""}
  ${p.status === "tunggu" && !a.setujui && !a.catatan ? `<p class="mr-sub">Menunggu keputusan kepala kelompok.</p>` : ""}${p.status === "ditanya" && !a.jawab ? `<p class="mr-sub">Menunggu jawaban pengaju.</p>` : ""}
  ${c.lihatSaja ? "" : `<div class="dn-aksi">${aksi}</div>${form}`}`;
}

export function htmlDana(c) {
  X.c = c;
  if (!c.kelId || (!c.kelola && !c.kel)) return `<section class="mr-kartu dj-kartu"><p class="mr-sub">Pilih kelompok dulu.</p></section>`;
  if (X.kel !== c.kelId && !X.muat) queueMicrotask(() => muat(c));
  if (X.muat || X.kel !== c.kelId) return `<p class="mr-sub">Memuat…</p>`;
  if (X.galat) return `<div class="dj-alert dj-alert--bahaya" data-galat>${e(X.galat)}</div>`;
  const peran = pr(c), cocok = X.daftar.filter((p) => D.cocokDana(p, X.cari)), grup = D.kelompokTindakan(cocok, peran), tb = D.totalBulan(X.daftar);
  if (!c.hp && !cocok.some((p) => p.id === X.sel)) X.sel = ((grup[0] || {}).item || [])[0] ? grup[0].item[0].id : "";
  const sel = !c.hp && cocok.find((p) => p.id === X.sel), cari = X.cari.trim();
  const daftar = grup.map((g) => `<section class="dn-g"><h3 class="dn-g__h">${g.judul} <span>${g.item.length}</span></h3><div class="dn-g__l">${g.item.map((p) => baris(p, c)).join("")}</div></section>`).join("")
    || `<div class="mr-kartu dj-kartu dn-kosong-k"><p class="mr-sub">${cari ? "Tidak ada pengajuan yang cocok." : "Belum ada pengajuan. Ketuk Ajukan dana untuk meminta dana atau mengganti biaya yang sudah dikeluarkan."}</p></div>`;
  return `<div class="dj-kepala"><div class="dj-kepala__t"><div class="dj-ttl">${peran === "kepala" ? "Pengajuan dana" : "Pengajuan saya"}</div><p class="mr-sub dn-tot"><span>Total bulan ini</span> <b class="dn-num">${e(D.rupiah(tb.total))}</b> <span>·</span> <span>${tb.n} pengajuan</span></p></div></div>
  <div class="dn-cariw"><input type="search" id="dn-cari" class="dj-cari" placeholder="Cari kategori, pengaju, nominal, status, DO…" value="${e(X.cari)}" aria-label="Cari pengajuan">${cari ? `<small class="mr-sub"><span>${cocok.length}</span> <span>dari</span> <span>${X.daftar.length}</span></small>` : ""}</div>
  <div class="dn-w${c.hp ? "" : " dn-w2"}"><div class="dn-l">${daftar}</div>${sel ? `<aside class="dn-pn" aria-label="Detail pengajuan">${htmlPanel(sel, c)}</aside>` : ""}</div>
  ${c.lihatSaja ? "" : `<button type="button" class="mr-fab fab-d fab--job" data-dj="dn-baru" aria-label="Ajukan dana">${ikon("papan-plus", 24)}<span class="fab-teks">Ajukan dana</span></button>`}`;
}

/* ---------- lembar (HP) dan formulir baris ketuk ---------- */
function pasang(id, judul, isi, kelas = "", bar = "") {
  let d = $("#" + id); const baru = !d; if (!d) { d = document.createElement("div"); d.id = id; document.body.appendChild(d); }
  d.className = "dn-sheet " + kelas + (baru ? "" : " is-buka");
  d.innerHTML = `<div class="dn-sheet__scrim" data-dj="${id === "dn-sub" ? "dn-sub-ok" : "dn-tutup"}"></div><div class="dn-sheet__kotak" role="dialog" aria-modal="true" aria-label="${e(judul)}"><div class="dn-sheet__grip" aria-hidden="true"></div><div class="dn-sheet__h"><b>${e(judul)}</b><button type="button" class="mr-ikonbtn" data-dj="${id === "dn-sub" ? "dn-sub-ok" : "dn-tutup"}" aria-label="Tutup">${ikon("tutup", 18)}</button></div><div class="dn-sheet__isi" data-isi>${isi}</div>${bar}</div>`;
  if (baru) requestAnimationFrame(() => d.classList.add("is-buka"));
  document.body.classList.add("mr-kunci-scroll");
}
function tutupSemua() {
  ["dn-sub", "dn-sheet"].forEach((id) => { const d = $("#" + id); if (d) d.remove(); });
  X.sheet = ""; X.f = null; X.buka = ""; X.aksi = null;
  if (!$("#mr-layer.is-open")) document.body.classList.remove("mr-kunci-scroll");
}
const tutupSub = () => { const d = $("#dn-sub"); if (d) d.remove(); X.buka = ""; };
function isiPanel(c) { const p = X.daftar.find((x) => x.id === X.sel); if (!p) return tutupSemua(); pasang("dn-sheet", p.kategori, htmlPanel(p, c), "dn-sheet--panel"); }
function segarkan(c) { c.render(); if (X.sheet === "panel") isiPanel(c); else if (X.sheet === "form") isiForm(c); }

const BARIS = [["kat", "🏷️", "Kategori", () => true], ["untuk", "🎯", "Untuk", () => true], ["nominal", "💰", "Nominal", () => true], ["bayar", "🏦", "Dibayar ke", () => true], ["tgl", "📅", "Tanggal", () => true], ["nota", "📷", "Foto nota", (f) => f.jenis === "reimburse"], ["ket", "📝", "Keterangan", () => false]];
const formBaru = (c) => ({ jenis: "permintaan", kategori: "", katQ: "", katBaru: false, tipe: c.jobs.length ? "job" : "lain", jobId: "", jobLabel: "", plat: "", untuk: "", nominal: "", nama: "", bank: "", rek: "", tgl: hariIni(), ket: "", nota: [] });
function ringkas(k, f) {
  if (k === "kat") return f.kategori;
  if (k === "untuk") return f.tipe === "job" ? f.jobLabel : f.tipe === "armada" ? (f.plat ? "Armada " + f.plat : "") : f.untuk;
  if (k === "nominal") return D.angka(f.nominal) > 0 ? D.rupiah(D.angka(f.nominal)) : "";
  if (k === "bayar") return f.nama.trim() ? [f.nama.trim(), [f.bank, f.rek].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : "";
  if (k === "tgl") return tglId(f.tgl);
  if (k === "nota") return f.nota.length ? f.nota.map((x) => x.name).join(", ") : "";
  return f.ket.trim();
}
const kosongTeks = (k, f) => (k === "nota" && f.jenis === "permintaan" ? "Menyusul" : BARIS.find((b) => b[0] === k)[3](f) ? "Belum diisi" : "isi nanti");
function barisHtml(c, f, [k, ik, lab, wajib]) {
  const v = ringkas(k, f), buka = X.buka === k && !c.hp, w = wajib(f);
  return `<div class="dn-br${buka ? " is-buka" : ""}"><button type="button" class="dn-br__h" data-dj="dn-baris" data-v="${k}" aria-expanded="${buka}"><i aria-hidden="true">${ik}</i><span><small>${lab}${w ? " *" : ""}</small><b data-sum="${k}" class="${v ? "" : w ? "dn-kosong" : "dn-opsi"}">${e(v || kosongTeks(k, f))}</b></span><span class="dn-br__p" aria-hidden="true">›</span></button>${buka ? `<div class="dn-ed">${editor(c, f, k)}</div>` : ""}</div>`;
}
function katList(c, f) {
  const semua = D.kategoriDana(c.kel, X.daftar), l = D.saringKategori(semua, f.katQ), q = f.katQ.trim();
  return l.map((k) => `<button type="button" class="dn-chip${f.kategori === k ? " is-aktif" : ""}" data-dj="dn-kat" data-v="${e(k)}"><i aria-hidden="true">${D.ikonKategori(k)}</i> ${e(k)}</button>`).join("")
    + (q && !D.kategoriPersis(semua, q) ? `<button type="button" class="dn-chip dn-chip--baru" data-dj="dn-kat-baru">+ Usulkan “${e(q)}”</button>` : "");
}
const opsiSel = (l, v) => l.map(([val, t, lab]) => `<option value="${e(val)}" data-l="${e(lab || t)}"${val === v ? " selected" : ""}>${e(t)}</option>`).join("");
function editor(c, f, k) {
  const fld = (lab, isi) => `<label class="mr-f"><span>${lab}</span>${isi}</label>`;
  if (k === "kat") return `${fld("Kategori", `<input data-dn-f="katQ" value="${e(f.katQ)}" placeholder="Ketik kategori, mis. tol atau solar" autocomplete="off">`)}<div class="dn-chips" id="dn-kat-l">${katList(c, f)}</div>`;
  if (k === "untuk") {
    const jobs = c.jobs.slice(0, 80).map((j) => [j.id, [j.judul, j.customer].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(" · ")]), arm = c.armada.map((a) => [a.plat, `${a.plat} · ${a.jenisArmada || ""}`.replace(/ · $/, ""), a.plat]);
    const tabs = [["job", "Job", jobs.length], ["armada", "Armada", arm.length], ["lain", "Lainnya", true]].filter((t) => t[2]).map(([v, t]) => `<button type="button" class="dn-chip${f.tipe === v ? " is-aktif" : ""}" data-dj="dn-tipe" data-v="${v}">${t}</button>`).join("");
    const isi = f.tipe === "job" ? fld("Job", `<select data-dn-f="jobId"><option value="">Pilih job</option>${opsiSel(jobs, f.jobId)}</select>`) : f.tipe === "armada" ? fld("Plat armada", `<select data-dn-f="plat"><option value="">Pilih armada</option>${opsiSel(arm, f.plat)}</select>`) : fld("Untuk apa", `<input data-dn-f="untuk" value="${e(f.untuk)}" placeholder="mis. kantor, gudang, DO tertentu" maxlength="120" autocomplete="off">`);
    return `<div class="dn-chips" role="group" aria-label="Tertaut ke">${tabs}</div>${isi}`;
  }
  if (k === "nominal") return fld("Nominal (Rp)", `<input data-dn-f="nominal" inputmode="numeric" data-ribuan-live value="${e(f.nominal)}" placeholder="mis. 350.000" autocomplete="off">`);
  if (k === "bayar") {
    const ven = [...new Map(c.rekVendor.filter((r) => r.kelompokId === c.kelId).map((r) => [r.kunciVendor, r.vendor])).values()];
    return `${fld("Nama rekening", `<input data-dn-f="nama" list="dn-vend" value="${e(f.nama)}" placeholder="mis. Toko Ban Jaya" autocomplete="off"><datalist id="dn-vend">${ven.map((v) => `<option value="${e(v)}">`).join("")}</datalist>`)}<div class="dn-g2">${fld("Bank", `<input data-dn-f="bank" list="dn-bank" value="${e(f.bank)}" placeholder="mis. BCA" autocomplete="off"><datalist id="dn-bank">${BANK.map((b) => `<option value="${b}">`).join("")}</datalist>`)}${fld("No. rekening", `<input data-dn-f="rek" inputmode="numeric" value="${e(f.rek)}" placeholder="mis. 1234567890" autocomplete="off">`)}</div>`;
  }
  if (k === "tgl") return fld("Tanggal", `<input type="date" data-dn-f="tgl" value="${e(f.tgl)}" max="${hariIni()}">`);
  if (k === "nota") return `${fld("Foto nota atau bukti", `<input type="file" data-dn-f="nota" multiple accept="image/*,application/pdf">`)}<small class="mr-sub">${f.jenis === "reimburse" ? "Reimburse: nota wajib dilampirkan sekarang." : "Permintaan dana: nota boleh menyusul. Setelah diajukan, kirim lewat tombol Kirim nota atau catatan."}</small>${f.nota.length ? `<ul class="dn-berkas">${f.nota.map((x) => `<li>${e(x.name)}</li>`).join("")}</ul>` : ""}`;
  return fld("Keterangan", `<input data-dn-f="ket" value="${e(f.ket)}" maxlength="200" placeholder="mis. 8 buruh muat, ban pecah di tol" autocomplete="off">`);
}
const JENIS_SUB = { permintaan: "Sebelum kegiatan, nota menyusul", reimburse: "Sudah dibayar sendiri, nota wajib" };
function htmlForm(c) {
  const f = X.f;
  return `<p class="mr-sub">${pr(c) === "kepala" ? "Dibuat kepala kelompok: langsung disetujui." : "Kepala kelompok menyetujui. Pembayaran dikabarkan manual sampai halaman Finance dibangun."}</p>
  <div class="dn-jenis" role="group" aria-label="Jenis pengajuan">${Object.entries(D.JENIS).map(([k, t]) => `<button type="button" class="dn-jenis__b${f.jenis === k ? " is-aktif" : ""}" data-dj="dn-jenis" data-v="${k}"><b>${t}</b><small>${JENIS_SUB[k]}</small></button>`).join("")}</div>
  <div class="dn-baris">${BARIS.map((b) => barisHtml(c, f, b)).join("")}</div>`;
}
const barIsi = (f) => { const k = D.cekForm(f); return k.length ? `<span>Lengkapi:</span> ${k.map((x) => `<em>${x}</em>`).join(" ")}` : `<span class="dn-siap">Siap diajukan</span>`; };
const barHtml = (f) => `<div class="dn-bar"><span class="dn-bar__s" id="dn-bar-s">${barIsi(f)}</span><button type="button" class="mr-btn mr-btn--utama" id="dn-ok" data-dj="dn-kirim"${X.kirim ? " disabled" : ""}>Ajukan</button></div>`;
function isiForm(c) {
  if (!$("#dn-sheet")) return pasang("dn-sheet", "Ajukan dana", htmlForm(c), "dn-sheet--form", barHtml(X.f));
  $("#dn-sheet [data-isi]").innerHTML = htmlForm(c);
}
function bukaEditorHp(c, k) {
  const b = BARIS.find((x) => x[0] === k); X.buka = k;
  pasang("dn-sub", b[2], `<div class="dn-ed">${editor(c, X.f, k)}</div>`, "dn-sheet--sub", `<div class="dn-bar"><span></span><button type="button" class="mr-btn mr-btn--utama" data-dj="dn-sub-ok">Selesai</button></div>`);
  const i = $("#dn-sub [data-dn-f]:not([type=file]):not([type=date]):not(select)"); if (i) i.focus();
}
/** Ringkasan baris dan bilah bawah ikut berubah tanpa menggambar ulang editor (fokus ketikan terjaga). */
function segarkanRingkas() {
  const f = X.f; if (!f) return;
  document.querySelectorAll("#dn-sheet [data-sum]").forEach((el) => { const k = el.dataset.sum, v = ringkas(k, f), w = BARIS.find((b) => b[0] === k)[3](f); el.textContent = v || kosongTeks(k, f); el.className = v ? "" : w ? "dn-kosong" : "dn-opsi"; });
  const bar = $("#dn-bar-s"); if (bar) bar.innerHTML = barIsi(f);
}
function formBukaBaru(c, job) {
  if (c.lihatSaja || !c.kelId) return;
  tutupSemua(); X.c = c; X.f = formBaru(c);
  if (job) Object.assign(X.f, { tipe: "job", jobId: job.id, jobLabel: [job.judul, job.customer].filter(Boolean).join(" · ") }); // dari detail pengiriman: job terisi
  X.sheet = "form"; isiForm(c);
}
/** Dibuka dari detail/beranda Tracking (HOOK.ajukan). */
export const ajukanDariJob = (c, job) => formBukaBaru(c, job);
/** Isi bank dan no. rekening dari rekening vendor terdaftar bila nama cocok (dj_vendor_rek); hanya mengisi yang masih kosong. */
function isiDariVendor(c, f) {
  const r = c.rekVendor.find((x) => x.kelompokId === c.kelId && x.kunciVendor === normVendor(f.nama)); if (!r) return;
  if (!f.bank) f.bank = r.bank || ""; if (!f.rek) f.rek = r.noRekening || "";
  ["bank", "rek"].forEach((k) => { const i = $(`[data-dn-f="${k}"]`); if (i) i.value = f[k]; });
}
function ubahField(el) {
  const f = X.f, c = X.c; if (!f || !c) return; const k = el.dataset.dnF;
  if (k === "nota") f.nota = [...el.files].slice(0, 5);
  else if (k === "jobId") { f.jobId = el.value; f.jobLabel = f.jobId ? el.selectedOptions[0].dataset.l : ""; }
  else if (k === "plat") f.plat = el.value;
  else if (k === "katQ") { f.katQ = el.value; f.kategori = D.kategoriPersis(D.kategoriDana(c.kel, X.daftar), el.value) || ""; f.katBaru = false; const l = $("#dn-kat-l"); if (l) l.innerHTML = katList(c, f); }
  else f[k] = el.value;
  segarkanRingkas();
  if (k === "nota") { const ed = el.closest(".dn-ed"); if (ed) ed.innerHTML = editor(c, f, "nota"); }
}

/* ---------- aksi ---------- */
async function kirimForm(c) {
  const f = X.f; if (!f || X.kirim) return;
  const kurang = D.cekForm(f); if (kurang.length) { X.buka = KUNCI[kurang[0]]; if (c.hp) bukaEditorHp(c, X.buka); else isiForm(c); return; }
  X.kirim = true; const ok = $("#dn-ok"); if (ok) ok.disabled = true;
  const id = "dn" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kepala = pr(c) === "kepala";
  try {
    const nota = await unggah(c.kelId, c.u.uid, id, f.nota), prof = window.__ISL_PROFIL || {};
    const dok = D.dokumenBaru(f, { kelompokId: c.kelId, uid: c.u.uid, nama: c.u.nama, username: prof.username, kepala }, nota);
    await setDoc(doc(db, "dj_dana", id), { ...dok, dibuat: serverTimestamp(), diubah: serverTimestamp() });
    X.daftar.unshift({ id, ...dok, dibuat: Date.now() }); X.sel = id; X.kirim = false; tutupSemua(); c.render();
    toast(kepala ? "Disetujui otomatis (kepala kelompok)." : "Terkirim. Kepala kelompok diberi tahu.");
  } catch (err) { console.error(err); X.kirim = false; const b = $("#dn-ok"); if (b) b.disabled = false; toast("Belum terkirim: " + e(err.message || err), "bahaya"); }
}
async function tulis(c, p, ubah, pesan) {
  X.kirim = true; segarkan(c);
  try { await updateDoc(doc(db, "dj_dana", p.id), { ...ubah, diubah: serverTimestamp() }); Object.assign(p, ubah, { diubah: Date.now() }); X.aksi = null; toast(pesan); }
  catch (err) { console.error(err); toast("Belum tersimpan: " + e(err.message || err), "bahaya"); }
  X.kirim = false; segarkan(c);
}
/** Kategori usulan yang disetujui dimasukkan ke dj_kelompok.kategoriDana (daftar lengkap, supaya bawaan tidak hilang). Gagal tidak membatalkan persetujuan. */
async function simpanKategori(c) {
  const daftar = D.kategoriDana(c.kel, X.daftar).slice(0, 60);
  try { await updateDoc(doc(db, "dj_kelompok", c.kelId), { kategoriDana: daftar }); if (c.kel) c.kel.kategoriDana = daftar; }
  catch (err) { console.error(err); }
}
async function kirimAksi(c) {
  const p = X.daftar.find((x) => x.id === X.sel), jenis = X.aksi && X.aksi.jenis; if (!p || !jenis || X.kirim) return;
  const teks = ($("#dn-teks") || {}).value || "", files = ($("#dn-lamp") || {}).files || [], pelaku = { uid: c.u.uid, nama: c.u.nama };
  try {
    X.aksi.teks = teks;
    if (jenis === "tanya") return tulis(c, p, D.ubahTanya(p, teks, pelaku), "Pertanyaan terkirim. Pengaju diberi tahu.");
    if (jenis === "tolak") return tulis(c, p, D.ubahTolak(p, teks, pelaku), "Pengajuan ditolak. Pengaju diberi tahu.");
    if (!teks.trim() && !files.length) throw new Error("Tulis jawaban atau lampirkan nota.");
    X.aksi.teks = teks; X.kirim = true; segarkan(c); let lamp; try { lamp = await unggah(c.kelId, c.u.uid, p.id, files); } finally { X.kirim = false; }
    return tulis(c, p, D.ubahJawab(p, teks, lamp, pelaku), jenis === "jawab" ? "Jawaban terkirim. Kepala kelompok diberi tahu." : "Terkirim. Kepala kelompok diberi tahu.");
  } catch (err) { X.kirim = false; segarkan(c); toast(e(err.message || err), "bahaya"); }
}

/** Dipanggil dari klik delegasi daily-job.js; true bila aksi milik Dana. */
export async function klikDana(a, t, c) {
  if (!a.startsWith("dn-")) return false;
  X.c = c; const v = t.dataset.v;
  if (a === "dn-baru") formBukaBaru(c);
  else if (a === "dn-tutup") tutupSemua();
  else if (a === "dn-buka") { X.sel = t.dataset.id; X.aksi = null; if (c.hp) { X.sheet = "panel"; isiPanel(c); } else c.render(); }
  else if (a === "dn-jenis") { X.f.jenis = v; isiForm(c); segarkanRingkas(); }
  else if (a === "dn-baris") { if (c.hp) bukaEditorHp(c, v); else { X.buka = X.buka === v ? "" : v; isiForm(c); const i = $(`#dn-sheet .dn-ed [data-dn-f]:not([type=file]):not([type=date]):not(select)`); if (i) i.focus(); } }
  else if (a === "dn-sub-ok") { tutupSub(); isiForm(c); segarkanRingkas(); }
  else if (a === "dn-kat" || a === "dn-kat-baru") {
    const f = X.f; if (a === "dn-kat") { f.kategori = v; f.katQ = v; f.katBaru = false; } else { f.kategori = f.katQ.trim(); f.katBaru = true; }
    if (c.hp) tutupSub(); X.buka = ""; isiForm(c); segarkanRingkas();
  }
  else if (a === "dn-tipe") { const f = X.f; f.tipe = v; f.jobId = f.jobLabel = f.plat = f.untuk = ""; const ed = t.closest(".dn-ed"); if (ed) ed.innerHTML = editor(c, f, "untuk"); segarkanRingkas(); }
  else if (a === "dn-kirim") await kirimForm(c);
  else if (a === "dn-setuju") { const p = X.daftar.find((x) => x.id === X.sel); if (p && !c.lihatSaja) { await tulis(c, p, D.ubahSetuju(), "Disetujui. Pengaju diberi tahu."); if (p.status === "disetujui" && p.katBaru) await simpanKategori(c); } }
  else if (a === "dn-aksi") { const p = X.daftar.find((x) => x.id === X.sel); X.aksi = { id: p.id, jenis: v }; segarkan(c); const i = $("#dn-teks"); if (i) i.focus(); }
  else if (a === "dn-aksi-batal") { X.aksi = null; segarkan(c); }
  else if (a === "dn-aksi-ok") await kirimAksi(c);
  return true;
}

/* ---------- pendengar (sekali): ketikan formulir, pencarian, Esc ---------- */
const siap = () => window.__rute === "dailyjob";
const diKolom = (ev) => ev.target && ev.target.dataset && ev.target.dataset.dnF;
document.addEventListener("input", (ev) => {
  if (!siap()) return; const t = ev.target;
  if (diKolom(ev) && t.type !== "file" && t.tagName !== "SELECT") { ubahField(t); return; }
  if (t.id === "dn-cari" && X.c) { X.cari = t.value; const p = t.selectionStart; X.c.render(); const n = $("#dn-cari"); if (n) { n.focus(); n.setSelectionRange(p, p); } }
});
document.addEventListener("change", (ev) => {
  if (!siap() || !diKolom(ev)) return; const t = ev.target;
  if (t.type === "file" || t.tagName === "SELECT" || t.type === "date") ubahField(t);
  else if (t.dataset.dnF === "nama" && X.f && X.c) { isiDariVendor(X.c, X.f); segarkanRingkas(); }
});
document.addEventListener("keydown", (ev) => { if (siap() && ev.key === "Escape") { if ($("#dn-sub")) { tutupSub(); if (X.sheet === "form" && X.c) { isiForm(X.c); segarkanRingkas(); } } else if ($("#dn-sheet")) tutupSemua(); } });
addEventListener("hashchange", tutupSemua);
