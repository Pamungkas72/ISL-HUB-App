// PDF Berita Acara (BA) kejadian: dokumen FORMAL, jadi kop surat penuh + bingkai tema-b lewat window.__islDok.render (dok-inti.js), A4, kaki "Hal i/n".
// Setiap bagian dipecah per blok kecil (judul ikut baris pertama; satu baris tabel = satu blok; tiga foto = satu blok) agar tidak ada yang terpotong antar-halaman.
import { bagian, tampil, nilai, segSkip, fotoBaris, MAKS_FOTO } from "./daily-job-ba-hitung.js";

const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NAMA_ENT = { isl: "PT Indo Sukses Logistik", lpc: "PT Liani Prima Cahaya Logistik" };
const tglPanjang = (m) => new Date(m).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const koord = (x) => (x && x.lat != null && x.lng != null ? `${(+x.lat).toFixed(5)}, ${(+x.lng).toFixed(5)}` : "");
const br = (s) => e(s).replace(/\n/g, "<br>");

const CSS = `
.isl-page{--baa:#0E5A82;--bab:#F89000;--bal:#E3E8EF}.isl-page.lpc{--baa:#74013C;--bab:#D8012D}
.isl-page .ba-jdl{text-align:center;margin:4px 0 8px}.isl-page .ba-jdl h1{font-size:16px;margin:0;letter-spacing:.06em;color:var(--baa)}.isl-page .ba-jdl div{color:#5F6E80;font-size:10.5px;margin-top:2px}
.isl-page .ba-sub{font-weight:700;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--bab);margin:10px 0 5px;border-bottom:1px solid var(--bal);padding-bottom:3px}
.isl-page .ba-kv{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#DDE3EA;border:1px solid #C9D3DF;border-radius:6px;overflow:hidden;margin:0}.isl-page .ba-kv>div{background:#fff;padding:5px 10px;min-width:0}.isl-page .ba-kv>div.w2{grid-column:1/-1}
.isl-page .ba-kv dt{font-size:7.5px;letter-spacing:.07em;text-transform:uppercase;color:#5F6E80;margin-bottom:1px}.isl-page .ba-kv dd{margin:0;font-size:10px;font-weight:700;color:#1B2B3A;overflow-wrap:anywhere}.isl-page .ba-kv dd small{font-weight:400;color:#5F6E80;margin-left:6px}
.isl-page .ba-tr{display:grid;gap:0;font-size:9.5px;border-left:1px solid #DDE3EA;border-right:1px solid #DDE3EA;border-bottom:1px solid #DDE3EA}.isl-page .ba-tr>span{padding:3px 6px;border-left:1px solid #DDE3EA;overflow-wrap:anywhere}.isl-page .ba-tr>span:first-child{border-left:0}
.isl-page .ba-tr.h{background:#F3F6FA;color:var(--baa);font-weight:700;font-size:9px;border-top:1px solid #DDE3EA}
.isl-page .ba-cb{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:9.5px}.isl-page .ba-cb span{display:inline-flex;align-items:center;gap:5px}.isl-page .ba-cb i{display:inline-block;width:10px;height:10px;border:1px solid #5F6E80;border-radius:2px;font-style:normal;font-size:9px;line-height:9px;text-align:center}
.isl-page .ba-tx{font-size:10px;color:#1B2B3A;line-height:1.5;overflow-wrap:anywhere}
.isl-page .ba-g3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}.isl-page .ba-ph{margin:0;min-width:0}.isl-page .ba-ph .im{height:140px;border-radius:5px;overflow:hidden;background:#EEF2F6;border:1px solid #DDE3EA}.isl-page .ba-ph img{width:100%;height:100%;object-fit:cover;display:block}.isl-page .ba-ph figcaption{font-size:8.5px;color:#5F6E80;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isl-page .ba-pen{font-size:10px;margin:12px 0 6px}.isl-page .ba-tt{display:grid;grid-template-columns:1fr 1fr;gap:16px}.isl-page .ba-tt>div{border:1px solid #C9D3DF;border-radius:6px;height:118px;display:flex;flex-direction:column;align-items:center;padding:6px;font-size:9.5px;break-inside:avoid}.isl-page .ba-tt b{color:var(--baa);font-size:10px}
.isl-page .ba-tt .ar{flex:1;width:100%;position:relative}.isl-page .ba-tt .ar img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:70%;max-height:60px;object-fit:contain}.isl-page .ba-tt .ar .ttd{z-index:1;opacity:1}.isl-page .ba-tt .ar .cap{z-index:2;opacity:.3;max-height:84px}.isl-page .ba-tt .ar .kos{position:absolute;inset:0;display:grid;place-items:center;color:#C3CCD7;font-size:8px}.isl-page .ba-tt small{color:#8896a6;font-size:8px}
`;
const pasangCss = () => { if (document.getElementById("ba-css")) return; const s = document.createElement("style"); s.id = "ba-css"; s.textContent = CSS; document.head.appendChild(s); };

const kvHtml = (f, s) => {
  const d = f.d[s.id] || {}, it = s.kv.filter(([k]) => !segSkip(s, k, d)).map(([k, l]) => {
    let v = s.id === "kirim" ? String((f.kirim || {})[k] || "").trim() : nilai(d, k);
    const kk = k === "lokasi" ? koord(d.lokasi_k) : ""; v = e(v) + (kk ? (v ? " " : "") + `<small>Titik ${e(kk)}</small>` : "");
    if (!v && (k === "lp" || s.id === "lp")) v = "Menyusul";
    return v ? [l, v, /^(lokasi|det|rute|kont|unit)$/.test(k) ? "w2" : ""] : null;
  }).filter(Boolean);
  // kolom ganjil sebelum item lebar (atau di ujung) dilebarkan agar tidak ada sel kosong
  let kol = 0; it.forEach((x, i) => { if (x[2]) { if (kol === 1) it[i - 1][2] = "w2"; kol = 0; } else kol ^= 1; }); if (kol === 1 && it.length) it[it.length - 1][2] = "w2";
  return it.length ? `<dl class="ba-kv">${it.map(([l, v, c]) => `<div class="${c}"><dt>${e(l)}</dt><dd>${v}</dd></div>`).join("")}</dl>` : "";
};
/** Blok HTML dokumen (urut). d = { f, ent, no, tgl, ttd, cap, namaPembuat }. */
export function bangunBlok(d) {
  const f = d.f, B = [], kf = fotoBaris(f);
  B.push(`<div class="ba-jdl"><h1>${e(f.judul)}</h1><div>No. ${e(d.no)} · ${e(tglPanjang(d.tgl))}</div></div>`);
  bagian(f).forEach((s) => {
    if (!tampil(f, s)) return;
    const sub = `<div class="ba-sub">${e(s.t)}</div>`;
    if (s.kv) { const h = kvHtml(f, s); if (h) B.push(`<div>${sub}${h}</div>`); }
    else if (s.rows) {
      const L = (f.d[s.id] || []).filter((r) => Object.entries(r).some(([k, v]) => k !== "f" && String(v || "").trim()));
      if (!L.length) return;
      const kol = s.rows.map((r) => r[0]), tpl = `grid-template-columns:${s.rows.map((r) => (r[0] === "q" ? "0.5fr" : "1fr")).join(" ")}${s.foto ? " 0.8fr" : ""}`;
      const baris = (r, i) => `<div class="ba-tr" style="${tpl}">${kol.map((k) => `<span>${e(r[k] || "")}</span>`).join("")}${s.foto ? `<span>${r.f && r.f.url ? "K" + (kf.findIndex((x) => x.sec === s.id && x.i === (f.d[s.id] || []).indexOf(r)) + 1) + " (lampiran)" : "–"}</span>` : ""}</div>`;
      L.forEach((r, i) => B.push(i === 0 ? `<div>${sub}<div class="ba-tr h" style="${tpl}">${s.rows.map((c) => `<span>${e(c[1])}</span>`).join("")}${s.foto ? "<span>Foto</span>" : ""}</div>${baris(r, i)}</div>` : baris(r, i)));
    } else if (s.chk) B.push(`<div>${sub}<div class="ba-cb">${s.chk.map((l) => `<span><i>${(f.d[s.id] || {})[l] ? "✓" : ""}</i>${e(l)}</span>`).join("")}</div></div>`);
    else if (s.text) B.push(`<div>${sub}<div class="ba-tx">${br(f.kron)}</div></div>`);
    else if (s.cus != null) B.push(`<div>${sub}<div class="ba-tx">${br((f.cus[s.cus] || {}).x)}</div></div>`);
    else if (s.foto) {
      const G = [...kf.map((k) => [k.url, `${k.ref} · ${k.ket}`]), ...(f.foto || []).filter((x) => x.url).map((x, i) => [x.url, "F" + (i + 1) + (x.ket ? " · " + x.ket : "")])].slice(0, MAKS_FOTO);
      for (let i = 0; i < G.length; i += 3) B.push(`<div>${i === 0 ? sub : ""}<div class="ba-g3">${G.slice(i, i + 3).map(([u, c]) => `<figure class="ba-ph"><div class="im"><img src="${e(u)}" crossorigin="anonymous" alt=""></div><figcaption>${e(c)}</figcaption></figure>`).join("")}</div></div>`);
    } else if (s.ttd) {
      const ttdP = f.ttdPembuat && f.ttdPembuat.url ? f.ttdPembuat.url : d.ttd, pem = (ttdP ? `<img class="ttd" src="${e(ttdP)}" crossorigin="anonymous" alt="">` : "") + (d.cap ? `<img class="cap" src="${e(d.cap)}" alt="">` : ""), drv = f.ttdDriver && f.ttdDriver.url ? `<img class="ttd" src="${e(f.ttdDriver.url)}" crossorigin="anonymous" alt="">` : "";
      const kotak = (jud, g, nama, ket) => `<div><b>${e(jud)}</b><div class="ar">${g || '<span class="kos">TTD</span>'}</div><span>(${e(nama || "……………………")})</span><small>${e(ket)} · Tgl/Jam ......</small></div>`;
      B.push(`<div><div class="ba-pen">Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</div><div class="ba-tt">${kotak("Dibuat oleh", pem, d.namaPembuat, NAMA_ENT[d.ent])}${kotak("Driver", drv, f.driver, "Driver")}</div></div>`);
    }
  });
  return B;
}
/** Tampilan dokumen dari formulir: { f, ent, no, tgl, ttd, cap, namaPembuat }. */
export const tampilanDari = (f, { ent = "isl", no = "DRAF (belum terbit)", tgl = Date.now() } = {}) => {
  const D = window.__islDok || {};
  return { f, ent: ent === "lpc" ? "lpc" : "isl", no, tgl, ttd: D.ttdSaya ? D.ttdSaya() : "", cap: D.cap ? D.cap() : "", namaPembuat: f.namaPembuat || f.namaOleh || (D.namaSaya ? D.namaSaya() : "") };
};
/** Render ke halaman A4 (host di luar layar; panggil host.remove() setelah dipakai). */
export async function renderBa(d) {
  if (!window.__islDok) throw new Error("Modul dokumen belum termuat. Muat ulang halaman.");
  pasangCss();
  const pt = NAMA_ENT[d.ent];
  return window.__islDok.render(bangunBlok(d), { judul: `${d.f.judul} No. ${d.no}`, lanjut: `Lanjutan · ${d.f.jenis}`, footer: `${pt} · Berita Acara No. ${d.no}`, hal: (i, n) => `Hal ${i}/${n}`, entitas: d.ent });
}
/** PDF Blob (A4, jumlah halaman mengikuti isi). */
export async function pdfBa(d) {
  const r = await renderBa(d);
  try { const pdf = await window.__islDok.pdf(r.pages); return { blob: pdf.output("blob"), n: r.n }; } finally { r.host.remove(); }
}
