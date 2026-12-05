// Vendor dari Daily Job Tracking ke master (murni, diuji tests/unit/daily-job-vendor.test.js): vendor baru jadi draf (profil belum diisi), rekening bayar masuk vendor_rahasia.
const norm = (s) => String(s || "").toLowerCase().replace(/\b(pt|cv|ud)\b\.?/g, "").replace(/[^a-z0-9]/g, "");
const internal = (v) => !v || /^internal$/i.test(String(v).trim());
const slug = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "x";
/** Vendor master dengan nama (atau nama lengkap) sama; null bila belum ada. */
const cariVendor = (nama, daftar) => { const n = norm(nama); return n ? (daftar || []).find((v) => norm(v.nama) === n || norm(v.namaLengkap) === n) || null : null; };
/** Nama vendor pada job Tracking yang perlu dicek ke master ("" untuk Internal atau job tanpa vendor). */
const namaVendorJob = (job) => { const r = (job && job.rinci) || {}; return job && job.status !== "batal" && !job.impor && r.jenis && !internal(r.vendor) ? String(r.vendor).trim() : ""; };
/** ID dokumen vendor baru yang belum dipakai: slug nama, tambah _2, _3 bila bentrok. */
function idBaru(nama, daftar) { const ada = new Set((daftar || []).map((v) => v.id)); const dasar = slug(nama); let id = dasar, n = 2; while (ada.has(id)) id = dasar + "_" + n++; return id; }
/** Dokumen vendor draf dari Tracking; profil lengkap diisi master. */
const vendorDraf = (nama) => ({ nama, namaLengkap: nama, jenisBadanUsaha: "", alamatKantor: "", mapsUrl: "", emailUmum: "", website: "", kontak: [], terminBayar: null, warnaHue: null, liniBisnis: [], aktif: true, status: "draf", catatan: "Dibuat otomatis dari Daily Job Tracking. Profil vendor belum diisi.", pic: null, legalitas: [], tnc: [], dariTracking: true });
const digit = (s) => String(s || "").replace(/\D/g, "");
/** Tambah rekening ke daftar vendor_rahasia tanpa duplikat (nomor rekening sama = sudah ada). */
function gabungRekening(lama, rek) {
  const l = Array.isArray(lama) ? lama : [], no = digit(rek.noRekening);
  if (!no || l.some((x) => digit(x.noRekening) === no)) return l;
  return [...l, { bank: rek.bank || "", namaPemilik: rek.namaPemilik || "", noRekening: String(rek.noRekening).trim(), cabang: "", dariTracking: true }];
}
module.exports = { norm, internal, cariVendor, namaVendorJob, idBaru, vendorDraf, gabungRekening, digit };
