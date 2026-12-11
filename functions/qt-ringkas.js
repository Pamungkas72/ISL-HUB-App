// Salinan public/js/qt-ringkas.js (logika identik, dijaga uji kesamaan tests/unit/uji-qt-ringkas.js); ubah keduanya bersama.
const KOLOM_BESAR = ["dokumenModel", "tncCc", "tncDiperiksa", "formLini", "pembukaTeks", "penutupTeks", "pembukaEn", "penutupEn", "_dok", "_dokFinal", "diubahServer"]; // penanda sinkron delta milik quotation tidak disalin ke ringkas (ringkas punya sendiri)
const KUNCI_BARIS = ["liniKey", "liniNama", "item", "jual", "qty", "satuan", "jenis"];

// Tanggal ISO (YYYY-MM-DD) dari string, Timestamp {toDate()} atau {seconds}; null bila tidak terbaca.
function isoTgl(v) {
  if (v == null || v === "") return null;
  let d;
  if (typeof v === "string") { if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10); d = new Date(v); }
  else if (typeof v.toDate === "function") d = v.toDate();
  else if (typeof v.seconds === "number") d = new Date(v.seconds * 1000);
  else if (typeof v._seconds === "number") d = new Date(v._seconds * 1000);
  else if (v instanceof Date) d = v;
  return d && !isNaN(d) ? d.toISOString().slice(0, 10) : null;
}

// Ringkasan quotation untuk daftar: tanpa kolom besar, kunci "_", dan modal (field "modal" bukan bagian baris ramping).
function ringkasQt(q) {
  const r = {};
  for (const k of Object.keys(q || {})) if (!KOLOM_BESAR.includes(k) && k[0] !== "_") r[k] = q[k];
  r.baris = (q.baris || []).map((b) => {
    const o = {};
    for (const k of KUNCI_BARIS) if (b && b[k] != null) o[k] = b[k];
    return o;
  });
  r.adaDokumenModel = !!q.dokumenModel;
  r.jumlahBaris = (q.baris || []).length;
  r.urutTgl = isoTgl(q.tanggalTerbit) || isoTgl(q.dikirim) || isoTgl(q.dibuat);
  return r;
}

module.exports = { ringkasQt, KOLOM_BESAR };
