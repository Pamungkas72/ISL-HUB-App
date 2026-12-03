// Master Rute > Tarif vendor (desain C per vendor): cost vendor AKTUAL dari job Daily Job selesai (mr_tarif_vendor), bukan tarif quotation Master Rate.
// Kesepakatan: docs/kesepakatan/tarif-vendor.md. Hanya master/admin (X.S.kelola). Ditulis server; di sini master/admin hanya memeriksa kenaikan dan memetakan kota.
import { ikon } from "./ikon.js";
import { e, $, tgl, toast, bukaLayer, tutupLayer } from "./ui.js";
import { rp } from "./uang-jalan-hitung.js";
import { normKota } from "./cocok-kota.js";
import { siapkanJual } from "./master-rute-harga.js";

const UNIT = { bv: "Blind Van", cde: "CDE", cdd: "CDD", fu: "Fuso", tr: "Tronton", te: "Trailer Engkel", tt: "Trailer Tronton" };
const DIVISI = { distribusi: "Distribusi", trailer: "Trailer" };
const ALASAN = ["Salah input", "Biaya tambahan sekali", "Lainnya"];
const HARI90 = 90 * 864e5;

let X = null;
const T = { muat: "belum", pesan: "", tv: [], ok: [], wil: [], f: { cari: "", unit: "", div: "", cek: false } };
const fmt = (n) => Math.round(n || 0).toLocaleString("id-ID");
const jt = (n) => (n / 1e6).toFixed(2).replace(/0$/, "").replace(/\.0$/, "").replace(".", ",") + " jt";
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); // hanya untuk pencarian layar
const normV = (s) => String(s || "").toLowerCase().replace(/\b(pt|cv|ud)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
const pendek = (n) => String(n || "").replace(/^Kabupaten\s+/i, "Kab. ");
const nama = (kode, teks) => { const w = T.wil.find((x) => x.kode === kode); return w ? pendek(w.nama) : teks || "—"; };
const namaAkun = () => X.S.namaOleh(X.S.user.email, X.S.user.displayName);

export function pasangTV(konteks) {
  X = konteks.X; if (pasangTV.sudah) return; pasangTV.sudah = true;
  document.addEventListener("input", (ev) => {
    if (ev.target.id !== "tv-cari") return; const p = ev.target.selectionStart; T.f.cari = ev.target.value; X.render();
    const i = $("#tv-cari"); if (i) { i.focus(); try { i.setSelectionRange(p, p); } catch (err) { /* abaikan */ } }
  });
  document.addEventListener("change", (ev) => { const k = ev.target.dataset && ev.target.dataset.tv; if (k === "unit" || k === "div") { T.f[k] = ev.target.value; X.render(); } });
}
export async function muatTV(paksa = false) {
  if (!X || !X.S.kelola || (!paksa && T.muat !== "belum")) return;
  T.muat = "memuat"; X.render();
  try {
    const [d, w] = await Promise.all([X.DB.muatTarifVendorMR(), fetch("data/wilayah-kabkota.json").then((r) => (r.ok ? r.json() : [])).catch(() => [])]);
    T.tv = d.tv; T.ok = d.ok; T.wil = Array.isArray(w) ? w : []; T.muat = "siap"; siapkanJual().then(() => X.render()).catch(() => {});
  } catch (err) { T.muat = "gagal"; T.pesan = err.message || String(err); }
  X.render();
}

// ---------- hitungan ----------
const vendorMaster = () => { const m = new Map(); (X.S.vendor || []).forEach((v) => [v.nama, v.namaLengkap, v.alias].forEach((n) => { const k = normV(n); if (k && !m.has(k)) m.set(k, v); })); return m; };
const cariVendor = (m, r) => m.get(normV(r.vendorNorm)) || m.get(normV(r.vendor)) || null;
const hariTop = (v) => { if (!v) return 0; const t = Object.values(v.topPerLini || {}).map(Number).filter((n) => n > 0); if (t.length) return Math.max(...t); const k = String(v.terminBayar || "").match(/(\d+)/); return k ? +k[1] : 0; };
const picAda = (v) => ((v && v.pic) || []).find((p) => String(p.telepon || "").trim()) || null;
const waNomor = (t) => { const d = String(t).replace(/\D/g, ""); return d.startsWith("62") ? d : d.startsWith("0") ? "62" + d.slice(1) : "62" + d; };
const urut = (a, b) => String(a.tgl).localeCompare(String(b.tgl)) || String(a.id).localeCompare(String(b.id));
const rute = (r) => `${nama(r.asalKode, r.asalTeks)} → ${nama(r.tujuanKode, r.tujuanTeks)}`;
const sah = (r) => r.status !== "dikecualikan";
const dikenal = (r) => r.asalKode && r.tujuanKode;
function statRute(recs) {
  const s = [...recs].sort(urut), c = s.map((r) => Number(r.cost) || 0), l = s[s.length - 1];
  return { recs: s, last: l, cost: c[c.length - 1], min: Math.min(...c), max: Math.max(...c), avg: Math.round(c.reduce((a, b) => a + b, 0) / c.length), trip: s.length, tgl: l.tgl, cek: s.find((r) => r.status === "perlu-cek") || null, unit: l.unit, divisi: l.divisi, asal: nama(l.asalKode, l.asalTeks), tujuan: nama(l.tujuanKode, l.tujuanTeks) };
}
function hargaJual(st) { const h = window.ISLMasterRute && window.ISLMasterRute.hargaJual; if (!h) return 0; try { const j = h(st.last.asalTeks || st.asal, st.tujuan, st.unit); return j ? j.v : 0; } catch (err) { return 0; } }
const cocokCari = (r, q) => !q || norm(`${r.vendor} ${r.asalTeks} ${r.tujuanTeks} ${nama(r.asalKode)} ${nama(r.tujuanKode)}`).includes(q);
function kelompok(saring = true) {
  const m = vendorMaster(), q = norm(T.f.cari), f = T.f, g = new Map();
  T.tv.filter((r) => sah(r) && dikenal(r) && (!saring || ((!f.unit || r.unit === f.unit) && (!f.div || r.divisi === f.div) && cocokCari(r, q)))).forEach((r) => {
    const v = cariVendor(m, r), k = v ? v.id : "n:" + r.vendorNorm; if (!g.has(k)) g.set(k, { k, v, nama: v ? v.nama || v.namaLengkap : r.vendor, norm: r.vendorNorm, map: new Map(), recs: [] });
    const x = g.get(k), rk = `${r.asalKode}|${r.tujuanKode}|${r.unit}`; (x.map.get(rk) || x.map.set(rk, []).get(rk)).push(r); x.recs.push(r);
  });
  return [...g.values()].map((x) => {
    const rows = [...x.map.values()].map(statRute).filter((s) => !f.cek || s.cek).sort((a, b) => !!b.cek - !!a.cek || b.trip - a.trip);
    const last = [...x.recs].sort(urut).pop(); return { ...x, rows, trip: rows.reduce((t, s) => t + s.trip, 0), bayar: last ? last.bayar : "" };
  }).filter((x) => x.rows.length).sort((a, b) => b.trip - a.trip);
}
const daftarCek = () => T.tv.filter((r) => r.status === "perlu-cek").sort((a, b) => urut(b, a));
function belumDikenal() { // satu baris per teks kota yang belum cocok kab/kota
  const g = new Map(), m = vendorMaster();
  T.tv.filter((r) => sah(r) && !dikenal(r)).forEach((r) => [["asal", r.asalKode, r.asalTeks], ["tujuan", r.tujuanKode, r.tujuanTeks]].forEach(([sisi, kode, teks]) => {
    const tn = normKota(teks); if (kode || !tn) return; const x = g.get(tn) || g.set(tn, { tn, teks, daftar: [], vendors: new Set(), recs: [] }).get(tn);
    x.daftar.push({ id: r.id, sisi }); x.recs.push(r); const v = cariVendor(m, r); x.vendors.add(v ? v.nama || v.namaLengkap : r.vendor);
  }));
  return [...g.values()].map((x) => ({ ...x, last: [...x.recs].sort(urut).pop() })).sort((a, b) => b.recs.length - a.recs.length);
}

// ---------- tampilan ----------
const pic = (v, namaV) => { const p = picAda(v); return p ? `<span class="tv-pic"><span data-no-i18n>${e(p.nama || "—")} · <small>${e(p.telepon)}</small></span><a class="tv-wa" href="https://wa.me/${waNomor(p.telepon)}" target="_blank" rel="noopener" aria-label="WhatsApp ${e(p.nama || namaV)}" data-no-i18n>● WA</a></span>`
  : `<span class="tv-pic"><span class="mr-tag">Kontak kosong</span>${v ? `<span aria-hidden="true">·</span><button type="button" class="mr-link" data-aksi="vendor-edit" data-k="${e(v.id)}">Lengkapi kontak</button>` : ""}</span>`; };
const margin = (j, c) => { if (!(j > 0) || !(c > 0)) return ""; const m = Math.round((j - c) / j * 100); return `<span class="mr-tag tv-m ${m >= 12 ? "tv-m--ok" : m >= 6 ? "tv-m--r" : "tv-m--bad"}">margin ${m}%</span>`; };
const naik = (r) => { const n = r.naik || {}, p = Number(n.persen); return `naik ${rp(n.selisih || r.cost - (n.lama || 0))} (+${p && p < 0.1 ? "<0,1" : (Math.round(p * 10) / 10).toString().replace(".", ",")}%)`; };
const arah = (r) => (r.cost > r.pencilan.median ? "atas" : "bawah"); // pencilan: pengiriman pertama jauh dari median tarif terkonfirmasi vendor lain
const tagCek = (r) => (!r ? "" : r.pencilan ? `<span class="mr-tag tv-bad" title="${e(rp(r.pencilan.median))}">Perlu cek · jauh di ${arah(r)} median</span>` : `<span class="mr-tag tv-bad" title="${e(rp((r.naik || {}).lama || 0))}">Perlu cek · ${e(naik(r))}</span>`);
const alasanH = (a) => { const i = String(a || "").indexOf(": "); return i < 0 ? `<span>${e(a)}</span>` : `<span>${e(a.slice(0, i))}</span><span data-no-i18n>: ${e(a.slice(i + 2))}</span>`; };
const tagBayar = (g) => { const h = hariTop(g.v); return h ? `<span class="mr-tag tv-top">TOP ${h} hari</span>` : g.bayar === "top" ? '<span class="mr-tag tv-top">TOP</span>' : '<span class="mr-tag tv-ok">Cash</span>'; };
const rnama = (st) => `<span data-no-i18n>${e(st.asal)} → ${e(st.tujuan)}</span>`;
function barisKartu(st, hp) {
  const j = hargaJual(st), mt = margin(j, st.cost);
  if (hp) return `<div class="tv-row"><div class="tv-row__a"><b>${rnama(st)}</b><b>${rp(st.cost)}</b></div><div class="tv-row__b"><span class="mr-tag mr-tag--jenis">${e(UNIT[st.unit] || st.unit)}</span><span class="mr-tag">${e(DIVISI[st.divisi] || st.divisi)}</span>${mt}${tagCek(st.cek)}</div><div class="mr-sub">${`${jt(st.min)}–${jt(st.max)} · rata ${jt(st.avg)} · ${st.trip} trip · ${e(tgl(st.tgl))}`}</div></div>`;
  return `<tr><td><b>${rnama(st)}</b>${st.cek ? `<div>${tagCek(st.cek)}</div>` : ""}</td><td><span class="mr-tag mr-tag--jenis">${e(UNIT[st.unit] || st.unit)}</span></td><td class="tv-n"><b>${rp(st.cost)}</b></td><td class="tv-n">${jt(st.min)}–${jt(st.max)}</td><td class="tv-n">${rp(st.avg)}</td><td class="tv-n">${st.trip}</td><td>${e(tgl(st.tgl))}</td><td class="tv-n">${j ? `${jt(j)} ${mt}` : "—"}</td></tr>`;
}
const kartu = (g, hp) => { const tam = g.rows.slice(0, 2);
  return `<section class="mr-kartu tv-kartu" data-tv-vendor="${e(g.k)}"><div class="tv-kartu__h"><div><b class="tv-kartu__n" data-no-i18n>${e(g.nama)}</b><div class="tv-tags">${tagBayar(g)}<span class="mr-tag">${g.rows.length} rute · ${g.trip} trip</span></div></div><div class="tv-kartu__p">${pic(g.v, g.nama)}</div></div>
  ${hp ? tam.map((s) => barisKartu(s, true)).join("") : `<div class="tv-tabel"><table class="mr-table"><thead><tr><th>Rute</th><th>Unit</th><th class="tv-n">Cost terakhir</th><th class="tv-n">Rentang</th><th class="tv-n">Rata-rata</th><th class="tv-n">Trip</th><th>Tanggal terakhir</th><th class="tv-n">Harga jual</th></tr></thead><tbody>${tam.map((s) => barisKartu(s, false)).join("")}</tbody></table></div>`}
  <button type="button" class="mr-link tv-semua" data-aksi="uj-v-detail" data-k="${e(g.k)}">Lihat semua ${g.rows.length} rute &amp; riwayat ›</button></section>`; };
function panelCek(hp) {
  const L = daftarCek(); if (!L.length) return ""; const m = vendorMaster();
  return `<section class="mr-kartu tv-cek" data-tv-cek><b>Perlu cek (${L.length})</b><p class="mr-sub">Cost pengiriman selesai naik dari tarif terakhir yang dikonfirmasi (berapa pun), atau pengiriman pertama yang jauh dari median tarif vendor lain di rute dan unit sama. Master/admin diberi tahu lewat notifikasi dan email; salah ketik bisa dikecualikan.</p>
  ${L.map((r) => { const v = cariVendor(m, r), n = r.naik || {}; return `<div class="tv-row" data-tv-cek-id="${e(r.id)}"><div class="tv-cek__i"><div><b data-no-i18n>${e(v ? v.nama || v.namaLengkap : r.vendor)}</b> <span class="mr-tag mr-tag--jenis">${e(UNIT[r.unit] || r.unit)}</span><div><b data-no-i18n>${e(rute(r))}</b></div><div>${r.pencilan ? `<b>${rp(r.cost)}</b> <span class="mr-tag tv-bad">jauh di ${arah(r)} median vendor lain (${rp(r.pencilan.median)})</span>` : `${rp(n.lama || 0)} → <b>${rp(r.cost)}</b> <span class="mr-tag tv-bad">${e(naik(r))}</span>`}</div><div class="mr-sub" data-no-i18n>${e(tgl(r.tgl))} · ${e(r.noDo || "—")} · ${e(r.customer || "—")}</div><div class="tv-tags">${pic(v, r.vendor)}</div></div>
  <div class="tv-aksi"><button type="button" class="mr-btn mr-btn--utama mr-btn--kecil" data-aksi="uj-v-konfirmasi" data-k="${e(r.id)}">${r.pencilan ? "Konfirmasi tarif" : "Konfirmasi kenaikan"}</button><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-v-tolak" data-k="${e(r.id)}">${r.pencilan ? "Kecualikan" : "Bukan kenaikan"}</button></div></div></div>`; }).join("")}</section>`;
}
function panelBelum() {
  const L = belumDikenal(); if (!L.length) return "";
  return `<section class="mr-kartu tv-belum" data-tv-belum><b>Rute belum dikenali (${L.length})</b><p class="mr-sub">Teks kota bebas di Daily Job belum cocok dengan kab/kota Master Rute, jadi tarifnya belum masuk daftar di atas. Petakan agar ikut terhitung.</p>
  ${L.map((x) => `<div class="tv-row"><div class="tv-cek__i"><div><b>“<span data-no-i18n>${e(x.teks)}</span>”</b> <span class="mr-tag tv-bad">belum dikenali</span><div class="mr-sub" data-no-i18n>${e([...x.vendors].join(", "))} · ${x.recs.length} trip · ${rp(x.last.cost)} · ${e(tgl(x.last.tgl))}</div></div><div class="tv-aksi"><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-v-petakan" data-k="${e(x.tn)}">Petakan</button></div></div></div>`).join("")}</section>`;
}
const chip = (aksi, v, t, on) => `<button type="button" class="mr-btn mr-btn--kecil tv-chip ${on ? "is-aktif" : ""}" data-aksi="${aksi}" data-v="${e(v)}" aria-pressed="${on}">${t}</button>`;
function toolbar(hp, nCek) {
  const f = T.f, cari = `<label class="mr-cari mr-cari--bar tv-cari">${ikon("cari", 16)}<input id="tv-cari" type="search" placeholder="Cari vendor / asal / tujuan" value="${e(f.cari)}" autocomplete="off" aria-label="Cari vendor, asal, tujuan"></label>`;
  const eks = `<button type="button" class="mr-btn" data-aksi="uj-v-ekspor" ${T.tv.some(sah) ? "" : "disabled"}>${ikon("download", 16)}Ekspor Excel</button>`, cekB = `<button type="button" class="mr-btn mr-btn--kecil tv-chip ${f.cek ? "is-aktif" : ""}" data-aksi="uj-v-cekchip" aria-pressed="${f.cek}">Perlu cek (${nCek})</button>`;
  if (hp) return `<div class="tv-bar">${cari}${eks}</div><div class="tv-chips">${chip("uj-v-unit", "", "Semua unit", !f.unit)}${Object.entries(UNIT).map(([k, n]) => chip("uj-v-unit", k, e(n), f.unit === k)).join("")}</div><div class="tv-chips">${chip("uj-v-div", "", "Semua divisi", !f.div)}${Object.entries(DIVISI).map(([k, n]) => chip("uj-v-div", k, n, f.div === k)).join("")}${cekB}</div>`;
  return `<div class="tv-bar">${cari}<select class="mr-select" data-tv="unit" aria-label="Tipe unit"><option value="">Semua tipe unit</option>${Object.entries(UNIT).map(([k, n]) => `<option value="${k}" ${f.unit === k ? "selected" : ""}>${e(n)}</option>`).join("")}</select><select class="mr-select" data-tv="div" aria-label="Divisi"><option value="">Divisi: semua</option>${Object.entries(DIVISI).map(([k, n]) => `<option value="${k}" ${f.div === k ? "selected" : ""}>${n}</option>`).join("")}</select>${cekB}<span class="mr-ruang"></span>${eks}</div>`;
}
const kpi = (G, hp) => {
  const rutaN = G.reduce((t, g) => t + g.rows.length, 0), batas = Date.now() - HARI90, trip = G.reduce((t, g) => t + g.recs.filter((r) => new Date(r.tgl).getTime() >= batas).length, 0), tanpa = G.filter((g) => !picAda(g.v)).length;
  const L = [[`${rutaN}${hp ? ` rute · ${G.length} vendor` : ""}`, hp ? `${trip} trip selesai (90 hari)` : "Rute aktif"], hp ? [`${tanpa} vendor`, "tanpa kontak PIC"] : [G.length, "Vendor"], ...(hp ? [] : [[trip, "Trip vendor selesai (90 hari)"], [tanpa, "Vendor tanpa kontak"]])];
  return `<div class="tv-kpi ${hp ? "tv-kpi--hp" : ""}">${L.map(([b, s], i) => `<div><b ${tanpa && s.match(/kontak/) ? 'class="tv-warn"' : ""}>${b}</b><small>${s}</small></div>`).join("")}</div>`;
};
const kosong = (j, t, reset) => `<div class="mr-kosong">${ikon("truk", 28)}<p><b>${j}</b><br>${t}</p>${reset ? '<button type="button" class="mr-btn" data-aksi="uj-v-reset">Reset filter</button>' : ""}</div>`;
export function htmlTV(hp) {
  if (!X.S.kelola) return "";
  if (T.muat === "belum") setTimeout(muatTV, 0);
  if (T.muat === "gagal") return `<div class="mr-banner mr-banner--bahaya">${ikon("peringatan")}<div><strong>Tarif vendor gagal dimuat.</strong> ${e(T.pesan)}</div></div><div class="mr-kosong">${ikon("truk", 28)}<p>Tarif vendor belum termuat.</p><button type="button" class="mr-btn" data-aksi="uj-v-muat">Coba lagi</button></div>`; // tombol tetap ada setelah banner hilang sendiri
  if (T.muat !== "siap") return `<div class="mr-kosong">${ikon("riwayat", 28)}<p>Memuat tarif vendor…</p></div>`;
  const G = kelompok(), nCek = daftarCek().length, semua = T.tv.some(sah) || nCek || belumDikenal().length, filter = T.f.cari || T.f.unit || T.f.div || T.f.cek;
  const isi = !semua ? kosong("Belum ada pengiriman vendor selesai", "Tarif muncul otomatis setelah Daily Job trucking dengan truk vendor ditandai selesai.") : G.length ? G.map((g) => kartu(g, hp)).join("") : kosong("Tidak ada tarif yang cocok", "Ubah kata kunci atau filter.", filter);
  return `<div class="tv" data-tv-hal>${panelCek(hp)}${kpi(G, hp)}${toolbar(hp, nCek)}${isi}${panelBelum()}<p class="mr-sub tv-cat">Dari pengiriman Daily Job yang selesai · hanya master/admin.</p></div>`;
}

// ---------- riwayat vendor (panel di desktop, sheet dari bawah di HP) ----------
const bukaRiw = () => new Set([...document.querySelectorAll(".tv-riw .tv-det[open]")].map((d) => d.dataset.rk)); // lipatan yang terbuka, dipulihkan setelah aksi
function bukaRiwayat(k, terbuka = null) {
  const g = kelompok(false).find((x) => x.k === k); if (!g) return;
  const m = vendorMaster(), semua = T.tv.filter((r) => dikenal(r) && ((cariVendor(m, r) || {}).id || "n:" + r.vendorNorm) === g.k);
  const per = new Map(); semua.forEach((r) => { const rk = `${r.asalKode}|${r.tujuanKode}|${r.unit}`; (per.get(rk) || per.set(rk, []).get(rk)).push(r); });
  const rows = [...per.entries()].map(([rk, rs]) => ({ rk, ...statRute(rs.filter(sah).length ? rs.filter(sah) : rs), semua: [...rs].sort((a, b) => urut(b, a)) })).sort((a, b) => !!b.cek - !!a.cek || b.trip - a.trip);
  const p = bukaLayer(`<div class="mr-panel__kepala"><div><h2 data-no-i18n>${e(g.nama)}</h2><div class="tv-tags">${tagBayar(g)}<span class="mr-tag">${g.rows.length} rute · ${g.trip} trip</span></div><div class="tv-tags">${pic(g.v, g.nama)}</div></div><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></div>
    <div class="mr-panel__isi tv-riw"><button type="button" class="mr-btn mr-btn--kecil" data-aksi="uj-v-ekspor-v" data-k="${e(g.k)}">${ikon("download", 15)}Ekspor riwayat vendor</button>
    ${rows.map((s, i) => `<details class="tv-det" data-rk="${e(s.rk)}" ${(terbuka ? terbuka.has(s.rk) : i === 0) ? "open" : ""}><summary><span><b>${rnama(s)}</b> <span class="mr-tag mr-tag--jenis">${e(UNIT[s.unit] || s.unit)}</span> <span class="mr-tag">${e(DIVISI[s.divisi] || s.divisi)}</span></span><span class="tv-det__r"><b>${rp(s.cost)}</b><small>${jt(s.min)}–${jt(s.max)} · ${s.trip} trip</small></span></summary>
      <div class="mr-sub">Riwayat pengiriman (${s.semua.length} trip)</div>${s.semua.map((r) => `<div class="tv-h ${sah(r) ? "" : "is-kecuali"}"><span data-no-i18n>${e(tgl(r.tgl))} · ${e(r.customer || "—")}</span><b>${rp(r.cost)}</b><span class="mr-sub"><span class="mr-tag">${e(DIVISI[r.divisi] || r.divisi)}</span> <span data-no-i18n>${e(r.noDo || "—")}</span>${sah(r) ? "" : ` <span class="mr-tag tv-bad">Dikecualikan</span>`}</span>${sah(r) ? "" : `<span class="mr-sub tv-h__a"><span>Alasan:</span> ${alasanH(r.alasan || "—")}</span>`}<span class="tv-h__aksi"><button type="button" class="mr-btn mr-btn--kecil" data-aksi="${sah(r) ? "uj-v-kecuali" : "uj-v-pakai"}" data-k="${e(r.id)}" data-g="${e(g.k)}">${sah(r) ? "Kecualikan" : "Pakai lagi"}</button></span></div>`).join("")}</details>`).join("")}</div>`, { lebar: "tv" });
  return p;
}

// ---------- aksi ----------
const catatan = (r) => T.tv.find((x) => x.id === r.id);
async function konfirmasi(id) {
  const r = T.tv.find((x) => x.id === id); if (!r) return;
  try {
    const tulis = await X.DB.konfirmasiKenaikanMR(r, { oleh: X.S.user.email, nama: namaAkun() });
    r.status = "ok"; r.dicekOleh = namaAkun(); const k = X.DB.kunciTarifOkMR(r), o = T.ok.find((x) => x.id === k);
    if (tulis) { if (o) Object.assign(o, { cost: r.cost, tgl: r.tgl, jobId: r.jobId || r.id, rute: X.DB.ruteTarifMR(r) }); else T.ok.push({ id: k, cost: r.cost, tgl: r.tgl, jobId: r.jobId || r.id, rute: X.DB.ruteTarifMR(r) }); }
    toast(r.pencilan ? "<b>Tarif dikonfirmasi.</b><br>Jadi tarif terkonfirmasi vendor ini." : "<b>Kenaikan dikonfirmasi.</b><br>Tarif baru jadi tarif terkonfirmasi."); X.render();
  } catch (err) { toast(`<b>Konfirmasi gagal.</b><br>${e(err.message || err)}`, "bahaya"); }
}
// Tarif terkonfirmasi yang dasarnya pengiriman r diganti pengiriman sah (status ok) terbaru kunci yang sama; tanpa pengganti dibiarkan dan dicatat.
function gantiDasar(r) {
  const id = X.DB.kunciTarifOkMR(r), o = T.ok.find((x) => x.id === id); if (!o || o.jobId !== (r.jobId || r.id)) return null;
  const l = T.tv.filter((y) => y.id !== r.id && y.status === "ok" && dikenal(y) && X.DB.kunciTarifOkMR(y) === id).sort(urut).pop();
  return l ? { o, l, ok: { id, data: { cost: l.cost, tgl: l.tgl, jobId: l.jobId || l.id, rute: X.DB.ruteTarifMR(l) } } } : { o, l: null, ok: null };
}
function bukaTolak(id, balik = null) {
  const r = T.tv.find((x) => x.id === id); if (!r) return;
  const p = bukaLayer(`<div class="mr-panel__kepala"><h2>${balik ? "Kecualikan pengiriman" : "Bukan kenaikan tarif"}</h2><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></div>
    <div class="mr-panel__isi"><p class="mr-sub" data-no-i18n>${e(r.vendor)} · ${e(rute(r))} · ${e(UNIT[r.unit] || r.unit)}<br>${e(r.noDo || "")}: ${rp(r.cost)}</p><p class="mr-sub">Pengiriman dikecualikan dari statistik dan rekomendasi; rekomendasi kembali ke angka sebelumnya.</p>
    <div class="mr-form"><label class="mr-f"><span>Alasan</span><select id="tv-alasan">${ALASAN.map((a) => `<option>${a}</option>`).join("")}</select></label><label class="mr-f"><span>Catatan (opsional)</span><input id="tv-catatan" autocomplete="off"></label></div></div>
    <div class="mr-panel__kaki"><button type="button" class="mr-btn" ${balik ? 'id="tv-tolak-batal"' : 'data-aksi="tutup-layer"'}>Batal</button><button type="button" class="mr-btn mr-btn--utama" id="tv-tolak-simpan">Kecualikan pengiriman</button></div>`, { lebar: "tvd" });
  if (balik) $("#tv-tolak-batal", p).onclick = () => bukaRiwayat(balik, T.riwBuka);
  $("#tv-tolak-simpan", p).onclick = async (ev) => {
    const a = $("#tv-alasan", p).value, c = $("#tv-catatan", p).value.trim(), alasan = c ? `${a}: ${c}` : a; ev.target.disabled = true;
    try {
      const g = gantiDasar(r); await X.DB.kecualikanKenaikanMR(r, alasan, { oleh: X.S.user.email, nama: namaAkun() }, g && g.ok); r.status = "dikecualikan"; r.alasan = alasan; r.dicekOleh = namaAkun();
      if (g && g.ok) Object.assign(g.o, g.ok.data); tutupLayer();
      toast(`<b>Pengiriman dikecualikan.</b>${g ? `<br>${g.ok ? "Tarif terkonfirmasi dihitung ulang dari pengiriman sah terakhir." : "Tarif terkonfirmasi tetap memakai pengiriman ini karena tidak ada pengiriman sah lain."}` : ""}`); if (balik) bukaRiwayat(balik, T.riwBuka); X.render();
    }
    catch (err) { ev.target.disabled = false; toast(`<b>Gagal menyimpan.</b><br>${e(err.message || err)}`, "bahaya"); }
  };
}
// kunci tarif yang jadi dikenali setelah pemetaan dan belum punya tarif terkonfirmasi: ambil dari catatan terbaru (tgl) kunci itu
async function pakaiLagi(id, balik) {
  const r = T.tv.find((x) => x.id === id); if (!r) return; T.riwBuka = bukaRiw();
  try {
    const buat = await X.DB.pakaiLagiMR(r, { oleh: X.S.user.email, nama: namaAkun() }); r.status = "ok"; r.alasan = ""; r.dicekOleh = namaAkun();
    if (buat) T.ok.push({ id: X.DB.kunciTarifOkMR(r), cost: r.cost, tgl: r.tgl, jobId: r.jobId || r.id, rute: X.DB.ruteTarifMR(r) });
    toast("<b>Pengiriman dipakai lagi.</b>"); bukaRiwayat(balik, T.riwBuka); X.render();
  } catch (err) { toast(`<b>Gagal menyimpan.</b><br>${e(err.message || err)}`, "bahaya"); }
}
function okAwal(x, kode) {
  const ubah = new Map(); x.daftar.forEach((d) => { const r = ubah.get(d.id) || { ...T.tv.find((y) => y.id === d.id) }; r[d.sisi === "asal" ? "asalKode" : "tujuanKode"] = kode; ubah.set(d.id, r); });
  const sim = T.tv.map((r) => ubah.get(r.id) || r), ada = new Set(T.ok.map((o) => o.id)), hasil = new Map();
  [...ubah.values()].filter((r) => sah(r) && dikenal(r)).forEach((r) => { const k = X.DB.kunciTarifOkMR(r); if (ada.has(k) || hasil.has(k)) return; const l = sim.filter((y) => sah(y) && dikenal(y) && X.DB.kunciTarifOkMR(y) === k).sort(urut).pop(); hasil.set(k, { id: k, data: { cost: l.cost, tgl: l.tgl, jobId: l.jobId || l.id, rute: X.DB.ruteTarifMR(l) } }); });
  return [...hasil.values()];
}
function bukaPetakan(tn) {
  const x = belumDikenal().find((y) => y.tn === tn); if (!x) return; let pilih = "";
  const p = bukaLayer(`<div class="mr-panel__kepala"><h2>Petakan ke kab/kota</h2><button type="button" class="mr-ikonbtn" data-aksi="tutup-layer" aria-label="Tutup">${ikon("tutup", 18)}</button></div>
    <div class="mr-panel__isi"><p class="mr-sub"><span>Teks di Daily Job:</span> <b>“<span data-no-i18n>${e(x.teks)}</span>”</b> <span data-no-i18n>${e([...x.vendors].join(", "))}</span> <span>${x.recs.length} trip</span></p>
    <label class="mr-f"><span>Kab/kota Master Rute</span><div class="mr-cari mr-cari--bar">${ikon("cari", 16)}<input id="tv-pt-cari" type="search" placeholder="Cari kab/kota…" autocomplete="off" value="${e(x.teks)}"></div></label><div id="tv-pt-daftar" class="tv-pt" role="listbox" aria-label="Kab/kota"></div></div>
    <div class="mr-panel__kaki"><button type="button" class="mr-btn" data-aksi="tutup-layer">Batal</button><button type="button" class="mr-btn mr-btn--utama" id="tv-pt-simpan" disabled>Simpan pemetaan</button></div>`, { lebar: "tvd" });
  const gambar = () => { const q = norm($("#tv-pt-cari", p).value), hasil = T.wil.filter((w) => !q || norm(`${w.nama} ${w.provinsi}`).includes(q)).slice(0, 40);
    $("#tv-pt-daftar", p).innerHTML = hasil.length ? hasil.map((w) => `<button type="button" role="option" class="tv-pt__o ${pilih === w.kode ? "is-aktif" : ""}" aria-selected="${pilih === w.kode}" data-kode="${e(w.kode)}"><b data-no-i18n>${e(w.nama)}</b><small data-no-i18n>${e(w.provinsi || "")}</small></button>`).join("") : '<p class="mr-sub">Tidak ada kab/kota yang cocok.</p>';
    $("#tv-pt-simpan", p).disabled = !pilih; };
  p.addEventListener("click", (ev) => { const o = ev.target.closest("[data-kode]"); if (o) { pilih = o.dataset.kode; gambar(); } });
  $("#tv-pt-cari", p).addEventListener("input", gambar); gambar();
  $("#tv-pt-simpan", p).onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      const oks = okAwal(x, pilih);
      await X.DB.petakanKotaMR(x.tn, pilih, x.daftar, { oleh: X.S.user.email }, oks); oks.forEach((o) => T.ok.push({ id: o.id, ...o.data }));
      x.daftar.forEach((d) => { const r = T.tv.find((y) => y.id === d.id); if (r) r[d.sisi === "asal" ? "asalKode" : "tujuanKode"] = pilih; });
      tutupLayer(); toast(`<b>“${e(x.teks)}” dipetakan.</b><br>${x.recs.length} trip masuk Tarif vendor.`); X.render();
    } catch (err) { ev.target.disabled = false; toast(`<b>Pemetaan gagal.</b><br>${e(err.message || err)}`, "bahaya"); }
  };
}

// ---------- ekspor Excel ----------
function unduh(aoa, sheet, file) {
  try { const X_ = window.XLSX; if (!X_) throw new Error("Pustaka Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman."); const wb = X_.utils.book_new(); X_.utils.book_append_sheet(wb, X_.utils.aoa_to_sheet(aoa), sheet); X_.writeFile(wb, file); }
  catch (err) { toast(`<b>Ekspor gagal.</b><br>${e(err.message || err)}`, "bahaya"); }
}
const hariFile = () => new Date().toISOString().slice(0, 10);
function ekspor() {
  const baris = kelompok().flatMap((g) => g.rows.map((s) => { const j = hargaJual(s); return [g.nama, s.asal, s.tujuan, UNIT[s.unit] || s.unit, DIVISI[s.divisi] || s.divisi, s.cost, s.min, s.max, s.avg, s.trip, s.tgl, j || "", j && s.cost ? Math.round((j - s.cost) / j * 100) : ""]; }));
  unduh([["Vendor", "Asal", "Tujuan", "Unit", "Divisi", "Cost terakhir", "Cost min", "Cost maks", "Rata-rata", "Trip", "Tanggal terakhir", "Harga jual", "Margin %"], ...baris], "Tarif vendor", `tarif-vendor_${hariFile()}.xlsx`);
}
function eksporVendor(k) {
  const g = kelompok(false).find((x) => x.k === k); if (!g) return;
  const baris = g.recs.sort((a, b) => urut(b, a)).map((r) => [nama(r.asalKode, r.asalTeks), nama(r.tujuanKode, r.tujuanTeks), UNIT[r.unit] || r.unit, DIVISI[r.divisi] || r.divisi, r.tgl, r.customer || "", r.noDo || "", r.cost]);
  unduh([["Asal", "Tujuan", "Unit", "Divisi", "Tanggal", "Customer", "No DO", "Cost"], ...baris], "Riwayat", `riwayat-vendor_${hariFile()}.xlsx`);
}

export function aksiTV(a, el) {
  const k = el.dataset.k, v = el.dataset.v;
  if (a === "uj-v-cekchip") { T.f.cek = !T.f.cek; X.render(); }
  else if (a === "uj-v-unit") { T.f.unit = v; X.render(); }
  else if (a === "uj-v-div") { T.f.div = v; X.render(); }
  else if (a === "uj-v-reset") { T.f = { cari: "", unit: "", div: "", cek: false }; X.render(); }
  else if (a === "uj-v-detail") bukaRiwayat(k);
  else if (a === "uj-v-konfirmasi") konfirmasi(k);
  else if (a === "uj-v-tolak") bukaTolak(k);
  else if (a === "uj-v-kecuali") { T.riwBuka = bukaRiw(); bukaTolak(k, el.dataset.g); }
  else if (a === "uj-v-pakai") pakaiLagi(k, el.dataset.g);
  else if (a === "uj-v-petakan") bukaPetakan(k);
  else if (a === "uj-v-ekspor") ekspor();
  else if (a === "uj-v-ekspor-v") eksporVendor(k);
  else if (a === "uj-v-muat") muatTV(true);
}
export const bukaCek = () => { T.f.cek = true; };
export const jumlahCekTV = () => (T.muat === "siap" ? daftarCek().length : 0);
