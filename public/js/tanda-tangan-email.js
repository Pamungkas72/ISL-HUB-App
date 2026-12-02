/* global module */
// Salinan identik ada di public/js/tanda-tangan-email.js untuk pratinjau (dijaga tes unit); ubah di sini lalu salin.
// Tanda tangan email (desain A "Kartu profesional") untuk semua email Resend. Murni selain muat(); diuji tests/unit/tanda-tangan-email.test.js.
// HTML email-safe: tabel + gaya inline, dua kolom yang menumpuk sendiri di layar sempit (inline-block + max-width), tanpa CSS luar/JS.
(function (akar) {
const LOGO = "https://system-marketing-bd-isl-2026.web.app/assets/email/logo-isl.png";
const LAYANAN = [ // kunci: [ikon, Indonesia, English]
  ["depo", "📦", "Depo Container", "Container Depot"], ["trucking", "🚛", "Trucking & Trailer", "Trucking & Trailer"], ["distribusi", "🚚", "Trucking Distribusi", "Distribution Trucking"],
  ["gudang", "❄️", "Gudang (dry, chiller, frozen)", "Warehouse (dry, chiller, frozen)"], ["plb", "🏭", "Gudang PLB", "Bonded Warehouse (PLB)"], ["openyard", "🅿️", "Open Yard", "Open Yard"],
  ["customs", "🛃", "Customs Clearance", "Customs Clearance"], ["forwarding", "🚢", "Freight Forwarding", "Freight Forwarding"], ["sewaunit", "🏗️", "Sewa Unit", "Unit Rental"], ["sewacontainer", "🧰", "Sewa Container Empty", "Empty Container Rental"],
];
const KUNCI_LAYANAN = LAYANAN.map((x) => x[0]);
const BAWAAN = { nama: "Ega Mulya Pamungkas", jabatan: "Marketing", jabatanEn: "Marketing", telp: "(021) 2249 5947", wa: "", email: "market@indosukseslogistik.com", alamat: "Jl. Sulawesi No.01, Tanjung Priok, Jakarta Utara", layanan: KUNCI_LAYANAN };
const PT = "PT Indo Sukses Logistik";
const T = { id: { layanan: "LAYANAN KAMI", wa: "Minta penawaran via WhatsApp", pesan: "Halo, saya ingin minta penawaran layanan ISL" }, en: { layanan: "OUR SERVICES", wa: "Request a quote via WhatsApp", pesan: "Hello, I would like to request a quote for ISL services" } };

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** Gabung dengan bawaan; bidang teks kosong tetap kosong bila memang dikosongkan (kecuali dok tidak ada). */
function gabung(dok) {
  const d = dok && typeof dok === "object" ? dok : null; if (!d) return { ...BAWAAN };
  const s = (k) => (typeof d[k] === "string" ? d[k].trim().slice(0, 200) : BAWAAN[k]);
  return { nama: s("nama"), jabatan: s("jabatan"), jabatanEn: s("jabatanEn") || s("jabatan"), telp: s("telp"), wa: s("wa"), email: s("email"), alamat: s("alamat"), layanan: Array.isArray(d.layanan) ? KUNCI_LAYANAN.filter((k) => d.layanan.includes(k)) : KUNCI_LAYANAN };
}
/** Nomor WA ke format internasional tanpa tanda (0812… → 62812…); "" bila tidak masuk akal. */
function nomorWa(w) { let n = String(w || "").replace(/\D/g, ""); if (n.startsWith("0")) n = "62" + n.slice(1); return n.length >= 8 && n.length <= 16 ? n : ""; }
const bhs = (b) => (b === "en" ? "en" : "id");
const daftar = (c, b) => LAYANAN.filter((x) => c.layanan.includes(x[0])).map((x) => ({ ikon: x[1], nama: b === "en" ? x[3] : x[2] }));

function ttdHtml(dok, bahasa) {
  const b = bhs(bahasa), c = gabung(dok), t = T[b], wa = nomorWa(c.wa), jab = b === "en" ? c.jabatanEn : c.jabatan, ls = daftar(c, b);
  const F = "font-family:'Segoe UI',Helvetica,Arial,sans-serif";
  const baris = (isi) => (isi ? `<div style="margin:0 0 4px;font-size:13px;line-height:19px;color:#4A5B6C">${isi}</div>` : "");
  const judul = [jab, PT].filter(Boolean).map(esc).join(" · ");
  const kontak = baris(c.telp && "☎ " + esc(c.telp)) + baris(wa && "WA +" + esc(wa)) + baris(c.email && `✉ <a href="mailto:${esc(c.email)}" style="color:#4A5B6C;text-decoration:none">${esc(c.email)}</a>`) + baris(c.alamat && "📍 " + esc(c.alamat));
  const tombol = wa ? `<div style="margin:12px 0 0"><a href="https://wa.me/${wa}?text=${encodeURIComponent(t.pesan)}" style="display:inline-block;background:#25D366;color:#ffffff;font-size:13px;font-weight:bold;line-height:18px;text-decoration:none;padding:9px 16px;border-radius:6px">💬 ${esc(t.wa)}</a></div>` : "";
  const chip = ls.map((x) => `<span style="display:inline-block;background:#E8F4FD;color:#0A3D66;font-size:12px;line-height:16px;padding:5px 11px;border-radius:14px;margin:0 6px 6px 0;white-space:nowrap">${x.ikon} ${esc(x.nama)}</span>`).join("");
  const blokLayanan = ls.length ? `<div style="margin:14px 0 0"><div style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#5C6B7A;margin:0 0 6px">${esc(t.layanan)}</div>${chip}</div>` : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:620px;margin:24px 0 0;${F}"><tr><td style="border-top:3px solid #F7941D;padding:16px 0 0">`
    + `<div style="font-size:0;line-height:0"><!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="190" valign="top"><![endif]-->`
    + `<div style="display:inline-block;vertical-align:top;width:100%;max-width:190px"><img src="${LOGO}" alt="ISL Indo Sukses Logistik" width="150" style="display:block;border:0;width:150px;max-width:100%;height:auto;margin:0 0 12px"></div>`
    + `<!--[if mso]></td><td width="420" valign="top"><![endif]-->`
    + `<div style="display:inline-block;vertical-align:top;width:100%;max-width:420px;font-size:13px;line-height:19px"><div style="font-size:18px;line-height:24px;font-weight:bold;color:#0A3D66">${esc(c.nama)}</div><div style="font-size:13px;line-height:19px;font-weight:bold;color:#F7941D;margin:0 0 10px">${judul}</div>${kontak}${tombol}</div>`
    + `<!--[if mso]></td></tr></table><![endif]--></div>${blokLayanan}</td></tr></table>`;
}
function ttdTeks(dok, bahasa) {
  const b = bhs(bahasa), c = gabung(dok), t = T[b], wa = nomorWa(c.wa), jab = b === "en" ? c.jabatanEn : c.jabatan, ls = daftar(c, b);
  const l = ["--", c.nama, [jab, PT].filter(Boolean).join(" · ")];
  if (c.telp) l.push("Tel: " + c.telp); if (wa) l.push("WA: +" + wa); if (c.email) l.push(c.email); if (c.alamat) l.push(c.alamat);
  if (wa) l.push(`${t.wa}: https://wa.me/${wa}?text=${encodeURIComponent(t.pesan)}`);
  if (ls.length) l.push("", t.layanan[0] + t.layanan.slice(1).toLowerCase() + ": " + ls.map((x) => x.nama).join(", "));
  return l.filter((x, i) => x !== null && (x || i)).join("\n");
}
/** Teks biasa → HTML paragraf (di-escape; baris baru jadi <br>, baris kosong pemisah paragraf; **tebal** tidak diproses). */
function teksKeHtml(teks) {
  return String(teks || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;font-size:14px;line-height:22px;color:#1F2D3D">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
}
/** Isi email lengkap: { text, html } = isi asli + tanda tangan. dok null/undefined = bawaan. */
function susun(isi, dok, bahasa) {
  return { text: `${isi || ""}\n\n${ttdTeks(dok, bahasa)}`, html: `<div style="font-family:'Segoe UI',Helvetica,Arial,sans-serif">${teksKeHtml(isi)}${ttdHtml(dok, bahasa)}</div>` };
}

let cache = null; const TTL = 5 * 60e3;
/** Baca pengaturan_umum/tanda_tangan_email (cache 5 menit); gagal/tidak ada = bawaan. db = admin.firestore(). */
async function muat(db, now = Date.now()) {
  if (cache && now - cache.t < TTL) return cache.v;
  let v = null; try { const s = await db.doc("pengaturan_umum/tanda_tangan_email").get(); v = s.exists ? s.data() : null; } catch (er) { v = cache ? cache.v : null; }
  cache = { t: now, v }; return v;
}
const hapusCache = () => { cache = null; };
const API = { ttdHtml, ttdTeks, teksKeHtml, susun, muat, hapusCache, gabung, nomorWa, esc, KUNCI_LAYANAN, BAWAAN, LAYANAN };
if (typeof module !== "undefined" && module.exports) module.exports = API; else akar.ISLTtd = API;
})(typeof window !== "undefined" ? window : globalThis);
