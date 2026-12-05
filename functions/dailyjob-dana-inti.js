// Notifikasi pengajuan dana Daily Job (murni, diuji tests/unit/daily-job-dana-notif.test.js): siapa diberi tahu, dan isi pesannya.
const rp = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

/** Pesan push untuk satu perubahan dj_dana. sebelum = null saat dokumen baru. Hasil: [{ uid, title, body, tag }]. */
function pesanDana(sebelum, sesudah, kepala) {
  if (!sesudah) return [];
  const id = sesudah.id || "", ket = `${sesudah.kategori || "Pengajuan"} ${rp(sesudah.nominal)}`, nama = sesudah.olehNama || "Anggota", kepalaUid = Array.isArray(kepala) ? kepala : [];
  const ke = (uids, title, body, tag) => [...new Set(uids)].filter(Boolean).map((uid) => ({ uid, title, body, tag: `dj-dana-${id}-${tag}` }));
  if (!sebelum) return sesudah.status === "tunggu" ? ke(kepalaUid, "Pengajuan dana baru", `${nama}: ${ket}`, "baru") : []; // dibuat kepala = langsung disetujui, tanpa pemberitahuan
  const baruDiskusi = (sesudah.diskusi || []).length > (sebelum.diskusi || []).length;
  if (sesudah.status === "ditanya" && sebelum.status !== "ditanya") return ke([sesudah.oleh], "Pengajuan dana ditanya kepala", `${ket}: balas pertanyaannya.`, "tanya");
  if (sesudah.status === "disetujui" && sebelum.status !== "disetujui") return ke([sesudah.oleh], "Pengajuan dana disetujui", ket, "setuju");
  if (sesudah.status === "ditolak" && sebelum.status !== "ditolak") return ke([sesudah.oleh], "Pengajuan dana ditolak", `${ket}: ${(sesudah.putus || {}).alasan || "lihat alasan di aplikasi"}`, "tolak");
  if (sesudah.status === "tunggu" && (sebelum.status === "ditanya" || baruDiskusi)) return ke(kepalaUid, "Pengajuan dana dibalas", `${nama} membalas: ${ket}`, "balas" + (sesudah.diskusi || []).length);
  return [];
}
module.exports = { pesanDana, rp };
