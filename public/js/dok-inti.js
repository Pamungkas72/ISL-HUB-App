/* Inti dokumen bergaya quotation (kop, bingkai tema-b, entitas ISL/LPCL, render halaman A4, PDF). Dipakai app-core.js dan akun Daily Job saja (tanpa app-core). */
(() => {
'use strict';
const esc = a => String(a ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/* Entitas penerbit dokumen: isl (bawaan, dokumen lama tanpa field) atau lpc (PT Liani Prima Cahaya Logistik). Alamat, telepon, email, tagline sama. */
const ENTITAS = { isl: { nama: 'PT Indo Sukses Logistik', kop: 'PT INDO SUKSES LOGISTIK', sing: 'ISL' }, lpc: { nama: 'PT Liani Prima Cahaya Logistik', kop: 'PT LIANI PRIMA CAHAYA LOGISTIK', sing: 'LPCL', logo: 'img/logo-lpcl.jpg' } };
const entDari = e => (e === 'lpc' ? 'lpc' : 'isl');
/* Aksen LPCL: biru -> marun/merah tua, oranye -> merah (docs/entitas-penerbit.md). Warna lain dialihkan menurut rona; netral dan gelap tetap. */
const LPC_WARNA = { '0E5A82': '74013C', '1E8FC0': 'A3123F', '2B7BBF': 'A3123F', 'F89000': 'D8012D', 'E07F00': 'D8012D', 'F2994A': 'D8012D', '0A3D66': '74013C', '1462A3': 'A3123F', 'F28C28': 'D8012D' };
function warnaLpc(h) {
  const m = /^(#?)([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return h; const u = m[2].toUpperCase(); if (LPC_WARNA[u]) return m[1] + LPC_WARNA[u];
  const r = parseInt(u.slice(0, 2), 16) / 255, g = parseInt(u.slice(2, 4), 16) / 255, b = parseInt(u.slice(4), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < (l > .8 ? .02 : .08) || l < .2) return h;
  const sat = d / (1 - Math.abs(2 * l - 1)); let hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu = (hu * 60 + 360) % 360;
  const nh = hu >= 180 && hu <= 250 ? 340 : (hu >= 20 && hu <= 50 ? 350 : null); if (nh === null) return h;
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs((nh / 60) % 2 - 1)), mm = l - c / 2;
  return m[1] + [c, 0, x].map(v => Math.round((v + mm) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/* CSS aksen LPCL dibuat dari DOC_CSS: hanya deklarasi yang warnanya berubah disalin (selektor diberi kelas .lpc pada lembar), supaya tata letak tidak ikut tertimpa */
function cssLpc(css) {
  const pecah = t => { const o = []; let d = 0, q = '', b = ''; for (const c of t) { if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(') d++; else if (c === ')') d--; if (c === ';' && !d && !q) { o.push(b); b = ''; } else b += c; } if (b.trim()) o.push(b); return o; };
  return css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => {
    const i = r.indexOf('{'); if (i < 0) return ''; const sel = r.slice(0, i).trim();
    const ubah = pecah(r.slice(i + 1)).map(x => ({ x, y: x.replace(/(#|%23)([0-9a-f]{6})\b/gi, (a, p, h) => p + warnaLpc(h).replace('#', '')) })).filter(z => z.x !== z.y).map(z => z.y.trim());
    if (!ubah.length) return '';
    const sl = sel.split(',').map(x => x.trim()).filter(Boolean).map(x => /^\.isl-page/.test(x) ? x.replace('.isl-page', '.isl-page.lpc') : /^\.tema-/.test(x) ? '.isl-page.lpc' + x : '.isl-page.lpc ' + x).join(',');
    return sl + '{' + ubah.join(';') + '}';
  }).filter(Boolean).join('\n');
}
const LOGO_ENT = {};
/* logo entitas sebagai data URL (aman untuk tangkapan PDF dan Word); ISL memakai logo profil/bawaan */
async function logoEntitas(e, bawaan) {
  if (entDari(e) !== 'lpc') return bawaan; if (LOGO_ENT.lpc) return LOGO_ENT.lpc;
  try { const b = await (await fetch(ENTITAS.lpc.logo)).blob(); LOGO_ENT.lpc = await new Promise((ok, gagal) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = gagal; f.readAsDataURL(b); }); } catch (er) { return ENTITAS.lpc.logo; }
  return LOGO_ENT.lpc;
}
/* "Cetak atas nama perusahaan": dua kartu pilihan entitas penerbit; hasil 'isl' | 'lpc' | null (batal). ctx: { logo (logo ISL), rekAda (rekening LPCL terisi) } */
function pilihEntitas(awal = 'isl', boleh = true, ctx = {}) {
  if (!boleh) return Promise.resolve('isl');
  return new Promise(async res => {
    const d = document.createElement('div'); d.className = 'mr-konfirm'; let pilih = entDari(awal);
    const logoI = await logoEntitas('isl', ctx.logo || window.__ISL_LOGO || ''), logoL = await logoEntitas('lpc');
    const kartu = (k, logo, ket) => `<label class="ent-kartu" data-ent="${k}"><input type="radio" name="ent-pilih" value="${k}" ${pilih === k ? 'checked' : ''}><span class="ent-kartu__logo"><img src="${esc(logo)}" alt=""></span><span class="ent-kartu__t"><b>${esc(ENTITAS[k].nama)}</b><small>${esc(ket)}</small></span></label>`;
    d.innerHTML = `<div class="mr-konfirm__kotak" role="dialog" aria-modal="true"><h3>Cetak atas nama perusahaan</h3><div class="mr-konfirm__isi"><p style="margin:0 0 10px">Pilih perusahaan penerbit. Nomor dokumen dan kop mengikuti pilihan ini.</p><div class="ent-pilih">${kartu('isl', logoI, 'Operasional dan layanan ISL')}${kartu('lpc', logoL, 'Biasanya untuk sewa-menyewa unit')}</div><div class="mr-banner mr-banner--peringatan ent-rek" data-penting ${pilih === 'lpc' && !ctx.rekAda ? '' : 'hidden'}><div>Rekening LPCL belum diisi di Pengaturan. Dokumen memakai rekening ISL.</div></div></div>
      <div class="mr-konfirm__aksi"><button class="mr-btn" data-x="batal">Batal</button><button class="mr-btn mr-btn--utama" data-x="ok">Lanjut</button></div></div>`;
    document.body.appendChild(d);
    d.addEventListener('change', ev => { if (ev.target.name === 'ent-pilih') { pilih = ev.target.value; const w = d.querySelector('.ent-rek'); if (w) w.hidden = !(pilih === 'lpc' && !ctx.rekAda); } });
    const tutup = v => { d.remove(); res(v); };
    d.querySelector('[data-x="batal"]').onclick = () => tutup(null); d.querySelector('[data-x="ok"]').onclick = () => tutup(pilih); const c = d.querySelector('input:checked'); if (c) c.focus();
  });
}
const DOC_CSS = `
.isl-page{width:794px;height:1123px;background:#fff;position:relative;overflow:hidden;font-family:ISLInt,Arial,sans-serif;color:#1e2833;font-size:11.6px;line-height:1.55;padding:46px 54px 0;box-sizing:border-box;text-align:left}
.isl-page *{box-sizing:border-box}
.isl-top,.isl-bot{position:absolute;left:0;right:0;height:7px;background:#1E8FC0;z-index:3}.isl-top{top:0}.isl-bot{bottom:0}
.isl-top:after{content:"";position:absolute;left:0;top:0;height:7px;width:150px;background:#F89000}
.isl-body>:last-child{margin-bottom:0 !important}
.isl-body{height:1003px;overflow:hidden;position:relative}
.isl-foot{position:absolute;left:54px;right:54px;bottom:30px;display:flex;justify-content:space-between;font-size:9px;color:#7a8794;border-top:1px solid #dfe4ea;padding-top:6px}
.isl-wm{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-28deg);font-size:120px;font-family:ISLPJS,Arial;font-weight:800;color:rgba(16,35,63,.05);letter-spacing:12px;pointer-events:none;white-space:nowrap;z-index:5}
/* Kop surat (desain A "rapi sejajar", dipilih 3 Nov 2026, menggantikan desain B): logo, garis pemisah vertikal bergradasi, lalu teks usaha sejajar tengah dengan logo; garis gradasi biru-oranye memisahkan kop dari judul. Berlaku untuk semua quotation. */
/* KOP DIKUNCI (3 Nov 2026): tinggi kop, ukuran logo, dan jarak ke garis TETAP di semua kerapatan (d0/d1/d2), tema, dan panjang isi deskripsi.
   Posisi garis di bawah kop selalu sama: padding atas halaman 40px + kop 90px + jarak 12px. Hanya jarak SESUDAH garis yang boleh mengikuti kerapatan.
   Bila deskripsi terlalu panjang, tulisannya yang diperkecil (lihat kunciKop), bukan kop yang membesar. */
.isl-kopA{display:flex;align-items:center;gap:16px;height:90px;min-height:90px;max-height:90px;overflow:hidden;box-sizing:border-box}.isl-kopA .lg{height:72px;width:auto;flex:none}
.isl-kopA .dv{width:2px;align-self:stretch;margin:8px 0;border-radius:2px;background:linear-gradient(#1E8FC0,#F89000);flex:none}
.isl-kopA .ki{font-size:9.6px;line-height:1.6;color:#4a5866;max-width:330px;min-width:0;transform-origin:left center}.isl-kopA .ki>span{display:block}
.isl-kopA .ki b{display:block;font-family:ISLPJS,Arial;font-weight:700;font-size:14px;letter-spacing:1.2px;color:#0E5A82;margin-bottom:1px}
.isl-kopA .ki .tg{font-style:italic;font-weight:700;color:#E07F00;margin-bottom:2px}
.isl-kopA .kk{display:grid;grid-template-columns:auto auto;justify-content:start;column-gap:18px;row-gap:2px;margin-top:4px;font-size:9.2px;line-height:1.4}
.isl-kopA .kk .it{display:flex;align-items:flex-start;gap:5px;min-width:0}.isl-kopA .kk .it>span{white-space:nowrap}.isl-kopA .kk .it.al{grid-column:1/-1}.isl-kopA .kk .it.al>span{white-space:normal}
.isl-kopA .kk svg{width:10.5px;height:10.5px;flex:none;margin-top:1.5px;fill:none;stroke:#1E8FC0;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

.isl-kopA-garis{height:2px;border-radius:2px;background:#1E8FC0;margin:12px 0 20px}
.isl-page.d1 .isl-kopA-garis{margin-bottom:14px}.isl-page.d2 .isl-kopA-garis{margin-bottom:8px}


.isl-kop2{display:flex;align-items:center;gap:12px;padding:0 0 8px;border-bottom:2px solid #1E8FC0;margin-bottom:12px;height:46px;min-height:46px;max-height:46px;overflow:hidden;box-sizing:border-box}
.isl-kop2 .lg2{height:28px;width:auto;flex:none}.isl-kop2 .k2{min-width:0}.isl-kop2 .k2>b,.isl-kop2 .k2>span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.isl-kop2 .k2{flex:1;text-align:right;font-size:10px;color:#4a5866;line-height:1.45}.isl-kop2 .k2 b{font-family:ISLPJS,Arial;font-weight:700;color:#10233F;font-size:10.5px}
.isl-hd{display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #dfe4ea;border-bottom:1px solid #dfe4ea;padding:16px 0 14px;margin:6px 0 18px}
.isl-hd h1{margin:0;font-family:ISLPJS,Arial;font-weight:800;font-size:25px;letter-spacing:-.3px;color:#10233F;line-height:1}
.isl-hd .s{font-size:9.5px;letter-spacing:2px;text-transform:uppercase;color:#F89000;font-weight:700;margin-top:6px}
.isl-hd .n{text-align:right}.isl-hd .n small{display:block;font-size:9px;letter-spacing:1.4px;text-transform:uppercase;color:#7a8794;font-weight:700}.isl-hd .n b{font-family:ISLPJS,Arial;font-size:13px;color:#10233F;font-weight:700}.isl-hd .n span{display:block;color:#4a5866;margin-top:3px}
.isl-two{display:block;margin-bottom:16px}
.isl-two .l{font-size:9px;letter-spacing:1.4px;text-transform:uppercase;color:#7a8794;font-weight:700;margin-bottom:3px}.isl-two b{font-family:ISLPJS,Arial;font-weight:700;color:#10233F;font-size:12px}.isl-two .up b{font-family:ISLInt,Arial;font-size:11.6px}
.isl-two__pr{display:flex;gap:12px;align-items:baseline;margin:-4px -4px 9px;padding:6px 10px;background:#fff;border-radius:7px}.isl-two__pr .l{margin:0;white-space:nowrap}
.isl-two__al{font-size:11px;line-height:1.4;margin-top:1px}
.isl-two__meta{display:flex;flex-wrap:wrap;gap:4px 28px;margin-top:6px;font-size:10.8px}.isl-two__meta .l{display:inline;margin:0 7px 0 0}.isl-two__meta b{font-family:ISLInt,Arial;font-size:11.4px}.isl-two__meta small{font-size:10.8px}
.isl-p{text-align:justify;margin:0 0 12px}
table.isl-t{width:100%;border-collapse:collapse;font-size:10.6px;margin-top:4px;table-layout:fixed}
.isl-t th{background:#DCEAF7;color:#10233F;font-family:ISLPJS,Arial;font-weight:700;font-size:9.4px;letter-spacing:.5px;text-transform:uppercase;padding:8px;text-align:left;border:1px solid #fff;border-bottom:2px solid #1E8FC0}
.isl-t td{padding:6px 8px;border-bottom:1px solid #DDE6EF;vertical-align:middle;word-wrap:break-word}
.isl-t tbody tr:not(.bag):not(.sub):not(.tot):not(.terb):nth-child(even) td{background:#F6FAFD}
.isl-t .r{text-align:right;white-space:nowrap}.isl-t .c{text-align:center}
/* "Rp" ikut font dan warna angkanya (em bawaan browser miring); hanya untuk baris yang ditandai rpSama */
.isl-page .isl-t em.rp.rp--sama{font:inherit;color:inherit;margin-right:3px}
.isl-t tr.bag td{background:#EAF2FA;font-family:ISLPJS,Arial;font-weight:700;font-size:9.6px;letter-spacing:.6px;color:#10233F;border-left:3px solid #F89000}
.isl-t tr.sub td{font-family:ISLPJS,Arial;font-weight:700;font-size:10px;color:#10233F;background:#F1F7FC}
.isl-t tr.tot td{background:#FDEBD3;color:#10233F;font-family:ISLPJS,Arial;font-weight:800;font-size:11.6px;padding:9px 8px;border:none;border-top:2px solid #F89000}
.isl-t tr.terb td{border:none;padding:8px 0 0;font-size:10px;color:#5b6977;font-style:italic}
.isl-t .ket{font-size:9.6px;color:#6b7886}
.isl-cc tbody tr td{background:none !important;border-bottom:1px solid #E7ECF2}
.isl-page .isl-t.isl-cc th{font-size:12.5px !important;font-weight:800 !important;letter-spacing:.4px;padding:10px 8px}
.isl-page table.isl-t.isl-dep th{font-size:12.5px !important;font-weight:800 !important;text-transform:none;letter-spacing:.3px;padding:10px 8px}
.isl-page table.isl-t.isl-dep td{font-size:11px}
/* Depo dan Trucking Trailer desain C: kartu per grup dengan kepala berwarna, baris dipisah garis putus-putus, harga tebal */
.isl-page table.isl-t.isl-dep, .isl-page table.isl-t.isl-trl{border:1px solid #d9e0e8;border-radius:10px;overflow:hidden;border-collapse:separate;border-spacing:0}
.isl-page table.isl-t.isl-dep caption, .isl-page table.isl-t.isl-trl caption{background:linear-gradient(90deg,#2b6cb0,#4f9fd8);color:#fff;text-align:left;padding:8px 12px;font-size:12.5px;font-weight:700;caption-side:top}
.isl-page table.isl-t.isl-dep thead th, .isl-page table.isl-t.isl-trl thead th{background:#f3f7fb;color:#44556b;padding:7px 12px}
.isl-page table.isl-t.isl-dep caption .isl-fl-sub, .isl-page table.isl-t.isl-trl caption .isl-fl-sub{color:#eaf3fb;font-weight:500;opacity:.92;margin-left:8px}
.isl-page table.isl-t.isl-dep tbody td, .isl-page table.isl-t.isl-trl tbody td{border-bottom:1px dashed #dfe5ec;padding:8px 12px;color:#0f2238;background:#fff}
.isl-page table.isl-t.isl-dep tbody tr:last-child td, .isl-page table.isl-t.isl-trl tbody tr:last-child td{border-bottom:0}
.isl-page table.isl-t.isl-dep td.r, .isl-page table.isl-t.isl-trl td.r, .isl-page table.isl-t.isl-dep td.c, .isl-page table.isl-t.isl-trl td.c{font-weight:700;font-size:11.5px}
.isl-cc td.cc-no{text-align:center;font-weight:700;color:#C86A12;width:34px}
.isl-cc tr.cc-induk td.cc-uraian{font-weight:700;color:#10233F}
.isl-cc tr.cc-anak td.cc-uraian{padding-left:22px;color:#33414f}
.isl-cc tbody tr.cc-induk:not(:first-child) td{border-top:2px solid #F89000}
.isl-cc tbody tr:last-child td{border-bottom:2px solid #F89000}
.isl-mx caption{caption-side:top;text-align:left;font-family:ISLPJS,Arial;font-weight:800;font-size:11.5px;color:#10233F;padding:0 0 5px}
.isl-mx th .su{display:block;font-weight:500;text-transform:none;letter-spacing:0;font-size:8.6px;color:#4a5866}
.isl-mx td.c{text-align:center}
.isl-page .isl-ffinfo{border:1px solid #d9e6f2;border-radius:10px;margin-bottom:12px;overflow:hidden}
.isl-page .isl-ffinfo .alur,.isl-page .isl-ffinfo .bar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,2fr) minmax(0,1fr);padding:0 14px}
.isl-page .isl-ffinfo .alur{position:relative;padding-top:11px;padding-bottom:9px}
.isl-page .isl-ffinfo .bar{background:#F4F9FD;border-top:1px solid #d9e6f2;padding-top:8px;padding-bottom:8px}
.isl-page .isl-ffinfo div>div{overflow-wrap:anywhere}
.isl-page .isl-ffinfo .alur>div:nth-child(2),.isl-page .isl-ffinfo .alur>div:nth-child(3),.isl-page .isl-ffinfo .bar>div:nth-child(2),.isl-page .isl-ffinfo .bar>div:nth-child(3){text-align:center;padding:0 6px}
.isl-page .isl-ffinfo .alur>div:nth-child(4),.isl-page .isl-ffinfo .bar>div:nth-child(4){text-align:right}
.isl-page .isl-ffinfo i{display:block;width:9px;height:9px;border-radius:50%;border:2px solid;box-sizing:border-box;margin-bottom:5px}
.isl-page .isl-ffinfo .alur>div:nth-child(2) i,.isl-page .isl-ffinfo .alur>div:nth-child(3) i{margin-left:auto;margin-right:auto}
.isl-page .isl-ffinfo .alur>div:nth-child(4) i{margin-left:auto}
.isl-page .isl-ffinfo s{position:absolute;top:15px;height:1.5px;text-decoration:none}
.isl-page .isl-ffinfo span{display:block;font-size:8.4px;letter-spacing:.7px;text-transform:uppercase;font-weight:700;color:#7a8794}
.isl-page .isl-ffinfo b{display:block;font-size:11px;line-height:1.35;color:#10233F}
.isl-page .isl-ffinfo em{display:block;font-size:11px;font-style:normal;color:#8c9bab}
.isl-page .isl-ffinfo b.term{color:#D97706}
.isl-page .isl-ffinfo small{display:block;font-size:9px;color:#5b6977;white-space:nowrap}
.isl-page table.isl-t.isl-ff{box-sizing:border-box;width:100%;border:1px solid rgba(14,90,130,.28);border-radius:5px;overflow:hidden;border-collapse:separate;border-spacing:0;margin:0 0 5px}
.isl-page table.isl-t.isl-ff th{background:#0E5A82;color:#fff;border:0;border-right:1px solid rgba(255,255,255,.28);font-size:9px;letter-spacing:.3px;padding:5px 8px;line-height:1.35;white-space:nowrap}
.isl-page table.isl-t.isl-ff td{padding:4.5px 8px;font-size:10.9px;line-height:1.35;border-right:1px solid rgba(14,90,130,.16);border-bottom:1px solid rgba(14,90,130,.16)}
.isl-page table.isl-t.isl-ff th:last-child,.isl-page table.isl-t.isl-ff td:last-child{border-right:0}
.isl-page table.isl-t.isl-ff tbody tr:last-child td{border-bottom:0}
.isl-page table.isl-t.isl-ff tbody tr.bag td{background:#fff;font-family:ISLPJS,Arial;font-weight:800;font-size:10.9px;letter-spacing:0;color:#0E5A82;border-left:0;border-bottom:1px solid rgba(14,90,130,.28)}
.isl-page table.isl-t.isl-ff tbody tr:not(.bag) td{background:#fff}
.isl-page table.isl-t.isl-ff td:nth-child(3),.isl-page table.isl-t.isl-ff tbody tr:not(.bag) td:last-child{font-weight:700}
.isl-page .isl-ffkurs{box-sizing:border-box;border:1px solid rgba(14,90,130,.28);border-radius:5px;padding:6px 12px;margin-top:5px;font-size:10.6px;font-weight:700;color:#10233F}
.isl-page .isl-fftot{box-sizing:border-box;display:flex;justify-content:space-between;background:#0E5A82;color:#fff;border-radius:5px;padding:7px 12px;font-family:ISLPJS,Arial;font-weight:800;font-size:12px}
.isl-t tr.terb td{background:transparent !important}
.isl-sat{display:block;font-size:8.5px;color:#9ca3af;margin-top:1px;font-weight:400}
.isl-page table.isl-t.isl-d3{margin-top:0;margin-bottom:0}
.isl-page table.isl-t.isl-d3 caption{background:#f3f7fb;color:#44556b;font-size:9.5px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;padding:5px 8px;text-align:left;border-top:1px solid #dde6ef;border-bottom:1px solid #dde6ef}
.isl-page table.isl-t.isl-d3 td{padding:7px 8px;font-size:11px}
.isl-page table.isl-t.isl-d3 tbody td.r{font-weight:700;white-space:normal}
.isl-page table.isl-t.isl-d3 tbody tr:not(.bag):nth-child(even) td{background:#f8fafc}
.isl-page table.isl-t.isl-d3.isl-d3--fcl:not(.isl-mx):not(.isl-kisi) thead th{background:#f8fafc;color:#44556b;font-size:9px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;padding:5px 8px;border:0;border-top:1px solid #dde6ef;border-bottom:1px solid #dde6ef}
.isl-page table.isl-t.isl-d3--fcl tbody td:not(:first-child){text-align:right}
.isl-h4{margin:16px 0 4px;font-family:ISLPJS,Arial;font-weight:800;font-size:12.5px;color:#10233F;display:flex;align-items:center;gap:10px}.isl-h4:after{content:"";flex:1;height:1px;background:#dfe4ea}
.isl-gt{font-family:ISLPJS,Arial;font-weight:700;font-size:10.4px;color:#10233F;margin:8px 0 2px}
.isl-ti{display:flex;gap:6px;font-size:10.8px;text-align:justify;margin-bottom:2px;padding-left:2px}.isl-ti .n{flex:none;width:20px}.isl-sub{display:block;padding-left:14px;text-indent:0}
.isl-ttd{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:28px}.isl-ttd .col{text-align:center}
.isl-ttd .lbl{height:38px;line-height:1.45}.isl-ttd .lbl b{font-family:ISLPJS,Arial;font-weight:700;color:#10233F}
.isl-ttd .sg{height:132px;display:flex;align-items:center;justify-content:center;margin:2px 0 4px;position:relative}
/* TTD 100% di bawah, cap opasitas 30% menumpuk di atasnya (efek timbul); keduanya tepat di tengah kolom */
.isl-ttd .sg img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:auto}
.isl-ttd .sg .cap{height:104px;opacity:.3;z-index:2}
/* nama, jabatan, dan tanggal customer dibuat pudar supaya tulisan pena tidak bertabrakan dengan cetakan */
.isl-ttd .col:last-child .rA,.isl-ttd .col:last-child .rB,.isl-ttd .col:last-child .rC{opacity:.45}.isl-ttd .sg .tt{height:68px;z-index:1}
.isl-ttd .sg.kos{border:1px dashed #b4bfca;border-radius:4px;align-items:flex-end;padding-bottom:6px;font-size:9px;color:#8a97a4}
.isl-ttd .rA{height:26px;margin:0 22px;border-bottom:1.5px solid #10233F;font-family:ISLPJS,Arial;font-weight:700;color:#10233F;line-height:22px}
.isl-ttd .rB{height:20px;font-size:10.5px;color:#4a5866;line-height:20px;margin-top:2px}
.isl-ttd .rC{height:24px;line-height:24px;margin-top:6px;font-size:11px;color:#3b4856}
.isl-ttd .rC i{display:inline-block;width:120px;border-bottom:1px solid #10233F;margin-left:6px;height:14px;vertical-align:baseline}
/* Tanggal ringkas (3 Nov 2026): tanggal tanda tangan ISL dihapus; isian tanggal customer sejajar dengan keterangan nama jelas */
.isl-ttd .rBt{display:flex;justify-content:space-between;align-items:baseline;margin:2px 22px 0;text-align:left}.isl-ttd .rBt .tgl{color:#3b4856;white-space:nowrap}.isl-ttd .rBt .tgl i{display:inline-block;width:72px;border-bottom:1px solid #10233F;margin-left:6px;height:11px;vertical-align:baseline}
.isl-note{margin:34px 0 0;text-align:left;font-family:ISLPop,Arial;font-style:italic;font-weight:300;font-size:9px;line-height:1.5;color:#7a8794}.isl-note b{font-weight:500}
.isl-page.d1{font-size:11px;line-height:1.5}
.isl-page.d1 .isl-hd{margin:4px 0 12px;padding:11px 0 10px}.isl-page.d1 .isl-hd h1{font-size:22px}.isl-page.d1 .isl-two{margin-bottom:11px}.isl-page.d1 .isl-two__pr{margin-bottom:7px;padding:4px 10px}.isl-page.d1 .isl-p{margin-bottom:8px}
.isl-page.d1 table.isl-t{font-size:10.2px}.isl-page.d1 .isl-t th{padding:6px 7px}.isl-page.d1 .isl-t td{padding:4px 7px}.isl-page.d1 .isl-t tr.tot td{padding:7px}.isl-page.d1 .isl-t tr.terb td{padding-top:5px}
.isl-page.d1 .isl-h4{margin:10px 0 3px}.isl-page.d1 .isl-gt{margin:5px 0 1px}.isl-page.d1 .isl-ti{font-size:10.3px;margin-bottom:1px}
.isl-page.d1 .isl-ttd{margin-top:14px}.isl-page.d1 .isl-ttd .lbl{height:34px;line-height:1.35}.isl-page.d1 .isl-ttd .sg{height:112px}.isl-page.d1 .isl-ttd .sg .cap{height:90px}.isl-page.d1 .isl-ttd .sg .tt{height:58px}.isl-page.d1 .isl-ttd .rA{height:22px;line-height:20px}.isl-page.d1 .isl-ttd .rB{height:18px;line-height:18px}.isl-page.d1 .isl-ttd .rC{height:22px;line-height:22px;margin-top:4px}.isl-page.d1 .isl-note{margin-top:16px}
.isl-page.d2{font-size:10.6px;line-height:1.45}
.isl-page.d2 .isl-hd{margin:2px 0 8px;padding:8px 0 7px}.isl-page.d2 .isl-hd h1{font-size:19px}.isl-page.d2 .isl-hd .s{margin-top:3px}.isl-page.d2 .isl-two{margin-bottom:7px}.isl-page.d2 .isl-two__pr{margin-bottom:5px;padding:3px 10px}.isl-page.d2 .isl-two__meta{margin-top:3px}.isl-page.d2 .isl-p{margin-bottom:6px}
.isl-page.d2 table.isl-t{font-size:10px}.isl-page.d2 .isl-t th{padding:5px 6px}.isl-page.d2 .isl-t td{padding:3px 6px}.isl-page.d2 .isl-t tr.tot td{padding:5px 6px}.isl-page.d2 .isl-t tr.terb td{padding-top:3px;font-size:9.4px}
.isl-page.d2 .isl-h4{margin:7px 0 2px;font-size:11.5px}.isl-page.d2 .isl-gt{margin:3px 0 1px;font-size:9.8px}.isl-page.d2 .isl-ti{font-size:10px;margin-bottom:0}
.isl-page.d2 .isl-ttd{margin-top:8px;gap:30px}.isl-page.d2 .isl-ttd .lbl{height:30px;line-height:1.3}.isl-page.d2 .isl-ttd .sg{height:96px;margin:0}.isl-page.d2 .isl-ttd .sg .cap{height:76px}.isl-page.d2 .isl-ttd .sg .tt{height:50px}.isl-page.d2 .isl-ttd .rA{height:20px;line-height:18px}.isl-page.d2 .isl-ttd .rB{height:16px;line-height:16px;font-size:10px}.isl-page.d2 .isl-ttd .rC{height:18px;line-height:18px;margin-top:2px;font-size:10.4px}.isl-page.d2 .isl-note{margin-top:8px;font-size:8.6px}

.isl-t th{background:#EEF3F8;color:#1B3556;font-size:8.2px;letter-spacing:.7px;padding:4px 8px;line-height:1.25;border:0;border-top:1.5px solid #1E8FC0;border-bottom:1px solid #C5D3E2}
.isl-mx thead tr:nth-child(2) th{border-top:0;padding:3px 8px;background:#F5F8FC;color:#3C5575}
.isl-t td{padding:5px 8px;font-size:10.2px;border-bottom:1px solid #E7EDF3}
.isl-t tbody tr:not(.bag):not(.sub):not(.tot):not(.terb):nth-child(even) td{background:transparent}
.isl-t tr.bag td{background:transparent;border-left:0;border-bottom:1px solid #C5D3E2;padding:8px 8px 3px;font-size:8.8px;letter-spacing:.9px;color:#1E8FC0;font-weight:800}
.isl-t tr.sub td{background:#F7FAFD;font-size:9.6px;padding:4px 8px}
.isl-t tr.tot td{background:#FDEBD3;font-size:10.8px;padding:6px 8px;border-top:1.5px solid #F89000}
.isl-mx caption{font-size:10.5px;padding:0 0 4px}.isl-mx th .su{font-size:7.8px}
.isl-page.d1 .isl-t th{padding:3px 7px}.isl-page.d1 .isl-t td{padding:3.5px 7px}.isl-page.d2 .isl-t th{padding:3px 6px}.isl-page.d2 .isl-t td{padding:2.5px 6px}
.isl-page.d1 .isl-t tr.bag td{padding:6px 7px 2px}.isl-page.d2 .isl-t tr.bag td{padding:4px 6px 2px}

/* ================= TEMA GRAFIS (tema-a Gelombang, tema-b Diagonal, tema-c Lingkaran lembut) ================= */
.isl-page[class*="tema-"] .isl-top,.isl-page[class*="tema-"] .isl-bot{display:none}
.isl-page[class*="tema-"]::before{content:"";position:absolute;left:0;top:0;width:794px;height:1123px;background-repeat:no-repeat;background-size:794px 1123px;pointer-events:none}
.tema-b::before{background-image:url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20794%201123'%20width='794'%20height='1123'%3E%3Cdefs%3E%3ClinearGradient%20id='s'%20x1='0'%20y1='0'%20x2='0'%20y2='1'%3E%3Cstop%20offset='0'%20stop-color='%231E8FC0'/%3E%3Cstop%20offset='.7'%20stop-color='%235FB9E2'/%3E%3Cstop%20offset='1'%20stop-color='%23F89000'/%3E%3C/linearGradient%3E%3ClinearGradient%20id='d'%20x1='0'%20y1='0'%20x2='1'%20y2='0'%3E%3Cstop%20offset='0'%20stop-color='%232FA3D6'/%3E%3Cstop%20offset='1'%20stop-color='%231E8FC0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20x='0'%20y='0'%20width='12'%20height='1123'%20fill='url(%23s)'/%3E%3Cpolygon%20points='604,0%20794,0%20794,99%20568,99'%20fill='url(%23d)'/%3E%3Cpolygon%20points='566,0%20590,0%20554,99%20530,99'%20fill='%23F89000'/%3E%3Cpolygon%20points='620,0%20634,0%20598,99%20584,99'%20fill='%239FD3EE'%20opacity='.7'/%3E%3Cpolygon%20points='12,1123%20360,1123%20380,1101%2012,1101'%20fill='url(%23d)'/%3E%3Cpolygon%20points='380,1101%20360,1123%20382,1123%20402,1101'%20fill='%23F89000'/%3E%3C/svg%3E")}.tema-b.isl-lanjut::before{background-image:url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%20794%201123'%20width='794'%20height='1123'%3E%3Cdefs%3E%3ClinearGradient%20id='s'%20x1='0'%20y1='0'%20x2='0'%20y2='1'%3E%3Cstop%20offset='0'%20stop-color='%231E8FC0'/%3E%3Cstop%20offset='.7'%20stop-color='%235FB9E2'/%3E%3Cstop%20offset='1'%20stop-color='%23F89000'/%3E%3C/linearGradient%3E%3ClinearGradient%20id='d'%20x1='0'%20y1='0'%20x2='1'%20y2='0'%3E%3Cstop%20offset='0'%20stop-color='%232FA3D6'/%3E%3Cstop%20offset='1'%20stop-color='%231E8FC0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20x='0'%20y='0'%20width='12'%20height='1123'%20fill='url(%23s)'/%3E%3Cpolygon%20points='694,0%20794,0%20794,40%20682,40'%20fill='url(%23d)'/%3E%3Cpolygon%20points='668,0%20684,0%20672,40%20656,40'%20fill='%23F89000'/%3E%3Cpolygon%20points='12,1123%20360,1123%20380,1101%2012,1101'%20fill='url(%23d)'/%3E%3Cpolygon%20points='380,1101%20360,1123%20382,1123%20402,1101'%20fill='%23F89000'/%3E%3C/svg%3E")}
/* ---- A: Gelombang Langit ---- */
/* ---- B: Diagonal Dinamis ---- */
.isl-page.tema-b{padding-left:62px;padding-top:18px} .isl-page.tema-b .isl-foot{left:62px;border-top:2px solid #1E8FC0;bottom:34px;color:#4a5866}
.isl-page.tema-b .isl-kop2{border-bottom:2px solid #1E8FC0;margin-bottom:14px;padding-right:110px}
.isl-page[class*="tema-"]{padding-top:40px}.isl-page.tema-b{padding-top:18px}
.isl-page.tema-b .isl-hd{border:0;padding:0;margin:0 0 20px;position:relative;padding-left:16px} .isl-page.tema-b .isl-hd::before{content:"";position:absolute;left:0;top:0;bottom:0;width:6px;border-radius:3px;background:linear-gradient(#1E8FC0,#F89000)}
.isl-page.tema-b .isl-hd h1{color:#0E5A82;font-size:28px;text-transform:uppercase;letter-spacing:.5px} .isl-page.tema-b .isl-hd .s{color:#E07F00}
.isl-page.tema-b .isl-hd .n b{background:#F89000;color:#fff;border-radius:6px;padding:4px 12px;display:inline-block}
.isl-page.tema-b .isl-two{background:#EEF8FD;border-radius:10px;padding:12px 16px;border-left:5px solid #1E8FC0} .isl-page.tema-b .isl-two .l{color:#1E8FC0}
.isl-page.tema-b .isl-t th{background:#1E8FC0;color:#fff;border:0;border-top:0;border-bottom:3px solid #F89000} .isl-page.tema-b .isl-mx thead tr:nth-child(2) th{background:#3AA6D6;color:#fff;border-bottom:3px solid #F89000}
.isl-page.tema-b .isl-mx thead tr:first-child th[rowspan]{border-bottom:3px solid #F89000} .isl-page.tema-b .isl-mx th .su{color:#EAF6FC}
.isl-page.tema-b .isl-t tr.bag td{background:#FFF1DC;color:#B96500;border-left:4px solid #F89000;border-bottom:0} .isl-page.tema-b .isl-t tbody tr:not(.bag):not(.sub):not(.tot):not(.terb):nth-child(even) td{background:#F3FAFE}
.isl-page.tema-b .isl-t tr.tot td{background:#F89000;color:#fff;border-top:0} .isl-page.tema-b .isl-t tr.sub td{background:#E4F3FB;color:#0E5A82} .isl-page.tema-b .isl-mx caption{color:#0E5A82}
.isl-page.tema-b .isl-h4{color:#0E5A82;border-left:5px solid #F89000;padding-left:10px} .isl-page.tema-b .isl-gt{color:#1E8FC0}
/* ---- C: Lingkaran Lembut ---- */

table.isl-t.isl-kisi{border-collapse:collapse;margin-left:-1px}.isl-kisi th,.isl-kisi td{border:1px solid #2b3a4d !important}
.isl-kisi thead th{background:#BFD6EE !important;color:#0B2545 !important;text-align:center;border-bottom:1px solid #2b3a4d !important}
.isl-kisi thead tr:nth-child(2) th{background:#D3E3F4 !important;color:#0B2545 !important}
.isl-kisi td.c,.isl-kisi td:first-child{text-align:center}
.isl-kisi tr.terb td{border:0 !important;border-top:1px solid #2b3a4d !important;text-align:left !important;background:none !important;padding-left:2px}
/* ---- D: tabel proporsional (v2): baris nyaman, header lembut, tidak terbelah di pergantian halaman ---- */
.isl-t tr,.isl-fas .fk{break-inside:avoid;page-break-inside:avoid}
.isl-page .isl-t th{line-height:1.3;vertical-align:middle;padding:8px 9px}
.isl-page .isl-t td{line-height:1.42;padding:6.5px 9px}
.isl-page .isl-t td.r{font-variant-numeric:tabular-nums;white-space:nowrap}
.isl-page.tema-b .isl-t th{background:#E8F3FA;color:#0E5A82;border:0;border-bottom:2px solid #1E8FC0;letter-spacing:.5px}
.isl-page.tema-b .isl-mx thead tr:nth-child(2) th{background:#F2F8FC;color:#0E5A82;border-bottom:2px solid #1E8FC0}
.isl-page.tema-b .isl-t tr.bag td{background:#F5FAFD;color:#0E5A82;border-left:3px solid #1E8FC0;border-bottom:1px solid #D6E6F1}
.isl-page.tema-b .isl-t tbody tr:not(.bag):not(.sub):not(.tot):not(.terb):nth-child(even) td{background:#FAFCFE}
.isl-page.tema-b .isl-t tr.sub td{background:#F0F7FB;color:#0E5A82}
.isl-page.tema-b .isl-t tr.tot td{background:#0E5A82;color:#fff;padding-top:9px;padding-bottom:9px}
.isl-u th.c,.isl-u td.c{text-align:center}.isl-u th.r{text-align:right}.isl-u td.ket{font-size:10px;color:#5b6977}
.isl-u .ket{font-size:9.8px;color:#6b7886;margin-top:1px}
.isl-page.d1 .isl-t td{padding:5px 8px}.isl-page.d2 .isl-t td{padding:4px 7px}
.isl-kurs{margin:2px 0 8px;font-size:10px;font-weight:700;color:#0E5A82;background:#F5FAFD;border:1px solid #D6E6F1;border-radius:6px;padding:5px 10px;display:inline-block}
.isl-fas{margin:2px 0 12px}.isl-fas .fh,.isl-fx .fh{font-family:ISLPJS,Arial;font-weight:800;font-size:9px;letter-spacing:.9px;text-transform:uppercase;color:#1E8FC0;margin:0 0 6px}
.isl-fas .fg{display:flex;flex-wrap:wrap;gap:8px}.isl-fas .fk{flex:1 1 150px;min-width:140px;background:#F5FAFD;border:1px solid #D6E6F1;border-left:3px solid #1E8FC0;border-radius:6px;padding:8px 11px}
.isl-fas .fk small{display:block;font-size:9px;letter-spacing:.6px;text-transform:uppercase;color:#5b6977;font-weight:700}.isl-fas .fk b{display:block;font-family:ISLPJS,Arial;font-weight:800;font-size:17px;color:#10233F;line-height:1.25}
.isl-fas .fk span{display:block;font-size:10px;color:#0E5A82;font-weight:600}.isl-fas .fk em{display:block;font-size:9.6px;color:#6b7886;font-style:normal;margin-top:2px}
.isl-fx{display:flex;gap:22px;margin:12px 0 4px}.isl-fx>div{flex:1}.isl-fx ul{margin:0;padding-left:16px}.isl-fx li{margin:1px 0}.isl-fx p{margin:0}

/* ---- v5: tabel gaya Kartu Bersih + grafis header kanan rata tepi (desain saja). Tabel matriks (isl-mx) dan kisi (isl-kisi) tidak ikut. ---- */
.isl-page.tema-b::before{width:100%;height:100%;background-size:100% 100%;background-position:0 0}
.isl-page.tema-b table.isl-t:not(.isl-mx):not(.isl-kisi){background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(16,35,63,.07);border-collapse:separate;border-spacing:0}
.isl-page.tema-b table.isl-t:not(.isl-mx):not(.isl-kisi) th{background:#4C9BD6;color:#fff;border:0}
.isl-page.tema-b table.isl-t:not(.isl-mx):not(.isl-kisi) tr.bag td{background:#F0F6FC;color:#1E8FC0;font-weight:700;border-left:0;border-bottom:0}
.isl-page.tema-b table.isl-t.isl-ff:not(.isl-mx):not(.isl-kisi) th{background:#0E5A82;color:#fff;border:0;border-right:1px solid rgba(255,255,255,.28);border-radius:0}
.isl-page.tema-b table.isl-t.isl-ff th:last-child{border-right:0}
.isl-page.tema-b table.isl-t.isl-ff tbody tr.bag td{background:#fff !important;color:#0E5A82 !important;font-weight:800;border-left:0;border-bottom:1px solid rgba(14,90,130,.28);font-size:10.9px;letter-spacing:0;padding:4.5px 8px}
.isl-page.tema-b table.isl-t.isl-ff:not(.isl-mx):not(.isl-kisi){border-radius:5px;box-shadow:none;border:1px solid rgba(14,90,130,.28)}
.isl-page.tema-b table.isl-t.isl-ff tbody tr td{border-right-color:rgba(14,90,130,.16) !important;border-bottom-color:rgba(14,90,130,.16) !important}
/* judul kolom sama persis dengan bilah total: warna, sudut, tinggi, tanpa garis pemisah (pemilik, 31 Des 2026) */
.isl-page.tema-b table.isl-t.isl-ff--h:not(.isl-mx):not(.isl-kisi){border:0;background:#0E5A82}
.isl-page.tema-b table.isl-t.isl-ff--h:not(.isl-mx):not(.isl-kisi) th{border:0;font-weight:800;padding:10px 8px}
.isl-page.tema-b table.isl-t:not(.isl-mx):not(.isl-kisi) tbody tr:not(.bag):not(.sub):not(.tot):not(.terb):nth-child(even) td{background:#fff}
.isl-page.tema-b table.isl-t:not(.isl-mx):not(.isl-kisi) td{border-color:#eef2f7}
.isl-flinfo{display:grid;grid-template-columns:1fr 1fr;gap:4px 28px;margin:-6px 0 14px;font-size:11px}
.isl-flinfo div{display:flex;gap:8px;align-items:baseline}.isl-flinfo span{font-size:9px;letter-spacing:1.2px;text-transform:uppercase;color:#7a8794;font-weight:700;min-width:84px}.isl-flinfo b{font-family:ISLPJS,Arial;color:#10233F;font-size:11.4px}
table.isl-fl{margin-top:12px}
.isl-page table.isl-t.isl-fl th, .isl-page table.isl-t.isl-fl td{border:1px solid #B7C6D6}
.isl-page table.isl-t.isl-fl td{vertical-align:middle}
.isl-page table.isl-t.isl-fl tbody td.ind{font-size:9px;font-weight:400;color:#4b5a69}
.isl-fl caption{caption-side:top;text-align:left;font-family:ISLPJS,Arial;font-weight:800;font-size:11.5px;color:#10233F;padding:0 0 6px;background:transparent}
.isl-fl caption .isl-fl-sub{font-family:ISLInt,Arial;font-weight:400;font-size:9.6px;color:#6b7886;margin-left:8px;letter-spacing:0}
.isl-kv td{padding:5px 8px}.isl-kv td.k{color:#5b6977;font-weight:600;background:#F6FAFD !important}
.isl-kv .lnk{color:#1E8FC0;word-break:break-all}
.isl-gal{margin-top:10px}.isl-gal__cap{font-family:ISLPJS,Arial;font-weight:800;font-size:11.5px;color:#10233F;padding:0 0 6px}
.isl-gal__r{display:flex;gap:8px}.isl-gal__r figure{margin:0;flex:0 0 calc((100% - 16px) / 3);max-width:calc((100% - 16px) / 3)}
.isl-gal__i{height:128px;border-radius:6px;overflow:hidden;background:#EAF2FA}.isl-gal__i img{width:100%;height:100%;object-fit:cover;display:block}
.isl-gal figcaption{font-size:9.4px;color:#5b6977;padding:3px 2px 0;line-height:1.3}
.isl-flcat{font-size:10px;color:#5b6977;font-style:italic;margin:8px 0 0}
.isl-jalur{display:block;font-family:ISLPJS,Arial;font-weight:800;font-size:10px;padding:5px 10px;margin:10px 0 5px;border-radius:3px;text-transform:uppercase;letter-spacing:.6px;color:#fff;background:linear-gradient(90deg,#0d5c3a,#1a7a4e)}
.isl-jalur--merah{background:linear-gradient(90deg,#7a1010,#b02020)}
/* ---- Paket ukuran C (disepakati 3 Nov 2026): font tabel lebih besar, jarak baris rapat. Berlaku untuk semua quotation; d1 dan d2 tetap cadangan yang lebih padat. ---- */
.isl-page.d0{font-size:11.8px;line-height:1.5}
.isl-page.d0 .isl-hd{margin:6px 0 14px}.isl-page.d0 .isl-two{margin-bottom:12px}.isl-page.d0 .isl-p{margin-bottom:12px}
.isl-page.d0 .isl-two b{font-size:12.5px}.isl-page.d0 .isl-two .up b{font-size:11.8px}
.isl-page.d0 table.isl-t{font-size:11.4px}
.isl-page.d0 .isl-t th{font-size:9.8px;padding:6px 9px;line-height:1.3}
.isl-page.d0 .isl-t td{font-size:11.4px;padding:4px 9px;line-height:1.3}
.isl-page.d0 .isl-t tr.bag td{font-size:10px;padding:5px 9px 3px}
.isl-page.d0 .isl-t tr.sub td{font-size:10.4px;padding:4px 9px}
.isl-page.d0 .isl-t tr.tot td{font-size:11px;padding:6px 9px}
.isl-page.d0 .isl-t tr.terb td{font-size:10.4px}
.isl-page.d0 .isl-t .ket,.isl-page.d0 .isl-u td.ket{font-size:10px}
.isl-page.d0 .isl-sat{font-size:8.8px}
.isl-page.d0 .isl-t.isl-cc th,.isl-page.d0 table.isl-t.isl-dep th,.isl-page.d0 table.isl-t.isl-trl th{padding:7px 9px}
.isl-page.d0 table.isl-t.isl-d3 td{font-size:11.4px;padding:4px 9px}
.isl-page.d0 table.isl-t.isl-dep tbody td,.isl-page.d0 table.isl-t.isl-trl tbody td{font-size:11.4px;padding:5px 12px}
.isl-page.d0 table.isl-t.isl-dep td.r,.isl-page.d0 table.isl-t.isl-trl td.r,.isl-page.d0 table.isl-t.isl-dep td.c,.isl-page.d0 table.isl-t.isl-trl td.c{font-size:11px}
.isl-page.d0 .isl-ti{font-size:11px}.isl-page.d0 .isl-gt{font-size:10.8px}
.isl-page.d1 .isl-t td{padding:4px 8px}
.isl-page.d1 table.isl-t.isl-dep tbody td,.isl-page.d1 table.isl-t.isl-trl tbody td{font-size:10.6px;padding:4px 12px}.isl-page.d2 table.isl-t.isl-dep tbody td,.isl-page.d2 table.isl-t.isl-trl tbody td{font-size:10.2px;padding:3px 10px}
.isl-page.d1 table.isl-t.isl-d3 td{font-size:10.4px;padding:4px 8px}.isl-page.d2 table.isl-t.isl-d3 td{font-size:10px;padding:3px 7px}

/* ---- Desain C "Kartu ringan" (3 Nov 2026) untuk Depo dan Trailer. Hanya kelas isl-kartu; dokumen terbit lama tetap memakai gaya isl-dep/isl-trl di atas. ----
   Satu kelompok = satu kartu putih bersudut membulat; judul kolom sekali per halaman; kolom 20 ft dan 40 ft diberi warna; satuan/keterangan sub-baris. */
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi){background:none;border-radius:0;box-shadow:none;overflow:visible;border-collapse:separate;border-spacing:0;border:0;margin-top:0;margin-bottom:11px;table-layout:fixed}
.isl-page.tema-b table.isl-t.isl-kartu caption{display:table-caption;caption-side:top;text-align:left;padding:0 0 5px;background:none;color:#10233F;font-family:ISLPJS,Arial;white-space:nowrap}
.isl-kartu caption .bd{display:inline-block;width:21px;height:21px;line-height:21px;border-radius:50%;background:#F89000;color:#fff;font-style:normal;font-weight:800;font-size:10.5px;text-align:center;vertical-align:middle;margin-right:8px}
.isl-kartu caption b{font-weight:800;font-size:12px;vertical-align:middle}
.isl-kartu caption small{font-family:ISLInt,Arial;font-weight:500;font-size:9.4px;color:#7a8794;margin-left:8px;vertical-align:middle}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) thead th{background:none;color:#7a8794;border:0;font-size:8.6px;letter-spacing:1.2px;text-transform:uppercase;font-weight:700;padding:0 14px 5px}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) td{padding:4px 14px;line-height:1.25;border:0;border-bottom:1px solid #eef2f7;background:#fff;color:#10233F;vertical-align:middle;font-size:11px}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) td:first-child{border-left:1px solid #dde6ef}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) td:last-child{border-right:1px solid #dde6ef}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) tbody tr:first-child td{border-top:1px solid #dde6ef}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) tbody tr:last-child td{border-bottom:1px solid #dde6ef}
.isl-kartu tbody tr:first-child td:first-child{border-top-left-radius:10px}.isl-kartu tbody tr:first-child td:last-child{border-top-right-radius:10px}
.isl-kartu tbody tr:last-child td:first-child{border-bottom-left-radius:10px}.isl-kartu tbody tr:last-child td:last-child{border-bottom-right-radius:10px}
.isl-kartu td:first-child b{display:block;font-weight:700;font-size:11.2px}
.isl-kartu td .isl-sat{font-size:9px;color:#8a97a5;margin-top:0;font-weight:400}
.isl-page.tema-b table.isl-t.isl-kartu td.r{text-align:right;white-space:nowrap;font-weight:800;font-size:11px;font-variant-numeric:tabular-nums}
.isl-kartu td.r .rp{font-style:normal;font-weight:500;font-size:8.6px;color:#8a97a5;margin-right:4px}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(2){background:#F3F8FD !important}
.isl-page.tema-b table.isl-t.isl-kartu:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(3){background:#E8F2FB !important}
.isl-page.d1 .isl-kartu td{padding-top:3px !important;padding-bottom:3px !important}.isl-page.d2 .isl-kartu td{padding-top:2px !important;padding-bottom:2px !important}
.isl-page.d2 table.isl-t.isl-kartu{margin-bottom:8px}.isl-page.d2 .isl-kartu td .isl-sat{font-size:8.6px}
/* Kartu ringan untuk Customs Clearance (4 Nov 2026): pita jalur tipis + kartu per sub-kelompok, judul dan kolom harga ada di kepala kartu. Dokumen CC lama tetap isl-d3. */
.isl-page .isl-jalur.isl-jalur--kartu{display:flex;align-items:baseline;gap:8px;margin:12px 0 7px;padding:5px 12px;border-radius:8px;border-left:4px solid;text-transform:none;letter-spacing:0;font-size:12px}
.isl-jalur--kartu b{font-weight:800}.isl-jalur--kartu small{font-family:ISLInt,Arial;font-weight:500;font-size:9.4px;color:#6b7a90}
.isl-page .isl-jalur--k-hijau{background:#E6F4EC;border-left-color:#1A7A4D;color:#145C3A}.isl-page .isl-jalur--k-merah{background:#FBE9E7;border-left-color:#B3261E;color:#8C1D17}
.isl-page .isl-jalur--k-biru{background:#E8F2FB;border-left-color:#1E8FC0;color:#14507F}.isl-page .isl-jalur--k-oranye{background:#FDF0E3;border-left-color:#F89000;color:#9A4F0B}
.isl-page .isl-jalur--k-isl{background:linear-gradient(90deg,#1E8FC0,#3AA6D6);border-left-color:#F89000;color:#fff}.isl-jalur--k-isl small{color:#EAF6FC}
/* Trailer: beberapa buntut dalam satu sel tarif (lencana berwarna; Rangka bawaan tanpa lencana) */
.isl-kartu .ln{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:1px 0}.isl-kartu .ln+.ln{border-top:1px dashed #D5DEE8;margin-top:1px;padding-top:2px}
.isl-kartu .pl{font-family:ISLPJS,Arial;font-weight:800;font-size:7.6px;letter-spacing:.6px;text-transform:uppercase;padding:2px 7px;border-radius:9px;color:#56657A;background:#EDF0F4}
.isl-kartu .pl--oranye{color:#B9640E;background:#FDEBD7}.isl-kartu .pl--hijau{color:#1A7A4D;background:#E3F3EA}
.isl-page.tema-b table.isl-t.isl-kartu--cc:not(.isl-mx):not(.isl-kisi) thead th{background:#F5F8FB;color:#44566C;font-weight:800;padding:5px 14px;border-top:1px solid #DDE6EF;border-bottom:1px solid #E6EEF6;text-align:right;white-space:nowrap}
.isl-page.tema-b table.isl-t.isl-kartu--cc:not(.isl-mx):not(.isl-kisi) thead th:first-child{text-align:left;border-left:1px solid #DDE6EF;border-top-left-radius:10px}
.isl-page.tema-b table.isl-t.isl-kartu--cc:not(.isl-mx):not(.isl-kisi) thead th:last-child{border-right:1px solid #DDE6EF;border-top-right-radius:10px}
.isl-kartu--cc thead .isl-fl-sub{font-weight:500;text-transform:none;letter-spacing:0;color:#7A8794}
.isl-page.tema-b table.isl-t.isl-kartu--cc:not(.isl-mx):not(.isl-kisi) tbody tr:first-child td{border-top:0}
.isl-kartu--cc tbody tr:first-child td:first-child,.isl-kartu--cc tbody tr:first-child td:last-child{border-top-left-radius:0;border-top-right-radius:0}
/* Open Yard (desain B, 23 Nov 2026): kartu tarif sewa dan layanan tambahan, harga di kolom kanan, baris total biru muda, ketentuan sewa sebagai chip, lampiran denah satu halaman. */
.isl-page.tema-b table.isl-t.isl-kartu--oy:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(n){background:#fff !important}
.isl-page.tema-b table.isl-t.isl-kartu--oy:not(.isl-mx):not(.isl-kisi) tbody tr.tot td:nth-child(n){background:#E8F2FB !important;border-top:1px solid #CFE0F0;font-weight:800;font-size:11px;text-align:left !important}
.isl-page.tema-b table.isl-t.isl-kartu--oy:not(.isl-mx):not(.isl-kisi) tbody tr.tot td.r{text-align:right !important;font-size:13px;color:#10233F}
.isl-page.tema-b table.isl-t.isl-kartu--oy3:not(.isl-mx):not(.isl-kisi) thead th:nth-child(2){text-align:left}
.isl-oychip{display:flex;flex-wrap:wrap;gap:7px;margin:2px 0 12px}.isl-oychip span{background:#F3F8FD;border:1px solid #DDE6EF;border-radius:20px;padding:4px 11px;font-size:10px;color:#44566C}.isl-oychip b{color:#10233F;font-weight:700}
.isl-lamp{display:flex;flex-direction:column;height:940px}.isl-lamp__i{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;border:1px solid #DDE6EF;border-radius:10px;overflow:hidden;background:#fff}.isl-lamp__i img{max-width:100%;max-height:100%;object-fit:contain}.isl-lamp__k{font-size:10px;color:#6b7a90;padding-top:6px}
/* Kartu ringan Trucking Distribusi (4 Nov 2026, desain C): pita pick up di dalam kartu (biru, oranye bila semua Express), kolom Layanan berlabel, kolom kelas berselang-seling. */
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) thead th{text-align:right}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) thead th:first-child{text-align:left}.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) thead th.c{text-align:center}
.isl-page.tema-b table.isl-t.isl-kartu--gd{margin-top:12px}.isl-page.tema-b table.isl-t.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) tr>:last-child{padding-right:15px !important}.isl-page.tema-b table.isl-t.isl-kartu--gd caption b{display:inline-block;font-weight:800;font-size:13px;color:#0E6FA8;border-left:5px solid #F89000;padding-left:10px}
.isl-page.tema-b table.isl-t.isl-kartu--dst.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(n):not(:last-child){background:#fff !important}.isl-page.tema-b table.isl-t.isl-kartu--dst.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(n):last-child{background:#F3F8FD !important}.isl-page.tema-b table.isl-t.isl-kartu--dst.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) thead th{white-space:normal}.isl-page.tema-b table.isl-t.isl-kartu--dst.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) thead th:not(.c):not(:last-child){text-align:left}.isl-page.tema-b table.isl-t.isl-kartu--dst.isl-kartu--gd:not(.isl-mx):not(.isl-kisi) tbody tr td:not(.c):not(:last-child){text-align:left}
.isl-kartu--dst tbody td{border-radius:0 !important}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr td{border-top:0;border-bottom:1px solid #eef2f7}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr.gf td{border-top:1px solid #dde6ef}.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr.gl td{border-bottom:1px solid #dde6ef}
.isl-kartu--dst tbody tr.gf td:first-child{border-top-left-radius:10px !important}.isl-kartu--dst tbody tr.gf td:last-child{border-top-right-radius:10px !important}
.isl-kartu--dst tbody tr.gl td:first-child{border-bottom-left-radius:10px !important}.isl-kartu--dst tbody tr.gl td:last-child{border-bottom-right-radius:10px !important}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(2){background:#fff !important;text-align:center}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(n+3):nth-child(odd){background:#F3F8FD !important}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(n+3):nth-child(even){background:#E8F2FB !important}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr.bag td{background:#EEF5FC !important;color:#1c4a78;font-family:ISLPJS,Arial;font-weight:800;font-size:9.6px;letter-spacing:0;text-transform:uppercase;padding:5px 12px;border:0;border-top:7px solid #fff;border-radius:0 6px 6px 0 !important;box-shadow:inset 4px 0 0 #3C8DD0;background-clip:padding-box}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr.bag:first-child td{border-top:0}
.isl-page.tema-b table.isl-t.isl-kartu--dst:not(.isl-mx):not(.isl-kisi) tbody tr.bag--oranye td{background:#FEF3E7 !important;color:#9a5410;box-shadow:inset 4px 0 0 #F89000}
.isl-chip{display:inline-block;font-family:ISLInt,Arial;font-size:8.4px;font-weight:700;padding:1px 8px;border-radius:9px;letter-spacing:.2px}
.isl-chip--rg{background:#E8F2FB;color:#1c5f9a}.isl-chip--ex{background:#FDEBD8;color:#b55d0e}.isl-chip--ok{background:#E6F4EC;color:#145C3A}
.isl-chip--cap{margin-left:10px;vertical-align:middle}
.isl-chip--t{margin-right:6px;text-transform:uppercase;font-size:7.6px;letter-spacing:.6px;font-weight:800;vertical-align:middle}.isl-chip--t+b{display:inline!important}
.isl-chip--dry{background:#EDF0F4;color:#56657A}.isl-chip--cool{background:#E3F3EA;color:#1A7A4D}.isl-chip--chiller{background:#E1F0FA;color:#1E6E9E}.isl-chip--frozen{background:#EEE7FA;color:#5B3FA8}
/* 6 sampai 7 kolom kelas (varian long dipilih): angka dan awalan Rp diperkecil supaya tidak terpotong */
.isl-page.tema-b table.isl-t.isl-kartu--rapat:not(.isl-mx):not(.isl-kisi) td.r{font-size:9.6px;padding-left:1px;padding-right:5px}.isl-kartu--rapat td.r .rp{font-size:7px;margin-right:2px}.isl-page.tema-b table.isl-t.isl-kartu--rapat:not(.isl-mx):not(.isl-kisi) thead th{padding:0 5px 5px 0;letter-spacing:.3px;font-size:7.8px;white-space:normal}.isl-page.tema-b table.isl-t.isl-kartu--rapat:not(.isl-mx):not(.isl-kisi) thead th:first-child{padding-left:14px}.isl-kartu--rapat thead .isl-hsub{font-size:7px !important;white-space:normal !important;line-height:1.15}
.isl-kartu--dst thead .isl-hsub{display:block;text-transform:none;letter-spacing:0;font-weight:500;font-size:7.8px;color:#8a97a5;margin-top:1px;white-space:nowrap}
.isl-page.d1 .isl-kartu--dst tbody tr.bag td{padding-top:3px;padding-bottom:3px}.isl-page.d2 .isl-kartu--dst tbody tr.bag td{padding-top:2px;padding-bottom:2px;border-top-width:5px}
/* ---- Tabel Distribusi (25 Des 2026): judul origin/rute, zebra, bingkai biru tipis membulat ---- */
.isl-page table.isl-t.dz{width:100%;table-layout:fixed;border-collapse:separate !important;border-spacing:0;margin:2px 0 6px}
.isl-page table.isl-t.dz{border-radius:0 !important;overflow:visible !important}.dz caption{caption-side:top;padding:0;text-align:left}.dz-k{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0 7px}
.dz-kj{background:linear-gradient(#F89000,#F89000) left top/5px 100% no-repeat;padding-left:15px;text-align:left}.dz-kj small{display:block;font:700 8px/1.3 ISLPJS,Arial;letter-spacing:1.3px;text-transform:uppercase;color:#1E8FC0}.dz-kj b{display:block;font:800 15px/1.3 ISLPJS,Arial;color:#0E5A82}.dz-ki{font:700 10px ISLPJS,Arial;color:#5B6B80;letter-spacing:.3px}
.isl-page table.isl-t.dz thead th{border:0 !important;color:#fff !important;font:800 13.5px/16px ISLPJS,Arial !important;text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;text-align:left;padding:6px 10px !important;vertical-align:middle}
.isl-page table.isl-t.dz thead th.r{text-align:right !important}.isl-page table.isl-t.dz thead th.c{text-align:center !important;padding-left:2px !important;padding-right:2px !important}
.isl-page table.isl-t.dz.dz-rapat thead th{font-size:12px !important;letter-spacing:0}.isl-page table.isl-t.dz.dz-rapat thead th.r,.isl-page table.isl-t.dz.dz-rapat tbody td.r{padding-left:3px !important;padding-right:5px !important}
.isl-page table.isl-t.dz.dz-n7 thead th,.isl-page table.isl-t.dz.dz-n8 thead th{font-size:10px !important}
.isl-page table.isl-t.dz thead th:first-child{border-radius:12px 0 0 0}.isl-page table.isl-t.dz thead th:last-child{border-radius:0 12px 0 0}
.isl-page table.isl-t.dz tbody td{border:0 !important;background:#fff !important;color:#10233F !important;font:800 13px/1.35 ISLPJS,Arial !important;padding:5px 10px !important;vertical-align:middle;text-align:left;overflow-wrap:break-word}
.isl-page table.isl-t.dz tbody tr.dz-z td{background:#DDEEF9 !important}
.isl-page table.isl-t.dz tbody td.r{text-align:right !important;white-space:nowrap}.isl-page table.isl-t.dz.dz-rapat tbody td.r{font-size:10.5px !important}
.isl-page table.isl-t.dz tbody td.dp-nm{text-align:center !important;padding-left:2px !important;padding-right:2px !important;border-left:1px solid rgba(30,143,192,.28) !important}
.isl-page table.isl-t.dz tbody td:last-child{border-right:1px solid rgba(30,143,192,.28) !important}.isl-page table.isl-t.dz tbody tr:last-child td{border-bottom:1px solid rgba(30,143,192,.28) !important}
.isl-page table.isl-t.dz tbody tr:last-child td:first-child{border-radius:0 0 0 12px}.isl-page table.isl-t.dz tbody tr:last-child td:last-child{border-radius:0 0 12px 0}
.dz .dp-no{font:800 13px ISLPJS,Arial;color:#10233F}.dz td .rp{font:700 8.5px ISLPJS,Arial;font-style:normal;color:#1E8FC0;margin-right:3px;vertical-align:3px}.dz-rapat td .rp{font-size:7px;margin-right:1px}
.dz-lb{display:inline-block;margin-left:8px;padding:0 7px;border:1px solid #1E8FC0;border-radius:99px;font:800 7.5px/13px ISLPJS,Arial;letter-spacing:.6px;text-transform:uppercase;color:#0E5A82;background:#fff;vertical-align:2px}.isl-page table.isl-t.dz-cc thead th.cc-g{background:#1F9D5F !important}.isl-page table.isl-t.dz-cc thead th.cc-r{background:#D64545 !important}.isl-page table.isl-t.dz-cc td small.isl-sat{display:block !important;background:none !important;border:0 !important;border-radius:0 !important;padding:1px 0 0 !important;text-align:right;font-family:ISLInt,Inter,Arial !important;font-style:italic;color:#0E5A82 !important;font-weight:400 !important;font-size:11px !important}.isl-page table.isl-t.dz-cc td small.isl-sat sup{font-size:inherit;vertical-align:baseline;margin-right:2px;top:0}.isl-page table.isl-t.dz-cc td small.isl-sat b{font-weight:700}.dz-rt b{font-weight:800}.dz-rt .dz-o{display:inline-block;white-space:nowrap}.dz-rt u{display:inline-block;text-decoration:none;color:#F89000;padding:0 6px}
.dz-ex{display:inline-block;font:800 7.5px ISLPJS,Arial;letter-spacing:.6px;color:#fff;background:#F89000;border-radius:20px;padding:2px 7px;margin-left:8px;vertical-align:middle}
.dz-nt{display:inline-block;margin-left:8px;font:600 10.5px ISLPJS,Arial;color:#5b6b80;vertical-align:middle}.dz-sup{font:800 9px ISLPJS,Arial;color:#F89000;margin-left:4px;vertical-align:top;top:0}.dz-via{font:500 10px/1.4 ISLInt,Arial;color:#6b7c93}
.dzn{font-size:10px;line-height:1.7;color:#44556b;margin:0 0 6px}.dzn b{color:#F89000;margin-right:7px}.dzn-r{font-size:9.5px}
/* ---- Quotation seragam (kesepakatan 14 Des 2026, docs/kesepakatan/quotation-seragam.md): kop B, kepala A, kaki berkontak, TTD kotak formulir, matriks CC, judul bagian Depo ---- */
.isl-page{--nv:#10233F;--bl:#1E8FC0;--or:#F89000;--ab:#7a8794;--gr:#dde6ef;--k1:#F3F8FD;--k2:#E8F2FB;-webkit-text-size-adjust:100%;text-size-adjust:100%}
/* Kop B: alamat ringkas 2 baris (teks maks 290 px, bebas dari pita diagonal) + pita 7 layanan ISL di bawah garis */
.isl-page .isl-kopA.kb{height:72px;min-height:72px;max-height:72px}.isl-page .isl-kopA.kb .lg{height:66px}.isl-page .isl-kopA.kb .ki{max-width:290px}
.q2-ad{font-size:9px;line-height:1.45;color:#4a5866}.q2-ad span{white-space:nowrap}.q2-ad .al{white-space:normal}.q2-ad em{font-style:normal;color:#1E8FC0;margin:0 4px}
.isl-page .isl-kopA-garis.kb,.isl-page.d1 .isl-kopA-garis.kb,.isl-page.d2 .isl-kopA-garis.kb{margin-top:9px;margin-bottom:7px}.isl-page .isl-kopA-garis.kb.tp{margin-bottom:14px}
.q2-pl{display:flex;justify-content:space-between;align-items:center;gap:7px;margin:0 0 12px;padding:2px 0;font:700 8.6px ISLPJS,Arial;color:#0E5A82;letter-spacing:.3px;white-space:nowrap}
.q2-pl span,.q2-pl i{flex:none}.q2-pl i{width:4px;height:4px;border-radius:50%;background:#F89000}
/* Kop lanjutan B: logo 44 px + garis pemisah + nama perusahaan di kiri, nomor dan customer di kanan */
.isl-kop2.k2b{height:62px;min-height:62px;max-height:62px;gap:10px}.isl-kop2.k2b .lg2{height:44px}
.isl-kop2 .nm{border-left:1px solid #dfe4ea;padding-left:10px;font:800 11px ISLPJS,Arial;color:#10233F;line-height:1.25;white-space:nowrap}
.isl-kop2 .nm small{display:block;font:italic 600 8.5px ISLInt,Arial;color:#F89000}
/* Kepala surat A: baris berlabel, tinggi mengikuti isi; NPWP dan UP rata kanan satu kolom; teks panjang mengecil (pasKop) lalu dipotong "…" */
.q2-kp{display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:16px;row-gap:5px;align-content:start;margin-bottom:10px;padding:9px 16px;border-radius:10px;background:#EEF8FD;border-left:5px solid #1E8FC0;font-size:11px;color:var(--nv)}
.q2-kp .l{padding-top:2px;font-size:8.6px;letter-spacing:1.3px;text-transform:uppercase;color:#1E8FC0;font-weight:700;white-space:nowrap}
.q2-kp b{font-family:ISLPJS,Arial;font-weight:700;font-size:11.6px}.q2-kp .pr{font-size:12px}.q2-kp .nm{font-size:12.5px}
.q2-fit{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;line-height:1.35}.q2-kp .al{-webkit-line-clamp:2}
.q2-kp .rr{display:flex;align-items:baseline;gap:14px;min-width:0}.q2-kp .rr .nm{flex:1;min-width:0}
.q2-kp .pnp .pr{flex:1;min-width:0}.q2-kp .u{flex:none;display:flex;gap:8px;align-items:baseline;justify-content:flex-end;text-align:right;width:208px;max-width:208px;min-width:0;white-space:nowrap}.q2-kp .u .l{padding-top:0}
/* Kaki: kiri nomor + halaman, kanan chip kontak marketing akun penerbit */
.isl-foot.q2fC{align-items:center;gap:10px;padding-top:5px}.q2fC .kl{white-space:nowrap;flex:none}
.q2fC .chip{display:flex;align-items:center;gap:7px;min-width:0;background:#F3F8FD;border:1px solid #dde6ef;border-radius:999px;padding:2.5px 10px;font-size:7.6px;color:#4a5866}
.q2fC .chip .it{display:inline-flex;align-items:center;gap:2px;white-space:nowrap;min-width:0}.q2fC .chip .x{overflow:hidden;text-overflow:ellipsis;display:block;white-space:nowrap}.q2fC .chip .it.x{flex:0 1 auto}
.q2fC svg{width:8px;height:8px;fill:none;stroke:#0E5A82;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;margin-right:2px;flex:none}
/* TTD customer: kotak formulir (area TTD + cap, isian Nama/Jabatan/Tanggal); kolom ISL sejajar bawah */
.isl-ttd:has(.tcB) .col{display:flex;flex-direction:column}.isl-ttd:has(.tcB) .col>.sg{flex:1 0 auto}
.isl-ttd .tcB .bx{border:1px solid #b4bfca;border-radius:4px;margin:0 6px;padding:0 8px 6px;display:flex;flex-direction:column}
.isl-page .isl-ttd .tcB .sg{flex:none;height:100px;margin:0;display:flex;align-items:center;justify-content:center;font-family:ISLScript,cursive;font-size:15px;font-weight:500;color:#10233F;opacity:.22}
.isl-page.d1 .isl-ttd .tcB .sg{height:84px}.isl-page.d2 .isl-ttd .tcB .sg{height:68px}
.isl-ttd .tcB .gr{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;border-top:1px solid #dfe5ea;padding-top:4px}
.isl-ttd .tcB .f{display:flex;flex-direction:column-reverse;height:25px;text-align:left}.isl-ttd .tcB .f.w{grid-column:1/3}
.isl-ttd .tcB .f span{font-family:ISLScript,cursive;font-size:11.5px;font-weight:500;line-height:13px;color:#10233F;opacity:.3}
.isl-ttd .tcB .f i{display:block;height:12px;border-bottom:1px solid rgba(16,35,63,.28)}.isl-ttd .tcB .f.w i{border-bottom:1.5px solid #10233F}
/* garis nama kita sejajar dengan garis Nama customer: area TTD kolom kiri disamakan dengan kotak kanan (selisih diukur dengan Playwright per kepadatan) */
.isl-ttd:has(.tcB) .col:first-child>.sg{flex:none;height:99px}.isl-page.d1 .isl-ttd:has(.tcB) .col:first-child>.sg{height:87px}.isl-page.d2 .isl-ttd:has(.tcB) .col:first-child>.sg{height:79px}
/* Judul bagian Depo (A-D): lencana huruf oranye + nama + keterangan, di dalam caption agar ikut tabelnya antar halaman */
.q2-sec{display:flex;align-items:center;gap:9px;margin:0;font-family:ISLPJS,Arial;color:var(--nv)}
.q2-sec>i{flex:none;width:24px;height:24px;line-height:24px;border-radius:50%;background:var(--or);color:#fff;font-style:normal;font-weight:800;font-size:11.5px;text-align:center}
.q2-sec>b{font-weight:800;font-size:13.5px}.q2-sec>small{font-family:ISLInt,Arial;font-weight:500;font-size:9.6px;color:var(--ab)}
.q2-sec:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--gr),transparent)}
/* jarak judul blok ke tabel sama dengan prototipe (14 px di atas, 7 px di bawah) supaya jumlah lembar tidak bertambah */
.isl-page.tema-b table.isl-t.isl-kartu caption:has(.q2-sec,.q2-pita){padding:0}
.isl-kartu caption .q2-sec{padding:3px 0 7px}.isl-kartu caption .q2-sec>b{font-size:13.5px}.isl-kartu caption .q2-sec>small{font-size:9.6px;margin-left:0}
.isl-kartu caption .dp-pita small{margin-left:2px;font-size:10.5px;color:rgba(0,0,0,.55)}.isl-kartu caption .dp-pita{margin-top:0}.isl-kartu caption .dp-info{font-family:ISLInt,Arial}
/* Matriks tarif Customs Clearance: satu tabel Green/Red, pita bagian putih beraksen warna, nominal Jakarta rata kanan, sel pojok chip Tj. Priok dan CGK */
.q2-mx{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;border:1px solid #e3eaf2;border-radius:10px;overflow:hidden;font-size:11px;margin-bottom:10px}
.q2-mx th,.q2-mx td{padding:7px 10px;border-bottom:1px solid #eef2f7}.q2-mx tbody tr:last-child td{border-bottom:0}
.q2-mx .gj th{font:800 10px ISLPJS,Arial;letter-spacing:.6px;text-transform:uppercase;text-align:center;color:#fff;padding:6px}
.q2-mx .gj .hj{background:#1F9D60}.q2-mx .gj .mr{background:#D64545}
.q2-mx .gj th.pt{background:#fff;color:var(--nv);text-align:left;padding:4px 10px;border-left:4px solid var(--or);border-bottom:1px solid #e3eaf2}
.o3{display:flex;gap:6px;align-items:center;white-space:nowrap}.o3 .ch{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font:800 10px ISLPJS,Arial;color:var(--nv);max-width:300px;overflow:hidden;text-overflow:ellipsis}
.o3 .k{background:#E1EEF9}.o3 .k svg{color:#1E8FC0}.o3 .u{background:#FDEBD7}.o3 .u svg{color:#E8831F}
.q2-mx .uk th{background:#fff;font:700 9.5px ISLInt,Arial;color:var(--ab);text-align:right}.q2-mx .uk th:first-child{text-align:left}
.q2-mx td.r{text-align:right;font:800 11px ISLPJS,Arial;color:var(--nv);white-space:nowrap;font-variant-numeric:tabular-nums}
.q2-mx td.r .rp{font:700 8px ISLPJS,Arial;color:var(--bl);margin-right:2px;vertical-align:5px;letter-spacing:.3px}
.q2-mx td.hj{background:#F6FBF8}.q2-mx td.mr{background:#FEF8F8}.q2-mx td.r.x{color:#b8c2cd;font-weight:500}
.q2-mx td b{font:700 11px ISLPJS,Arial;color:var(--nv)}
.q2-mx tr.bd td{background:#fff;color:var(--nv);padding:10px 12px 6px;border-bottom:2px solid var(--c);font:800 10px ISLPJS,Arial;letter-spacing:.8px;text-transform:uppercase}
.q2-mx tr.bd td b{font:800 10px ISLPJS,Arial;color:var(--nv)}.q2-mx tr.bd small{font:500 9px ISLInt,Arial;letter-spacing:0;text-transform:none;color:var(--ab);margin-left:8px}
.q2-mx tr.bd .bi{display:inline-flex;width:22px;height:22px;border-radius:50%;background:var(--c);color:#fff;align-items:center;justify-content:center;vertical-align:middle;margin-right:8px}
.q2-mx tr.b1{--c:#1E8FC0}.q2-mx tr.b2{--c:#17A2B8}.q2-mx tr.b3{--c:#F89000}.q2-mx tr.b4{--c:#7A5AD6}.q2-mx tr.b5{--c:#6B7B8C}
/* Tabel Trailer rute berpita (14 Des 2026): chip asal → tujuan, 20 ft biru dan 40 ft oranye lebar tetap, baris belang; lencana sasis berat satu warna oranye */
.q2-mx.tq td{height:36px;padding:4px 10px}.q2-mx.tq td b{font:700 11px ISLPJS,Arial}
.pn{color:var(--or);flex:none;vertical-align:-1px}
.tc .gj th.pt{font:800 11px ISLPJS,Arial;text-transform:none;letter-spacing:.2px}.tc .gj th.pt small{display:block;font:500 8.5px ISLInt,Arial;color:var(--ab)}
.tc .gj th.c20,.tc .gj th.c40{color:#fff;text-align:right;padding:6px 10px;font-size:11px}.tc .gj th.c20{background:var(--bl)}.tc .gj th.c40{background:var(--or)}
.tc td.c20{background:#F4F8FC}.tc td.c40{background:#FEF8F0}
.tc tr.z td{background:#F8FAFC}.tc tr.z td.c20{background:#E9F2FA}.tc tr.z td.c40{background:#FCEFDD}
.rc{display:flex;align-items:center;gap:5px;white-space:nowrap;min-width:0}.rc .cp{min-width:0;overflow:hidden;text-overflow:ellipsis}
.rc .cp{padding:2px 8px;border-radius:999px;font:700 10.5px ISLPJS,Arial;color:var(--nv)}.rc .cp.o{background:#E1EEF9}.rc .cp.d{background:#EEF1F5}
.q2-l{display:inline-block;font-family:ISLPJS,Arial;font-weight:800;font-size:7.6px;letter-spacing:.5px;text-transform:uppercase;padding:2px 7px;border-radius:9px;color:#56657A;background:#EDF0F4;vertical-align:middle}
.q2-l--oranye{color:#B9640E;background:#FDEBD7}
.rc .q2-em{margin-left:auto;flex:none}
/* Distribusi 18 Des 2026: tabel rute berkotak (sama dengan prototipe) */
.q2-pita{display:flex;align-items:center;gap:7px;margin:8px 0 4px;font-family:ISLPJS,Arial;font-weight:800;font-size:9px;letter-spacing:.5px;text-transform:uppercase;color:var(--nv)}
.q2-pita:before{content:"";width:3px;height:12px;border-radius:2px;background:var(--bl)}
.q2-pita small{font-family:ISLInt,Arial;font-weight:500;font-size:9px;letter-spacing:0;text-transform:none;color:var(--ab)}
.q2-pita--hijau:before{background:#1F9D60}.q2-pita--merah:before{background:#D64545}.q2-pita--oranye:before{background:var(--or)}
.q2-info{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 9px}
.q2-info span{display:inline-flex;gap:5px;align-items:baseline;padding:3px 10px;border-radius:999px;background:var(--k1);border:1px solid var(--gr);font-size:9.4px;color:var(--ab)}
.q2-info b{color:var(--nv);font-weight:700;font-size:10px}
.q2-l--biru{color:#1F5F96;background:#E1EEF9}
.q2-l--hijau{color:#1A7A4D;background:#E3F3EA}
/* Gudang (20 Des 2026): baris kartu membulat, blok satuan dan tarif bergradasi putih ke biru (sama dengan prototipe) */
.g-ink{color:#1A7A4D;font-weight:700;font-size:10px}.g-mt{color:var(--ab);font-size:10px;font-style:italic;font-weight:400}
.isl-kartu td.r small.isl-sat{display:table;margin-left:auto}
.isl-page.tema-b table.isl-t.isl-kartu.g-b{border-collapse:separate !important;border-spacing:0 4px !important;border:0 !important;border-radius:0 !important;width:100% !important;table-layout:fixed}
.isl-page.tema-b table.isl-t.isl-kartu.g-b thead th{background:transparent !important;border:0 !important;padding-top:0 !important;padding-bottom:2px !important;text-align:right}
.isl-page.tema-b table.isl-t.isl-kartu.g-b thead th:first-child{text-align:left}
.isl-page.tema-b table.isl-t.isl-kartu.g-b tbody tr td{background:#fff !important;border:0 !important;border-top:1px solid #C5D3E2 !important;border-bottom:1px solid #C5D3E2 !important;border-radius:0 !important;padding-top:5px !important;padding-bottom:5px !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b tbody tr td:first-child{border-left:1px solid #C5D3E2 !important;border-radius:12px 0 0 12px !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b:not(.isl-mx):not(.isl-kisi) tbody tr td:last-child{border-right:1px solid #C5D3E2 !important;border-radius:0 12px 12px 0 !important;background:linear-gradient(90deg,#EEF5FB,#C4E0F4) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b tbody tr td:not(:first-child):not(:last-child){background:linear-gradient(90deg,#fff,#EEF5FB) !important}
/* dua kolom nominal (PLB B/E/F/H, Depo 20/40 ft): kedua kolom ada di zona gradasi */
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-2 tbody tr td:nth-child(2){background:linear-gradient(90deg,#EEF5FB,#DCEBF8) !important;border-radius:0 !important;border-right:0 !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-2 tbody tr td:nth-child(3):last-child{background:linear-gradient(90deg,#DCEBF8,#C4E0F4) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct thead th:nth-child(2){text-align:left}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(2){text-align:left !important;background:#fff !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct .ct-b,.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct td:nth-child(2) .isl-sat{font-family:inherit;font-size:9.2px;font-weight:500;line-height:1.35;color:#4A5B70;letter-spacing:0;text-align:left}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct.g-2 tbody tr td:nth-child(3){background:linear-gradient(90deg,#EEF5FB,#DCEBF8) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-ct.g-2 tbody tr td:nth-child(4):last-child{background:linear-gradient(90deg,#DCEBF8,#C4E0F4) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-3:not(.g-ct) tbody tr td:nth-child(2),.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-3.g-ct tbody tr td:nth-child(3){background:linear-gradient(90deg,#fff,#EEF5FB) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-3:not(.g-ct) tbody tr td:nth-child(3),.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-3.g-ct tbody tr td:nth-child(4){background:linear-gradient(90deg,#EEF5FB,#DCEBF8) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-3 tbody tr td:last-child{background:linear-gradient(90deg,#DCEBF8,#C4E0F4) !important}
.isl-page.tema-b table.isl-t.isl-kartu.g-b.g-2 tbody tr td[colspan]{background:linear-gradient(90deg,#EEF5FB,#C4E0F4) !important;border-radius:0 12px 12px 0 !important;border-right:1px solid #C5D3E2 !important}
.isl-page:not(.isl-lanjut) .isl-body{overflow:visible}
.isl-page:not(.isl-lanjut) .isl-kopA-garis{margin-right:-54px;border-radius:2px 0 0 2px}
.isl-glamp .q2-sec{margin-bottom:10px}.isl-glamp__g{display:grid;grid-template-columns:1fr 1fr;gap:14px}.isl-glamp__g--1{grid-template-columns:1fr}.isl-glamp__c{min-width:0;break-inside:avoid}
.isl-glamp__f{width:100%;aspect-ratio:var(--ar,4/3);background:#E4E8ED;border-radius:10px;overflow:hidden}.isl-glamp__f img{width:100%;height:100%;object-fit:cover;display:block}
.isl-glamp__k{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:5px;font:800 11.5px ISLPJS,Arial;color:var(--nv)}.isl-glamp__k span{font:500 10px ISLInt,Arial;color:var(--ab);text-align:right}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td.dp-tj{vertical-align:middle}
.dp-p td.dp-as{vertical-align:middle}
.dp-lay{margin-top:3px}.dp-lay .q2-l{display:inline-block}
.dp-p td.dp-ko{color:#b7c2d0;font-weight:600}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td{padding-top:7px !important;padding-bottom:7px !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td.dp-lg{background:#F3F8FC !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) thead th.dp-lg{background:#E3EEF8 !important;color:#1F5F96}
.dp-n6 th,.dp-n6 td.r{padding-left:3px !important;padding-right:4px !important}
.dp-n5 td.r{padding-left:4px !important;padding-right:6px !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td{padding-bottom:2px !important;border-bottom:0 !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-cs td{padding:0 8px 7px 8px !important;border-top:0 !important;background:#fff !important}
.dp-cn{display:inline-flex;align-items:center;gap:4px;font:600 9px ISLInt,Arial;color:#6b7c93;margin-right:12px;white-space:nowrap}
.dp-cn i{display:inline-block;width:11px;height:11px;line-height:11px;text-align:center;border-radius:50%;border:1px solid #9fb1c6;font:700 8px ISLInt,Arial;font-style:italic;color:#6b7c93}
.dp-p td.dp-as,.dp-p td:first-child{white-space:nowrap}
.dp-rt{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);column-gap:6px;align-items:center}
.dp-rt .dp-o{text-align:right;overflow-wrap:anywhere}.dp-rt .dp-d{text-align:left;overflow-wrap:anywhere}.dp-rt .dp-pn{text-align:center}
.dp-rt .dp-o{text-align:left}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-z td,.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-cs.dp-z td{background:#F4F7FB !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-z td.dp-lg{background:#E9F1F9 !important}
.dp-rt{grid-template-columns:minmax(0,1fr) minmax(30px,.8fr) minmax(0,1fr)}
.dp-rt .dp-pn{position:relative;display:block;height:12px;min-width:30px;font-size:0;line-height:0}
.dp-rt .dp-pn:before{content:"";position:absolute;left:0;right:3px;top:50%;border-top:1.6px solid var(--or);transform:translateY(-50%)}
.dp-rt .dp-pn:after{content:"";position:absolute;right:0;top:50%;width:6px;height:6px;border-top:1.8px solid var(--or);border-right:1.8px solid var(--or);transform:translateY(-50%) rotate(45deg);transform-origin:center}
.dp-rt .dp-pn{height:6px}
.dp-rt{grid-template-columns:minmax(0,1fr) 30px minmax(0,1fr);column-gap:4px}
.dp-rt{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
.dp-rt .dp-o,.dp-rt .dp-d{flex:0 1 auto;min-width:0;text-align:left;overflow-wrap:anywhere}
.dp-rt .dp-pn{flex:none;width:18px;min-width:18px;height:8px}
.dp-rt .dp-o,.dp-rt .dp-d{overflow-wrap:break-word}
.dp-rt .dp-o,.dp-rt .dp-d{min-width:auto;max-width:100%}
.dp-nh{text-align:center}
.dp-no{display:inline-block;font:800 11px ISLPJS,Arial;color:var(--nv)}
.dp-p td.dp-nm{text-align:center;vertical-align:middle;width:34px}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td.dp-nm{padding-left:2px !important;padding-right:2px !important;background:#F3F8FC !important}
.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) thead th{border-top:1px solid #B9C7D8 !important}.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) thead th:first-child,.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr:not(.dp-cs) td:first-child{border-left:1px solid #B9C7D8 !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) thead th.c{padding-left:2px !important;padding-right:2px !important}
.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) th,.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr td{border-right:1px solid #B9C7D8 !important;border-bottom:1px solid #B9C7D8 !important}
.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td{border-bottom:1px dashed #D5DEE9 !important}
.dp-p td.dp-sv{text-align:center;vertical-align:middle}
.dp-n2 .dp-rt b,.dp-n3 .dp-rt b{font-weight:800;font-size:11px}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) thead th{text-align:center !important;font-weight:900 !important;font-size:11px !important;letter-spacing:.6px;padding-top:7px !important;padding-bottom:7px !important}
.isl-page.tema-b table.dp-p thead th,.isl-page.tema-b table.dp-p thead th.dp-lg{color:#000 !important;font-weight:900 !important}
.dp-p td.r .rp{font-weight:700 !important;opacity:.7}
.dp-p .dp-no,.dp-p .dp-rt b,.dp-p td.r,.dp-p td.r .rp,.dp-p .q2-l{color:#000 !important;font-weight:800 !important}
.dp-p .dp-cs,.dp-p .dp-cn,.dp-p .dp-cn i{color:rgba(0,0,0,.55) !important;font-weight:500 !important}
/* multi drop (prototipe quotation-seragam): alur vertikal Distribusi, chip titik + lencana Trailer Domestik, catatan kaki titik di luar paket */
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-md:not(.dp-z) td{background:#fff !important}
.dp-fl{position:relative;padding-left:16px;margin:2px 0}.dp-fl:before{content:"";position:absolute;left:4px;top:7px;bottom:7px;width:2px;background:var(--or)}
.dp-fl div{position:relative;margin-left:-16px;padding-left:16px !important;font:700 10.5px ISLInt,Arial;color:var(--nv);padding:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dp-fl div:before{content:"";position:absolute;left:0;top:6px;width:6px;height:6px;border-radius:50%;background:#fff;border:2px solid var(--or)}
.dp-fl div.dp-m{color:var(--ab);font-weight:600}.dp-fl div.dp-m:before{border-color:#9fb1c6}
.dp-fl div:last-child:before{background:var(--or)}
.dp-fl em{font:700 8px ISLInt,Arial;font-style:normal;color:var(--ab);margin-left:4px}
.dp-fn{font:600 9px ISLInt,Arial;color:var(--ab);margin:2px 0 6px}
.dp-p .dp-fl,.dp-p .dp-fl div,.dp-p .dp-fl .dp-m{color:#000 !important;font-weight:800 !important}
.dp-p .dp-fl em{color:rgba(0,0,0,.55) !important;font-weight:500 !important}.dp-fn{color:rgba(0,0,0,.55)}
.dp-bj{display:inline-block;margin-top:3px;padding:1px 8px;border-radius:999px;border:1px solid #F89000;font:800 8.5px ISLPJS,Arial;color:#000;background:#FFF4E8}
.dc-ch{display:flex;flex-wrap:wrap;align-items:center;gap:3px}.dc-ch .cp{padding:2px 8px;border-radius:999px;background:#E1EEF9;font:800 10.5px ISLPJS,Arial;color:#000}.dc-s{font:800 13px ISLPJS,Arial;color:var(--or);font-style:normal}
.dp-n7 th,.dp-n7 td.r{padding-left:3px !important;padding-right:4px !important}.dp-n7 td.r .rp{font-size:7px;margin-right:1px}
.dp-p td.r .rp{font-weight:700 !important}
.isl-page.tema-b table.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-nm{border-bottom:1px solid #B9C7D8 !important}
.isl-page.tema-b table.dp-p.dp-n7:not(.isl-mx):not(.isl-kisi) thead th{font-size:9.5px !important;letter-spacing:.2px}
.isl-page.tema-b table.dp-p.dp-n6:not(.isl-mx):not(.isl-kisi) thead th:not(.dp-nh){font-size:10px !important;letter-spacing:.2px;text-indent:0}
.dp-pita:before{flex:none}.dp-pita small{margin-left:2px}
.dp-pita{font-size:13px;gap:8px;margin:10px 0 6px;color:#000}.dp-pita:before{width:4px;height:17px}
.dp-pita small{font-size:10.5px;color:rgba(0,0,0,.55)}
.dp-info span{font-size:10.5px;font-weight:400;padding:4px 12px;color:rgba(0,0,0,.55)}.dp-info b{font-size:11.5px;color:#000;font-weight:800}
/* Trailer 19 Des 2026: kolom Sasis, judul kolom tengah, tabel berkotak tertutup, keterangan Domestik menyatu dua baris */
.dp-p td.dp-tj{white-space:normal}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) thead th{vertical-align:middle !important;text-align:center !important;letter-spacing:.6px;text-indent:.6px}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) thead th.dp-nh{padding-left:0 !important;padding-right:0 !important;letter-spacing:.2px !important;text-indent:0}
.dp-ss{text-align:center;vertical-align:middle}.dp-ss .q2-em{margin:0}
.dp-sk{font:800 9px ISLPJS,Arial;letter-spacing:.3px;color:rgba(0,0,0,.55);text-transform:uppercase}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td.dp-ss{background:transparent !important}
.isl-page.tema-b table.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-z td.dp-ss{background:#F4F7FB !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-ss-on:not(.isl-mx):not(.isl-kisi) tbody tr td:nth-child(3){background:transparent !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-ss-on:not(.isl-mx):not(.isl-kisi) tbody tr.dp-z td:nth-child(3){background:#F4F7FB !important}
.dp-ss .q2-em,.dp-ss .q2-l.q2-em{background:none !important;border:0 !important;box-shadow:none !important;text-shadow:none !important;padding:0 !important;border-radius:0 !important;font:800 9px ISLPJS,Arial !important;letter-spacing:.3px;color:#000 !important;text-transform:uppercase}
.dp-ss .q2-em svg{display:none}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-ss,.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-a,.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-b{border-bottom:1px solid #B9C7D8 !important;padding-bottom:6px !important;vertical-align:middle}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-cs td{border-bottom:1px solid #B9C7D8 !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody td{border-radius:0 !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-nm{border-bottom:1px solid #B9C7D8 !important}
/* Sewa Unit (27 Des 2026, opsi A): tiap baris kartu membulat, judul kolom polos, tabel unit dan uang jalan sama */
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi){border-collapse:separate !important;border-spacing:0 4px !important;border:0 !important;border-radius:0 !important;width:100% !important;table-layout:fixed;margin-top:8px !important}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) thead th{background:transparent !important;border:0 !important;color:#000 !important;font-weight:800 !important;font-size:9px !important;letter-spacing:.8px !important;padding:0 3px 2px !important;white-space:nowrap;text-align:center !important}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td{background:#fff !important;border:0 !important;border-top:1px solid #D3DFEB !important;border-bottom:1px solid #D3DFEB !important;border-radius:0 !important;padding:6px 5px !important;font-size:12.5px !important;font-weight:500;text-align:left;vertical-align:middle}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td:first-child{border-left:1px solid #D3DFEB !important;border-radius:10px 0 0 10px !important}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td:last-child{border-right:1px solid #D3DFEB !important;border-radius:0 10px 10px 0 !important}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td b{font-weight:800;color:var(--nv)}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) :is(th,td).r{text-align:right}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) :is(th,td).c{text-align:center;padding-left:3px !important;padding-right:3px !important}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td.k{font-size:11.5px !important}
.su-t td.k{color:var(--ab)}
.isl-page.tema-b table.isl-t.isl-kartu.su-t:not(.isl-mx):not(.isl-kisi) tbody tr td.r{padding-left:3px !important;padding-right:3px !important}
.su-nil{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:baseline;column-gap:4px;background:#EEF5FB;border-radius:8px;padding:4px 6px;text-align:right;font:800 13px ISLPJS,Arial;color:var(--nv);white-space:nowrap}
.su-nil em.rp{margin-right:auto;font:700 8.5px ISLPJS,Arial;font-style:normal;color:#1E8FC0}
.su-nil small.isl-sat{flex-basis:100%;margin:0;font:500 8.5px ISLInt,Arial;color:#4a5b70}
/* lencana Fix Cost / Variable Cost sejajar judul blok */
.q2-sec>em.su-tg{font:800 7.6px ISLPJS,Arial;font-style:normal;letter-spacing:.6px;text-transform:uppercase;padding:0;border-radius:0;background:none !important;white-space:nowrap;font-size:9px}
.su-tg--f{color:#1F5F96;background:#E1EEF9}.su-tg--v{color:#B9640E;background:#FDEBD7}
/* label kepala surat (Perihal, Kepada Yth., Alamat, NPWP, UP) hitam, setara isiannya; berlaku di semua dokumen */
.q2-kp .l,.q2-kp .u .l{font-family:ISLPJS,Arial !important;font-weight:900 !important;font-size:9.6px !important;letter-spacing:1px !important;color:#000 !important;-webkit-text-stroke:.25px #000}
.q2-kp .al{font-weight:700 !important}
/* Distribusi (19 Des): Express teks polos; kolom harga setinggi dua baris agar garis tabel tidak terputus oleh catatan */
.dp-ex{font:800 10px ISLPJS,Arial;color:#000;letter-spacing:.3px;text-transform:uppercase;white-space:nowrap}.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr td.dp-sv{padding-left:2px !important;padding-right:2px !important}
.dp-lay{margin-top:2px}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.r,.isl-page.tema-b table.isl-t.isl-kartu.dp-p.dp-oB:not(.isl-mx):not(.isl-kisi) tbody tr.dp-ct td.dp-sv{border-bottom:1px solid #B9C7D8 !important;vertical-align:middle;padding-bottom:7px !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-cs:not(.dp-z) td{background:#F3F8FD !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-p:not(.isl-mx):not(.isl-kisi) tbody tr.dp-md:not(.dp-z)+tr.dp-cs:not(.dp-z) td{background:#fff !important}

/* === Gaya nominal harga seragam (dipilih pemilik 19 Des 2026, opsi B): "Rp" kecil biru superskrip, angka ISLPJS 800 tabular rata kanan; ukuran menyesuaikan lebar kolom === */
.isl-page table.isl-t td.r{font:800 11px ISLPJS,Arial;font-variant-numeric:tabular-nums;text-align:right}
.isl-page table.isl-t td.r .rp,.isl-page table.isl-t td.r em.rp{font:700 8px ISLPJS,Arial;font-style:normal;color:var(--bl) !important;margin-right:2px;vertical-align:5px;letter-spacing:.3px;opacity:1 !important}
.isl-page.tema-b table.isl-t.isl-kartu.dp-tengah.dp-oB tbody tr td.r.r{text-align:center !important;padding-left:4px !important;padding-right:4px !important}
.isl-page .dp-p td.r{font-weight:800 !important}
.isl-page .isl-kartu tfoot td.r{font-size:11px}
/* Catatan sub-baris Distribusi (19 Des): tidak menabrak garis, turun ke baris berikut dalam kolom yang sama */
.dp-p tr.dp-cs td{white-space:normal !important}
.dp-cn{display:flex;align-items:flex-start;white-space:normal;margin:0 0 2px;max-width:100%;line-height:1.3}
.dp-cn i{flex:none;margin-top:1px;margin-right:4px}

/* Kaki halaman (19 Des): nomor surat + halaman dan chip kontak sama-sama gelembung timbul (emboss), tinggi sama, sejajar horizontal */
.isl-foot.q2fC{align-items:center}
.q2fC .kl,.q2fC .chip{box-sizing:border-box;height:19px;display:inline-flex;align-items:center;padding:0 11px;border-radius:999px;background:linear-gradient(180deg,#fff,#EEF4FA);border:1px solid #D3DFEB;box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(16,35,63,.12);font-size:7.6px;color:#4a5866;line-height:1}
.q2fC .kl{font-weight:600;color:#10233F}
/* Chip kontak: ikon dan teks telepon/email sejajar tengah satu garis */
.q2fC .chip{gap:9px}
.q2fC .chip .it{display:inline-flex;align-items:center;gap:4px;line-height:1;height:100%}
.q2fC .chip .it svg{display:block;margin:0;flex:none}
.q2fC .chip .it.x,.q2fC .chip .x{display:inline-flex;align-items:center;line-height:1}
.q2fC .chip .it svg{transform:translateY(-.5px)}


/* gaya3 (Depo, disetujui pemilik 2 Jan 2027): satuan di kanan nama, S&K panel dua kolom */
.isl-page.gaya3 table.isl-kartu--dep tbody td:first-child b{display:inline!important;font-size:12.8px;line-height:16px}
.isl-page.gaya3 table.isl-kartu--dep tbody td:first-child .isl-sat{display:inline!important;margin:0 0 0 7px!important;padding:0!important;font-size:9px!important;white-space:nowrap}
.isl-page.gaya3 table.isl-kartu--dep tbody td{height:34px}
.isl-page.gaya3 table.isl-kartu--dep thead th{padding-top:2px;padding-bottom:3px}
.isl-page.gaya3 table.isl-kartu--trl td:first-child .isl-sat{color:#1E8FC0!important;font-weight:700!important}
.isl-page.gaya3 table.isl-kartu--trl .trl-cat{display:block;font-size:9.2px;line-height:1.35;margin-top:2px;font-weight:400;color:#5b6b80}
.isl-page.gaya3 .isl-h4{font-size:15px}
.isl-page.gaya3 .isl-skp{background:linear-gradient(#C5D3E2,#C5D3E2) 50% 8px / 1px calc(100% - 16px) no-repeat,#EFF7FD;border-left:5px solid #1E8BC3;border-radius:10px;padding:8px 12px 4px;columns:2;column-gap:24px}
.isl-page.gaya3 .isl-skp .isl-ti{break-inside:avoid;font-size:10px;line-height:1.45;margin:0;padding:5px 0;border-bottom:1px solid #D3E6F5;align-items:center}
.isl-page.gaya3 .isl-skp .isl-ti .n{font:800 10px/1.45 ISLPJS,Arial;color:#0E5A82;width:18px}
.isl-page.gaya3 .isl-skp .isl-ti>span:last-child{flex:1;min-width:0}
.isl-page .isl-ctn{margin:2px 0 6px;padding-left:18px;font-size:9.5px;color:#4a5866}
`;
/* kop LPCL lebih pendek (logo melebar, 50 px) dan nama di kop tidak berubah ukuran */
const DOC_CSS_LPC = `.isl-page.lpc .isl-kopA .lg{height:50px}.isl-page.lpc .isl-kop2 .lg2{height:26px}.isl-page.lpc .isl-kop2.k2b .lg2{height:34px}.isl-page.lpc .isl-kopA .ki b{font-size:12px;letter-spacing:.7px}.isl-page.lpc .isl-kopA{gap:12px}.isl-page.lpc .isl-kopA .kk{column-gap:10px}`;
function pasangCssDok(ent) {
  if (!document.getElementById('isl-doc-css')) { const s = document.createElement('style'); s.id = 'isl-doc-css'; s.textContent = DOC_CSS; document.head.appendChild(s); }
  if (entDari(ent) === 'lpc' && !document.getElementById('isl-doc-css-lpc')) { const s = document.createElement('style'); s.id = 'isl-doc-css-lpc'; s.textContent = cssLpc(DOC_CSS) + DOC_CSS_LPC; document.head.appendChild(s); }
}
let fontSiap = false;
async function siapkanFont() {
  if (fontSiap || !document.fonts) return; fontSiap = true;
  try { await Promise.all(['500 12px ISLScript', '600 12px ISLPJS', '700 12px ISLPJS', '800 12px ISLPJS', '400 12px ISLInt', '500 12px ISLInt', '600 12px ISLInt', '700 12px ISLInt', 'italic 300 12px ISLPop', 'italic 500 12px ISLPop'].map(f => document.fonts.load(f))); await document.fonts.ready; } catch { }
}
const htmlEl = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
/* Kop surat quotation (logo, nama, deskripsi berikon, garis). Dipakai dokumen quotation dan dokumen lain (MOM). */
const KOP_IKON = { pin: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.6"/>', tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', npwp: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M7 14h6M15 10h2"/>' };
const kopItem = (k, v, kelas = '') => String(v || '').trim() ? `<span class="it${kelas}"><svg viewBox="0 0 24 24" aria-hidden="true">${KOP_IKON[k]}</svg><span>${esc(String(v).trim())}</span></span>` : '';
/* Kop B (14 Des 2026): tagline seragam, alamat ringkas 2 baris, pita 7 layanan ISL (tidak untuk LPCL). Tagline ISL terkunci. */
const KOP_TAGLINE = 'Integrated Logistics Services';   /* terkunci di kode untuk ISL; isian kop.tagline hanya dipakai LPCL */
const tagKop = (kop, ent) => ent === 'lpc' ? String(kop.tagline || '').trim() : KOP_TAGLINE;
const KOP_LAYANAN = { id: ['Customs Clearance', 'Depo Container', 'Gudang & PLB', 'Open Yard', 'Trucking', 'Sewa Unit & Container', 'Freight Forwarding'], en: ['Customs Clearance', 'Container Depot', 'Warehouse & PLB', 'Open Yard', 'Trucking', 'Unit & Container Rental', 'Freight Forwarding'] };
const kopSuratHtml = (kop, logo, ent = 'isl', en = false, q2 = false) => {
  if (!q2) {   /* susunan lama: dokumen terbit sebelum 14 Des 2026 dan dokumen non-quotation (BAST, MOM, rate) sampai pemilik memutuskan */
    const kopRinci = kopItem('pin', kop.alamat, ' al') + kopItem('tel', kop.telp) + kopItem('mail', kop.email) + kopItem('web', kop.web) + kopItem('npwp', kop.npwp);
    return `<div class="isl-kopA"><img class="lg" src="${logo}" alt=""><span class="dv"></span><div class="ki"><b>${ent === 'lpc' ? ENTITAS.lpc.kop : 'PT INDO SUKSES LOGISTIK'}</b>${tagKop(kop, ent) ? `<span class="tg">${esc(tagKop(kop, ent))}</span>` : ''}<div class="kk">${kopRinci}</div></div></div><div class="isl-kopA-garis"></div>`;
  }
  const lpc = ent === 'lpc', tagline = tagKop(kop, ent);
  const t = v => String(v || '').trim(), sep = '<em>·</em>', kontak = [kop.telp, kop.email].map(t).filter(Boolean).map(v => `<span>${esc(v)}</span>`).join(sep);
  return `<div class="isl-kopA kb"><img class="lg" src="${logo}" alt=""><span class="dv"></span><div class="ki"><b>${lpc ? ENTITAS.lpc.kop : 'PT INDO SUKSES LOGISTIK'}</b>${tagline ? `<span class="tg">${esc(tagline)}</span>` : ''}<div class="q2-ad">${t(kop.alamat) ? `<span class="al">${esc(t(kop.alamat))}</span>` : ''}${t(kop.alamat) && kontak ? '<br>' : ''}${kontak}</div></div></div><div class="isl-kopA-garis kb${lpc ? ' tp' : ''}"></div>${lpc ? '' : `<div class="q2-pl">${KOP_LAYANAN[en ? 'en' : 'id'].map((x, i) => (i ? '<i></i>' : '') + `<span>${esc(x)}</span>`).join('')}</div>`}`;
};
/* Kop lanjutan B (hal. 2 dst.): logo 44 px, nama perusahaan, lalu judul/nomor di kanan. b dan s sudah di-escape pemanggil. */
const kopLanjutHtml = (logo, ent, b, s) => `<div class="isl-kop2 k2b"><img class="lg2" src="${logo}" alt=""><div class="nm">${entDari(ent) === 'lpc' ? ENTITAS.lpc.kop : 'PT INDO SUKSES LOGISTIK'}${entDari(ent) === 'lpc' ? '' : `<small>${esc(KOP_TAGLINE)}</small>`}</div><div class="k2"><b>${b}</b><span>${s}</span></div></div>`;
/* Kepala dan pita kop: teks yang tidak muat mengecil bertahap (batas 8,6 px), sisanya dipotong "…" (line-clamp); huruf pita dikecilkan bila browser memperbesar teks */
const pasKop = akar => {
  akar.querySelectorAll('.q2-fit').forEach(e => { let z = parseFloat(getComputedStyle(e).fontSize); while (e.scrollHeight > e.clientHeight + 1 && z > 8.6) { z -= 0.3; e.style.fontSize = z + 'px'; } });
  /* browser yang memperbesar teks atau punya batas huruf minimum: bila mengecilkan belum cukup, pita diskalakan agar tidak pernah melewati margin kanan */
  akar.querySelectorAll('.q2-pl').forEach(e => { e.style.width = e.style.transform = ''; let z = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth + 1 && z > 5) { z -= 0.2; e.style.fontSize = z + 'px'; } const w = e.clientWidth, s = e.scrollWidth; if (w && s > w + 1) { e.style.width = s + 'px'; e.style.transform = `scale(${w / s})`; e.style.transformOrigin = '0 50%'; } });
};
/* Nominal tidak boleh keluar kolom/garis: turun 0,5 px per langkah (min 7,5 px). Quotation: satu ukuran untuk SEMUA nominal di dokumen (seragam, 22 Des 2026), sel teks (satuan, chip) tidak ikut mengecilkan nominal; dokumen lain: per tabel. Dijalankan setelah font siap, sebelum tangkapan/cetak. */
function muatNominal(host) {
  const muat = td => {
    td.style.removeProperty('font-size'); const cs = getComputedStyle(td), sat = td.querySelector('.isl-sat'); let fs = parseFloat(cs.fontSize), n = 0;
    const lebar = () => { const r = document.createRange(); r.selectNodeContents(td); if (sat && sat.parentNode === td) r.setEndBefore(sat); return r.getBoundingClientRect().width; };
    const ada = () => td.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
    while (lebar() > ada() && fs > 7.5 && n++ < 24) { fs -= 0.5; td.style.setProperty('font-size', fs + 'px', 'important'); }
    return fs;
  };
  const nominal = td => /\d/.test(td.textContent) && !!td.querySelector('.rp'), samakan = c => { if (!c.length) return; const m = Math.min(...c.map(muat)); c.forEach(td => td.style.setProperty('font-size', m + 'px', 'important')); };
  const sel = tb => [...tb.querySelectorAll('td.r, td.lg')].filter(td => /\d/.test(td.textContent)), tabel = [...host.querySelectorAll('.isl-page table')];
  if (!host.querySelector('.q2-kp')) { tabel.forEach(tb => samakan(sel(tb))); return; }
  samakan(tabel.flatMap(sel).filter(nominal)); tabel.forEach(tb => samakan(sel(tb).filter(td => !nominal(td) && !td.querySelector('.isl-chip,.q2-l'))));
}
const tungguGambar = async host => { await Promise.all([...host.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => { }) : Promise.resolve())); if (document.fonts && document.fonts.ready) await document.fonts.ready; muatNominal(host); };
/* ---------- dokumen umum bergaya quotation untuk modul lain (MOM di Legal): blok HTML mengalir ke halaman A4 berkop ---------- */
async function renderDokUmum(blok, { judul, lanjut, footer, hal, watermark = '', entitas = 'isl', aksen = false }, { kop: kopSrc, aset: asetSrc }) {
  const ent = entDari(entitas); pasangCssDok(ent); await siapkanFont();
  const aset = { ...asetSrc }; aset.logo = await logoEntitas(ent, aset.logo); const host = document.createElement('div'); host.className = 'isl-host'; host.style.cssText = 'position:absolute;left:-12000px;top:0;width:794px;pointer-events:none'; document.body.appendChild(host);
  const pages = []; let body = null;
  const baru = () => {
    const pg = htmlEl(`<div class="isl-page d0 tema-b${ent === 'lpc' ? ' lpc' : ''}${aksen ? ' aksen' : ''}${pages.length ? ' isl-lanjut' : ''}"><div class="isl-top"></div><div class="isl-wm">${esc(watermark)}</div><div class="isl-body"></div><div class="isl-foot"></div><div class="isl-bot"></div></div>`);
    host.appendChild(pg); pages.push(pg); body = pg.querySelector('.isl-body');
    if (!(aksen && pages.length === 1)) body.insertAdjacentHTML('beforeend', pages.length === 1 ? kopSuratHtml(kopSrc, aset.logo, ent) : `<div class="isl-kop2"><img class="lg2" src="${aset.logo}" alt=""><div class="k2"><b>${esc(judul)}</b><span>${esc(lanjut)}</span></div></div>`);
    if (pages.length === 1 && !aksen) { const kop = body.querySelector('.isl-kopA'), ki = kop.querySelector('.ki'), ruang = kop.clientHeight - 4, h = ki.offsetHeight; if (h > ruang && h > 0) ki.style.transform = `scale(${Math.max(0.62, ruang / h).toFixed(3)})`; }
  };
  const lewat = () => { const last = body.lastElementChild; return !!last && last.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom + 0.5; };
  baru();
  blok.forEach(h => {
    const n = htmlEl(h);
    if (n.classList.contains('isl-hal-baru') && body.children.length > 1) baru(); /* blok bertanda memulai halaman baru (mis. lampiran foto BAST) */
    body.appendChild(n);
    if (lewat() && body.children.length > (pages.length > 1 || aksen ? 1 : 0)) { n.remove(); baru(); body.appendChild(n); }
  });
  pages.forEach((pg, i) => { pg.querySelector('.isl-foot').innerHTML = `<span>${esc(footer)}</span><span>${esc(hal(i + 1, pages.length))}</span>`; });
  await tungguGambar(host);
  return { host, pages, n: pages.length };
}
/* jsPDF dari halaman hasil renderDokUmum (tangkapan seperti PDF quotation) */
async function pdfDariHalaman(pages) {
  const { jsPDF } = window.jspdf || {}; if (!jsPDF || !window.html2canvas) throw new Error('Pustaka PDF tidak termuat.');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'p', compress: true });
  for (let i = 0; i < pages.length; i++) {
    const cv = await window.html2canvas(pages[i], { scale: 2.2, backgroundColor: '#ffffff', logging: false, useCORS: true, windowWidth: 794, scrollX: 0, scrollY: 0 });
    if (i) pdf.addPage('a4', 'p'); pdf.addImage(cv.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }
  return pdf;
}

/* Kop bawaan (sama dengan PENG_AWAL.kop di app-core.js); dipakai akun yang belum punya dok_kop */
const KOP_AWAL = { tagline: 'Container Yard, Warehousing, Transportation', alamat: 'Jl. Sulawesi No.01, Tanjung Priok, Jakarta Utara, DKI Jakarta', telp: '(62) 21-22495947', email: 'market@indosukseslogistik.com', web: '', npwp: '' };
/* rekening LPCL bawaan dari pemilik; isian kop (Pengaturan) menimpa */
const REK_LPCL = { lpcBank: 'Bank Mandiri', lpcNo: '1200012500695', lpcAtas: 'PT Liani Prima Cahaya Logistik' };
const rekLpcl = kop => Object.fromEntries(Object.keys(REK_LPCL).map(x => [x, String((kop || {})[x] || '').trim() || REK_LPCL[x]]));
/* Bangun objek yang sama dengan window.__islDok. s: { peng(), ttd(), cap(), nama(), bolehLpcl(q), logo() } */
function buat(s) {
  const peng = () => { const p = s.peng() || {}; return { ...p, kop: p.kop || { ...KOP_AWAL } }; };
  const logo = () => (s.logo ? s.logo() : '') || window.__ISL_LOGO || '';
  const aset = () => ({ logo: logo(), ttd: s.ttd() || '', cap: s.cap() || '' });
  return {
    pilihEntitas: (awal, boleh) => pilihEntitas(awal, boleh, { logo: logo(), rekAda: Object.values(rekLpcl(peng().kop)).every(Boolean) }),
    bolehLpcl: s.bolehLpcl || (() => true), peng,
    namaEntitas: e => ENTITAS[entDari(e)].nama,
    render: (blok, o) => renderDokUmum(blok, o, { kop: peng().kop, aset: aset() }),
    pdf: pdfDariHalaman, ttdSaya: () => s.ttd() || '', cap: () => s.cap() || '', namaSaya: () => (s.nama && s.nama()) || '', kopTersedia: () => !!peng().kop
  };
}

window.ISLDokInti = { ENTITAS, entDari, warnaLpc, cssLpc, logoEntitas, pilihEntitas, DOC_CSS, DOC_CSS_LPC, pasangCssDok, siapkanFont, htmlEl, kopSuratHtml, kopLanjutHtml, KOP_TAGLINE, tagKop, pasKop, tungguGambar, renderDokUmum, pdfDariHalaman, KOP_AWAL, REK_LPCL, rekLpcl, buat };
})();
