// PDF BAST dan inspeksi desain B1 (2 halaman): Hal 1 panel info + strip + temuan + checklist 3 kolom + denah ban + TTD; Hal 2 lampiran foto.
// Dirender lewat window.__islDok (kop, bingkai tema-b, kaki "Hal i/n", A4) milik app-core.js; di sini hanya blok isi dan CSS dokumen BAST.
import { UN, SISI, JUDUL_DOK, labelPihak, labelLokasi, ttdKiri, ttdKanan, peranTeks, labelBan, kelasBan, rataBan, banTerisi, daftarTemuan } from "./daily-job-bast-hitung.js";

const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TZ = "Asia/Jakarta";
const tglPanjang = (m) => new Date(m).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const jamTeks = (m) => new Date(m).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).replace(":", ".");
const tglJam = (m) => new Date(m).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }) + " " + jamTeks(m);
const koordTeks = (x) => (x && x.lat != null && x.lng != null ? `${(+x.lat).toFixed(4)}, ${(+x.lng).toFixed(4)}` : "");
const NAMA_ENT = { isl: "PT Indo Sukses Logistik", lpc: "PT Liani Prima Cahaya Logistik" };

const CSS = `
.isl-page{--bsa:#0E5A82;--bsb:#F89000;--bsg:#1E8FC0;--bsl:#E3E8EF}.isl-page.lpc{--bsa:#74013C;--bsb:#D8012D;--bsg:#A3123F}
.isl-page .bsd-jdl{text-align:center;margin:2px 0 6px}.isl-page .bsd-jdl h1{font-size:16px;margin:0;letter-spacing:.06em;color:var(--bsa)}.isl-page .bsd-jdl div{color:#5F6E80;font-size:10.5px}
.isl-page .bsd-sub{font-weight:700;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--bsb);margin:10px 0 5px;border-bottom:1px solid var(--bsl);padding-bottom:3px}
.isl-page .bsd-ih{display:grid;grid-template-columns:138px 1fr 112px;border:1px solid #C9D3DF;border-radius:6px;overflow:hidden;margin-top:6px}.isl-page .bsd-ih.tanpa{grid-template-columns:138px 1fr}
.isl-page .bsd-ih .np{background:var(--bsa);color:#fff;padding:9px 11px;display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0}.isl-page .bsd-ih .np small{font-size:7.5px;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.75)}.isl-page .bsd-ih .np b{font:700 15px ui-monospace,monospace;white-space:nowrap;color:#fff}.isl-page .bsd-ih .np span{font-size:8.5px;color:rgba(255,255,255,.9)}
.isl-page .bsd-ih dl{margin:0;display:grid;grid-template-columns:1fr 1fr;min-width:0}.isl-page .bsd-ih dl>div{padding:5px 10px;border-left:1px solid var(--bsl);border-bottom:1px solid var(--bsl);min-width:0}.isl-page .bsd-ih dl>div.w2{grid-column:1/-1;border-bottom:0}
.isl-page .bsd-ih dt{font-size:7.5px;letter-spacing:.07em;text-transform:uppercase;color:#5F6E80;margin-bottom:1px}.isl-page .bsd-ih dd{margin:0;font-size:9.5px;font-weight:700;color:#1B2B3A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.isl-page .bsd-ih dd small{font-weight:400;color:#5F6E80;margin-left:6px}
.isl-page .bsd-ih .mp{position:relative;border-left:1px solid var(--bsl);background:repeating-linear-gradient(0deg,transparent 0 14px,var(--bsl) 14px 15px),repeating-linear-gradient(90deg,transparent 0 14px,var(--bsl) 14px 15px),#F6F8FB}.isl-page .bsd-ih .mp i{position:absolute;background:#E8B04A;opacity:.6}.isl-page .bsd-ih .mp b{position:absolute;left:50%;top:50%;transform:translate(-50%,-100%);font-size:16px}
.isl-page .bsd-sm{display:flex;border:1px solid #C9D3DF;border-radius:6px;margin-top:6px;overflow:hidden}.isl-page .bsd-sm>div{flex:1;display:flex;align-items:baseline;gap:5px;padding:5px 10px;font-size:8.5px;color:#5F6E80;border-left:1px solid var(--bsl);white-space:nowrap}.isl-page .bsd-sm>div:first-child{border-left:0}.isl-page .bsd-sm b{font-size:13px;color:var(--bsa)}
.isl-page .bsd-sm .ok b{color:#1E8E5A}.isl-page .bsd-sm .no{background:#FCE8E8}.isl-page .bsd-sm .no b{color:#B42318}.isl-page .bsd-sm .w b{color:#B7791F}.isl-page .bsd-sm .tot{flex:1.4;justify-content:flex-end;align-items:center}
.isl-page .bsd-tm{width:100%;border-collapse:collapse;font-size:9.5px}.isl-page .bsd-tm td,.isl-page .bsd-tm th{border:1px solid #DDE3EA;padding:2px 6px;text-align:left;vertical-align:top}.isl-page .bsd-tm th{background:#F3F6FA;color:var(--bsa);font-size:9px;text-align:center}.isl-page .bsd-tm td.c{text-align:center}
.isl-page .bsd-lg{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--bsl);border-radius:5px;margin:4px 0 6px;background:#F6F8FB}.isl-page .bsd-lg>div{display:flex;align-items:center;gap:7px;padding:4px 9px;border-left:1px solid var(--bsl);min-width:0}.isl-page .bsd-lg>div:first-child{border-left:0}.isl-page .bsd-lg span{display:flex;flex-direction:column;min-width:0;line-height:1.25}.isl-page .bsd-lg b{font-size:9px;color:#1B2B3A}.isl-page .bsd-lg small{font-size:7.5px;color:#5F6E80;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.isl-page .bsd-lg i,.isl-page .bsd-c i{font-style:normal;font-size:8px;font-weight:700;border-radius:50%;display:grid;place-items:center;flex:none;color:#fff}.isl-page .bsd-lg i{width:15px;height:15px}.isl-page .bsd-c i{width:14px;height:14px}
.isl-page i.b{background:#1E8E5A}.isl-page i.r{background:#D64545}.isl-page i.t{background:#B7791F}.isl-page i.k{background:#fff;border:1px solid #C9D3DF;color:#8896a6}
.isl-page .bsd-g3{display:grid;grid-template-columns:repeat(3,1fr);gap:0 14px;align-items:start}.isl-page .bsd-h{font-size:9px;font-weight:700;color:var(--bsa);margin:6px 0 1px;text-transform:uppercase;letter-spacing:.04em}
.isl-page .bsd-c{display:flex;gap:5px;align-items:center;font-size:9px;padding:1px 0;border-bottom:1px dotted #DDE3EA;white-space:nowrap;overflow:hidden}.isl-page .bsd-c span{flex:1;overflow:hidden;text-overflow:ellipsis}
.isl-page .bsd-bf{display:grid;grid-template-columns:240px 1fr;gap:14px;align-items:start}.isl-page .bsd-ban{display:grid;gap:6px;width:240px;margin:2px 0 0}.isl-page .bsd-ban .br{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center}.isl-page .bsd-ban .bsx{display:flex;gap:3px}.isl-page .bsd-ban .bl{text-align:center;font-size:7px;color:#5F6E80;border-top:2px solid #C9D3DF;padding-top:2px}
.isl-page .bsd-ban .bi{width:26px;height:28px;border-radius:6px;background:#E3F5EC;border:2px solid #1E8E5A;display:grid;place-items:center;font:700 8px/1 sans-serif;color:#1E8E5A}.isl-page .bsd-ban .bi.r{background:#FCE8E8;border-color:#D64545;color:#D64545}.isl-page .bsd-ban .bi.w{background:#FDF3DC;border-color:#B7791F;color:#B7791F}.isl-page .bsd-ban .bi.na,.isl-page .bsd-ban .bi.kos{background:#F3F6FA;border:2px dashed #C9D3DF;color:#8896a6}
.isl-page .bsd-cat{border:1px solid #C9D3DF;border-radius:6px;padding:6px 9px;font-size:9.5px;color:#1B2B3A;min-height:84px;background:repeating-linear-gradient(#fff 0 21px,var(--bsl) 21px 22px);background-position:0 20px;white-space:pre-wrap}
.isl-page .bsd-tt{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:10px}.isl-page .bsd-tt>div{border:1px solid #C9D3DF;border-radius:6px;height:92px;display:flex;flex-direction:column;align-items:center;padding:6px;font-size:9.5px}.isl-page .bsd-tt b{color:var(--bsa);font-size:10px}
.isl-page .bsd-tt .ar{flex:1;width:100%;position:relative}.isl-page .bsd-tt .ar img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:70%;max-height:48px;object-fit:contain}.isl-page .bsd-tt .ar .ttd{z-index:1;opacity:1}.isl-page .bsd-tt .ar .cap{z-index:2;opacity:.3;max-height:74px}.isl-page .bsd-tt .ar .kos{position:absolute;inset:0;display:grid;place-items:center;color:#C3CCD7;font-size:8px}.isl-page .bsd-tt small{color:#8896a6;font-size:8px}
.isl-page .bsd-lamp{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.isl-page .bsd-lamp b{font-size:13px;color:var(--bsa);letter-spacing:.05em}.isl-page .bsd-lamp .np{font:700 13px ui-monospace,monospace;color:var(--bsa);border:2px solid var(--bsa);border-radius:5px;padding:2px 9px}
.isl-page .bsd-xph{position:relative;border-radius:6px;background:#EEF2F6;overflow:hidden;color:#fff}.isl-page .bsd-xph img{width:100%;height:100%;object-fit:cover;display:block}.isl-page .bsd-xph.kos{background:#F3F6FA;border:1px dashed #C9D3DF;color:#8896a6}
.isl-page .bsd-xph .lb{position:absolute;left:0;top:0;background:var(--bsa);color:#fff;font-size:9px;font-weight:700;padding:3px 8px;border-bottom-right-radius:6px}.isl-page .bsd-xph .ts{position:absolute;left:6px;bottom:5px;font-size:7.5px;background:rgba(0,0,0,.55);padding:2px 5px;border-radius:3px}.isl-page .bsd-xph .tg{position:absolute;right:0;top:0;background:#D64545;font-size:8.5px;font-weight:700;padding:3px 8px;border-bottom-left-radius:6px}.isl-page .bsd-xph .tg.t{background:#B7791F}.isl-page .bsd-xph .md{position:absolute;inset:0;display:grid;place-items:center;font-size:9px}
.isl-page .bsd-xtr{display:grid;grid-template-columns:200px 1fr;gap:12px;border:1px solid #DDE3EA;border-radius:6px;padding:7px;margin-bottom:8px;align-items:start}.isl-page .bsd-xtr dl{margin:0;font-size:9.5px;display:grid;grid-template-columns:70px 1fr;gap:3px 8px}.isl-page .bsd-xtr dt{color:#5F6E80}.isl-page .bsd-xtr dd{margin:0}.isl-page .bsd-xtr h5{margin:0 0 5px;font-size:11px;color:var(--bsa)}
.isl-page .bsd-xg2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
`;
const pasangCss = () => { if (document.getElementById("bsd-css")) return; const s = document.createElement("style"); s.id = "bsd-css"; s.textContent = CSS; document.head.appendChild(s); };

const kolomSeimbang = (A) => { // 3 kolom berimbang, area tidak dipecah
  const tot = A.reduce((x, a) => x + a.items.length + 1.5, 0), L = [[], [], []]; let k = 0, c = 0;
  A.forEach((a) => { if (k < 2 && c >= (tot * (k + 1)) / 3 - (a.items.length + 1.5) / 2 && L[k].length) k++; L[k].push(a); c += a.items.length + 1.5; });
  return L;
};
const foto = (x, h, lb, extra = "") => (x && x.url ? `<div class="bsd-xph" style="height:${h}px"><img src="${e(x.url)}" crossorigin="anonymous" alt=""><span class="lb">${e(lb)}</span>${extra}<span class="ts">${e([x.w ? tglJam(x.w) : "", koordTeks(x)].filter(Boolean).join(" · "))}</span></div>` : `<div class="bsd-xph kos" style="height:${h}px"><span class="lb" style="background:#8896a6">${e(lb)}</span><span class="md">Belum ada foto</span></div>`);

/** Blok HTML dokumen (urut). d = tampilan dokumen: lihat tampilanDari di daftar bawah. */
export function bangunBlok(d) {
  const f = d.f, ent = d.ent, tm = daftarTemuan(f), aktif = f.areas.map((a) => ({ n: a.n, items: a.items.filter((i) => !i.na) })).filter((a) => a.items.length), semua = aktif.flatMap((a) => a.items);
  const cnt = (k) => semua.filter((i) => i.s === k).length, belum = semua.length - cnt("b") - cnt("r") - cnt("t"), unit = UN[f.unit].n + " · " + f.milik + (f.milik === "Vendor" && f.vendor ? " (" + f.vendor + ")" : "");
  const dd = (t, v, k = "") => `<div class="${k}"><dt>${t}</dt><dd>${v}</dd></div>`, peta = f.lokK ? '<div class="mp"><i style="left:0;top:58%;width:100%;height:4px"></i><i style="left:38%;top:0;width:4px;height:100%"></i><b>📍</b></div>' : "";
  const blok = [];
  blok.push(`<div class="bsd-jdl"><h1>${e(JUDUL_DOK[f.jenis])}</h1><div>No. ${e(d.no)} · ${e(tglPanjang(d.tgl))}</div></div>`);
  blok.push(`<div class="bsd-ih${f.lokK ? "" : " tanpa"}"><div class="np"><small>Nopol</small><b>${e(f.np)}</b><span>${e(unit)}</span></div><dl>${dd("Jenis", e(f.jenis))}${dd("Tanggal", e(tglPanjang(d.tgl) + " · " + jamTeks(d.tgl)))}${dd(labelPihak(f.jenis), e(f.pihak.nama) + "<small>" + e(peranTeks(f)) + (f.pihak.kontak ? " · " + e(f.pihak.kontak) : "") + "</small>")}${dd("Odometer · BBM", e(f.odo || "–") + " km · " + e(f.bbm))}${dd(labelLokasi(f.jenis).replace("Alamat ", "Lokasi "), f.lok ? e(f.lok) + (f.lokK ? "<small>" + e(koordTeks(f.lokK)) + "</small>" : "") : "–", "w2")}</dl>${peta}</div>`);
  blok.push(`<div class="bsd-sm"><div class="ok"><b>${cnt("b")}</b>Baik</div><div class="no"><b>${cnt("r")}</b>Rusak</div><div class="w"><b>${cnt("t")}</b>Tidak ada</div><div><b>${belum}</b>Belum diisi</div><div><b>${rataBan(f.ban)}%</b>Rata-rata ban</div><div class="tot">${semua.length} item diperiksa</div></div>`);
  blok.push(`<div><div class="bsd-sub">Temuan yang perlu ditindaklanjuti (${tm.length})</div>${tm.length ? `<table class="bsd-tm"><tr><th style="width:26px">No</th><th style="width:84px">Jenis</th><th>Lokasi / item</th><th>Keterangan</th><th style="width:52px">Foto</th></tr>${tm.map((t, i) => `<tr><td class="c">T${i + 1}</td><td>${e(t.j)}</td><td>${e(t.l)}</td><td>${e(t.k)}</td><td class="c">${t.f ? "Hal 2" : "–"}</td></tr>`).join("")}</table>` : '<div style="font-size:9.5px;color:#5F6E80">Tidak ada temuan.</div>'}</div>`);
  const lg = (k, t, s) => `<div><i class="${k}">${k === "k" ? "–" : k.toUpperCase()}</i><span><b>${t}</b><small>${s}</small></span></div>`;
  blok.push(`<div><div class="bsd-sub">Checklist lengkap</div><div class="bsd-lg">${lg("b", "Baik", "Ada dan berfungsi normal")}${lg("r", "Rusak", "Tidak berfungsi baik · lihat Temuan")}${lg("t", "Tidak ada", "Tidak tersedia atau hilang")}${lg("k", "Belum diperiksa", "Item belum dinilai")}</div></div>`);
  const st = { b: "B", r: "R", t: "T" }, ar = (a) => `<div><div class="bsd-h">${e(a.n)}</div>${a.items.map((i) => `<div class="bsd-c"><i class="${i.s || "k"}">${st[i.s] || "–"}</i><span>${e(i.n)}</span></div>`).join("")}</div>`;
  blok.push(`<div class="bsd-g3">${kolomSeimbang(aktif).map((c) => `<div>${c.map(ar).join("")}</div>`).join("")}</div>`);
  let k = 0; const ban = UN[f.unit].rows.map(([l, a, c]) => { const sisi = (n) => Array.from({ length: n }, () => { const i = k++, v = f.ban[i]; return `<i class="bi ${kelasBan(v)}">${v === "t" ? "–" : v === "" || v == null ? "?" : v + "%"}</i>`; }).join(""); return `<div class="br"><div class="bsx">${sisi(a)}</div><span class="bl">${e(l)}</span><div class="bsx">${sisi(c)}</div></div>`; }).join("");
  blok.push(`<div class="bsd-bf"><div><div class="bsd-sub">Kondisi ban · rata-rata ${rataBan(f.ban)}%</div><div class="bsd-ban">${ban}</div></div><div><div class="bsd-sub">Catatan</div><div class="bsd-cat">${e(d.catatan || "")}</div></div></div>`);
  const kotak = (jud, gbr, nama, ket) => `<div><b>${e(jud)}</b><div class="ar">${gbr || '<span class="kos">TTD</span>'}</div><span>(${e(nama || "……………………")})</span><small>${e(ket)} · Tgl/Jam ......</small></div>`;
  const wakil = (f.ttdWakil && f.ttdWakil.url ? `<img class="ttd" src="${e(f.ttdWakil.url)}" crossorigin="anonymous" alt="">` : f.pakaiTtd && d.ttd ? `<img class="ttd" src="${e(d.ttd)}" alt="">` : "") + (f.pakaiCap && d.cap ? `<img class="cap" src="${e(d.cap)}" alt="">` : ""), pen = f.ttdPenerima && f.ttdPenerima.url ? `<img class="ttd" src="${e(f.ttdPenerima.url)}" crossorigin="anonymous" alt="">` : "";
  const bW = kotak(ttdKiri(f.jenis), wakil, d.namaWakil, NAMA_ENT[ent]), bP = kotak(ttdKanan(f.jenis), pen, f.pihak.nama, peranTeks(f));
  blok.push(`<div class="bsd-tt">${bW}${bP}</div>`);
  // Hal 2: lampiran foto
  blok.push(`<div class="isl-hal-baru bsd-lamp"><b>LAMPIRAN FOTO</b><span class="np">${e(f.np)}</span></div>`);
  tm.map((t, i) => ({ ...t, n: "T" + (i + 1) })).filter((t) => t.f).forEach((t) => blok.push(`<div class="bsd-xtr">${foto(t.f, 135, t.n, `<span class="tg${t.j === "Rusak" ? "" : " t"}">${e(t.j)}</span>`)}<div><h5>${t.n} · ${e(t.j)}</h5><dl><dt>Lokasi</dt><dd>${e(t.l)}</dd><dt>Keterangan</dt><dd>${e(t.k)}</dd><dt>Waktu</dt><dd>${e(t.f.w ? tglJam(t.f.w) : "–")}</dd><dt>Tindak lanjut</dt><dd>..................................................</dd></dl></div></div>`));
  blok.push(`<div><div class="bsd-sub" style="margin-top:0">Foto 4 sisi unit</div><div class="bsd-xg2">${SISI.map(([key, l]) => foto(f.foto[key], 190, l)).join("")}</div></div>`);
  return blok;
}

/** Tampilan dokumen dari keadaan formulir (f) + pelengkap: { f, ent, no, tgl(ms), catatan, ttd, cap, namaWakil }. */
export const tampilanDari = (f, { ent = "isl", no = "DRAF (belum terbit)", tgl = Date.now(), catatan = "" } = {}) => {
  const D = window.__islDok || {};
  return { f, ent: ent === "lpc" ? "lpc" : "isl", no, tgl, catatan, ttd: D.ttdSaya ? D.ttdSaya() : "", cap: D.cap ? D.cap() : "", namaWakil: f.namaOleh || (D.namaSaya ? D.namaSaya() : "") };
};

/** Render ke halaman A4 (host di luar layar; panggil host.remove() setelah dipakai). */
export async function renderBast(d) {
  if (!window.__islDok) throw new Error("Modul dokumen belum termuat. Muat ulang halaman.");
  pasangCss();
  const lpc = d.ent === "lpc", pt = NAMA_ENT[lpc ? "lpc" : "isl"];
  return window.__islDok.render(bangunBlok(d), { judul: `${JUDUL_DOK[d.f.jenis]} No. ${d.no}`, lanjut: `Lanjutan · ${d.f.np}`, footer: `${pt} · BAST No. ${d.no}`, hal: (i, n) => `Hal ${i}/${n}`, entitas: d.ent });
}
/** PDF Blob (A4, jumlah halaman mengikuti isi). */
export async function pdfBast(d) {
  const r = await renderBast(d);
  try { const pdf = await window.__islDok.pdf(r.pages); return { blob: pdf.output("blob"), n: r.n }; } finally { r.host.remove(); }
}
