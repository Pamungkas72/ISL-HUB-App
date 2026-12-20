// Hitungan murni halaman pengurus Absensi (tanggal WIB, status, rekap, matriks, jarak). Tanpa DOM supaya bisa diuji di Node.
export const NAMA_HARI = ["", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const BULAN_PENUH = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const KANTOR_AWAL = { id: "kantor", nama: "Kantor", mulai: "09:00", selesai: "17:00", hari: [1, 2, 3, 4, 5], zonaIds: [], bebasLokasi: false };

export const hariIniWib = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const utc = (s) => new Date(s + "T00:00:00Z");
export const tambahHari = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const hariKe = (s) => { const w = utc(s).getUTCDay(); return w === 0 ? 7 : w; }; // 1 = Senin ... 7 = Minggu
export const selisihHari = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const rentang = (dari, sampai) => { const o = []; for (let t = dari; t <= sampai && o.length < 400; t = tambahHari(t, 1)) o.push(t); return o; };
export const tglPendek = (s) => (s ? `${utc(s).getUTCDate()} ${BULAN[utc(s).getUTCMonth()]}` : "–");
export const tglHari = (s) => (s ? `${NAMA_HARI[hariKe(s)]} ${tglPendek(s)}` : "–");
export const tglPenuh = (s) => (s ? `${utc(s).getUTCDate()} ${BULAN[utc(s).getUTCMonth()]} ${utc(s).getUTCFullYear()}` : "–");
export const labelPeriode = (dari, sampai) => {
  const a = utc(dari), b = utc(sampai), akhir = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0)).getUTCDate();
  if (a.getUTCDate() === 1 && b.getUTCDate() === akhir && a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) return `${BULAN_PENUH[a.getUTCMonth()]} ${a.getUTCFullYear()}`;
  return `${tglPenuh(dari)} – ${tglPenuh(sampai)}`;
};
export const awalBulan = (s, geser = 0) => { const d = utc(s); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + geser); return d.toISOString().slice(0, 10); };
export const akhirBulan = (s, geser = 0) => { const d = utc(awalBulan(s, geser + 1)); d.setUTCDate(0); return d.toISOString().slice(0, 10); };

/** Jam WIB "08.52" dari Timestamp Firestore, {seconds}, Date, atau teks ISO. */
export function jamWib(t) {
  if (!t) return "–";
  const d = t.toDate ? t.toDate() : t.seconds != null ? new Date(t.seconds * 1000) : new Date(t);
  if (isNaN(d)) return "–";
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(d).replace(":", ".");
}
const menitDari = (t) => { if (!t) return null; const d = t.toDate ? t.toDate() : t.seconds != null ? new Date(t.seconds * 1000) : new Date(t); return isNaN(d) ? null : d.getTime() / 6e4; };
/** Durasi masuk sampai pulang "8:14", atau "–". */
export function durasi(a) {
  const m = a && a.masuk && menitDari(a.masuk.jam), p = a && a.pulang && menitDari(a.pulang.jam);
  if (m == null || p == null || p < m) return "—";
  const n = Math.round(p - m); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}
export const menitJam = (t) => { const m = menitDari(t); return m == null ? null : (((m + 7 * 60) % 1440) + 1440) % 1440; }; // menit sejak 00.00 WIB, untuk rata-rata jam masuk
export const fmtMenit = (n) => (n == null ? "–" : `${String(Math.floor(n / 60)).padStart(2, "0")}.${String(Math.round(n % 60)).padStart(2, "0")}`);

/** Jarak dua titik (meter), haversine. */
export function jarakM(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180, dLa = (lat2 - lat1) * r, dLo = (lng2 - lng1) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
}
export const fmtJarak = (m) => (m == null ? "–" : m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);

/** Hari pertama fitur Absensi dipakai: sebelum itu (dan sebelum akun dibuat) tidak dihitung tidak hadir. */
export const MULAI_FITUR = "2026-12-14";
/** Tanggal paling awal hari terjadwal dihitung tidak hadir untuk karyawan k (k.dibuat = ISO dari callable, bila ada). */
export const awalHitung = (k) => { const d = k && k.dibuat ? hariIniWib(new Date(k.dibuat)) : ""; return d > MULAI_FITUR ? d : MULAI_FITUR; };

/** Kode status satu hari: H hadir, T terlambat, D dinas luar, P tanpa pulang, A tidak hadir; "" bila belum ada data. */
export function kodeStatus(a) {
  if (!a || a.dibatalkan) return "";
  if (a.status === "tidak_hadir") return "A";
  if (a.status === "dinas") return "D";
  if (a.status === "terlambat") return "T";
  if (a.pulangStatus === "tidak_absen") return "P";
  return a.status === "tepat" ? "H" : "";
}
export const KODE_LABEL = { H: "Hadir", T: "Terlambat", D: "Dinas luar", P: "Tanpa pulang", A: "Tidak hadir" };
export function labelStatus(a) {
  if (!a) return "Belum absen";
  if (a.dibatalkan) return "Dibatalkan";
  if (a.status === "tepat") return a.pulangStatus === "tidak_absen" ? "Tanpa pulang" : a.pulangStatus === "awal" ? "Pulang awal" : "Tepat waktu";
  if (a.status === "terlambat") return `Terlambat ${a.telatMenit || 0} mnt`;
  if (a.status === "dinas") return "Dinas luar";
  if (a.status === "tidak_hadir") return "Tidak hadir";
  return "–";
}
/** Nada chip: ok, wn (kuning), bd (merah), in (biru), gr (abu). */
export const nadaStatus = (a) => (!a ? "bd" : a.dibatalkan || a.status === "tidak_hadir" ? "gr" : a.status === "terlambat" ? "bd" : a.status === "dinas" ? "wn" : a.pulangStatus === "tidak_absen" ? "in" : "ok");

export const templateDari = (id, templates) => (templates || []).find((t) => t.id === (id || "kantor")) || (id && id !== "kantor" ? null : KANTOR_AWAL) || KANTOR_AWAL;
export const templateKaryawan = (uid, penugasan, templates) => templateDari((penugasan || {})[uid] || "kantor", templates) || templateDari("kantor", templates);
/** Hari terjadwal: pegawai DEPO mengikuti jadwal kiriman DEPO (jd["uid_tanggal"] = shift), lainnya hari kerja template. */
export const terjadwal = (k, h, t, jd) => (k && k.sumber === "depo" ? !!(jd && jd[k.uid + "_" + h]) : !!t && (t.hari || [1, 2, 3, 4, 5]).includes(hariKe(h)));
export const bisaNama = (p) => String((p && (p.nama || p.displayName)) || "").trim() || "Tanpa nama"; // tidak pernah email

/** Ringkasan hari ini: baris per karyawan dan angka KPI. absen = peta uid → dokumen absensi hari itu. */
export function ringkasHariIni({ karyawan, absen, penugasan, templates, tanggal, jadwalDepo }) {
  const baris = karyawan.map((k) => {
    const a = absen[k.uid] || null, t = templateKaryawan(k.uid, penugasan, templates);
    return { k, a, t, jadwal: terjadwal(k, tanggal, t, jadwalDepo) };
  }).filter((r) => r.a || r.jadwal);
  const sudah = baris.filter((r) => r.a && r.a.masuk && !r.a.dibatalkan);
  return {
    baris,
    hadir: sudah.length,
    terlambat: sudah.filter((r) => r.a.status === "terlambat").length,
    dinas: sudah.filter((r) => r.a.status === "dinas").length,
    belum: baris.length - sudah.length,
  };
}

/** Rekap per karyawan dalam periode. rows = dokumen absensi; hariKerja(uid) → daftar tanggal terjadwal sampai hari ini. */
export function rekap({ karyawan, rows, penugasan, templates, dari, sampai, hariIni, jadwalDepo }) {
  const per = new Map(karyawan.map((k) => [k.uid, { k, hadir: 0, tepat: 0, terlambat: 0, dinas: 0, tanpaPulang: 0, tidakHadir: 0, menit: [], jadwal: 0, hariAda: new Set() }]));
  rows.forEach((a) => {
    const r = per.get(a.uid); if (!r) return;
    // dinas ditolak dan tidak absen ulang: setelah harinya lewat dihitung tidak hadir (server mengubahnya tiap pagi); hari ini masih bisa absen ulang
    if (a.dibatalkan) { if (a.tanggal < hariIni && a.tanggal >= awalHitung(r.k)) { r.hariAda.add(a.tanggal); r.tidakHadir++; } return; }
    r.hariAda.add(a.tanggal);
    if (a.status === "tidak_hadir") { r.tidakHadir++; return; }
    if (!a.masuk) return;
    r.hadir++;
    if (a.status === "tepat") r.tepat++; else if (a.status === "terlambat") r.terlambat++; else if (a.status === "dinas") r.dinas++;
    if (a.pulangStatus === "tidak_absen") r.tanpaPulang++;
    const m = menitJam(a.masuk.jam); if (m != null) r.menit.push(m);
  });
  const hari = rentang(dari, sampai < hariIni ? sampai : tambahHari(hariIni, -1));
  per.forEach((r) => { // hari terjadwal yang sudah lewat tanpa dokumen dihitung tidak hadir (server menulisnya tiap pagi; ini menutup selisih sebelum fungsi berjalan)
    const t = templateKaryawan(r.k.uid, penugasan, templates);
    const awal = awalHitung(r.k);
    hari.forEach((h) => { if (h >= awal && terjadwal(r.k, h, t, jadwalDepo)) { r.jadwal++; if (!r.hariAda.has(h)) r.tidakHadir++; } });
  });
  return [...per.values()].map((r) => ({ ...r, rataMasuk: r.menit.length ? fmtMenit(r.menit.reduce((x, y) => x + y, 0) / r.menit.length) : "–" }));
}

/** Matriks karyawan × tanggal. Kolom = hari Senin–Jumat dan hari lain yang punya data. */
export function matriks({ karyawan, rows, penugasan, templates, dari, sampai, hariIni, jadwalDepo }) {
  const ada = new Set(rows.map((a) => a.tanggal));
  const tgl = rentang(dari, sampai).filter((h) => hariKe(h) <= 5 || ada.has(h));
  const peta = new Map(rows.map((a) => [a.uid + "_" + a.tanggal, a]));
  const baris = karyawan.map((k) => {
    const t = templateKaryawan(k.uid, penugasan, templates), awal = awalHitung(k);
    const sel = tgl.map((h) => {
      const a = peta.get(k.uid + "_" + h); let c = kodeStatus(a);
      if (h >= awal && h < hariIni && (a ? a.dibatalkan : terjadwal(k, h, t, jadwalDepo))) c = "A"; // dibatalkan tanpa absen ulang = tidak hadir
      return c;
    });
    return { k, sel, H: sel.filter((c) => "HTDP".includes(c) && c).length, T: sel.filter((c) => c === "T").length };
  });
  return { tgl, baris };
}
