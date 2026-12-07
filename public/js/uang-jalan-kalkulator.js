// Sub-tab "Kalkulator" Uang Jalan: alat bantu menghitung (tidak menyimpan otomatis). Desktop = grid ala Excel, HP = form satu rute + struk.
// Draf disimpan di localStorage per pengguna. Rumus: uang-jalan-hitung.js. Ke master lewat konteks (tambah), template project (simpanTpl).
import { ikon } from "./ikon.js";
import { e, $, $$, toast } from "./ui.js";
import { ARMADA_BARU, GRUP_BARU, KONTAINER, JENIS, adaTrailer, armadaDari, rp, angkaRp, desimal, hitungGrid, semuaArmada, teksRingkas, normKode, kodeTampil, jenisDari, rasioEfektif, solarEfektif, tolAuto } from "./uang-jalan-hitung.js";
import { bukaRute } from "./uang-jalan-rute.js";
import { buatPdfRincian, namaFilePdf } from "./uang-jalan-pdf.js";
import { ambilPetaBaris } from "./uang-jalan-peta.js";

let C = null, M = null, uid = Date.now(), terpasang = false; // M = { kolom, baris, aktif }
const fmt = (n) => Math.round(n || 0).toLocaleString("id-ID");
const kunciDraf = () => "islhub-ujk-draf-" + ((C.X.S.user && (C.X.S.user.uid || C.X.S.user.email)) || "x");
const barisBaru = (o = {}) => ({ id: "b" + ++uid, pilih: true, kode: "", rute: "", armada: "cdd", kontainer: "", jenis: "additional", jarak: "", solar: "", rasio: "", mel: "", insentif: "", tol: "", x: {}, ...o });
function muat() {
  if (M) return M;
  try { const d = JSON.parse(localStorage.getItem(kunciDraf()) || "null"); if (d && Array.isArray(d.baris) && d.baris.length) { M = { kolom: d.kolom || [], baris: d.baris, aktif: Math.min(d.aktif || 0, d.baris.length - 1) }; uid += d.baris.length + 1; return M; } } catch (err) { /* draf tidak terbaca: mulai kosong */ }
  M = { kolom: [], baris: [], aktif: 0 }; M.baris.push(bawaan(barisBaru())); return M;
}
const simpanDraf = () => { try { localStorage.setItem(kunciDraf(), JSON.stringify(M)); } catch (err) { /* penyimpanan penuh atau diblokir: abaikan */ } };
const peng = () => C.U().peng, tpl = (r) => C.tplDari(r.kode), hit = (r) => hitungGrid(r, M.kolom, peng(), tpl(r));
const tplMap = () => Object.fromEntries(C.U().proyek.map((t) => [normKode(t.kode || t.id), t]));
const baris = (id) => M.baris.find((r) => r.id === id);
const terpilih = () => (C.X.HP() ? [M.baris[M.aktif]].filter(Boolean) : M.baris.filter((r) => r.pilih));
const idKol = () => "k" + ++uid;
// Bawaan dari Pengaturan biaya: insentif per tipe unit dan komponen tambahan (kolom biaya; per hari x lama jalan 450 km/hari). Semua tetap bisa diubah per baris.
const insentifBawaan = (k) => angkaRp(((peng().insentifArmada) || {})[k]);
// Lama jalan = jarak sekali jalan (jarak PP / 2) per 450 km/hari; r.ax mencatat nilai otomatis per kolom agar hanya yang belum diubah user ikut dihitung ulang.
const hariJalan = (r) => Math.max(1, Math.ceil(desimal(r.jarak) / 2 / 450));
function bawaan(r) {
  const ins = insentifBawaan(r.armada), hari = hariJalan(r); r.ax = r.ax || {};
  if (ins && !angkaRp(r.insentif)) r.insentif = fmt(ins);
  ((peng().komponen) || []).forEach((c) => { if (!c.nama || !(c.nilai > 0)) return; let k = M.kolom.find((x) => (x.nama || "").trim() === c.nama); if (!k) { k = { id: idKol(), nama: c.nama }; M.kolom.push(k); } if (!angkaRp(r.x[k.id])) { r.x[k.id] = fmt(c.nilai * (c.satuan === "hari" ? hari : 1)); if (c.satuan === "hari") r.ax[k.id] = r.x[k.id]; } });
  return r;
}
// Jarak berubah: komponen "per hari" yang masih nilai otomatis dihitung ulang.
function segarHari(r) {
  const hari = hariJalan(r); r.ax = r.ax || {};
  ((peng().komponen) || []).forEach((c) => { if (c.satuan !== "hari" || !(c.nilai > 0)) return; const k = M.kolom.find((x) => (x.nama || "").trim() === c.nama); if (!k) return; const v = r.x[k.id]; if (!angkaRp(v) || v === r.ax[k.id]) { r.x[k.id] = fmt(c.nilai * hari); r.ax[k.id] = r.x[k.id]; } });
}

export function pasangKalk(konteks) {
  C = konteks; if (terpasang) return; terpasang = true;
  document.addEventListener("input", (ev) => {
    const t = ev.target, d = t.dataset || {}; if (!d.kc || !M) return;
    if (d.kc === "kolnama") { const k = M.kolom.find((c) => c.id === d.k); if (k) k.nama = t.value; }
    else if (d.x) { const r = baris(d.r); if (r) r.x[d.x] = t.value; }
    else { const r = baris(d.r); if (r) { r[d.kc] = t.value; if ((d.kc === "jarak" && r.aj) || (d.kc === "tol" && r.at)) { r[d.kc === "jarak" ? "aj" : "at"] = false; const b = t.parentElement.querySelector(".ujk-ba"); if (b) b.remove(); } if (d.kc === "jarak") { segarHari(r); $$(`[data-kc="x"][data-r="${r.id}"]`).forEach((i) => { if (i !== t && r.x[i.dataset.x] != null) i.value = r.x[i.dataset.x]; }); } } }
    segarHitung(); simpanDraf();
  });
  document.addEventListener("change", (ev) => {
    const t = ev.target, d = t.dataset || {}; if (!d.kc || !M) return; const r = baris(d.r); if (!r) return;
    if (d.kc === "pilih") r.pilih = t.checked;
    else if (d.kc === "armada") { const lama = insentifBawaan(r.armada); r.armada = t.value; if (!angkaRp(r.insentif) || angkaRp(r.insentif) === lama) r.insentif = insentifBawaan(r.armada) ? fmt(insentifBawaan(r.armada)) : ""; if (!adaTrailer(r.armada)) r.kontainer = ""; r.rasio = ""; Object.assign(r, tolAuto(r, r.armada, peng())); }
    else if (d.kc === "kode") { r.kode = normKode(t.value); t.value = r.kode; terapkanTpl(r); simpanDraf(); setTimeout(() => ulang(), 0); return; } // tunda gambar ulang: fokus sudah pindah ke sel berikutnya, nilai ketikan ada di state
    else if (d.kc === "jenis" || d.kc === "kontainer") r[d.kc] = t.value;
    else return;
    simpanDraf(); ulang();
  });
  document.addEventListener("keydown", (ev) => {
    const t = ev.target, d = t.dataset || {}; if (!d.cel || !M || ev.isComposing) return;
    const geser = (dr, dc) => { // pindah sel: dr baris, dc kolom
      const tr = t.closest("tr"); if (!tr) return; const baris = $$("tbody tr[data-r]", tr.closest("table")), i = baris.indexOf(tr);
      let tujuan;
      if (dr) { const b = baris[i + dr]; if (!b) { if (dr > 0) { tambahBaris(); } return; } tujuan = $(`[data-cel="${d.cel}"]`, b); }
      else { const sama = $$("[data-cel]", tr), j = sama.indexOf(t); tujuan = sama[j + dc]; }
      if (tujuan) { ev.preventDefault(); tujuan.focus(); if (tujuan.select) tujuan.select(); }
    };
    const isiTeks = t.tagName === "INPUT" && t.type !== "checkbox";
    if (ev.key === "Enter" && isiTeks) { ev.preventDefault(); geser(1, 0); }
    else if (ev.key === "ArrowDown" && t.tagName !== "SELECT") geser(1, 0);
    else if (ev.key === "ArrowUp" && t.tagName !== "SELECT") geser(-1, 0);
    else if (ev.key === "ArrowRight" && isiTeks && t.selectionStart === t.value.length) geser(0, 1);
    else if (ev.key === "ArrowLeft" && isiTeks && t.selectionStart === 0) geser(0, -1);
  });
}

// Kode project dikenal: kolom kosong terisi dari template; kolom tambahan template ikut ditambahkan (semua bisa diubah).
function terapkanTpl(r) {
  const t = tpl(r); if (!t) return; const k = t.komponen || {};
  ["mel", "tol", "insentif"].forEach((f) => { if (!angkaRp(r[f]) && k[f]) r[f] = fmt(k[f]); });
  (t.kolomTambahan || []).forEach((c) => { let kol = M.kolom.find((x) => (x.nama || "").trim() === c.nama); if (!kol) { kol = { id: idKol(), nama: c.nama }; M.kolom.push(kol); } if (!angkaRp(r.x[kol.id]) && c.nominal) r.x[kol.id] = fmt(c.nominal); });
  toast(`Template project <b>${e(r.kode)}</b> dipakai: nilai bawaan terisi, bisa diubah.`);
}
// Render ulang (struktur berubah) dengan fokus dikembalikan ke sel semula.
function ulang(fokus) {
  const a = fokus || (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.cel ? { c: document.activeElement.dataset.cel, r: document.activeElement.dataset.r } : null);
  const ak = document.activeElement, caret = ak && ak.selectionStart != null ? [ak.selectionStart, ak.selectionEnd, ak.value.length] : null;
  C.X.render(); if (a) setTimeout(() => { const el = $(`[data-cel="${a.c}"][data-r="${a.r}"]`); if (el) { el.focus(); if (caret) try { const n = el.value.length; if (n === caret[2]) el.setSelectionRange(caret[0], caret[1]); else el.setSelectionRange(n, n); /* ada ketikan baru: caret di akhir */ } catch (er) { /* tipe input tanpa caret */ } } }, 0);
}
function segarHitung() {
  M.baris.forEach((r) => { const h = hit(r), b = $(`[data-bbm="${r.id}"]`), t = $(`[data-tot="${r.id}"]`); if (b) b.textContent = fmt(h.bbm); if (t) t.textContent = fmt(h.total); });
  const j = $("#ujk-jml"); if (j) { const p = terpilih(); j.textContent = `${p.length} baris · ${rp(p.reduce((a, r) => a + hit(r).total, 0))}`; }
  const s = $("#ujk-struk"); if (s) s.innerHTML = strukIsi();
  $$("[data-ujk-n]").forEach((b) => { b.textContent = terpilih().length; });
}
function tambahBaris() { const a = M.baris[M.baris.length - 1]; M.baris.push(bawaan(barisBaru(a ? { kode: a.kode, armada: a.armada } : {}))); M.aktif = M.baris.length - 1; simpanDraf(); ulang(); setTimeout(() => { const el = $(`[data-cel="rute"][data-r="${M.baris[M.aktif].id}"]`); if (el) el.focus(); }, 30); }

// ---------- tampilan ----------
const bAuto = (r, f) => ((f === "jarak" && r.aj) || (f === "tol" && r.at) ? '<span class="ujk-ba" title="Diisi otomatis dari rute Google">auto</span>' : "");
const rpIn = (r, f, v, label, extra = "") => `<input data-kc="${f}" data-cel="${f}" data-r="${r.id}" data-ribuan-live inputmode="numeric" value="${e(v)}" placeholder="0" autocomplete="off" aria-label="${e(label)}" ${extra}>${bAuto(r, f)}`;
const pilArmada = (r) => `<select data-kc="armada" data-cel="armada" data-r="${r.id}" aria-label="Armada">${GRUP_BARU.map((g) => `<optgroup label="${g}">${ARMADA_BARU.filter((a) => a.grup === g).map((a) => `<option value="${a.k}" ${r.armada === a.k ? "selected" : ""}>${e(a.pendek)}</option>`).join("")}</optgroup>`).join("")}${armadaDari(r.armada).lama ? `<option value="${r.armada}" selected>${e(armadaDari(r.armada).nama)}</option>` : ""}</select>`;
const pilKont = (r) => adaTrailer(r.armada) ? `<select data-kc="kontainer" data-cel="kontainer" data-r="${r.id}" aria-label="Kontainer">${KONTAINER.map((k) => `<option value="${k.k}" ${r.kontainer === k.k ? "selected" : ""}>${e(k.n)}</option>`).join("")}</select>` : '<span class="ujk-na" title="Hanya untuk armada trailer">–</span>';
const pilJenis = (r) => `<select data-kc="jenis" data-cel="jenis" data-r="${r.id}" aria-label="Jenis tarif">${JENIS.map((j) => `<option value="${j.k}" ${jenisDari(r) === j.k ? "selected" : ""}>${j.n}</option>`).join("")}</select>`;
const xIn = (r, c, mati) => `<input data-kc="x" data-x="${c.id}" data-cel="x_${c.id}" data-r="${r.id}" data-ribuan-live inputmode="numeric" value="${e((r.x || {})[c.id] || "")}" placeholder="0" autocomplete="off" aria-label="${e(c.nama || "Kolom tambahan")}" ${mati ? "disabled" : ""}>`;
const teksIn = (r, f, ph, label, extra = "") => `<input data-kc="${f}" data-cel="${f}" data-r="${r.id}" value="${e(r[f])}" placeholder="${e(ph)}" autocomplete="off" aria-label="${e(label)}" ${extra}>`;
const desIn = (r, f, ph, label) => `<input data-kc="${f}" data-cel="${f}" data-r="${r.id}" inputmode="decimal" value="${e(r[f])}" placeholder="${e(ph)}" autocomplete="off" aria-label="${e(label)}">${bAuto(r, f)}`;
const kodeList = () => `<datalist id="ujk-kode-dl">${C.U().proyek.map((t) => `<option value="${e(normKode(t.kode || t.id))}">`).join("")}</datalist>`;
const phSolar = (r) => fmt(solarEfektif(r, peng())), phRasio = (r) => String(rasioEfektif(r, tpl(r), peng())).replace(".", ",");

function aksiBar() {
  const n = terpilih().length;
  const b = (t, ik, l, p) => `<button type="button" class="mr-btn ${p ? "mr-btn--utama" : ""}" data-aksi="uj-k-${t}" ${n ? "" : "disabled"}>${ikon(ik, 15)}${l}</button>`;
  return `<div class="ujk-aksi">${b("pdf", "file", "PDF")}${b("wa", "telp", "WhatsApp")}${b("email", "surat", "Email")}<button type="button" class="mr-btn" data-aksi="uj-k-tpl" ${n ? "" : "disabled"}>${ikon("salin", 15)}Simpan sebagai template project</button><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-k-master" ${n ? "" : "disabled"}>${ikon("plus", 15)}<span>Tambahkan <b data-ujk-n>${n}</b> ke master</span></button></div>`;
}
export function htmlKalk() {
  muat(); const U = C.U();
  const kol = M.kolom, tbody = M.baris.map((r) => { const h = hit(r), murni = jenisDari(r) === "murni";
    return `<tr data-r="${r.id}" class="${r.pilih ? "is-pilih" : ""}"><td class="ujk-c"><input type="checkbox" data-kc="pilih" data-cel="pilih" data-r="${r.id}" ${r.pilih ? "checked" : ""} aria-label="Pilih baris"></td>
      <td class="ujk-kode">${teksIn(r, "kode", "PRJ-…", "Kode project", 'list="ujk-kode-dl" style="text-transform:uppercase"')}</td><td class="ujk-rute">${teksIn(r, "rute", "Pick up → Tujuan", "Rute")}</td><td>${pilArmada(r)}</td><td>${pilKont(r)}</td><td>${pilJenis(r)}</td>
      <td class="ujk-n">${desIn(r, "jarak", "0", "Jarak PP km")}</td><td class="ujk-n">${rpIn(r, "solar", r.solar, "Solar per liter", `placeholder="${phSolar(r)}"`).replace('placeholder="0" ', "")}</td><td class="ujk-n">${desIn(r, "rasio", phRasio(r), "Rasio 1:")}</td>
      <td class="ujk-n ujk-auto" data-bbm="${r.id}">${fmt(h.bbm)}</td><td class="ujk-n">${rpIn(r, "mel", r.mel, "Mel/distribusi")}</td><td class="ujk-n ${murni ? "is-mati" : ""}">${rpIn(r, "insentif", r.insentif, "Insentif driver", murni ? "disabled" : "")}</td><td class="ujk-n">${rpIn(r, "tol", r.tol, "Tol")}</td>
      ${kol.map((c) => `<td class="ujk-n ${murni ? "is-mati" : ""}">${xIn(r, c, murni)}</td>`).join("")}<td></td>
      <td class="ujk-n ujk-tot" data-tot="${r.id}">${fmt(h.total)}</td><td class="ujk-c ujk-bt"><button type="button" class="mr-ikonbtn" data-aksi="uj-k-rute" data-r="${r.id}" title="Rute: hitung jarak dan tol" aria-label="Rute: hitung jarak dan tol">${ikon("pin", 16)}</button><button type="button" class="mr-ikonbtn" data-aksi="uj-k-semua" data-r="${r.id}" title="Hitung semua armada" aria-label="Hitung semua armada">${ikon("truk", 16)}</button><button type="button" class="mr-ikonbtn" data-aksi="uj-k-hapus" data-r="${r.id}" title="Hapus baris" aria-label="Hapus baris">${ikon("tong", 16)}</button></td></tr>`; }).join("");
  const p = terpilih();
  return `<div class="ujk"><div class="ujk-bar"><p class="mr-sub">Seperti Excel: ketik di sel, Enter ke bawah, panah untuk pindah. BBM dan Total otomatis; kalkulator tidak menyimpan ke master sebelum kamu menekan Tambahkan.</p>${aksiBar()}</div>
    <div class="mr-kartu ujk-wrap"><table class="ujk-grid"><thead><tr><th class="ujk-c"><input type="checkbox" data-aksi="uj-k-semua-pilih" ${M.baris.every((r) => r.pilih) ? "checked" : ""} aria-label="Pilih semua baris"></th><th>Kode project</th><th>Rute</th><th>Armada</th><th>Kontainer</th><th>Jenis</th><th>Jarak PP km</th><th>Solar/L</th><th>Rasio 1:</th><th>BBM (auto)</th><th>Mel/distribusi</th><th>Insentif driver</th><th>Tol</th>
      ${kol.map((c) => `<th class="ujk-hk"><input data-kc="kolnama" data-k="${c.id}" value="${e(c.nama)}" placeholder="Nama kolom" autocomplete="off" aria-label="Nama kolom tambahan"><button type="button" class="ujk-hx" data-aksi="uj-k-kolom-hapus" data-k="${c.id}" aria-label="Hapus kolom ${e(c.nama || "tambahan")}">${ikon("tutup", 12)}</button></th>`).join("")}
      <th><button type="button" class="ujk-plus" data-aksi="uj-k-kolom">+ Kolom</button></th><th>Total</th><th></th></tr></thead><tbody>${tbody}</tbody>
      <tfoot><tr><td colspan="${14 + kol.length}"><button type="button" class="ujk-plus" data-aksi="uj-k-baris">+ Baris</button></td><td colspan="3" class="ujk-jml"><span id="ujk-jml">${p.length} baris · ${rp(p.reduce((a, r) => a + hit(r).total, 0))}</span></td></tr></tfoot></table></div>${kodeList()}
    <p class="mr-hint ujk-hint">Solar dan rasio kosong = pakai pengaturan (atau template project). Jenis Murni hanya BBM, tol, dan mel. ${ikon("truk", 13)} = hitung semua armada untuk rute itu.</p></div>`;
}

// HP: form satu rute + struk; baris draf lain lewat daftar ringkas.
function strukIsi() {
  const r = M.baris[M.aktif]; if (!r) return ""; const h = hit(r), a = armadaDari(r.armada), tgl = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  return `<h4>Rincian Uang Jalan</h4><p class="ujk-struk__s">${e(kodeTampil(r.kode))} · ${e(a ? a.pendek : r.armada)}${r.kontainer ? " · " + e(KONTAINER.find((k) => k.k === r.kontainer).n) : ""} · ${e(tgl)}</p>${r.rute ? `<p class="ujk-struk__s">${e(r.rute)}</p>` : ""}
    ${h.baris.map((b) => `<div class="ujk-sr"><span>${e(b.n)}${b.k === "bbm" && h.liter ? `<small>${fmt(desimal(r.jarak))} km ÷ ${String(h.rasio).replace(".", ",")} = ${(Math.round(h.liter * 10) / 10).toLocaleString("id-ID")} L × ${rp(h.solar)}</small>` : ""}</span><b>${fmt(b.v)}</b></div>`).join("")}${h.pembulatan ? `<div class="ujk-sr"><span>Pembulatan</span><b>${h.pembulatan > 0 ? "+" : "−"}${fmt(Math.abs(h.pembulatan))}</b></div>` : ""}<div class="ujk-sr ujk-sr--t"><span>TOTAL</span><b>${rp(h.total)}</b></div>`;
}
export function htmlKalkHP() {
  muat(); const r = M.baris[M.aktif] || M.baris[0], U = C.U(), murni = jenisDari(r) === "murni";
  const f = (l, i) => `<label class="mr-f"><span>${l}</span>${i}</label>`, wrap = (i, suf) => `<div class="ujm-in">${i}${suf ? `<em>${suf}</em>` : ""}</div>`;
  const rpw = (i) => `<div class="ujm-in ujm-in--rp"><em>Rp</em>${i}</div>`;
  return `<div class="ujk ujk--hp"><div class="ujk-chips" role="tablist" aria-label="Baris draf">${M.baris.map((b, i) => `<button type="button" class="mr-m-chip ${i === M.aktif ? "is-on" : ""}" data-aksi="uj-k-aktif" data-i="${i}" role="tab" aria-selected="${i === M.aktif}">${i + 1} · ${e(kodeTampil(b.kode))}${b.rute ? " · " + e(b.rute.slice(0, 14)) : ""}</button>`).join("")}<button type="button" class="mr-m-chip" data-aksi="uj-k-baris">+ Baris</button></div>
    <section class="mr-m-box ujk-form"><div class="mr-form">${f("Kode project", wrap(teksIn(r, "kode", "PRJ-IND01", "Kode project", 'list="ujk-kode-dl" style="text-transform:uppercase"')))}${f("Armada", `<div class="ujm-in">${pilArmada(r)}</div>`)}
      <div class="mr-f--lebar">${f("Rute", wrap(teksIn(r, "rute", "Pick up → Tujuan", "Rute")))}</div>${adaTrailer(r.armada) ? f("Kontainer <em class=\"ujm-opsi\">opsional</em>", `<div class="ujm-in">${pilKont(r)}</div>`) : ""}${f("Jenis tarif", `<div class="ujm-in">${pilJenis(r)}</div>`)}
      ${f("Jarak PP", wrap(desIn(r, "jarak", "0", "Jarak PP km"), "km"))}${f("Solar/L", rpw(rpIn(r, "solar", r.solar, "Solar per liter", `placeholder="${phSolar(r)}"`).replace('placeholder="0" ', "")))}${f("Rasio 1:", wrap(desIn(r, "rasio", phRasio(r), "Rasio")))}
      ${f("Mel/distribusi", rpw(rpIn(r, "mel", r.mel, "Mel/distribusi")))}${f("Insentif driver", rpw(rpIn(r, "insentif", r.insentif, "Insentif driver", murni ? "disabled" : "")))}${f("Tol", rpw(rpIn(r, "tol", r.tol, "Tol")))}
      ${M.kolom.map((c) => `<label class="mr-f"><span class="ujk-kn"><input data-kc="kolnama" data-k="${c.id}" value="${e(c.nama)}" placeholder="Nama kolom" autocomplete="off" aria-label="Nama kolom tambahan"><button type="button" class="ujk-hx" data-aksi="uj-k-kolom-hapus" data-k="${c.id}" aria-label="Hapus kolom">${ikon("tutup", 12)}</button></span>${rpw(xIn(r, c, murni))}</label>`).join("")}</div>
      <button type="button" class="ujk-plus" data-aksi="uj-k-kolom">+ Tambah kolom biaya</button>
      <div class="ujk-hp-aksi"><button type="button" class="mr-btn mr-btn--utama" data-aksi="uj-k-rute" data-r="${r.id}">${ikon("pin", 15)}Hitung jarak &amp; tol</button><button type="button" class="mr-btn" data-aksi="uj-k-semua" data-r="${r.id}">${ikon("truk", 15)}Hitung semua armada</button><button type="button" class="mr-btn" data-aksi="uj-k-hapus" data-r="${r.id}">${ikon("tong", 15)}Hapus baris</button></div></section>
    <section class="mr-m-box ujk-struk"><div id="ujk-struk">${strukIsi()}</div>${aksiBar()}</section>${kodeList()}</div>`;
}

// ---------- aksi ----------
const unduh = (blob, nama) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
async function bagikan(jenis) {
  const rows = terpilih(); if (!rows.length) return toast("Centang minimal satu baris.", "bahaya");
  const teks = teksRingkas(rows, M.kolom, peng(), tplMap(), new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }));
  let blob, peta = null, galat = "", diambil = false;
  if (C.X.S.kelola) { // hanya yang boleh hitung rute yang mengambil peta
    diambil = true; toast("Menyiapkan peta…"); const info = document.querySelector("#mr-toasts .mr-toast:last-child"); ({ peta, galat } = await ambilPetaBaris(rows)); if (info) info.remove();
    if (galat) toast(`<b>Peta rute tidak disertakan.</b><br>${e(galat)}`, "bahaya");
  }
  if (window.PdfAksen) await window.PdfAksen.siapLogo(); // logo asli siap sebelum PDF digambar
  try { blob = buatPdfRincian(rows, M.kolom, peng(), tplMap(), C.X.S.user && C.X.S.user.email ? C.X.S.namaOleh(C.X.S.user.email, C.X.S.user.displayName) : "", galat ? null : peta).output("blob"); } catch (err) { return toast(`<b>PDF gagal dibuat.</b><br>${e(err.message || err)}`, "bahaya"); }
  const nama = namaFilePdf();
  if (jenis === "pdf") return unduh(blob, nama);
  const kirim = async () => {
    const file = new File([blob], nama, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: "Rincian Uang Jalan", text: teks }); return; } catch (err) { if (err && err.name === "AbortError") return; } }
    unduh(blob, nama);
    if (jenis === "wa") { window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank"); toast("WhatsApp dibuka. <b>Lampirkan PDF yang baru diunduh</b> sebelum mengirim."); }
    else { window.open(`mailto:?subject=${encodeURIComponent("Rincian Uang Jalan" + (rows.length === 1 ? " " + (rows[0].rute || "") : ""))}&body=${encodeURIComponent(teks)}`, "_blank"); toast("Email dibuka. <b>Lampirkan PDF yang baru diunduh</b> dan isi penerimanya."); }
  };
  // Setelah menunggu peta, gestur klik sudah hilang (iOS/Chrome memblokir share dan window.open): lanjut lewat klik baru.
  if (diambil) toast("<b>PDF siap.</b> Ketuk Bagikan untuk melanjutkan.", "ok", { durasi: 30000, aksi: { teks: "Bagikan", fn: kirim } }); else await kirim();
}
// Baris master dibuka di kalkulator (mis. hasil impor yang ingin dirinci).
export function bukaDiKalk(m) {
  muat(); const x = {}, lain = m.lain || [];
  lain.forEach((c) => { let k = M.kolom.find((q) => (q.nama || "").trim() === c.nama); if (!k) { k = { id: idKol(), nama: c.nama }; M.kolom.push(k); } x[k.id] = fmt(angkaRp(c.v)); });
  const s = (v) => (angkaRp(v) ? fmt(angkaRp(v)) : "");
  M.baris.push(bawaan(barisBaru({ kode: kodeTampil(m.kodeProject), rute: m.rute, armada: m.armada, kontainer: m.kontainer || "", jenis: jenisDari(m), jarak: m.jarak ? String(m.jarak).replace(".", ",") : "", solar: s(m.solar), rasio: m.rasio ? String(m.rasio).replace(".", ",") : "", mel: s(m.mel), tol: s(m.tol), insentif: s((m.opsi || {}).insentif), x })));
  M.aktif = M.baris.length - 1; simpanDraf(); C.tutupMenu();
}
export function aksiKalk(a, el) {
  muat(); const r = baris(el.dataset.r), t = a.slice(5);
  if (t === "baris") tambahBaris();
  else if (t === "hapus") { M.baris = M.baris.filter((x) => x.id !== el.dataset.r); if (!M.baris.length) M.baris.push(barisBaru()); M.aktif = Math.min(M.aktif, M.baris.length - 1); simpanDraf(); C.X.render(); }
  else if (t === "kolom") { M.kolom.push({ id: idKol(), nama: "" }); simpanDraf(); C.X.render(); setTimeout(() => { const i = $$('[data-kc="kolnama"]').pop(); if (i) i.focus(); }, 30); }
  else if (t === "kolom-hapus") { M.kolom = M.kolom.filter((c) => c.id !== el.dataset.k); M.baris.forEach((b) => delete b.x[el.dataset.k]); simpanDraf(); C.X.render(); }
  else if (t === "semua" && r) { const i = M.baris.indexOf(r); M.baris.splice(i, 1, ...semuaArmada(r, () => "b" + ++uid, peng(), tplMap())); M.aktif = i + ARMADA_BARU.findIndex((x) => x.k === r.armada); simpanDraf(); C.X.render(); toast("Salinan tiap armada dibuat. <b>Centang yang dipakai</b>; baris asal sudah tercentang."); }
  else if (t === "semua-pilih") { const v = el.checked; M.baris.forEach((b) => { b.pilih = v; }); simpanDraf(); C.X.render(); }
  else if (t === "rute" && r) bukaRute({ r, peng: peng(), terapkan: ({ jarak, tol, tolGol1, polyline, jarakKm }) => { r.jarak = String(jarak); r.aj = true; if (polyline && polyline.length < 8000) { r.pl = polyline; r.plTeks = r.rute; r.plKm = jarakKm; } else { delete r.pl; } segarHari(r); if (tol !== null) { r.tol = fmt(tol); r.at = true; r.tolGol1 = tolGol1; } simpanDraf(); C.X.render(); toast(tol === null ? "Jarak PP terisi. <b>Tol diisi manual</b>: Google tidak memberi tarif." : tol === 0 ? "Jarak PP terisi. Rute bebas tol: tol Rp0." : "Jarak PP dan tol terisi dari rute.", "ok"); } });
  else if (t === "aktif") { M.aktif = +el.dataset.i; simpanDraf(); C.X.render(); }
  else if (t === "pdf" || t === "wa" || t === "email") bagikan(t);
  else if (t === "tpl") { const p = terpilih()[0]; if (p) C.simpanTpl(p, M.kolom, p.kode); }
  else if (t === "master") { const p = terpilih(); if (p.length) C.tambah(p, M.kolom); }
}
