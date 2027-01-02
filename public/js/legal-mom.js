// ===========================================================
// MOM (Minutes of Meeting) — editor 3 langkah (Siapkan, Rapat per agenda, Tinjau dan bagikan) + PDF bergaya format pemilik.
// Kesepakatan: docs/kesepakatan/mom-editor.md. Draf tersimpan otomatis; Final terkunci (revisi = versi baru dengan nomor sama).
// Nomor otomatis 007/MOM/ISL/XI/2026 per tahun (007/MOM/LPCL/... bila entitas LPCL, urutan terpisah). PDF memakai window.__islDok (kop tema-b).
// ===========================================================
import { e, $, $$, toast, konfirmasi, bukaLayer, tutupLayer } from "./ui.js";
import { ikon } from "./ikon.js";
import { doc, getDoc, setDoc, deleteDoc, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { unggahBlob } from "./app-store.js";

let E = null, C = null, saran = [], bawaan = null, tmSimpan = 0, tmJam = 0; // E: MOM dibuka; C: konteks legal.js; saran: nama peserta lama; bawaan: pilihan Bagian akun
const uid = () => "mm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const U = () => window.__ISL;
const hariIni = () => U().hariIni();
const jam = () => new Date().toTimeString().slice(0, 5);
const ROMAWI = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const JABATAN = { master: "Owner", admin: "Admin", sales: "Sales" };
const STATUS_TUGAS = [["baru", "Baru"], ["berjalan", "Berjalan"], ["selesai", "Selesai"]];
const LS = "isl_mom_draf_";
// Bagian dokumen yang bisa dinyalakan; bawaan MOM baru: semua mati (format lama pemilik)
const BAGIAN = [["pimpinan", "Pimpinan rapat"], ["jabatan", "Jabatan peserta"], ["tidakHadir", "Peserta tidak hadir + alasan"], ["waktu", "Waktu per pembahasan"], ["keputusan", "Keputusan per pembahasan"], ["tenggat", "Tenggat dan status tugas"], ["tindakLanjut", "Tindak lanjut rapat sebelumnya"], ["capaian", "Capaian target"], ["berikut", "Rapat berikutnya"], ["ttdLain", "TTD pimpinan dan pihak lain"], ["foto", "Dokumentasi foto"]];
const BAGIAN0 = Object.fromEntries(BAGIAN.map(([k]) => [k, false]));
const IK_MIK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const IK_ATUR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

/* Label dokumen: dua bahasa penuh (aturan Bahasa dokumen). Isian bebas pengguna tidak diterjemahkan. */
const LBL = {
  id: { judul: "Memorandum of Meeting", tgl: "Tanggal", wkt: "Waktu", tmp: "Tempat", acr: "Acara", pim: "Pimpinan", ntl: "Notulen", peserta: "Peserta Rapat", dari: "Dari", tl: "Tindak Lanjut Rapat Sebelumnya", tindakan: "Tindakan", hasil: "Hasil Meeting", no: "No", bahas: "Pembahasan", agd: "Agenda pembahasan", disk: "Hasil diskusi", kep: "Keputusan", tugas: "Tugas Capai Target", pic: "Penanggung jawab", target: "Target / tindakan", tenggat: "Tenggat", status: "Status", capaian: "Capaian Target", tercapai: "Tercapai", tidak: "Tidak Tercapai", berikut: "Rapat berikutnya", pimTtd: "Pimpinan rapat", tahu: "Mengetahui", setuju: "Disetujui", dok: "Dokumentasi", draf: "DRAF", hal: (i, n) => `Hal ${i}/${n}`, lanjut: "lanjutan", rev: "Rev.", st: { baru: "Belum", berjalan: "Berjalan", selesai: "Selesai" }, loc: "id-ID" },
  en: { judul: "Minutes of Meeting", tgl: "Date", wkt: "Time", tmp: "Venue", acr: "Event", pim: "Chair", ntl: "Minute taker", peserta: "Attendees", dari: "From", tl: "Previous Action Items", tindakan: "Action", hasil: "Meeting Results", no: "No", bahas: "Topic", agd: "Discussion agenda", disk: "Discussion results", kep: "Decision", tugas: "Action Items", pic: "Person in charge", target: "Target / action", tenggat: "Due date", status: "Status", capaian: "Target Achievement", tercapai: "Achieved", tidak: "Not Achieved", berikut: "Next meeting", pimTtd: "Chairperson", tahu: "Acknowledged by", setuju: "Approved by", dok: "Documentation", draf: "DRAFT", hal: (i, n) => `Page ${i}/${n}`, lanjut: "continued", rev: "Rev.", st: { baru: "Not started", berjalan: "In progress", selesai: "Done" }, loc: "en-GB" },
};
const tglPanjang = (s, L, hari = false) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString(L.loc, { ...(hari ? { weekday: "long" } : {}), day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "–");
const tglPendek = (s, L) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString(L.loc, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "–");
const tglMini = (s, L, hari = false) => (s ? new Date(s + "T00:00:00Z").toLocaleDateString(L.loc, { ...(hari ? { weekday: "short" } : {}), day: "numeric", month: "short", timeZone: "UTC" }) : "");
const titik = (s) => String(s || "").replace(":", ".");
const waktuTeks = (m) => [titik(m.mulai), titik(m.selesai)].filter(Boolean).join(" – ");
const tambahHari = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const adaIsi = (s) => String(s || "").trim() !== "";

/* ---------- model ---------- */
const topikBaru = () => ({ id: uid(), label: "Meeting", grup: "", judul: "", mulai: "", selesai: "", agenda: "", poin: [], keputusan: [] });
function baru() {
  const p = U(), peran = p.peran || "sales";
  return { id: uid(), status: "draf", versi: 1, bahasa: "id", judul: "", tanggal: hariIni(), mulai: "", selesai: "", tempat: "", customerId: "", customerNama: "", kontrakId: "", isl: [], lain: [], lainNama: "", pesertaInfo: {}, pimpinan: "", bagian: { ...BAGIAN0, ...(bawaan || {}) }, topik: [topikBaru()], tugas: [], tindakLanjut: [], tlAsal: "", rapatBerikut: { tanggal: "", jam: "", tempat: "" }, ttdLain: { nama: "", jabatan: "", entitas: "" }, tercapai: [], tidakTercapai: [], foto: [], penyetuju: { nama: "", jabatan: "" }, notulen: p.nama || "", notulenJabatan: JABATAN[peran] || "", ttd: "", nomor: "", pemilikUid: p.uid, pemilikNama: p.nama || p.email || "", pemilikEmail: p.email || "", _baru: true, _lk: "siapkan", _ag: 0 };
}
const salinan = (m) => JSON.parse(JSON.stringify(m));
// MOM lama tetap terbuka: lengkapi bidang baru dan tebak bagian yang dulu selalu tercetak
function normal(m) {
  ["tercapai", "tidakTercapai", "isl", "lain", "topik", "tugas", "foto", "tindakLanjut"].forEach((k) => { m[k] = m[k] || []; });
  m.penyetuju = m.penyetuju || { nama: "", jabatan: "" }; m.pesertaInfo = m.pesertaInfo || {}; m.pimpinan = m.pimpinan || "";
  m.rapatBerikut = m.rapatBerikut || { tanggal: "", jam: "", tempat: "" }; m.ttdLain = m.ttdLain || { nama: "", jabatan: "", entitas: "" };
  m.topik.forEach((t) => { t.id = t.id || uid(); t.poin = t.poin || []; t.keputusan = t.keputusan || []; t.grup = t.grup || ""; t.agenda = t.agenda || ""; });
  m.tugas.forEach((t) => { t.id = t.id || uid(); });
  if (!m.bagian) m.bagian = { ...BAGIAN0, waktu: m.topik.some((t) => t.mulai || t.selesai), tenggat: m.tugas.some((t) => t.tenggat), capaian: m.tercapai.length + m.tidakTercapai.length > 0, foto: m.foto.length > 0, ttdLain: !!(m.penyetuju && m.penyetuju.nama) };
  m.bagian = { ...BAGIAN0, ...m.bagian };
  if (!m.topik.length && m.status !== "final") m.topik.push(topikBaru());
  return m;
}
function dariSumber(src, { kosongkanIsi = true } = {}) { // salin untuk MOM baru: info dan peserta ikut, isi rapat kosong
  const n = baru();
  Object.assign(n, { bahasa: src.bahasa, judul: src.judul, tempat: src.tempat, customerId: src.customerId || "", customerNama: src.customerNama || "", kontrakId: src.kontrakId || "", isl: [...(src.isl || [])], lain: [...(src.lain || [])], lainNama: src.lainNama || "", pesertaInfo: salinan(src.pesertaInfo || {}), pimpinan: src.pimpinan || "", bagian: { ...BAGIAN0, ...(src.bagian || {}) }, penyetuju: { ...(src.penyetuju || {}) }, ttdLain: { ...(src.ttdLain || { nama: "", jabatan: "", entitas: "" }) } });
  if (!kosongkanIsi) Object.assign(n, { topik: salinan(src.topik || []), tugas: salinan(src.tugas || []) });
  return n;
}
const NAMA_ENT = { isl: "PT Indo Sukses Logistik", lpc: "PT Liani Prima Cahaya Logistik" };
const namaEnt = (m) => NAMA_ENT[m.entitas === "lpc" ? "lpc" : "isl"];
// Urutan terpisah per entitas: penghitung LPCL punya dokumen sendiri; ISL tetap memakai "mom-<tahun>"
const nomorMom = async (tanggal, ent = "isl") => {
  const [th, bl] = tanggal.split("-"), lpc = ent === "lpc", ref = doc(C.db, "lg_counters", (lpc ? "momlpc-" : "mom-") + th);
  const n = await runTransaction(C.db, async (tx) => { const s = await tx.get(ref); const v = (s.exists() ? s.data().nilai : 0) + 1; tx.set(ref, { nilai: v }); return v; });
  return `${String(n).padStart(3, "0")}/MOM/${lpc ? "LPCL" : "ISL"}/${ROMAWI[+bl]}/${th}`; // gaya 1 (pemilik, 2 Jan 2027); nomor lama tetap
};
const info = (m, n) => (m.pesertaInfo && m.pesertaInfo[n]) || {};
const semuaPeserta = (m) => [...(m.isl || []), ...(m.lain || [])];
const picDok = (m, n) => (!n ? "–" : (m.isl || []).includes(n) ? `${n} (ISL)` : (m.lain || []).includes(n) ? `${n} (${m.lainNama || "–"})` : n);
// Tugas dari MOM final terakhir dengan customer yang sama
function tlTerakhir() {
  const c = String(E.customerNama || "").trim().toLowerCase(); if (!c) return null;
  return C.S.mom.filter((m) => m.status === "final" && m.id !== E.id && String(m.customerNama || "").trim().toLowerCase() === c).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)))[0] || null;
}
function muatTL() {
  const s = tlTerakhir(); E.tlAsal = s ? s.nomor || "" : "";
  E.tindakLanjut = s ? (s.tugas || []).filter((t) => adaIsi(t.tugas)).map((t) => ({ pic: t.pic || "", tugas: t.tugas, tenggat: t.tenggat || "", status: t.status || "baru" })) : [];
  E._tlMuat = true;
}

/* ---------- PDF (format pemilik: tabel kepala oranye; bagian opsional mengikuti E.bagian) ---------- */
const sec = (judul) => `<div class="mm-sh">${e(judul)}</div>`;
// Tiap baris menjadi blok sendiri agar tabel terpecah rapi antar lembar; blok pertama membawa judul dan kepala tabel
function tabel(judul, lebar, kepala, baris, kls = "") {
  const cg = `<colgroup>${lebar.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>`;
  return baris.map((r, i) => `<div>${i === 0 && judul ? sec(judul) : ""}<table class="mm-t ${kls}${i ? " mm-t--l" : ""}">${cg}${i === 0 && kepala ? `<thead><tr>${kepala}</tr></thead>` : ""}<tbody><tr>${r}</tr></tbody></table></div>`);
}
function blokPdf(m) {
  const L = LBL[m.bahasa] || LBL.id, B = m.bagian || BAGIAN0, blok = [], ttdImg = m.ttd || (m.pemilikUid === U().uid ? window.__islDok.ttdSaya() : ""), cap = window.__islDok.cap ? window.__islDok.cap() : "";
  const rev = (m.versi || 1) > 1 ? ` · ${L.rev} ${m.versi}` : "";
  const lbl = (t) => `<td class="k">${e(t)}</td>`;
  const baris = [[lbl(L.tgl), `<td>${e(tglPanjang(m.tanggal, L, true))}</td>`, lbl(L.wkt), `<td>${e(waktuTeks(m) || "–")}</td>`], [lbl(L.tmp), `<td>${e(m.tempat || "–")}</td>`, lbl(L.acr), `<td>${e(m.judul || "–")}</td>`]];
  baris.push(B.pimpinan && m.pimpinan ? [lbl(L.pim), `<td>${e(m.pimpinan)}</td>`, lbl(L.ntl), `<td>${e(m.notulen || "–")}</td>`] : [lbl(L.ntl), `<td colspan="3">${e(m.notulen || "–")}</td>`]);
  blok.push(`<div class="mm-jd"><h1>${e(L.judul)}</h1><div class="no">No. ${e((m.nomor || "—") + rev)}</div></div>`);
  blok.push(`<table class="mm-t mm-info"><colgroup><col style="width:14%"><col style="width:36%"><col style="width:14%"><col style="width:36%"></colgroup><tbody>${baris.map((r) => `<tr>${r.join("")}</tr>`).join("")}</tbody></table>`);
  // Peserta: hanya yang hadir, kecuali "tidak hadir + alasan" nyala (dicoret + alasan)
  const nama = (n) => { const i = info(m, n), hadir = i.hadir !== false; if (!hadir && !B.tidakHadir) return null; const jb = B.jabatan && i.jabatan ? ` · ${e(i.jabatan)}` : ""; return hadir ? `${e(n)}${jb}` : `<s>${e(n)}</s> · ${e(i.alasan || "–")}`; };
  const kiri = (m.isl || []).map(nama).filter((x) => x !== null), kanan = (m.lain || []).map(nama).filter((x) => x !== null), nb = Math.max(kiri.length, kanan.length, 1);
  const sel = (arr, i) => (arr[i] ? `<td class="c">${i + 1}</td><td>${arr[i]}</td>` : `<td class="c"></td><td></td>`);
  blok.push(...tabel(L.peserta, [5, 45, 5, 45], `<th colspan="2">${e(L.dari)} ISL</th><th colspan="2">${e(L.dari)} ${e(m.lainNama || "–")}</th>`, Array.from({ length: nb }, (_, i) => sel(kiri, i) + sel(kanan, i)), "mm-pst"));
  const tl = (m.tindakLanjut || []).filter((t) => adaIsi(t.tugas));
  if (B.tindakLanjut && tl.length) blok.push(...tabel(L.tl, [6, 54, 22, 18], `<th>${e(L.no)}</th><th>${e(L.tindakan)}</th><th>PIC</th><th>${e(L.status)}</th>`, tl.map((t, i) => `<td class="c">${i + 1}</td><td>${e(t.tugas)}</td><td>${e(picDok(m, t.pic))}</td><td class="st st-${e(t.status)}">${e(L.st[t.status] || "")}</td>`)));
  // Hasil meeting: dipecah per grup (rangkaian pembahasan berlabel sama), nomor mulai 1 tiap grup
  const hasil = (t, i) => { const poin = (t.poin || []).filter(adaIsi), kp = B.keputusan ? (t.keputusan || []).filter(adaIsi) : []; return [`<td class="c">${i + 1}</td>`, B.waktu ? `<td>${e(waktuTeks(t))}</td>` : "", `<td><b>${e(t.judul || "–")}</b></td><td>${e(t.agenda || "")}</td>`, `<td>${poin.length ? `<ul>${poin.map((x) => `<li>${e(x)}</li>`).join("")}</ul>` : ""}${kp.map((x) => `<div class="kp"><b>${e(L.kep)}:</b> ${e(x)}</div>`).join("")}</td>`].join(""); };
  const lebarH = B.waktu ? [6, 13, 20, 20, 41] : [6, 24, 24, 46], kepH = `<th>${e(L.no)}</th>${B.waktu ? `<th>${e(L.wkt)}</th>` : ""}<th>${e(L.bahas)}</th><th>${e(L.agd)}</th><th>${e(L.disk)}</th>`;
  for (let i = 0; i < m.topik.length;) { const g = (m.topik[i].grup || "").trim(); let j = i; while (j < m.topik.length && (m.topik[j].grup || "").trim() === g) j++; blok.push(...tabel(g || L.hasil, lebarH, kepH, m.topik.slice(i, j).map((t, k) => hasil(t, k)))); i = j; }
  const tg = (m.tugas || []).filter((t) => adaIsi(t.tugas) || adaIsi(t.pic));
  if (tg.length) blok.push(...tabel(L.tugas, B.tenggat ? [6, 24, 40, 15, 15] : [6, 30, 64], `<th>${e(L.no)}</th><th>${e(L.pic)}</th><th>${e(L.target)}</th>${B.tenggat ? `<th>${e(L.tenggat)}</th><th>${e(L.status)}</th>` : ""}`, tg.map((t, i) => `<td class="c">${i + 1}</td><td>${e(picDok(m, t.pic))}</td><td>${e(t.tugas || "")}</td>${B.tenggat ? `<td class="c">${e(tglMini(t.tenggat, L))}</td><td class="st st-${e(t.status)}">${e(L.st[t.status] || "")}</td>` : ""}`)));
  if (B.capaian && (m.tercapai.length || m.tidakTercapai.length)) { const n = Math.max(m.tercapai.length, m.tidakTercapai.length); blok.push(...tabel(L.capaian, [6, 47, 47], `<th>${e(L.no)}</th><th>${e(L.tercapai)}</th><th>${e(L.tidak)}</th>`, Array.from({ length: n }, (_, i) => `<td class="c">${i + 1}</td><td>${e(m.tercapai[i] || "")}</td><td>${e(m.tidakTercapai[i] || "")}</td>`))); }
  const rb = m.rapatBerikut || {}, rbTeks = [rb.tanggal ? tglPanjang(rb.tanggal, L, true) : "", titik(rb.jam), rb.tempat].filter(Boolean).join(" · ");
  if (B.berikut && rbTeks) blok.push(`<div class="mm-bk"><b>${e(L.berikut)}:</b> ${e(rbTeks)}</div>`);
  // TTD di tengah kolom: TTD 100% di bawah, cap 30% di atas (aturan dokumen)
  const kol = (judul, pt, nm, jb, gbr) => `<div class="col"><div class="lbl"><b>${e(judul)}</b><br>${e(pt)}</div><div class="sg">${gbr || ""}</div><div class="rA">${e(nm || "")}</div><div class="rB">${e(jb || "")}</div></div>`;
  const gNotulen = (ttdImg ? `<img class="tt" src="${e(ttdImg)}" alt="">` : "") + (cap ? `<img class="cap" src="${e(cap)}" alt="">` : "");
  const tt = B.ttdLain ? [kol(L.pimTtd, namaEnt(m), m.pimpinan, info(m, m.pimpinan).jabatan), kol(L.ntl, namaEnt(m), m.notulen, m.notulenJabatan, gNotulen), kol(L.tahu, (m.ttdLain || {}).entitas || m.lainNama || "", (m.ttdLain || {}).nama, (m.ttdLain || {}).jabatan)]
    : [`<div></div>`, kol(L.ntl, namaEnt(m), m.notulen, m.notulenJabatan, gNotulen)];
  if (!B.ttdLain && m.penyetuju && m.penyetuju.nama) tt.splice(0, 1, kol(L.setuju, "", m.penyetuju.nama, m.penyetuju.jabatan));
  blok.push(`<div class="isl-ttd mm-ttd ${B.ttdLain ? "mm-ttd--3" : ""}">${tt.join("")}</div>`);
  const f = B.foto ? m.foto || [] : [];
  for (let i = 0; i < f.length; i += 2) blok.push(`<div>${i === 0 ? sec(L.dok) : ""}<div class="mm-ft">${f.slice(i, i + 2).map((x) => `<figure><img src="${e(x.url)}" crossorigin="anonymous" alt=""><figcaption>${e(x.ket || "")}</figcaption></figure>`).join("")}</div></div>`);
  return blok;
}
async function renderPdf(m) {
  if (!window.__islDok) throw new Error("Modul dokumen belum termuat. Muat ulang halaman.");
  m = normal(salinan(m)); // MOM lama dan daftar Firestore dilengkapi dulu
  const L = LBL[m.bahasa] || LBL.id, no = m.nomor || "—";
  return window.__islDok.render(blokPdf(m), { judul: `${L.judul} No. ${no}`, lanjut: L.lanjut, footer: `${namaEnt(m)} · ${L.judul} No. ${no}`, hal: L.hal, entitas: m.entitas === "lpc" ? "lpc" : "isl", watermark: m.status === "final" ? "" : L.draf });
}
const namaBerkas = (m) => `MOM_${(m.nomor || "Draf").replace(/\//g, "-")}_${(m.judul || "").replace(/[^\w]+/g, "_").slice(0, 30)}.pdf`;
async function pdfBlob(m) { const r = await renderPdf(m); try { const pdf = await window.__islDok.pdf(r.pages); return { blob: pdf.output("blob"), n: r.n }; } finally { r.host.remove(); } }
function simpanBerkas(blob, nama) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
export async function unduhMom(m) { toast("Membuat PDF…"); try { const { blob } = await pdfBlob(m); simpanBerkas(blob, namaBerkas(m)); toast("PDF diunduh."); } catch (err) { toast("PDF gagal dibuat. " + e(err.message || err), "bahaya"); } }
export async function bagikanMom(m) {
  try {
    const { blob } = await pdfBlob(m), f = new File([blob], namaBerkas(m), { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f], title: m.judul || "MOM", text: `${m.judul || "MOM"} (${m.nomor || "Draf"})` });
    simpanBerkas(blob, namaBerkas(m));
    window.open("https://wa.me/?text=" + encodeURIComponent(`${m.judul || "MOM"} (${m.nomor || ""}). PDF terlampir.`), "_blank", "noopener");
    toast("PDF diunduh. Lampirkan ke WhatsApp atau email.");
  } catch (err) { if (err && err.name !== "AbortError") toast("Gagal membagikan. " + e(err.message || err), "bahaya"); }
}
async function emailMom(m) {
  try { const { blob } = await pdfBlob(m); simpanBerkas(blob, namaBerkas(m)); } catch (err) { return toast("PDF gagal dibuat. " + e(err.message || err), "bahaya"); }
  const peserta = Object.entries(m.pesertaInfo || {}).map(([, v]) => v && v.email).filter(Boolean).join(",");
  location.href = `mailto:${peserta}?subject=${encodeURIComponent(`${m.judul || "MOM"} (${m.nomor || "Draf"})`)}&body=${encodeURIComponent("Terlampir notulen rapat (PDF). Mohon lampirkan berkas yang baru diunduh.")}`;
}
async function cetakMom(m) { try { const { blob } = await pdfBlob(m); window.open(URL.createObjectURL(blob), "_blank", "noopener"); } catch (err) { toast("PDF gagal dibuat. " + e(err.message || err), "bahaya"); } }
async function isiPratinjau(wd, m) {
  const r = await renderPdf(m), k = Math.max(0.3, Math.min(1, (wd.clientWidth - 4) / 794));
  wd.innerHTML = r.pages.map(() => `<div class="mm-pv__h" style="width:${Math.round(794 * k)}px;height:${Math.round(1123 * k)}px"><div style="width:794px;height:1123px;transform:scale(${k});transform-origin:0 0"></div></div>`).join("");
  $$(".mm-pv__h > div", wd).forEach((d, i) => d.appendChild(r.pages[i].cloneNode(true))); r.host.remove();
}
async function pratinjau(m) {
  const p = bukaLayer(`<div class="mr-panel__kepala"><h2>Pratinjau PDF</h2><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></div><div class="mr-panel__isi mm-pv"><p class="mr-sub">Menyusun halaman…</p></div>`, { lebar: "lebar" });
  try { await isiPratinjau($(".mm-pv", p), bersih()); } catch (err) { $(".mm-pv", p).innerHTML = `<p class="mr-sub">Pratinjau gagal. ${e(err.message || err)}</p>`; }
}

/* ---------- penyimpanan: simpan otomatis tiap perubahan (draf lokal + Firestore) ---------- */
const kosongSaring = (a) => (a || []).filter(adaIsi);
function bersih() { // salinan polos untuk simpan/pratinjau: tanpa kunci sementara (_...) dan baris kosong
  const d = {}; Object.keys(E).forEach((k) => { if (k[0] !== "_") d[k] = E[k]; });
  const s = salinan(d); s.topik.forEach((t) => { t.poin = kosongSaring(t.poin); t.keputusan = kosongSaring(t.keputusan); }); s.tindakLanjut = s.tindakLanjut || [];
  return s;
}
const data = () => ({ ...bersih(), diubah: serverTimestamp(), ...(E._baru ? { dibuat: serverTimestamp() } : {}) });
const ind = (t) => { E._ind = t; const x = $("#mm-ind"); if (x) x.textContent = t; };
async function simpanSaran() {
  const semua = [...new Set([...(E.isl || []), ...(E.lain || []), ...saran])].slice(0, 300);
  try { await setDoc(doc(C.db, "lg_peserta", U().uid), { nama: semua }, { merge: true }); saran = semua; } catch (_) { /* saran nama tidak wajib */ }
}
function ubah() { E._kotor = true; clearTimeout(tmSimpan); tmSimpan = setTimeout(simpanOtomatis, 900); }
async function simpanOtomatis() {
  clearTimeout(tmSimpan); if (!E || E._lihat || E.status === "final") return;
  try { localStorage.setItem(LS + E.id, JSON.stringify({ ...bersih(), _ts: Date.now() })); } catch (_) { /* penyimpanan lokal penuh: abaikan */ }
  if (!E.judul.trim() || !E.tanggal || navigator.onLine === false) return ind(E.judul.trim() ? "Tersimpan di perangkat" : "Belum disimpan: isi judul");
  const id = E.id, baruDoc = E._baru; ind("Menyimpan…");
  try { await setDoc(doc(C.db, "lg_mom", id), data(), { merge: true }); if (E && E.id === id) { if (baruDoc) delete E._baru; E._kotor = false; ind("Tersimpan " + jam().replace(":", ".")); simpanSaran(); } } catch (err) { console.error(err); ind("Gagal menyimpan"); toast("Gagal menyimpan: " + e(err.message || err), "bahaya"); }
}
window.addEventListener("online", () => { if (E && E._kotor && !E._lihat) simpanOtomatis(); });
async function simpan(final = false) {
  if (!E.judul.trim()) return toast("Isi judul atau acara rapat dulu.", "bahaya");
  if (!E.tanggal) return toast("Isi tanggal rapat.", "bahaya");
  const tb = $$("[data-mm-simpan]"); tb.forEach((b) => (b.disabled = true)); clearTimeout(tmSimpan);
  try {
    if (final && E._baru) { E.status = "draf"; await setDoc(doc(C.db, "lg_mom", E.id), data(), { merge: true }); delete E._baru; } // aturan server: dokumen baru harus berstatus draf dulu
    if (final) { if (!E.nomor) E.nomor = await nomorMom(E.tanggal, E.entitas); E.status = "final"; E.ttd = window.__islDok ? window.__islDok.ttdSaya() : ""; E.final = new Date().toISOString().slice(0, 10); if (!E.selesai) E.selesai = jam(); }
    await setDoc(doc(C.db, "lg_mom", E.id), data(), { merge: true }); delete E._baru; E._kotor = false; simpanSaran();
    try { localStorage.removeItem(LS + E.id); } catch (_) { /* abaikan */ }
    toast(final ? `MOM final: <b>${e(E.nomor)}</b>` : "Draf tersimpan.");
    if (final) { await C.kembali(true); buka(C.S.mom.find((x) => x.id === E.id) || E, C); } else { ind("Tersimpan " + jam().replace(":", ".")); tb.forEach((b) => (b.disabled = false)); }
  } catch (err) { console.error(err); if (final) E.status = "draf"; toast("Gagal menyimpan: " + e(err.message || err), "bahaya"); tb.forEach((b) => (b.disabled = false)); }
}

/* ---------- editor: tampilan ---------- */
const fld = (label, f, v, ex = "", kls = "") => `<label class="mr-f ${kls}"><span>${label}</span><input data-f="${f}" value="${e(v)}" ${ex}></label>`;
const sw = (k, l) => `<button type="button" class="mm-sw${E.bagian[k] ? " is-on" : ""}" role="switch" aria-checked="${!!E.bagian[k]}" data-mm-bg="${k}"><span>${l}</span><i></i></button>`;
const panelBagian = (tutup = false) => `<div class="mm-pn"><div class="mm-pn__h"><h3>Bagian dokumen</h3>${tutup ? `<button type="button" class="mr-btn" data-mm="sheet-x">Tutup</button>` : ""}</div><p class="mr-sub">Selalu tercetak: info rapat, peserta, hasil meeting, tugas, TTD notulen.</p><div class="mm-sws">${BAGIAN.map(([k, l]) => sw(k, l)).join("")}</div><div class="mm-pn__a"><button type="button" class="mr-btn" data-mm="bg-reset">Kembalikan bawaan</button><button type="button" class="mr-btn mr-btn--utama" data-mm="bg-simpan">Jadikan bawaan saya</button></div></div>`;
const tombolMik = () => (SR ? `<button type="button" class="mm-mik" data-mm="mik" aria-label="Dikte">${IK_MIK}</button>` : "");
// Daftar baris satu-kolom: Enter = baris baru. trail: baris kosong di akhir untuk poin berikutnya
function daftarBaris(path, arr, { ph, trail = false, mik = false, kls = "" }) {
  const n = trail ? arr.length + 1 : arr.length;
  return Array.from({ length: n }, (_, i) => { const akhir = trail && i === arr.length; return `<div class="mm-ls${akhir ? " mm-ls--ext" : ""} ${kls}"><textarea class="mm-ta" rows="1" data-ls="${path}" data-i="${i}" ${trail ? 'data-tr="1"' : ""} enterkeyhint="${akhir ? "done" : "next"}" placeholder="${akhir ? ph : ""}" aria-label="${ph}">${e(akhir ? "" : arr[i] || "")}</textarea>${akhir && mik ? tombolMik() : ""}${!akhir && !trail ? `<button type="button" class="mr-ikonbtn" data-mm-ls-del="${path}:${i}" aria-label="Hapus">${ikon("tutup", 14)}</button>` : ""}</div>`; }).join("");
}
function chipHadir(n, k) { const i = info(E, n), tdk = i.hadir === false; return `<button type="button" class="mm-cp${tdk ? " is-tdk" : " is-ada"}${E.pimpinan === n ? " is-pim" : ""}" data-mm-hadir="${e(n)}" aria-pressed="${!tdk}">${tdk ? "" : "✓ "}${e(n)}${E.bagian.pimpinan && E.pimpinan === n ? " · pimpinan" : n === E.notulen ? " · notulis" : ""}</button>`; }
const chipPeserta = () => semuaPeserta(E).length ? semuaPeserta(E).map(chipHadir).join("") : `<span class="mr-sub">Belum ada peserta.</span>`;

function barisPeserta(k, n) {
  const i = info(E, n), tdk = i.hadir === false;
  return `<div class="mm-ps"><div class="mm-ps__a"><button type="button" class="mm-hd${tdk ? "" : " is-ada"}" data-mm-hadir="${e(n)}" aria-pressed="${!tdk}" aria-label="Hadir">${tdk ? "" : ikon("cek", 16)}</button><b>${e(n)}</b><span class="mr-ruang"></span><button type="button" class="mr-ikonbtn" data-mm-hapus="${k}:${e(n)}" aria-label="Hapus ${e(n)}">${ikon("tutup", 14)}</button></div>
    ${E.bagian.jabatan ? `<input class="mm-in" data-pi="${e(n)}|jabatan" value="${e(i.jabatan || "")}" placeholder="Jabatan" maxlength="60" aria-label="Jabatan ${e(n)}">` : ""}${E.bagian.tidakHadir && tdk ? `<input class="mm-in" data-pi="${e(n)}|alasan" value="${e(i.alasan || "")}" placeholder="Alasan tidak hadir" maxlength="100" aria-label="Alasan ${e(n)}">` : ""}</div>`;
}
const kolomPeserta = (k, arr, judul, ekstra = "") => `<div class="mm-box"><h3>${judul}</h3>${ekstra}${arr.map((n) => barisPeserta(k, n)).join("")}<input class="mm-in" data-mm-add="${k}" list="mm-saran" placeholder="Tambah nama, tekan Enter" enterkeyhint="done" aria-label="Tambah peserta"></div>`;

function viewSiapkan() {
  const customers = ((window.__ISL_DATA && window.__ISL_DATA.customers) || []).map((c) => c.nama).filter(Boolean), kontrak = C.S.staf ? C.S.kontrak.filter((k) => k.jenis !== "perusahaan") : [];
  const sudah = new Set(semuaPeserta(E)), sar = saran.filter((n) => !sudah.has(n)).slice(0, 6);
  return `<div class="mm-box"><h3>Info rapat</h3><div class="mr-form">
    ${E._baru && C.S.mom.length ? `<div class="mr-f mr-f--lebar"><button type="button" class="mr-btn mr-btn--kecil" data-mm="salin-lama">${ikon("salin", 14)} Salin dari MOM lama</button></div>` : ""}
    ${fld("Judul / acara", "judul", E.judul, 'maxlength="150" enterkeyhint="next"', "mr-f--lebar")}
    <label class="mr-f"><span>Tanggal</span><input type="date" data-f="tanggal" value="${e(E.tanggal)}"></label>
    ${fld("Tempat", "tempat", E.tempat, 'maxlength="150" enterkeyhint="next"')}
    <label class="mr-f"><span>Customer terkait <small>opsional</small></span><input data-f="customerNama" list="mm-cust" value="${e(E.customerNama)}" maxlength="120" enterkeyhint="next"><datalist id="mm-cust">${customers.map((n) => `<option value="${e(n)}">`).join("")}</datalist></label>
    ${kontrak.length ? `<label class="mr-f"><span>Kontrak terkait <small>opsional</small></span><select data-f="kontrakId"><option value="">Tanpa kontrak</option>${kontrak.map((k) => `<option value="${e(k.id)}"${E.kontrakId === k.id ? " selected" : ""}>${e(k.pihak)}${k.nomor ? " · " + e(k.nomor) : ""}</option>`).join("")}</select></label>` : ""}
    <div class="mr-f"><span>Bahasa dokumen</span><div class="mr-seg mr-seg--kecil">${[["id", "Indonesia"], ["en", "English"]].map(([v, l]) => `<button type="button" class="mr-seg__btn${E.bahasa === v ? " is-aktif" : ""}" data-mm-bhs="${v}">${l}</button>`).join("")}</div></div></div></div>
  <div class="mm-dua-k">${kolomPeserta("isl", E.isl, "Peserta ISL")}${kolomPeserta("lain", E.lain, "Peserta pihak lain", `<input class="mm-in" data-f="lainNama" value="${e(E.lainNama)}" placeholder="Nama pihak, mis. NSI" maxlength="60" aria-label="Nama pihak lain">`)}</div>
  ${sar.length ? `<div class="mm-sar"><small>Saran dari MOM sebelumnya</small>${sar.map((n) => `<button type="button" class="mm-cp" data-mm-sar="${e(n)}">+ ${e(n)}</button>`).join("")}</div>` : ""}
  ${E.bagian.pimpinan ? `<div class="mm-box"><h3>Pimpinan rapat</h3><div class="mm-cps">${semuaPeserta(E).map((n) => `<button type="button" class="mm-cp${E.pimpinan === n ? " is-ada" : ""}" data-mm-pim="${e(n)}" aria-pressed="${E.pimpinan === n}">${e(n)}</button>`).join("") || `<span class="mr-sub">Tambah peserta dulu.</span>`}</div></div>` : ""}
  <div class="mm-box"><h3>Agenda pembahasan</h3>${E.topik.map((t, i) => `<div class="mm-ag"><b>${i + 1}.</b><input data-f="topik.${i}.judul" value="${e(t.judul)}" placeholder="Judul pembahasan" maxlength="150" enterkeyhint="next" aria-label="Pembahasan ${i + 1}"><button type="button" class="mr-ikonbtn" data-mm-geser="topik:${i}:-1" aria-label="Naik" ${i === 0 ? "disabled" : ""}>${ikon("turun", 16).replace("<svg", '<svg style="transform:rotate(180deg)"')}</button><button type="button" class="mr-ikonbtn" data-mm-geser="topik:${i}:1" aria-label="Turun" ${i === E.topik.length - 1 ? "disabled" : ""}>${ikon("turun", 16)}</button><button type="button" class="mr-ikonbtn" data-mm-del="topik:${i}" aria-label="Hapus pembahasan" ${E.topik.length < 2 ? "disabled" : ""}>${ikon("tong", 16)}</button></div>`).join("")}<button type="button" class="mr-btn mm-tambah" data-mm="agenda+">${ikon("plus", 16)} Tambah agenda</button></div>
  ${E._baru ? "" : `<button type="button" class="mr-btn mr-btn--bahaya mm-hapus" data-mm="hapus">${ikon("tong", 16)} Hapus draf</button>`}
  <datalist id="mm-saran">${saran.map((n) => `<option value="${e(n)}">`).join("")}</datalist>`;
}
function kartuTugas(t) {
  const L = LBL.id, B = E.bagian, buka = E._tg === t.id, nama = semuaPeserta(E);
  const ring = `<button type="button" class="mm-tg__r" data-mm-tg="${t.id}">${t.pic ? `<span class="mm-pic">${e(t.pic.split(" ")[0])}</span>` : ""}<span class="mm-tg__t"><b>${e(t.tugas || "Tugas baru")}</b><small>${[t.tenggat ? tglMini(t.tenggat, L, true) : "", B.tenggat ? L.st[t.status] : ""].filter(Boolean).join(" · ")}</small></span></button>`;
  if (!buka) return `<div class="mm-tg">${ring}</div>`;
  const q = (v, l) => `<button type="button" class="mm-cp${t.tenggat === v ? " is-ada" : ""}" data-mm-tgd="${t.id}|${v}">${l}</button>`, h = hariIni(), jum = tambahHari(h, ((5 - new Date(h + "T00:00:00Z").getUTCDay() + 7) % 7) || 7);
  return `<div class="mm-tg is-buka">${ring}<div class="mm-tg__f"><label class="mr-f"><span>Tugas</span><input data-tg="${t.id}|tugas" value="${e(t.tugas)}" maxlength="250" enterkeyhint="done"></label>
    <div class="mr-f"><span>Penanggung jawab</span><div class="mm-cps">${nama.map((n) => `<button type="button" class="mm-cp${t.pic === n ? " is-ada" : ""}" data-mm-tgp="${t.id}|${e(n)}">${e(n)}</button>`).join("")}</div><input class="mm-in" data-tg="${t.id}|pic" value="${e(t.pic)}" placeholder="Atau ketik nama" maxlength="80" list="mm-saran"></div>
    ${B.tenggat ? `<div class="mr-f"><span>Tenggat</span><div class="mm-cps">${q(h, "Hari ini")}${q(tambahHari(h, 1), "Besok")}${q(jum, "Jumat")}${q(tambahHari(h, 7), "Minggu depan")}</div><input class="mm-in" type="date" data-tg="${t.id}|tenggat" value="${e(t.tenggat)}" aria-label="Pilih tanggal"></div>
    <div class="mr-f"><span>Status</span><div class="mm-cps">${STATUS_TUGAS.map(([v, l]) => `<button type="button" class="mm-cp${t.status === v ? " is-ada" : ""}" data-mm-tgs="${t.id}|${v}">${l}</button>`).join("")}</div></div>` : ""}
    <div class="mm-tg__a"><button type="button" class="mr-btn mr-btn--bahaya" data-mm-tgx="${t.id}">${ikon("tong", 16)} Hapus</button><button type="button" class="mr-btn mr-btn--utama" data-mm-tg="${t.id}">Selesai</button></div></div></div>`;
}
function kartuAgenda(t, i) {
  const B = E.bagian, tugas = E.tugas.filter((x) => x.ag === t.id), foto = E.foto.filter((x) => x.ag === t.id);
  const grup = [...new Set(E.topik.map((x) => (x.grup || "").trim()).filter(Boolean))];
  return `<section class="mm-kartu"><div class="mm-kh"><b>${i + 1}.</b><input class="mm-judul" data-f="topik.${i}.judul" value="${e(t.judul)}" placeholder="Judul pembahasan" maxlength="150" enterkeyhint="next" aria-label="Pembahasan"><button type="button" class="mm-wkt" data-mm="waktu" aria-label="Ubah waktu">${e(titik(t.mulai) || "--.--")}–${e(titik(t.selesai))}</button></div>
    ${E._wk ? `<div class="mm-dua"><label class="mr-f"><span>Mulai</span><input type="time" data-f="topik.${i}.mulai" value="${e(t.mulai || "")}"></label><label class="mr-f"><span>Selesai</span><input type="time" data-f="topik.${i}.selesai" value="${e(t.selesai || "")}"></label></div>` : ""}
    <label class="mr-f"><span class="mm-lb">Agenda pembahasan</span><input data-f="topik.${i}.agenda" value="${e(t.agenda || "")}" maxlength="200" enterkeyhint="next"></label>
    <div class="mr-f"><span class="mm-lb">Hasil diskusi</span>${daftarBaris(`topik.${i}.poin`, t.poin, { ph: "Tambah poin…", trail: true, mik: true })}</div>
    ${B.keputusan && (t.keputusan.length || E._kp === t.id) ? `<div class="mr-f"><span class="mm-lb">Keputusan</span>${daftarBaris(`topik.${i}.keputusan`, t.keputusan, { ph: "Keputusan", kls: "mm-ls--kp" })}</div>` : ""}
    ${tugas.length ? `<div class="mr-f"><span class="mm-lb">Tugas</span>${tugas.map(kartuTugas).join("")}</div>` : ""}
    <div class="mm-aksi">${B.keputusan ? `<button type="button" class="mr-btn" data-mm="kp+">+ Keputusan</button>` : ""}<button type="button" class="mr-btn" data-mm="tugas+">+ Tugas</button><label class="mr-btn mm-kam" aria-label="Foto kamera">${ikon("foto", 16)}<input type="file" accept="image/*" capture="environment" hidden data-mm-file="${t.id}"></label></div>
    ${foto.length ? `<div class="mm-ft2">${foto.map((f) => `<img src="${e(f.url)}" alt="">`).join("")}</div>` : ""}
    <details class="mm-grp"><summary>Grup di dokumen${(t.grup || "").trim() ? `: ${e(t.grup)}` : ""}</summary><input data-f="topik.${i}.grup" value="${e(t.grup || "")}" list="mm-grup" placeholder="Judul tabel, mis. Hasil Visit (kosong = Hasil Meeting)" maxlength="60" aria-label="Grup"><datalist id="mm-grup">${grup.map((g) => `<option value="${e(g)}">`).join("")}</datalist></details></section>`;
}
function viewRapat() {
  const i = Math.min(E._ag || 0, E.topik.length - 1), ada = E.topik.length;
  const kiri = `<aside class="mm-kiri"><h4>Agenda</h4>${E.topik.map((t, k) => `<button type="button" class="mm-agi${k === i ? " is-aktif" : ""}" data-mm-ag="${k}"><span class="mm-agi__s">${t.selesai ? "✓" : k === i ? "●" : "○"}</span><span><b>${k + 1}. <span${t.judul ? " data-no-i18n" : ""}>${e(t.judul || "Tanpa judul")}</span></b><small>${t.selesai ? `${e(titik(t.mulai))}–${e(titik(t.selesai))}` : k === i ? "berjalan" : ""}</small></span></button>`).join("")}<button type="button" class="mr-btn" data-mm="agenda+">+ Agenda</button><h4>Peserta</h4><div class="mm-cps">${chipPeserta()}</div></aside>`;
  const bar = `<div class="mm-bb"><button type="button" class="mr-btn" data-mm="prev">${i ? `‹ Agenda ${i}` : "‹ Siapkan"}</button><button type="button" class="mr-btn mr-btn--utama" data-mm="next">${i + 1 < ada ? `Agenda ${i + 2} ›` : "Agenda baru ›"}</button><button type="button" class="mr-btn mm-bb__selesai" data-mm="selesai">Selesai</button></div>`;
  return `<div class="mm-rapat">${kiri}<div class="mm-tengah"><details class="mm-ds"><summary>Peserta (${semuaPeserta(E).length})</summary><div class="mm-cps">${chipPeserta()}</div></details>${kartuAgenda(E.topik[i], i)}${bar}</div><aside class="mm-kanan">${panelBagian()}</aside></div><datalist id="mm-saran">${saran.map((n) => `<option value="${e(n)}">`).join("")}</datalist>`;
}
function cekLengkap() {
  const B = E.bagian, r = [];
  r.push([!!E.judul.trim() && !!E.tanggal, "Judul dan tanggal terisi", "Isi judul dan tanggal rapat"]);
  r.push([semuaPeserta(E).length > 0, "Peserta tercatat", "Belum ada peserta"]);
  r.push([E.topik.some((t) => (t.poin || []).some(adaIsi)), "Hasil diskusi tercatat", "Belum ada hasil diskusi"]);
  if (B.pimpinan) r.push([!!E.pimpinan, "Pimpinan rapat dipilih", "Pimpinan rapat belum dipilih"]);
  const tgs = E.tugas.filter((t) => adaIsi(t.tugas));
  r.push([tgs.every((t) => adaIsi(t.pic)), "Semua tugas punya penanggung jawab", "Ada tugas tanpa penanggung jawab"]);
  if (B.tenggat) r.push([tgs.every((t) => t.tenggat), "Semua tugas punya tenggat", "Ada tugas tanpa tenggat"]);
  r.push([!!(E.ttd || (window.__islDok && window.__islDok.ttdSaya())), "Tanda tangan notulen tersedia", "Tanda tangan belum diunggah di Pengaturan"]);
  return r;
}
function viewTinjau() {
  const B = E.bagian, kunci = !!E._lihat, tl = E.tindakLanjut || [];
  const cek = cekLengkap();
  if (kunci) return `<div class="mm-box"><div class="mm-lihat__n"><b>${e(E.nomor)}</b><span class="lg-badge lg-badge--ok">Final</span></div><p class="mr-sub">MOM final terkunci. Untuk mengubah isi, buat revisi (versi baru dengan nomor yang sama).</p></div>${bagikanBox()}<div class="mm-pv" id="mm-pv-inline"><p class="mr-sub">Menyusun pratinjau…</p></div>`;
  return `<div class="mm-box"><h3>Cek kelengkapan</h3><ul class="mm-cek">${cek.map(([ok, y, n]) => `<li class="${ok ? "ok" : "wn"}"><i>${ok ? ikon("cek", 14) : ikon("peringatan", 14)}</i>${ok ? y : n}</li>`).join("")}</ul></div>
  <div class="mm-box"><h3>Notulen</h3><div class="mr-form">${fld("Notulen", "notulen", E.notulen, 'maxlength="80"')}${fld("Jabatan notulen", "notulenJabatan", E.notulenJabatan, 'maxlength="60"')}</div></div>
  ${B.tindakLanjut ? `<div class="mm-box"><h3>Tindak lanjut rapat sebelumnya</h3>${tl.length ? `<p class="mr-sub">Dari MOM ${e(E.tlAsal || "terakhir")}. Perbarui statusnya.</p>${tl.map((t, i) => `<div class="mm-tl"><span>${e(t.tugas)}<small>${e(t.pic || "–")}</small></span><div class="mm-cps">${STATUS_TUGAS.map(([v, l]) => `<button type="button" class="mm-cp${t.status === v ? " is-ada" : ""}" data-mm-tls="${i}|${v}">${l}</button>`).join("")}</div></div>`).join("")}` : `<p class="mr-sub">${E.customerNama ? "Belum ada MOM final sebelumnya dengan customer ini." : "Isi customer terkait di langkah Siapkan agar tugas rapat sebelumnya muncul."}</p>`}</div>` : ""}
  ${B.capaian ? `<div class="mm-box"><h3>Capaian target</h3><div class="mr-form"><label class="mr-f"><span>Tercapai <small>satu baris = satu butir</small></span><textarea data-f="tercapai" data-arr rows="3">${e(E.tercapai.join("\n"))}</textarea></label><label class="mr-f"><span>Tidak tercapai</span><textarea data-f="tidakTercapai" data-arr rows="3">${e(E.tidakTercapai.join("\n"))}</textarea></label></div></div>` : ""}
  ${B.berikut ? `<div class="mm-box"><h3>Rapat berikutnya</h3><div class="mr-form"><label class="mr-f"><span>Tanggal</span><input type="date" data-f="rapatBerikut.tanggal" value="${e(E.rapatBerikut.tanggal)}"></label><label class="mr-f"><span>Jam</span><input type="time" data-f="rapatBerikut.jam" value="${e(E.rapatBerikut.jam)}"></label>${fld("Tempat", "rapatBerikut.tempat", E.rapatBerikut.tempat, 'maxlength="100"', "mr-f--lebar")}</div></div>` : ""}
  ${B.ttdLain ? `<div class="mm-box"><h3>Mengetahui</h3><div class="mr-form">${fld("Nama", "ttdLain.nama", E.ttdLain.nama, 'maxlength="80"')}${fld("Jabatan", "ttdLain.jabatan", E.ttdLain.jabatan, 'maxlength="60"')}${fld("Perusahaan", "ttdLain.entitas", E.ttdLain.entitas, `maxlength="80" placeholder="${e(E.lainNama)}"`, "mr-f--lebar")}</div></div>` : ""}
  <div class="mm-box"><h3>Foto dokumentasi${B.foto ? "" : ' <small>belum dicetak, nyalakan di Bagian</small>'}</h3><div class="mm-foto">${E.foto.map((f, i) => `<figure><img src="${e(f.url)}" alt=""><input data-f="foto.${i}.ket" value="${e(f.ket || "")}" placeholder="Keterangan foto" maxlength="120" aria-label="Keterangan foto"><button type="button" class="mr-ikonbtn" data-mm-del="foto:${i}" aria-label="Hapus foto">${ikon("tong", 16)}</button></figure>`).join("")}</div><label class="mr-btn mm-tambah">${ikon("foto", 16)} Unggah foto<input type="file" accept="image/*" multiple hidden data-mm-file=""></label></div>
  ${bagikanBox()}`;
}
const bagikanBox = () => `<div class="mm-box"><h3>Pratinjau dan bagikan</h3><div class="mm-bagi"><button type="button" class="mr-btn" data-mm="pratinjau">Pratinjau PDF</button><button type="button" class="mr-btn" data-mm="bagikan">WhatsApp</button><button type="button" class="mr-btn" data-mm="email">Email</button><button type="button" class="mr-btn" data-mm="unduh">${ikon("download", 16)} Unduh PDF</button><button type="button" class="mr-btn" data-mm="cetak">Cetak</button></div></div>`;

export function tampilEditor() {
  const kunci = !!E._lihat, lk = kunci ? "tinjau" : E._lk, i = Math.min(E._ag || 0, E.topik.length - 1);
  const LANGKAH = [["siapkan", "Siapkan"], ["rapat", "Rapat"], ["tinjau", "Bagikan"]], urut = LANGKAH.findIndex(([k]) => k === lk);
  const sub = kunci ? "Lihat dan unduh PDF." : lk === "rapat" ? `Agenda ${i + 1}/${E.topik.length}${E.tempat ? " · " + E.tempat : ""}` : lk === "siapkan" ? "Langkah 1 dari 3" : "Langkah 3 dari 3";
  const timer = lk === "rapat" && E.mulai && !E.selesai ? `<span class="mm-timer" data-mm-timer><i></i><span>00:00</span></span>` : "";
  const kepala = `<header class="mm-hd2"><button type="button" class="mm-kmb" data-mm="kembali" aria-label="Kembali">${ikon("kembali", 18)}</button><div class="mm-hd2__t"><h2>${e(E.judul || (E._baru ? "MOM baru" : "MOM"))}</h2><p><span>${e(sub)}</span>${kunci ? "" : `${E._ind ? " · " : ""}<span id="mm-ind" class="mm-ind">${e(E._ind || "")}</span>`}</p></div>${kunci ? `<button type="button" class="mr-btn" data-mm="salin">Salin sebagai MOM baru</button><button type="button" class="mr-btn" data-mm="revisi">Revisi</button>` : `<button type="button" class="mm-bgbtn" data-mm="bagian">${IK_ATUR} Bagian</button>${timer}${lk === "rapat" ? `<button type="button" class="mr-btn mr-btn--utama mm-hd2__selesai" data-mm="selesai">Selesai rapat</button>` : ""}`}</header>`;
  const tab = kunci ? "" : `<nav class="mm-lk" aria-label="Langkah">${LANGKAH.map(([k, l], n) => `<button type="button" class="${k === lk ? "is-aktif" : n < urut ? "is-lalu" : ""}" data-mm-lk="${k}">${l}${n < urut ? " ✓" : ""}</button>`).join("")}</nav>`;
  const isi = lk === "siapkan" ? viewSiapkan() : lk === "rapat" ? viewRapat() : viewTinjau();
  const bar = lk === "siapkan" ? `<div class="mm-bb mm-bb--1"><button type="button" class="mr-btn mr-btn--utama" data-mm="mulai-rapat">Mulai rapat ›</button></div>` : lk === "tinjau" && !kunci ? `<div class="mm-bb"><button type="button" class="mr-btn" data-mm="ke-rapat">‹ Rapat</button><button type="button" class="mr-btn mr-btn--utama" data-mm="final" data-mm-simpan>Finalkan</button></div>` : "";
  const sheet = E._sh ? `<div class="mm-sheet" data-mm="sheet-x"><div class="mm-sheet__k" role="dialog" aria-modal="true"><div class="mm-sheet__g" data-mm-grip><i></i></div>${panelBagian(true)}</div></div>` : "";
  return `<div class="mm mm--${lk}${kunci ? " mm--kunci" : ""}">${kepala}${tab}<div class="mm-isi">${isi}</div>${bar}${sheet}</div>`;
}

/* ---------- editor: perilaku ---------- */
function ulang(fk) {
  const y = window.scrollY; C.segar(); window.scrollTo(0, y);
  const r = $("#lg-root"); if (!r) return;
  if (fk) { const n = $(fk, r); if (n) { n.focus(); if (n.setSelectionRange && n.value != null && n.type !== "date" && n.type !== "time") { const l = n.value.length; try { n.setSelectionRange(l, l); } catch (_) { /* tipe tanpa seleksi */ } } } }
}
const ambil = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), E);
function setPath(path, v) { const k = path.split("."), akhir = k.pop(), o = k.reduce((x, y) => x[y], E); o[akhir] = v; ubah(); }
const tumbuh = (t) => { t.style.height = "auto"; if (t.scrollHeight) t.style.height = t.scrollHeight + 2 + "px"; };
const cariTugas = (id) => E.tugas.find((x) => x.id === id);
function pindahLangkah(lk) { E._lk = lk; E._sh = false; E._wk = false; window.scrollTo(0, 0); ulang(); }
function mulaiRapat() { if (!E.mulai) E.mulai = jam(); const t = E.topik[E._ag || 0]; if (t && !t.mulai) t.mulai = E.mulai; ubah(); pindahLangkah("rapat"); }
function agendaBerikut() {
  const n = jam(), i = E._ag || 0, t = E.topik[i]; t.selesai = n;
  if (i + 1 >= E.topik.length) E.topik.push(topikBaru());
  const nx = E.topik[i + 1]; if (!nx.mulai) nx.mulai = n; E._ag = i + 1; E._wk = false; ubah(); window.scrollTo(0, 0); ulang();
}
async function selesaiRapat() { const n = jam(), t = E.topik[E._ag || 0]; if (t && !t.selesai) t.selesai = n; E.selesai = n; ubah(); pindahLangkah("tinjau"); }
function tambahNama(inp) {
  const k = inp.dataset.mmAdd, v = inp.value.replace(/,/g, "").trim(); inp.value = ""; if (!v) return;
  if (!E[k].includes(v)) { E[k].push(v); ubah(); } ulang(`[data-mm-add="${k}"]`);
}
async function kompres(f, maks = 1600) { // foto HP besar: kecilkan sebelum unggah
  try { const b = await createImageBitmap(f), k = Math.min(1, maks / Math.max(b.width, b.height)), cv = document.createElement("canvas"); cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); cv.getContext("2d").drawImage(b, 0, 0, cv.width, cv.height); const bl = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82)); return bl || f; } catch (_) { return f; }
}
async function unggahFoto(inp) {
  const fs = [...inp.files], ag = inp.dataset.mmFile || ""; if (!fs.length) return; toast("Mengunggah foto…");
  for (const f of fs) { try { const bl = await kompres(f), path = `mom/${U().uid}/${E.id}/${Date.now()}_${f.name.replace(/[^\w.\-]+/g, "_").replace(/\.\w+$/, "")}.jpg`; E.foto.push({ url: await unggahBlob(path, bl, bl.type || f.type), path, ket: "", ag }); ubah(); } catch (err) { toast(`Foto ${e(f.name)} gagal: ${e(err.message || err)}`, "bahaya"); } }
  if (!E.bagian.foto) toast("Foto tersimpan. Nyalakan Dokumentasi foto di Bagian agar tercetak.");
  ulang();
}
function dikte(btn) {
  if (!SR) return; const ta = $("textarea", btn.closest(".mm-ls")), rec = new SR(); rec.lang = E.bahasa === "en" ? "en-US" : "id-ID"; rec.interimResults = false; btn.classList.add("is-rekam");
  rec.onresult = (ev) => { const x = [...ev.results].map((r) => r[0].transcript).join(" ").trim(); ta.value = (ta.value + " " + x).trim(); ta.dispatchEvent(new Event("input", { bubbles: true })); tumbuh(ta); };
  rec.onend = () => btn.classList.remove("is-rekam"); rec.onerror = (ev) => { btn.classList.remove("is-rekam"); toast(/not-allowed/.test(ev.error) ? "Mikrofon belum diizinkan. Izinkan di pengaturan peramban, lalu coba lagi." : "Dikte tidak berhasil. Coba lagi atau ketik.", "bahaya"); };
  try { rec.start(); } catch (_) { btn.classList.remove("is-rekam"); }
}
function pilihLama() {
  const p = bukaLayer(`<div class="mr-panel__kepala"><h2>Salin dari MOM lama</h2><button class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></div><div class="mr-panel__isi">${C.S.mom.slice().sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal))).slice(0, 30).map((m) => `<button type="button" class="lg-baris" data-pl="${e(m.id)}"><span class="lg-baris__t"><b>${e(m.judul || "MOM")}</b><small>${e(tglPendek(m.tanggal, LBL.id))} · ${(m.isl || []).length + (m.lain || []).length} peserta</small></span></button>`).join("")}</div>`, { lebar: "drawer" });
  p.onclick = (ev) => { const b = ev.target.closest("[data-pl]"); if (!b) return; const s = C.S.mom.find((x) => x.id === b.dataset.pl), n = dariSumber(s); n.id = E.id; n._lk = "siapkan"; E = normal(n); tutupLayer(); ubah(); ulang(); };
}
async function renderInline() { const w = $("#mm-pv-inline"); if (!w) return; try { await isiPratinjau(w, E); } catch (err) { w.innerHTML = `<p class="mr-sub">Pratinjau gagal. ${e(err.message || err)}</p>`; } }
function jalankanTimer() {
  clearInterval(tmJam); const el = $("[data-mm-timer] span"); if (!el || !E || !E.mulai) return;
  const t = () => { const x = $("[data-mm-timer] span"); if (!x) return clearInterval(tmJam); const [h, m] = E.mulai.split(":").map(Number), n = new Date(), d = Math.max(0, Math.floor((n - new Date(n.getFullYear(), n.getMonth(), n.getDate(), h, m)) / 1000)); x.textContent = `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`; };
  t(); tmJam = setInterval(t, 1000);
}
async function keluar() {
  if (E._kotor && !E._lihat) { if (!E.judul.trim() && !(await konfirmasi("Tinggalkan MOM?", "MOM belum punya judul, jadi belum tersimpan di akun. Isi tersimpan di perangkat ini.", "Tinggalkan"))) return; await simpanOtomatis(); }
  clearInterval(tmJam); return C.kembali(!!E && !E._lihat);
}
export function pasangEditor(r) {
  $$("textarea.mm-ta", r).forEach(tumbuh); jalankanTimer();
  if (!E._lihat) $$("[data-mm-file]", r).forEach((f) => { f.onchange = () => unggahFoto(f); });
  const saring = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  r.oninput = (ev) => {
    const t = ev.target, d = t.dataset || {}; if (!d) return;
    if (d.f) return setPath(d.f, t.hasAttribute("data-arr") ? saring(t.value) : t.value);
    if (d.ls) { const a = ambil(d.ls), i = +d.i; a[i === a.length ? "push" : "splice"](...(i === a.length ? [t.value] : [i, 1, t.value])); tumbuh(t); return ubah(); }
    if (d.pi) { const [n, k] = d.pi.split("|"); E.pesertaInfo[n] = { ...(E.pesertaInfo[n] || {}), [k]: t.value }; return ubah(); }
    if (d.tg) { const [id, k] = d.tg.split("|"), x = cariTugas(id); if (x) { x[k] = t.value; ubah(); } }
  };
  r.onchange = (ev) => { const t = ev.target; if (t.matches && t.matches("select[data-f='kontrakId']")) { const k = C.S.kontrak.find((x) => x.id === t.value); if (k && !E.customerNama && k.jenis === "customer") E.customerNama = k.pihak; } if (t.dataset && t.dataset.tg && t.type === "date") ulang(); };
  r.onkeydown = (ev) => {
    const t = ev.target, d = t.dataset || {};
    if (ev.key === "Escape" && E._sh) { E._sh = false; return ulang(); }
    if (d.mmAdd && (ev.key === "Enter" || ev.key === ",")) { ev.preventDefault(); return tambahNama(t); }
    if (d.ls && ev.key === "Enter" && !ev.shiftKey) { // Enter = poin baru
      ev.preventDefault(); const a = ambil(d.ls), i = +d.i; if (!t.value.trim()) return; if (i >= a.length) a.push(t.value); else a[i] = t.value; ubah();
      const nx = $(`[data-ls="${d.ls}"][data-i="${i + 1}"]`, r); if (nx) return nx.focus(); if (!d.tr) a.push(""); return ulang(`[data-ls="${d.ls}"][data-i="${a.length - (d.tr ? 0 : 1)}"]`);
    }
    if (d.ls && ev.key === "Backspace" && !t.value && +d.i > 0) { ev.preventDefault(); const a = ambil(d.ls), i = +d.i; if (i < a.length) a.splice(i, 1); ubah(); return ulang(`[data-ls="${d.ls}"][data-i="${i - 1}"]`); }
    if (ev.key === "Enter" && (d.f || d.tg) && t.tagName === "INPUT" && t.type !== "date" && t.type !== "time") { const ins = $$("input:not([type=file]):not([hidden]),textarea", r), n = ins[ins.indexOf(t) + 1]; if (n && t.getAttribute("enterkeyhint") === "next") { ev.preventDefault(); n.focus(); } else t.blur(); }
  };
  r.onfocusin = (ev) => { const t = ev.target; if (t.matches && t.matches("input,textarea,select") && window.innerWidth < 760) setTimeout(() => { try { t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (_) { /* gulir tidak didukung */ } }, 250); };
  r.onfocusout = (ev) => { const t = ev.target; if (t.dataset && t.dataset.mmAdd && t.value.trim()) tambahNama(t); };
  let y0 = null; r.ontouchstart = (ev) => { y0 = ev.target.closest && ev.target.closest("[data-mm-grip]") ? ev.touches[0].clientY : null; };
  r.ontouchmove = (ev) => { if (y0 != null && ev.touches[0].clientY - y0 > 60) { y0 = null; E._sh = false; ulang(); } };
  if (E._lihat) renderInline();
  r.onclick = async (ev) => {
    const t = ev.target.closest("[data-mm],[data-mm-lk],[data-mm-hapus],[data-mm-del],[data-mm-geser],[data-mm-bhs],[data-mm-bg],[data-mm-hadir],[data-mm-ag],[data-mm-sar],[data-mm-pim],[data-mm-tg],[data-mm-tgd],[data-mm-tgp],[data-mm-tgs],[data-mm-tgx],[data-mm-tls],[data-mm-ls-del]"); if (!t) return;
    const d = t.dataset, a = d.mm;
    if (a === "sheet-x" && ev.target.closest(".mm-sheet__k") && !t.matches("button")) return; // klik di dalam lembar tidak menutup
    if (d.mmLk) { if (d.mmLk === "rapat" && !E.mulai) return mulaiRapat(); return pindahLangkah(d.mmLk); }
    if (d.mmBhs) { E.bahasa = d.mmBhs; ubah(); return ulang(); }
    if (d.mmHapus) { const [k, ...n] = d.mmHapus.split(":"), nm = n.join(":"); E[k] = E[k].filter((x) => x !== nm); if (E.pimpinan === nm) E.pimpinan = ""; ubah(); return ulang(); }
    if (d.mmDel) { const [k, i] = d.mmDel.split(":"); E[k].splice(+i, 1); if (k === "topik" && E._ag >= E.topik.length) E._ag = E.topik.length - 1; ubah(); return ulang(); }
    if (d.mmLsDel) { const p = d.mmLsDel.lastIndexOf(":"); ambil(d.mmLsDel.slice(0, p)).splice(+d.mmLsDel.slice(p + 1), 1); ubah(); return ulang(); }
    if (d.mmGeser) { const [k, i, s] = d.mmGeser.split(":"), x = +i, b = x + +s; [E[k][x], E[k][b]] = [E[k][b], E[k][x]]; ubah(); return ulang(); }
    if (d.mmBg) { const k = d.mmBg; E.bagian[k] = !E.bagian[k]; if (k === "tindakLanjut" && E.bagian[k] && !E._tlMuat) muatTL(); ubah(); return ulang(); }
    if (d.mmHadir) { const n = d.mmHadir, i = info(E, n); E.pesertaInfo[n] = { ...i, hadir: i.hadir === false }; ubah(); return ulang(); }
    if (d.mmAg) { E._ag = +d.mmAg; E._wk = false; return ulang(); }
    if (d.mmSar) { const n = d.mmSar; if (!E.isl.includes(n) && !E.lain.includes(n)) { E.isl.push(n); ubah(); } return ulang(); }
    if (d.mmPim) { E.pimpinan = E.pimpinan === d.mmPim ? "" : d.mmPim; ubah(); return ulang(); }
    if (d.mmTg) { E._tg = E._tg === d.mmTg ? "" : d.mmTg; return ulang(); }
    if (d.mmTgd) { const [id, v] = d.mmTgd.split("|"); cariTugas(id).tenggat = v; ubah(); return ulang(); }
    if (d.mmTgp) { const [id, ...n] = d.mmTgp.split("|"), x = cariTugas(id); x.pic = x.pic === n.join("|") ? "" : n.join("|"); ubah(); return ulang(); }
    if (d.mmTgs) { const [id, v] = d.mmTgs.split("|"); cariTugas(id).status = v; ubah(); return ulang(); }
    if (d.mmTgx) { E.tugas = E.tugas.filter((x) => x.id !== d.mmTgx); E._tg = ""; ubah(); return ulang(); }
    if (d.mmTls) { const [i, v] = d.mmTls.split("|"); E.tindakLanjut[+i].status = v; ubah(); return ulang(); }
    if (a === "bagian") { E._sh = true; return ulang(); }
    if (a === "sheet-x") { E._sh = false; return ulang(); }
    if (a === "bg-reset") { E.bagian = { ...BAGIAN0 }; ubah(); return ulang(); }
    if (a === "bg-simpan") { try { await setDoc(doc(C.db, "lg_peserta", U().uid), { bawaanMom: { ...E.bagian } }, { merge: true }); bawaan = { ...E.bagian }; toast("Bawaan Anda tersimpan. Berlaku untuk MOM baru."); } catch (err) { toast("Gagal menyimpan bawaan: " + e(err.message || err), "bahaya"); } return; }
    if (a === "agenda+") { E.topik.push(topikBaru()); ubah(); if (E._lk === "rapat") E._ag = E.topik.length - 1; return ulang(E._lk === "siapkan" ? `[data-f="topik.${E.topik.length - 1}.judul"]` : ""); }
    if (a === "tugas+") { const x = { id: uid(), pic: "", tugas: "", tenggat: "", status: "baru", ag: E.topik[E._ag || 0].id }; E.tugas.push(x); E._tg = x.id; ubah(); return ulang(`[data-tg="${x.id}|tugas"]`); }
    if (a === "kp+") { const x = E.topik[E._ag || 0]; E._kp = x.id; x.keputusan.push(""); ubah(); return ulang(`[data-ls="topik.${E._ag || 0}.keputusan"][data-i="${x.keputusan.length - 1}"]`); }
    if (a === "waktu") { E._wk = !E._wk; return ulang(); }
    if (a === "mik") return dikte(t);
    if (a === "mulai-rapat") return mulaiRapat();
    if (a === "ke-rapat") return pindahLangkah("rapat");
    if (a === "prev") { if (!(E._ag > 0)) return pindahLangkah("siapkan"); E._ag--; E._wk = false; window.scrollTo(0, 0); return ulang(); }
    if (a === "next") return agendaBerikut();
    if (a === "selesai") return selesaiRapat();
    if (a === "kembali") return keluar();
    if (a === "final") {
      if (!E.nomor) { const ent = await window.__islDok.pilihEntitas(E.entitas); if (!ent) return; E.entitas = ent; } // entitas dipilih saat nomor resmi dibuat
      if (!(await konfirmasi("Finalkan MOM?", "Nomor MOM diterbitkan dan isinya terkunci. Perubahan berikutnya lewat revisi.", "Finalkan"))) return; return simpan(true);
    }
    if (a === "pratinjau") return pratinjau(E);
    if (a === "unduh") return unduhMom(bersih());
    if (a === "bagikan") return bagikanMom(bersih());
    if (a === "email") return emailMom(bersih());
    if (a === "cetak") return cetakMom(bersih());
    if (a === "revisi") { const n = salinan(E); Object.assign(n, { status: "draf", versi: (E.versi || 1) + 1, revisiDari: E.id, id: uid(), ttd: "", final: "", _baru: true, _lihat: false, _kotor: true, _lk: "tinjau" }); E = n; return ulang(); }
    if (a === "salin") { E = dariSumber(E); return ulang(); }
    if (a === "salin-lama") return pilihLama();
    if (a === "hapus") { if (!(await konfirmasi("Hapus draf MOM?", `<b>${e(E.judul || "MOM")}</b> dihapus permanen.`, "Hapus"))) return; try { await deleteDoc(doc(C.db, "lg_mom", E.id)); try { localStorage.removeItem(LS + E.id); } catch (_) { /* abaikan */ } toast("Draf dihapus."); C.kembali(true); } catch (err) { toast("Gagal menghapus: " + e(err.message || err), "bahaya"); } }
  };
}

/* dipanggil legal.js: m = MOM tersimpan atau null (baru) */
export async function buka(m, ctx) {
  C = ctx; clearTimeout(tmSimpan);
  if (m) { let src = salinan(m); try { const l = JSON.parse(localStorage.getItem(LS + m.id) || "null"), ts = m.diubah && m.diubah.toMillis ? m.diubah.toMillis() : 0; if (l && m.status !== "final" && l._ts > ts) { delete l._ts; src = { ...src, ...l }; } } catch (_) { /* draf lokal rusak: abaikan */ } E = normal(src); }
  else E = baru();
  E._lihat = E.status === "final"; E._lk = E._baru ? "siapkan" : E.topik.some((t) => (t.poin || []).length || t.judul) ? "rapat" : "siapkan"; E._ag = 0;
  C.S.edit = true; ctx.segar(); window.scrollTo(0, 0);
  try {
    const s = await getDoc(doc(C.db, "lg_peserta", U().uid));
    if (s.exists()) { saran = s.data().nama || []; bawaan = s.data().bawaanMom || null; const dl = $("#mm-saran"); if (dl) dl.innerHTML = saran.map((n) => `<option value="${e(n)}">`).join(""); }
    if (E._baru && !E._kotor && bawaan && E.status !== "final") { E.bagian = { ...BAGIAN0, ...bawaan }; ctx.segar(); }
  } catch (_) { /* saran nama dan bawaan tidak wajib */ }
}

/** MOM baru dari salinan MOM lama (info dan peserta ikut, isi rapat kosong). */
export function bukaSalinan(src, ctx) { C = ctx; E = normal(dariSumber(src)); E._lihat = false; E._lk = "siapkan"; C.S.edit = true; ctx.segar(); window.scrollTo(0, 0); }
/** Satu PDF berisi beberapa MOM (semua halaman digabung, nomor halaman per MOM). */
export async function pdfGabungan(moms) {
  const hosts = [], pages = [];
  try {
    for (const m of moms) { const r = await renderPdf(normal(salinan(m))); hosts.push(r.host); pages.push(...r.pages); }
    const pdf = await window.__islDok.pdf(pages); simpanBerkas(pdf.output("blob"), `MOM_gabungan_${moms.length}_dokumen.pdf`);
  } finally { hosts.forEach((h) => h.remove()); }
}
