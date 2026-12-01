// Katalog layanan standar per lini. Tarif vendor menunjuk satu id di sini; nama vendor hanya alias.
// Depo: kategori Storage, Handling, Stripping/Stuffing, Tracking Repo, Biaya Admin (sesuai kontrak penawaran depo).

export const KATEGORI_DEPO = ["Storage", "Handling", "Stripping / Stuffing", "Tracking Repo", "Tracking", "Biaya Admin"];

export const LAYANAN_STANDAR = {
  depo: [
    { id: "storage_kontainer_digi", kategori: "Storage", nama: "Storage Kontainer Digi" },
    { id: "storage_dry_non_digi", kategori: "Storage", nama: "Storage Kontainer Dry Non Digi" },
    { id: "storage_river", kategori: "Storage", nama: "Storage Kontainer River" },
    { id: "storage_iso_tank", kategori: "Storage", nama: "Storage ISO Tank" },
    { id: "storage_freight_track", kategori: "Storage", nama: "Storage Kontainer Freight Track" },
    { id: "lolo", kategori: "Handling", nama: "LOLO" },
    { id: "stripping", kategori: "Stripping / Stuffing", nama: "Stripping" },
    { id: "stuffing", kategori: "Stripping / Stuffing", nama: "Stuffing" },
    { id: "pengambilan_sampel", kategori: "Handling", nama: "Pengambilan Sampel" },
    { id: "buka_segel", kategori: "Handling", nama: "Pembukaan Segel" },
    { id: "pengiriman_cy_ke_depo", kategori: "Tracking Repo", nama: "Pengiriman CY ke Depo" },
    { id: "plugging", kategori: "Handling", nama: "Plugging" },
    { id: "timbangan", kategori: "Handling", nama: "Timbangan" },
    { id: "list_tracker", kategori: "Tracking", nama: "List Tracker" },
    { id: "biaya_admin", kategori: "Biaya Admin", nama: "Biaya Admin" },
  ],
  // Lini sewa kontainer: forklift (keputusan pemilik, bukan power clip)
  sewa_container_empty: [
    { id: "sewa_forklift", kategori: "Sewa", nama: "Sewa Forklift" },
  ],
};

// Aturan kata kunci, urutan penting: yang lebih spesifik di atas ("non digi" sebelum "digi").
const ATURAN = {
  depo: [
    [/non[\s-]?digi/i, "storage_dry_non_digi"],
    [/river/i, "storage_river"],
    [/iso\s*tank/i, "storage_iso_tank"],
    [/freight\s*track/i, "storage_freight_track"],
    [/digi/i, "storage_kontainer_digi"],
    [/\bdry\b/i, "storage_dry_non_digi"], // "dry" tanpa kata digi = dry non digi
    [/strip/i, "stripping"],
    [/stuff/i, "stuffing"],
    [/lolo|lift\s*(on|off)/i, "lolo"],
    [/sampel|sample/i, "pengambilan_sampel"],
    [/segel|seal/i, "buka_segel"],
    [/repo|cy\s*(ke|to)\s*depo|trucking/i, "pengiriman_cy_ke_depo"],
    [/plug/i, "plugging"],
    [/timbang|weigh/i, "timbangan"],
    [/tracker|tracking/i, "list_tracker"],
    [/admin/i, "biaya_admin"],
  ],
  sewa_container_empty: [[/forklift/i, "sewa_forklift"]],
};

// Saran layanan standar dari nama tarif/alias vendor. yakin=false bila tidak ada aturan yang cocok.
export function sarankanLayanan(teks, lini = "depo") {
  const kata = String(teks || "").trim();
  const daftar = LAYANAN_STANDAR[lini] || [];
  const aturan = ATURAN[lini] || [];
  const hit = aturan.find(([re]) => re.test(kata));
  const std = hit && daftar.find((l) => l.id === hit[1]);
  return std ? { ...std, yakin: true } : { id: null, kategori: null, nama: null, yakin: false };
}
