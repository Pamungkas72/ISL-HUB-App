// Jalankan: node tests/unit/daily-job-vendor.test.js
const V = require("../../functions/dailyjob-vendor");
let gagal = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) gagal++; console.log(ok ? "LULUS" : "GAGAL", n, ok ? "" : `dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)}`); };
const daftar = [{ id: "karya_trans", nama: "CV Karya Trans", namaLengkap: "CV Karya Trans Abadi" }];
eq("cari vendor: abaikan CV dan tanda baca, nama lengkap", [V.cariVendor("karya trans", daftar).id, V.cariVendor("Karya Trans Abadi, CV.", daftar).id, V.cariVendor("Lain", daftar)], ["karya_trans", "karya_trans", null]);
eq("nama vendor job: internal, batal, bukan Tracking = kosong", [V.namaVendorJob({ rinci: { jenis: "distribusi", vendor: " CV Baru " } }), V.namaVendorJob({ rinci: { jenis: "distribusi", vendor: "Internal" } }), V.namaVendorJob({ status: "batal", rinci: { jenis: "distribusi", vendor: "X" } }), V.namaVendorJob({ rinci: { vendor: "X" } })], ["CV Baru", "", "", ""]);
eq("id baru menghindari bentrok", [V.idBaru("CV Karya Trans", daftar), V.idBaru("Karya Trans", [{ id: "karya_trans" }, { id: "karya_trans_2" }]), V.idBaru("Vendor Baru", daftar)], ["cv_karya_trans", "karya_trans_3", "vendor_baru"]);
const d = V.vendorDraf("CV Baru"); eq("draf: status dan penanda", [d.status, d.dariTracking, d.nama, d.catatan.includes("belum diisi")], ["draf", true, "CV Baru", true]);
eq("gabung rekening: baru ditambah, nomor sama (beda format) dilewati", [V.gabungRekening([], { bank: "BCA", namaPemilik: "A", noRekening: "123-456" }).length, V.gabungRekening([{ noRekening: "123456" }], { noRekening: "123 456" }).length, V.gabungRekening(undefined, { noRekening: "" }).length], [1, 1, 0]);
eq("hasil impor Excel: vendor tidak dibuat di master", V.namaVendorJob({ impor: { sumber: "x" }, rinci: { jenis: "impor", vendor: "Vendor" } }), "");
process.exit(gagal ? 1 : 0);
