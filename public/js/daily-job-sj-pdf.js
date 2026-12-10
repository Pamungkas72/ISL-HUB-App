// PDF Surat Jalan / Delivery Order Tracking: dokumen OPERASIONAL tanpa kop surat penuh (logo kecil, judul beraksen oranye, garis gradien, kaki bergaris oranye), desain D panel samping.
// Dirender lewat window.__islDok.render(..., { aksen: true }) (dok-inti.js). Opsi cetak: karbon (1 dokumen + strip warna rangkap, ukuran A4/continuous/kustom) atau HVS A4 mendatar berisi 2 salinan A5 + garis potong.
import { RUTE, WARNA, NAMA_DOK, nomorDok, nopolDok, tglTeks, ukuranMm, lembarA5 } from "./daily-job-sj-hitung.js";

const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NAMA_ENT = { isl: "PT Indo Sukses Logistik", lpc: "PT Liani Prima Cahaya Logistik" };
const BARIS_UTAMA = 9, BARIS_LANJUT = 22; // baris tabel barang pertama dan per blok lanjutan

const CSS = `
.isl-page{--sa:#0E5A82;--sb:#F89000;--sg:#1E8FC0;--sl:#E3E8EF}.isl-page.lpc{--sa:#74013C;--sb:#D8012D;--sg:#A3123F}
.isl-page .sj-dh{display:flex;flex-direction:column;gap:6px}.isl-page .sj-ti{display:flex;align-items:center;gap:10px;min-width:0}
.isl-page .sj-lg{height:46px;width:auto;flex:none}.isl-page.lpc .sj-lg{height:32px;border-radius:3px}
.isl-page .sj-dh h1{margin:0;font-size:23px;line-height:1.15;color:var(--sa);letter-spacing:.02em;font-family:ISLPJS,Arial,sans-serif}.isl-page .sj-dh h1 em{font-style:normal;color:var(--sb)}
.isl-page .sj-jn{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.06em;color:var(--sb);border:1px solid var(--sb);border-radius:99px;padding:1px 9px;margin-left:8px;vertical-align:4px}
.isl-page .sj-nb{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.isl-page .sj-nb small{color:#5F6E80;font-size:9.5px}.isl-page .sj-nb b{font:700 15px/1.2 ui-monospace,Menlo,monospace;color:var(--sa)}
.isl-page .sj-gl{height:3px;background:linear-gradient(90deg,var(--sg),var(--sb));margin:12px 0 14px;border-radius:3px}
.isl-page .sj-sd{display:grid;grid-template-columns:178px 1fr;gap:14px;align-items:start}
.isl-page .sj-sb{background:#F3F6FA;border-radius:8px;padding:10px;display:grid;gap:7px;align-content:start}
.isl-page .sj-sb .np{font:700 18px/1 ui-monospace,Menlo,monospace;color:var(--sa);background:#fff;border:2px solid var(--sa);border-radius:5px;text-align:center;padding:6px 0}
.isl-page .sj-sb small{display:block;color:#5F6E80;font-size:9px}.isl-page .sj-sb b{display:block;font-size:11px;color:#1B2B3A;word-break:break-word}
.isl-page .sj-sub{font-weight:700;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--sb);margin:12px 0 5px;border-bottom:1px solid var(--sl);padding-bottom:3px}.isl-page .sj-sub.p0{margin-top:0}
.isl-page .sj-stp{display:grid;grid-template-columns:22px 1fr auto;gap:0 10px;position:relative;padding-bottom:12px;align-items:start}
.isl-page .sj-stp:not(.last)::before{content:"";position:absolute;left:10px;top:24px;bottom:2px;width:2px;background:#C9D3DF}
.isl-page .sj-ic{width:22px;height:22px;border-radius:50%;border:2px solid var(--sg);color:var(--sg);display:grid;place-items:center;font-size:10px;font-weight:700;box-sizing:border-box}
.isl-page .sj-stp b{font-size:11px;color:var(--sa);display:block}.isl-page .sj-stp span.al{font-size:10px;color:#4a5866;display:block;word-break:break-word}
.isl-page .sj-jw{font-size:9.5px;border:1px dashed #C9D3DF;border-radius:4px;padding:2px 6px;white-space:nowrap;color:#3D4B5C}
.isl-page .sj-bx{grid-column:2/4;display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:6px;margin-top:5px}.isl-page .sj-bx div{border:1px dashed #C9D3DF;border-radius:4px;height:46px;font-size:8.5px;color:#8896a6;padding:2px 5px}
.isl-page .sj-tb{width:100%;border-collapse:collapse;font-size:10.5px}.isl-page .sj-tb td,.isl-page .sj-tb th{border:1px solid #C9D3DF;padding:4px 7px;vertical-align:top;text-align:left}.isl-page .sj-tb th{background:#F3F6FA;color:var(--sa);font-size:10px;text-align:center}
.isl-page .sj-tb td{height:21px;box-sizing:border-box}.isl-page .sj-tb tr.tot td{background:#FFF3E0;font-weight:700}.isl-page .sj-mono{font-family:ui-monospace,Menlo,monospace;letter-spacing:.04em}.isl-page .sj-dg{color:#B42318;font-weight:700}
.isl-page .sj-dot{color:#9aa8b8;letter-spacing:1px;font-weight:400}
.isl-page .sj-tt{display:grid;gap:10px;margin-top:6px}.isl-page .sj-tt>div{border:1px solid #C9D3DF;border-radius:6px;height:146px;display:flex;flex-direction:column;align-items:center;font-size:9.5px;padding:5px 5px 6px;text-align:center;box-sizing:border-box}
.isl-page .sj-tt b{color:var(--sa);font-size:10px}.isl-page .sj-tt .ar{flex:1;width:100%;position:relative;display:grid;place-items:center;color:#C3CCD7;font-size:7.5px;letter-spacing:.5px}
.isl-page .sj-tt .ar img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:70%;max-height:54px;object-fit:contain}.isl-page .sj-tt .ar .ttd{z-index:1;opacity:1}.isl-page .sj-tt .ar .cap{z-index:2;opacity:.3;max-height:84px}
.isl-page .sj-tt .nm{color:#1B2B3A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.isl-page .sj-tt small{color:#8896a6;font-size:8px;margin-top:2px}
.isl-page .sj-ktk{display:grid;grid-template-columns:auto 1fr;gap:2px 14px;align-items:center;border:1px solid #F2C9A0;border-left:4px solid var(--sb);border-radius:5px;background:#FFF8F1;padding:5px 9px;margin-top:8px;font-size:9px;color:#3D4B5C}
.isl-page.lpc .sj-ktk{border-color:#F0B8C4;background:#FFF6F8}.isl-page .sj-ktk small{display:block;font-size:8px;color:#5F6E80}.isl-page .sj-ktk .k1 b{font-size:10px;color:#1B2B3A}.isl-page .sj-ktk .k2{display:flex;gap:14px;flex-wrap:wrap;justify-content:flex-end}.isl-page .sj-ktk .k2 b{color:var(--sa)}
.isl-page .sj-ktk .k3{grid-column:1/-1;border-top:1px dashed #F2C9A0;padding-top:3px;color:var(--sb);font-weight:600}
.isl-page .sj-rk{display:flex;margin-top:8px;border:1px solid #9aa8b8;border-radius:4px;overflow:hidden;font-size:8.5px;color:#1B2B3A}.isl-page .sj-rk>span{flex:1;padding:4px 6px;border-left:1px solid #9aa8b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.isl-page .sj-rk>span:first-child{border-left:0}.isl-page .sj-rk b{font-weight:700}
`;
const pasangCss = () => { if (document.getElementById("sjd-css")) return; const s = document.createElement("style"); s.id = "sjd-css"; s.textContent = CSS; document.head.appendChild(s); };
const kosong = (v, n = 18) => (String(v ?? "").trim() ? e(String(v).trim()) : `<span class="sj-dot">${".".repeat(n)}</span>`);
const sel = (t) => `<td>${t === "" || t == null ? "&nbsp;" : t}</td>`;
const tabel = (head, rows, kelas = "") => `<table class="sj-tb"><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr${r.tot ? ' class="tot"' : ""}>${r.c.map(sel).join("")}</tr>`).join("")}</table>`;
const jamTeks = (kind, jam) => kind === "a" ? `Keluar ${jam || "___:___"}` : kind === "m" ? `Tiba ${jam || "___:___"} · Selesai ___:___` : `Tiba ${jam || "___:___"}`;
const langkah = (n, ttl, al, jam, akhir, kotak) => `<div class="sj-stp${akhir ? " last" : ""}"><div class="sj-ic">${n}</div><div><b>${e(ttl)}</b><span class="al">${al}</span></div><div class="sj-jw">${e(jam)}</div>${kotak ? '<div class="sj-bx"><div>Nama penerima</div><div>TTD</div><div>Cap</div></div>' : ""}</div>`;
const angka = (v) => parseFloat(String(v || "").replace(/\./g, "").replace(",", ".")) || 0;
const jumlah = (rows, k) => { const t = rows.reduce((a, b) => a + angka(b[k]), 0); return t ? t.toLocaleString("id-ID", { maximumFractionDigits: 1 }) : ""; };
/** Baris tabel dipotong: blok pertama maks. BARIS_UTAMA, sisanya per BARIS_LANJUT (tabel besar mengalir ke halaman berikut). */
const potong = (rows) => { const a = [rows.slice(0, BARIS_UTAMA)]; for (let i = BARIS_UTAMA; i < rows.length; i += BARIS_LANJUT) a.push(rows.slice(i, i + BARIS_LANJUT)); return a; };

export function bangunBlokSj(d) {
  const f = d.f, T = f.mode === "Trailer", c = f.col, no = d.no, ent = d.ent, t = f.t, dd = f.d, blok = [];
  const bdg = T ? `<span class="sj-jn">${e(t.jenis.toUpperCase())}</span>` : `<span class="sj-jn">${e(dd.tipe.toUpperCase())}</span><span class="sj-jn">${dd.drop === "Multi" ? "MULTI" : "SINGLE"} DROP</span>`;
  blok.push(`<div><div class="sj-dh"><div class="sj-ti">${d.logo ? `<img class="sj-lg" src="${e(d.logo)}" alt="">` : ""}<h1>${T ? "DELIVERY <em>ORDER</em>" : "SURAT <em>JALAN</em>"}${bdg}</h1></div><div class="sj-nb"><small>No. ${T ? "dokumen" : "surat jalan"}</small><b>${e(no || "DRAF")}</b><small>${e(tglTeks(T ? t.tgl : dd.tgl))}</small></div></div><div class="sj-gl"></div></div>`);
  const kv = (l, v) => `<div><small>${l}</small><b>${kosong(v, 12)}</b></div>`;
  let langs, extra = [], panel;
  if (T) {
    const R = RUTE[t.jenis], mulai = t.jenis === "Domestik" && t.bawa ? 1 : 0;
    langs = R.map((r, i) => [r, t.lok[i], (t.jam || [])[i], i]).filter((x) => x[3] >= mulai).map(([r, l, jam], k, a) => langkah(k + 1, r[0], e([r[1], l].filter(Boolean).join(" · ")), jamTeks(r[2], jam), k === a.length - 1));
    panel = [kv("Driver", t.drv), kv("HP driver", t.hp), ...(c.unitx ? [kv("No. chasis", t.chasis), kv("Tare", t.tare)] : []), kv("Ref. order (No. job)", t.ref), ...(c.refc ? [kv("Booking / BL", t.book), kv("PO #", t.po), kv("Invoice #", t.inv)] : []), kv("Exp. DO", t.exp)];
  } else {
    const mu = dd.drop === "Multi", ds = mu ? dd.drops : dd.drops.slice(0, 1);
    langs = [langkah(1, "Pick up", e(dd.pick) || kosong(""), `Berangkat ${dd.brk || "__/__ · ___:___"}`, false), ...ds.map((x, i) => langkah(i + 2, mu ? `Drop ${i + 1} · ${x.n}` : "Drop", mu ? e(x.al) : e([x.n, x.al].filter(Boolean).join(" · ")), `Tiba ${x.tiba || "__/__ · ___:___"}`, i === ds.length - 1, mu))];
    panel = [kv("Unit", dd.unit), kv("Driver", dd.drv), kv("HP driver", dd.hp), kv("Ref. order (No. job)", dd.ref), ...(c.soc ? [kv("No. order customer", dd.soc)] : []), ...(c.peng ? [kv("Pengaman", dd.peng)] : [])];
  }
  const np = T ? t.np : dd.np;
  const utama = langs.slice(0, 3), sisa = langs.slice(3);
  const kont = T ? `<div class="sj-sub">Kontainer</div>${tabel(["No. kontainer", "Seal", "Size/Tipe", "Muatan", "Kargo"], t.kont.map((k) => ({ c: [`<b class="sj-mono">${e(k.no)}</b>`, `<span class="sj-mono">${e(k.seal) || "-"}</span>`, e(`${k.size} ${k.tipe}`), e(k.muat), k.kargo === "DG" ? '<b class="sj-dg">DG</b>' : e(k.kargo)] })))}` : "";
  blok.push(`<div class="sj-sd"><div class="sj-sb"><div class="np">${e(np)}</div>${panel.join("")}</div><div><div class="sj-sub p0">Rute</div>${utama.join("")}${sisa.length ? "" : kont}</div></div>`);
  sisa.forEach((s) => blok.push(`<div>${s}</div>`));
  if (sisa.length && T) blok.push(`<div>${kont}</div>`);
  const em = Math.max(0, Math.min(10, +f.emp || 0)), vo = !!c.b_vol;
  if (T && c.barang && t.jenis !== "Repo") {
    const hd = ["Deskripsi", "Jumlah", "Kemasan", "Berat (kg)", ...(vo ? ["Volume (m³)"] : [])], nk = hd.length;
    const rows = [...t.brg.filter((b) => [b.n, b.q, b.k, b.b].some((x) => String(x || "").trim())).map((b) => ({ c: [e(b.n), e(b.q), e(b.k), e(b.b), ...(vo ? [e(b.v)] : [])] })), ...Array.from({ length: em }, () => ({ c: Array(nk).fill("") }))];
    potong(rows).forEach((p, i) => p.length && blok.push(`<div>${i === 0 ? '<div class="sj-sub">Barang</div>' : '<div class="sj-sub p0">Barang (lanjutan)</div>'}${tabel(hd, p)}</div>`));
  }
  if (!T) {
    const mu = dd.drop === "Multi", hd = [...(mu ? ["Drop"] : []), "Deskripsi", "Jumlah", "Satuan", "Berat (kg)", ...(vo ? ["Volume (m³)"] : [])], nk = hd.length, br = dd.brg.filter((b) => [b.n, b.q, b.k, b.b].some((x) => String(x || "").trim()));
    const rows = [...br.map((b) => ({ c: [...(mu ? ["Drop " + e(b.t)] : []), e(b.n), e(b.q), e(b.k), e(b.b), ...(vo ? [e(b.v)] : [])] })), ...Array.from({ length: em }, () => ({ c: Array(nk).fill("") })), { tot: 1, c: [...(mu ? [""] : []), "Total", jumlah(br, "q"), "", jumlah(br, "b"), ...(vo ? [jumlah(br, "v")] : [])] }];
    potong(rows).forEach((p, i) => p.length && blok.push(`<div>${i === 0 ? '<div class="sj-sub">Barang</div>' : '<div class="sj-sub p0">Barang (lanjutan)</div>'}${tabel(hd, p)}</div>`));
  }
  // TTD: Transporter (akun pencetak, TTD + cap), Driver (TTD saja), lalu penerima; tiap kotak sama besar
  const ttdT = (d.ttd ? `<img class="ttd" src="${e(d.ttd)}" alt="">` : "") + (d.cap ? `<img class="cap" src="${e(d.cap)}" alt="">` : "");
  const kotak = (jud, gbr, nama) => `<div><b>${e(jud)}</b><div class="ar">${gbr || "TTD" + (jud === "Driver" ? "" : " &amp; cap")}</div><span class="nm">(${nama ? e(nama) : ".........................."})</span><small>Nama jelas · Tgl/Jam ......</small></div>`;
  const ps = T ? [["Transporter", ttdT, d.namaWakil], ["Driver", "", t.drv], [t.jenis === "Repo" ? "Petugas penerima" : "Penerima", "", ""]] : [["Transporter", ttdT, d.namaWakil], ["Driver", "", dd.drv], ["Gudang pengirim", "", ""], ["Gudang penerima", "", ""]];
  blok.push(`<div class="sj-tt" style="grid-template-columns:repeat(${ps.length},1fr)">${ps.map((p) => kotak(...p)).join("")}</div>`);
  const K = f.kontak || {}, ada = [K.nama, K.wa, K.email, K.promo].some((x) => String(x || "").trim());
  if (ada) blok.push(`<div class="sj-ktk">${K.nama || K.wa || K.email ? `<div class="k1"><small>Pertanyaan tentang pengiriman ini?</small><b>${e(K.nama)}</b></div><div class="k2">${K.wa ? `<span>WA <b>${e(K.wa)}</b></span>` : ""}${K.email ? `<span>✉ <b>${e(K.email)}</b></span>` : ""}</div>` : ""}${K.promo ? `<div class="k3">${e(K.promo)}</div>` : ""}</div>`);
  if (d.strip) { const ck = f.ck; blok.push(`<div class="sj-rk">${WARNA.slice(0, ck.n).map((w, i) => `<span style="background:${w[1]}"><b>${i + 1} ${w[0]}</b> · ${e(ck.lb[i] || "")}</span>`).join("")}</div>`); }
  return blok;
}

/** Tampilan dokumen dari formulir SJ: { f, ent, no, tgl, logo, ttd, cap, namaWakil, strip }. */
export async function tampilanDari(f, { ent = "isl", strip = false } = {}) {
  const D = window.__islDok || {}, I = window.ISLDokInti, bawaan = (D.peng && D.peng().aset && D.peng().aset.logo) || window.__ISL_LOGO || "";
  const logo = I && I.logoEntitas ? await I.logoEntitas(ent, bawaan) : bawaan;
  return { f, ent: ent === "lpc" ? "lpc" : "isl", no: nomorDok(f) || "DRAF (belum terbit)", logo, ttd: D.ttdSaya ? D.ttdSaya() : "", cap: D.cap ? D.cap() : "", namaWakil: f.namaOleh || (D.namaSaya ? D.namaSaya() : ""), strip };
}

/** Render ke halaman A4 (host di luar layar; panggil host.remove() setelah dipakai). */
export async function renderSj(d) {
  if (!window.__islDok) throw new Error("Modul dokumen belum termuat. Muat ulang halaman.");
  pasangCss(); const pt = NAMA_ENT[d.ent], nm = NAMA_DOK[d.f.mode];
  return window.__islDok.render(bangunBlokSj(d), { judul: `${nm} No. ${d.no}`, lanjut: `Lanjutan · ${nopolDok(d.f)}`, footer: `${pt} · ${nm} No. ${d.no}`, hal: (i, n) => `Hal ${i}/${n}`, entitas: d.ent, aksen: true });
}
const tangkap = async (pg) => (await window.html2canvas(pg, { scale: 2.2, backgroundColor: "#ffffff", logging: false, useCORS: true, windowWidth: 794, scrollX: 0, scrollY: 0 })).toDataURL("image/jpeg", 0.93);

/** PDF sesuai opsi cetak f.ck. Karbon: satu dokumen di ukuran kertas pilihan (strip warna rangkap di kaki). A5: A4 mendatar, 2 salinan A5 per lembar + garis potong + label "Salinan n · label". Mengembalikan { blob, halaman, lembar }. */
export async function pdfSj(d) {
  const ck = d.f.ck, r = await renderSj({ ...d, strip: ck.f === "karbon" });
  try {
    const { jsPDF } = window.jspdf || {}; if (!jsPDF || !window.html2canvas) throw new Error("Pustaka PDF tidak termuat.");
    if (ck.f === "karbon") {
      const [w, h] = ukuranMm(ck), ori = w > h ? "l" : "p", pdf = new jsPDF({ unit: "mm", format: [w, h], orientation: ori, compress: true }), s = Math.min(w / 210, h / 297);
      for (let i = 0; i < r.pages.length; i++) { if (i) pdf.addPage([w, h], ori); pdf.addImage(await tangkap(r.pages[i]), "JPEG", (w - 210 * s) / 2, 0, 210 * s, 297 * s, undefined, "FAST"); }
      return { blob: pdf.output("blob"), halaman: r.n, lembar: r.n };
    }
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "l", compress: true }), n = ck.n, gbr = [];
    for (let k = 0; k < n; k++) { // satu tangkapan per salinan karena label salinan ikut di kaki halaman
      const um = []; for (let i = 0; i < r.pages.length; i++) { const sp = r.pages[i].querySelectorAll(".isl-foot span"); if (sp[1]) sp[1].textContent = `Salinan ${k + 1} · ${ck.lb[k] || ""} · Hal ${i + 1}/${r.n}`; um.push(await tangkap(r.pages[i])); } gbr.push(um);
    }
    let lembar = 0;
    for (let i = 0; i < r.pages.length; i++) for (let k = 0; k < n; k += 2) {
      if (lembar++) pdf.addPage("a4", "l");
      pdf.addImage(gbr[k][i], "JPEG", 0, 0, 148.5, 210, undefined, "FAST"); if (gbr[k + 1]) pdf.addImage(gbr[k + 1][i], "JPEG", 148.5, 0, 148.5, 210, undefined, "FAST");
      try { pdf.setLineDashPattern([2, 2], 0); } catch (_) { /* garis potong penuh bila tidak didukung */ } pdf.setDrawColor(150, 160, 175); pdf.setLineWidth(0.25); pdf.line(148.5, 0, 148.5, 210); try { pdf.setLineDashPattern([], 0); } catch (_) { /* abaikan */ }
    }
    return { blob: pdf.output("blob"), halaman: r.n, lembar };
  } finally { r.host.remove(); }
}
export { lembarA5 };
