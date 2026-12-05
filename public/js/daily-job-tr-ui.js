/* Bagian khusus kelompok Tracking dari daily-job.js: antrean, tabel, performa, status, dan editor rute/titik/dokumen di formulir. */
import { e, $ } from "./ui.js";
import { ikon } from "./ikon.js";
import { db } from "./firebase-config.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import * as H from "./daily-job-hitung.js";
import * as TR from "./daily-job-tracking-hitung.js";
import { htmlTitik, htmlRuteExtra, htmlDokRows } from "./daily-job-tracking.js";
import * as TL from "./daily-job-trailer-hitung.js";
import * as DZ from "./daily-job-distribusi-hitung.js";
import * as LK from "./daily-job-langkah.js";
import * as ST from "./daily-job-status.js";
import * as JL from "./daily-job-jalan.js";
import * as RC from "./rute-customer.js";
import * as IG from "./daily-job-ingatkan.js";
import { awalKalimat, kapital } from "./daily-job-huruf.js";
import { htmlPerformaTracking as htmlPerfTracking } from "./daily-job-performa.js";
import { hitungPerforma } from "./daily-job-performa-hitung.js";

/** Aksi Tracking yang mengubah data: ditolak untuk akun lihat-saja (digabung ke UBAH_DJ di daily-job.js). */
export const UBAH_TR = ["g-baru", "g-ubah", "g-simpan", "g-hapus", "t-podfoto", "a-lk-terkirim", "a-lk-pod", "a-lk-bayar", "m-lk-terkirim", "m-lk-pod", "m-lk-bayar", "t-resi", "t-bayar", "pod-simpan", "arm-baru", "arm-ubah", "arm-simpan", "arm-hapus", "arm-tugas", "arm-tugas-simpan"];

// keadaan dan pembantu milik daily-job.js, disuntik sekali lewat pasangTr
let S, pilihAktif, bolehIng, cbx, infoJob, tglPendek, badgeTarget, chip, profilAktif, armadaKel, tampak, rentangAktif, pBln, cocokTind, opsi, IK_LK, menuJob;
export const pasangTr = (c) => ({ S, pilihAktif, bolehIng, cbx, infoJob, tglPendek, badgeTarget, chip, profilAktif, armadaKel, tampak, rentangAktif, pBln, cocokTind, opsi, IK_LK, menuJob } = c);

/* Antrean Tracking (desain A, 24 Nov 2026): menggantikan status Aktif/Tertunda/Selesai. Fase turun dari tahap pengiriman. */
export const ANTRE = [["aktif", "Semua aktif"], ["tindakan", "Perlu tindakan"], ["pod", "Tunggu POD"], ["selesai", "Selesai"]]; // ringkas (25 Nov 2026): tanpa Belum jalan, Di lapangan, Perlu dibayar
/** Fase satu pengiriman (belum, jalan, pod, bayar, selesai, batal); aturannya di daily-job-pod.js. Job lama tanpa tahap dianggap jalan. */
export const faseTr = (j) => (j.status === "batal" || j.status === "selesai" ? j.status : TL.jenisTrailer(j) ? TL.fase(j) : TR.rinci(j).jenis === "distribusi" ? DZ.fase(j) : "jalan");
/** Alasan perlu tindakan (pertama yang cocok): { id, t, k } atau null. */
export const alasanTr = (j, now) => { const x = TL.TINDAKAN.find(([id]) => cocokTind(j, id, now)); return x ? { id: x[0], t: x[1], k: x[2] } : null; };
export const cocokAntre = (j, k, now) => { const f = faseTr(j), akt = H.aktif(j) && f !== "selesai"; return k === "aktif" ? akt : k === "tindakan" ? akt && !!alasanTr(j, now) : k === "selesai" ? !akt : akt && (k === "pod" ? f === "pod" || f === "bayar" : f === k); }; // Tunggu POD juga memuat yang menunggu bayar (POD belum kembali)
export const chipJenis = (j) => { const k = TL.jenisTrailer(j) || (TR.rinci(j).jenis === "distribusi" ? "distribusi" : ""); return `<span class="dj-jn dj-jn--${k || "lain"}">${e(k === "distribusi" ? "Distribusi" : k ? TL.JENIS[k].nama : j.kategori || "–")}</span>`; };
export const armadaTr = (j) => { const r = TR.rinci(j); return e((r.vendor && !/^internal$/i.test(r.vendor) ? r.vendor : "Internal") + (r.plat ? " · " + r.plat : "")); };
export const rpTr = (j) => (Number(TR.rinci(j).cost) ? "Rp " + Number(TR.rinci(j).cost).toLocaleString("id-ID") : "–");
export const chipSt = (j) => { const k = ST.status(j, faseTr(j)); return `<span class="dj-chip dj-chip--${ST.WARNA[k]}">${ST.STATUS_KIRIM[k]}</span>`; };
export const tandaTr = (j, now) => { if (profilAktif() !== "tracking") return ""; const a = alasanTr(j, now); return JL.perjalanan(j, now).berhenti ? " dj-u dj-u--bahaya" : a ? ` dj-u dj-u--${a.k}` : ""; };
export const rute = (j) => (TR.rinci(j).berulang ? '<span class="dj-bu" title="Pengiriman berulang: customer, armada, unit, dan rute sama">↻</span> ' : "") + ruteDasar(j);
export const ruteDasar = (j) => { const t = DZ.titikDari(j); if (t.length) { const p = t.find((x) => x.t === "P"), d = [...t].reverse().find((x) => x.t === "D"), lain = t.length - 2; return [p && (p.kota || p.nama), d && (d.kota || d.nama)].filter(Boolean).map(e).join(" → ") + (lain > 0 ? ` <small>+${lain} titik</small>` : ""); } const r = TR.rinci(j), lain = (r.tujuanLain || []).length; return [r.asal, r.tujuan].filter(Boolean).map(e).join(" → ") + (lain ? ` <small>+${lain} tujuan</small>` : "") || "–"; };
/** Tabel desktop Tracking: Jenis, Customer dan rute, DO dan kontainer, Armada, Tahap, Target, Perhatian, Cost. */
export function htmlTabelTracking(l, now) {
  const ada = pilihAktif(), ing = !ada && l.some(bolehIng), semua = l.length > 0 && l.every((j) => S.pilih.has(j.id));
  return `<div class="mr-kartu dj-kartu dj-tbw"><table class="dj-tb"><thead><tr>${ada ? `<th class="dj-tb__c mr-th-cek">${cbx(semua, "cb-semua")}</th>` : `<th class="dj-tb__c"></th>`}<th>Jenis</th><th>Customer · Rute</th><th>DO · Kontainer</th><th>Armada · Vendor</th><th>Tahap</th><th>Target</th><th>Perhatian · Langkah</th><th class="dj-tb__r">Cost</th>${ing ? '<th class="dj-tb__ing">Ingatkan</th>' : ""}<th class="dj-tb__m"></th></tr></thead><tbody>
  ${l.map((j, i) => { const r = TR.rinci(j), a = alasanTr(j, now); return `<tr class="${S.pilih.has(j.id) ? "is-pilih" : ""}${tandaTr(j, now)}" data-dj="buka" data-id="${e(j.id)}" tabindex="0">${ada ? `<td class="dj-tb__c mr-td-cek">${cbx(S.pilih.has(j.id), "cb", j.id)}</td>` : `<td class="dj-tb__c"><button type="button" class="dj-cb0" data-dj="cb0" data-id="${e(j.id)}" title="Pilih pengiriman" aria-label="Pilih pengiriman"></button></td>`}
    <td>${chipJenis(j)} ${chipSt(j)}</td><td><b>${e(j.customer || j.judul)}</b><small class="dj-tb__sb">${rute(j)}${infoJob(j)}</small></td><td>${e(r.noDo || "–")}<small class="dj-tb__sb">${e([r.kontainer, r.ukuran && r.ukuran + "′"].filter(Boolean).join(" · ") || r.jenisArmada || j.kategori || "")}</small></td><td>${armadaTr(j)}</td>
    <td class="dj-tb__st">${JL.htmlRel(j, now)}<small class="dj-tb__sb dj-kal--${JL.perjalanan(j, now).jenis}">${e(JL.perjalanan(j, now).kalimat)}</small></td><td class="dj-tb__t"><span>${tglPendek(j)}</span>${badgeTarget(j, now)}</td><td class="dj-tb__lk">${a ? chip(a.k, e(a.t)) : ""}${LK.langkahTersedia(j).map((l) => `<button type="button" class="mr-btn dj-lk dj-lk--${l}" data-dj="a-lk-${l}" data-id="${e(j.id)}">${ikon(IK_LK[l], 14)} ${LK.LANGKAH[l]}</button>`).join("")}${!a && !LK.langkahTersedia(j).length ? '<span class="mr-sub">–</span>' : ""}</td><td class="dj-tb__r">${rpTr(j)}</td>${ing ? `<td class="dj-tb__ing">${bolehIng(j) ? IG.htmlIkonIngat(j) : ""}</td>` : ""}<td class="dj-tb__m">${ada ? "" : menuJob(j, l.length > 3 && i >= l.length - 2)}</td></tr>`; }).join("")}</tbody></table></div>`;
}
/** Performa Tracking (desain gabungan Opsi 2): satu tampilan Trailer dan Distribusi, isinya mengikuti filter subdivisi. */
export function htmlPerformaTracking(now) {
  const r = rentangAktif(), ar = armadaKel();
  return htmlPerfTracking(hitungPerforma(tampak(), r, S.sub, now), ar, DZ.ringkasRiwayat(ar, r), S.subPdz, now, (k) => "Mgg " + pBln(k));
}
/** Status pengiriman: otomatis dari kemajuan, bisa dikoreksi manual; Tertunda dan Dibatalkan sebagai pengecualian. */
export const bagStatusTr = (d, f) => { const o = d.id ? ST.otomatis(d, faseTr(d)) : "dikirim", pil = [["", `Otomatis: ${ST.STATUS_KIRIM[o]}`], ["dikirim", "Dikirim"], ["diterima", "Diterima"], ["pod", "Menunggu POD"], ["selesai", "Selesai"], ["tunggu", "Tertunda"], ["batal", "Dibatalkan"]]; return f("Status pengiriman", `<select id="djf-status">${opsi(pil, ST.nilaiForm(d))}</select>`); };
/** Dokumen dan nomor referensi Trailer: baca baris dari form, tambah atau hapus, gambar ulang tanpa kehilangan isian. */
export const bacaDok = () => [...document.querySelectorAll("#djt-dok .dj-dok")].map((x) => ({ jenis: x.querySelector(".djt-dj").value, no: kapital(x.querySelector(".djt-dn").value.trim()) }));
export function ubahDok(a, t) {
  let l = bacaDok(); if (a === "t-dok-tambah") l.push({ jenis: t.dataset.v || "Surat jalan", no: "" }); else l.splice(+t.dataset.i, 1); if (!l.length) l = [{ jenis: "Surat jalan", no: "" }];
  $("#djt-dok").innerHTML = htmlDokRows(l); const k = $("#djt-dok").querySelectorAll(".djt-dn"); if (a === "t-dok-tambah") k[k.length - 1].focus();
}
/* ---------- Rute: ketik bebas, saran dari riwayat (customer, armada, unit), jumlah pengiriman ---------- */
/** Titik editor dari lokasi berurutan: lokasi pertama pick up, sisanya drop. */
export function isiTitik(lok) { $("#djt-titik").innerHTML = htmlTitik(lok.map((x, i) => ({ t: x.t || (i ? "D" : "P"), nama: x.nama || "", kota: x.kota || "", selesai: null }))); polaTitik(); }
/** Titik editor dari pengiriman contoh (riwayat): nama lokasi dan kota disalin, status selesai dikosongkan. */
export function titikDariContoh(c) { const t = (TR.rinci(c).titik || []).filter((x) => x && (x.t === "P" || x.t === "D")); if (!t.length) return false; $("#djt-titik").innerHTML = htmlTitik(t.map((x) => ({ t: x.t, nama: x.nama || "", kota: x.kota || "", selesai: null }))); polaTitik(); return true; }
export const riwayatForm = () => { const form = $("#dj-form"); return S.jobs.filter((j) => j.kelompokId === form._d.kelompokId && j.id !== form.dataset.id); };
export const konteksRute = () => { const form = $("#dj-form"); return { cust: ($("#djt-cust") || {}).value, kat: ($("#djf-kat") || {}).value, unit: form.dataset.unit === "vendor" ? "vendor" : "internal", sub: form.dataset.sub }; };
/** Teks rute yang diketik menjadi titik: rute yang sama persis dengan riwayat memakai lokasi riwayat, selain itu kota dari teks. Hanya bila editor titik belum diubah manual dan ada minimal dua lokasi. */
export function sinkronRute() {
  const form = $("#dj-form"), box = $("#djt-rute"); if (!form || !box || form._titikManual || form.dataset.id || form.dataset.sub === "besar") return;
  const seg = bacaRuteUi().map((x) => ({ t: x.t, kota: awalKalimat(x.nama) })); if (seg.length < 2) return;
  const kunci = seg.map((x) => x.kota).join(">").toLowerCase(), cocok = TR.saranRute(riwayatForm(), { ...konteksRute(), cari: "" }, 200).find((o) => TR.bagiRute(o.teks).join(">").toLowerCase() === kunci);
  if (!(cocok && titikDariContoh(cocok.contoh))) isiTitik(seg);
}
/** Kolom rute (Dari, tambahan, Ke): daftar lokasi berurutan dengan jenisnya; pick up tambahan setelah Dari, drop tambahan sebelum Ke. */
export function bacaRuteUi() {
  const v = (s) => (($(s) || {}).value || "").trim(), ex = [...document.querySelectorAll("#djt-rx .dj-rx")].map((x) => ({ t: x.dataset.t, nama: x.querySelector("input").value.trim() }));
  return [{ t: "P", nama: v("#djt-dari") }, ...ex.filter((x) => x.t === "P"), ...ex.filter((x) => x.t === "D"), { t: "D", nama: v("#djt-ke") }].filter((x) => x.nama);
}
export const tulisRute = () => { const h = $("#djt-rute"); if (h) h.value = bacaRuteUi().map((x) => x.nama).join(" → "); const f = $("#dj-form"); if (f && f._isiTarget) f._isiTarget(); };
/** Isi kolom Dari, Ke, dan tambahan dari teks rute (pilihan saran): lokasi tengah menjadi drop. */
export function setRute(teks) {
  const seg = TR.bagiRute(teks); $("#djt-dari").value = seg[0] || ""; $("#djt-ke").value = seg.length > 1 ? seg[seg.length - 1] : ""; $("#djt-rx").innerHTML = htmlRuteExtra(seg.slice(1, -1).map((nama) => ({ t: "D", nama }))); tulisRute();
}
export function ubahRute(a, t) {
  let l = [...document.querySelectorAll("#djt-rx .dj-rx")].map((x) => ({ t: x.dataset.t, nama: x.querySelector("input").value }));
  if (a === "r-tambah") l.push({ t: t.dataset.v, nama: "" }); else l.splice(+t.dataset.i, 1);
  l = [...l.filter((x) => x.t === "P"), ...l.filter((x) => x.t === "D")]; $("#djt-rx").innerHTML = htmlRuteExtra(l); tulisRute();
  if (a === "r-tambah") { const k = [...document.querySelectorAll(`#djt-rx .dj-rx[data-t="${t.dataset.v}"] input`)]; k[k.length - 1].focus(); }
  sinkronRute();
}
/** Tombol tambah: Pick up hanya Distribusi; Trailer hanya Domestik yang boleh banyak tujuan. */
export function aturTombolRute() { const f = $("#dj-form"); if (!f) return; const besar = f.dataset.sub === "besar", dom = ($("#djf-kat") || {}).value === "Trailer Domestik", rd = $("#djt-rd"), rp = $("#djt-rp"); if (rd) rd.hidden = besar && !dom; if (rp) rp.hidden = besar; }
/** Rute yang belum ada di daftar customer dicatat sebagai sumber "tracking" tanpa harga; gagal tidak mengganggu simpan job. */
export async function catatRuteBaru(cust, jenis, rute) {
  if (!RC.baruDiDaftar(S.ruteCust, cust, rute, jenis)) return;
  const id = RC.idRute(cust, rute, jenis), d = { kunciCust: RC.norm(cust), customerId: null, rute: RC.teksRute(rute), jenisArmada: jenis || "", sumber: "tracking", dibuat: Date.now() };
  try { await setDoc(doc(db, "cu_rute", id), { ...d, diubah: serverTimestamp() }); S.ruteCust.push({ id, ...d }); } catch (err) { console.error(err); }
}
/** Saran: daftar rute customer (dari halaman customer) dulu, lalu riwayat pengiriman yang belum ada di daftar. */
export function saranGabung(cari) {
  const k = konteksRute(), dft = RC.saran(S.ruteCust, { cust: k.cust, jenis: k.kat, cari }, 8), ada = new Set(dft.map((o) => RC.kunciRute(o.teks)));
  return [...dft, ...TR.saranRute(riwayatForm(), { ...k, cari }).filter((o) => !ada.has(RC.kunciRute(o.teks)))].slice(0, 8);
}
export function pasangRute() {
  const form = $("#dj-form"), box = $("#djt-rute"), sug = $("#djt-sug"); if (!form || !box) return;
  const ket = (o) => (o.daftar ? (o.nCocok ? "Daftar rute customer" : `Daftar rute customer · armada ${o.jenisArmada}`) : o.nCocok ? `Rute langganan · ${o.nCocok}× untuk customer ini` : o.nCust ? `Customer ini ${o.nCust}×, armada atau unit berbeda` : `${o.n}× di kelompok ini`);
  const tampil = () => {
    const cari = ((form._fokus || {}).value || "").trim(), l = saranGabung(cari), q = box.value.trim(), ada = l.some((o) => o.teks.toLowerCase() === q.toLowerCase()) || bacaRuteUi().length < 2; form._saran = l;
    sug.innerHTML = l.map((o, i) => `<button type="button" role="option" class="dj-sug__i" data-dj="rute-pilih" data-i="${i}"><span><b>${e(o.teks)}</b><small>${e(ket(o))}</small></span>${o.nCocok ? '<span class="dj-chip dj-chip--ok">Berulang</span>' : ""}</button>`).join("") + (q && !ada ? `<button type="button" role="option" class="dj-sug__i dj-sug__i--baru" data-dj="rute-baru"><span><b>Rute baru: "${e(q)}"</b><small>Lengkapi lokasi di Detail titik</small></span></button>` : "");
    sug.hidden = !sug.innerHTML;
  };
  form._segarSaran = () => { if (!sug.hidden) tampil(); };
  const tutup = () => { sug.hidden = true; };
  const kolom = (ev) => ev.target.closest && ev.target.closest("#djt-dari,#djt-ke,.djt-rx");
  form.addEventListener("focusin", (ev) => { if (kolom(ev)) { form._fokus = ev.target; tampil(); } });
  form.addEventListener("input", (ev) => { if (kolom(ev)) { form._fokus = ev.target; tulisRute(); form._ruteDipilih = null; tampil(); } });
  form.addEventListener("focusout", (ev) => { if (kolom(ev)) setTimeout(() => { if (!kolom({ target: document.activeElement || document.body })) tutup(); sinkronRute(); }, 180); });
  const kat = $("#djf-kat"); if (kat) kat.addEventListener("change", aturTombolRute); aturTombolRute();
  sug.addEventListener("pointerdown", (ev) => ev.preventDefault()); // klik saran tidak menutup lewat blur
  form.addEventListener("input", (ev) => { if (ev.target.closest && ev.target.closest("#djt-titik")) form._titikManual = true; if (ev.target.id === "djt-jumlah") jmlUi(); });
  form.addEventListener("change", (ev) => { if (ev.target.id === "djt-cust" || ev.target.id === "djf-kat") form._segarSaran(); });
}
export function pilihRute(i) {
  const form = $("#dj-form"), o = form && form._saran && form._saran[i], box = $("#djt-rute"); if (!o) return;
  if (o.daftar) { setRute(o.teks); $("#djt-sug").hidden = true; form._ruteDipilih = o; if (form.dataset.sub !== "besar" && !form._titikManual) { isiTitik(bacaRuteUi().map((x) => ({ t: x.t, kota: awalKalimat(x.nama) }))); const d = $("#djt-titikd"); if (d) d.open = false; } const inf = $("#djt-ruteinfo"); if (inf) inf.textContent = "Rute dari daftar customer. Ubah lokasi bila beda."; return; }
  setRute(o.teks); $("#djt-sug").hidden = true; form._ruteDipilih = o; const c = o.contoh, r = TR.rinci(c), info = $("#djt-ruteinfo");
  if (form.dataset.sub !== "besar") { if (!form._titikManual) titikDariContoh(c); const d = $("#djt-titikd"); if (d) d.open = false; }
  const bak = $("#djt-bak"); if (bak && o.nCocok && !bak.value && r.bak) bak.value = r.bak;
  const cost = $("#djt-cost"); if (cost && o.nCocok && !cost.value && Number(r.cost)) { cost.value = Number(r.cost).toLocaleString("id-ID"); }
  if (info) info.textContent = o.nCocok ? `Rute langganan: lokasi${Number(r.cost) ? ", cost" : ""} diisi dari pengiriman terakhir. Ubah bila beda.` : "Lokasi diisi dari pengiriman terakhir rute ini. Ubah bila beda.";
}
export function ruteBaru() {
  const form = $("#dj-form"); if (!form) return; $("#djt-sug").hidden = true; sinkronRute(); const d = $("#djt-titikd"); if (d && form.dataset.sub !== "besar") { d.open = true; d.scrollIntoView({ block: "nearest" }); }
}
export function jmlUi() {
  const form = $("#dj-form"), n = +($("#djt-jumlah") || {}).value || 1, banyak = n > 1;
  const i = $("#djt-jmlinfo"); if (i) i.hidden = !banyak; ["djt-do", "djt-kont"].forEach((id) => { const x = $("#" + id); if (x) { x.disabled = banyak; if (banyak) x.value = ""; } }); document.querySelectorAll("#djt-dok .djt-dn").forEach((x) => { x.disabled = banyak; if (banyak) x.value = ""; });
}
export function ubahJumlah(d) { const i = $("#djt-jumlah"); if (!i) return; i.value = Math.min(20, Math.max(1, (+i.value || 1) + d)); jmlUi(); }
/** Editor titik pick up/drop (Distribusi): baca isian ke form._titik, tambah atau hapus, lalu gambar ulang tanpa kehilangan isian. */
export function bacaTitik() { return [...document.querySelectorAll("#djt-titik .dj-ttk")].map((x) => ({ t: x.dataset.t, nama: awalKalimat(x.querySelector(".djt-tn").value.trim()), kota: awalKalimat(x.querySelector(".djt-tk").value.trim()), selesai: x.dataset.selesai || null })); }
export function ubahTitik(a, t) {
  let l = bacaTitik();
  if (a === "t-tambah") l.push({ t: t.dataset.v, nama: "", kota: "", selesai: null }); else l.splice(+t.dataset.i, 1);
  l.sort((x, y) => (x.t === y.t ? 0 : x.t === "P" ? -1 : 1)); $("#djt-titik").innerHTML = htmlTitik(l); polaTitik(); $("#dj-form")._titikManual = true;
}
export const polaTitik = () => { const l = bacaTitik(), p = l.filter((x) => x.t === "P").length, d = l.length - p, el = $("#djt-pola"); if (el) el.textContent = `· ${p} pick up → ${d} drop`; };
/** HP: formulir Tracking tiga langkah; desktop: semua bagian terlihat. */
export function langkahTracking(n) {
  const form = $("#dj-form"); if (!form || form.dataset.profil !== "tracking") return; const hp = false; form._lg = n; // satu layar tanpa langkah (25 Nov 2026): yang jarang dipakai ada di "Lainnya"
  form.querySelectorAll(".dj-lng").forEach((x) => { x.hidden = hp && +x.dataset.lng !== n; }); form.querySelectorAll(".dj-lng__h").forEach((h) => { h.hidden = !hp ? false : false; });
  const prev = $(".dj-t-prev"), next = $(".dj-t-next"), batal = $(".dj-t-batal"), simpan = $("#dj-simpan");
  if (prev) prev.hidden = !hp || n === 1; if (next) next.hidden = !hp || n === 3; if (batal) batal.hidden = hp && n > 1; if (simpan) simpan.hidden = hp && n < 3;
  const sub = $(".mr-panel__kepala .mr-sub"); if (sub && hp) sub.textContent = `Langkah ${n} dari 3`;
}
/** Pilihan chip di formulir Tracking: simpan nilai di data-<k> pada #dj-form. */
export function aturChipTracking(t) {
  const form = $("#dj-form"), k = t.dataset.k, v = t.dataset.v; if (!form) return; form.dataset[k] = v;
  t.closest(".mr-seg").querySelectorAll(".mr-chip").forEach((c) => c.classList.toggle("is-aktif", c === t));
  if (k === "sub") { document.querySelectorAll(".dj-besar").forEach((x) => x.classList.toggle("dj-sembunyi", v !== "besar")); document.querySelectorAll(".dj-kecil").forEach((x) => x.classList.toggle("dj-sembunyi", v === "besar")); const lab = $("#djt-katlab"); if (lab) lab.textContent = v === "besar" ? "Jenis shipment *" : "Jenis armada *"; const tl = $("#djt-telplab"); if (tl) tl.textContent = v === "besar" ? "Telepon driver" : "Telepon driver *"; const kat = $("#djf-kat"); kat.innerHTML = TR.SUBDIVISI[v].kategori.map((x) => `<option>${e(x)}</option>`).join(""); kat.dispatchEvent(new Event("change")); const rb = $("#djt-rutebox"); if (rb) rb.classList.toggle("dj-sembunyi", !!form.dataset.id && v !== "besar"); const kb = $("#djt-rute"); if (kb) kb.placeholder = "mis. Jakarta → Surabaya"; form._segarSaran && form._segarSaran(); }
  if (k === "unit") { const vb = $("#djt-vbox"); if (vb) vb.hidden = v !== "vendor"; const ui = $("#djt-unitinfo"); if (ui) ui.textContent = v === "internal" ? "Uang jalan dibayar sebelum berangkat, POD kembali otomatis." : ""; const ci = $("#djt-costinfo"); if (ci) ci.textContent = v === "internal" ? "uang jalan" : "tarif vendor"; form._segarSaran && form._segarSaran(); }
  if (k === "pod") { const w = $(".dj-tglpod"); if (w) w.classList.toggle("dj-sembunyi", v !== "kembali"); if (v === "kembali" && !$("#djt-tglpod").value) $("#djt-tglpod").value = H.hariIni(); }
}
/** Rinci khusus Distribusi: titik, jenis armada, tipe bak; asal dan tujuan diturunkan dari titik pertama dan terakhir agar daftar dan laporan lama tetap jalan. */
export const titikRinci = (v) => { const t = bacaTitik(), p = t.find((x) => x.t === "P"), d = [...t].reverse().find((x) => x.t === "D"), arm = v("djf-kat"); return { jenis: "distribusi", titik: t, jenisArmada: arm === "Grand Max Blind Van" ? "Blind Van" : arm, bak: v("djt-bak"), asalTitik: p && (p.nama || p.kota), tujuanTitik: d && (d.nama || d.kota) }; };
/** Trailer: asal, tujuan, dan tujuan lain (hanya Domestik, maks. 4 tujuan) dari teks rute "Asal → Tujuan → ...". */
export const ruteTrailer = (v) => { const l = TR.bagiRute(v("djt-rute")).map(awalKalimat); return { asal: l[0] || "", tujuan: l[1] || "", tujuanLain: v("djf-kat") === "Trailer Domestik" ? l.slice(2, TL.MAKS_TUJUAN) : [] }; };
export const rinciDariForm = (form, v) => ({ ...(form._d && form._d.rinci), ...(form.dataset.sub === "besar" ? { jenis: TR.jenisDariKategori(v("djf-kat")) || undefined, kontainer: v("djt-kont").trim().toUpperCase(), ukuran: v("djt-ukuran"), ...ruteTrailer(v) } : titikRinci(v)), emailCust: !$("#djt-email") || $("#djt-email").checked, tglBayar: v("djt-tglbayar") || null, statusManual: ST.dariForm(v("djf-status")).statusManual, sub: form.dataset.sub || "", noDo: v("djt-do").trim(), tglKirim: v("djt-kirim") || null, vendor: form.dataset.unit === "vendor" ? v("djt-vendor").trim() : "", driver: v("djt-driver").trim(), telp: v("djt-telp").trim(), plat: v("djt-plat").trim().toUpperCase(), bayar: form.dataset.bayar || "cash", cost: Number(v("djt-cost").replace(/\D/g, "")) || 0, pod: ((form._d || {}).rinci || {}).pod || "belum", tglPod: ((form._d || {}).rinci || {}).tglPod || null, tagihan: form.dataset.tagihan || "belum" });
